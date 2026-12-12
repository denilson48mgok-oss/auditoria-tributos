"use client";

import React, { useMemo, useRef, useState } from "react";
import Decimal from "decimal.js";
import { Download, FileSpreadsheet, HelpCircle, Upload, Zap } from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import { FIELD_META } from "@/lib/fiscal/campos-fiscais-meta";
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

const CAMPOS_MAPEAMENTO: Array<{
  chave: CampoMapeamentoKey;
  obrigatorio?: boolean;
}> = [
  { chave: "numeroItem" },
  { chave: "descricao", obrigatorio: true },
  { chave: "codigoNcmNbs" },
  { chave: "tipoOperacao" },
  { chave: "regimeTributario" },
  { chave: "recolheCbsIbsPorFora" },
  { chave: "dispensaPresencial" },
  { chave: "monofasico" },
  { chave: "quantidade" },
  { chave: "precoFinalProposto" },
  { chave: "valorLiquidoBase" },
  { chave: "aliquotaIcmsIssPct" },
  { chave: "reducaoSetorialPct" },
  { chave: "aliquotaDeclaradaCbsIbsPct" },
  { chave: "precoReferencia2026" },
];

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
  const [mostrarTodas, setMostrarTodas] = useState(false);

  const colunaParaCampo = useMemo(() => {
    const map = new Map<string, CampoMapeamentoKey>();
    for (const { chave } of CAMPOS_MAPEAMENTO) {
      const col = mapeamento[chave];
      if (col) map.set(col, chave);
    }
    return map;
  }, [mapeamento]);

  const { linhasOrdenadas, totalComErro, houveNormalizacaoPct } = useMemo(() => {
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
    let temFracaoPct = false;

    linhasEditaveis.forEach((row, idx) => {
      const errosPorColuna: Record<string, string> = {};
      for (const col of dadosParse.colunas) {
        const campo = colunaParaCampo.get(col);
        const val = row[col] ?? "";
        const err = validarCelulaDePara(val, campo, row, mapeamento);
        if (err) errosPorColuna[col] = err;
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
      : [...comErro, ...semErro.slice(0, 5)];

    return {
      linhasOrdenadas: visiveis,
      totalComErro: comErro.length,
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mapeamento de Colunas De-Para"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div
        className="fixed inset-0"
        onClick={onFechar}
        aria-hidden="true"
      />
      <div className="animate-dialog-in relative z-10 flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-zinc-900/[0.10] bg-white obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
        <div className="flex items-center justify-between border-b border-zinc-900/[0.08] px-5 py-4 dark:border-white/[0.08]">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-base">
              Mapeamento de Colunas (De-Para)
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Arquivo:{" "}
              <span className="font-mono font-medium text-zinc-800 dark:text-zinc-200">
                {arquivo.name}
              </span>{" "}
              ·{" "}
              <span className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                {dadosParse.totalLinhas}
              </span>{" "}
              linhas detectadas
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar mapeamento"
            className="rounded-lg border border-zinc-900/[0.08] px-2 py-1 text-xs text-zinc-500 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
          >
            Esc
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {erro && (
            <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
              {erro}
            </div>
          )}

          {/* Selects De-Para */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {CAMPOS_MAPEAMENTO.map((campo) => {
              const meta = FIELD_META[campo.chave];
              return (
                <label key={campo.chave} className="flex flex-col gap-1.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-300">
                    <span>{meta.label}</span>
                    {campo.obrigatorio && (
                      <span className="text-rose-500">*</span>
                    )}
                    <span
                      title={meta.hint}
                      aria-label={meta.hint}
                      className="inline-flex cursor-help text-zinc-400 hover:text-blue-500"
                    >
                      <HelpCircle className="h-3.5 w-3.5" />
                    </span>
                  </span>
                  <select
                    value={mapeamento[campo.chave] ?? ""}
                    onChange={(e) =>
                      onMapeamentoChange((prev) => ({
                        ...prev,
                        [campo.chave]: e.target.value || undefined,
                      }))
                    }
                    className="h-9 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 text-xs text-zinc-900 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                  >
                    <option value="">— Não mapear —</option>
                    {dadosParse.colunas.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>

          {/* Preview Editavel da Planilha */}
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Pré-visualização editável (clique na célula para corrigir)
                </h3>
                {houveNormalizacaoPct && (
                  <span className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-blue-700 dark:text-blue-300">
                    Percentuais Excel normalizados (ex: 0,18 → 18%)
                  </span>
                )}
                {totalComErro > 0 && (
                  <span className="inline-flex items-center rounded-full border border-rose-500/30 bg-rose-500/10 px-2.5 py-0.5 font-mono text-[10px] font-medium text-rose-700 dark:text-rose-400">
                    {totalComErro} linha(s) com atenção no topo
                  </span>
                )}
              </div>
              {linhasEditaveis.length > 5 && (
                <button
                  type="button"
                  onClick={() => setMostrarTodas((v) => !v)}
                  className="text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400"
                >
                  {mostrarTodas
                    ? "Mostrar amostra"
                    : `Ver todas (${linhasEditaveis.length} linhas)`}
                </button>
              )}
            </div>
            <div className="max-h-64 overflow-auto rounded-xl border border-zinc-900/[0.08] dark:border-white/[0.08]">
              <table className="min-w-full divide-y divide-zinc-900/[0.08] text-xs dark:divide-white/[0.08]">
                <thead className="sticky top-0 z-10 bg-zinc-50 dark:bg-[#09090B]">
                  <tr>
                    <th className="px-2 py-2 text-left font-mono text-[10px] font-medium text-zinc-400">
                      #
                    </th>
                    {dadosParse.colunas.map((col) => {
                      const campo = colunaParaCampo.get(col);
                      const hint = campo ? FIELD_META[campo].hint : undefined;
                      return (
                        <th
                          key={col}
                          title={hint}
                          className="whitespace-nowrap px-2.5 py-2 text-left font-mono text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                        >
                          <span className="inline-flex items-center gap-1">
                            <span>{col}</span>
                            {hint && (
                              <HelpCircle className="h-3 w-3 text-zinc-400" />
                            )}
                          </span>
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
                      <td className="px-2 py-1 font-mono text-[10px] tabular-nums text-zinc-400">
                        {idx + 1}
                      </td>
                      {dadosParse.colunas.map((col) => {
                        const erroCelula = errosPorColuna[col];
                        return (
                          <td key={col} className="min-w-[110px] px-1.5 py-1">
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
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-zinc-900/[0.08] px-5 py-3.5 dark:border-white/[0.08]">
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
            disabled={enviando}
            className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
          >
            {enviando ? "Auditando planilha..." : "Confirmar e Auditar Planilha"}
          </button>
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

export function UploadMapper() {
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
          className={`flex flex-1 cursor-pointer items-center gap-3.5 rounded-xl border border-dashed px-4 py-3.5 transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
            arrastando
              ? "border-solid border-blue-400 bg-blue-500/[0.06]"
              : "border-zinc-900/[0.15] bg-zinc-50 hover:border-blue-500/40 dark:border-white/[0.15] dark:bg-[#18181B]/60 dark:hover:border-blue-500/40"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-blue-500/25 bg-blue-500/10 text-blue-600 dark:text-blue-400">
            {arrastando ? (
              <Upload className="h-4 w-4" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              {carregandoParse
                ? "Lendo colunas da planilha..."
                : arrastando
                  ? "Solte o arquivo para iniciar a auditoria"
                  : "Arraste outra planilha .xlsx ou .csv, ou clique para substituir"}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Mapeamento De-Para automático · Motor decimal.js local
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void baixarPlanilhaModelo()}
            disabled={baixandoTemplate}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-white/[0.05] dark:text-zinc-200 dark:hover:bg-white/[0.09]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{baixandoTemplate ? "Baixando..." : "Planilha modelo"}</span>
          </button>

          <button
            type="button"
            onClick={() => void carregarLoteTeste12()}
            disabled={processandoLote}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
          >
            <Zap className="h-3.5 w-3.5" />
            <span>
              {processandoLote
                ? "Auditando..."
                : "Carregar lote de teste (12)"}
            </span>
          </button>
        </div>
      </div>

      {erro && !dadosParse && (
        <div className="mt-3 rounded-lg border border-rose-500/25 bg-rose-500/10 px-3 py-2 text-xs text-rose-700 dark:text-rose-400">
          {erro}
        </div>
      )}

      {dadosParse && arquivoSelecionado && (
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
      )}
    </section>
  );
}
