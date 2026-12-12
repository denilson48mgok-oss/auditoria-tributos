"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Decimal from "decimal.js";
import {
  ArrowRight,
  Database,
  FileSpreadsheet,
  Search,
  Upload,
  Zap,
} from "lucide-react";
import {
  formatarMoedaBRL,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  DeParaModal,
  usePlanilhaUpload,
} from "@/components/auditoria/upload-mapper";
import {
  classificarRegraReceita,
  formatarCodigoCatalogo,
} from "@/components/ui/fiscal-badge";
import { auditarItem, resolverParametrosAno } from "@/lib/fiscal";
import type {
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

interface CatalogoRadarResultado {
  codigo: string;
  descricao: string;
  tipo: TipoOperacao;
  regra?: ResultadoConsultaReceita;
}

const CHIPS_RADAR: Array<{
  codigo: string;
  codigoFormatado: string;
  rotulo: string;
}> = [
  { codigo: "10063021", codigoFormatado: "1006.30.21", rotulo: "Arroz" },
  { codigo: "27101921", codigoFormatado: "2710.19.21", rotulo: "Diesel" },
  { codigo: "40151200", codigoFormatado: "4015.12.00", rotulo: "Luva" },
];

function parseValorMonetario(raw: string): string {
  const limpo = raw.replace(/[^\d.,]/g, "").trim();
  if (!limpo) return "0";
  if (limpo.includes(",")) {
    const semMilhar = limpo.replace(/\./g, "").replace(",", ".");
    try {
      const dec = new Decimal(semMilhar);
      return dec.isFinite() && dec.gte(0) ? dec.toString() : "0";
    } catch {
      return "0";
    }
  }
  try {
    const dec = new Decimal(limpo);
    return dec.isFinite() && dec.gte(0) ? dec.toString() : "0";
  } catch {
    return "0";
  }
}

export function TelaInicial() {
  const {
    metadata,
    configSessao,
    atualizarConfigSessao,
    carregarLoteTeste12,
    processandoLote,
    baixarPlanilhaModelo,
    baixandoTemplate,
    abrirNoSimulador,
    erroLote,
  } = useAuditor();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [arrastando, setArrastando] = useState(false);
  const [tickerFlash, setTickerFlash] = useState(false);

  // Teste Relâmpago (Mini-Simulador Inline)
  const [valorInput, setValorInput] = useState("10.000,00");
  const [tipoTeste, setTipoTeste] = useState<TipoOperacao>("BEM");

  // Radar NCM / NBS
  const [buscaRadar, setBuscaRadar] = useState("");
  const [resultadosRadar, setResultadosRadar] = useState<
    CatalogoRadarResultado[]
  >([]);
  const [carregandoRadar, setCarregandoRadar] = useState(false);

  const {
    carregandoParse,
    enviandoAuditoria,
    erro: erroUpload,
    arquivoSelecionado,
    dadosParse,
    linhasEditaveis,
    editarCelulaPreview,
    mapeamento,
    setMapeamento,
    processarArquivo,
    confirmarMapeamento,
    fecharMapper,
  } = usePlanilhaUpload();

  // Parâmetros fiscais dinâmicos do exercício ativo
  const equacaoViva = useMemo(() => {
    const paramsAno = resolverParametrosAno(configSessao);
    const cbsPct = new Decimal(paramsAno?.cbsReferenciaPct ?? "10.4000");
    const ibsPct = new Decimal(paramsAno?.ibsUfReferenciaPct ?? "0.0500").plus(
      paramsAno?.ibsMunReferenciaPct ?? "0.0500"
    );
    const redutorPct = new Decimal(paramsAno?.redutorComprasGovPct ?? "39.7000");
    const fatorGov = new Decimal(1).minus(redutorPct.div(100));
    const efetivoPct = cbsPct.plus(ibsPct).times(fatorGov);

    return {
      cbsStr: cbsPct.toFixed(2).replace(".", ","),
      ibsStr: ibsPct.toFixed(2).replace(".", ","),
      redutorStr: redutorPct.toFixed(2).replace(".", ","),
      efetivoStr: efetivoPct.toFixed(4).replace(".", ","),
    };
  }, [configSessao]);

  // Cálculo instantâneo via motor real decimal.js (sem network latency)
  const simulacaoRelampago = useMemo(() => {
    const vLiqStr = parseValorMonetario(valorInput);

    const comRedutor = auditarItem(
      {
        id: "cockpit-relampago-com",
        numeroItem: "01",
        descricao: "Teste Relâmpago",
        tipoOperacao: tipoTeste,
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: vLiqStr,
      },
      configSessao
    );

    const semRedutor = auditarItem(
      {
        id: "cockpit-relampago-sem",
        numeroItem: "01",
        descricao: "Teste Relâmpago Sem Redutor",
        tipoOperacao: tipoTeste,
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: true,
        valorLiquidoBase: vLiqStr,
      },
      configSessao
    );

    const gov = comRedutor.cenarioAtivo.demonstrativoGov;
    const aliqComRed = new Decimal(gov.aliqCbsEfetivaPct || "0")
      .plus(gov.aliqIbsUfEfetivaPct || "0")
      .plus(gov.aliqIbsMunEfetivaPct || "0");
    const aliqSemRed = new Decimal(gov.aliqCbsSemRedutorPct || "0")
      .plus(gov.aliqIbsUfSemRedutorPct || "0")
      .plus(gov.aliqIbsMunSemRedutorPct || "0");

    const paramsAno = resolverParametrosAno(configSessao);
    const redutorPct = new Decimal(paramsAno?.redutorComprasGovPct ?? "39.70")
      .toFixed(1)
      .replace(".", ",");

    return {
      vLiqStr,
      precoComRedutor: comRedutor.cenarioAtivo.precoTotalAuditado,
      precoSemRedutor: semRedutor.cenarioAtivo.precoTotalAuditado,
      economiaRedutor: gov.economiaRedutorGov,
      aliqComRedStr: aliqComRed.toFixed(2).replace(".", ","),
      aliqSemRedStr: aliqSemRed.toFixed(2).replace(".", ","),
      redutorLabel: redutorPct,
    };
  }, [configSessao, tipoTeste, valorInput]);

  // Busca instantânea Radar NCM / NBS com debounce de 150ms
  useEffect(() => {
    const q = buscaRadar.trim();
    if (q.length < 2) {
      setResultadosRadar([]);
      setCarregandoRadar(false);
      return;
    }

    let ativo = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setCarregandoRadar(true);
      try {
        const params = new URLSearchParams({
          q,
          limite: "3",
          incluirRegra: "true",
          dataReferencia: `${configSessao.anoFiscal}-01-01`,
        });
        const res = await fetch(`/api/catalogo?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok || !ativo) return;
        const data = (await res.json()) as CatalogoRadarResultado[];
        if (ativo) {
          setResultadosRadar(Array.isArray(data) ? data.slice(0, 3) : []);
        }
      } catch {
        if (ativo) setResultadosRadar([]);
      } finally {
        if (ativo) setCarregandoRadar(false);
      }
    }, 150);

    return () => {
      ativo = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [buscaRadar, configSessao.anoFiscal]);

  const handleToggleIvaNaBase = () => {
    atualizarConfigSessao({ ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss });
    setTickerFlash(false);
    requestAnimationFrame(() => setTickerFlash(true));
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setArrastando(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processarArquivo(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processarArquivo(file);
    e.target.value = "";
  };

  const totalRegrasLocais = metadata
    ? (metadata.totalNcm + metadata.totalNbs).toLocaleString("pt-BR")
    : "16.399";

  return (
    <div className="relative overflow-hidden">
      {/* Atmosfera Obsidian: Glow radial azul cobalto sutil + dot-grid */}
      <div
        aria-hidden="true"
        className="obs-cockpit-glow pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="obs-dot-grid pointer-events-none absolute inset-0"
      />

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-56px)] max-w-5xl flex-col justify-center gap-3.5 px-6 py-4 lg:gap-4">
        {/* BLOCO 1 — Cabeçalho Compacto + Faixa Tributária Viva */}
        <section className="space-y-2.5">
          <div className="space-y-1">
            <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              LC 214/2025 · RES. SENADO 61/2026 · EXERCÍCIO{" "}
              <span className="tabular-nums">{configSessao.anoFiscal}</span>
            </p>
            <h1 className="text-2xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-zinc-50 sm:text-3xl">
              Auditoria Tributária de Licitações
            </h1>
          </div>

          {/* Live Fiscal Ticker */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-900/[0.08] bg-white px-4 py-2.5 obs-hairline transition-colors duration-150 dark:border-white/[0.08] dark:bg-[#111113] ${
              tickerFlash ? "animate-ticker-flash" : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
              <span>CBS {equacaoViva.cbsStr}%</span>
              <span className="text-zinc-500">+</span>
              <span>IBS {equacaoViva.ibsStr}%</span>
              <span className="text-zinc-500">→</span>
              <span>Redutor Gov. -{equacaoViva.redutorStr}%</span>
              <span className="text-zinc-500">=</span>
              <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-blue-700 dark:text-blue-300">
                {equacaoViva.efetivoStr}% efetivo
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="font-mono text-[11px] text-zinc-500 dark:text-zinc-400">
                {configSessao.ivaNaBaseIcmsIss
                  ? "Cenário B: IVA na base"
                  : "Cenário A: Conservador"}
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={configSessao.ivaNaBaseIcmsIss}
                aria-label="Alternar IVA na base ICMS/ISS"
                onClick={handleToggleIvaNaBase}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-blue-500/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-blue-500/40"
              >
                <span>IVA na base ICMS/ISS</span>
                <span
                  className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors duration-150 ${
                    configSessao.ivaNaBaseIcmsIss
                      ? "bg-blue-600"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`h-3 w-3 rounded-full bg-white transition-transform duration-150 ${
                      configSessao.ivaNaBaseIcmsIss
                        ? "translate-x-3"
                        : "translate-x-0"
                    }`}
                  />
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* BLOCO 2 — Palco Central: Dropzone Tátil */}
        <section
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={handleDrop}
          className={`relative rounded-2xl border px-6 py-5 text-center obs-hairline transition-all duration-150 sm:px-8 sm:py-6 ${
            arrastando
              ? "scale-[1.005] border-solid border-blue-400 bg-blue-500/[0.06]"
              : "border-dashed border-zinc-900/[0.16] bg-white hover:border-blue-500/40 dark:border-white/[0.15] dark:bg-[#111113] dark:hover:border-blue-500/40"
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
            {arrastando ? (
              <Upload className="h-5 w-5" />
            ) : (
              <FileSpreadsheet className="h-5 w-5" />
            )}
          </div>

          <h2 className="mt-2.5 text-base font-medium tracking-tight text-zinc-900 dark:text-zinc-100 sm:text-lg">
            {carregandoParse
              ? "Interpretando colunas da planilha..."
              : arrastando
                ? "Solte o arquivo para iniciar a auditoria imediata"
                : "Arraste a planilha da proposta para auditar"}
          </h2>

          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Aceita <span className="font-mono">.xlsx</span> e{" "}
            <span className="font-mono">.csv</span> · Processamento 100% local via
            motor <span className="font-mono">decimal.js</span> + base SQLite RFB
          </p>

          {/* Barra de Ações (3 níveis) */}
          <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={carregandoParse}
              className="inline-flex h-9 items-center gap-2 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Selecionar arquivo</span>
            </button>

            <button
              type="button"
              onClick={() => void carregarLoteTeste12()}
              disabled={processandoLote}
              className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-4 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-blue-500/40 hover:bg-zinc-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-blue-500/40 dark:hover:bg-white/[0.09]"
            >
              <Zap className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                {processandoLote
                  ? "Auditando 12 cenários..."
                  : "Carregar lote de teste (12 cenários)"}
              </span>
            </button>
          </div>

          <div className="mt-2">
            <button
              type="button"
              onClick={() => void baixarPlanilhaModelo()}
              disabled={baixandoTemplate}
              className="text-xs text-zinc-500 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:hover:text-blue-400"
            >
              {baixandoTemplate
                ? "Gerando planilha modelo..."
                : "Baixar planilha modelo (.xlsx)"}
            </button>
          </div>

          {(erroUpload || erroLote) && !dadosParse && (
            <p className="mt-3 text-xs text-rose-600 dark:text-rose-400">
              {erroUpload || erroLote}
            </p>
          )}
        </section>

        {/* BLOCO 3 — Linha Bento Inferior (2 Micro-Widgets Vivos) */}
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {/* Card Esquerdo — Teste Relâmpago */}
          <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Zap className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Teste Relâmpago
                </h3>
              </div>
              <button
                type="button"
                onClick={() =>
                  abrirNoSimulador({
                    valorLiquidoBase: simulacaoRelampago.vLiqStr,
                    tipoOperacao: tipoTeste,
                    descricao: "Item do Teste Relâmpago",
                  })
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 transition-colors duration-150 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:text-zinc-400 dark:hover:text-blue-400"
              >
                <span>Simulador completo</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </div>

            {/* Controle Compacto */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[160px] flex-1">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 font-mono text-xs text-zinc-500">
                  R$
                </span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Valor líquido para teste relâmpago"
                  value={valorInput}
                  onChange={(e) => setValorInput(e.target.value)}
                  className="w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 py-2 pl-9 pr-3 font-mono text-base font-medium tabular-nums text-zinc-950 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                />
              </div>

              <div className="flex rounded-lg border border-zinc-900/[0.08] bg-zinc-100 p-0.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                <button
                  type="button"
                  onClick={() => setTipoTeste("BEM")}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                    tipoTeste === "BEM"
                      ? "bg-blue-600/15 text-blue-700 shadow-xs dark:bg-blue-500/15 dark:text-blue-300"
                      : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  Mercadoria {configSessao.icmsPct.replace(".", ",")}%
                </button>
                <button
                  type="button"
                  onClick={() => setTipoTeste("SERVICO")}
                  className={`rounded-md px-2.5 py-1.5 font-mono text-[11px] font-medium tabular-nums transition-colors duration-150 ${
                    tipoTeste === "SERVICO"
                      ? "bg-blue-600/15 text-blue-700 shadow-xs dark:bg-blue-500/15 dark:text-blue-300"
                      : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"
                  }`}
                >
                  Serviço {configSessao.issPct.replace(".", ",")}%
                </button>
              </div>
            </div>

            {/* Saída Instantânea */}
            <div className="grid grid-cols-2 gap-3 pt-0.5 font-mono tabular-nums">
              <div className="rounded-lg border border-zinc-900/[0.06] bg-zinc-50 px-3 py-2 dark:border-white/[0.06] dark:bg-[#18181B]/70">
                <p className="text-[11px] text-zinc-500">
                  Com redutor ({simulacaoRelampago.aliqComRedStr}%)
                </p>
                <p className="mt-0.5 text-sm font-semibold text-zinc-950 dark:text-zinc-100">
                  {formatarMoedaBRL(simulacaoRelampago.precoComRedutor)}
                </p>
              </div>
              <div className="rounded-lg border border-zinc-900/[0.06] bg-zinc-50 px-3 py-2 dark:border-white/[0.06] dark:bg-[#18181B]/70">
                <p className="text-[11px] text-zinc-500">
                  Sem redutor ({simulacaoRelampago.aliqSemRedStr}%)
                </p>
                <p className="mt-0.5 text-sm font-medium text-zinc-600 dark:text-zinc-400">
                  {formatarMoedaBRL(simulacaoRelampago.precoSemRedutor)}
                </p>
              </div>
            </div>

            {/* Economia financeira positiva: preservada em verde semântico */}
            <div className="flex items-center justify-between rounded-lg border border-emerald-500/20 bg-emerald-500/[0.08] px-3 py-1.5 font-mono text-xs tabular-nums text-emerald-700 dark:text-emerald-400">
              <span>Economia do redutor ({simulacaoRelampago.redutorLabel}%)</span>
              <span className="font-semibold">
                - {formatarMoedaBRL(simulacaoRelampago.economiaRedutor)}
              </span>
            </div>
          </div>

          {/* Card Direito — Radar NCM / NBS */}
          <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Radar NCM / NBS
                </h3>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                {totalRegrasLocais} regras locais
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                id="cockpit-radar-search"
                type="text"
                value={buscaRadar}
                onChange={(e) => setBuscaRadar(e.target.value)}
                placeholder="Buscar NCM ou produto... (ex: 1006, diesel, luva)"
                aria-label="Buscar NCM ou produto no SQLite da Receita"
                className="w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 py-2 pl-9 pr-14 text-sm text-zinc-950 placeholder:text-zinc-500 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
              {buscaRadar ? (
                <button
                  type="button"
                  onClick={() => setBuscaRadar("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 font-mono text-[10px] text-zinc-500 hover:text-blue-600 dark:hover:text-blue-400"
                >
                  Limpar
                </button>
              ) : (
                <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-zinc-900/[0.08] bg-white px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.08] dark:bg-[#111113]">
                  /
                </kbd>
              )}
            </div>

            {buscaRadar.trim().length < 2 ? (
              <div className="flex flex-1 flex-col justify-between gap-2.5">
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Consulta direta ao SQLite oficial da Receita Federal. Teste um
                  código frequente:
                </p>
                <div className="flex flex-wrap gap-2">
                  {CHIPS_RADAR.map((chip) => (
                    <button
                      key={chip.codigo}
                      type="button"
                      onClick={() => setBuscaRadar(chip.codigo)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-zinc-900/[0.08] bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700 transition-colors duration-150 hover:border-blue-500/40 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-blue-500/40 dark:hover:text-zinc-100"
                    >
                      <span className="font-mono text-[11px] tabular-nums text-blue-600 dark:text-blue-400">
                        {chip.codigoFormatado}
                      </span>
                      <span className="text-zinc-400">·</span>
                      <span>{chip.rotulo}</span>
                    </button>
                  ))}
                </div>
              </div>
            ) : carregandoRadar ? (
              <div className="space-y-2 py-1">
                {[0, 1, 2].map((i) => (
                  <div
                    key={i}
                    className="h-9 animate-pulse rounded-lg bg-zinc-100 dark:bg-[#18181B]"
                  />
                ))}
              </div>
            ) : resultadosRadar.length === 0 ? (
              <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-zinc-900/[0.08] py-4 text-xs text-zinc-500 dark:border-white/[0.08]">
                Nenhuma regra encontrada para &ldquo;{buscaRadar.trim()}&rdquo;.
              </div>
            ) : (
              <ul className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
                {resultadosRadar.map((item) => {
                  const badge = item.regra
                    ? classificarRegraReceita(item.regra)
                    : {
                        rotulo: "Padrão",
                        classe:
                          "bg-zinc-500/10 text-zinc-500 border-zinc-500/20",
                      };
                  return (
                    <li key={`${item.tipo}-${item.codigo}`}>
                      <button
                        type="button"
                        onClick={() =>
                          abrirNoSimulador({
                            tipoOperacao: item.tipo,
                            codigoNcmNbs: item.codigo,
                            descricao: item.descricao,
                          })
                        }
                        className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:hover:bg-[#18181B]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-zinc-900 dark:text-zinc-200">
                            {formatarCodigoCatalogo(item.codigo, item.tipo)}
                          </span>
                          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                            {item.descricao}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums ${badge.classe}`}
                        >
                          {badge.rotulo}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {dadosParse && arquivoSelecionado && (
        <DeParaModal
          arquivo={arquivoSelecionado}
          dadosParse={dadosParse}
          linhasEditaveis={linhasEditaveis}
          onEditarCelula={editarCelulaPreview}
          mapeamento={mapeamento}
          onMapeamentoChange={setMapeamento}
          enviando={enviandoAuditoria}
          erro={erroUpload}
          onConfirmar={() => void confirmarMapeamento()}
          onFechar={fecharMapper}
        />
      )}
    </div>
  );
}
