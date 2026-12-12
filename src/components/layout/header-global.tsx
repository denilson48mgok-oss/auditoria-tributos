"use client";

import React from "react";
import {
  useAuditor,
  type AbaNavegacao,
} from "@/components/providers/auditor-context";
import type { AnoFiscal } from "@/types/auditoria";

const ANOS_FISCAIS: AnoFiscal[] = [2027, 2028, 2029, 2030, 2031, 2032, 2033];

const ABAS: Array<{ id: AbaNavegacao; rotulo: string }> = [
  { id: "lote", rotulo: "Auditoria em Lote" },
  { id: "simulador", rotulo: "Simulador Rápido" },
  { id: "parametros", rotulo: "Parâmetros" },
];

function formatarDataCurta(iso?: string): string {
  if (!iso) return "--/--/----";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString("pt-BR");
}

export function HeaderGlobal() {
  const {
    abaAtiva,
    setAbaAtiva,
    tema,
    toggleTema,
    compararLadoALado,
    toggleCompararLadoALado,
    metadata,
    configSistema,
    configSessao,
    atualizarConfigSessao,
    statusCarregando,
    erroStatus,
  } = useAuditor();

  const handleAnoChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const ano = Number(e.target.value) as AnoFiscal;
    atualizarConfigSessao({ anoFiscal: ano });
  };

  const handleUfChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const novaUf = e.target.value;
    const ufEncontrada = configSistema?.ufs.find((u) => u.uf === novaUf);
    atualizarConfigSessao({
      uf: novaUf,
      icmsPct: ufEncontrada ? ufEncontrada.icmsInternoPct : configSessao.icmsPct,
    });
  };

  const ufsDisponiveis = configSistema?.ufs ?? [
    { uf: configSessao.uf, nome: configSessao.uf, icmsInternoPct: configSessao.icmsPct },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto max-w-[1600px] px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Marca & Status SQLite */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white shadow-sm">
                <svg
                  className="h-5 w-5"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div>
                <h1 className="text-sm font-semibold tracking-tight text-slate-900 dark:text-slate-100 sm:text-base">
                  Auditor Tributário de Licitações
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  EC 132/2023 · LC 214/2025 · Compras Públicas
                </p>
              </div>
            </div>

            {statusCarregando ? (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                Carregando base SQLite...
              </span>
            ) : erroStatus ? (
              <span
                title={erroStatus}
                className="inline-flex items-center gap-1.5 rounded-full border border-red-300 bg-red-50 px-2.5 py-1 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300"
              >
                Erro na base fiscal
              </span>
            ) : metadata ? (
              <span
                title={`Repositório: ${metadata.repositorioOrigem} | NCM: ${metadata.totalNcm} | NBS: ${metadata.totalNbs} | Classificações: ${metadata.totalClassificacoes}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                <span>{metadata.versaoBanco}</span>
                <span className="font-mono text-[11px] opacity-80">
                  {metadata.commitSha1.slice(0, 7)}
                </span>
                <span className="opacity-75">
                  · {formatarDataCurta(metadata.compiladoEm)}
                </span>
              </span>
            ) : null}
          </div>

          {/* Controles Fixos */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Ano Fiscal */}
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/80">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                Ano
              </span>
              <select
                aria-label="Ano Fiscal"
                value={configSessao.anoFiscal}
                onChange={handleAnoChange}
                className="bg-transparent font-semibold text-slate-900 focus:outline-none dark:text-slate-100 tabular-nums"
              >
                {ANOS_FISCAIS.map((ano) => (
                  <option
                    key={ano}
                    value={ano}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {ano}
                  </option>
                ))}
              </select>
            </label>

            {/* UF */}
            <label className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-800/80">
              <span className="font-medium text-slate-600 dark:text-slate-400">
                UF
              </span>
              <select
                aria-label="UF de Destino"
                value={configSessao.uf}
                onChange={handleUfChange}
                className="bg-transparent font-semibold text-slate-900 focus:outline-none dark:text-slate-100"
              >
                {ufsDisponiveis.map((u) => (
                  <option
                    key={u.uf}
                    value={u.uf}
                    className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                  >
                    {u.uf} ({u.icmsInternoPct}%)
                  </option>
                ))}
              </select>
            </label>

            {/* Switch IVA na base do ICMS/ISS */}
            <button
              type="button"
              role="switch"
              aria-checked={configSessao.ivaNaBaseIcmsIss}
              onClick={() =>
                atualizarConfigSessao({
                  ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss,
                })
              }
              className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                configSessao.ivaNaBaseIcmsIss
                  ? "border-blue-500 bg-blue-600/15 text-blue-700 dark:border-blue-500 dark:bg-blue-500/20 dark:text-sky-300"
                  : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
              title="Incluir CBS/IBS na base de cálculo por dentro do ICMS/ISS"
            >
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors ${
                  configSessao.ivaNaBaseIcmsIss
                    ? "bg-blue-600"
                    : "bg-slate-400 dark:bg-slate-600"
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-white transition-transform ${
                    configSessao.ivaNaBaseIcmsIss
                      ? "translate-x-3"
                      : "translate-x-0"
                  }`}
                />
              </span>
              <span>IVA na base ICMS/ISS</span>
            </button>

            {/* Botão Comparar Lado a Lado */}
            <button
              type="button"
              onClick={toggleCompararLadoALado}
              aria-pressed={compararLadoALado}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                compararLadoALado
                  ? "border-sky-500 bg-sky-600 text-white"
                  : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
              }`}
            >
              <svg
                className="h-3.5 w-3.5"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M9 17V7m6 10V7M4 5h16a1 1 0 011 1v12a1 1 0 01-1 1H4a1 1 0 01-1-1V6a1 1 0 011-1z"
                />
              </svg>
              <span>Comparar Lado a Lado</span>
            </button>

            {/* Toggle Claro/Escuro */}
            <button
              type="button"
              onClick={toggleTema}
              aria-label={
                tema === "dark"
                  ? "Mudar para tema claro"
                  : "Mudar para tema escuro"
              }
              title={
                tema === "dark"
                  ? "Mudar para tema claro"
                  : "Mudar para tema escuro"
              }
              className="inline-flex items-center justify-center rounded-lg border border-slate-300 bg-slate-50 p-1.5 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {tema === "dark" ? (
                <svg
                  className="h-4 w-4 text-amber-400"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z"
                  />
                </svg>
              ) : (
                <svg
                  className="h-4 w-4 text-slate-700"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>

        {/* Abas de Navegação */}
        <nav
          aria-label="Navegação Principal"
          className="mt-3 flex items-center gap-1 border-t border-slate-200 pt-2.5 dark:border-slate-800"
        >
          {ABAS.map((aba) => {
            const ativa = abaAtiva === aba.id;
            return (
              <button
                key={aba.id}
                type="button"
                onClick={() => setAbaAtiva(aba.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors sm:text-sm ${
                  ativa
                    ? "bg-blue-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                }`}
              >
                {aba.rotulo}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
