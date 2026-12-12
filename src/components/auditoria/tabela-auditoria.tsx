"use client";

import React, { useMemo, useState } from "react";
import Decimal from "decimal.js";
import {
  flexRender,
  type SortingState,
} from "@tanstack/react-table";
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import type { FiltroAlerta } from "@/components/auditoria/kpi-cards";
import type { CodigoAlerta, ResultadoAuditoriaItem } from "@/types/auditoria";

interface TabelaAuditoriaProps {
  filtroAlerta: FiltroAlerta;
  itemSelecionadoId: string | null;
  onSelecionarItem: (item: ResultadoAuditoriaItem) => void;
}

export function obterBadgeAlerta(alerta: CodigoAlerta): {
  rotulo: string;
  classe: string;
} {
  switch (alerta) {
    case "OK":
      return {
        rotulo: "OK",
        classe:
          "border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-700/70 dark:bg-emerald-950/60 dark:text-emerald-300",
      };
    case "REDUTOR_ESQUECIDO":
      return {
        rotulo: "Redutor Esquecido",
        classe:
          "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-300",
      };
    case "REVISAO_MANUAL_NCM":
      return {
        rotulo: "Revisão NCM/NBS",
        classe:
          "border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700/70 dark:bg-amber-950/60 dark:text-amber-300",
      };
    case "SIMPLES_REDUTOR_INDEVIDO":
      return {
        rotulo: "Simples Indevido",
        classe:
          "border-red-300 bg-red-50 text-red-700 dark:border-red-700/70 dark:bg-red-950/60 dark:text-red-300",
      };
    case "DIVERGENCIA_BASE":
      return {
        rotulo: "Divergência Base",
        classe:
          "border-red-300 bg-red-50 text-red-700 dark:border-red-700/70 dark:bg-red-950/60 dark:text-red-300",
      };
    case "DIVERGENCIA_VALOR":
      return {
        rotulo: "Divergência Valor",
        classe:
          "border-red-300 bg-red-50 text-red-700 dark:border-red-700/70 dark:bg-red-950/60 dark:text-red-300",
      };
    case "INCONSISTENCIA_ENTRADA":
    default:
      return {
        rotulo: "Inconsistência",
        classe:
          "border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-700/70 dark:bg-rose-950/60 dark:text-rose-300",
      };
  }
}

function compararDecimalStrings(a: string, b: string): number {
  try {
    return new Decimal(a || "0").comparedTo(new Decimal(b || "0"));
  } catch {
    return 0;
  }
}

