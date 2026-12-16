"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { BookOpen, CheckCircle2, HelpCircle, ListChecks, X } from "lucide-react";
import { GUIAS_AJUDA, type TelaAjudaId } from "@/lib/fiscal/guias-ajuda";

interface PosicaoPopover {
  top: number;
  left: number;
  acima: boolean;
}

export function DicaCampo({ texto }: { texto: string }) {
  const [aberto, setAberto] = useState(false);
  const [fixado, setFixado] = useState(false);
  const [posicao, setPosicao] = useState<PosicaoPopover | null>(null);
  const botaoRef = useRef<HTMLButtonElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const tooltipId = useId();

  const atualizarPosicao = useCallback(() => {
    const el = botaoRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const larguraMax = Math.min(256, window.innerWidth - 24);
    const centroBotao = rect.left + rect.width / 2;
    const left = Math.max(
      12,
      Math.min(centroBotao - larguraMax / 2, window.innerWidth - larguraMax - 12)
    );
    const espacoAbaixo = window.innerHeight - rect.bottom;
    const acima = espacoAbaixo < 130 && rect.top > espacoAbaixo;
    setPosicao({
      top: acima ? rect.top - 8 : rect.bottom + 8,
      left,
      acima,
    });
  }, []);

  useEffect(() => {
    if (!aberto) return;
    atualizarPosicao();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAberto(false);
        setFixado(false);
      }
    };
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        botaoRef.current?.contains(target) ||
        tooltipRef.current?.contains(target)
      ) {
        return;
      }
      setAberto(false);
      setFixado(false);
    };
    const onScrollOrResize = () => atualizarPosicao();

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("scroll", onScrollOrResize, true);
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("scroll", onScrollOrResize, true);
      window.removeEventListener("resize", onScrollOrResize);
    };
  }, [aberto, atualizarPosicao]);

  return (
    <>
      <button
        ref={botaoRef}
        type="button"
        aria-label="Ver explicação"
        aria-expanded={aberto}
        aria-describedby={aberto ? tooltipId : undefined}
        onClick={(e) => {
          e.stopPropagation();
          if (fixado) {
            setFixado(false);
            setAberto(false);
          } else {
            setFixado(true);
            setAberto(true);
          }
        }}
        onMouseEnter={() => {
          if (!fixado) setAberto(true);
        }}
        onMouseLeave={() => {
          if (!fixado) setAberto(false);
        }}
        onFocus={() => setAberto(true)}
        onBlur={() => {
          if (!fixado) setAberto(false);
        }}
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-zinc-900/[0.14] bg-zinc-100 font-mono text-[10px] font-semibold leading-none text-zinc-500 transition-colors hover:border-blue-500/50 hover:bg-blue-500/10 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500 dark:border-white/[0.14] dark:bg-white/[0.06] dark:text-zinc-400 dark:hover:text-blue-300"
      >
        ?
      </button>

      {aberto &&
        posicao &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={tooltipRef}
            id={tooltipId}
            role="tooltip"
            style={{
              top: posicao.top,
              left: posicao.left,
              transform: posicao.acima ? "translateY(-100%)" : undefined,
            }}
            className="fixed z-50 w-64 max-w-[calc(100vw-24px)] rounded-xl border border-zinc-900/[0.10] bg-white p-3 text-xs leading-relaxed text-zinc-700 shadow-xl dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-200"
          >
            {texto}
          </div>,
          document.body
        )}
    </>
  );
}

export function BotaoComoUsar({ tela }: { tela: TelaAjudaId }) {
  const [aberto, setAberto] = useState(false);
  const titleId = useId();
  const guia = GUIAS_AJUDA[tela];

  useEffect(() => {
    if (!aberto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAberto(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [aberto]);

  return (
    <>
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:border-blue-500/40 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-300 dark:hover:border-blue-500/40 dark:hover:text-zinc-50"
      >
        <HelpCircle className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
        <span>Como usar</span>
      </button>

      {aberto &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            role="presentation"
            onClick={() => setAberto(false)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={titleId}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-zinc-900/[0.08] bg-white p-5 shadow-2xl obs-hairline dark:border-white/[0.08] dark:bg-[#111113]"
            >
              <div className="flex items-start justify-between gap-3 border-b border-zinc-900/[0.06] pb-3.5 dark:border-white/[0.06]">
                <div>
                  <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-blue-600 dark:text-blue-400">
                    <BookOpen className="h-3 w-3" />
                    Guia rápido da tela
                  </span>
                  <h3
                    id={titleId}
                    className="mt-1 text-base font-semibold text-zinc-950 dark:text-zinc-50"
                  >
                    {guia.titulo}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAberto(false)}
                  aria-label="Fechar guia"
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-900/[0.08] text-zinc-500 transition-colors hover:text-zinc-950 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:text-zinc-50"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 space-y-4 text-xs">
                <section className="rounded-xl border border-blue-500/20 bg-blue-500/8 p-3.5">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-blue-700 dark:text-blue-300">
                    Para que serve esta tela
                  </p>
                  <p className="mt-1.5 leading-relaxed text-zinc-800 dark:text-zinc-200">
                    {guia.paraQueServe}
                  </p>
                </section>

                <section>
                  <p className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    <CheckCircle2 className="h-3.5 w-3.5 text-blue-500" />
                    O que ter em mãos antes de começar
                  </p>
                  <ul className="mt-2 space-y-1.5 text-zinc-700 dark:text-zinc-300">
                    {guia.oQueTerEmMaos.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>

                <section>
                  <p className="flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    <ListChecks className="h-3.5 w-3.5 text-blue-500" />
                    Passo a passo rápido
                  </p>
                  <ol className="mt-2 space-y-2">
                    {guia.passoAPasso.map((passo, idx) => (
                      <li
                        key={passo}
                        className="flex items-start gap-2.5 rounded-lg border border-zinc-900/[0.06] bg-zinc-50 px-3 py-2 text-zinc-800 dark:border-white/[0.06] dark:bg-[#09090B] dark:text-zinc-200"
                      >
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-600 font-mono text-[11px] font-semibold text-white">
                          {idx + 1}
                        </span>
                        <span className="pt-0.5 leading-relaxed">{passo}</span>
                      </li>
                    ))}
                  </ol>
                </section>

                <section>
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-zinc-500">
                    Dicionário sem juridiquês
                  </p>
                  <dl className="mt-2 divide-y divide-zinc-900/[0.06] rounded-xl border border-zinc-900/[0.06] bg-zinc-50 dark:divide-white/[0.06] dark:border-white/[0.06] dark:bg-[#09090B]">
                    {guia.dicionario.map((item) => (
                      <div key={item.termo} className="px-3 py-2">
                        <dt className="font-medium text-zinc-900 dark:text-zinc-100">
                          {item.termo}
                        </dt>
                        <dd className="mt-0.5 text-zinc-600 dark:text-zinc-400">
                          {item.traducao}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              </div>

              <div className="mt-5 flex justify-end border-t border-zinc-900/[0.06] pt-3.5 dark:border-white/[0.06]">
                <button
                  type="button"
                  onClick={() => setAberto(false)}
                  className="inline-flex h-9 items-center justify-center rounded-lg bg-blue-600 px-4 text-xs font-medium text-white transition-colors hover:bg-blue-500"
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
