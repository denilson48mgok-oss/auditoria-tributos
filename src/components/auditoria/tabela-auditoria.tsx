"use client";

import React, { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { flexRender, type SortingState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import { ArrowUpDown, Pencil, Search } from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import type { FiltroAlerta } from "@/components/auditoria/kpi-cards";
import {
  formatarCodigoCatalogo,
  obterBadgeAlerta,
} from "@/components/ui/fiscal-badge";
import type { ResultadoAuditoriaItem } from "@/types/auditoria";

interface TabelaAuditoriaProps {
  filtroAlerta: FiltroAlerta;
  itemSelecionadoId: string | null;
  onSelecionarItem: (item: ResultadoAuditoriaItem) => void;
  onEditarItem: (item: ResultadoAuditoriaItem) => void;
  onFecharDrawer: () => void;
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
  onEditarItem,
  onFecharDrawer,
}: TabelaAuditoriaProps) {
  const {
    itensAuditados,
    compararLadoALado,
    configSessao,
    processandoLote,
    itemFoiEditado,
  } = useAuditor();
  const [buscaTexto, setBuscaTexto] = useState("");
  const [sorting, setSorting] = useState<SortingState>([]);
  const [cursorId, setCursorId] = useState<string | null>(null);

  const dadosFiltradosPorAlerta = useMemo(() => {
    if (filtroAlerta === "TODOS") return itensAuditados;
    return itensAuditados.filter((item) => item.alerta === filtroAlerta);
  }, [filtroAlerta, itensAuditados]);

  const tolerancia = useMemo(() => {
    try {
      return new Decimal(configSessao.toleranciaReais || "0.01");
    } catch {
      return new Decimal("0.01");
    }
  }, [configSessao.toleranciaReais]);

  const columns = useMemo<LegacyColumnDef<ResultadoAuditoriaItem>[]>(() => {
    const baseCols: LegacyColumnDef<ResultadoAuditoriaItem>[] = [
      {
        id: "numeroItem",
        accessorFn: (row) => row.input.numeroItem,
        header: "Item",
        cell: ({ row }) => (
          <span className="font-mono text-xs font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
            {row.original.input.numeroItem || "—"}
          </span>
        ),
      },
      {
        id: "descricao",
        accessorFn: (row) => row.input.descricao,
        header: "Descrição",
        cell: ({ row }) => (
          <div className="max-w-[270px]">
            <div className="flex items-center gap-1.5">
              <p className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100">
                {row.original.input.descricao}
              </p>
              {itemFoiEditado(row.original.input.id) && (
                <span className="shrink-0 rounded-full border border-blue-500/30 bg-blue-500/10 px-1.5 py-0.5 font-mono text-[9px] font-medium text-blue-700 dark:text-blue-300">
                  Editado
                </span>
              )}
            </div>
            <p className="truncate font-mono text-[11px] tabular-nums text-zinc-500">
              Qtd {row.original.input.quantidade} ·{" "}
              {row.original.input.tipoOperacao === "BEM" ? "Mercadoria" : "Serviço"}
            </p>
          </div>
        ),
      },
      {
        id: "ncmNbs",
        accessorFn: (row) => row.input.codigoNcmNbs ?? "",
        header: "NCM / NBS",
        cell: ({ row }) => (
          <div className="font-mono text-xs tabular-nums text-zinc-700 dark:text-zinc-300">
            {row.original.input.codigoNcmNbs
              ? formatarCodigoCatalogo(
                  row.original.input.codigoNcmNbs,
                  row.original.input.tipoOperacao
                )
              : "Ausente"}
            {row.original.input.opcaoClassificacao && (
              <div className="text-[10px] text-zinc-500">
                cClass {row.original.input.opcaoClassificacao.cClassTrib}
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
            className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${
              row.original.input.recolheCbsIbsPorFora
                ? "border-zinc-900/[0.08] bg-zinc-100 text-zinc-700 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300"
                : "border-orange-500/25 bg-orange-500/10 text-orange-700 dark:text-orange-400"
            }`}
          >
            {row.original.input.recolheCbsIbsPorFora ? "Por fora" : "Simples"}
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
        header: "Proposto",
        cell: ({ row }) => (
          <div className="text-right font-mono tabular-nums">
            <div className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
              {formatarMoedaBRL(row.original.cenarioAtivo.precoTotalProposto)}
            </div>
            <div className="text-[11px] text-zinc-500">
              un{" "}
              {formatarMoedaBRL(row.original.cenarioAtivo.precoUnitarioProposto)}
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
        header: "Auditado",
        cell: ({ row }) => (
          <div className="text-right font-mono tabular-nums">
            <div className="text-xs font-semibold text-zinc-950 dark:text-zinc-50">
              {formatarMoedaBRL(row.original.cenarioAtivo.precoTotalAuditado)}
            </div>
            <div className="text-[11px] text-zinc-500">
              un{" "}
              {formatarMoedaBRL(row.original.cenarioAtivo.precoUnitarioAuditado)}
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
          <div className="text-right font-mono tabular-nums">
            <div className="text-xs font-medium text-amber-700 dark:text-amber-400">
              {formatarMoedaBRL(
                row.original.cenarioAlternativo.precoTotalAuditado
              )}
            </div>
            <div className="text-[10px] text-zinc-500">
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
        header: "Diferença",
        cell: ({ row }) => {
          const diffStr = row.original.cenarioAtivo.diferencaTotalReais;
          const diffUnitStr = row.original.cenarioAtivo.diferencaUnitariaReais;
          const pctStr = row.original.cenarioAtivo.diferencaPercentual;

          const estado = (() => {
            try {
              const dUnitAbs = new Decimal(diffUnitStr || "0").abs();
              if (dUnitAbs.lte(tolerancia)) return "dentro";
              const dTot = new Decimal(diffStr || "0");
              if (dTot.gt(0)) return "acima";
              if (dTot.lt(0)) return "abaixo";
              return "dentro";
            } catch {
              return "dentro";
            }
          })();

          const cor =
            estado === "acima"
              ? "text-rose-600 dark:text-rose-400"
              : estado === "abaixo"
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-zinc-500 dark:text-zinc-400";

          return (
            <div className={`text-right font-mono tabular-nums ${cor}`}>
              <div className="text-xs font-medium">
                {formatarMoedaBRL(diffStr)}
              </div>
              <div className="text-[11px] opacity-85">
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
              className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${badge.classe}`}
            >
              {badge.rotulo}
            </span>
          );
        },
      },
      {
        id: "acoes",
        header: "",
        enableSorting: false,
        cell: ({ row }) => (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onEditarItem(row.original);
            }}
            title="Editar item"
            aria-label={`Editar item ${row.original.input.numeroItem}`}
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-transparent text-zinc-400 transition-colors hover:border-zinc-900/[0.10] hover:bg-zinc-100 hover:text-zinc-800 dark:hover:border-white/[0.10] dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
        ),
      }
    );

    return baseCols;
  }, [compararLadoALado, itemFoiEditado, onEditarItem, tolerancia]);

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
        pageSize: 12,
      },
    },
  });

  const rowsVisiveis = table.getRowModel().rows;

  // Atalhos de teclado do pregoeiro na tabela (↑/↓ + Enter + Esc)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const active = document.activeElement;
      if (
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT")
      ) {
        return;
      }

      if (e.key === "Escape" && itemSelecionadoId) {
        e.preventDefault();
        onFecharDrawer();
        return;
      }

      if (itemSelecionadoId || rowsVisiveis.length === 0) return;

      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const atualIdx = rowsVisiveis.findIndex(
          (r) => r.original.input.id === cursorId
        );
        const nextIdx =
          e.key === "ArrowDown"
            ? atualIdx < 0
              ? 0
              : Math.min(rowsVisiveis.length - 1, atualIdx + 1)
            : atualIdx <= 0
              ? 0
              : atualIdx - 1;
        setCursorId(rowsVisiveis[nextIdx].original.input.id);
      } else if (e.key === "Enter" && cursorId) {
        const alvo = rowsVisiveis.find((r) => r.original.input.id === cursorId);
        if (alvo) {
          e.preventDefault();
          onSelecionarItem(alvo.original);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [cursorId, itemSelecionadoId, onFecharDrawer, onSelecionarItem, rowsVisiveis]);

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
    <section className="overflow-hidden rounded-xl border border-zinc-900/[0.08] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
      {/* Barra de Busca e Ordenação */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-900/[0.08] p-4 dark:border-white/[0.08]">
        <div className="relative min-w-[240px] max-w-md flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
          <input
            id="auditoria-table-search"
            type="search"
            value={buscaTexto}
            onChange={(e) => setBuscaTexto(e.target.value)}
            placeholder="Buscar por item, descrição, NCM/NBS ou alerta..."
            className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 pl-9 pr-3 text-xs text-zinc-950 placeholder:text-zinc-500 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={ordenarPorDivergencia}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-zinc-900/[0.16] hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-white/[0.16] dark:hover:text-zinc-100"
          >
            <ArrowUpDown className="h-3.5 w-3.5 text-zinc-400" />
            <span>Ordenar divergência</span>
            <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
              {sorting.find((s) => s.id === "variacao")
                ? sorting.find((s) => s.id === "variacao")?.desc
                  ? "↓"
                  : "↑"
                : ""}
            </span>
          </button>

          <span className="font-mono text-xs tabular-nums text-zinc-500">
            {totalFiltrados} {totalFiltrados === 1 ? "registro" : "registros"}
          </span>
        </div>
      </div>

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-zinc-900/[0.08] text-xs dark:divide-white/[0.08]">
          <thead className="bg-zinc-50/80 dark:bg-[#09090B]/70">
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
                      className={`whitespace-nowrap px-4 py-2.5 font-mono text-[11px] font-medium uppercase tracking-wider text-zinc-500 ${
                        alinhamentoDireita ? "text-right" : "text-left"
                      } ${
                        canSort
                          ? "cursor-pointer select-none transition-colors duration-150 hover:text-zinc-900 dark:hover:text-zinc-200"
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

          <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
            {processandoLote ? (
              Array.from({ length: 6 }).map((_, i) => (
                <tr key={`sk-${i}`}>
                  <td colSpan={columns.length} className="px-4 py-3">
                    <div className="h-5 animate-pulse rounded bg-zinc-100 dark:bg-[#18181B]" />
                  </td>
                </tr>
              ))
            ) : rowsVisiveis.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length}
                  className="px-4 py-10 text-center text-xs text-zinc-500"
                >
                  Nenhum item corresponde aos filtros aplicados.
                </td>
              </tr>
            ) : (
              rowsVisiveis.map((row) => {
                const selecionado = row.original.input.id === itemSelecionadoId;
                const focado = row.original.input.id === cursorId;
                return (
                  <tr
                    key={row.id}
                    onClick={() => {
                      setCursorId(row.original.input.id);
                      onSelecionarItem(row.original);
                    }}
                    className={`cursor-pointer transition-colors duration-150 ${
                      selecionado
                        ? "bg-blue-500/[0.09]"
                        : focado
                          ? "bg-zinc-900/[0.04] dark:bg-white/[0.04]"
                          : "hover:bg-zinc-900/[0.03] dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className="px-4 py-3 align-middle text-zinc-700 dark:text-zinc-200"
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
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-900/[0.08] px-4 py-3 text-xs dark:border-white/[0.08]">
        <div className="flex items-center gap-2 text-zinc-500">
          <span>Linhas</span>
          <select
            value={table.getState().pagination.pageSize}
            onChange={(e) => table.setPageSize(Number(e.target.value))}
            className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2 py-1 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
          >
            {[12, 25, 50, 100].map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
          <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
            · ↑↓ selecionar · Enter abrir
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="font-mono text-xs tabular-nums text-zinc-500">
            Página {table.getState().pagination.pageIndex + 1} de{" "}
            {Math.max(1, table.getPageCount())}
          </span>
          <button
            type="button"
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            className="h-7 rounded-lg border border-zinc-900/[0.08] px-2.5 font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 disabled:opacity-40 dark:border-white/[0.08] dark:text-zinc-300 dark:hover:bg-[#18181B]"
          >
            Anterior
          </button>
          <button
            type="button"
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            className="h-7 rounded-lg border border-zinc-900/[0.08] px-2.5 font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 disabled:opacity-40 dark:border-white/[0.08] dark:text-zinc-300 dark:hover:bg-[#18181B]"
          >
            Próxima
          </button>
        </div>
      </div>
    </section>
  );
}