export function TabelaAuditoria({
  filtroAlerta,
  itemSelecionadoId,
  onSelecionarItem,
}: TabelaAuditoriaProps) {
  const { itensAuditados, compararLadoALado } = useAuditor();
  const [buscaTexto, setBuscaTexto] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);

  const dadosFiltradosPorAlerta = useMemo(() => {
    if (filtroAlerta === "TODOS") return itensAuditados;
    return itensAuditados.filter((item) => item.alerta === filtroAlerta);
  }, [filtroAlerta, itensAuditados]);

  const columns = useMemo<LegacyColumnDef<ResultadoAuditoriaItem>[]>(() => {
    const baseCols: LegacyColumnDef<ResultadoAuditoriaItem>[] = [
      {
        id: "numeroItem",
        accessorFn: (row) => row.input.numeroItem,
        header: "Item",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-semibold text-slate-800 dark:text-slate-200 tabular-nums">
            {row.original.input.numeroItem || "—"}
          </span>
        ),
      },
      {
        id: "descricao",
        accessorFn: (row) => row.input.descricao,
        header: "Descrição",
        cell: ({ row }) => (
          <div className="max-w-[260px]">
            <p className="truncate font-medium text-slate-900 dark:text-slate-100">
              {row.original.input.descricao}
            </p>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Qtd: {row.original.input.quantidade} · {row.original.input.tipoOperacao}
            </p>
          </div>
        ),
      },
      {
        id: "ncmNbs",
        accessorFn: (row) => row.input.codigoNcmNbs ?? "",
        header: "NCM/NBS",
        cell: ({ row }) => (
          <div className="font-mono text-xs text-slate-700 dark:text-slate-300 tabular-nums">
            {row.original.input.codigoNcmNbs || "Ausente"}
            {row.original.input.opcaoClassificacao && (
              <div className="text-[10px] text-sky-600 dark:text-sky-400">
                cClass: {row.original.input.opcaoClassificacao.cClassTrib}
              </div>
            )}
          </div>
        ),
      },
      {
        id: "regime",
        accessorFn: (row) =>
          row.input.recolheCbsIbsPorFora ? "Regular/Híbrido" : "Simples/MEI",
        header: "Regime",
        cell: ({ row }) => (
          <span
            className={`inline-flex rounded px-2 py-0.5 text-[11px] font-medium ${
              row.original.input.recolheCbsIbsPorFora
                ? "bg-blue-500/10 text-blue-700 dark:text-sky-300"
                : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            }`}
          >
            {row.original.input.recolheCbsIbsPorFora
              ? "Regular/Híbrido"
              : "Simples/MEI"}
          </span>
        ),
      },
      {
        id: "precoProposto",
        accessorFn: (row) => row.cenarioAtivo.precoTotalProposto,
        sortFn: (rowA, rowB) =>
          compararDecimalStrings(
            rowA.original.cenarioAtivo.precoTotalProposto,
            rowB.original.cenarioAtivo.precoTotalProposto
          ),
        header: "Preço Proposto",
        cell: ({ row }) => (
          <div className="text-right tabular-nums">
            <div className="font-medium text-slate-900 dark:text-slate-100">
              {formatarMoedaBRL(row.original.cenarioAtivo.precoTotalProposto)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              un: {formatarMoedaBRL(row.original.cenarioAtivo.precoUnitarioProposto)}
            </div>
          </div>
        ),
      },
      {
        id: "precoAuditado",
        accessorFn: (row) => row.cenarioAtivo.precoTotalAuditado,
        sortFn: (rowA, rowB) =>
          compararDecimalStrings(
            rowA.original.cenarioAtivo.precoTotalAuditado,
            rowB.original.cenarioAtivo.precoTotalAuditado
          ),
        header: "Preço Auditado",
        cell: ({ row }) => (
          <div className="text-right tabular-nums">
            <div className="font-semibold text-sky-600 dark:text-sky-400">
              {formatarMoedaBRL(row.original.cenarioAtivo.precoTotalAuditado)}
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              un: {formatarMoedaBRL(row.original.cenarioAtivo.precoUnitarioAuditado)}
            </div>
          </div>
        ),
      },
    ];

    if (compararLadoALado) {
      baseCols.push({
        id: "cenarioAlternativo",
        accessorFn: (row) => row.cenarioAlternativo.precoTotalAuditado,
        sortFn: (rowA, rowB) =>
          compararDecimalStrings(
            rowA.original.cenarioAlternativo.precoTotalAuditado,
            rowB.original.cenarioAlternativo.precoTotalAuditado
          ),
        header: "Cenário Alt.",
        cell: ({ row }) => (
          <div className="text-right tabular-nums">
            <div className="font-medium text-indigo-600 dark:text-indigo-300">
              {formatarMoedaBRL(
                row.original.cenarioAlternativo.precoTotalAuditado
              )}
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {row.original.cenarioAlternativo.ivaNaBaseIcmsIss
                ? "IVA na Base"
                : "Conservador"}
            </div>
          </div>
        ),
      });
    }

    baseCols.push(
      {
        id: "variacao",
        accessorFn: (row) => row.cenarioAtivo.diferencaTotalReais,
        sortFn: (rowA, rowB) =>
          compararDecimalStrings(
            rowA.original.cenarioAtivo.diferencaTotalReais,
            rowB.original.cenarioAtivo.diferencaTotalReais
          ),
        header: "Variação (R$ / %)",
        cell: ({ row }) => {
          const diffStr = row.original.cenarioAtivo.diferencaTotalReais;
          const pctStr = row.original.cenarioAtivo.diferencaPercentual;
          const sinal = (() => {
            try {
              const d = new Decimal(diffStr || "0");
              if (d.gt(0)) return "pos";
              if (d.lt(0)) return "neg";
              return "zero";
            } catch {
              return "zero";
            }
          })();

          const cor =
            sinal === "pos"
              ? "text-red-600 dark:text-red-400"
              : sinal === "neg"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-slate-600 dark:text-slate-400";

          return (
            <div className={`text-right font-semibold tabular-nums ${cor}`}>
              <div>{formatarMoedaBRL(diffStr)}</div>
              <div className="text-[11px] font-medium">
                {formatarPct(pctStr)}
              </div>
            </div>
          );
        },
      },
      {
        id: "diagnostico",
        accessorFn: (row) => row.alerta,
        header: "Diagnóstico",
        cell: ({ row }) => {
          const badge = obterBadgeAlerta(row.original.alerta);
          return (
            <span
              className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classe}`}
            >
              {badge.rotulo}
            </span>
          );
        },
      }
    );

    return baseCols;
  }, [compararLadoALado]);

  const table = useLegacyTable({
    data: dadosFiltradosPorAlerta,
    columns,
    state: {
      globalFilter: buscaTexto,
      sorting,
    },
    onGlobalFilterChange: setBuscaTexto,
    onSortingChange: setSorting,
    globalFilterFn: (row, _columnId, filterValue) => {
      const q = String(filterValue ?? "")
        .trim()
        .toLowerCase();
      if (!q) return true;
      const inp = row.original.input;
      return (
        inp.numeroItem.toLowerCase().includes(q) ||
        inp.descricao.toLowerCase().includes(q) ||
        (inp.codigoNcmNbs ?? "").toLowerCase().includes(q) ||
        row.original.mensagemDiagnostico.toLowerCase().includes(q) ||
        row.original.alerta.toLowerCase().includes(q)
      );
    },
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageIndex: 0,
        pageSize: 10,
      },
    },
  });

  if (itensAuditados.length === 0) {
    return null;
  }

  const ordenarPorDivergencia = () => {
    const atual = sorting.find((s) => s.id === "variacao");
    if (!atual) {
      setSorting([{ id: "variacao", desc: true }]);
    } else if (atual.desc) {
      setSorting([{ id: "variacao", desc: false }]);
    } else {
      setSorting([]);
    }
  };

  const totalFiltrados = table.getFilteredRowModel().rows.length;

  return (
    <section className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      {/* Barra de Busca e Ordenação */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-4 dark:border-slate-800">
        <div className="relative min-w-[240px] flex-1 max-w-md">
          <input
            type="search"
            value={buscaTexto}
            onChange={(e) => setBuscaTexto(e.target.value)}
            placeholder="Buscar por item, descrição, NCM/NBS ou diagnóstico..."
            className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={ordenarPorDivergencia}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            <span>Ordenar por Divergência</span>
            <span className="text-[11px] opacity-75">
              {sorting.find((s) => s.id === "variacao")
                ? sorting.find((s) => s.id === "variacao")?.desc
                  ? "↓"
                  : "↑"
                : "↕"}
            </span>
          </button>

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {totalFiltrados} {totalFiltrados === 1 ? "registro" : "registros"}
          </span>
        </div>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-950/70">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id}>
                {hg.headers.map((header) => {
                  const canSort = header.column.getCanSort();
                  const sorted = header.column.getIsSorted();
                  const alinhamentoDireita = [
                    "precoProposto",
                    "precoAuditado",
                    "cenarioAlternativo",
                    "variacao",
                  ].includes(header.id);

                  return (
                    <th
                      key={header.id}
                      onClick={
                        canSort
                          ? header.column.getToggleSortingHandler()
                          : undefined
                      }
                      className={`whitespace-nowrap px-4 py-3 font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 ${
                        alinhamentoDireita ? "text-right" : "text-left"
                      } ${
                        canSort
                          ? "cursor-pointer select-none hover:text-slate-900 dark:hover:text-slate-200"
                          : ""
                      }`}
                    >
                      <span className="inline-flex items-center gap-1">
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext()
                        )}
                        {sorted === "asc" && "↑"}
                        {sorted === "desc" && "↓"}
                      </span>
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {table.getRowModel().rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-8 text-center text-xs text-slate-500 dark:text-slate-400"
                >
                  Nenhum item corresponde aos filtros aplicados.
                </td>
              </tr>
            ) : (
              table.getRowModel().rows.map((row) => {
                const selecionado = row.original.input.id === itemSelecionadoId;
                return (
                  <tr
                    key={row.id}
                    onClick={() => onSelecionarItem(row.original)}
                    className={`cursor-pointer transition-colors ${
                      selecionado
                        ? "bg-blue-500/15 dark:bg-blue-500/20"
                        : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="px-4 py-3 align-middle text-slate-700 dark:text-slate-200"
                      >
                        {flexRender(
                          cell.column.columnDef.cell,
                          cell.getContext()
                        )}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Paginação Local */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs dark:border-slate-800">
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-400">
          <span>Linhas por página:</span>
          <select
            value={table.getState().pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
            className="rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 tabular-nums"
          >
            {[10, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-slate-600 dark:text-slate-400 tabular-nums">
            Página {table.getState().pagination.pageIndex + 1} de{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="rounded border border-slate-300 px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Próxima
          </button>
        </div>
      </div>
    </section>
  );
}
