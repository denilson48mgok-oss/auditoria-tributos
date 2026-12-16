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
  { rotulo: "Vigilância (2%)", pct: "2" },
  { rotulo: "Apoio Admin (5%)", pct: "5" },
  { rotulo: "Limpeza (12%)", pct: "12" },
  { rotulo: "Manutenção (30%)", pct: "30" },
] as const;

const REGIMES_2026: Array<{
  id: RegimeReequilibrio2026;
  rotulo: string;
  detalhe: string;
}> = [
  { id: "CUMULATIVO", rotulo: "Cumulativo (3,65%)", detalhe: "Lucro Presumido" },
  { id: "NAO_CUMULATIVO", rotulo: "Não Cumulativo (9,25%)", detalhe: "Lucro Real" },
  { id: "SIMPLES_DAS", rotulo: "Simples DAS", detalhe: "Anexos LC 123" },
  { id: "SIMPLES_HIBRIDO", rotulo: "Simples Híbrido", detalhe: "Art. 41, § 3º" },
];

const BADGE_VEREDITO: Record<
  VereditoReequilibrioTcu,
  { rotulo: string; classe: string }
> = {
  REVISAO_OFICIO_REDUCAO: {
    rotulo: "Revisão de Ofício · Economia ao Erário",
    classe: BADGES_FISCAIS.OK.classe,
  },
  TENDENCIA_AUMENTO_REQUER_PROVA: {
    rotulo: "Tendência de Aumento · Exige Prova Documental",
    classe: BADGES_FISCAIS.DIVERGENCIA_BASE.classe,
  },
  SEM_FUNDAMENTO_SIMPLES: {
    rotulo: "Inelegível · Simples Nacional (DAS)",
    classe: BADGES_FISCAIS.REVISAO_MANUAL_NCM.classe,
  },
  ESCOLHA_EMPRESARIAL: {
    rotulo: "Inelegível · Escolha Empresarial",
    classe:
      "bg-zinc-500/10 text-zinc-700 border-zinc-500/25 dark:text-zinc-300",
  },
  NEUTRO: {
    rotulo: "Impacto Neutro",
    classe:
      "bg-zinc-500/10 text-zinc-700 border-zinc-500/25 dark:text-zinc-300",
  },
};

const BADGE_PEDIDO: Record<
  VereditoPedidoContratada,
  { rotulo: string; classe: string }
