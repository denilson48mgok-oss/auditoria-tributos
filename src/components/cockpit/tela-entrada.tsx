"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Pencil, Power } from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";

export function TelaEntrada() {
  const {
    iniciarOperacao,
    nomeOperador,
    setNomeOperador,
    configSessao,
    metadata,
    statusCarregando,
    erroStatus,
  } = useAuditor();

  const [saindo, setSaindo] = useState(false);
  const [editandoOperador, setEditandoOperador] = useState(false);
  const [rascunhoOperador, setRascunhoOperador] = useState(nomeOperador);
  const inputOperadorRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setRascunhoOperador(nomeOperador);
  }, [nomeOperador]);

  useEffect(() => {
    if (editandoOperador) {
      inputOperadorRef.current?.focus();
      inputOperadorRef.current?.select();
    }
  }, [editandoOperador]);

  const dispararEntrada = useCallback(() => {
    if (saindo) return;
    setSaindo(true);
    setTimeout(() => {
      iniciarOperacao();
    }, 280);
  }, [iniciarOperacao, saindo]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (editandoOperador) return;
      const target = e.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        dispararEntrada();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [dispararEntrada, editandoOperador]);

  const salvarOperador = () => {
    setNomeOperador(rascunhoOperador);
    setEditandoOperador(false);
  };

  const totalRegras = metadata
    ? (metadata.totalNcm + metadata.totalNbs).toLocaleString("pt-BR")
    : "16.399";

  return (
    <div
      className={`relative flex h-screen w-full flex-col items-center justify-between overflow-hidden bg-[#09090B] px-6 py-9 text-zinc-100 transition-all duration-300 ease-out sm:py-11 ${
        saindo
          ? "pointer-events-none scale-[1.04] opacity-0"
          : "scale-100 opacity-100"
      }`}
    >
      {/* Atmosfera Obsidian + Dot-Grid + Glow Radial Cobalto Centrado */}
      <div
        aria-hidden="true"
        className="obs-portal-dot-grid pointer-events-none absolute inset-0"
      />
      <div
        aria-hidden="true"
        className="obs-portal-glow pointer-events-none absolute inset-0"
      />

      {/* Moldura Técnica Discreta com Corner Ticks */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-4 rounded-3xl border border-white/[0.06] sm:inset-6"
      >
        <span className="absolute left-4 top-4 h-2.5 w-2.5 border-l border-t border-white/15" />
        <span className="absolute right-4 top-4 h-2.5 w-2.5 border-r border-t border-white/15" />
        <span className="absolute bottom-4 left-4 h-2.5 w-2.5 border-b border-l border-white/15" />
        <span className="absolute bottom-4 right-4 h-2.5 w-2.5 border-b border-r border-white/15" />
      </div>

      {/* Topo Central — Identificação do Sistema / Operador */}
      <header className="relative z-10 flex flex-col items-center text-center">
        <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500">
          REFORMA TRIBUTÁRIA · LC 214/2025 · EXERCÍCIO{" "}
          <span className="tabular-nums">{configSessao.anoFiscal}</span>
        </p>

        <h1 className="mt-2.5 text-2xl font-semibold tracking-[-0.02em] text-zinc-100 sm:text-3xl">
          AUDITOR 2027
        </h1>

        <div className="mt-1.5 flex h-7 items-center justify-center">
          {editandoOperador ? (
            <input
              ref={inputOperadorRef}
              type="text"
              value={rascunhoOperador}
              onChange={(e) => setRascunhoOperador(e.target.value)}
              onBlur={salvarOperador}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  e.stopPropagation();
                  salvarOperador();
                } else if (e.key === "Escape") {
                  e.preventDefault();
                  setRascunhoOperador(nomeOperador);
                  setEditandoOperador(false);
                }
              }}
              maxLength={64}
              aria-label="Nome do operador ou unidade"
              className="w-72 rounded-md border border-blue-500/40 bg-[#111113] px-2.5 py-0.5 text-center text-sm text-zinc-100 focus:outline-none focus:ring-1 focus:ring-blue-500/60"
            />
          ) : (
            <button
              type="button"
              onClick={() => setEditandoOperador(true)}
              title="Clique para editar unidade ou operador"
              className="group inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-sm text-zinc-400 transition-colors duration-150 hover:text-zinc-200 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
            >
              <span>{nomeOperador}</span>
              <Pencil className="h-3 w-3 text-zinc-600 opacity-0 transition-opacity duration-150 group-hover:opacity-100" />
            </button>
          )}
        </div>
      </header>

      {/* Centro Absoluto — Botão Circular Futurista "INICIAR OPERAÇÃO" */}
      <div className="group relative z-10 flex items-center justify-center">
        {/* Camada externa (Aura Cobalto) */}
        <div
          aria-hidden="true"
          className="animate-aura-pulse pointer-events-none absolute -inset-10 rounded-full bg-blue-600/25 blur-3xl transition-colors duration-300 group-hover:bg-blue-500/35"
        />

        {/* Anel orbital externo girando lentamente */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-4 animate-[spin_28s_linear_infinite] rounded-full border border-dashed border-blue-500/25 transition-colors duration-300 group-hover:border-blue-400/60"
        />

        {/* Arco técnico orbital secundário */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-full border border-white/[0.04] transition-colors duration-300 group-hover:border-blue-400/20"
        />

        {/* Anel de precisão interno (Botão Principal) */}
        <button
          type="button"
          onClick={dispararEntrada}
          aria-label="Iniciar Operação do Auditor 2027"
          style={{
            background:
              "radial-gradient(circle at 50% 35%, #172554 0%, #0B1120 55%, #09090B 100%)",
          }}
          className="relative flex h-56 w-56 cursor-pointer flex-col items-center justify-center rounded-full border border-blue-400/35 shadow-[inset_0_1px_1px_rgba(147,197,253,0.25),0_0_40px_-10px_rgba(37,99,235,0.45)] transition-all duration-200 ease-out hover:scale-[1.03] hover:border-blue-400/60 hover:shadow-[inset_0_1px_1px_rgba(191,219,254,0.35),0_0_54px_-8px_rgba(37,99,235,0.65)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 active:scale-[0.98] sm:h-64 sm:w-64"
        >
          <Power
            strokeWidth={1.75}
            className="mb-3 h-6 w-6 text-blue-400 transition-colors duration-200 group-hover:text-blue-300"
          />
          <span className="font-mono text-xs font-semibold uppercase tracking-[0.2em] text-zinc-50 transition-all duration-200 group-hover:text-blue-100 group-hover:drop-shadow-[0_0_10px_rgba(96,165,250,0.4)] sm:text-sm">
            INICIAR OPERAÇÃO
          </span>
          <span className="mt-1.5 font-mono text-[10px] tracking-wider text-blue-300/70 transition-colors duration-200 group-hover:text-blue-200">
            ENTER ↵
          </span>
        </button>
      </div>

      {/* Rodapé Discreto — Status Real da Base RFB */}
      <footer className="relative z-10 flex items-center gap-2 font-mono text-[11px] tabular-nums text-zinc-500">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            erroStatus
              ? "bg-rose-500"
              : "animate-pulse bg-emerald-400"
          }`}
        />
        {erroStatus ? (
          <span className="text-rose-400">Erro ao verificar base RFB local</span>
        ) : statusCarregando && !metadata ? (
          <span>Verificando base RFB offline...</span>
        ) : (
          <span>
            Base RFB Offline pronta · {totalRegras} regras carregadas
          </span>
        )}
      </footer>
    </div>
  );
}
