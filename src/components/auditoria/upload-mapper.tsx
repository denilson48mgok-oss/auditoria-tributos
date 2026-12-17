"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Decimal from "decimal.js";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileSpreadsheet,
  SlidersHorizontal,
  Upload,
  Zap,
} from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import { FIELD_META } from "@/lib/fiscal/campos-fiscais-meta";
import { DicaCampo } from "@/components/ui/guia-tela";
import type {
  MapeamentoColunasExcel,
  ResultadoAuditoriaItem,
  ResumoKpisAuditoria,
} from "@/types/auditoria";

export interface ParseResponse {
  colunas: string[];
  preview: Record<string, string>[];
  linhas?: Record<string, string>[];
  mapeamentoSugerido: MapeamentoColunasExcel;
  totalLinhas: number;
  percentuaisNormalizados?: boolean;
}

interface LoteResponse {
  itens: ResultadoAuditoriaItem[];
  resumoKpis: ResumoKpisAuditoria;
}

type CampoMapeamentoKey = keyof MapeamentoColunasExcel;

interface CampoConfig {
  chave: CampoMapeamentoKey;
  rotulo: string;
  pilula: string;
  obrigatorio?: boolean;
  mostrarDica?: boolean;
}

const CAMPOS_PRINCIPAIS: CampoConfig[] = [
  { chave: "descricao", rotulo: "Descrição do item", pilula: "Descrição", obrigatorio: true },
  { chave: "precoFinalProposto", rotulo: "Preço cobrado pelo fornecedor (R$)", pilula: "Preço Proposto", mostrarDica: true },
  { chave: "valorLiquidoBase", rotulo: "Preço base sem impostos (R$)", pilula: "Valor Líquido", mostrarDica: true },
  { chave: "codigoNcmNbs", rotulo: "Código NCM / NBS", pilula: "NCM/NBS", mostrarDica: true },
  { chave: "quantidade", rotulo: "Quantidade", pilula: "Qtd" },
  { chave: "aliquotaIcmsIssPct", rotulo: "Alíquota ICMS / ISS (%)", pilula: "ICMS/ISS", mostrarDica: true },
];

const CAMPOS_AVANCADOS: CampoConfig[] = [
  { chave: "tipoOperacao", rotulo: "Tipo (Produto ou Serviço)", pilula: "Tipo" },
  { chave: "regimeTributario", rotulo: "Regime da empresa", pilula: "Regime", mostrarDica: true },
  { chave: "numeroItem", rotulo: "Nº do Item", pilula: "Item" },
  { chave: "recolheCbsIbsPorFora", rotulo: "Regime Regular / Híbrido (opcional)", pilula: "Híbrido", mostrarDica: true },
  { chave: "dispensaPresencial", rotulo: "Dispensa Presencial", pilula: "Dispensa", mostrarDica: true },
  { chave: "monofasico", rotulo: "Monofásico / Combustível", pilula: "Monofásico", mostrarDica: true },
  { chave: "reducaoSetorialPct", rotulo: "Redução Setorial (%)", pilula: "Redução", mostrarDica: true },
  { chave: "aliquotaDeclaradaCbsIbsPct", rotulo: "Alíquota CBS/IBS Declarada (%)", pilula: "CBS/IBS Decl.", mostrarDica: true },
  { chave: "precoReferencia2026", rotulo: "Preço Referência 2026 (R$)", pilula: "Ref. 2026", mostrarDica: true },
];

const CAMPOS_MAPEAMENTO: CampoConfig[] = [
  ...CAMPOS_PRINCIPAIS,
  ...CAMPOS_AVANCADOS,
];

const SCROLLBAR_DARK =
  "[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar]:h-2 [&::-webkit-scrollbar-track]:bg-[#09090B] [&::-webkit-scrollbar-thumb]:bg-zinc-800 [&::-webkit-scrollbar-thumb]:rounded-full";

