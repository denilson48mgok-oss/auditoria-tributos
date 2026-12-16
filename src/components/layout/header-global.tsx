"use client";

import React, { useEffect, useRef, useState } from "react";
import { ChevronDown, Moon, Sun } from "lucide-react";
import {
  useAuditor,
  type AbaNavegacao,
} from "@/components/providers/auditor-context";
import type { AnoFiscal } from "@/types/auditoria";

const ANOS_FISCAIS: AnoFiscal[] = [2027, 2028, 2029, 2030, 2031, 2032, 2033];

const GUIAS_PRINCIPAIS: Array<{ id: AbaNavegacao; rotulo: string; atalho: string }> = [
  { id: "inicio", rotulo: "Início", atalho: "Alt+1" },
  { id: "auditoria", rotulo: "Auditoria", atalho: "Alt+2" },
  { id: "consulta", rotulo: "Consulta Rápida", atalho: "Alt+3" },
  { id: "simulador", rotulo: "Simulador", atalho: "Alt+4" },
];

const MODULOS_EM_BREVE: Array<{ titulo: string; subtitulo?: string }> = [
  {
    titulo: "Conferir Nota Fiscal (XML)",
    subtitulo: "Audite NF-e 2027 item a item e faça triagem de DANFE",
  },
  { titulo: "BDI Obras" },
];

function formatarDataCurta(iso?: string): string {
  if (!iso) return "--/--/----";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("pt-BR");
}

