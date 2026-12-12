"use client";

import React, { useRef, useState } from "react";
import { useAuditor } from "@/components/providers/auditor-context";
import type {
  InputCalculoItem,
  MapeamentoColunasExcel,
  ResultadoAuditoriaItem,
  ResumoKpisAuditoria,
} from "@/types/auditoria";

interface ParseResponse {
  colunas: string[];
  preview: Record<string, string>[];
  mapeamentoSugerido: MapeamentoColunasExcel;
  totalLinhas: number;
}

interface LoteResponse {
  itens: ResultadoAuditoriaItem[];
  resumoKpis: ResumoKpisAuditoria;
}

const CAMPOS_MAPEAMENTO: Array<{
  chave: keyof MapeamentoColunasExcel;
  rotulo: string;
  obrigatorio?: boolean;
}> = [
  { chave: "numeroItem", rotulo: "Nº do Item" },
  { chave: "descricao", rotulo: "Descrição do Item", obrigatorio: true },
  { chave: "codigoNcmNbs", rotulo: "Código NCM / NBS" },
  { chave: "tipoOperacao", rotulo: "Tipo (BEM / SERVICO)" },
  { chave: "regimeTributario", rotulo: "Regime Tributário" },
  { chave: "quantidade", rotulo: "Quantidade" },
  { chave: "precoFinalProposto", rotulo: "Preço Final Proposto (R$)" },
  { chave: "valorLiquidoBase", rotulo: "Valor Líquido Base (R$)" },
  { chave: "aliquotaIcmsIssPct", rotulo: "Alíquota ICMS/ISS (%)" },
  { chave: "aliquotaDeclaradaCbsIbsPct", rotulo: "Alíquota CBS/IBS Declarada (%)" },
  { chave: "precoReferencia2026", rotulo: "Preço Referência 2026 (R$)" },
];

const LOTE_EXEMPLO: InputCalculoItem[] = [
  {
    id: "ex-1",
    numeroItem: "1",
    descricao: "Computador Desktop Corporativo i5 16GB SSD 512GB",
    codigoNcmNbs: "84715010",
    tipoOperacao: "BEM",
    quantidade: "10",
    recolheCbsIbsPorFora: true,
    dispensaPresencial: false,
    precoFinalProposto: "4850.00",
    aliquotaDeclaradaCbsIbsPct: "8.80",
  },
  {
    id: "ex-2",
    numeroItem: "2",
    descricao: "Arroz Branco Tipo 1 (Pacote 5kg) - Cesta Básica",
    codigoNcmNbs: "10063021",
    tipoOperacao: "BEM",
    quantidade: "200",
    recolheCbsIbsPorFora: true,
    dispensaPresencial: false,
    precoFinalProposto: "34.90",
    aliquotaDeclaradaCbsIbsPct: "8.80",
  },
  {
    id: "ex-3",
    numeroItem: "3",
    descricao: "Serviço de Manutenção Preventiva de Ar-Condicionado",
    codigoNcmNbs: "120013900",
    tipoOperacao: "SERVICO",
    quantidade: "12",
    recolheCbsIbsPorFora: false,
    dispensaPresencial: false,
    precoFinalProposto: "1850.00",
    aliquotaDasSimplesPct: "6.00",
    aliquotaDeclaradaCbsIbsPct: "8.80",
  },
  {
    id: "ex-4",
    numeroItem: "4",
    descricao: "Medicamento Uso Contínuo - Dipirona Sódica 500mg",
    codigoNcmNbs: "30049099",
    tipoOperacao: "BEM",
    quantidade: "500",
    recolheCbsIbsPorFora: true,
    dispensaPresencial: false,
    precoFinalProposto: "18.50",
    precoReferencia2026: "17.80",
    pisCofins2026Pct: "9.25",
  },
];

