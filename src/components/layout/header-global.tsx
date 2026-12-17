"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeftRight, Moon, Sun } from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import { NOMES_HUMANOS_ABA } from "@/components/layout/seletor-tarefa";

function formatarDataCurta(iso?: string): string {
  if (!iso) return "--/--/----";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("pt-BR");
}

interface HeaderGlobalProps {
  onAbrirSeletor?: () => void;
}

export function HeaderGlobal({ onAbrirSeletor }: HeaderGlobalProps) {
  const {
    abaAtiva,
    setAbaAtiva,
    tema,
    toggleTema,
    setCommandMenuAberto,
    metadata,
    configSessao,
    statusCarregando,
    erroStatus,
  } = useAuditor();

  const [popoverRfbAberto, setPopoverRfbAberto] = useState(false);
  const rfbRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (rfbRef.current && !rfbRef.current.contains(e.target as Node)) {
        setPopoverRfbAberto(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setPopoverRfbAberto(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  const nomeTarefaAtual = NOMES_HUMANOS_ABA[abaAtiva];

  return (
    <header className="sticky top-0 z-40 h-14 border-b border-slate-900/[0.09] bg-[#F3F0EA]/85 shadow-[0_1px_0_rgba(255,255,255,0.65)] backdrop-blur-xl dark:border-slate-200/[0.09] dark:bg-[#090B10]/85 dark:shadow-[0_1px_0_rgba(255,255,255,0.03)]">
      <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
        {/* Esquerda: Marca (volta ao Início) + Breadcrumb + Trocar tarefa */}
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setAbaAtiva("inicio")}
            className="group flex shrink-0 items-center gap-2.5 rounded-lg py-1 pr-1 text-left focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
            title="Voltar para a tela inicial"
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
            <span className="font-editorial hidden text-[17px] tracking-tight text-[#16181D] transition-colors duration-150 group-hover:text-blue-600 dark:text-[#F1F4F9] dark:group-hover:text-blue-400 sm:inline">
              Auditor 2027
            </span>
          </button>

          {abaAtiva !== "inicio" && (
            <>
              <span
                aria-hidden="true"
                className="text-sm text-zinc-300 dark:text-zinc-700"
              >
                /
              </span>
              <span className="truncate text-xs font-medium text-zinc-800 dark:text-zinc-200 sm:text-sm">
                {nomeTarefaAtual}
              </span>
              {onAbrirSeletor && (
                <button
                  type="button"
                  onClick={onAbrirSeletor}
                  title="Trocar de tarefa (Alt+M)"
                  className="ml-1 inline-flex h-7 shrink-0 items-center gap-1.5 rounded-full border border-zinc-900/[0.10] bg-white/85 px-2.5 text-xs font-medium text-zinc-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-zinc-900/[0.20] hover:bg-white hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-white/[0.045] dark:text-zinc-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-blue-500/45 dark:hover:bg-white/[0.07] dark:hover:text-zinc-50"
                >
                  <ArrowLeftRight className="h-3 w-3 text-blue-600 dark:text-blue-400" />
                  <span className="hidden sm:inline">Trocar tarefa</span>
                </button>
              )}
            </>
          )}
        </div>

        {/* Direita: Pílula 2027 · UF (abre Parâmetros) + Base RFB + Ctrl K + Tema */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setAbaAtiva("parametros")}
            title="Clique para alterar UF, alíquotas e parâmetros"
            aria-label={`Parâmetros ativos: ${configSessao.anoFiscal} · ${configSessao.uf}. Clique para alterar UF, alíquotas e parâmetros`}
            className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 font-mono text-xs font-medium tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
              abaAtiva === "parametros"
                ? "border-blue-700/35 bg-blue-700/[0.09] text-blue-700 shadow-[0_1px_2px_rgba(29,78,216,0.08)] dark:border-blue-500/50 dark:bg-blue-500/15 dark:text-blue-300"
                : "border-zinc-900/[0.10] bg-white/85 text-zinc-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-zinc-900/[0.20] hover:bg-white hover:text-zinc-950 dark:border-white/[0.09] dark:bg-white/[0.045] dark:text-zinc-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-white/[0.18] dark:hover:text-zinc-50"
            }`}
          >
            <span>{configSessao.anoFiscal}</span>
            <span className="text-zinc-400 dark:text-zinc-500">·</span>
            <span>{configSessao.uf}</span>
          </button>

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
                className="inline-flex h-7 items-center gap-1.5 rounded-full border border-zinc-900/[0.10] bg-white/85 px-2.5 text-xs font-medium text-zinc-800 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-zinc-900/[0.20] hover:bg-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.09] dark:bg-white/[0.045] dark:text-zinc-200 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-white/[0.18]"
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

          <button
            type="button"
            onClick={() => setCommandMenuAberto(true)}
            aria-label="Abrir menu de comandos (Ctrl+K)"
            className="inline-flex h-7 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-white/85 px-2 text-xs text-zinc-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-zinc-900/[0.20] hover:bg-white hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.09] dark:bg-[#161B26] dark:text-[#9CA6B8] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-white/[0.18] dark:hover:text-[#F1F4F9]"
          >
            <kbd className="font-mono text-[11px] font-medium">Ctrl K</kbd>
          </button>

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
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-zinc-900/[0.10] bg-white/85 text-zinc-700 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-all duration-150 hover:border-zinc-900/[0.20] hover:bg-white hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.09] dark:bg-white/[0.045] dark:text-zinc-300 dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] dark:hover:border-white/[0.18] dark:hover:text-zinc-100"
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
