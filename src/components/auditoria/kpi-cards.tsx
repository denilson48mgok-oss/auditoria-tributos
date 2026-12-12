"use client";

import React from "react";
import Decimal from "decimal.js";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import type { CodigoAlerta } from "@/types/auditoria";

export type FiltroAlerta = CodigoAlerta | "TODOS";

interface KpiCardsProps {
  filtroAlerta: FiltroAlerta;
  onFiltroAlertaChange: (alerta: FiltroAlerta) => void;
}

const METADADOS_ALERTA: Array<{
  codigo: CodigoAlerta;
  rotulo: string;
  corChipAtivo: string;
  corChipInativo: string;
}> = [
  {
    codigo: "OK",
    rotulo: "Conforme",
    corChipAtivo:
      "border-emerald-500 bg-emerald-500/20 text-emerald-700 dark:text-emerald-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
  {
    codigo: "REDUTOR_ESQUECIDO",
    rotulo: "Redutor Gov. Esquecido",
    corChipAtivo:
      "border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
  {
    codigo: "SIMPLES_REDUTOR_INDEVIDO",
    rotulo: "Simples / Redutor Indevido",
    corChipAtivo:
      "border-red-500 bg-red-500/20 text-red-700 dark:text-red-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-red-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
  {
    codigo: "REVISAO_MANUAL_NCM",
    rotulo: "Revisão NCM/NBS",
    corChipAtivo:
      "border-amber-500 bg-amber-500/20 text-amber-700 dark:text-amber-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-amber-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
  {
    codigo: "DIVERGENCIA_BASE",
    rotulo: "Divergência de Base",
    corChipAtivo:
      "border-red-500 bg-red-500/20 text-red-700 dark:text-red-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-red-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
  {
    codigo: "DIVERGENCIA_VALOR",
    rotulo: "Divergência de Valor",
    corChipAtivo:
      "border-red-500 bg-red-500/20 text-red-700 dark:text-red-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-red-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
  {
    codigo: "INCONSISTENCIA_ENTRADA",
    rotulo: "Inconsistência Entrada",
    corChipAtivo:
      "border-rose-500 bg-rose-500/20 text-rose-700 dark:text-rose-300",
    corChipInativo:
      "border-slate-200 bg-white text-slate-700 hover:border-rose-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300",
  },
];

export function KpiCards({
  filtroAlerta,
  onFiltroAlertaChange,
}: KpiCardsProps) {
  const { resumoKpis, configSessao } = useAuditor();

  if (!resumoKpis) return null;

  const economiaPositiva = (() => {
    try {
      return new Decimal(resumoKpis.economiaPotencialReais || "0").gt(0);
    } catch {
      return false;
    }
  })();

  return (
    <section className="space-y-3">
      {/* Cards principais */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Proposto (Lote)
          </p>
          <p className="mt-1.5 text-xl font-bold text-slate-900 dark:text-slate-100 tabular-nums">
            {formatarMoedaBRL(resumoKpis.totalProposto)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {resumoKpis.totalItens}{" "}
            {resumoKpis.totalItens === 1 ? "item auditado" : "itens auditados"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Total Auditado ({configSessao.anoFiscal} · {configSessao.uf})
          </p>
          <p className="mt-1.5 text-xl font-bold text-sky-600 dark:text-sky-400 tabular-nums">
            {formatarMoedaBRL(resumoKpis.totalAuditado)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Cenário:{" "}
            {configSessao.ivaNaBaseIcmsIss
              ? "IVA na Base ICMS/ISS"
              : "Conservador"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 sm:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Economia Pública Potencial
              </p>
              <p
                className={`mt-1.5 text-xl font-bold tabular-nums ${
                  economiaPositiva
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-slate-900 dark:text-slate-100"
                }`}
              >
                {formatarMoedaBRL(resumoKpis.economiaPotencialReais)}
              </p>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-sm font-bold tabular-nums ${
                economiaPositiva
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                  : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
              }`}
            >
              {formatarPct(resumoKpis.economiaPotencialPct)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Diferença consolidada entre valores propostos e teto auditado pela
            EC 132/2023 e LC 214/2025.
          </p>
        </div>
      </div>

      {/* Chips de filtro por Código de Alerta */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onFiltroAlertaChange("TODOS")}
          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
            filtroAlerta === "TODOS"
              ? "border-blue-500 bg-blue-600 text-white"
              : "border-slate-200 bg-white text-slate-700 hover:border-blue-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          }`}
        >
          <span>Todos</span>
          <span className="rounded-full bg-black/15 px-1.5 py-0.5 text-[11px] tabular-nums dark:bg-white/10">
            {resumoKpis.totalItens}
          </span>
        </button>

        {METADADOS_ALERTA.map((alerta) => {
          const qtd = resumoKpis.contagemPorAlerta?.[alerta.codigo] ?? 0;
          const ativo = filtroAlerta === alerta.codigo;
          return (
            <button
              key={alerta.codigo}
              type="button"
              onClick={() =>
                onFiltroAlertaChange(ativo ? "TODOS" : alerta.codigo)
              }
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                ativo ? alerta.corChipAtivo : alerta.corChipInativo
              }`}
            >
              <span>{alerta.rotulo}</span>
              <span className="rounded-full bg-black/10 px-1.5 py-0.5 text-[11px] tabular-nums dark:bg-white/10">
                {qtd}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