export function UploadMapper() {
  const { configSessao, definirResultadoLote } = useAuditor();
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [arrastando, setArrastando] = useState(false);
  const [carregandoParse, setCarregandoParse] = useState(false);
  const [enviandoAuditoria, setEnviandoAuditoria] = useState(false);
  const [baixandoTemplate, setBaixandoTemplate] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [arquivoSelecionado, setArquivoSelecionado] = useState<File | null>(
    null
  );
  const [dadosParse, setDadosParse] = useState<ParseResponse | null>(null);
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

  const handleBaixarTemplate = async () => {
    setErro(null);
    setBaixandoTemplate(true);
    try {
      const res = await fetch("/api/auditoria/template");
      if (!res.ok) {
        throw new Error(`Falha ao baixar template (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "template-auditoria-reforma-2027.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Erro ao baixar planilha padrão."
      );
    } finally {
      setBaixandoTemplate(false);
    }
  };

  const handleCarregarExemplo = async () => {
    setErro(null);
    setEnviandoAuditoria(true);
    try {
      const res = await fetch("/api/auditoria/lote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: LOTE_EXEMPLO,
          configSessao,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Erro ao auditar exemplo (${res.status})`);
      }
      const data = (await res.json()) as LoteResponse;
      definirResultadoLote(data.itens, data.resumoKpis);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : "Erro ao carregar lote de exemplo."
      );
    } finally {
      setEnviandoAuditoria(false);
    }
  };

  const handleConfirmarMapeamento = async () => {
    if (!arquivoSelecionado) return;
    setErro(null);
    setEnviandoAuditoria(true);
    try {
      const formData = new FormData();
      formData.append("file", arquivoSelecionado);
      formData.append("mapeamento", JSON.stringify(mapeamento));
      formData.append("configSessao", JSON.stringify(configSessao));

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
      setArquivoSelecionado(null);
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
    setArquivoSelecionado(null);
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Dropzone */}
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
          className={`flex flex-1 cursor-pointer items-center gap-4 rounded-lg border-2 border-dashed px-4 py-4 transition-colors ${
            arrastando
              ? "border-blue-500 bg-blue-500/10"
              : "border-slate-300 bg-slate-50 hover:border-blue-500/70 dark:border-slate-700 dark:bg-slate-950/60 dark:hover:border-blue-500/70"
          }`}
        >
          <input
            ref={inputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600/15 text-blue-600 dark:text-sky-400">
            <svg
              className="h-5 w-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
              />
            </svg>
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
              {carregandoParse
                ? "Lendo colunas da planilha..."
                : "Arraste uma planilha .xlsx ou .csv aqui, ou clique para selecionar"}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Planilhas de pesquisa de preços, propostas de licitação ou mapas
              comparativos (De-Para automático).
            </p>
          </div>
        </div>

        {/* Ações rápidas */}
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleBaixarTemplate}
            disabled={baixandoTemplate}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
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
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
              />
            </svg>
            <span>
              {baixandoTemplate ? "Baixando..." : "Baixar Planilha Padrão"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCarregarExemplo}
            disabled={enviandoAuditoria}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50"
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
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
            <span>
              {enviandoAuditoria ? "Auditando..." : "Carregar Lote Exemplo"}
            </span>
          </button>
        </div>
      </div>

      {erro && (
        <div className="mt-3 rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-300">
          {erro}
        </div>
      )}

      {/* Modal / Etapa De-Para */}
      {dadosParse && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mapeamento de Colunas De-Para"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
        >
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-slate-800">
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Mapeamento de Colunas (De-Para)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Arquivo:{" "}
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {arquivoSelecionado?.name}
                  </span>{" "}
                  ·{" "}
                  <span className="tabular-nums font-semibold">
                    {dadosParse.totalLinhas}
                  </span>{" "}
                  linhas detectadas
                </p>
              </div>
              <button
                type="button"
                onClick={fecharMapper}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-5">
              {/* Selects De-Para */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {CAMPOS_MAPEAMENTO.map((campo) => (
                  <label
                    key={campo.chave}
                    className="flex flex-col gap-1 text-xs"
                  >
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {campo.rotulo}
                      {campo.obrigatorio && (
                        <span className="ml-1 text-red-500">*</span>
                      )}
                    </span>
                    <select
                      value={mapeamento[campo.chave] ?? ""}
                      onChange={(e) =>
                        setMapeamento((prev) => ({
                          ...prev,
                          [campo.chave]: e.target.value || undefined,
                        }))
                      }
                      className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    >
                      <option value="">— Não mapear —</option>
                      {dadosParse.colunas.map((col) => (
                        <option key={col} value={col}>
                          {col}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>

              {/* Preview da Planilha */}
              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Pré-visualização (primeiras linhas)
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                  <table className="min-w-full divide-y divide-slate-200 text-xs dark:divide-slate-800">
                    <thead className="bg-slate-100 dark:bg-slate-950">
                      <tr>
                        {dadosParse.colunas.map((col) => (
                          <th
                            key={col}
                            className="whitespace-nowrap px-3 py-2 text-left font-semibold text-slate-700 dark:text-slate-300"
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white dark:divide-slate-800 dark:bg-slate-900">
                      {dadosParse.preview.slice(0, 5).map((row, idx) => (
                        <tr key={idx}>
                          {dadosParse.colunas.map((col) => (
                            <td
                              key={col}
                              className="max-w-[200px] truncate whitespace-nowrap px-3 py-1.5 text-slate-600 dark:text-slate-300"
                            >
                              {row[col] ?? ""}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 px-5 py-3.5 dark:border-slate-800">
              <button
                type="button"
                onClick={fecharMapper}
                className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleConfirmarMapeamento}
                disabled={enviandoAuditoria}
                className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
              >
                {enviandoAuditoria
                  ? "Auditando planilha..."
                  : "Confirmar e Auditar Planilha"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