> = {
  PEDIDO_COMPATIVEL: {
    rotulo: "Pedido Compatível com Teto Técnico",
    classe: BADGES_FISCAIS.OK.classe,
  },
  PEDIDO_INFLADO: {
    rotulo: "Pedido Acima do Teto Técnico",
    classe: BADGES_FISCAIS.REDUTOR_ESQUECIDO.classe,
  },
  PEDIDO_INVERSO_CABE_REDUCAO: {
    rotulo: "Pedido Inverso · Contrato Exige Redução",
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
          ? "Pedido Inverso · Cabe Redução de Ofício"
          : "Pedido Inflado · Acima do Teto TCU",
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
  const [feedbackClipboard, setFeedbackClipboard] = useState<string | null>(
    null
  );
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

  const handleColarPlanilha = (texto: string) => {
    setTextoClipboard(texto);
    if (!texto.trim()) {
      setFeedbackClipboard(null);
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
      setFeedbackClipboard(
        `${parsed.linhasReconhecidas} blocos reconhecidos → participação de materiais atualizada para ${formatarPct(parsed.pctMatCalculado)}`
      );
    } else if (parsed.valorMensal2026) {
      setValorMensal2026(parsed.valorMensal2026.replace(".", ","));
      setFeedbackClipboard(
        `${parsed.linhasReconhecidas} linha(s) reconhecida(s) · Valor mensal atualizado`
      );
    } else {
      setFeedbackClipboard(
        "Nenhum bloco IN 05/2017 reconhecido. Cole linhas com Módulos 1–4 e Módulo 5."
      );
    }
  };

  const handleAplicarTotaisManuais = () => {
    if (!calculoManualIn05) return;
    setParticipacaoMateriais(calculoManualIn05);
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
  const sliderValor = clampSliderMateriais(participacaoMateriais);

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Módulo */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400">
              <Scale className="h-3 w-3" />
              IN 05/2017 · Acórdão 3.290/2026-TCU
            </span>
            <span className="rounded-full border border-zinc-900/[0.08] bg-zinc-900/[0.03] px-2.5 py-0.5 font-mono text-[11px] text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400">
              {usarParametrosOriginaisTcu
                ? "Premissa Original TCU (11,3% · -44,2%)"
                : `Res. Senado 61/2026 (${formatarPct(cbsIbsRefSessao, 1)} · -${formatarPct(redutorGovSessao, 1)})`}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Reequilíbrio Econômico-Financeiro 2027
          </h1>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Simulação paramétrica instantânea para contratos contínuos com dedicação exclusiva de mão de obra (Apêndice B · TCU e LC nº 214/2025).
          </p>
        </div>
      </div>

      {/* Split 2 Colunas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Coluna Esquerda: Entradas Ultra-Rápidas */}
        <div className="space-y-4 lg:col-span-5">
          {/* Card Principal de Entradas */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-xs obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            {/* 1. Presets de 1 clique */}
            <div>
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Perfis Típicos de Contrato (1 clique)
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-2">
                {PRESETS_SERVICO.map((preset) => {
                  const ativo =
                    tentarConverterDecimal(participacaoMateriais).valor?.eq(
                      d(preset.pct)
                    ) ?? false;
                  return (
                    <button
                      key={preset.rotulo}
                      type="button"
                      onClick={() => setParticipacaoMateriais(preset.pct)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left font-mono text-xs transition-colors duration-150 ${
                        ativo
                          ? "border-blue-500/50 bg-blue-500/12 font-medium text-blue-700 dark:text-blue-300"
                          : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-700 hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-white/[0.16]"
                      }`}
                    >
                      {preset.rotulo}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Regime 2026 */}
            <div className="mt-5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Regime Tributário do Contrato em 2026
              </p>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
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
                      <div className="text-xs font-medium">{item.rotulo}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-zinc-500 dark:text-zinc-400">
                        {item.detalhe}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Valor Mensal + Meses */}
            <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="reequilibrio-valor-input"
                  className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                >
                  Valor Mensal Vigente 2026 (R$)
                </label>
                <input
                  id="reequilibrio-valor-input"
                  type="text"
                  inputMode="decimal"
                  value={valorMensal2026}
                  onChange={(e) => setValorMensal2026(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                  placeholder="100000,00"
                />
              </div>
              <div>
                <label
                  htmlFor="reequilibrio-meses-input"
                  className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                >
                  Meses 2027
                </label>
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

            {/* Slider + Input Participação de Materiais/Insumos */}
            <div className="mt-5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="reequilibrio-mat-input"
                  className="font-mono text-[10px] uppercase tracking-wider text-zinc-500"
                >
                  Materiais e Insumos no Custo Direto (%)
                </label>
                <div className="flex items-center gap-1">
                  <input
                    id="reequilibrio-mat-input"
                    type="text"
                    inputMode="decimal"
                    value={participacaoMateriais}
                    onChange={(e) => setParticipacaoMateriais(e.target.value)}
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
                onChange={(e) => setParticipacaoMateriais(e.target.value)}
                className="mt-2.5 h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-zinc-200 accent-blue-600 dark:bg-zinc-800"
              />
              <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-zinc-500">
                <span>0% (Pura Mão de Obra)</span>
                <span>30%</span>
                <span>60%</span>
              </div>
            </div>
          </section>

          {/* 4. Gaveta Recolhível: Importar Planilha IN 05/2017 */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <button
              type="button"
              onClick={() => setGavetaIn05Aberta((v) => !v)}
              aria-expanded={gavetaIn05Aberta}
              className="flex w-full items-center justify-between px-5 py-3.5 text-left"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                <ClipboardPaste className="h-3.5 w-3.5 text-blue-500" />
                Importar Planilha IN 05/2017
              </span>
              <ChevronDown
                className={`h-4 w-4 text-zinc-500 transition-transform duration-150 ${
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
                    <textarea
                      rows={4}
                      value={textoClipboard}
                      onChange={(e) => handleColarPlanilha(e.target.value)}
                      placeholder={
                        "Cole aqui as linhas da planilha de custos (Módulos 1 a 4, Módulo 5 - Insumos, Total Mensal)..."
                      }
                      className="w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 p-2.5 font-mono text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-100"
                    />
                    {feedbackClipboard && (
                      <p className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                        {feedbackClipboard}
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
              className="flex w-full items-center justify-between px-5 py-3.5 text-left"
            >
              <span className="flex items-center gap-2 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                <ShieldAlert className="h-3.5 w-3.5 text-blue-500" />
                Auditar Pedido da Contratada / Premissas Avançadas
              </span>
              <ChevronDown
                className={`h-4 w-4 text-zinc-500 transition-transform duration-150 ${
                  gavetaAvancadaAberta ? "rotate-180" : ""
                }`}
              />
            </button>

            {gavetaAvancadaAberta && (
              <div className="space-y-4 border-t border-zinc-900/[0.06] px-5 pb-5 pt-3.5 dark:border-white/[0.06]">
                {/* Pedido da Contratada */}
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Pedido Protocolado pela Contratada (Opcional)
                    </span>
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
                  <input
                    type="text"
                    inputMode="decimal"
                    value={valorPedido}
                    onChange={(e) => setValorPedido(e.target.value)}
                    placeholder={
                      modoPedido === "PCT"
                        ? "Ex.: 4,50 (% de reajuste pleiteado)"
                        : "Ex.: 104500,00 (novo valor mensal pedido)"
                    }
                    className="mt-1.5 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                  />
                </div>

                {/* Estoque Art. 381 (só no Cumulativo) */}
                {regime2026 === "CUMULATIVO" && (
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Estoque Elegível em 31/12/2026 — Art. 381 (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={estoqueElegivel3112}
                      onChange={(e) => setEstoqueElegivel3112(e.target.value)}
                      placeholder="0,00 (crédito presumido de 9,25%)"
                      className="mt-1.5 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                  </div>
                )}

                {/* Grade de Premissas Tributárias */}
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      ISS Município (%)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={aliqIssPct}
                      onChange={(e) => {
                        setIssEditado(true);
                        setAliqIssPct(e.target.value);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Custos Indiretos + Lucro (%)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={cilPct}
                      onChange={(e) => setCilPct(e.target.value)}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      ICMS Médio Insumos (%)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={icmsInsumosPct}
                      onChange={(e) => {
                        setIcmsEditado(true);
                        setIcmsInsumosPct(e.target.value);
                      }}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                  </div>
                  <div>
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Redução Setorial (%)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={reducaoSetorialPct}
                      onChange={(e) => setReducaoSetorialPct(e.target.value)}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                  </div>
                  <div className="col-span-2">
                    <label className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Custo de Instrução do Órgão — Materialidade (R$)
                    </label>
                    <input
                      type="text"
                      inputMode="decimal"
                      value={custoInstrucaoOrgao}
                      onChange={(e) => setCustoInstrucaoOrgao(e.target.value)}
                      className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                    />
                  </div>
                </div>

                {/* Toggle Parâmetros Originais TCU */}
                <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 px-3 py-2.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                  <span className="text-xs text-zinc-700 dark:text-zinc-300">
                    Comparar com parâmetros originais TCU (11,3% / -44,2%)
                  </span>
                  <input
                    type="checkbox"
                    checked={usarParametrosOriginaisTcu}
                    onChange={(e) =>
                      setUsarParametrosOriginaisTcu(e.target.checked)
                    }
                    className="h-4 w-4 rounded accent-blue-600"
                  />
                </label>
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

              <span
                className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium ${
                  resultado.materialidade === "PRIORITARIO"
                    ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-400"
                    : "border-zinc-500/20 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400"
                }`}
              >
                {resultado.materialidade === "PRIORITARIO"
                  ? "Materialidade: Prioritário"
                  : "Baixa Materialidade"}
              </span>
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
                  Impacto Líquido ({resultado.mesesSaldo2027}m)
                </p>
                <p className="mt-1 font-mono text-2xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50">
                  {formatarMoedaBRL(resultado.deltaSaldoLiquido)}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                  {estoqueAtivo
                    ? `Já descontado crédito art. 381: ${formatarMoedaBRL(resultado.creditoEstoque)}`
                    : `Custo instrução ref.: ${formatarMoedaBRL(resultado.custoInstrucaoOrgao)}`}
                </p>
              </div>
            </div>

            <p className="mt-4 rounded-xl border border-zinc-900/[0.06] bg-zinc-50 px-3.5 py-2.5 text-xs leading-relaxed text-zinc-700 dark:border-white/[0.06] dark:bg-[#09090B] dark:text-zinc-300">
              {resultado.fundamentacaoVeredito}
            </p>
          </section>

          {/* 2. Comparativo Cenário A vs Cenário B + Ponto de Inversão */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-xs obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Comparativo Jurídico: Incidência de CBS/IBS na Base do ISS
              </p>
              {resultado.pontoInversaoMatPct && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                  <Sparkles className="h-3 w-3" />
                  Ponto de Inversão: {formatarPct(resultado.pontoInversaoMatPct)} de materiais
                </span>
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
                    Pleito: {formatarMoedaBRL(resultado.auditoriaPedido.valorPedidoMensal)} (
                    {formatarPct(resultado.auditoriaPedido.variacaoPedidaPct)})
                  </span>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-xs tabular-nums">
                  <div className="text-zinc-600 dark:text-zinc-400">
                    Excesso mensal:{" "}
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
                    Excesso no saldo:{" "}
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
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Sensibilidade Paramétrica (Curva Dinâmica Tabela B.1 · TCU)
              </p>
              <span className="font-mono text-[10px] text-zinc-500">
                Faixa destacada: mais próxima do contrato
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
