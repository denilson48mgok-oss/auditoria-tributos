"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Database,
  FileSpreadsheet,
  Search,
  Upload,
  Zap,
} from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import {
  DeParaModal,
  usePlanilhaUpload,
} from "@/components/auditoria/upload-mapper";
import { SeletorTarefa } from "@/components/layout/seletor-tarefa";
import {
  formatarCodigoCatalogo,
  BADGES_FISCAIS,
} from "@/components/ui/fiscal-badge";
import { BotaoComoUsar, DicaCampo } from "@/components/ui/guia-tela";
import { resolverParametrosAno } from "@/lib/fiscal";
import { d, ZERO } from "@/lib/fiscal/arredondamento";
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

function traduzirBadgeRadar(regra?: ResultadoConsultaReceita): {
  rotulo: string;
  classe: string;
} {
  if (!regra || regra.estado === "PADRAO_SEM_EXCECAO" || regra.opcoes.length === 0) {
    return {
      rotulo: "Regra Geral · Desconto de 39,7%",
      classe: "bg-zinc-500/10 text-zinc-600 border-zinc-500/20 dark:text-zinc-400",
    };
  }
  if (regra.estado === "MULTIPLAS_REGRAS") {
    return {
      rotulo: "Mais de 1 regra · Escolher",
      classe: BADGES_FISCAIS.REVISAO_MANUAL_NCM.classe,
    };
  }
  const op = regra.opcoes[0];
  if (op.aliquotaUniformeMonofasica) {
    return {
      rotulo: "Combustível · Sem desconto de 39,7%",
      classe: BADGES_FISCAIS.DIVERGENCIA_BASE.classe,
    };
  }
  let redCbs = ZERO;
  try {
    redCbs = d(op.reducaoCbsPct || "0");
  } catch {
    redCbs = ZERO;
  }
  const anexoLower = (op.anexo ?? "").toLowerCase();
  const descLower = `${op.descricao} ${op.fundamentoLegal}`.toLowerCase();
  if (redCbs.gte(100)) {
    const isCesta =
      anexoLower.includes("anexo i ") ||
      anexoLower === "anexo i" ||
      descLower.includes("cesta") ||
      descLower.includes("alimenta");
    return {
      rotulo: isCesta
        ? "Cesta Básica · Isento de CBS/IBS"
        : "Isento de CBS/IBS · 0%",
      classe: BADGES_FISCAIS.OK.classe,
    };
  }
  if (redCbs.gt(0)) {
    const isSaude =
      descLower.includes("saúde") ||
      descLower.includes("saude") ||
      descLower.includes("médic") ||
      descLower.includes("medic") ||
      descLower.includes("dispositivo");
    const redStr = redCbs.isInteger()
      ? redCbs.toFixed(0)
      : redCbs.toFixed(1).replace(".", ",");
    return {
      rotulo: isSaude
        ? `Saúde · Redução de ${redStr}%`
        : `Redução setorial · -${redStr}%`,
      classe: BADGES_FISCAIS.OK.classe,
    };
  }
  return {
    rotulo: "Regra Geral · Desconto de 39,7%",
    classe: "bg-zinc-500/10 text-zinc-600 border-zinc-500/20 dark:text-zinc-400",
  };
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
    const cbsPct = d(paramsAno?.cbsReferenciaPct ?? "10.4000");
    const ibsPct = d(paramsAno?.ibsUfReferenciaPct ?? "0.0500").plus(
      d(paramsAno?.ibsMunReferenciaPct ?? "0.0500")
    );
    const brutoPct = cbsPct.plus(ibsPct);
    const redutorPct = d(paramsAno?.redutorComprasGovPct ?? "39.7000");
    const fatorGov = d("1").minus(redutorPct.div(d("100")));
    const efetivoPct = brutoPct.times(fatorGov);

    return {
      brutoStr: brutoPct.toFixed(1).replace(".", ","),
      bruto2Str: brutoPct.toFixed(2).replace(".", ","),
      redutorStr: redutorPct.toFixed(1).replace(".", ","),
      efetivoStr: efetivoPct.toFixed(2).replace(".", ","),
    };
  }, [configSessao]);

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

      <div className="relative z-10 mx-auto flex min-h-[calc(100vh-56px)] max-w-5xl flex-col justify-center gap-4 px-4 py-5 sm:px-6">
        {/* BLOCO 1 — Cabeçalho Acolhedor + Faixa de Parâmetros Traduzida */}
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-2xl font-semibold tracking-[-0.03em] text-zinc-950 dark:text-zinc-50 sm:text-[26px]">
                Auditoria Tributária de Licitações
              </h1>
              <p className="text-xs text-zinc-600 dark:text-zinc-400 sm:text-sm">
                Confira lances, planilhas e contratos com o desconto público de{" "}
                {equacaoViva.redutorStr}% e gere textos prontos para o processo.
              </p>
            </div>
            <div className="shrink-0 pt-0.5">
              <BotaoComoUsar tela="inicio" />
            </div>
          </div>

          {/* Faixa de Parâmetros Traduzida */}
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-900/[0.08] bg-white px-4 py-2 obs-hairline transition-colors duration-150 dark:border-white/[0.08] dark:bg-[#111113] ${
              tickerFlash ? "animate-ticker-flash" : ""
            }`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
              <span className="font-medium text-zinc-600 dark:text-zinc-400">
                Regra{" "}
                <span className="font-mono tabular-nums">
                  {configSessao.anoFiscal}
                </span>{" "}
                ({configSessao.uf}):
              </span>
              <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-blue-700 dark:text-blue-300">
                Imposto Público: {equacaoViva.efetivoStr}%
              </span>
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                (<span className="font-mono tabular-nums">{equacaoViva.brutoStr}%</span> menos{" "}
                <span className="font-mono tabular-nums">{equacaoViva.redutorStr}%</span> de
                desconto gov.)
              </span>
              <DicaCampo
                texto={`Em compras públicas (Art. 472, LC 214/2025), a alíquota de ${equacaoViva.bruto2Str}% (CBS+IBS) cai ${equacaoViva.redutorStr}% e vira ${equacaoViva.efetivoStr}% efetivos.`}
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-zinc-500 dark:text-zinc-400">
                Cálculo do ICMS/ISS:{" "}
                <strong className="font-medium text-zinc-800 dark:text-zinc-200">
                  {configSessao.ivaNaBaseIcmsIss
                    ? "Cenário B (IVA na base)"
                    : "Cenário A (Mais seguro)"}
                </strong>
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={configSessao.ivaNaBaseIcmsIss}
                aria-label="Alternar IVA na base do ICMS/ISS"
                onClick={handleToggleIvaNaBase}
                className="inline-flex items-center gap-2 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 py-1 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-blue-500/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-200 dark:hover:border-blue-500/40"
              >
                <span>IVA na base</span>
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
              <DicaCampo texto="Define se o novo imposto entra na base do ICMS/ISS. Na dúvida, mantenha desligado (Cenário A — mais seguro para o órgão)." />
            </div>
          </div>
        </section>

        {/* BLOCO 2 — Destaque Principal: Navegação Guiada "O que está na sua mesa?" */}
        <SeletorTarefa modo="inline" />

        {/* BLOCO 3 — Linha Compacta de Utilitários (Dropzone Excel + Consulta NCM/NBS) */}
        <section className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {/* Esquerda — Dropzone rápida de Excel */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setArrastando(true);
            }}
            onDragLeave={() => setArrastando(false)}
            onDrop={handleDrop}
            className={`flex flex-col justify-between gap-3 rounded-xl border p-4 obs-hairline transition-all duration-150 ${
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

            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
                {arrastando ? (
                  <Upload className="h-4 w-4" />
                ) : (
                  <FileSpreadsheet className="h-4 w-4" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  {carregandoParse
                    ? "Lendo colunas da planilha..."
                    : arrastando
                      ? "Solte o arquivo para conferir os preços"
                      : "Já está com a planilha pronta?"}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Arraste o Excel ou CSV do fornecedor aqui para ir direto à
                  auditoria (100% offline).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={carregandoParse}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Selecionar planilha</span>
              </button>

              <button
                type="button"
                onClick={() => void carregarLoteTeste12()}
                disabled={processandoLote}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:border-blue-500/40 hover:bg-zinc-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:border-blue-500/40 dark:hover:bg-white/[0.09]"
              >
                <Zap className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                <span>
                  {processandoLote ? "Auditando..." : "Exemplo (12 itens)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void baixarPlanilhaModelo()}
                disabled={baixandoTemplate}
                className="px-1 text-xs text-zinc-500 underline-offset-4 transition-colors duration-150 hover:text-blue-600 hover:underline disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:hover:text-blue-400"
              >
                {baixandoTemplate ? "Gerando..." : "Modelo (.xlsx)"}
              </button>
            </div>

            {(erroUpload || erroLote) && !dadosParse && (
              <p className="text-xs text-rose-600 dark:text-rose-400">
                {erroUpload || erroLote}
              </p>
            )}
          </div>

          {/* Direita — Consultar Produto ou Serviço (NCM / NBS) */}
          <div className="flex flex-col justify-between gap-2.5 rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Consultar Produto ou Serviço (NCM / NBS)
                </h3>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                {totalRegrasLocais} regras offline
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                id="cockpit-radar-search"
                type="text"
                value={buscaRadar}
                onChange={(e) => setBuscaRadar(e.target.value)}
                placeholder="Digite o nome ou código (ex.: arroz, diesel, luva, limpeza)..."
                aria-label="Consultar produto ou serviço pelo nome ou código NCM ou NBS"
                className="w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 py-1.5 pl-9 pr-14 text-sm text-zinc-950 placeholder:text-zinc-500 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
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
                  Veja se o item tem isenção, redução ou é combustível (tabela
                  oficial da Receita).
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
                    className="h-8 animate-pulse rounded-lg bg-zinc-100 dark:bg-[#18181B]"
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
                  const badge = traduzirBadgeRadar(item.regra);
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
                        className="flex w-full items-center justify-between gap-2.5 rounded-lg px-2 py-1.5 text-left transition-colors duration-150 hover:bg-zinc-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:hover:bg-[#18181B]"
                      >
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="shrink-0 font-mono text-xs font-medium tabular-nums text-zinc-900 dark:text-zinc-200">
                            {formatarCodigoCatalogo(item.codigo, item.tipo)}
                          </span>
                          <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                            {item.descricao}
                          </span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge.classe}`}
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