export function HeaderGlobal() {
  const {
    voltarTelaEntrada,
    abaAtiva,
    setAbaAtiva,
    tema,
    toggleTema,
    setCommandMenuAberto,
    metadata,
    configSistema,
    configSessao,
    atualizarConfigSessao,
    statusCarregando,
    erroStatus,
    itensAuditados,
  } = useAuditor();

  const [popoverAnoAberto, setPopoverAnoAberto] = useState(false);
  const [popoverRfbAberto, setPopoverRfbAberto] = useState(false);
  const [popoverModulosAberto, setPopoverModulosAberto] = useState(false);
  const anoRef = useRef<HTMLDivElement | null>(null);
  const rfbRef = useRef<HTMLDivElement | null>(null);
  const modulosRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (anoRef.current && !anoRef.current.contains(e.target as Node)) {
        setPopoverAnoAberto(false);
      }
      if (rfbRef.current && !rfbRef.current.contains(e.target as Node)) {
        setPopoverRfbAberto(false);
      }
      if (modulosRef.current && !modulosRef.current.contains(e.target as Node)) {
        setPopoverModulosAberto(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPopoverAnoAberto(false);
        setPopoverRfbAberto(false);
        setPopoverModulosAberto(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const anosDisponiveis = configSistema?.cronograma
    ? (Object.keys(configSistema.cronograma)
        .map(Number)
        .filter((n) => !Number.isNaN(n))
        .sort((a, b) => a - b) as AnoFiscal[])
    : ANOS_FISCAIS;

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-zinc-900/[0.08] bg-[#FAFAFA]/85 backdrop-blur-md dark:border-white/[0.08] dark:bg-[#09090B]/80">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Esquerda: Monograma + Nome (retorna à Tela de Entrada) + Pill Ano-Base */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={voltarTelaEntrada}
            className="group flex items-center gap-2.5 rounded-lg py-1 pr-1 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
            title="Retornar à Tela de Entrada (Portal)"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-900/[0.10] bg-zinc-900/[0.04] transition-colors duration-150 group-hover:border-blue-500/40 dark:border-white/[0.10] dark:bg-white/[0.05]">
              <svg
                className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9.5 12l1.8 1.8 3.5-3.8"
                />
              </svg>
            </div>
            <span className="hidden text-sm font-semibold tracking-tight text-zinc-900 transition-colors duration-150 group-hover:text-blue-600 dark:text-zinc-100 dark:group-hover:text-blue-400 sm:inline">
              Auditor 2027
            </span>
          </button>

          {/* Pill Ano-Base */}
          <div ref={anoRef} className="relative">
            <button
              type="button"
              onClick={() => setPopoverAnoAberto((v) => !v)}
              aria-expanded={popoverAnoAberto}
              aria-label="Selecionar ano-base fiscal"
              className="inline-flex h-7 items-center gap-1 rounded-full border border-zinc-900/[0.08] bg-zinc-900/[0.03] px-2.5 font-mono text-xs font-medium tabular-nums text-zinc-700 transition-colors duration-150 hover:border-zinc-900/[0.18] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-white/[0.16] dark:hover:text-zinc-50"
            >
              <span>{configSessao.anoFiscal}</span>
              <ChevronDown className="h-3 w-3 text-zinc-500" />
            </button>

            {popoverAnoAberto && (
              <div
                role="menu"
                className="animate-dialog-in absolute left-0 top-9 z-50 w-44 rounded-xl border border-zinc-900/[0.09] bg-white p-1.5 shadow-sm obs-hairline dark:border-white/[0.08] dark:bg-[#111113]"
              >
                <p className="px-2 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                  Exercício Fiscal
                </p>
                <div className="mt-0.5 space-y-0.5">
                  {anosDisponiveis.map((ano) => {
                    const ativo = configSessao.anoFiscal === ano;
                    return (
                      <button
                        key={ano}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          atualizarConfigSessao({ anoFiscal: ano });
                          setPopoverAnoAberto(false);
                        }}
                        className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 font-mono text-xs tabular-nums transition-colors duration-150 ${
                          ativo
                            ? "bg-blue-500/12 font-medium text-blue-700 dark:text-blue-400"
                            : "text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-[#18181B]"
                        }`}
                      >
                        <span>{ano}</span>
                        {ativo && (
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Centro: Navegação por Guias Segmentadas */}
        <div ref={modulosRef} className="relative min-w-0">
          <nav
            aria-label="Navegação Principal"
            className="flex items-center gap-1 overflow-x-auto rounded-full border border-zinc-900/[0.06] bg-zinc-900/[0.04] p-1 dark:border-white/[0.06] dark:bg-white/[0.04]"
          >
            {GUIAS_PRINCIPAIS.map((guia) => {
              const ativa = abaAtiva === guia.id;
              const mostrarContador =
                guia.id === "auditoria" && itensAuditados.length > 0;
              return (
                <button
                  key={guia.id}
                  type="button"
                  onClick={() => {
                    setPopoverModulosAberto(false);
                    setAbaAtiva(guia.id);
                  }}
                  title={`${guia.rotulo} (${guia.atalho})`}
                  className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    ativa
                      ? "bg-white text-zinc-950 shadow-xs dark:bg-white/[0.10] dark:text-zinc-50"
                      : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  <span>{guia.rotulo}</span>
                  {mostrarContador && (
                    <span className="font-mono text-[11px] tabular-nums text-blue-600 dark:text-blue-400">
                      · {itensAuditados.length}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setPopoverModulosAberto((v) => !v)}
              aria-expanded={popoverModulosAberto}
              aria-haspopup="menu"
              className={`inline-flex h-7 shrink-0 items-center gap-1 rounded-full px-3 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                abaAtiva === "equalizador" ||
                abaAtiva === "reequilibrio" ||
                abaAtiva === "pesquisa" ||
                popoverModulosAberto
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-white/[0.10] dark:text-zinc-50"
                  : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <span>Módulos</span>
              <ChevronDown
                className={`h-3 w-3 transition-transform duration-150 ${
                  popoverModulosAberto ? "rotate-180" : ""
                }`}
              />
            </button>

            <button
              type="button"
              onClick={() => {
                setPopoverModulosAberto(false);
                setAbaAtiva("parametros");
              }}
              title="Parâmetros (Alt+5)"
              className={`inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                abaAtiva === "parametros"
                  ? "bg-white text-zinc-950 shadow-xs dark:bg-white/[0.10] dark:text-zinc-50"
                  : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
              }`}
            >
              <span>Parâmetros</span>
            </button>
          </nav>

          {popoverModulosAberto && (
            <div
              role="menu"
              aria-label="Módulos especializados"
              className="animate-dialog-in absolute right-0 top-10 z-50 w-72 rounded-xl border border-zinc-900/[0.09] bg-white p-1.5 shadow-sm obs-hairline dark:border-white/[0.08] dark:bg-[#111113]"
            >
              <p className="px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                Módulos Especializados
              </p>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAbaAtiva("equalizador");
                  setPopoverModulosAberto(false);
                }}
                className={`mt-0.5 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 ${
                  abaAtiva === "equalizador"
                    ? "bg-blue-500/12 font-medium text-blue-700 dark:text-blue-400"
                    : "text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-[#18181B]"
                }`}
              >
                <span>Equalizador de Propostas</span>
                {abaAtiva === "equalizador" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAbaAtiva("reequilibrio");
                  setPopoverModulosAberto(false);
                }}
                className={`mt-0.5 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 ${
                  abaAtiva === "reequilibrio"
                    ? "bg-blue-500/12 font-medium text-blue-700 dark:text-blue-400"
                    : "text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-[#18181B]"
                }`}
              >
                <span>Reequilíbrio IN 05/2017 · TCU</span>
                {abaAtiva === "reequilibrio" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                )}
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setAbaAtiva("pesquisa");
                  setPopoverModulosAberto(false);
                }}
                className={`mt-0.5 flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 ${
                  abaAtiva === "pesquisa"
                    ? "bg-blue-500/12 font-medium text-blue-700 dark:text-blue-400"
                    : "text-zinc-800 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-[#18181B]"
                }`}
              >
                <span>Pesquisa de Preços 2026 → 2027</span>
                {abaAtiva === "pesquisa" && (
                  <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                )}
              </button>

              <div className="my-1 border-t border-zinc-900/[0.06] dark:border-white/[0.06]" />

              <div className="space-y-0.5">
                {MODULOS_EM_BREVE.map((item) => (
                  <button
                    key={item.titulo}
                    type="button"
                    role="menuitem"
                    disabled
                    aria-disabled="true"
                    className="flex w-full cursor-not-allowed items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs text-zinc-400 dark:text-zinc-500"
                  >
                    <span className="min-w-0">
                      <span className="block">{item.titulo}</span>
                      {item.subtitulo && (
                        <span className="mt-0.5 block text-[10px] leading-snug text-zinc-400/90 dark:text-zinc-500">
                          {item.subtitulo}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-full border border-zinc-900/[0.08] bg-zinc-100 px-2 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400">
                      Em breve
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Direita: Base RFB (verde semântico online) + Ctrl K + Toggle Tema */}
        <div className="flex items-center gap-2">
          <div ref={rfbRef} className="relative hidden md:block">
            {statusCarregando ? (
              <div className="h-7 w-24 animate-pulse rounded-full border border-zinc-900/[0.08] bg-zinc-900/[0.04] dark:border-white/[0.08] dark:bg-white/[0.04]" />
            ) : (
              <button
                type="button"
                onClick={() => setPopoverRfbAberto((v) => !v)}
                aria-expanded={popoverRfbAberto}
                title={
                  metadata
                    ? `Base RFB ${metadata.versaoBanco} · ${metadata.commitSha1.slice(0, 7)} · ${formatarDataCurta(metadata.compiladoEm)}`
                    : erroStatus ?? "Base RFB local"
                }
                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-zinc-900/[0.08] bg-zinc-900/[0.03] px-2.5 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-zinc-900/[0.16] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-300 dark:hover:border-white/[0.16]"
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    erroStatus
                      ? "bg-rose-500"
                      : "animate-pulse bg-emerald-500 dark:bg-emerald-400"
                  }`}
                />
                <span>{erroStatus ? "Erro RFB" : "Base RFB"}</span>
              </button>
            )}

            {popoverRfbAberto && metadata && (
              <div className="animate-dialog-in absolute right-0 top-9 z-50 w-72 rounded-xl border border-zinc-900/[0.09] bg-white p-3.5 text-xs shadow-sm obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-zinc-900 dark:text-zinc-100">
                    SQLite Oficial Receita Federal
                  </span>
                  <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-700 dark:text-emerald-400">
                    {metadata.versaoBanco}
                  </span>
                </div>
                <dl className="mt-2.5 space-y-1.5 border-t border-zinc-900/[0.06] pt-2.5 font-mono text-[11px] tabular-nums dark:border-white/[0.06]">
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Compilação</dt>
                    <dd className="text-zinc-800 dark:text-zinc-200">
                      {formatarDataCurta(metadata.compiladoEm)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Commit SHA-1</dt>
                    <dd className="text-zinc-800 dark:text-zinc-200">
                      {metadata.commitSha1.slice(0, 7)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">NCM / NBS</dt>
                    <dd className="text-zinc-800 dark:text-zinc-200">
                      {metadata.totalNcm.toLocaleString("pt-BR")} /{" "}
                      {metadata.totalNbs.toLocaleString("pt-BR")}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-zinc-500">Classificações</dt>
                    <dd className="text-zinc-800 dark:text-zinc-200">
                      {metadata.totalClassificacoes}
                    </dd>
                  </div>
                </dl>
              </div>
            )}
          </div>

          {/* Botão Ctrl K */}
          <button
            type="button"
            onClick={() => setCommandMenuAberto(true)}
            aria-label="Abrir menu de comandos (Ctrl+K)"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-900/[0.03] px-2 text-xs text-zinc-600 transition-colors duration-150 hover:border-zinc-900/[0.16] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:border-white/[0.16] dark:hover:text-zinc-100"
          >
            <kbd className="font-mono text-[11px] font-medium">Ctrl K</kbd>
          </button>

          {/* Toggle de Tema */}
          <button
            type="button"
            onClick={toggleTema}
            aria-label={
              tema === "dark"
                ? "Mudar para modo claro"
                : "Mudar para modo escuro Obsidian"
            }
            title={
              tema === "dark"
                ? "Alternar para modo claro"
                : "Alternar para Obsidian Dark"
            }
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-900/[0.08] bg-zinc-900/[0.03] text-zinc-600 transition-colors duration-150 hover:border-zinc-900/[0.16] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:border-white/[0.16] dark:hover:text-zinc-100"
          >
            {tema === "dark" ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
