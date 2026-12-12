import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { gerarRelatorioAuditoriaBuffer } from '@/lib/excel';
import { getReceitaDbMetadata } from '@/lib/receita-db';
import type { ConfigSessaoAuditoria, ResultadoAuditoriaItem } from '@/types/auditoria';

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

const CodigoAlertaSchema = z.enum([
  'OK',
  'REDUTOR_ESQUECIDO',
  'SIMPLES_REDUTOR_INDEVIDO',
  'REVISAO_MANUAL_NCM',
  'DIVERGENCIA_BASE',
  'DIVERGENCIA_VALOR',
  'INCONSISTENCIA_ENTRADA',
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

const DemonstrativoCompraGovSchema = z.object({
  aliqCbsSemRedutorPct: z.string(),
  aliqIbsUfSemRedutorPct: z.string(),
  aliqIbsMunSemRedutorPct: z.string(),
  vCbsSemRedutor: z.string(),
  vIbsUfSemRedutor: z.string(),
  vIbsMunSemRedutor: z.string(),
  aliqCbsEfetivaPct: z.string(),
  aliqIbsUfEfetivaPct: z.string(),
  aliqIbsMunEfetivaPct: z.string(),
  vCbsEfetivo: z.string(),
  vIbsUfEfetivo: z.string(),
  vIbsMunEfetivo: z.string(),
  vIbsTotalEfetivo: z.string(),
  economiaRedutorGov: z.string(),
});

const ResultadoCenarioCalculoSchema = z.object({
  ivaNaBaseIcmsIss: z.boolean(),
  modoEngenhariaReversa: z.boolean(),
  valorLiquidoAuditado: z.string(),
  baseCalculoIcmsIss: z.string(),
  aliquotaIcmsIssAplicadaPct: z.string(),
  valorIcmsIss: z.string(),
  baseCalculoCbsIbs: z.string(),
  demonstrativoGov: DemonstrativoCompraGovSchema,
  precoUnitarioAuditado: z.string(),
  precoTotalAuditado: z.string(),
  precoUnitarioProposto: z.string(),
  precoTotalProposto: z.string(),
  diferencaUnitariaReais: z.string(),
  diferencaTotalReais: z.string(),
  diferencaPercentual: z.string(),
});

const Projecao2026Para2027Schema = z.object({
  preco2026Informado: z.string(),
  valorLiquido2026Expurgado: z.string(),
  preco2027ProjetadoComRedutor: z.string(),
  variacaoPct: z.string(),
  avisoNaoCumulatividade: z.string(),
});

const ResultadoAuditoriaItemSchema = z.object({
  input: InputCalculoItemSchema,
  aplicaRedutorGov: z.boolean(),
  motivoBloqueioRedutor: z.string().nullable().optional(),
  cenarioAtivo: ResultadoCenarioCalculoSchema,
  cenarioAlternativo: ResultadoCenarioCalculoSchema,
  alerta: CodigoAlertaSchema,
  mensagemDiagnostico: z.string(),
  acaoSugerida: z.string(),
  memoriaCalculoTextoFormal: z.string(),
  equacoesPassoAPasso: z.array(z.string()),
  projecao2026_2027: Projecao2026Para2027Schema.nullable().optional(),
});

const ExportarPayloadSchema = z.object({
  itens: z.array(ResultadoAuditoriaItemSchema),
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

  const parsed = ExportarPayloadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: 'Dados inválidos para exportação do relatório.',
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  try {
    const itens: ResultadoAuditoriaItem[] = parsed.data.itens;
    const configSessao: ConfigSessaoAuditoria = parsed.data.configSessao;
    const metadata = getReceitaDbMetadata();
    const buffer = await gerarRelatorioAuditoriaBuffer(itens, configSessao, metadata);

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        'Content-Type':
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition':
          'attachment; filename="relatorio-auditoria-tributaria.xlsx"',
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao gerar relatório Excel de auditoria.' },
      { status: 500 }
    );
  }
}
