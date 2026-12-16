"use client";

import React, { useMemo, useState } from "react";
import { Columns2, Download, RefreshCw, Trash2, Upload } from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import { UploadMapper } from "@/components/auditoria/upload-mapper";
import { KpiCards, type FiltroAlerta } from "@/components/auditoria/kpi-cards";
import { TabelaAuditoria } from "@/components/auditoria/tabela-auditoria";
import { DrawerDetalhe } from "@/components/auditoria/drawer-detalhe";
import { BotaoComoUsar } from "@/components/ui/guia-tela";

export function PainelLote() {
  const {
    itensAuditados,
    configSessao,
    atualizarConfigSessao,
    compararLadoALado,
    toggleCompararLadoALado,
    processandoLote,
    exportandoExcel,
    erroLote,
    recalcularLote,
    exportarRelatorioXlsx,
    limparLote,
  } = useAuditor();

  const [filtroAlerta, setFiltroAlerta] = useState<FiltroAlerta>("TODOS");
  const [itemSelecionadoId, setItemSelecionadoId] = useState<string | null>(
    null
  );
  const [abrirDrawerEmEdicao, setAbrirDrawerEmEdicao] = useState(false);
  const [mostrarUpload, setMostrarUpload] = useState(false);

  const itemSelecionado = useMemo(() => {
    if (!itemSelecionadoId) return null;
    return (
      itensAuditados.find((it) => it.input.id === itemSelecionadoId) ?? null
    );
  }, [itemSelecionadoId, itensAuditados]);

  return (
    <div className="space-y-5">
      {/* Toolbar Superior da Guia Auditoria */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Auditoria em Lote
          </h2>
          <p className="font-mono text-xs tabular-nums text-zinc-500">
            {configSessao.anoFiscal} · {configSessao.uf} (ICMS{" "}
            {configSessao.icmsPct.replace(".", ",")}% · ISS{" "}
            {configSessao.issPct.replace(".", ",")}%) ·{" "}
            {configSessao.ivaNaBaseIcmsIss
              ? "Cenário B: IVA na base"
              : "Cenário A: Conservador"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <BotaoComoUsar tela="lote" />
          <button
            type="button"
            role="switch"
            aria-checked={configSessao.ivaNaBaseIcmsIss}
            onClick={() =>
              atualizarConfigSessao({
                ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss,
              })
            }
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-zinc-900/[0.08] bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-blue-500/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-300 dark:hover:border-blue-500/40"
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

          {itensAuditados.length > 0 && (
            <>
              <button
                type="button"
                onClick={toggleCompararLadoALado}
                aria-pressed={compararLadoALado}
                className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  compararLadoALado
                    ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                    : "border-zinc-900/[0.08] bg-white text-zinc-700 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-300 dark:hover:border-white/[0.16]"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>Comparar A/B</span>
              </button>

              <button
                type="button"
                onClick={() => setMostrarUpload((v) => !v)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-zinc-900/[0.16] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-300 dark:hover:border-white/[0.16]"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>{mostrarUpload ? "Ocultar upload" : "Nova planilha"}</span>
              </button>

              <button
                type="button"
                onClick={() => void recalcularLote()}
                disabled={processandoLote}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-zinc-900/[0.16] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-300 dark:hover:border-white/[0.16]"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${processandoLote ? "animate-spin" : ""}`}
                />
                <span>{processandoLote ? "Recalculando..." : "Recalcular"}</span>
              </button>

              <button
                type="button"
                onClick={() => void exportarRelatorioXlsx()}
                disabled={exportandoExcel || processandoLote}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {exportandoExcel
                    ? "Gerando Excel..."
                    : "Exportar Excel (.xlsx)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setItemSelecionadoId(null);
                  setFiltroAlerta("TODOS");
                  setMostrarUpload(false);
                  limparLote();
                }}
                aria-label="Limpar lote auditado"
                title="Limpar lote"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-900/[0.08] bg-white text-zinc-500 transition-colors duration-150 hover:border-rose-500/30 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-400 dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </>
          )}
        </div>
      </div>

      {(itensAuditados.length === 0 || mostrarUpload) && <UploadMapper />}

      {erroLote && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-700 dark:text-rose-400">
          {erroLote}
        </div>
      )}

      {itensAuditados.length > 0 ? (
        <>
          <KpiCards
            filtroAlerta={filtroAlerta}
            onFiltroAlertaChange={setFiltroAlerta}
          />

          <TabelaAuditoria
            filtroAlerta={filtroAlerta}
            itemSelecionadoId={itemSelecionadoId}
            onSelecionarItem={(item) => {
              setAbrirDrawerEmEdicao(false);
              setItemSelecionadoId(item.input.id);
            }}
            onEditarItem={(item) => {
              setAbrirDrawerEmEdicao(true);
              setItemSelecionadoId(item.input.id);
            }}
            onFecharDrawer={() => {
              setAbrirDrawerEmEdicao(false);
              setItemSelecionadoId(null);
            }}
          />

          <DrawerDetalhe
            item={itemSelecionado}
            iniciarEmEdicao={abrirDrawerEmEdicao}
            onClose={() => {
              setAbrirDrawerEmEdicao(false);
              setItemSelecionadoId(null);
            }}
          />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-zinc-900/[0.12] bg-white p-8 text-center obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
            Nenhum lote auditado nesta sessão.
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            Envie uma planilha <span className="font-mono">.xlsx</span> /{" "}
            <span className="font-mono">.csv</span> ou clique em{" "}
            <span className="font-medium text-zinc-700 dark:text-zinc-300">
              Carregar lote de teste (12)
            </span>{" "}
            acima.
          </p>
        </div>
      )}
    </div>
  );
}