const CAMPOS_BOOLEANOS = new Set<CampoMapeamentoKey>([
  "recolheCbsIbsPorFora",
  "dispensaPresencial",
  "monofasico",
]);

const CAMPOS_PERCENTUAIS = new Set<CampoMapeamentoKey>([
  "aliquotaIcmsIssPct",
  "reducaoSetorialPct",
  "aliquotaDeclaradaCbsIbsPct",
]);

const CAMPOS_MONETARIOS = new Set<CampoMapeamentoKey>([
  "precoFinalProposto",
  "valorLiquidoBase",
  "precoReferencia2026",
]);

function parseDecimalClient(raw: string): Decimal | null {
  const limpo = raw
    .trim()
    .replace(/\u00A0/g, " ")
    .replace(/R\$/gi, "")
    .replace(/BRL/gi, "")
    .replace(/[$%]/g, "")
    .replace(/\s+/g, "");
  if (!limpo || !/^[+-]?[0-9.,]+$/.test(limpo)) return null;
  let norm = limpo;
  if (norm.includes(",") && norm.includes(".")) {
    norm =
      norm.lastIndexOf(",") > norm.lastIndexOf(".")
        ? norm.replace(/\./g, "").replace(",", ".")
        : norm.replace(/,/g, "");
  } else if (norm.includes(",")) {
    norm = norm.replace(",", ".");
  }
  try {
    const dec = new Decimal(norm);
    return dec.isFinite() ? dec : null;
  } catch {
    return null;
  }
}

