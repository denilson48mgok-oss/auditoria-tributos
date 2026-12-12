import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { converterLinhasParaInputs, converterRegistrosParaInputs } from '@/lib/excel';
import { auditarLote, CEM, d, fmt2, ZERO } from '@/lib/fiscal';
import { consultarRegraFiscalPorCodigo } from '@/lib/receita-db';
import type {
  CodigoAlerta,
  ConfigSessaoAuditoria,
  InputCalculoItem,
  MapeamentoColunasExcel,
  ResumoKpisAuditoria,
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

const MapeamentoColunasExcelSchema = z.object({
  numeroItem: z.string().optional(),
  descricao: z.string().optional(),
  codigoNcmNbs: z.string().optional(),
  tipoOperacao: z.string().optional(),
  regimeTributario: z.string().optional(),
  recolheCbsIbsPorFora: z.string().optional(),
  dispensaPresencial: z.string().optional(),
  monofasico: z.string().optional(),
  reducaoSetorialPct: z.string().optional(),
  quantidade: z.string().optional(),
  precoFinalProposto: z.string().optional(),
  valorLiquidoBase: z.string().optional(),
  aliquotaIcmsIssPct: z.string().optional(),
  aliquotaDeclaradaCbsIbsPct: z.string().optional(),
  precoReferencia2026: z.string().optional(),
});

const LinhasOverrideSchema = z.array(z.record(z.string(), z.string()));

const LoteJsonPayloadSchema = z.object({
  itens: z.array(InputCalculoItemSchema),
  configSessao: ConfigSessaoAuditoriaSchema,
});

const ArquivoUploadSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nome do arquivo é obrigatório.')
    .refine(
      (nome) => /\.(xlsx|csv)$/i.test(nome),
      'Formato inválido. Envie uma planilha .xlsx ou .csv.'
    ),
  size: z.number().positive('O arquivo enviado está vazio.'),
});

function resolverRegraItem(
  item: InputCalculoItem,
  anoFiscal: ConfigSessaoAuditoria['anoFiscal']
): InputCalculoItem {
  const codigoLimpo = item.codigoNcmNbs?.trim();
  if (!codigoLimpo) {
    return item;
  }

  const jaResolvido =
    item.estadoRegraNcm !== undefined && item.opcoesDisponiveisNcm !== undefined;
  if (jaResolvido) {
    return item;
  }

  const consulta = consultarRegraFiscalPorCodigo(
    codigoLimpo,
    item.tipoOperacao,
    `${anoFiscal}-01-01`
  );

  return {
    ...item,
    estadoRegraNcm: consulta.estado,
    opcoesDisponiveisNcm: consulta.opcoes,
    opcaoClassificacao:
      item.opcaoClassificacao !== undefined
        ? item.opcaoClassificacao
        : consulta.opcoes.length > 0
          ? consulta.opcoes[0]
          : null,
  };
}

