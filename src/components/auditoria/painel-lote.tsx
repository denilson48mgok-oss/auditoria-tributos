"use client";

import React, { useMemo, useState } from "react";
import { useAuditor } from "@/components/providers/auditor-context";
import { UploadMapper } from "@/components/auditoria/upload-mapper";
import { KpiCards, type FiltroAlerta } from "@/components/auditoria/kpi-cards";
import { TabelaAuditoria } from "@/components/auditoria/tabela-auditoria";
import { DrawerDetalhe } from "@/components/auditoria/drawer-detalhe";

export function PainelLote() {
  const {
    itensAuditados,
    configSessao,
    processandoLote,
    erroLote,
    recalcularLote,
    limparLote,
  } = useAuditor();

  const [filtroAlerta, setFiltroAlerta] = useState<FiltroAlerta>("TODOS");
  const [itemSelecionadoId, setItemSelecionadoId] = useState<string | null>(
    null
  );
  const [exportando, setExportando] = useState(false);
  const [erroExportacao, setErroExportacao] = useState<string | null>(null);

  const itemSelecionado = useMemo(() => {
    if (!itemSelecionadoId) return null;
    return (
      itensAuditados.find((it) => it.input.id === itemSelecionadoId) ?? null
    );
  }, [itemSelecionadoId, itensAuditados]);

  const handleExportarXlsx = async () => {
    if (itensAuditados.length === 0) return;
    setErroExportacao(null);
    setExportando(true);
    try {
      const res = await fetch("/api/auditoria/exportar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: itensAuditados,
          configSessao,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Falha ao exportar relatório (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `auditoria-reforma-${configSessao.anoFiscal}-${configSessao.uf}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErroExportacao(
        err instanceof Error ? err.message : "Erro ao exportar arquivo .xlsx."
      );
    } finally {
      setExportando(false);
    }
  };

  return (
    <div className="space-y-5">
      <UploadMapper />

      {erroLote && (
        <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
          {erroLote}
        </div>
      )}

      {itensAuditados.length > 0 ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
              Resultados da Auditoria em Lote
            </h2>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void recalcularLote()}
                disabled={processandoLote}
                className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {processandoLote ? "Recalculando..." : "Recalcular Lote"}
              </button>

              <button
                type="button"
                onClick={handleExportarXlsx}
                disabled={exportando || processandoLote}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-500 disabled:opacity-50"
              >
                <svg
                  className="h-4 w-4"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                  />
                </svg>
                <span>
                  {exportando
                    ? "Gerando Excel..."
                    : "Exportar Relatório (.xlsx)"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setItemSelecionadoId(null);
                  setFiltroAlerta("TODOS");
                  limparLote();
                }}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                Limpar
              </button>
            </div>
          </div>

          {erroExportacao && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
              {erroExportacao}
            </div>
          )}

          <KpiCards
            filtroAlerta={filtroAlerta}
            onFiltroAlertaChange={setFiltroAlerta}
          />

          <TabelaAuditoria
            filtroAlerta={filtroAlerta}
            itemSelecionadoId={itemSelecionadoId}
            onSelecionarItem={(item) => setItemSelecionadoId(item.input.id)}
          />

          <DrawerDetalhe
            item={itemSelecionado}
            onClose={() => setItemSelecionadoId(null)}
          />
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center dark:border-slate-800 dark:bg-slate-900/40">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            Nenhum lote carregado nesta sessão.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Envie uma planilha `.xlsx`/`.csv` ou clique em &ldquo;Carregar Lote
            Exemplo&rdquo; acima para iniciar a auditoria tributária.
          </p>
        </div>
      )}
    </div>
  );
}
