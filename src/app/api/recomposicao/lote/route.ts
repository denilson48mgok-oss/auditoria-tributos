import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  agruparPorContrato,
  calcularRecomposicaoContrato,
  resumirCarteiraRecomposicao,
  type InputRecomposicaoContrato,
  type ResultadoRecomposicaoContrato,
} from "@/lib/fiscal/recomposicao-contratos";
import {
  exportarRelatorioRecomposicaoXlsx,
  gerarPlanilhaModeloRecomposicao,
  lerPlanilhaRecomposicao,
} from "@/lib/fiscal/recomposicao-excel";
import { consultarRegraFiscalPorCodigo } from "@/lib/receita-db/queries";
import { d, tentarConverterDecimal } from "@/lib/fiscal/arredondamento";

export const runtime = "nodejs";

const DecimalStringSchema = z.string().refine(
  (val) => {
    const res = tentarConverterDecimal(val);
    return res.presente && res.valido && res.valor !== null;
  },
  { message: "Valor numérico decimal inválido." }
);

const InputRecomposicaoSchema = z.object({
  id: z.string().optional(),
  numeroContrato: z.string().optional(),
  fornecedor: z.string().optional(),
  descricao: z.string().optional(),
  tipoObjeto: z.enum(["MERCADORIA", "SERVICO"]),
  codigoNcmNbs: z.string().optional(),
  regime2026: z.enum([
    "LUCRO_REAL",
    "LUCRO_PRESUMIDO",
    "SIMPLES_DAS",
    "SIMPLES_HIBRIDO",
  ]),
  assinatura: z.enum(["ATE_2026", "EM_2027"]),
  precoAtual2026: DecimalStringSchema,
  saldoRestante2027: DecimalStringSchema,
  precoPedidoEmpresa: DecimalStringSchema.optional(),
  aliqIcmsIssPct: DecimalStringSchema.optional(),
  ufReferencia: z.string().max(4).optional(),
  cbsIbsRefPct: DecimalStringSchema.optional(),
  reducaoSetorialPct: DecimalStringSchema.optional(),
  redutorGovPct: DecimalStringSchema.optional(),
  dispensaPresencial: z.boolean().optional(),
  monofasico: z.boolean().optional(),
  ivaNaBaseIcmsIss: z.boolean().optional(),
  custoAdministrativoAditivo: DecimalStringSchema.optional(),
});

const ResultadoExportarItemSchema = z.object({
  id: z.string(),
  numeroContrato: z.string(),
  fornecedor: z.string(),
  descricao: z.string(),
  tipoObjeto: z.enum(["MERCADORIA", "SERVICO"]),
  codigoNcmNbs: z.string(),
  regime2026: z.enum([
    "LUCRO_REAL",
    "LUCRO_PRESUMIDO",
    "SIMPLES_DAS",
    "SIMPLES_HIBRIDO",
  ]),
  veredito: z.enum([
    "AGIR_DE_OFICIO",
    "AGUARDAR_REQUERIMENTO",
    "SEM_ALTERACAO",
    "DEFERIMENTO_INTEGRAL",
    "DEFERIMENTO_PARCIAL",
    "INDEFERIMENTO",
    "INDEFERIMENTO_COM_OFICIO",
  ]),
  precoAtual2026: DecimalStringSchema,
  precoTeto2027: DecimalStringSchema,
  precoPedidoEmpresa: DecimalStringSchema.nullable(),
  precoAprovado2027: DecimalStringSchema,
  variacaoPct: DecimalStringSchema,
  saldoRestante2027: DecimalStringSchema,
  impactoSaldo2027: DecimalStringSchema,
  excessoSaldoTotal: DecimalStringSchema,
  materialidade: z.enum(["PRIORITARIO", "BAIXA_MATERIALIDADE"]),
  orientacaoPratica: z.string(),
  fundamentoLegal: z.string(),
});