function normalizarTextoSimNao(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function validarCelulaDePara(
  valor: string,
  campo: CampoMapeamentoKey | undefined,
  linha: Record<string, string>,
  mapeamento: MapeamentoColunasExcel
): string | null {
  if (!campo) return null;
  const trimmed = valor.trim();

  if (campo === "descricao") {
    return trimmed ? null : "Descrição obrigatória";
  }

  if (campo === "quantidade") {
    const dec = parseDecimalClient(trimmed);
    return dec && dec.gt(0) ? null : "Quantidade deve ser > 0";
  }

  if (CAMPOS_BOOLEANOS.has(campo)) {
    if (!trimmed) return null;
    const norm = normalizarTextoSimNao(trimmed);
    return ["sim", "s", "nao", "n", "true", "false", "1", "0"].includes(norm)
      ? null
      : "Use SIM ou NAO";
  }

  if (CAMPOS_PERCENTUAIS.has(campo)) {
    if (!trimmed) return null;
    const dec = parseDecimalClient(trimmed);
    return dec && dec.gte(0) && dec.lte(100) ? null : "Percentual inválido (0 a 100)";
  }

  if (CAMPOS_MONETARIOS.has(campo)) {
    if (trimmed) {
      const dec = parseDecimalClient(trimmed);
      if (!dec) return "Valor numérico inválido";
      if (campo === "valorLiquidoBase" ? dec.lt(0) : dec.lte(0)) {
        return "Valor deve ser positivo";
      }
      return null;
    }
    const algumPrecoPreenchido = (
      ["valorLiquidoBase", "precoFinalProposto", "precoReferencia2026"] as const
    ).some((k) => {
      const col = mapeamento[k];
      return Boolean(col && (linha[col] ?? "").trim());
    });
    return algumPrecoPreenchido
      ? null
      : "Informe ao menos um valor (Líquido, Proposto ou Ref. 2026)";
  }

  return null;
}

interface DeParaModalProps {
  arquivo: File;
  dadosParse: ParseResponse;
  linhasEditaveis: Record<string, string>[];
  onEditarCelula: (rowIndex: number, coluna: string, valor: string) => void;
  mapeamento: MapeamentoColunasExcel;
  onMapeamentoChange: React.Dispatch<React.SetStateAction<MapeamentoColunasExcel>>;
  enviando: boolean;
  erro: string | null;
  onConfirmar: () => void;
  onFechar: () => void;
}

export function DeParaModal({
  arquivo,
  dadosParse,
  linhasEditaveis,
  onEditarCelula,
  mapeamento,
  onMapeamentoChange,
  enviando,
  erro,
  onConfirmar,
  onFechar,
}: DeParaModalProps) {
  const prontoParaAuditar = Boolean(
    mapeamento.descricao &&
      (mapeamento.precoFinalProposto ||
        mapeamento.valorLiquidoBase ||
        mapeamento.precoReferencia2026)
  );

  const [mostrarTodas, setMostrarTodas] = useState(false);
  const [ajustarColunasAberto, setAjustarColunasAberto] = useState(
    () => !prontoParaAuditar
  );
  const [avancadasAberto, setAvancadasAberto] = useState(false);

  const painelColunasVisivel = ajustarColunasAberto || !prontoParaAuditar;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onFechar();
        return;
      }
      if (e.key === "Enter" && prontoParaAuditar && !enviando) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (
          tag !== "INPUT" &&
          tag !== "SELECT" &&
          tag !== "TEXTAREA" &&
          tag !== "BUTTON"
        ) {
          e.preventDefault();
          onConfirmar();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enviando, onConfirmar, onFechar, prontoParaAuditar]);

  const camposMapeados = useMemo(
    () => CAMPOS_MAPEAMENTO.filter((c) => Boolean(mapeamento[c.chave])),
    [mapeamento]
  );

  const avancadasMapeadas = useMemo(
    () => CAMPOS_AVANCADOS.filter((c) => Boolean(mapeamento[c.chave])).length,
    [mapeamento]
  );

  const colunaParaCampo = useMemo(() => {
    const map = new Map<string, CampoMapeamentoKey>();
    for (const { chave } of CAMPOS_MAPEAMENTO) {
      const col = mapeamento[chave];
      if (col) map.set(col, chave);
    }
    return map;
  }, [mapeamento]);

  const colunasOrdenadas = useMemo(() => {
    const mapeadas: string[] = [];
    const naoMapeadas: string[] = [];
    const vistas = new Set<string>();
    for (const { chave } of CAMPOS_MAPEAMENTO) {
      const col = mapeamento[chave];
      if (col && dadosParse.colunas.includes(col) && !vistas.has(col)) {
        mapeadas.push(col);
        vistas.add(col);
      }
    }
    for (const col of dadosParse.colunas) {
      if (!vistas.has(col)) naoMapeadas.push(col);
    }
    return [...mapeadas, ...naoMapeadas];
  }, [dadosParse.colunas, mapeamento]);

  const { linhasOrdenadas, totalCelulasComErro, houveNormalizacaoPct } = useMemo(() => {
    const comErro: Array<{
      row: Record<string, string>;
      idx: number;
      errosPorColuna: Record<string, string>;
    }> = [];
    const semErro: Array<{
      row: Record<string, string>;
      idx: number;
      errosPorColuna: Record<string, string>;
    }> = [];
    let celulasErro = 0;
    let temFracaoPct = false;

    linhasEditaveis.forEach((row, idx) => {
      const errosPorColuna: Record<string, string> = {};
      for (const col of dadosParse.colunas) {
        const campo = colunaParaCampo.get(col);
        const val = row[col] ?? "";
        const err = validarCelulaDePara(val, campo, row, mapeamento);
        if (err) {
          errosPorColuna[col] = err;
          celulasErro += 1;
        }
        if (campo && CAMPOS_PERCENTUAIS.has(campo) && val && !val.includes("%")) {
          const dec = parseDecimalClient(val);
          if (dec && dec.gt(0) && dec.lt(1)) temFracaoPct = true;
        }
      }
      if (Object.keys(errosPorColuna).length > 0) {
        comErro.push({ row, idx, errosPorColuna });
      } else {
        semErro.push({ row, idx, errosPorColuna });
      }
    });

    const visiveis = mostrarTodas
      ? [...comErro, ...semErro]
      : [...comErro, ...semErro.slice(0, 6)];

    return {
      linhasOrdenadas: visiveis,
      totalCelulasComErro: celulasErro,
      houveNormalizacaoPct: Boolean(dadosParse.percentuaisNormalizados) || temFracaoPct,
    };
  }, [
    colunaParaCampo,
    dadosParse.colunas,
    dadosParse.percentuaisNormalizados,
    linhasEditaveis,
    mapeamento,
    mostrarTodas,
  ]);

  const renderSelectCampo = (campo: CampoConfig) => {
    const meta = FIELD_META[campo.chave];
    const faltandoObrigatorio = campo.obrigatorio && !mapeamento[campo.chave];
    const selectId = `map-col-${campo.chave}`;
    return (
      <div key={campo.chave} className="flex flex-col gap-1.5 text-xs">
        <div className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
          <label htmlFor={selectId} className="inline-flex items-center gap-1">
            <span>{campo.rotulo}</span>
            {campo.obrigatorio && <span className="text-rose-500">*</span>}
          </label>
          {campo.mostrarDica && <DicaCampo texto={meta.hint} />}
        </div>
        <select
          id={selectId}
          value={mapeamento[campo.chave] ?? ""}
          onChange={(e) =>
            onMapeamentoChange((prev) => ({
              ...prev,
              [campo.chave]: e.target.value || undefined,
            }))
          }
          className={`h-9 rounded-lg border px-2.5 text-xs transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-100 ${
            faltandoObrigatorio
              ? "border-amber-500/50 bg-amber-500/5 text-zinc-900 dark:border-amber-500/40"
              : "border-zinc-900/[0.10] bg-zinc-50 text-zinc-900 dark:border-white/[0.08]"
          }`}
        >
          <option value="">— Não usar —</option>
          {dadosParse.colunas.map((col) => (
            <option key={col} value={col}>
              {col}
            </option>
          ))}
        </select>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Conferir planilha antes de auditar"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
    >
      <div
        className="fixed inset-0"
        onClick={onFechar}
        aria-hidden="true"
      />
      <div className="animate-dialog-in relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-900/[0.10] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
        {/* Cabeçalho limpo */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-900/[0.08] px-5 py-3.5 dark:border-white/[0.08]">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-base">
              Conferir planilha antes de auditar
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              <span className="truncate font-mono text-zinc-700 dark:text-zinc-300">
                {arquivo.name}
              </span>
              <span className="inline-flex items-center rounded-full border border-blue-500/25 bg-blue-500/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-blue-700 dark:text-blue-300">
                {dadosParse.totalLinhas}{" "}
                {dadosParse.totalLinhas === 1 ? "item encontrado" : "itens encontrados"}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar conferência da planilha"
            className="shrink-0 rounded-lg border border-zinc-900/[0.08] px-2.5 py-1 font-mono text-xs text-zinc-500 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
          >
            Esc
          </button>
        </div>

        {/* Corpo rolável com scrollbar escura */}
        <div className={`flex-1 space-y-4 overflow-y-auto p-5 ${SCROLLBAR_DARK}`}>
          {erro && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
              {erro}
            </div>
          )}

          {/* Banner de confiança Smart Auto-Map */}
          {prontoParaAuditar ? (
            <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-500 dark:text-emerald-400" />
                  <div>
                    <p className="text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                      Planilha reconhecida automaticamente
                    </p>
                    <p className="mt-0.5 text-xs text-emerald-700/90 dark:text-emerald-200/80">
                      Identificamos{" "}
                      <span className="font-mono font-semibold tabular-nums">
                        {camposMapeados.length}
                      </span>{" "}
                      colunas prontas para auditoria. Confira rapidamente os itens
                      abaixo e clique em Auditar.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setAjustarColunasAberto((v) => !v)}
                  className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-white/80 px-3 text-xs font-medium text-zinc-700 transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-zinc-800"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>
                    {ajustarColunasAberto
                      ? "Ocultar ajuste"
                      : `Ajustar colunas (${camposMapeados.length} mapeadas)`}
                  </span>
                </button>
              </div>

              {/* Linha compacta de pílulas das colunas reconhecidas */}
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {camposMapeados.map((c) => (
                  <span
                    key={c.chave}
                    title={`Coluna "${mapeamento[c.chave]}"`}
                    className="inline-flex items-center rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-800 dark:text-emerald-300"
                  >
                    {c.pilula}
                  </span>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/[0.08] px-4 py-3">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-500 dark:text-amber-400" />
              <div>
                <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                  Falta indicar quais colunas têm a Descrição e o Preço
                </p>
                <p className="mt-0.5 text-xs text-amber-700/90 dark:text-amber-200/80">
                  Selecione abaixo a coluna com o nome do item e pelo menos uma
                  coluna de preço para liberar a auditoria.
                </p>
              </div>
            </div>
          )}

          {/* Prévia Editável no Palco Principal (visível de cara, sem rolar) */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Prévia dos dados{" "}
                  <span className="font-normal text-zinc-500 dark:text-zinc-400">
                    (clique em qualquer célula se quiser corrigir)
                  </span>
                </h3>
                {houveNormalizacaoPct && (
                  <span className="inline-flex items-center rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-blue-700 dark:text-blue-300">
                    Percentuais ajustados (ex: 0,18 → 18%)
                  </span>
                )}
                {totalCelulasComErro > 0 && (
                  <span className="inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium tabular-nums text-rose-700 dark:text-rose-400">
                    {totalCelulasComErro}{" "}
                    {totalCelulasComErro === 1
                      ? "célula precisa de ajuste"
                      : "células precisam de ajuste"}
                  </span>
                )}
              </div>
              {(mostrarTodas || linhasOrdenadas.length < linhasEditaveis.length) && (
                <button
                  type="button"
                  onClick={() => setMostrarTodas((v) => !v)}
                  className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {mostrarTodas
                    ? "Mostrar primeiras linhas"
                    : `Ver todas (${linhasEditaveis.length} itens)`}
                </button>
              )}
            </div>

            <div
              className={`max-h-64 overflow-auto rounded-xl border border-zinc-900/[0.08] dark:border-white/[0.08] ${SCROLLBAR_DARK}`}
            >
              <table className="min-w-full divide-y divide-zinc-900/[0.08] text-xs dark:divide-white/[0.08]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-[#09090B]">
                  <tr>
                    <th className="px-2.5 py-2 text-left font-mono text-[10px] font-medium text-zinc-400">
                      #
                    </th>
                    {colunasOrdenadas.map((col) => {
                      const mapeada = colunaParaCampo.has(col);
                      return (
                        <th
                          key={col}
                          className={`whitespace-nowrap px-2.5 py-2 text-left font-mono text-[11px] font-medium ${
                            mapeada
                              ? "text-zinc-700 dark:text-zinc-200"
                              : "text-zinc-400 dark:text-zinc-500"
                          }`}
                        >
                          {col}
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/[0.06] bg-white dark:divide-white/[0.06] dark:bg-[#111113]">
                  {linhasOrdenadas.map(({ row, idx, errosPorColuna }) => (
                    <tr
                      key={idx}
                      className={
                        Object.keys(errosPorColuna).length > 0
                          ? "bg-rose-500/[0.04]"
                          : ""
                      }
                    >
                      <td className="px-2.5 py-1 font-mono text-[10px] tabular-nums text-zinc-400">
                        {idx + 1}
                      </td>
                      {colunasOrdenadas.map((col) => {
                        const erroCelula = errosPorColuna[col];
                        const campo = colunaParaCampo.get(col);
                        const isDescricao = campo === "descricao";
                        return (
                          <td
                            key={col}
                            className={`px-1.5 py-1 ${
                              isDescricao ? "min-w-[200px]" : "min-w-[110px]"
                            }`}
                          >
                            <input
                              type="text"
                              value={row[col] ?? ""}
                              title={erroCelula}
                              onChange={(e) =>
                                onEditarCelula(idx, col, e.target.value)
                              }
                              className={`h-7 w-full rounded border px-2 font-mono text-[11px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                                erroCelula
                                  ? "border-rose-500/70 bg-rose-500/10 text-rose-800 dark:text-rose-300"
                                  : "border-transparent bg-transparent text-zinc-700 hover:border-zinc-900/[0.12] focus:border-blue-500/50 focus:bg-zinc-50 dark:text-zinc-300 dark:hover:border-white/[0.12] dark:focus:bg-[#18181B]"
                              }`}
                            />
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Gaveta Ajustar colunas (Divulgação progressiva) */}
          {painelColunasVisivel && (
            <div className="space-y-4 rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 p-4 dark:border-white/[0.08] dark:bg-[#09090B]/70">
              <div>
                <h3 className="text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  Colunas principais
                </h3>
                <div className="mt-2.5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {CAMPOS_PRINCIPAIS.map(renderSelectCampo)}
                </div>
              </div>

              <div className="border-t border-zinc-900/[0.08] pt-3 dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setAvancadasAberto((v) => !v)}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                >
                  {avancadasAberto ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                  <span>
                    Colunas avançadas / opcionais ({avancadasMapeadas} mapeadas)
                  </span>
                </button>

                {avancadasAberto && (
                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {CAMPOS_AVANCADOS.map(renderSelectCampo)}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Rodapé fixo limpo */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-900/[0.08] px-5 py-3.5 dark:border-white/[0.08]">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {prontoParaAuditar ? (
              <>
                Pronto para conferir{" "}
                <span className="font-mono font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                  {dadosParse.totalLinhas}
                </span>{" "}
                {dadosParse.totalLinhas === 1 ? "item" : "itens"}
              </>
            ) : (
              "Indique a coluna de Descrição e ao menos uma coluna de Preço"
            )}
          </p>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onFechar}
              className="h-9 rounded-lg border border-zinc-900/[0.10] px-4 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:text-zinc-300 dark:hover:bg-[#18181B]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={onConfirmar}
              disabled={enviando || !prontoParaAuditar}
              title={
                !prontoParaAuditar
                  ? "Selecione a coluna de Descrição e ao menos uma coluna de Preço"
                  : "Atalho: Enter"
              }
              className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
            >
              {enviando
                ? "Auditando planilha..."
                : `Auditar ${dadosParse.totalLinhas} ${dadosParse.totalLinhas === 1 ? "item" : "itens"} agora`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function usePlanilhaUpload() {
  const { configSessao, definirResultadoLote, setAbaAtiva } = useAuditor();
  const [carregandoParse, setCarregandoParse] = useState(false);
  const [enviandoAuditoria, setEnviandoAuditoria] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(
    null
  );
  const [dadosParse, setDadosParse] = useState<ParseResponse | null>(null);
  const [linhasEditaveis, setLinhasEditaveis] = useState<Record<string, string>[]>([]);
  const [mapeamento, setMapeamento] = useState<MapeamentoColunasExcel>({});

  const processarArquivo = async (file: File) => {
    setErro(null);
    setCarregandoParse(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/auditoria/parse", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Falha ao ler planilha (${res.status})`);
      }

      const data = (await res.json()) as ParseResponse;
      setArquivoSelecionado(file);
      setDadosParse(data);
      setLinhasEditaveis(data.linhas ?? data.preview ?? []);
      setMapeamento(data.mapeamentoSugerido ?? {});
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Não foi possível interpretar o arquivo enviado."
      );
    } finally {
      setCarregandoParse(false);
    }
  };

  const editarCelulaPreview = (rowIndex: number, coluna: string, valor: string) => {
    setLinhasEditaveis((prev) =>
      prev.map((row, idx) => (idx === rowIndex ? { ...row, [coluna]: valor } : row))
    );
  };

  const confirmarMapeamento = async () => {
    if (!arquivoSelecionado) return;
    setErro(null);
    setEnviandoAuditoria(true);
    try {
      const formData = new FormData();
      formData.append("file", arquivoSelecionado);
      formData.append("mapeamento", JSON.stringify(mapeamento));
      formData.append("configSessao", JSON.stringify(configSessao));
      if (linhasEditaveis.length > 0) {
        formData.append("linhasOverride", JSON.stringify(linhasEditaveis));
      }

      const res = await fetch("/api/auditoria/lote", {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Erro ao auditar planilha (${res.status})`);
      }

      const data = (await res.json()) as LoteResponse;
      definirResultadoLote(data.itens, data.resumoKpis);
      setDadosParse(null);
      setLinhasEditaveis([]);
      setArquivoSelecionado(null);
      setAbaAtiva("auditoria");
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Erro ao processar auditoria da planilha."
      );
    } finally {
      setEnviandoAuditoria(false);
    }
  };

  const fecharMapper = () => {
    setDadosParse(null);
    setLinhasEditaveis([]);
    setArquivoSelecionado(null);
    setErro(null);
  };

  return {
    carregandoParse,
    enviandoAuditoria,
    erro,
    arquivoSelecionado,
    dadosParse,
    linhasEditaveis,
    editarCelulaPreview,
    mapeamento,
    setMapeamento,
    processarArquivo,
    confirmarMapeamento,
    fecharMapper,
  };
}

export function UploadMapper({
  modo = "compacto",
}: {
  modo?: "vazio" | "compacto";
} = {}) {
  const {
    carregarLoteTeste12,
    processandoLote,
    baixarPlanilhaModelo,
    baixandoTemplate,
  } = useAuditor();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [arrastando, setArrastando] = useState(false);

  const {
    carregandoParse,
    enviandoAuditoria,
    erro,
    arquivoSelecionado,
    dadosParse,
    linhasEditaveis,
    editarCelulaPreview,
    mapeamento,
    setMapeamento,
    processarArquivo,
    confirmarMapeamento,
    fecharMapper,
  } = usePlanilhaUpload();

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setArrastando(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void processarArquivo(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void processarArquivo(file);
    e.target.value = "";
  };

  const modal =
    dadosParse && arquivoSelecionado ? (
      <DeParaModal
        arquivo={arquivoSelecionado}
        dadosParse={dadosParse}
        linhasEditaveis={linhasEditaveis}
        onEditarCelula={editarCelulaPreview}
        mapeamento={mapeamento}
        onMapeamentoChange={setMapeamento}
        enviando={enviandoAuditoria}
        erro={erro}
        onConfirmar={() => void confirmarMapeamento()}
        onFechar={fecharMapper}
      />
    ) : null;

  if (modo === "vazio") {
    return (
      <section className="mx-auto max-w-3xl">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border border-dashed p-8 text-center transition-all duration-150 obs-hairline sm:p-10 ${
            arrastando
              ? "border-solid border-blue-400 bg-blue-500/[0.06]"
              : "border-zinc-900/[0.14] bg-white dark:border-white/[0.12] dark:bg-[#111113]"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
            {arrastando ? (
              <Upload className="h-5 w-5" />
            ) : (
              <FileSpreadsheet className="h-5 w-5" />
            )}
          </div>

          <h3 className="mt-4 text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-lg">
            {carregandoParse
              ? "Lendo planilha..."
              : arrastando
                ? "Solte a planilha aqui para conferir"
                : "Envie a planilha de proposta para auditar todos os itens"}
          </h3>

          <p className="mx-auto mt-2 max-w-xl text-xs leading-relaxed text-zinc-500 dark:text-zinc-400 sm:text-sm">
            Aceita Excel (<span className="font-mono">.xlsx</span>) ou CSV. O
            sistema identifica as colunas automaticamente e confere o desconto
            público de{" "}
            <span className="font-mono font-medium tabular-nums text-zinc-700 dark:text-zinc-300">
              39,7%
            </span>{" "}
            item por item no seu computador.
          </p>

          <div className="mt-6 flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={carregandoParse}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-blue-600 px-5 text-xs font-medium text-white shadow-[0_0_24px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 sm:text-sm"
            >
              <Upload className="h-4 w-4" />
              <span>
                {carregandoParse
                  ? "Abrindo planilha..."
                  : "Selecionar planilha (.xlsx / .csv)"}
              </span>
            </button>

            <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => void baixarPlanilhaModelo()}
                disabled={baixandoTemplate}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-xs font-medium text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:bg-white/[0.07]"
              >
                <Download className="h-3.5 w-3.5" />
                <span>
                  {baixandoTemplate ? "Baixando..." : "Baixar planilha modelo"}
                </span>
              </button>

              <span className="text-zinc-300 dark:text-zinc-700" aria-hidden="true">
                ·
              </span>

              <button
                type="button"
                onClick={() => void carregarLoteTeste12()}
                disabled={processandoLote}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-xs font-medium text-zinc-600 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:bg-white/[0.07]"
              >
                <Zap className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
                <span>
                  {processandoLote
                    ? "Auditando exemplo..."
                    : "Testar com exemplo (12 itens)"}
                </span>
              </button>
            </div>
          </div>

          {erro && !dadosParse && (
            <div className="mx-auto mt-4 max-w-md rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
              {erro}
            </div>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-center gap-2 border-t border-zinc-900/[0.06] pt-5 text-[11px] text-zinc-500 dark:border-white/[0.06] dark:text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                1.
              </span>
              Envie o Excel
            </span>
            <ArrowRight className="h-3 w-3 text-zinc-400 dark:text-zinc-600" />
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                2.
              </span>
              Confira a prévia
            </span>
            <ArrowRight className="h-3 w-3 text-zinc-400 dark:text-zinc-600" />
            <span className="inline-flex items-center gap-1.5">
              <span className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                3.
              </span>
              Baixe o relatório auditado
            </span>
          </div>
        </div>

        {modal}
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113] sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setArrastando(true);
          }}
          onDragLeave={() => setArrastando(false)}
          onDrop={handleDrop}
          onClick={() => inputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              inputRef.current?.click();
            }
          }}
          className={`flex flex-1 cursor-pointer items-center gap-3.5 rounded-xl border border-dashed px-4 py-3 transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
            arrastando
              ? "border-solid border-blue-400 bg-blue-500/[0.06]"
              : "border-zinc-900/[0.15] bg-zinc-50 hover:border-blue-500/40 dark:border-white/[0.12] dark:bg-[#18181B]/60 dark:hover:border-blue-500/40"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
            {arrastando ? (
              <Upload className="h-4 w-4" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {carregandoParse
                ? "Lendo planilha..."
                : arrastando
                  ? "Solte o arquivo para conferir"
                  : "Trocar planilha (.xlsx / .csv)"}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Arraste o arquivo ou clique aqui — as colunas são reconhecidas
              automaticamente
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void baixarPlanilhaModelo()}
            disabled={baixandoTemplate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.08]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{baixandoTemplate ? "Baixando..." : "Planilha modelo"}</span>
          </button>

          <button
            type="button"
            onClick={() => void carregarLoteTeste12()}
            disabled={processandoLote}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.08]"
          >
            <Zap className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
            <span>
              {processandoLote ? "Auditando..." : "Carregar exemplo (12)"}
            </span>
          </button>
        </div>
      </div>

      {erro && !dadosParse && (
        <div className="mt-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {erro}
        </div>
      )}

      {modal}
    </section>
  );
}
