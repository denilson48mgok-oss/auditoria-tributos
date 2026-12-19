"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Zap,
} from "lucide-react";
import {
  formatarMoedaBRL,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  calcularTotaisCbsIbs,
  extrairSugestoesCatalogo,
  type CatalogoItemSugestao,
  type SimularApiResponse,
} from "@/components/simulador/painel-simulador";
import { formatarCodigoCatalogo } from "@/components/ui/fiscal-badge";
import { CampoCnpj } from "@/components/ui/campo-cnpj";
import { BotaoComoUsar, DicaCampo } from "@/components/ui/guia-tela";
import { auditarItem } from "@/lib/fiscal";
import {
  d,
  fmt2,
  tentarConverterDecimal,
  ZERO,
} from "@/lib/fiscal/arredondamento";
import {
  diagnosticarLanceConsulta,
  gerarMensagemChatConsulta,
  type ResultadoDiagnosticoLance,
  type StatusDiagnosticoLance,
} from "@/lib/fiscal/consulta-diagnostico";
import type {
  CodigoAlerta,
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
  ResultadoAuditoriaItem,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

type ModoConsulta = "CONFERIR" | "TETO";

interface CatalogoItemComRegra extends CatalogoItemSugestao {
  regra?: ResultadoConsultaReceita;
}

interface VereditoHumano {
  selo: string;
  titulo: string;
  classeSelo: string;
  classeBorda: string;
}

const VEREDITOS_HUMANOS: Record<CodigoAlerta, VereditoHumano> = {
  OK: {
    selo: "Preço dentro do limite justo",
    titulo: "O lance está correto para 2027.",
    classeSelo:
      "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
    classeBorda: "border-emerald-500/25",
  },
  REDUTOR_ESQUECIDO: {
    selo: "Fornecedor esqueceu o desconto do governo (39,7%)",
    titulo:
      "O licitante cobrou imposto cheio em vez da alíquota reduzida para compras públicas.",
    classeSelo:
      "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
    classeBorda: "border-rose-500/25",
  },
  DIVERGENCIA_BASE: {
    selo: "Cálculo de ICMS/ISS diferente do Cenário A",
    titulo: "O fornecedor incluiu CBS/IBS na base do ICMS/ISS (Cenário B).",
    classeSelo:
      "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-400",
    classeBorda: "border-amber-500/25",
  },
  SIMPLES_REDUTOR_INDEVIDO: {
    selo: "Simples/MEI não aplica desconto de 39,7%",
    titulo:
      "Empresas do Simples tradicional pagam guia única (DAS) sem redutor governamental.",
    classeSelo:
      "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-400",
    classeBorda: "border-amber-500/25",
  },
  DIVERGENCIA_VALOR: {
    selo: "Valor diferente do preço justo calculado",
    titulo: "O lance diverge do valor técnico esperado para este item.",
    classeSelo:
      "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
    classeBorda: "border-rose-500/25",
  },
  REVISAO_MANUAL_NCM: {
    selo: "Escolha o enquadramento do produto",
    titulo:
      "Este código tem mais de uma regra na Receita; selecione a correta à esquerda.",
    classeSelo:
      "border-violet-500/30 bg-violet-500/12 text-violet-700 dark:text-violet-300",
    classeBorda: "border-violet-500/25",
  },
  INCONSISTENCIA_ENTRADA: {
    selo: "Revise os valores informados",
    titulo: "Confira se o preço base e o lance estão preenchidos corretamente.",
    classeSelo:
      "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
    classeBorda: "border-rose-500/25",
  },
};

function fmtPctLimpo(val: string): string {
  const num = d(val || "0");
  const fixed2 = num.toFixed(2);
  if (fixed2.endsWith(".00")) return `${fixed2.slice(0, -3)}%`;
  if (fixed2.endsWith("0")) return `${fixed2.slice(0, -1).replace(".", ",")}%`;
  return `${fixed2.replace(".", ",")}%`;
}

function normalizarDecimalPositivo(
  valor: string,
  permitirZero = false
): string | undefined {
  const conv = tentarConverterDecimal(valor);
  if (!conv.presente || !conv.valido || !conv.valor) return undefined;
  if (permitirZero ? conv.valor.lt(ZERO) : conv.valor.lte(ZERO)) {
    return undefined;
  }
  return conv.valor.toString();
}

function extrairSugestoesComRegra(
  data: unknown,
  tipoPadrao: TipoOperacao
): CatalogoItemComRegra[] {
  const base = extrairSugestoesCatalogo(data, tipoPadrao);
  if (!Array.isArray(data)) return base;
  const mapaRegra = new Map<string, ResultadoConsultaReceita>();
  for (const item of data) {
    if (
      item &&
      typeof item === "object" &&
      "codigo" in item &&
      "regra" in item &&
      item.regra &&
      typeof item.regra === "object"
    ) {
      mapaRegra.set(
        String((item as { codigo: unknown }).codigo),
        (item as { regra: ResultadoConsultaReceita }).regra
      );
    }
  }
  return base.map((s) => ({
    ...s,
    regra: mapaRegra.get(s.codigo),
  }));
}

function obterVereditoDiagnostico(params: {
  diagnostico: ResultadoDiagnosticoLance;
  anoFiscal: number;
  aliqEfetivaFmt: string;
  excessoAlemCheioFmt: string;
}): VereditoHumano {
  const { diagnostico, anoFiscal, aliqEfetivaFmt, excessoAlemCheioFmt } =
    params;
  const aliqDecFmt = diagnostico.aliquotaDeclaradaPct
    ? fmtPctLimpo(diagnostico.aliquotaDeclaradaPct)
    : "";

  const mapa: Record<StatusDiagnosticoLance, VereditoHumano> = {
    LANCE_ACEITAVEL: {
      selo: diagnostico.abaixoDoTeto
        ? "Lance abaixo do teto (aceitável)"
        : "Preço dentro do limite justo",
      titulo: diagnostico.abaixoDoTeto
        ? `O lance oferece desconto frente ao preço justo para ${anoFiscal}.`
        : `O lance está dentro do teto legal para ${anoFiscal}.`,
      classeSelo:
        "border-emerald-500/30 bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
      classeBorda: "border-emerald-500/25",
    },
    REDUTOR_ESQUECIDO_DECLARADO: {
      selo: "Desconto de 39,7% não aplicado (confirmado)",
      titulo: `A proposta declarou ${aliqDecFmt} de CBS/IBS (alíquota cheia), sem o desconto público.`,
      classeSelo:
        "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
      classeBorda: "border-rose-500/25",
    },
    ALIQUOTA_ACIMA_LEGAL: {
      selo: "Alíquota CBS/IBS acima da lei (confirmado)",
      titulo: `A proposta declarou ${aliqDecFmt} de CBS/IBS, acima do limite legal de ${aliqEfetivaFmt}.`,
      classeSelo:
        "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
      classeBorda: "border-rose-500/25",
    },
    PROVAVEL_CENARIO_B: {
      selo: "Provável Cenário B (IVA na base do ICMS/ISS)",
      titulo:
        "O valor bate com o cálculo que inclui CBS/IBS dentro da base do ICMS/ISS.",
      classeSelo:
        "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-400",
      classeBorda: "border-amber-500/25",
    },
    INDICIO_REDUTOR_ESQUECIDO: {
      selo: "Forte indício: faltou desconto de 39,7%",
      titulo:
        "O lance coincide com o preço de mercado sem o desconto governamental de 39,7%.",
      classeSelo:
        "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
      classeBorda: "border-rose-500/25",
    },
    ACIMA_DO_IMPOSTO_CHEIO: {
      selo: "Lance acima até do imposto cheio",
      titulo: `O lance supera em ${excessoAlemCheioFmt} até o preço sem desconto de 39,7%.`,
      classeSelo:
        "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
      classeBorda: "border-rose-500/25",
    },
    VALOR_MICRO_INCONCLUSIVO: {
      selo: "Valor muito baixo — confirme a alíquota",
      titulo:
        "A diferença do desconto é menor que R$ 0,10; informe a alíquota da proposta na gaveta para confirmar.",
      classeSelo:
        "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-400",
      classeBorda: "border-amber-500/25",
    },
    DIVERGENCIA_INTERMEDIARIA: {
      selo: "Valor acima do teto — peça a composição",
      titulo:
        "O lance está acima do preço justo e fora dos marcos tributários padrão.",
      classeSelo:
        "border-rose-500/30 bg-rose-500/12 text-rose-700 dark:text-rose-400",
      classeBorda: "border-rose-500/25",
    },
  };

  return mapa[diagnostico.status];
}

function gerarOrientacaoDiagnostico(params: {
  diagnostico: ResultadoDiagnosticoLance;
  anoFiscal: number;
  lanceFmt: string;
  tetoFmt: string;
  aliqEfetivaFmt: string;
}): string {
  const { diagnostico, anoFiscal, lanceFmt, tetoFmt, aliqEfetivaFmt } = params;
  switch (diagnostico.status) {
    case "LANCE_ACEITAVEL":
      return diagnostico.abaixoDoTeto
        ? `O lance está abaixo do teto de ${tetoFmt} para ${anoFiscal}. Pode prosseguir com a aceitação.`
        : `O valor bate com a regra de ${anoFiscal}. Pode prosseguir com a aceitação do lance.`;
    case "REDUTOR_ESQUECIDO_DECLARADO":
      return `Peça no chat a correção da alíquota de CBS/IBS para ${aliqEfetivaFmt} (com desconto de 39,7%) e a readequação do lance de ${lanceFmt} para ${tetoFmt}.`;
    case "ALIQUOTA_ACIMA_LEGAL":
      return `Solicite no chat a revisão da alíquota de CBS/IBS para ${aliqEfetivaFmt} e o ajuste do lance de ${lanceFmt} para ${tetoFmt}.`;
    case "PROVAVEL_CENARIO_B":
      return `Peça ao fornecedor para recalcular o ICMS/ISS sem incluir CBS/IBS na base (Cenário A), ajustando o lance de ${lanceFmt} para ${tetoFmt}.`;
    case "INDICIO_REDUTOR_ESQUECIDO":
      return `Chame o fornecedor no chat e peça a aplicação do desconto governamental de 39,7%, readequando o lance de ${lanceFmt} para ${tetoFmt}.`;
    case "ACIMA_DO_IMPOSTO_CHEIO":
      return `Negocie o preço e peça planilha de custos: o lance (${lanceFmt}) ultrapassa até o valor sem desconto público (teto legal: ${tetoFmt}).`;
    case "VALOR_MICRO_INCONCLUSIVO":
      return `Abra a gaveta à esquerda e digite a alíquota de CBS/IBS escrita na proposta (ou peça ao fornecedor no chat) para confirmar se o desconto de 39,7% foi aplicado.`;
    case "DIVERGENCIA_INTERMEDIARIA":
    default:
      return `Solicite a composição de preços ao fornecedor para justificar a diferença entre ${lanceFmt} e o teto de ${tetoFmt}.`;
  }
}

function obterVereditoHumano(
  alerta: CodigoAlerta,
  anoFiscal: number,
  ivaNaBaseIcmsIss: boolean
): VereditoHumano {
  if (alerta === "OK") {
    return {
      ...VEREDITOS_HUMANOS.OK,
      titulo: `O lance está correto para ${anoFiscal}.`,
    };
  }
  if (alerta === "DIVERGENCIA_BASE" && ivaNaBaseIcmsIss) {
    return {
      selo: "Cálculo de ICMS/ISS diferente do Cenário B",
      titulo:
        "O fornecedor deixou CBS/IBS fora da base do ICMS/ISS (Cenário A).",
      classeSelo: VEREDITOS_HUMANOS.DIVERGENCIA_BASE.classeSelo,
      classeBorda: VEREDITOS_HUMANOS.DIVERGENCIA_BASE.classeBorda,
    };
  }
  return VEREDITOS_HUMANOS[alerta];
}

function gerarOrientacaoPratica(params: {
  modo: ModoConsulta;
  alerta: CodigoAlerta;
  resultado: ResultadoAuditoriaItem;
  anoFiscal: number;
  ivaNaBaseIcmsIss: boolean;
}): string {
  const { modo, alerta, resultado, anoFiscal, ivaNaBaseIcmsIss } = params;
  const cen = resultado.cenarioAtivo;
  const justo = formatarMoedaBRL(cen.precoTotalAuditado);
  const pedido = formatarMoedaBRL(cen.precoTotalProposto);

  if (alerta === "REVISAO_MANUAL_NCM") {
    return "Selecione na coluna à esquerda qual enquadramento da Receita corresponde ao objeto do edital antes de concluir.";
  }

  if (modo === "TETO") {
    return `Use ${justo} como preço máximo de referência na sessão; qualquer lance acima disso deve ser negociado no chat.`;
  }

  switch (alerta) {
    case "OK":
      return `O valor bate com a regra de ${anoFiscal}. Pode prosseguir com a aceitação do lance.`;
    case "REDUTOR_ESQUECIDO":
      return `Chame o fornecedor no chat e peça a readequação do lance de ${pedido} para ${justo} aplicando o desconto governamental de 39,7%.`;
    case "DIVERGENCIA_BASE":
      return ivaNaBaseIcmsIss
        ? `Peça ao fornecedor para alinhar o cálculo do ICMS/ISS ao Cenário B (IVA na base), ajustando o lance de ${pedido} para ${justo}.`
        : `Peça ao fornecedor para recalcular o ICMS/ISS sem incluir CBS/IBS na base (Cenário A), ajustando o lance de ${pedido} para ${justo}.`;
    case "SIMPLES_REDUTOR_INDEVIDO":
      return `Confirme se a empresa recolhe no Simples tradicional (DAS) ou Híbrido; no DAS não se aplica o desconto de 39,7% (referência ${justo}).`;
    case "DIVERGENCIA_VALOR":
      return `Solicite a composição de preços ao fornecedor para justificar a diferença entre ${pedido} e o preço justo de ${justo}.`;
    default:
      return "Revise o preço base e o lance informados para concluir a conferência.";
  }
}

function gerarJustificativaChatPregao(params: {
  modo: ModoConsulta;
  alerta: CodigoAlerta;
  resultado: ResultadoAuditoriaItem;
  anoFiscal: number;
  uf: string;
  ivaNaBaseIcmsIss: boolean;
}): string {
  const { modo, alerta, resultado, anoFiscal, uf, ivaNaBaseIcmsIss } = params;
  const cen = resultado.cenarioAtivo;
  const { aliqComRedutor } = calcularTotaisCbsIbs(cen);
  const codigo = resultado.input.codigoNcmNbs?.trim();
  const refCodigo = codigo
    ? `${resultado.input.tipoOperacao === "BEM" ? "NCM" : "NBS"} ${formatarCodigoCatalogo(codigo, resultado.input.tipoOperacao)}`
    : resultado.input.tipoOperacao === "BEM"
      ? "produto"
      : "serviço";
  const regimeTxt = resultado.input.recolheCbsIbsPorFora
    ? "Regime Regular / Simples Híbrido (CBS/IBS por fora)"
    : "Simples Nacional (DAS/MEI)";
  const redutorTxt = resultado.aplicaRedutorGov
    ? "com desconto governamental de 39,7% (LC nº 214/2025, art. 472, e Resolução do Senado nº 61/2026)"
    : "sem aplicação do desconto governamental de 39,7% (LC nº 214/2025, art. 472)";

  const baseTxt = formatarMoedaBRL(cen.valorLiquidoAuditado);
  const icmsTxt = formatarMoedaBRL(cen.valorIcmsIss);
  const icmsAliqTxt = fmtPctLimpo(cen.aliquotaIcmsIssAplicadaPct);
  const cbsIbsAliqTxt = fmtPctLimpo(aliqComRedutor);
  const justoTxt = formatarMoedaBRL(cen.precoTotalAuditado);

  if (modo === "TETO") {
    const precoSemRedutor = fmt2(
      d(cen.precoTotalAuditado).plus(d(cen.demonstrativoGov.economiaRedutorGov))
    );
    return `Conferência de preço justo (${anoFiscal}/${uf}, ${refCodigo}, ${regimeTxt}): a partir do preço base de ${baseTxt}, somando ICMS/ISS por dentro de ${icmsTxt} (${icmsAliqTxt}) e CBS/IBS efetivo de ${cbsIbsAliqTxt} ${redutorTxt}, o teto de referência é ${justoTxt} (economia pública de ${formatarMoedaBRL(cen.demonstrativoGov.economiaRedutorGov)} frente ao preço cheio de ${formatarMoedaBRL(precoSemRedutor)}).`;
  }

  const pedidoTxt = formatarMoedaBRL(cen.precoTotalProposto);
  const diffAbs = formatarMoedaBRL(fmt2(d(cen.diferencaTotalReais).abs()));
  const diffPct = fmtPctLimpo(d(cen.diferencaPercentual).abs().toString());
  const direcao = d(cen.diferencaTotalReais).isNegative() ? "abaixo" : "acima";
  const veredito = obterVereditoHumano(alerta, anoFiscal, ivaNaBaseIcmsIss);
  const providencia = gerarOrientacaoPratica({
    modo,
    alerta,
    resultado,
    anoFiscal,
    ivaNaBaseIcmsIss,
  });

  const situacaoTxt =
    alerta === "OK"
      ? `lance aderente ao preço justo de ${justoTxt}`
      : `${veredito.selo.toLowerCase()}, com diferença de ${diffAbs} (${diffPct}) ${direcao} do preço justo de ${justoTxt}`;

  return `Análise do lance de ${pedidoTxt} (${anoFiscal}/${uf}, ${refCodigo}, ${regimeTxt}, preço base ${baseTxt}, ICMS/ISS ${icmsAliqTxt} e CBS/IBS efetivo ${cbsIbsAliqTxt}), ${redutorTxt}: ${situacaoTxt}. Providência: ${providencia}`;
}

export function PainelConsultaRapida() {
  const { configSessao, atualizarConfigSessao, abrirNoEqualizador } =
    useAuditor();

  const [modo, setModo] = useState<ModoConsulta>("CONFERIR");
  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>("BEM");
  const [codigoNcmNbs, setCodigoNcmNbs] = useState("84713019");
  const [descricaoItem, setDescricaoItem] = useState("");
  const [valorLiquido, setValorLiquido] = useState("1000,00");
  const [valorProposto, setValorProposto] = useState("1324,51");
  const [recolhePorFora, setRecolhePorFora] = useState(true);
  const [aliquotaIcmsIss, setAliquotaIcmsIss] = useState(configSessao.icmsPct);
  const [aliquotaDeclaradaCbsIbs, setAliquotaDeclaradaCbsIbs] = useState("");
  const [icmsIssEditadoManual, setIcmsIssEditadoManual] = useState(false);
  const [dispensaPresencial, setDispensaPresencial] = useState(false);
  const [monofasico, setMonofasico] = useState(false);
  const [gavetaAberta, setGavetaAberta] = useState(false);

  const [opcaoSelecionada, setOpcaoSelecionada] =
    useState<OpcaoClassificacaoFiscal | null>(null);
  const [consultaReceita, setConsultaReceita] =
    useState<ResultadoConsultaReceita | null>(null);

  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemComRegra[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const [copiadoChat, setCopiadoChat] = useState(false);

  const regraSeqRef = useRef(0);

  // Sincroniza alíquota padrão da sessão quando usuário ainda não editou manualmente
  useEffect(() => {
    if (!recolhePorFora || icmsIssEditadoManual) return;
    setAliquotaIcmsIss(
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct
    );
  }, [
    configSessao.icmsPct,
    configSessao.issPct,
    icmsIssEditadoManual,
    recolhePorFora,
    tipoOperacao,
  ]);

  // Autocomplete NCM/NBS (debounce 150ms) já trazendo a regra oficial
  useEffect(() => {
    const query = codigoNcmNbs.trim();
    if (query.length < 2) {
      setSugestoesCatalogo([]);
      setBuscandoCatalogo(false);
      return;
    }

    let ativo = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBuscandoCatalogo(true);
      try {
        const params = new URLSearchParams({
          q: query,
          tipo: tipoOperacao,
          incluirRegra: "true",
          dataReferencia: `${configSessao.anoFiscal}-01-01`,
        });
        const res = await fetch(`/api/catalogo?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok || !ativo) return;
        const data: unknown = await res.json();
        if (!ativo) return;
        const lista = extrairSugestoesComRegra(data, tipoOperacao);
        setSugestoesCatalogo(lista);

        // Se o código digitado bate exatamente com um item retornado, aplica a regra automaticamente
        const digitos = query.replace(/\D/g, "");
        if (digitos.length >= 8) {
          const exato = lista.find(
            (item) => item.codigo.replace(/\D/g, "") === digitos
          );
          if (exato?.regra) {
            setConsultaReceita(exato.regra);
          }
        }
      } catch {
        if (ativo) setSugestoesCatalogo([]);
      } finally {
        if (ativo) setBuscandoCatalogo(false);
      }
    }, 150);

    return () => {
      ativo = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [codigoNcmNbs, configSessao.anoFiscal, tipoOperacao]);

  // Fallback leve via /api/simular apenas se usuário digitar código completo manualmente e regra ainda não veio do catálogo
  useEffect(() => {
    const digitos = codigoNcmNbs.replace(/\D/g, "");
    const tamanhoCompleto = tipoOperacao === "BEM" ? 8 : 9;
    if (digitos.length !== tamanhoCompleto || consultaReceita) return;

    const seq = ++regraSeqRef.current;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch("/api/simular", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            input: {
              id: "consulta-regra-lookup",
              numeroItem: "CR-01",
              descricao: "Lookup Regra",
              codigoNcmNbs: digitos,
              tipoOperacao,
              quantidade: "1",
              recolheCbsIbsPorFora: true,
              valorLiquidoBase: "100",
            },
            configSessao,
          }),
        });
        if (!res.ok || seq !== regraSeqRef.current) return;
        const data = (await res.json()) as SimularApiResponse;
        if (seq === regraSeqRef.current && data.consultaReceita) {
          setConsultaReceita(data.consultaReceita);
        }
      } catch {
        // Silencioso: motor local 0ms já segue operando normalmente
      }
    }, 220);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [codigoNcmNbs, configSessao, consultaReceita, tipoOperacao]);

  const opcaoEfetiva = useMemo<OpcaoClassificacaoFiscal | null>(() => {
    if (opcaoSelecionada) return opcaoSelecionada;
    if (
      consultaReceita &&
      consultaReceita.estado !== "MULTIPLAS_REGRAS" &&
      consultaReceita.opcoes.length > 0
    ) {
      return consultaReceita.opcoes[0] ?? null;
    }
    return null;
  }, [consultaReceita, opcaoSelecionada]);

  const inputSimulacao = useMemo<InputCalculoItem | null>(() => {
    const vl = normalizarDecimalPositivo(valorLiquido, false);
    if (!vl) return null;

    const vp =
      modo === "CONFERIR"
        ? normalizarDecimalPositivo(valorProposto, false)
        : undefined;
    if (modo === "CONFERIR" && !vp) return null;

    const aliqIcmsIss = recolhePorFora
      ? normalizarDecimalPositivo(aliquotaIcmsIss, true) ?? "0"
      : "0";
    const aliqDeclarada = recolhePorFora
      ? normalizarDecimalPositivo(aliquotaDeclaradaCbsIbs, false)
      : undefined;

    return {
      id: "consulta-rapida",
      numeroItem: "CR-01",
      descricao: descricaoItem.trim() || "Consulta Rápida Pregão",
      codigoNcmNbs: codigoNcmNbs.trim() || undefined,
      tipoOperacao,
      quantidade: "1",
      recolheCbsIbsPorFora: recolhePorFora,
      dispensaPresencial,
      monofasico:
        monofasico || Boolean(opcaoEfetiva?.aliquotaUniformeMonofasica),
      valorLiquidoBase: vl,
      precoFinalProposto: vp,
      aliquotaIcmsIssPct: aliqIcmsIss,
      aliquotaDeclaradaCbsIbsPct: aliqDeclarada,
      opcaoClassificacao: opcaoEfetiva,
    };
  }, [
    aliquotaDeclaradaCbsIbs,
    aliquotaIcmsIss,
    codigoNcmNbs,
    descricaoItem,
    dispensaPresencial,
    modo,
    monofasico,
    opcaoEfetiva,
    recolhePorFora,
    tipoOperacao,
    valorLiquido,
    valorProposto,
  ]);

  // Motor síncrono 0ms no client (zero latência de rede)
  const resultado = useMemo<ResultadoAuditoriaItem | null>(() => {
    if (!inputSimulacao) return null;
    return auditarItem(inputSimulacao, configSessao);
  }, [configSessao, inputSimulacao]);

  const totaisCbsIbs = useMemo(() => {
    if (!resultado) return null;
    return calcularTotaisCbsIbs(resultado.cenarioAtivo);
  }, [resultado]);

  const marcosReferencia = useMemo(() => {
    if (!resultado) return null;
    const cenarioA = configSessao.ivaNaBaseIcmsIss
      ? resultado.cenarioAlternativo
      : resultado.cenarioAtivo;
    const cenarioB = configSessao.ivaNaBaseIcmsIss
      ? resultado.cenarioAtivo
      : resultado.cenarioAlternativo;
    const totaisA = calcularTotaisCbsIbs(cenarioA);
    const subtotalBaseLocal = fmt2(
      d(cenarioA.valorLiquidoAuditado).plus(d(cenarioA.valorIcmsIss))
    );
    const precoSemRedutor = fmt2(
      d(cenarioA.precoTotalAuditado).plus(
        d(cenarioA.demonstrativoGov.economiaRedutorGov)
      )
    );
    return {
      cenarioA,
      cenarioB,
      totaisA,
      subtotalBaseLocal,
      precoJusto: cenarioA.precoTotalAuditado,
      precoCenarioB: cenarioB.precoTotalAuditado,
      precoSemRedutor,
    };
  }, [configSessao.ivaNaBaseIcmsIss, resultado]);

  const aliqDeclaradaNormalizada = recolhePorFora
    ? normalizarDecimalPositivo(aliquotaDeclaradaCbsIbs, false)
    : undefined;

  const diagnostico = useMemo<ResultadoDiagnosticoLance | null>(() => {
    if (!resultado || !marcosReferencia || modo !== "CONFERIR") return null;
    return diagnosticarLanceConsulta({
      valorLiquidoBase: marcosReferencia.cenarioA.valorLiquidoAuditado,
      subtotalBaseLocal: marcosReferencia.subtotalBaseLocal,
      precoJusto: marcosReferencia.precoJusto,
      precoCenarioB: marcosReferencia.precoCenarioB,
      precoSemRedutor: marcosReferencia.precoSemRedutor,
      ivaJusto: marcosReferencia.totaisA.totalComRedutor,
      ivaCheio: marcosReferencia.totaisA.totalSemRedutor,
      aliquotaEfetivaPct: marcosReferencia.totaisA.aliqComRedutor,
      aliquotaCheiaPct: marcosReferencia.totaisA.aliqSemRedutor,
      lanceProposto: resultado.cenarioAtivo.precoTotalProposto,
      aliquotaDeclaradaPct: aliqDeclaradaNormalizada ?? null,
      elegivelRedutorGov: resultado.aplicaRedutorGov,
      recolheCbsIbsPorFora: recolhePorFora,
      ivaNaBaseAtivo: configSessao.ivaNaBaseIcmsIss,
    });
  }, [
    aliqDeclaradaNormalizada,
    configSessao.ivaNaBaseIcmsIss,
    marcosReferencia,
    modo,
    recolhePorFora,
    resultado,
  ]);

  const opcoesClassificacao = consultaReceita?.opcoes ?? [];
  const pendenteEscolhaRegra =
    consultaReceita?.estado === "MULTIPLAS_REGRAS" && !opcaoSelecionada;
  const mostrarSeletorCClass =
    opcoesClassificacao.length > 1 || pendenteEscolhaRegra;
  const cClassAtivoId =
    opcaoSelecionada?.cltrId ?? opcoesClassificacao[0]?.cltrId ?? "";

  const alertaEfetivo: CodigoAlerta = pendenteEscolhaRegra
    ? "REVISAO_MANUAL_NCM"
    : resultado?.alerta ?? "OK";

  const usarDiagnosticoV2 =
    modo === "CONFERIR" &&
    diagnostico !== null &&
    !pendenteEscolhaRegra &&
    alertaEfetivo !== "INCONSISTENCIA_ENTRADA";

  const vereditoHumano =
    usarDiagnosticoV2 && diagnostico && totaisCbsIbs
      ? obterVereditoDiagnostico({
          diagnostico,
          anoFiscal: configSessao.anoFiscal,
          aliqEfetivaFmt: fmtPctLimpo(totaisCbsIbs.aliqComRedutor),
          excessoAlemCheioFmt: formatarMoedaBRL(diagnostico.excessoAlemCheio),
        })
      : obterVereditoHumano(
          alertaEfetivo,
          configSessao.anoFiscal,
          configSessao.ivaNaBaseIcmsIss
        );
  const bloqueiaCopiaChat =
    alertaEfetivo === "REVISAO_MANUAL_NCM" ||
    alertaEfetivo === "INCONSISTENCIA_ENTRADA";

  // Proporções da Mini Cascata Visual 100% em decimal.js
  const cascata = useMemo(() => {
    if (!resultado || !totaisCbsIbs) return null;
    const cen = resultado.cenarioAtivo;
    const total = d(cen.precoTotalAuditado);
    const base = d(cen.valorLiquidoAuditado);
    const icms = d(cen.valorIcmsIss);
    const cbsIbs = d(totaisCbsIbs.totalComRedutor);

    if (total.lte(ZERO)) {
      return { baseW: "100%", icmsW: "0%", cbsIbsW: "0%" };
    }
    const cem = d("100");
    const basePct = base.div(total).times(cem);
    const icmsPct = icms.div(total).times(cem);
    const cbsIbsPct = cem.minus(basePct).minus(icmsPct);

    return {
      baseW: `${DecimalClamp(basePct)}%`,
      icmsW: `${DecimalClamp(icmsPct)}%`,
      cbsIbsW: `${DecimalClamp(cbsIbsPct)}%`,
    };
  }, [resultado, totaisCbsIbs]);

  const precoSemRedutorTeto = resultado
    ? fmt2(
        d(resultado.cenarioAtivo.precoTotalAuditado).plus(
          d(resultado.cenarioAtivo.demonstrativoGov.economiaRedutorGov)
        )
      )
    : "0.00";

  const temPersonalizacao =
    icmsIssEditadoManual ||
    dispensaPresencial ||
    monofasico ||
    Boolean(aliqDeclaradaNormalizada);

  const aliqTagLabel = recolhePorFora
    ? tipoOperacao === "BEM"
      ? `ICMS ${configSessao.uf} ${fmtPctLimpo(normalizarDecimalPositivo(aliquotaIcmsIss, true) ?? "0")}`
      : `ISS ${fmtPctLimpo(normalizarDecimalPositivo(aliquotaIcmsIss, true) ?? "0")}`
    : "Simples (DAS)";

  const handleTrocarTipo = (novoTipo: TipoOperacao) => {
    setTipoOperacao(novoTipo);
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setSugestoesCatalogo([]);
    setIcmsIssEditadoManual(false);
    if (recolhePorFora) {
      setAliquotaIcmsIss(
        novoTipo === "BEM" ? configSessao.icmsPct : configSessao.issPct
      );
    }
  };

  const handleTrocarRegime = (ehRegular: boolean) => {
    setRecolhePorFora(ehRegular);
    if (!ehRegular) {
      setAliquotaIcmsIss("0,00");
      setIcmsIssEditadoManual(false);
      return;
    }
    const padrao =
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct;
    const conv = tentarConverterDecimal(aliquotaIcmsIss);
    if (!conv.presente || !conv.valido || !conv.valor || conv.valor.isZero()) {
      setAliquotaIcmsIss(padrao);
    }
  };

  const handleSelecionarSugestao = (sug: CatalogoItemComRegra) => {
    setCodigoNcmNbs(sug.codigo);
    if (sug.descricao) setDescricaoItem(sug.descricao);
    setOpcaoSelecionada(null);
    setConsultaReceita(sug.regra ?? null);
    setMostrarSugestoes(false);
  };

  const handleTrocarCClassTrib = (cltrIdStr: string) => {
    if (!consultaReceita?.opcoes) return;
    const encontrada =
      consultaReceita.opcoes.find((op) => String(op.cltrId) === cltrIdStr) ??
      null;
    setOpcaoSelecionada(encontrada);
  };

  const handleLimpar = () => {
    setCodigoNcmNbs("");
    setDescricaoItem("");
    setValorLiquido("");
    setValorProposto("");
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setDispensaPresencial(false);
    setMonofasico(false);
    setRecolhePorFora(true);
    setIcmsIssEditadoManual(false);
    setAliquotaDeclaradaCbsIbs("");
    setAliquotaIcmsIss(
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct
    );
  };

  const handleCopiarChat = async () => {
    if (!resultado || bloqueiaCopiaChat) return;
    let texto: string;
    if (usarDiagnosticoV2 && diagnostico && marcosReferencia && totaisCbsIbs) {
      const cen = resultado.cenarioAtivo;
      const codigo = resultado.input.codigoNcmNbs?.trim();
      const refCodigo = codigo
        ? `${resultado.input.tipoOperacao === "BEM" ? "NCM" : "NBS"} ${formatarCodigoCatalogo(codigo, resultado.input.tipoOperacao)}`
        : resultado.input.tipoOperacao === "BEM"
          ? "produto"
          : "serviço";
      const regimeTxt = resultado.input.recolheCbsIbsPorFora
        ? "Regime Regular / Simples Híbrido (CBS/IBS por fora)"
        : "Simples Nacional (DAS/MEI)";
      texto = gerarMensagemChatConsulta({
        diagnostico,
        anoFiscal: configSessao.anoFiscal,
        uf: configSessao.uf,
        refCodigo,
        regimeTxt,
        elegivelRedutorGov: resultado.aplicaRedutorGov,
        valorBaseFmt: formatarMoedaBRL(cen.valorLiquidoAuditado),
        icmsAliqFmt: fmtPctLimpo(cen.aliquotaIcmsIssAplicadaPct),
        aliqEfetivaFmt: fmtPctLimpo(totaisCbsIbs.aliqComRedutor),
        aliqCheiaFmt: fmtPctLimpo(totaisCbsIbs.aliqSemRedutor),
        lanceFmt: formatarMoedaBRL(cen.precoTotalProposto),
        precoTetoFmt: formatarMoedaBRL(diagnostico.precoTeto),
        precoCheioFmt: formatarMoedaBRL(marcosReferencia.precoSemRedutor),
        ivaJustoFmt: formatarMoedaBRL(marcosReferencia.totaisA.totalComRedutor),
        ivaImplicitoFmt: diagnostico.ivaImplicito
          ? formatarMoedaBRL(diagnostico.ivaImplicito)
          : null,
        excessoAlemCheioFmt: formatarMoedaBRL(diagnostico.excessoAlemCheio),
        diferencaAbsFmt: formatarMoedaBRL(
          fmt2(d(diagnostico.diferencaReais).abs())
        ),
        diferencaPctFmt: fmtPctLimpo(
          d(diagnostico.diferencaPct).abs().toString()
        ),
        ivaNaBaseAtivo: configSessao.ivaNaBaseIcmsIss,
      });
    } else {
      texto = gerarJustificativaChatPregao({
        modo,
        alerta: alertaEfetivo,
        resultado,
        anoFiscal: configSessao.anoFiscal,
        uf: configSessao.uf,
        ivaNaBaseIcmsIss: configSessao.ivaNaBaseIcmsIss,
      });
    }
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoChat(true);
      setTimeout(() => setCopiadoChat(false), 2200);
    } catch {
      setCopiadoChat(false);
    }
  };

  const handleEnviarEqualizador = () => {
    abrirNoEqualizador({
      tipoOperacao,
      codigoNcmNbs: codigoNcmNbs.trim() || undefined,
      descricao: descricaoItem.trim() || undefined,
      aliquotaIcmsIssPct: recolhePorFora
        ? aliquotaIcmsIss
        : tipoOperacao === "BEM"
          ? configSessao.icmsPct
          : configSessao.issPct,
      dispensaPresencial,
      monofasico,
      opcaoClassificacao: opcaoEfetiva,
      consultaReceita,
      fornecedorInicial: {
        recolheCbsIbsPorFora: recolhePorFora,
        modoEntrada: modo === "CONFERIR" ? "PRECO_FINAL" : "VALOR_LIQUIDO",
        valorLiquidoBase: valorLiquido,
        precoFinalProposto: modo === "CONFERIR" ? valorProposto : undefined,
      },
    });
  };

  const diffReais = resultado
    ? d(resultado.cenarioAtivo.diferencaTotalReais)
    : ZERO;
  const diffAcima = diffReais.gt(ZERO);

  return (
    <div className="grid grid-cols-1 gap-4 pb-16 lg:grid-cols-12">
      {/* COLUNA ESQUERDA: 3 Passos Compactos (Sem Scroll) */}
      <section className="lg:col-span-5">
        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          {/* Cabeçalho Limpo */}
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                  Consulta Rápida
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                  Instantâneo
                </span>
              </div>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Confira um lance na hora durante o pregão e copie a mensagem
                pronta para o chat.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <BotaoComoUsar tela="consulta" />
              <button
                type="button"
                onClick={handleLimpar}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Limpar</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {/* PASSO 1 — O que você quer fazer? */}
            <div className="space-y-2 rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3 dark:border-white/[0.06] dark:bg-[#18181B]/40">
              <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                1. O que você quer fazer?
              </span>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModo("CONFERIR")}
                  className={`h-8 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    modo === "CONFERIR"
                      ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                      : "border-zinc-900/[0.08] bg-white text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                  }`}
                >
                  Conferir lance do fornecedor
                </button>
                <button
                  type="button"
                  onClick={() => setModo("TETO")}
                  className={`h-8 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    modo === "TETO"
                      ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                      : "border-zinc-900/[0.08] bg-white text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                  }`}
                >
                  Descobrir preço justo
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 pt-0.5">
                <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Tipo do item
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["BEM", "SERVICO"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => handleTrocarTipo(t)}
                      className={`h-7 rounded-md border px-2.5 text-[11px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                        tipoOperacao === t
                          ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                          : "border-zinc-900/[0.08] bg-white text-zinc-600 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
                      }`}
                    >
                      {t === "BEM" ? "Produto (ICMS)" : "Serviço (ISS)"}
                    </button>
                  ))}
                </div>
              </div>

              {/* Busca NCM/NBS Opcional */}
              <div className="relative pt-0.5">
                <label
                  htmlFor="consulta-ncm-search"
                  className="mb-1 flex items-center justify-between text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                >
                  <span>Produto ou código NCM/NBS (opcional)</span>
                  {buscandoCatalogo && (
                    <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                      Buscando...
                    </span>
                  )}
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="consulta-ncm-search"
                    type="text"
                    value={codigoNcmNbs}
                    onFocus={() => setMostrarSugestoes(true)}
                    onBlur={() =>
                      setTimeout(() => setMostrarSugestoes(false), 180)
                    }
                    onChange={(e) => {
                      setCodigoNcmNbs(e.target.value);
                      setOpcaoSelecionada(null);
                      setConsultaReceita(null);
                      setMostrarSugestoes(true);
                    }}
                    placeholder={
                      tipoOperacao === "BEM"
                        ? "Ex.: arroz, diesel, 8471.30.19..."
                        : "Ex.: limpeza, vigilância, código NBS..."
                    }
                    className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white pl-8 pr-3 font-mono text-xs tabular-nums text-zinc-950 placeholder:font-sans placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Só preencha se quiser checar isenção (ex.: arroz, saúde,
                  combustível).
                </p>

                {mostrarSugestoes && sugestoesCatalogo.length > 0 && (
                  <ul className="absolute z-20 mt-1 max-h-48 w-full overflow-y-auto rounded-xl border border-zinc-900/[0.10] bg-white p-1 shadow-lg obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
                    {sugestoesCatalogo.map((sug, idx) => (
                      <li key={`${sug.codigo}-${idx}`}>
                        <button
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            handleSelecionarSugestao(sug);
                          }}
                          className="flex w-full items-start gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors duration-150 hover:bg-zinc-100 dark:hover:bg-[#18181B]"
                        >
                          <span className="shrink-0 font-mono font-medium tabular-nums text-blue-600 dark:text-blue-400">
                            {formatarCodigoCatalogo(sug.codigo, sug.tipo)}
                          </span>
                          <span className="line-clamp-2 text-zinc-700 dark:text-zinc-300">
                            {sug.descricao || "Sem descrição"}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Seletor violeta inline se houver múltiplas regras */}
              {mostrarSeletorCClass && opcoesClassificacao.length > 0 && (
                <div className="rounded-lg border border-violet-500/30 bg-violet-500/[0.07] p-2.5">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-violet-800 dark:text-violet-300">
                      Escolha a regra da Receita para este item
                    </span>
                    <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-700 dark:text-violet-300">
                      {opcoesClassificacao.length} opções
                    </span>
                  </div>
                  <select
                    aria-label="Selecionar enquadramento tributário"
                    value={String(cClassAtivoId)}
                    onChange={(e) => handleTrocarCClassTrib(e.target.value)}
                    className="h-8 w-full rounded-lg border border-violet-500/25 bg-white px-2 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-100"
                  >
                    {opcoesClassificacao.map((op) => (
                      <option key={op.cltrId} value={String(op.cltrId)}>
                        Redução {fmtPctLimpo(op.reducaoCbsPct)} — {op.descricao}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* PASSO 2 — Valores e empresa */}
            <div className="space-y-2.5 rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3 dark:border-white/[0.06] dark:bg-[#18181B]/40">
              <span className="block text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                2. Valores e empresa
              </span>

              <div
                className={`grid grid-cols-1 gap-2.5 ${
                  modo === "CONFERIR" ? "sm:grid-cols-2" : ""
                }`}
              >
                <div>
                  <label
                    htmlFor="consulta-vl-liquido"
                    className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    <span>Preço base (sem impostos)</span>
                    <DicaCampo texto="Valor líquido do produto ou serviço antes de incluir ICMS/ISS e CBS/IBS." />
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-500">
                      R$
                    </span>
                    <input
                      id="consulta-vl-liquido"
                      type="text"
                      inputMode="decimal"
                      value={valorLiquido}
                      onChange={(e) => setValorLiquido(e.target.value)}
                      placeholder="1000,00"
                      className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-white pl-8 pr-2.5 font-mono text-sm font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                    />
                  </div>
                </div>

                {modo === "CONFERIR" && (
                  <div>
                    <label
                      htmlFor="consulta-vl-proposto"
                      className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      <span>Lance do fornecedor (R$)</span>
                      <DicaCampo texto="Valor total ofertado pela empresa no pregão (já com todos os impostos)." />
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-500">
                        R$
                      </span>
                      <input
                        id="consulta-vl-proposto"
                        type="text"
                        inputMode="decimal"
                        value={valorProposto}
                        onChange={(e) => setValorProposto(e.target.value)}
                        placeholder="1324,51"
                        className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-white pl-8 pr-2.5 font-mono text-sm font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                      />
                    </div>
                  </div>
                )}
              </div>

              <div>
                <CampoCnpj
                  ufSessao={configSessao.uf}
                  onResultado={(dados) => {
                    if (dados.regime2027 === "SIMPLES_DAS") {
                      handleTrocarRegime(false);
                    } else if (dados.regime2027 === "REGULAR") {
                      handleTrocarRegime(true);
                    }
                  }}
                />
                <span className="mb-1.5 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300">
                  Regime da empresa
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTrocarRegime(true)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      recolhePorFora
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-300"
                        : "border-zinc-900/[0.08] bg-white text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                    }`}
                  >
                    <span className="block text-xs font-medium">
                      Regime Regular / Híbrido
                    </span>
                    <span className="block text-[10px] opacity-80">
                      tem desconto gov. 39,7%
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTrocarRegime(false)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      !recolhePorFora
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-300"
                        : "border-zinc-900/[0.08] bg-white text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                    }`}
                  >
                    <span className="block text-xs font-medium">
                      Simples Nacional (DAS) / MEI
                    </span>
                    <span className="block text-[10px] opacity-80">
                      guia única · sem desconto
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* PASSO 3 — Gaveta recolhida: Ajustar alíquota ou exceções */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 dark:border-white/[0.08] dark:bg-[#18181B]/40">
              <button
                type="button"
                onClick={() => setGavetaAberta((prev) => !prev)}
                aria-expanded={gavetaAberta}
                className="flex w-full items-center justify-between gap-2 px-3 py-2.5 text-left transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:hover:text-zinc-100"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-zinc-500" />
                    <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                      Ajustar alíquota ou exceções (opcional)
                    </span>
                    {temPersonalizacao && (
                      <span className="rounded-full border border-blue-500/30 bg-blue-500/15 px-2 py-0.5 text-[10px] font-medium text-blue-700 dark:text-blue-300">
                        Personalizado
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-zinc-500">
                    <span className="rounded border border-zinc-900/[0.08] bg-white px-1.5 py-0.5 font-mono tabular-nums dark:border-white/[0.08] dark:bg-[#111113]">
                      {aliqTagLabel}
                    </span>
                    {recolhePorFora && aliqDeclaradaNormalizada && (
                      <span className="rounded border border-blue-500/25 bg-blue-500/10 px-1.5 py-0.5 font-mono tabular-nums text-blue-700 dark:text-blue-300">
                        Proposta: {fmtPctLimpo(aliqDeclaradaNormalizada)}
                      </span>
                    )}
                    {dispensaPresencial && (
                      <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-700 dark:text-amber-400">
                        Dispensa Presencial
                      </span>
                    )}
                    {monofasico && (
                      <span className="rounded border border-amber-500/25 bg-amber-500/10 px-1.5 py-0.5 text-amber-700 dark:text-amber-400">
                        Combustível
                      </span>
                    )}
                  </div>
                </div>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
                    gavetaAberta ? "rotate-180" : ""
                  }`}
                />
              </button>

              {gavetaAberta && (
                <div className="space-y-2.5 border-t border-zinc-900/[0.06] p-3 dark:border-white/[0.06]">
                  <div>
                    <label
                      htmlFor="consulta-icms-iss"
                      className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Alíquota ICMS/ISS (%)
                    </label>
                    <input
                      id="consulta-icms-iss"
                      type="text"
                      inputMode="decimal"
                      disabled={!recolhePorFora}
                      value={aliquotaIcmsIss}
                      onChange={(e) => {
                        setIcmsIssEditadoManual(true);
                        setAliquotaIcmsIss(e.target.value);
                      }}
                      className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-3 font-mono text-xs tabular-nums text-zinc-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="consulta-aliq-declarada"
                      className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      <span>
                        Alíquota CBS/IBS escrita na proposta (%) — opcional
                      </span>
                      <DicaCampo texto="Se o fornecedor informou o percentual de CBS/IBS na planilha ou proposta, digite aqui para confirmar o diagnóstico com 100% de certeza." />
                    </label>
                    <input
                      id="consulta-aliq-declarada"
                      type="text"
                      inputMode="decimal"
                      disabled={!recolhePorFora}
                      placeholder="Ex.: 10,50"
                      value={aliquotaDeclaradaCbsIbs}
                      onChange={(e) =>
                        setAliquotaDeclaradaCbsIbs(e.target.value)
                      }
                      className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-3 font-mono text-xs tabular-nums text-zinc-950 placeholder:text-zinc-400 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100 dark:placeholder:text-zinc-500"
                    />
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={dispensaPresencial}
                      onChange={(e) => setDispensaPresencial(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-[#111113]"
                    />
                    <span>Compra presencial por dispensa (Art. 472, I)</span>
                    <DicaCampo texto="Compras presenciais por dispensa de licitação não recebem o desconto de 39,7% em CBS/IBS." />
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                    <input
                      type="checkbox"
                      checked={monofasico}
                      onChange={(e) => setMonofasico(e.target.checked)}
                      className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-[#111113]"
                    />
                    <span>Combustível ou item monofásico (Art. 472, II)</span>
                    <DicaCampo texto="Itens com imposto concentrado na fábrica ou distribuidora (como combustíveis) não aplicam o desconto de 39,7%." />
                  </label>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* COLUNA DIREITA: Veredito Visual "Bateu o Olho, Entendeu" */}
      <section className="space-y-3.5 lg:col-span-7">
        {/* Barra Superior de Cenário */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-900/[0.08] bg-white px-4 py-2.5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          <div className="text-xs text-zinc-700 dark:text-zinc-300">
            <span className="font-mono tabular-nums text-zinc-500">
              {configSessao.anoFiscal} · {configSessao.uf}
            </span>
            <span className="mx-2 text-zinc-400">·</span>
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              {configSessao.ivaNaBaseIcmsIss
                ? "Cenário B (IVA na base)"
                : "Cenário A (Mais seguro)"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              IVA na base
            </span>
            <button
              type="button"
              role="switch"
              aria-label="Alternar IVA na base de ICMS/ISS"
              aria-checked={configSessao.ivaNaBaseIcmsIss}
              onClick={() =>
                atualizarConfigSessao({
                  ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss,
                })
              }
              className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                configSessao.ivaNaBaseIcmsIss
                  ? "bg-blue-600"
                  : "bg-zinc-300 dark:bg-zinc-700"
              }`}
            >
              <span
                className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                  configSessao.ivaNaBaseIcmsIss
                    ? "translate-x-4"
                    : "translate-x-0"
                }`}
              />
            </button>
            <DicaCampo texto="Define se o novo imposto entra na base do ICMS/ISS. Na dúvida, mantenha desligado (Cenário A — mais seguro para o órgão)." />
          </div>
        </div>

        {resultado && totaisCbsIbs && cascata ? (
          <div className="space-y-3.5">
            {/* Card Principal de Veredito */}
            <div
              className={`rounded-xl border bg-white p-4 obs-hairline dark:bg-[#111113] ${
                modo === "CONFERIR"
                  ? vereditoHumano.classeBorda
                  : "border-zinc-900/[0.08] dark:border-white/[0.08]"
              }`}
            >
              {modo === "CONFERIR" ? (
                <div className="space-y-3.5">
                  {/* Selo + Título Humano */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${vereditoHumano.classeSelo}`}
                      >
                        {vereditoHumano.selo}
                      </span>
                      <span className="text-[11px] text-zinc-500">
                        {resultado.aplicaRedutorGov
                          ? "Item elegível ao desconto de 39,7%"
                          : "Sem desconto 39,7% (Simples / Exceção)"}
                      </span>
                    </div>
                    <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {vereditoHumano.titulo}
                    </h3>
                  </div>

                  {/* Placar Lado a Lado (3 colunas limpas) */}
                  <div className="grid grid-cols-1 gap-2.5 font-mono tabular-nums sm:grid-cols-3">
                    <div className="rounded-lg border border-zinc-900/[0.06] bg-zinc-50 p-3 dark:border-white/[0.06] dark:bg-[#18181B]">
                      <span className="font-sans text-[11px] text-zinc-500">
                        Fornecedor pediu
                      </span>
                      <p className="mt-1 text-lg font-semibold text-zinc-900 dark:text-zinc-100">
                        {formatarMoedaBRL(
                          resultado.cenarioAtivo.precoTotalProposto
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg border border-blue-500/30 bg-blue-500/[0.08] p-3">
                      <span className="font-sans text-[11px] font-medium text-blue-700 dark:text-blue-300">
                        Preço justo (teto)
                      </span>
                      <p className="mt-1 text-lg font-bold text-zinc-950 dark:text-zinc-50">
                        {formatarMoedaBRL(
                          resultado.cenarioAtivo.precoTotalAuditado
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-900/[0.06] bg-zinc-50 p-3 dark:border-white/[0.06] dark:bg-[#18181B]">
                      <span className="font-sans text-[11px] text-zinc-500">
                        Diferença
                      </span>
                      <p
                        className={`mt-1 text-lg font-semibold ${
                          (usarDiagnosticoV2
                            ? diagnostico?.status === "LANCE_ACEITAVEL"
                            : alertaEfetivo === "OK") || !diffAcima
                            ? "text-emerald-600 dark:text-emerald-400"
                            : "text-rose-600 dark:text-rose-400"
                        }`}
                      >
                        {diffAcima ? "+" : ""}
                        {formatarMoedaBRL(
                          resultado.cenarioAtivo.diferencaTotalReais
                        )}
                      </p>
                      <span className="text-[11px] text-zinc-500">
                        ({diffAcima ? "+" : ""}
                        {fmtPctLimpo(
                          resultado.cenarioAtivo.diferencaPercentual
                        )}
                        )
                      </span>
                    </div>
                  </div>

                  {/* Régua Visual dos 3 Marcos */}
                  {usarDiagnosticoV2 &&
                    diagnostico &&
                    marcosReferencia &&
                    diagnostico.regua.mostrarRegua && (
                      <div className="space-y-2 rounded-lg border border-zinc-900/[0.06] bg-zinc-50/80 p-3 dark:border-white/[0.06] dark:bg-[#18181B]/60">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-medium text-zinc-700 dark:text-zinc-300">
                            Onde o lance caiu na régua de preços
                          </span>
                          <span className="font-mono tabular-nums text-zinc-500">
                            Lance:{" "}
                            <strong className="text-zinc-900 dark:text-zinc-100">
                              {formatarMoedaBRL(
                                resultado.cenarioAtivo.precoTotalProposto
                              )}
                            </strong>
                          </span>
                        </div>

                        <div className="relative pt-5 pb-1">
                          {/* Pin do Lance */}
                          <div
                            style={{ left: `${diagnostico.regua.posLance}%` }}
                            className="absolute top-0 -translate-x-1/2"
                          >
                            <span className="inline-flex items-center rounded bg-zinc-900 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-white shadow-sm dark:bg-zinc-100 dark:text-zinc-950">
                              Lance
                            </span>
                          </div>

                          {/* Barra por Zonas */}
                          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                            <div
                              style={{ width: `${diagnostico.regua.posJusto}%` }}
                              className="absolute inset-y-0 left-0 bg-emerald-500/75"
                            />
                            <div
                              style={{
                                left: `${diagnostico.regua.posJusto}%`,
                                width: `${diagnostico.regua.posCheio - diagnostico.regua.posJusto}%`,
                              }}
                              className="absolute inset-y-0 bg-amber-400/70 dark:bg-amber-500/60"
                            />
                            <div
                              style={{
                                left: `${diagnostico.regua.posCheio}%`,
                                right: 0,
                              }}
                              className="absolute inset-y-0 bg-rose-500/75"
                            />
                          </div>

                          {/* Marcações Fixas dos 3 Marcos */}
                          <span
                            style={{ left: `${diagnostico.regua.posJusto}%` }}
                            title={`Justo 39,7%: ${formatarMoedaBRL(marcosReferencia.precoJusto)}`}
                            className="absolute top-4 h-4 w-0.5 -translate-x-1/2 bg-emerald-700 dark:bg-emerald-300"
                          />
                          {diagnostico.regua.posCenarioB !== null && (
                            <span
                              style={{
                                left: `${diagnostico.regua.posCenarioB}%`,
                              }}
                              title={`Cenário B: ${formatarMoedaBRL(marcosReferencia.precoCenarioB)}`}
                              className="absolute top-4 h-4 w-0.5 -translate-x-1/2 bg-amber-700 dark:bg-amber-300"
                            />
                          )}
                          <span
                            style={{ left: `${diagnostico.regua.posCheio}%` }}
                            title={`Sem desconto: ${formatarMoedaBRL(marcosReferencia.precoSemRedutor)}`}
                            className="absolute top-4 h-4 w-0.5 -translate-x-1/2 bg-rose-700 dark:bg-rose-300"
                          />
                          <span
                            style={{ left: `${diagnostico.regua.posLance}%` }}
                            className="absolute top-[18px] h-3.5 w-3.5 -translate-x-1/2 rounded-full border-2 border-white bg-zinc-950 shadow dark:border-zinc-950 dark:bg-white"
                          />
                        </div>

                        {/* Legenda dos 3 Marcos sem esmagamento */}
                        <div className="grid grid-cols-1 gap-1.5 pt-1 text-[11px] sm:grid-cols-3">
                          <div className="flex items-center justify-between rounded bg-white/80 px-2 py-1 dark:bg-[#111113]/80">
                            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                              <span className="h-2 w-2 rounded-full bg-emerald-500" />
                              Justo 39,7%
                            </span>
                            <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatarMoedaBRL(marcosReferencia.precoJusto)}
                            </span>
                          </div>
                          {diagnostico.regua.posCenarioB !== null && (
                            <div className="flex items-center justify-between rounded bg-white/80 px-2 py-1 dark:bg-[#111113]/80">
                              <span className="flex items-center gap-1.5 text-amber-700 dark:text-amber-400">
                                <span className="h-2 w-2 rounded-full bg-amber-500" />
                                Cenário B
                              </span>
                              <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                                {formatarMoedaBRL(
                                  marcosReferencia.precoCenarioB
                                )}
                              </span>
                            </div>
                          )}
                          <div className="flex items-center justify-between rounded bg-white/80 px-2 py-1 dark:bg-[#111113]/80">
                            <span className="flex items-center gap-1.5 text-rose-700 dark:text-rose-400">
                              <span className="h-2 w-2 rounded-full bg-rose-500" />
                              Sem desconto
                            </span>
                            <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                              {formatarMoedaBRL(
                                marcosReferencia.precoSemRedutor
                              )}
                            </span>
                          </div>
                        </div>
                      </div>
                    )}

                  {/* Prova de Imposto: CBS+IBS Legal Devido vs. Implícito / Declarado */}
                  {usarDiagnosticoV2 &&
                    diagnostico &&
                    marcosReferencia &&
                    recolhePorFora && (
                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <div className="flex items-center justify-between rounded-lg border border-blue-500/20 bg-blue-500/[0.05] px-3 py-2 text-xs">
                          <span className="text-zinc-700 dark:text-zinc-300">
                            CBS+IBS devido (lei)
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                            {formatarMoedaBRL(
                              marcosReferencia.totaisA.totalComRedutor
                            )}{" "}
                            <span className="text-[11px] font-normal text-zinc-500">
                              (
                              {fmtPctLimpo(
                                marcosReferencia.totaisA.aliqComRedutor
                              )}
                              )
                            </span>
                          </span>
                        </div>

                        <div className="flex items-center justify-between rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 py-2 text-xs dark:border-white/[0.08] dark:bg-[#18181B]">
                          <span className="text-zinc-700 dark:text-zinc-300">
                            {diagnostico.aliquotaDeclaradaPct
                              ? "CBS+IBS na proposta"
                              : "CBS+IBS implícito no lance"}
                          </span>
                          <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                            {diagnostico.aliquotaDeclaradaPct ? (
                              <>
                                {fmtPctLimpo(diagnostico.aliquotaDeclaradaPct)}
                                {diagnostico.ivaImplicito && (
                                  <span className="ml-1 text-[11px] font-normal text-zinc-500">
                                    ({formatarMoedaBRL(diagnostico.ivaImplicito)})
                                  </span>
                                )}
                              </>
                            ) : (
                              <>
                                {diagnostico.ivaImplicito
                                  ? formatarMoedaBRL(diagnostico.ivaImplicito)
                                  : "—"}
                                {diagnostico.aliquotaImplicitaPct && (
                                  <span className="ml-1 text-[11px] font-normal text-zinc-500">
                                    (
                                    {fmtPctLimpo(
                                      diagnostico.aliquotaImplicitaPct
                                    )}
                                    )
                                  </span>
                                )}
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    )}
                </div>
              ) : (
                <div className="space-y-3">
                  {pendenteEscolhaRegra && (
                    <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-xs text-violet-800 dark:text-violet-300">
                      <strong className="font-semibold">
                        Escolha o enquadramento do produto:
                      </strong>{" "}
                      selecione a regra da Receita à esquerda para confirmar o
                      preço justo.
                    </div>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                      Preço justo p/ o governo
                    </span>
                    <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      Economia pública:{" "}
                      {formatarMoedaBRL(totaisCbsIbs.economiaReais)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 font-mono tabular-nums sm:grid-cols-2">
                    <div className="rounded-lg border border-blue-500/35 bg-blue-500/[0.08] p-3.5">
                      <span className="font-sans text-[11px] font-medium text-blue-700 dark:text-blue-300">
                        {resultado.aplicaRedutorGov
                          ? "Com desconto público (39,7%)"
                          : "Sem desconto público (regra do item)"}
                      </span>
                      <p className="mt-1 text-2xl font-bold text-zinc-950 dark:text-zinc-50">
                        {formatarMoedaBRL(
                          resultado.cenarioAtivo.precoTotalAuditado
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                      <span className="font-sans text-[11px] text-zinc-500">
                        Mercado Privado (sem desconto)
                      </span>
                      <p className="mt-1 text-xl font-semibold text-zinc-700 dark:text-zinc-300">
                        {formatarMoedaBRL(precoSemRedutorTeto)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Mini Cascata Visual ("De onde saiu o preço justo?") */}
              <div className="mt-3.5 space-y-2 border-t border-zinc-900/[0.08] pt-3.5 dark:border-white/[0.08]">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    De onde saiu o preço justo?
                  </span>
                  <span className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                    = {formatarMoedaBRL(resultado.cenarioAtivo.precoTotalAuditado)}
                  </span>
                </div>

                {/* Barra Proporcional Tailwind Pura */}
                <div className="flex h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                  <div
                    style={{ width: cascata.baseW }}
                    className="bg-zinc-500 transition-all duration-150 dark:bg-zinc-400"
                    title="Preço base"
                  />
                  <div
                    style={{ width: cascata.icmsW }}
                    className="bg-amber-500 transition-all duration-150"
                    title="ICMS/ISS por dentro"
                  />
                  <div
                    style={{ width: cascata.cbsIbsW }}
                    className="bg-blue-600 transition-all duration-150"
                    title="CBS + IBS (governo)"
                  />
                </div>

                {/* 3 Linhas Compactas de Soma */}
                <div className="grid grid-cols-1 gap-1.5 text-xs sm:grid-cols-3">
                  <div className="flex items-center justify-between rounded-lg bg-zinc-50 px-2.5 py-1.5 dark:bg-[#18181B]/70">
                    <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                      <span className="h-2 w-2 rounded-full bg-zinc-500 dark:bg-zinc-400" />
                      Preço base
                    </span>
                    <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(
                        resultado.cenarioAtivo.valorLiquidoAuditado
                      )}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-zinc-50 px-2.5 py-1.5 dark:bg-[#18181B]/70">
                    <span className="flex items-center gap-1 text-zinc-600 dark:text-zinc-400">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                      <span>
                        {tipoOperacao === "BEM" ? "ICMS" : "ISS"} (
                        <span className="font-mono tabular-nums">
                          {fmtPctLimpo(
                            resultado.cenarioAtivo.aliquotaIcmsIssAplicadaPct
                          )}
                        </span>
                        )
                      </span>
                      <DicaCampo texto="Imposto cobrado por dentro do preço: ele entra na própria base de cálculo." />
                    </span>
                    <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      + {formatarMoedaBRL(resultado.cenarioAtivo.valorIcmsIss)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-zinc-50 px-2.5 py-1.5 dark:bg-[#18181B]/70">
                    <span className="flex items-center gap-1.5 text-zinc-600 dark:text-zinc-400">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-blue-600" />
                      CBS+IBS (
                      <span className="font-mono tabular-nums">
                        {fmtPctLimpo(totaisCbsIbs.aliqComRedutor)}
                      </span>
                      )
                    </span>
                    <span className="font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      + {formatarMoedaBRL(totaisCbsIbs.totalComRedutor)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Box "O que fazer agora no pregão" */}
              <div className="mt-3.5 rounded-lg border border-blue-500/20 bg-blue-500/[0.06] px-3.5 py-2.5">
                <span className="block text-[11px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                  O que fazer agora no pregão
                </span>
                <p className="mt-0.5 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {usarDiagnosticoV2 && diagnostico
                    ? gerarOrientacaoDiagnostico({
                        diagnostico,
                        anoFiscal: configSessao.anoFiscal,
                        lanceFmt: formatarMoedaBRL(
                          resultado.cenarioAtivo.precoTotalProposto
                        ),
                        tetoFmt: formatarMoedaBRL(diagnostico.precoTeto),
                        aliqEfetivaFmt: fmtPctLimpo(
                          totaisCbsIbs.aliqComRedutor
                        ),
                      })
                    : gerarOrientacaoPratica({
                        modo,
                        alerta: alertaEfetivo,
                        resultado,
                        anoFiscal: configSessao.anoFiscal,
                        ivaNaBaseIcmsIss: configSessao.ivaNaBaseIcmsIss,
                      })}
                </p>
              </div>
            </div>

            {/* Ações do Rodapé */}
            <div className="flex flex-wrap items-center gap-3 rounded-xl border border-zinc-900/[0.08] bg-white px-4 py-3 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <button
                type="button"
                disabled={bloqueiaCopiaChat}
                title={
                  bloqueiaCopiaChat
                    ? "Conclua a escolha do enquadramento ou ajuste os valores antes de copiar."
                    : undefined
                }
                onClick={() => void handleCopiarChat()}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-4 text-xs font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  copiadoChat
                    ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-blue-600 text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] hover:bg-blue-500"
                }`}
              >
                {copiadoChat ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Mensagem copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar mensagem p/ chat do pregão</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleEnviarEqualizador}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3.5 text-xs font-medium text-zinc-800 transition-colors hover:border-blue-500/40 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-200 dark:hover:text-blue-400"
              >
                <span>Comparar no Equalizador</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-6 text-center text-xs text-zinc-500 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            {modo === "CONFERIR"
              ? "Digite o preço base e o lance do fornecedor à esquerda para ver o veredito na hora."
              : "Digite o preço base sem impostos à esquerda para descobrir o preço justo na hora."}
          </div>
        )}
      </section>
    </div>
  );
}

function DecimalClamp(val: ReturnType<typeof d>): string {
  const zero = d("0");
  const cem = d("100");
  if (val.lt(zero)) return "0";
  if (val.gt(cem)) return "100";
  return val.toFixed(2);
}
