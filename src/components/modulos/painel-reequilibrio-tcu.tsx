"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ClipboardPaste,
  Copy,
  FileText,
  Scale,
  ShieldAlert,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import { BADGES_FISCAIS } from "@/components/ui/fiscal-badge";
import { CampoCnpj } from "@/components/ui/campo-cnpj";
import { BotaoComoUsar, DicaCampo } from "@/components/ui/guia-tela";
import {
  CEM,
  DecimalFiscal,
  ZERO,
  d,
  fmt2,
  tentarConverterDecimal,
} from "@/lib/fiscal/arredondamento";
import {
  calcularReequilibrioTcu,
  gerarCurvaTabelaB1,
  gerarNotaTecnicaReequilibrioTcu,
  gerarQuadroResumoMarkdown,
  parseResumoIn05Clipboard,
  type InputReequilibrioTcu,
  type RegimeReequilibrio2026,
  type VereditoPedidoContratada,
  type VereditoReequilibrioTcu,
} from "@/lib/fiscal/reequilibrio-tcu";

const PRESETS_SERVICO = [
  { nome: "Vigilância", pct: "2" },
  { nome: "Apoio Admin", pct: "5" },
  { nome: "Limpeza", pct: "12" },
  { nome: "Manutenção", pct: "30" },
] as const;

const REGIMES_2026: Array<{
  id: RegimeReequilibrio2026;
  rotulo: string;
  aliquota?: string;
  detalhe: string;
}> = [
  {
    id: "CUMULATIVO",
    rotulo: "Lucro Presumido",
    aliquota: "3,65%",
    detalhe: "PIS/Cofins cumulativo na planilha",
  },
  {
    id: "NAO_CUMULATIVO",
    rotulo: "Lucro Real",
    aliquota: "9,25%",
    detalhe: "PIS/Cofins com desconto de créditos",
  },
  {
    id: "SIMPLES_DAS",
    rotulo: "Simples Nacional (DAS)",
    detalhe: "Guia única (sem direito a reajuste)",
  },
  {
    id: "SIMPLES_HIBRIDO",
    rotulo: "Simples Híbrido",
    detalhe: "Paga imposto novo por opção própria",
  },
];

const BADGE_VEREDITO: Record<
  VereditoReequilibrioTcu,
  { rotulo: string; classe: string }
> = {
  REVISAO_OFICIO_REDUCAO: {
    rotulo: "Tende a Baratear · Órgão Pode Reduzir",
    classe: BADGES_FISCAIS.OK.classe,
  },
  TENDENCIA_AUMENTO_REQUER_PROVA: {
    rotulo: "Tende a Subir · Só com Pedido e Notas",
    classe: BADGES_FISCAIS.DIVERGENCIA_BASE.classe,
  },
  SEM_FUNDAMENTO_SIMPLES: {
    rotulo: "Sem Direito a Reajuste · Simples (DAS)",
    classe: BADGES_FISCAIS.REVISAO_MANUAL_NCM.classe,
  },
  ESCOLHA_EMPRESARIAL: {
    rotulo: "Sem Direito a Reajuste · Opção da Empresa",
    classe:
      "bg-zinc-500/10 text-zinc-700 border-zinc-500/25 dark:text-zinc-300",
  },
  NEUTRO: {
    rotulo: "Sem Diferença Relevante",
    classe:
      "bg-zinc-500/10 text-zinc-700 border-zinc-500/25 dark:text-zinc-300",
  },
};

const BADGE_PEDIDO: Record<
  VereditoPedidoContratada,
  { rotulo: string; classe: string }
> = {
  PEDIDO_COMPATIVEL: {
    rotulo: "Pedido Dentro do Limite do TCU",
    classe: BADGES_FISCAIS.OK.classe,
  },
  PEDIDO_INFLADO: {
    rotulo: "Pedido Acima do Limite do TCU",
    classe: BADGES_FISCAIS.REDUTOR_ESQUECIDO.classe,
  },
  PEDIDO_INVERSO_CABE_REDUCAO: {
    rotulo: "Pedido Inverso · Contrato Deve Baratear",
    classe: BADGES_FISCAIS.REDUTOR_ESQUECIDO.classe,
  },
};

function obterBadgePrincipal(
  veredito: VereditoReequilibrioTcu,
  statusPedido?: VereditoPedidoContratada
) {
  if (
    statusPedido === "PEDIDO_INFLADO" ||
    statusPedido === "PEDIDO_INVERSO_CABE_REDUCAO"
  ) {
    return {
      rotulo:
        statusPedido === "PEDIDO_INVERSO_CABE_REDUCAO"
          ? "Pedido Recusável · Contrato Deve Baratear"
          : "Pedido Inflado · Acima do Limite TCU",
      classe: BADGES_FISCAIS.REDUTOR_ESQUECIDO.classe,
    };
  }
  return BADGE_VEREDITO[veredito];
}

function clampSliderMateriais(valor: string): string {
  const conv = tentarConverterDecimal(valor);
  if (!conv.presente || !conv.valido || !conv.valor) return "0";
  const clamped = DecimalFiscal.min(d("60"), DecimalFiscal.max(ZERO, conv.valor));
  return clamped.toString();
}