const ExportarSchema = z.object({
  modo: z.literal("exportar"),
  itens: z
    .array(ResultadoExportarItemSchema)
    .min(1, "Nenhum item informado para exportação."),
});

const AuditarJsonSchema = z.object({
  modo: z.literal("auditar"),
  itens: z.array(InputRecomposicaoSchema).min(1),
  uf: z.string().max(4).optional(),
  icmsPct: DecimalStringSchema.optional(),
  issPct: DecimalStringSchema.optional(),
  ivaNaBaseIcmsIss: z.boolean().optional(),
  custoAdministrativoAditivo: DecimalStringSchema.optional(),
});

function enriquecerComBaseReceita(
  input: InputRecomposicaoContrato,
  config: {
    uf?: string;
    icmsPct?: string;
    issPct?: string;
    ivaNaBaseIcmsIss?: boolean;
    custoAdministrativoAditivo?: string;
  }
): InputRecomposicaoContrato {
  const aliqPadrao =
    input.aliqIcmsIssPct ??
    (input.tipoObjeto === "MERCADORIA"
      ? config.icmsPct ?? "18.00"
      : config.issPct ?? "5.00");

  const base: InputRecomposicaoContrato = {
    ...input,
    aliqIcmsIssPct: aliqPadrao,
    ufReferencia: input.ufReferencia ?? config.uf ?? "SP",
    ivaNaBaseIcmsIss: input.ivaNaBaseIcmsIss ?? config.ivaNaBaseIcmsIss ?? false,
    custoAdministrativoAditivo:
      input.custoAdministrativoAditivo ?? config.custoAdministrativoAditivo,
  };

  const codigo = base.codigoNcmNbs?.trim();
  if (!codigo) {
    return base;
  }

  try {
    const consulta = consultarRegraFiscalPorCodigo(
      codigo,
      base.tipoObjeto === "MERCADORIA" ? "BEM" : "SERVICO",
      "2027-01-01"
    );

    if (consulta.opcoes.length > 0) {
      // Seleciona a opção com menor redução (mais conservadora) ou a única encontrada
      const opcao =
        consulta.opcoes.length === 1
          ? consulta.opcoes[0]
          : [...consulta.opcoes].sort((a, b) =>
              d(a.reducaoCbsPct).cmp(d(b.reducaoCbsPct))
            )[0];

      const ehMonofasico =
        base.monofasico === true || opcao.aliquotaUniformeMonofasica;
      const reducaoRfb =
        base.reducaoSetorialPct ??
        (d(opcao.reducaoCbsPct).gt(0) ? opcao.reducaoCbsPct : undefined);

      return {
        ...base,
        monofasico: ehMonofasico,
        reducaoSetorialPct: reducaoRfb,
        descricaoRegraReceita: consulta.descricaoCatalogo ?? undefined,
        fundamentoReceita: opcao.fundamentoLegal || undefined,
      };
    }
  } catch {
    // Se a base SQLite não encontrar o código ou houver erro de leitura, segue com os parâmetros informados
  }

  return base;
}

