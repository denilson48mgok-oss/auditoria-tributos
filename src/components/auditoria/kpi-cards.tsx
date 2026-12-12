"use client";

import React from "react";
import Decimal from "decimal.js";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import { BADGES_FISCAIS } from "@/components/ui/fiscal-badge";
import type { CodigoAlerta } from "@/types/auditoria";

export type FiltroAlerta = CodigoAlerta | "TODOS";

interface KpiCardsProps {
  filtroAlerta: FiltroAlerta;
  onFiltroAlertaChange: (alerta: FiltroAlerta) => void;
}

const FILTROS_BADGE: Array<{
  codigo: CodigoAlerta;
  rotulo: string;
}> = [
  { codigo: "OK", rotulo: "OK" },
  { codigo: "REDUTOR_ESQUECIDO", rotulo: "Redutor Esquecido" },
  { codigo: "DIVERGENCIA_BASE", rotulo: "Divergência Base" },
  { codigo: "REVISAO_MANUAL_NCM", rotulo: "Revisão NCM" },
  { codigo: "SIMPLES_REDUTOR_INDEVIDO", rotulo: "Simples Indevido" },
  { codigo: "DIVERGENCIA_VALOR", rotulo: "Divergência Valor" },
];

export function KpiCards({
  filtroAlerta,
  onFiltroAlertaChange,
}: KpiCardsProps) {
  const { resumoKpis, configSessao, processandoLote } = useAuditor();

  if (processandoLote && !resumoKpis) {
    return (
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((idx) => (
          <div
            key={idx}
            className="h-24 animate-pulse rounded-xl border border-zinc-900/[0.08] bg-white p-4 dark:border-white/[0.08] dark:bg-[#111113]"
          />
        ))}
      </section>
    );
  }

  if (!resumoKpis) return null;

  const economiaDec = (() => {
    try {
      return new Decimal(resumoKpis.economiaPotencialReais || "0");
    } catch {
      return new Decimal(0);
    }
  })();

  const alertasCriticos =
    (resumoKpis.contagemPorAlerta?.REDUTOR_ESQUECIDO ?? 0) +
    (resumoKpis.contagemPorAlerta?.SIMPLES_REDUTOR_INDEVIDO ?? 0) +
    (resumoKpis.contagemPorAlerta?.DIVERGENCIA_VALOR ?? 0) +
    (resumoKpis.contagemPorAlerta?.DIVERGENCIA_BASE ?? 0) +
    (resumoKpis.contagemPorAlerta?.REVISAO_MANUAL_NCM ?? 0) +
    (resumoKpis.contagemPorAlerta?.INCONSISTENCIA_ENTRADA ?? 0);

  return (
    <section className="space-y-3">
      {/* 4 KPI Cards Enxutos */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline transition-colors duration-150 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:hover:border-white/[0.16]">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Total Proposto
          </p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {formatarMoedaBRL(resumoKpis.totalProposto)}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
            {resumoKpis.totalItens}{" "}
            {resumoKpis.totalItens === 1 ? "item no lote" : "itens no lote"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline transition-colors duration-150 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:hover:border-white/[0.16]">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Total Auditado
          </p>
          <p className="mt-1.5 font-mono text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
            {formatarMoedaBRL(resumoKpis.totalAuditado)}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
            {configSessao.anoFiscal} · {configSessao.uf} ·{" "}
            {configSessao.ivaNaBaseIcmsIss ? "Cenário B" : "Cenário A"}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline transition-colors duration-150 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:hover:border-white/[0.16]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              Economia / Divergência
            </p>
            <span
              className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums ${
                economiaDec.gt(0)
                  ? BADGES_FISCAIS.OK.classe
                  : economiaDec.lt(0)
                    ? BADGES_FISCAIS.DIVERGENCIA_VALOR.classe
                    : "border-zinc-500/20 bg-zinc-500/10 text-zinc-500"
              }`}
            >
              {formatarPct(resumoKpis.economiaPotencialPct)}
            </span>
          </div>
          <p
            className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
              economiaDec.gt(0)
                ? "text-emerald-600 dark:text-emerald-400"
                : economiaDec.lt(0)
                  ? "text-rose-600 dark:text-rose-400"
                  : "text-zinc-950 dark:text-zinc-50"
            }`}
          >
            {formatarMoedaBRL(resumoKpis.economiaPotencialReais)}
          </p>
          <p className="mt-1 text-[11px] text-zinc-500">
            Diferença frente ao teto LC 214/2025
          </p>
        </div>

        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline transition-colors duration-150 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:hover:border-white/[0.16]">
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Alertas Críticos
          </p>
          <p
            className={`mt-1.5 font-mono text-xl font-semibold tabular-nums ${
              alertasCriticos > 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-emerald-600 dark:text-emerald-400"
            }`}
          >
            {alertasCriticos}
          </p>
          <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
            {resumoKpis.contagemPorAlerta?.OK ?? 0} em conformidade
          </p>
        </div>
      </div>

      {/* Pills clicáveis por badge */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => onFiltroAlertaChange("TODOS")}
          className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 ${
            filtroAlerta === "TODOS"
              ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
              : "border-zinc-900/[0.08] bg-white text-zinc-600 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-400 dark:hover:border-white/[0.16]"
          }`}
        >
          <span>Todos</span>
          <span className="font-mono text-[11px] tabular-nums opacity-80">
            {resumoKpis.totalItens}
          </span>
        </button>

        {FILTROS_BADGE.map((alerta) => {
          const qtd = resumoKpis.contagemPorAlerta?.[alerta.codigo] ?? 0;
          const ativo = filtroAlerta === alerta.codigo;
          const badgeStyle = BADGES_FISCAIS[alerta.codigo];
          return (
            <button
              key={alerta.codigo}
              type="button"
              onClick={() =>
                onFiltroAlertaChange(ativo ? "TODOS" : alerta.codigo)
              }
              className={`inline-flex h-7 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 ${
                ativo
                  ? badgeStyle.classe
                  : "border-zinc-900/[0.08] bg-white text-zinc-600 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-400 dark:hover:border-white/[0.16]"
              }`}
            >
              <span>{alerta.rotulo}</span>
              <span className="font-mono text-[11px] tabular-nums opacity-80">
                {qtd}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