export function PainelReequilibrioTcu() {
  const {
    configSessao,
    configSistema,
    atualizarConfigSessao,
    nomeOperador,
  } = useAuditor();

  const [valorMensal2026, setValorMensal2026] = useState("100000,00");
  const [mesesSaldoStr, setMesesSaldoStr] = useState("12");
  const [regime2026, setRegime2026] =
    useState<RegimeReequilibrio2026>("CUMULATIVO");
  const [participacaoMateriais, setParticipacaoMateriais] = useState("12");

  // Gaveta 1: Importar Planilha IN 05/2017
  const [gavetaIn05Aberta, setGavetaIn05Aberta] = useState(false);
  const [abaIn05, setAbaIn05] = useState<"colar" | "digitar">("colar");
  const [textoClipboard, setTextoClipboard] = useState("");
  const [statusClipboard, setStatusClipboard] = useState<{
    tipo: "sucesso" | "manual" | "erro";
    texto: string;
  } | null>(null);
  const [totalModulos1a4, setTotalModulos1a4] = useState("");
  const [totalModulo5, setTotalModulo5] = useState("");

  // Gaveta 2: Auditar Pedido / Premissas Avançadas
  const [gavetaAvancadaAberta, setGavetaAvancadaAberta] = useState(false);
  const [modoPedido, setModoPedido] = useState<"PCT" | "MENSAL">("PCT");
  const [valorPedido, setValorPedido] = useState("");
  const [estoqueElegivel3112, setEstoqueElegivel3112] = useState("");
  const [custoInstrucaoOrgao, setCustoInstrucaoOrgao] = useState("2500,00");
  const [aliqIssPct, setAliqIssPct] = useState(configSessao.issPct);
  const [issEditado, setIssEditado] = useState(false);
  const [icmsInsumosPct, setIcmsInsumosPct] = useState(configSessao.icmsPct);
  const [icmsEditado, setIcmsEditado] = useState(false);
  const [cilPct, setCilPct] = useState("15");
  const [reducaoSetorialPct, setReducaoSetorialPct] = useState("0");
  const [usarParametrosOriginaisTcu, setUsarParametrosOriginaisTcu] =
    useState(false);

  const [copiadoTipo, setCopiadoTipo] = useState<"nota" | "quadro" | null>(
    null
  );

  useEffect(() => {
    if (!issEditado) setAliqIssPct(configSessao.issPct);
  }, [configSessao.issPct, issEditado]);

  useEffect(() => {
    if (!icmsEditado) setIcmsInsumosPct(configSessao.icmsPct);
  }, [configSessao.icmsPct, icmsEditado]);

  const { cbsIbsRefSessao, redutorGovSessao } = useMemo(() => {
    const param2027 = configSistema?.cronograma["2027"];
    if (!param2027) {
      return { cbsIbsRefSessao: "10.5", redutorGovSessao: "39.7" };
    }
    const soma = d(param2027.cbsReferenciaPct)
      .plus(d(param2027.ibsUfReferenciaPct))
      .plus(d(param2027.ibsMunReferenciaPct));
    return {
      cbsIbsRefSessao: soma.toString(),
      redutorGovSessao: param2027.redutorComprasGovPct,
    };
  }, [configSistema]);

  const inputMotor = useMemo<InputReequilibrioTcu>(() => {
    const mesesConv = tentarConverterDecimal(mesesSaldoStr);
    const mesesClamped =
      mesesConv.presente && mesesConv.valido && mesesConv.valor
        ? DecimalFiscal.min(
            d("60"),
            DecimalFiscal.max(ZERO, mesesConv.valor)
          ).toDecimalPlaces(0, DecimalFiscal.ROUND_DOWN)
        : d("12");

    return {
      valorMensal2026,
      mesesSaldo2027: parseInt(mesesClamped.toFixed(0), 10),
      regime2026,
      pctMat: participacaoMateriais,
      aliqIssPct,
      cilPct,
      icmsInsumosPct,
      cbsIbsRefPct: usarParametrosOriginaisTcu ? "11.3" : cbsIbsRefSessao,
      redutorGovPct: usarParametrosOriginaisTcu ? "44.2" : redutorGovSessao,
      reducaoSetorialPct,
      ivaNaBaseIss: configSessao.ivaNaBaseIcmsIss,
      pedidoEmpresaPct: modoPedido === "PCT" ? valorPedido : undefined,
      pedidoEmpresaMensal: modoPedido === "MENSAL" ? valorPedido : undefined,
      estoqueElegivel3112:
        regime2026 === "CUMULATIVO" ? estoqueElegivel3112 : undefined,
      custoInstrucaoOrgao,
    };
  }, [
    aliqIssPct,
    cbsIbsRefSessao,
    cilPct,
    configSessao.ivaNaBaseIcmsIss,
    custoInstrucaoOrgao,
    estoqueElegivel3112,
    icmsInsumosPct,
    mesesSaldoStr,
    modoPedido,
    participacaoMateriais,
    reducaoSetorialPct,
    redutorGovSessao,
    regime2026,
    usarParametrosOriginaisTcu,
    valorMensal2026,
    valorPedido,
  ]);

  const resultado = useMemo(
    () => calcularReequilibrioTcu(inputMotor),
    [inputMotor]
  );

  const curvaTabelaB1 = useMemo(
    () => gerarCurvaTabelaB1(inputMotor),
    [inputMotor]
  );

  const calculoManualIn05 = useMemo(() => {
    const m14 = tentarConverterDecimal(totalModulos1a4);
    const m5 = tentarConverterDecimal(totalModulo5);
    if (
      !m14.presente ||
      !m14.valido ||
      !m14.valor ||
      !m5.presente ||
      !m5.valido ||
      !m5.valor
    ) {
      return null;
    }
    const cd = m14.valor.plus(m5.valor);
    if (cd.lte(ZERO) || m5.valor.lt(ZERO) || m14.valor.lt(ZERO)) return null;
    return fmt2(m5.valor.div(cd).times(CEM));
  }, [totalModulo5, totalModulos1a4]);

  const marcarAjusteManualPosColagem = () => {
    setStatusClipboard((prev) =>
      prev?.tipo === "sucesso"
        ? {
            tipo: "manual",
            texto: "Valores ajustados manualmente após colagem",
          }
        : prev
    );
  };

  const handleColarPlanilha = (texto: string) => {
    setTextoClipboard(texto);
    if (!texto.trim()) {
      setStatusClipboard(null);
      return;
    }
    const parsed = parseResumoIn05Clipboard(texto);
    if (parsed.pctMatCalculado) {
      setParticipacaoMateriais(parsed.pctMatCalculado);
      if (parsed.valorMensal2026) {
        setValorMensal2026(parsed.valorMensal2026.replace(".", ","));
      }
      if (parsed.cilPctEstimado) {
        setCilPct(parsed.cilPctEstimado);
      }
      setStatusClipboard({
        tipo: "sucesso",
        texto: `${parsed.linhasReconhecidas} blocos reconhecidos → materiais definidos em ${formatarPct(parsed.pctMatCalculado)}`,
      });
    } else if (parsed.valorMensal2026) {
      setValorMensal2026(parsed.valorMensal2026.replace(".", ","));
      setStatusClipboard({
        tipo: "sucesso",
        texto: `${parsed.linhasReconhecidas} linha(s) reconhecida(s) · Valor mensal atualizado`,
      });
    } else {
      setStatusClipboard({
        tipo: "erro",
        texto:
          "Nenhum bloco IN 05/2017 reconhecido. Cole linhas com Módulos 1–4 e Módulo 5.",
      });
    }
  };

  const handleLimparPlanilha = () => {
    setTextoClipboard("");
    setStatusClipboard(null);
  };

  const handleAplicarTotaisManuais = () => {
    if (!calculoManualIn05) return;
    setParticipacaoMateriais(calculoManualIn05);
    marcarAjusteManualPosColagem();
  };

  const handleCopiar = async (tipo: "nota" | "quadro") => {
    const conteudo =
      tipo === "nota"
        ? gerarNotaTecnicaReequilibrioTcu(inputMotor, resultado, nomeOperador)
        : gerarQuadroResumoMarkdown(inputMotor, resultado);
    try {
      await navigator.clipboard.writeText(conteudo);
      setCopiadoTipo(tipo);
      setTimeout(() => setCopiadoTipo(null), 2000);
    } catch {
      setCopiadoTipo(null);
    }
  };

  const badgeHero = obterBadgePrincipal(
    resultado.veredito,
    resultado.auditoriaPedido?.status
  );
  const variacaoNegativa = tentarConverterDecimal(resultado.variacaoPct).valor?.lt(
    ZERO
  );
  const estoqueAtivo = tentarConverterDecimal(resultado.creditoEstoque).valor?.gt(
    ZERO
  );
  const pedidoAtivo = valorPedido.trim().length > 0;
  const estoqueInformadoAtivo =
    regime2026 === "CUMULATIVO" &&
    (tentarConverterDecimal(estoqueElegivel3112).valor?.gt(ZERO) ?? false);
  const premissaPersonalizada =
    usarParametrosOriginaisTcu ||
    !(tentarConverterDecimal(cilPct).valor?.eq(d("15")) ?? true) ||
    !(tentarConverterDecimal(reducaoSetorialPct).valor?.eq(ZERO) ?? true) ||
    !(tentarConverterDecimal(custoInstrucaoOrgao).valor?.eq(d("2500")) ?? true) ||
    (issEditado &&
      !(
        tentarConverterDecimal(aliqIssPct).valor?.eq(d(configSessao.issPct)) ??
        true
      )) ||
    (icmsEditado &&
      !(
        tentarConverterDecimal(icmsInsumosPct).valor?.eq(
          d(configSessao.icmsPct)
        ) ?? true
      ));
  const gavetaAvancadaAtiva =
    pedidoAtivo || estoqueInformadoAtivo || premissaPersonalizada;
  const sliderValor = clampSliderMateriais(participacaoMateriais);

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Módulo */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400">
              <Scale className="h-3 w-3" />
              IN 05/2017 · Acórdão 3.290/2026-TCU
            </span>
            <span className="rounded-full border border-zinc-900/[0.08] bg-zinc-900/[0.03] px-2.5 py-0.5 font-mono text-[11px] tabular-nums text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400">
              {usarParametrosOriginaisTcu
                ? "Premissa Original TCU (11,3% · -44,2%)"
                : `Res. Senado 61/2026 (${formatarPct(cbsIbsRefSessao, 1)} · -${formatarPct(redutorGovSessao, 1)})`}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Reequilíbrio de Contratos Terceirizados 2027
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Veja se o contrato de serviço terceirizado (limpeza, vigilância, apoio, manutenção) deve subir, cair ou ficar igual em 2027.
          </p>
        </div>

        <BotaoComoUsar tela="reequilibrio" />
      </div>

      {/* Split 2 Colunas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Fluxo Guiado 1 -> 2 -> 3 */}
        <div className="space-y-4 lg:col-span-5">
          {/* Card Principal de Entradas */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-xs obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            {/* 1. Regime Tributário */}
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-semibold text-white">
                  1
                </span>
                <h2 className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                  Qual o regime tributário da empresa hoje?
                </h2>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Onde ver: na planilha de custos do contrato (aba Tributos:{" "}
                <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  3,65%
                </span>{" "}
                = Presumido |{" "}
                <span className="font-mono tabular-nums text-zinc-700 dark:text-zinc-300">
                  9,25%
                </span>{" "}
                = Real) ou na nota fiscal/CNPJ.
              </p>
              <div className="mt-2.5">
                <CampoCnpj
                  ufSessao={configSessao.uf}
                  onResultado={(dados) => {
                    if (dados.regime2026 === "SIMPLES_DAS") {
                      setRegime2026("SIMPLES_DAS");
                    } else if (dados.regime2026 === "LUCRO_REAL") {
                      setRegime2026("NAO_CUMULATIVO");
                    } else if (dados.regime2026 === "LUCRO_PRESUMIDO") {
                      setRegime2026("CUMULATIVO");
                    }
                  }}
                />
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-1.5">
                {REGIMES_2026.map((item) => {
                  const ativo = regime2026 === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setRegime2026(item.id)}
                      className={`rounded-xl border px-3 py-2 text-left transition-all duration-150 ${
                        ativo
                          ? "border-blue-500/50 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                          : "border-zinc-900/[0.08] bg-zinc-50/70 text-zinc-700 hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-white/[0.16]"
                      }`}
                    >
                      <div className="text-xs font-medium">
                        {item.rotulo}
                        {item.aliquota && (
                          <span className="font-mono tabular-nums">
                            {" "}
                            · {item.aliquota}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 text-[10px] leading-snug text-zinc-500 dark:text-zinc-400">
                        {item.detalhe}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Valor Mensal + Meses */}
            <div className="mt-5 border-t border-zinc-900/[0.06] pt-4 dark:border-white/[0.06]">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-semibold text-white">
                  2
                </span>
                <h2 className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                  Valor do contrato hoje e meses restantes em 2027
                </h2>
              </div>

              <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label
                    htmlFor="reequilibrio-valor-input"
                    className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                  >
                    Valor Mensal Atual (R$)
                  </label>
                  <input
                    id="reequilibrio-valor-input"
                    type="text"
                    inputMode="decimal"
                    value={valorMensal2026}
                    onChange={(e) => {
                      setValorMensal2026(e.target.value);
                      marcarAjusteManualPosColagem();
                    }}
                    className="mt-1.5 h-9 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    placeholder="100000,00"
                  />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="reequilibrio-meses-input"
                      className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                    >
                      Meses em 2027
                    </label>
                    <DicaCampo texto="Quantos meses esse contrato ainda vai rodar em 2027 até o término ou próxima renovação." />
                  </div>
                  <input
                    id="reequilibrio-meses-input"
                    type="text"
                    inputMode="numeric"
                    value={mesesSaldoStr}
                    onChange={(e) => setMesesSaldoStr(e.target.value)}
                    className="mt-1.5 h-9 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    placeholder="12"
                  />
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                Quantos meses esse contrato ainda vai rodar em 2027.
              </p>
            </div>

            {/* 3. Materiais / Presets / Slider */}
            <div className="mt-5 border-t border-zinc-900/[0.06] pt-4 dark:border-white/[0.06]">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-semibold text-white">
                  3
                </span>
                <h2 className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                  Quanto do custo vai para materiais/produtos (e não salário)?
                </h2>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Salário não gera desconto de imposto em 2027; só produto/insumo. Escolha um tipo parecido ou cole a planilha abaixo.
              </p>

              <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {PRESETS_SERVICO.map((preset) => {
                  const ativo =
                    tentarConverterDecimal(participacaoMateriais).valor?.eq(
                      d(preset.pct)
                    ) ?? false;
                  return (
                    <button
                      key={preset.nome}
                      type="button"
                      onClick={() => {
                        setParticipacaoMateriais(preset.pct);
                        marcarAjusteManualPosColagem();
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs transition-colors duration-150 ${
                        ativo
                          ? "border-blue-500/50 bg-blue-500/12 font-medium text-blue-700 dark:text-blue-300"
                          : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-700 hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-white/[0.16]"
                      }`}
                    >
                      <span>{preset.nome} </span>
                      <span className="font-mono text-[11px] tabular-nums opacity-85">
                        (~{preset.pct}% materiais)
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <label
                      htmlFor="reequilibrio-mat-input"
                      className="font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                    >
                      Materiais e Insumos (%)
                    </label>
                    <DicaCampo texto="Proporção do Módulo 5 (insumos/materiais) sobre o custo direto total (Módulos 1 a 5)." />
                  </div>
                  <div className="flex items-center gap-1">
                    <input
                      id="reequilibrio-mat-input"
                      type="text"
                      inputMode="decimal"
                      value={participacaoMateriais}
                      onChange={(e) => {
                        setParticipacaoMateriais(e.target.value);
                        marcarAjusteManualPosColagem();
                      }}
                      className="h-7 w-20 rounded-md border border-zinc-900/[0.10] bg-zinc-50 px-2 text-right font-mono text-xs font-medium tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                    <span className="font-mono text-xs text-zinc-500">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  aria-label="Participação percentual de materiais e insumos no custo direto"
                  min={0}
                  max={60}
                  step={0.5}
                  value={sliderValor}
                  onChange={(e) => {
                    setParticipacaoMateriais(e.target.value);
                    marcarAjusteManualPosColagem();
                  }}
                  className="mt-2.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 accent-blue-600 dark:bg-zinc-800"
                />
                <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-zinc-500">
                  <span>0% (Só mão de obra)</span>
                  <span>30%</span>
                  <span>60%</span>
                </div>
              </div>
            </div>
          </section>

          {/* 4. Gaveta Recolhível: Importar Planilha IN 05/2017 */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <button
              type="button"
              onClick={() => setGavetaIn05Aberta((v) => !v)}
              aria-expanded={gavetaIn05Aberta}
              className="flex w-full items-center justify-between gap-2 px-5 py-3.5 text-left"
            >
              <div>
                <span className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                  <ClipboardPaste className="h-3.5 w-3.5 text-blue-500" />
                  Importar Planilha IN 05/2017
                </span>
                <span className="mt-0.5 block text-[11px] text-zinc-500">
                  Colar resumo do Excel ou informar Módulos 1–4 e 5
                </span>
              </div>
              <ChevronDown
                className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
                  gavetaIn05Aberta ? "rotate-180" : ""
                }`}
              />
            </button>

            {gavetaIn05Aberta && (
              <div className="border-t border-zinc-900/[0.06] px-5 pb-4 pt-3 dark:border-white/[0.06]">
                <div className="inline-flex rounded-lg border border-zinc-900/[0.08] bg-zinc-100 p-0.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                  <button
                    type="button"
                    onClick={() => setAbaIn05("colar")}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      abaIn05 === "colar"
                        ? "bg-white text-zinc-950 shadow-xs dark:bg-[#18181B] dark:text-zinc-50"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    Colar do Excel (Ctrl+V)
                  </button>
                  <button
                    type="button"
                    onClick={() => setAbaIn05("digitar")}
                    className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      abaIn05 === "digitar"
                        ? "bg-white text-zinc-950 shadow-xs dark:bg-[#18181B] dark:text-zinc-50"
                        : "text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200"
                    }`}
                  >
                    Digitar Totais
                  </button>
                </div>

                {abaIn05 === "colar" ? (
                  <div className="mt-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] text-zinc-600 dark:text-zinc-400">
                        Selecione o quadro resumo dos Módulos 1 a 6 no Excel, copie (Ctrl+C) e cole aqui.
                      </p>
                      {textoClipboard.length > 0 && (
                        <button
                          type="button"
                          onClick={handleLimparPlanilha}
                          className="shrink-0 rounded-md border border-zinc-900/[0.08] px-2 py-0.5 text-[11px] font-medium text-zinc-600 transition-colors hover:text-zinc-950 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:text-zinc-100"
                        >
                          Limpar
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={4}
                      value={textoClipboard}
                      onChange={(e) => handleColarPlanilha(e.target.value)}
                      placeholder={
                        "Cole aqui as linhas da planilha de custos (Módulos 1 a 4, Módulo 5 - Insumos, Total Mensal)..."
                      }
                      className="w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 p-2.5 font-mono text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-100"
                    />
                    {statusClipboard && (
                      <p
                        className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] ${
                          statusClipboard.tipo === "sucesso"
                            ? "border-blue-500/25 bg-blue-500/10 font-mono tabular-nums text-blue-700 dark:text-blue-300"
                            : statusClipboard.tipo === "manual"
                              ? "border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400"
                              : "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                        }`}
                      >
                        {statusClipboard.texto}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="mt-3 space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Soma Módulos 1–4 (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={totalModulos1a4}
                          onChange={(e) => setTotalModulos1a4(e.target.value)}
                          placeholder="88000,00"
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Módulo 5 Insumos (R$)
                        </label>
                        <input
                          type="text"
                          inputMode="decimal"
                          value={totalModulo5}
                          onChange={(e) => setTotalModulo5(e.target.value)}
                          placeholder="12000,00"
                          className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-400">
                        Proporção calculada:{" "}
                        <strong className="text-zinc-950 dark:text-zinc-100">
                          {calculoManualIn05
                            ? formatarPct(calculoManualIn05)
                            : "--"}
                        </strong>
                      </span>
                      <button
                        type="button"
                        disabled={!calculoManualIn05}
                        onClick={handleAplicarTotaisManuais}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Aplicar no Simulador
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* 5. Gaveta Recolhível: Auditar Pedido / Premissas Avançadas */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <button
              type="button"
              onClick={() => setGavetaAvancadaAberta((v) => !v)}
              aria-expanded={gavetaAvancadaAberta}
              className="flex w-full items-start justify-between gap-2 px-5 py-3.5 text-left"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-blue-500" />
                    Auditar Pedido da Contratada / Premissas Avançadas
                  </span>
                  {gavetaAvancadaAtiva && (
                    <span className="inline-flex items-center rounded-full border border-blue-500/35 bg-blue-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-blue-700 dark:text-blue-300">
                      {pedidoAtivo ? "Pedido em análise" : "Personalizado"}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  <span className="rounded-md border border-zinc-900/[0.07] bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:border-white/[0.07] dark:bg-[#18181B] dark:text-zinc-400">
                    Conferir pedido de reajuste
                  </span>
                  <span className="rounded-md border border-zinc-900/[0.07] bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:border-white/[0.07] dark:bg-[#18181B] dark:text-zinc-400">
                    Crédito de estoque
                  </span>
                  <span className="rounded-md border border-zinc-900/[0.07] bg-zinc-50 px-1.5 py-0.5 text-[10px] text-zinc-500 dark:border-white/[0.07] dark:bg-[#18181B] dark:text-zinc-400">
                    ISS / CI+L / TCU
                  </span>
                </div>
              </div>
              <ChevronDown
                className={`mt-0.5 h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
                  gavetaAvancadaAberta ? "rotate-180" : ""
                }`}
              />
            </button>

            {gavetaAvancadaAberta && (
              <div className="space-y-4 border-t border-zinc-900/[0.06] px-5 pb-5 pt-3.5 dark:border-white/[0.06]">
                {/* Sub-bloco 1: Conferir pedido de reajuste da empresa */}
                <div className="rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 p-3.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                        Conferir pedido de reajuste da empresa
                      </span>
                      <DicaCampo texto="Informe o percentual ou o novo valor mensal que a contratada pediu no ofício para comparar com o teto calculado pelo método do TCU." />
                    </div>
                    <div className="inline-flex rounded-md border border-zinc-900/[0.08] p-0.5 dark:border-white/[0.08]">
                      <button
                        type="button"
                        onClick={() => setModoPedido("PCT")}
                        className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                          modoPedido === "PCT"
                            ? "bg-blue-600 text-white"
                            : "text-zinc-500"
                        }`}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoPedido("MENSAL")}
                        className={`rounded px-2 py-0.5 font-mono text-[10px] ${
                          modoPedido === "MENSAL"
                            ? "bg-blue-600 text-white"
                            : "text-zinc-500"
                        }`}
                      >
                        R$/mês
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    Digite quanto a empresa pediu para o sistema checar se está dentro do limite do TCU.
                  </p>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={valorPedido}
                    onChange={(e) => setValorPedido(e.target.value)}
                    placeholder={
                      modoPedido === "PCT"
                        ? "Ex.: 4,50 (% de aumento pedido)"
                        : "Ex.: 104500,00 (novo valor mensal pedido)"
                    }
                    className="mt-2 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                  />
                </div>

                {/* Sub-bloco 2: Ajustes técnicos opcionais */}
                <div className="space-y-3 rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 p-3.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                  <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Ajustes técnicos opcionais
                  </p>

                  {/* Estoque Art. 381 (só no Cumulativo) */}
                  {regime2026 === "CUMULATIVO" && (
                    <div>
                      <div className="flex items-center gap-1.5">
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Estoque em 31/12/2026 — Art. 381 (R$)
                        </label>
                        <DicaCampo texto="Valor dos materiais que a empresa já tinha em estoque no fim de 2026; gera crédito presumido de 9,25% que abate o aumento." />
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={estoqueElegivel3112}
                        onChange={(e) => setEstoqueElegivel3112(e.target.value)}
                        placeholder="0,00 (crédito de 9,25% sobre estoque)"
                        className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                  )}

                  {/* Grade de Premissas Tributárias */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          ISS Município (%)
                        </label>
                        <DicaCampo texto="Alíquota de ISS cobrada na cidade onde o serviço é prestado (geralmente entre 2% e 5%)." />
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={aliqIssPct}
                        onChange={(e) => {
                          setIssEditado(true);
                          setAliqIssPct(e.target.value);
                        }}
                        className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Custos Indiretos + Lucro (%)
                        </label>
                        <DicaCampo texto="Percentual do Módulo 6 da planilha (despesas administrativas e lucro da empresa sobre os custos diretos)." />
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={cilPct}
                        onChange={(e) => setCilPct(e.target.value)}
                        className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          ICMS Médio Insumos (%)
                        </label>
                        <DicaCampo texto="Alíquota média de ICMS embutida na compra dos materiais usados no contrato." />
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={icmsInsumosPct}
                        onChange={(e) => {
                          setIcmsEditado(true);
                          setIcmsInsumosPct(e.target.value);
                        }}
                        className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                    <div>
                      <div className="flex items-center gap-1.5">
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Redução Setorial (%)
                        </label>
                        <DicaCampo texto="Desconto legal de alíquota se o objeto tiver benefício setorial específico (deixe 0 para serviços comuns)." />
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={reducaoSetorialPct}
                        onChange={(e) => setReducaoSetorialPct(e.target.value)}
                        className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                    <div className="col-span-2">
                      <div className="flex items-center gap-1.5">
                        <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                          Custo do Processo Administrativo (R$)
                        </label>
                        <DicaCampo texto="Custo estimado de horas de servidor e trâmite para instruir um aditivo; usado para indicar se vale abrir processo." />
                      </div>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={custoInstrucaoOrgao}
                        onChange={(e) => setCustoInstrucaoOrgao(e.target.value)}
                        className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                  </div>

                  {/* Toggle Parâmetros Originais TCU */}
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-900/[0.08] bg-white px-3 py-2.5 dark:border-white/[0.08] dark:bg-[#111113]">
                    <div className="flex items-center gap-1.5">
                      <label
                        htmlFor="reequilibrio-originais-tcu"
                        className="cursor-pointer text-xs text-zinc-700 dark:text-zinc-300"
                      >
                        Comparar com premissas originais do TCU (
                        <span className="font-mono tabular-nums">11,3%</span> /{" "}
                        <span className="font-mono tabular-nums">-44,2%</span>)
                      </label>
                      <DicaCampo texto="Alterna das alíquotas atuais da Res. Senado 61/2026 para os números preliminares usados no estudo original do Acórdão TCU." />
                    </div>
                    <input
                      id="reequilibrio-originais-tcu"
                      type="checkbox"
                      checked={usarParametrosOriginaisTcu}
                      onChange={(e) =>
                        setUsarParametrosOriginaisTcu(e.target.checked)
                      }
                      className="h-4 w-4 shrink-0 cursor-pointer rounded accent-blue-600"
                    />
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>

        {/* Coluna Direita: Veredito Instantâneo (< 1ms) */}
        <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-7 lg:self-start">
          {/* 1. Card Hero de Veredito */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-xs obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${badgeHero.classe}`}
              >
                {variacaoNegativa ? (
                  <TrendingDown className="h-3.5 w-3.5" />
                ) : resultado.elegivel ? (
                  <TrendingUp className="h-3.5 w-3.5" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5" />
                )}
                {badgeHero.rotulo}
              </span>

              <div className="flex items-center gap-1.5">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    resultado.materialidade === "PRIORITARIO"
                      ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400"
                      : "border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {resultado.materialidade === "PRIORITARIO"
                    ? "Vale abrir processo"
                    : "Impacto baixo · avaliar custo"}
                </span>
                <DicaCampo
                  texto={`Compara a economia ou diferença total no saldo do contrato contra o custo estimado de instruir o processo (${formatarMoedaBRL(resultado.custoInstrucaoOrgao)}).`}
                />
              </div>
            </div>

            {/* KPIs Hero */}
            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Novo Valor Mensal 2027
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50">
                  {formatarMoedaBRL(resultado.valorMensal2027)}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                  Diferença: {formatarMoedaBRL(resultado.deltaMensal)}/mês
                </p>
              </div>

              <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Variação Percentual
                </p>
                <p
                  className={`mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums ${
                    variacaoNegativa
                      ? "text-emerald-600 dark:text-emerald-400"
                      : resultado.elegivel
                        ? "text-amber-600 dark:text-amber-400"
                        : "text-zinc-700 dark:text-zinc-300"
                  }`}
                >
                  {tentarConverterDecimal(resultado.variacaoPct).valor?.gt(ZERO)
                    ? `+${formatarPct(resultado.variacaoPct)}`
                    : formatarPct(resultado.variacaoPct)}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                  Alíquota Gov.: {formatarPct(resultado.aliquotaEfetivaGovPct, 4)}
                </p>
              </div>

              <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50/70 p-3.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Impacto no Saldo ({resultado.mesesSaldo2027}m)
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50">
                  {formatarMoedaBRL(resultado.deltaSaldoLiquido)}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                  {estoqueAtivo
                    ? `Já descontado crédito art. 381: ${formatarMoedaBRL(resultado.creditoEstoque)}`
                    : `Custo processo ref.: ${formatarMoedaBRL(resultado.custoInstrucaoOrgao)}`}
                </p>
              </div>
            </div>

            {/* Box: O que fazer na prática */}
            <div className="mt-4 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#09090B]">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-blue-600 dark:text-blue-400">
                  O que fazer na prática
                </span>
                <DicaCampo texto={resultado.fundamentacaoVeredito} />
              </div>
              <div className="mt-1.5 flex items-start gap-2.5 text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                {resultado.auditoriaPedido &&
                (resultado.auditoriaPedido.status === "PEDIDO_INFLADO" ||
                  resultado.auditoriaPedido.status ===
                    "PEDIDO_INVERSO_CABE_REDUCAO") ? (
                  <>
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-rose-500" />
                    <p>
                      Pedido acima do limite técnico. A empresa pediu{" "}
                      <strong className="font-mono tabular-nums">
                        {formatarMoedaBRL(
                          d(resultado.auditoriaPedido.excessoMensal)
                            .abs()
                            .toString()
                        )}
                        /mês
                      </strong>{" "}
                      a mais do que o cálculo do TCU permite — recuse o excesso.
                    </p>
                  </>
                ) : resultado.veredito === "REVISAO_OFICIO_REDUCAO" ? (
                  <>
                    <TrendingDown className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500" />
                    <p>
                      O contrato tende a baratear. Você pode notificar a empresa para reduzir o valor em{" "}
                      <strong className="font-mono tabular-nums">
                        {formatarMoedaBRL(
                          d(resultado.deltaMensal).abs().toString()
                        )}
                        /mês
                      </strong>{" "}
                      a favor do órgão (art. 375 da LC 214/2025).
                    </p>
                  </>
                ) : resultado.veredito === "TENDENCIA_AUMENTO_REQUER_PROVA" ? (
                  <>
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                    <p>
                      Não conceda aumento automático. Só reajuste se a empresa protocolar pedido formal comprovando custos e notas fiscais (art. 374).
                    </p>
                  </>
                ) : resultado.veredito === "SEM_FUNDAMENTO_SIMPLES" ||
                  resultado.veredito === "ESCOLHA_EMPRESARIAL" ? (
                  <>
                    <Scale className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                    <p>
                      Sem base legal para reequilíbrio em 2027. Pode responder indeferindo o pedido com o texto pronto abaixo.
                    </p>
                  </>
                ) : (
                  <>
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-zinc-500" />
                    <p>
                      Sem variação financeira relevante em 2027. Mantenha o valor atual do contrato sem abrir aditivo.
                    </p>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* 2. Comparativo Cenário A vs Cenário B + Ponto de Virada */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-xs obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-1.5">
                  <h2 className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                    Dois cenários de ISS (clique para alternar)
                  </h2>
                  <DicaCampo texto="Compara a interpretação conservadora (sem CBS/IBS na base do ISS) contra a inclusão na base. O cenário selecionado atualiza o cálculo principal e a Nota Técnica." />
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                  Ainda há debate se o novo imposto entra no cálculo do ISS. Na dúvida, use o Cenário A (mais seguro para o órgão).
                </p>
              </div>
              {resultado.pontoInversaoMatPct && (
                <div className="flex flex-col items-start sm:items-end">
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                      <Sparkles className="h-3 w-3" />
                      <span>Ponto de virada:</span>
                      <span className="font-mono font-medium tabular-nums">
                        {formatarPct(resultado.pontoInversaoMatPct)}
                      </span>
                      <span>de materiais</span>
                    </span>
                    <DicaCampo texto="Percentual de materiais onde o desconto de imposto nas compras empata com o aumento sobre os salários." />
                  </div>
                  <p className="mt-1 text-[10px] text-zinc-500 dark:text-zinc-400">
                    Abaixo disso tende a subir; acima de{" "}
                    <span className="font-mono tabular-nums">
                      {formatarPct(resultado.pontoInversaoMatPct)}
                    </span>
                    , o órgão economiza.
                  </p>
                </div>
              )}
            </div>

            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() =>
                  atualizarConfigSessao({ ivaNaBaseIcmsIss: false })
                }
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  !configSessao.ivaNaBaseIcmsIss
                    ? "border-blue-500/60 bg-blue-500/8"
                    : "border-zinc-900/[0.08] hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:hover:border-white/[0.16]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Cenário A (Conservador)
                  </span>
                  {!configSessao.ivaNaBaseIcmsIss && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 font-mono text-[10px] text-white">
                      Ativo
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Sem CBS/IBS na base do ISS
                </p>
                <div className="mt-2.5 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatarMoedaBRL(resultado.cenarioA.valorMensal2027)}
                  </span>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    {formatarPct(resultado.cenarioA.variacaoPct)}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() =>
                  atualizarConfigSessao({ ivaNaBaseIcmsIss: true })
                }
                className={`rounded-xl border p-3.5 text-left transition-all ${
                  configSessao.ivaNaBaseIcmsIss
                    ? "border-blue-500/60 bg-blue-500/8"
                    : "border-zinc-900/[0.08] hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:hover:border-white/[0.16]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Cenário B (IVA na Base)
                  </span>
                  {configSessao.ivaNaBaseIcmsIss && (
                    <span className="rounded-full bg-blue-600 px-2 py-0.5 font-mono text-[10px] text-white">
                      Ativo
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Com CBS/IBS integrando a base do ISS
                </p>
                <div className="mt-2.5 flex items-baseline justify-between font-mono tabular-nums">
                  <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {formatarMoedaBRL(resultado.cenarioB.valorMensal2027)}
                  </span>
                  <span className="text-xs text-zinc-600 dark:text-zinc-400">
                    {formatarPct(resultado.cenarioB.variacaoPct)}
                  </span>
                </div>
              </button>
            </div>

            {/* Alerta de Auditoria do Pedido da Contratada */}
            {resultado.auditoriaPedido && (
              <div className="mt-4 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                      BADGE_PEDIDO[resultado.auditoriaPedido.status].classe
                    }`}
                  >
                    {BADGE_PEDIDO[resultado.auditoriaPedido.status].rotulo}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-zinc-600 dark:text-zinc-300">
                    Pedido: {formatarMoedaBRL(resultado.auditoriaPedido.valorPedidoMensal)} (
                    {formatarPct(resultado.auditoriaPedido.variacaoPedidaPct)})
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                  <div className="text-zinc-600 dark:text-zinc-400">
                    Diferença mensal:{" "}
                    <strong
                      className={
                        resultado.auditoriaPedido.status === "PEDIDO_COMPATIVEL"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }
                    >
                      {formatarMoedaBRL(resultado.auditoriaPedido.excessoMensal)}
                    </strong>
                  </div>
                  <div className="text-right text-zinc-600 dark:text-zinc-400">
                    Diferença no saldo:{" "}
                    <strong
                      className={
                        resultado.auditoriaPedido.status === "PEDIDO_COMPATIVEL"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-rose-600 dark:text-rose-400"
                      }
                    >
                      {formatarMoedaBRL(resultado.auditoriaPedido.excessoSaldo)}
                    </strong>
                  </div>
                </div>
              </div>
            )}
          </section>

          {/* 3. Mini Tabela Dinâmica B.1 */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-xs obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <h2 className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
                  Simulação rápida: e se o % de materiais for outro?
                </h2>
                <DicaCampo texto="Mostra como este mesmo contrato reage em várias faixas de materiais. A linha destacada em azul é a mais próxima do contrato atual." />
              </div>
              <span className="rounded-full border border-zinc-900/[0.08] bg-zinc-50 px-2 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.08] dark:bg-[#18181B]">
                Tabela B.1 · TCU
              </span>
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left font-mono text-xs tabular-nums">
                <thead>
                  <tr className="border-b border-zinc-900/[0.08] text-[10px] uppercase tracking-wider text-zinc-500 dark:border-white/[0.08]">
                    <th className="py-2 pr-3">% Materiais</th>
                    <th className="py-2 px-3 text-right">Cenário A</th>
                    <th className="py-2 px-3 text-right">Cenário B</th>
                    <th className="py-2 pl-3 text-right">Mensal 2027 (Ativo)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/[0.05] dark:divide-white/[0.05]">
                  {curvaTabelaB1.map((linha) => (
                    <tr
                      key={linha.pctMat}
                      className={
                        linha.maisProxima
                          ? "bg-blue-500/10 font-medium text-blue-700 dark:text-blue-300"
                          : "text-zinc-700 dark:text-zinc-300"
                      }
                    >
                      <td className="py-2 pr-3">
                        {formatarPct(linha.pctMat, 0)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {formatarPct(linha.variacaoCenarioAPct)}
                      </td>
                      <td className="py-2 px-3 text-right">
                        {formatarPct(linha.variacaoCenarioBPct)}
                      </td>
                      <td className="py-2 pl-3 text-right">
                        {formatarMoedaBRL(linha.valorMensal2027Ativo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 4. Barra de Ações */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleCopiar("nota")}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-medium text-white shadow-xs transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              {copiadoTipo === "nota" ? (
                <>
                  <Check className="h-4 w-4" />
                  Nota Técnica Copiada
                </>
              ) : (
                <>
                  <FileText className="h-4 w-4" />
                  Copiar Nota Técnica / Despacho
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleCopiar("quadro")}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-zinc-900/[0.10] bg-white px-4 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-200 dark:hover:bg-[#18181B]"
            >
              {copiadoTipo === "quadro" ? (
                <>
                  <Check className="h-4 w-4 text-emerald-500" />
                  Quadro Copiado
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" />
                  Copiar Quadro Resumo (Markdown)
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
