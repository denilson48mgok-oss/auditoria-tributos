import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { auditarItem } from '@/lib/fiscal';
import { consultarRegraFiscalPorCodigo } from '@/lib/receita-db';
import type {
  ConfigSessaoAuditoria,
  InputCalculoItem,
  ResultadoConsultaReceita,
} from '@/types/auditoria';

export const runtime = 'nodejs';

const AnoFiscalSchema = z.union([
  z.literal(2027),
  z.literal(2028),
  z.literal(2029),
  z.literal(2030),
  z.literal(2031),
  z.literal(2032),
  z.literal(2033),
]);

const TipoOperacaoSchema = z.enum(['BEM', 'SERVICO']);

const EstadoRegraReceitaSchema = z.enum([
  'UNIVOCA',
  'MULTIPLAS_REGRAS',
  'PADRAO_SEM_EXCECAO',
]);

const OpcaoClassificacaoFiscalSchema = z.object({
  cltrId: z.number(),
  cClassTrib: z.string(),
  cst: z.string(),
  descricao: z.string(),
  tipoAliquota: z.string(),
  reducaoCbsPct: z.string(),
  reducaoIbsPct: z.string(),
  aliquotaUniformeMonofasica: z.boolean(),
  aliquotaFixaCbsPct: z.string().nullable().optional(),
  aliquotaFixaIbsUfPct: z.string().nullable().optional(),
  aliquotaFixaIbsMunPct: z.string().nullable().optional(),
  fundamentoLegal: z.string(),
  anexo: z.string().nullable().optional(),
  memoriaReceita: z.string().nullable().optional(),
});

const ParametrosAnoFiscalSchema = z.object({
  ano: AnoFiscalSchema,
  cbsReferenciaPct: z.string(),
  ibsUfReferenciaPct: z.string(),
  ibsMunReferenciaPct: z.string(),
  redutorComprasGovPct: z.string(),
  fatorTransicaoIcmsIss: z.string(),
  pisCofinsExtinto: z.boolean(),
});

const ConfigSessaoAuditoriaSchema = z.object({
  anoFiscal: AnoFiscalSchema,
  uf: z.string().min(1),
  icmsPct: z.string(),
  issPct: z.string(),
  toleranciaReais: z.string(),
  ivaNaBaseIcmsIss: z.boolean(),
  overrideCronograma: ParametrosAnoFiscalSchema.partial().optional(),
});

const InputCalculoItemSchema = z.object({
  id: z.string(),
  numeroItem: z.string(),
  descricao: z.string(),
  codigoNcmNbs: z.string().optional(),
  tipoOperacao: TipoOperacaoSchema,
  quantidade: z.string(),
  recolheCbsIbsPorFora: z.boolean(),
  dispensaPresencial: z.boolean(),
  monofasico: z.boolean().optional(),
  reducaoSetorialPct: z.string().optional(),
  precoFinalProposto: z.string().optional(),
  valorLiquidoBase: z.string().optional(),
  freteEncargos: z.string().optional(),
  descontoIncondicional: z.string().optional(),
  ipi: z.string().optional(),
  impostoSeletivo: z.string().optional(),
  aliquotaIcmsIssPct: z.string().optional(),
  aliquotaDeclaradaCbsIbsPct: z.string().optional(),
  aliquotaDasSimplesPct: z.string().optional(),
  precoReferencia2026: z.string().optional(),
  pisCofins2026Pct: z.string().optional(),
  opcaoClassificacao: OpcaoClassificacaoFiscalSchema.nullable().optional(),
  estadoRegraNcm: EstadoRegraReceitaSchema.optional(),
  opcoesDisponiveisNcm: z.array(OpcaoClassificacaoFiscalSchema).optional(),
});

const SimularPayloadSchema = z.object({
  input: InputCalculoItemSchema,
  configSessao: ConfigSessaoAuditoriaSchema,
});

export async function POST(request: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Corpo da requisição deve ser um JSON válido.' },
      { status: 400 }
    );
  }

  const parsed = SimularPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Dados inválidos para simulação.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const configSessao: ConfigSessaoAuditoria = parsed.data.configSessao;
    const itemInput: InputCalculoItem = { ...parsed.data.input };
    let consultaReceita: ResultadoConsultaReceita | null = null;

    const codigoLimpo = itemInput.codigoNcmNbs?.trim();
    if (codigoLimpo && !itemInput.opcaoClassificacao) {
      consultaReceita = consultarRegraFiscalPorCodigo(
        codigoLimpo,
        itemInput.tipoOperacao,
        `${configSessao.anoFiscal}-01-01`
      );
      itemInput.estadoRegraNcm = consultaReceita.estado;
      itemInput.opcoesDisponiveisNcm = consultaReceita.opcoes;
      itemInput.opcaoClassificacao =
        consultaReceita.opcoes.length > 0 ? consultaReceita.opcoes[0] : null;
    }

    const resultado = auditarItem(itemInput, configSessao);

    return NextResponse.json({ resultado, consultaReceita }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao executar simulação fiscal.' },
      { status: 500 }
    );
  }
}