export async function GET() {
  try {
    const buffer = await gerarPlanilhaModeloRecomposicao();
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition":
          'attachment; filename="modelo-recomposicao-contratos-2027.xlsx"',
        "Cache-Control": "no-store",
      },
    });
  } catch (erro) {
    const msg =
      erro instanceof Error ? erro.message : "Erro ao gerar planilha modelo.";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const contentType = request.headers.get("content-type") ?? "";

    // Fluxo 1: Upload de planilha (.xlsx / .csv) via multipart/form-data
    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const arquivo = formData.get("file");

      if (!(arquivo instanceof File)) {
        return NextResponse.json(
          { error: "Envie um arquivo .xlsx ou .csv no campo 'file'." },
          { status: 400 }
        );
      }

      if (arquivo.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: "Arquivo excede o limite de 10 MB." },
          { status: 400 }
        );
      }

      const nomeLower = arquivo.name.toLowerCase();
      if (!nomeLower.endsWith(".xlsx") && !nomeLower.endsWith(".csv")) {
        return NextResponse.json(
          { error: "Formato inválido. Envie uma planilha .xlsx ou .csv." },
          { status: 400 }
        );
      }

      const uf = String(formData.get("uf") ?? "SP").trim().slice(0, 2).toUpperCase();
      const icmsRaw = String(formData.get("icmsPct") ?? "18.00");
      const issRaw = String(formData.get("issPct") ?? "5.00");
      const custoRaw = String(formData.get("custoAdministrativoAditivo") ?? "2500.00");

      const icmsCheck = tentarConverterDecimal(icmsRaw);
      const issCheck = tentarConverterDecimal(issRaw);
      const custoCheck = tentarConverterDecimal(custoRaw);
      if (!icmsCheck.valido || !issCheck.valido || !custoCheck.valido) {
        return NextResponse.json(
          { error: "Parâmetros fiscais inválidos (ICMS, ISS ou custo administrativo)." },
          { status: 400 }
        );
      }

      const icmsPct = icmsCheck.valor ? icmsCheck.valor.toString() : "18.00";
      const issPct = issCheck.valor ? issCheck.valor.toString() : "5.00";
      const ivaNaBaseIcmsIss =
        String(formData.get("ivaNaBaseIcmsIss") ?? "false") === "true";
      const custoAdministrativoAditivo = custoCheck.valor
        ? custoCheck.valor.toString()
        : "2500.00";

      const bytes = Buffer.from(await arquivo.arrayBuffer());
      const linhas = await lerPlanilhaRecomposicao(bytes, arquivo.name);

      const resultados = linhas.map(({ input }) =>
        calcularRecomposicaoContrato(
          enriquecerComBaseReceita(input, {
            uf,
            icmsPct,
            issPct,
            ivaNaBaseIcmsIss,
            custoAdministrativoAditivo,
          })
        )
      );

      const agrupados = agruparPorContrato(resultados);
      const resumo = resumirCarteiraRecomposicao(resultados, agrupados);

      return NextResponse.json(
        {
          arquivo: arquivo.name,
          itens: resultados,
          agrupados,
          resumo,
        },
        { status: 200 }
      );
    }

    // Fluxo 2: JSON (exportar relatório .xlsx OU auditar lista de inputs)
    const body = (await request.json()) as unknown;

    const parsedExport = ExportarSchema.safeParse(body);
    if (parsedExport.success) {
      const itens = parsedExport.data.itens as ResultadoRecomposicaoContrato[];
      const agrupados = agruparPorContrato(itens);
      const buffer = await exportarRelatorioRecomposicaoXlsx(itens, agrupados);

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition":
            'attachment; filename="relatorio-recomposicao-contratos-2027.xlsx"',
          "Cache-Control": "no-store",
        },
      });
    }

    const parsedAuditar = AuditarJsonSchema.safeParse(body);
    if (parsedAuditar.success) {
      const { itens, uf, icmsPct, issPct, ivaNaBaseIcmsIss, custoAdministrativoAditivo } =
        parsedAuditar.data;
      const resultados = (itens as unknown as InputRecomposicaoContrato[]).map(
        (input) =>
          calcularRecomposicaoContrato(
            enriquecerComBaseReceita(input, {
              uf,
              icmsPct,
              issPct,
              ivaNaBaseIcmsIss,
              custoAdministrativoAditivo,
            })
          )
      );
      const agrupados = agruparPorContrato(resultados);
      const resumo = resumirCarteiraRecomposicao(resultados, agrupados);

      return NextResponse.json(
        { itens: resultados, agrupados, resumo },
        { status: 200 }
      );
    }

    return NextResponse.json(
      { error: "Requisição inválida. Envie uma planilha (.xlsx/.csv) ou JSON com modo 'exportar'/'auditar'." },
      { status: 400 }
    );
  } catch (erro) {
    const msg =
      erro instanceof Error
        ? erro.message
        : "Erro inesperado ao processar carteira de contratos.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