export async function POST(request: NextRequest) {
  const contentType = request.headers.get('content-type') ?? '';
  let itensEntrada: InputCalculoItem[];
  let configSessao: ConfigSessaoAuditoria;

  if (contentType.includes('multipart/form-data')) {
    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      return NextResponse.json(
        { error: 'Requisição multipart/form-data inválida.' },
        { status: 400 }
      );
    }

    const fileEntry = formData.get('file');
    const mapeamentoRaw = formData.get('mapeamento');
    const configRaw = formData.get('configSessao');
    const linhasOverrideRaw = formData.get('linhasOverride');

    if (
      !fileEntry ||
      typeof fileEntry !== 'object' ||
      !('arrayBuffer' in fileEntry) ||
      !('name' in fileEntry)
    ) {
      return NextResponse.json(
        { error: 'Campo "file" obrigatório no envio multipart/form-data.' },
        { status: 400 }
      );
    }

    const validacaoArquivo = ArquivoUploadSchema.safeParse({
      name: fileEntry.name,
      size: fileEntry.size,
    });
    if (!validacaoArquivo.success) {
      return NextResponse.json(
        {
          error: 'Arquivo inválido para auditoria em lote.',
          details: validacaoArquivo.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    if (typeof mapeamentoRaw !== 'string' || typeof configRaw !== 'string') {
      return NextResponse.json(
        { error: 'Campos "mapeamento" e "configSessao" devem ser strings JSON válidas.' },
        { status: 400 }
      );
    }

    let mapeamentoJson: unknown;
    let configJson: unknown;
    try {
      mapeamentoJson = JSON.parse(mapeamentoRaw);
      configJson = JSON.parse(configRaw);
    } catch {
      return NextResponse.json(
        { error: 'JSON inválido em "mapeamento" ou "configSessao".' },
        { status: 400 }
      );
    }

    const validacaoMapeamento = MapeamentoColunasExcelSchema.safeParse(mapeamentoJson);
    const validacaoConfig = ConfigSessaoAuditoriaSchema.safeParse(configJson);

    if (!validacaoMapeamento.success || !validacaoConfig.success) {
      return NextResponse.json(
        {
          error: 'Dados inválidos em "mapeamento" ou "configSessao".',
          details: {
            mapeamento: validacaoMapeamento.success
              ? undefined
              : validacaoMapeamento.error.flatten().fieldErrors,
            configSessao: validacaoConfig.success
              ? undefined
              : validacaoConfig.error.flatten().fieldErrors,
          },
        },
        { status: 400 }
      );
    }

    try {
      const mapeamento: MapeamentoColunasExcel = validacaoMapeamento.data;
      configSessao = validacaoConfig.data;
      if (typeof linhasOverrideRaw === 'string' && linhasOverrideRaw.trim()) {
        const overrideParsed = LinhasOverrideSchema.safeParse(JSON.parse(linhasOverrideRaw));
        if (!overrideParsed.success) {
          return NextResponse.json(
            { error: 'Dados inválidos em "linhasOverride".' },
            { status: 400 }
          );
        }
        itensEntrada = converterRegistrosParaInputs(overrideParsed.data, mapeamento);
      } else {
        const arrayBuffer = await fileEntry.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);
        itensEntrada = await converterLinhasParaInputs(
          buffer,
          validacaoArquivo.data.name,
          mapeamento
        );
      }
    } catch {
      return NextResponse.json(
        { error: 'Erro interno ao converter planilha em itens de auditoria.' },
        { status: 500 }
      );
    }
  } else {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: 'Corpo da requisição deve ser um JSON válido.' },
        { status: 400 }
      );
    }

    const parsed = LoteJsonPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: 'Dados inválidos para auditoria em lote.',
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    itensEntrada = parsed.data.itens;
    configSessao = parsed.data.configSessao;
  }

  try {
    const itensResolvidos = itensEntrada.map((item) =>
      resolverRegraItem(item, configSessao.anoFiscal)
    );
    const resultados = auditarLote(itensResolvidos, configSessao);

    let totalPropostoDec = ZERO;
    let totalAuditadoDec = ZERO;
    const contagemPorAlerta: Record<CodigoAlerta, number> = {
      OK: 0,
      REDUTOR_ESQUECIDO: 0,
      SIMPLES_REDUTOR_INDEVIDO: 0,
      REVISAO_MANUAL_NCM: 0,
      DIVERGENCIA_BASE: 0,
      DIVERGENCIA_VALOR: 0,
      INCONSISTENCIA_ENTRADA: 0,
    };

    for (const r of resultados) {
      totalPropostoDec = totalPropostoDec.plus(d(r.cenarioAtivo.precoTotalProposto));
      totalAuditadoDec = totalAuditadoDec.plus(d(r.cenarioAtivo.precoTotalAuditado));
      contagemPorAlerta[r.alerta] = (contagemPorAlerta[r.alerta] ?? 0) + 1;
    }

    const economiaDec = totalPropostoDec.minus(totalAuditadoDec);
    const economiaPctDec = totalPropostoDec.gt(ZERO)
      ? economiaDec.div(totalPropostoDec).times(CEM)
      : ZERO;

    const resumoKpis: ResumoKpisAuditoria = {
      totalItens: resultados.length,
      totalProposto: fmt2(totalPropostoDec),
      totalAuditado: fmt2(totalAuditadoDec),
      economiaPotencialReais: fmt2(economiaDec),
      economiaPotencialPct: fmt2(economiaPctDec),
      contagemPorAlerta,
    };

    return NextResponse.json({ itens: resultados, resumoKpis }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: 'Erro interno ao processar auditoria em lote.' },
      { status: 500 }
    );
  }
}
