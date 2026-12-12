"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Decimal from "decimal.js";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import type {
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
  ResultadoAuditoriaItem,
  ResultadoCenarioCalculo,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

type ModoEntradaSimulador = "VALOR_LIQUIDO" | "PRECO_FINAL";

interface CatalogoItemSugestao {
  codigo: string;
  descricao: string;
  tipo: TipoOperacao;
  lc116?: string | null;
}

interface SimularApiResponse {
  resultado: ResultadoAuditoriaItem;
  consultaReceita: ResultadoConsultaReceita | null;
}

function normalizarDecimalOpcional(valor: string): string | undefined {
  const limpo = valor.trim().replace(",", ".");
  if (!limpo) return undefined;
  try {
    const d = new Decimal(limpo);
    if (!d.isFinite()) return undefined;
    return d.toString();
  } catch {
    return undefined;
  }
}

function normalizarDecimalObrigatorio(valor: string, fallback: string): string {
  return normalizarDecimalOpcional(valor) ?? fallback;
}

function extrairSugestoesCatalogo(
  data: unknown,
  tipoPadrao: TipoOperacao
): CatalogoItemSugestao[] {
  const listaBruta = Array.isArray(data)
    ? data
    : data && typeof data === "object"
      ? ((data as Record<string, unknown>).itens ??
        (data as Record<string, unknown>).resultados ??
        (data as Record<string, unknown>).data ??
        [])
      : [];

  if (!Array.isArray(listaBruta)) return [];

  const sugestoes: CatalogoItemSugestao[] = [];
  for (const item of listaBruta) {
    if (!item || typeof item !== "object") continue;
    const obj = item as Record<string, unknown>;
    const codigoRaw =
      obj.codigo ??
      obj.codigoNormalizado ??
      obj.ncm ??
      obj.nbs ??
      obj.codigoNcmNbs ??
      "";
    const descricaoRaw =
      obj.descricao ?? obj.descricaoCatalogo ?? obj.nome ?? "";
    const tipoRaw = obj.tipo === "SERVICO" || obj.tipo === "BEM" ? obj.tipo : tipoPadrao;
    const codigo = String(codigoRaw).trim();
    const descricao = String(descricaoRaw).trim();
    if (!codigo) continue;
    sugestoes.push({
      codigo,
      descricao,
      tipo: tipoRaw,
      lc116: typeof obj.lc116 === "string" ? obj.lc116 : null,
    });
  }
  return sugestoes;
}

function calcularTotaisCbsIbs(cenario: ResultadoCenarioCalculo) {
  const gov = cenario.demonstrativoGov;
  const cbsSem = new Decimal(gov.vCbsSemRedutor || "0");
  const ibsUfSem = new Decimal(gov.vIbsUfSemRedutor || "0");
  const ibsMunSem = new Decimal(gov.vIbsMunSemRedutor || "0");
  const totalSemRedutor = cbsSem.plus(ibsUfSem).plus(ibsMunSem);

  const aliqSemRedutor = new Decimal(gov.aliqCbsSemRedutorPct || "0")
    .plus(gov.aliqIbsUfSemRedutorPct || "0")
    .plus(gov.aliqIbsMunSemRedutorPct || "0");

  const cbsEfetivo = new Decimal(gov.vCbsEfetivo || "0");
  const ibsEfetivo = new Decimal(gov.vIbsTotalEfetivo || "0");
  const totalComRedutor = cbsEfetivo.plus(ibsEfetivo);

  const aliqComRedutor = new Decimal(gov.aliqCbsEfetivaPct || "0")
    .plus(gov.aliqIbsUfEfetivaPct || "0")
    .plus(gov.aliqIbsMunEfetivaPct || "0");

  const economiaReais = new Decimal(gov.economiaRedutorGov || "0");
  const economiaPct = totalSemRedutor.gt(0)
    ? economiaReais.div(totalSemRedutor).times(100)
    : new Decimal(0);

  return {
    totalSemRedutor: totalSemRedutor.toFixed(2),
    aliqSemRedutor: aliqSemRedutor.toFixed(2),
    totalComRedutor: totalComRedutor.toFixed(2),
    aliqComRedutor: aliqComRedutor.toFixed(2),
    economiaReais: economiaReais.toFixed(2),
    economiaPct: economiaPct.toFixed(2),
  };
}

export function PainelSimulador() {
  const { configSessao, configSistema, statusCarregando } = useAuditor();

  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>("BEM");
  const [descricao, setDescricao] = useState("Equipamento de Informática");
  const [codigoNcmNbs, setCodigoNcmNbs] = useState("84713019");
  const [quantidade, setQuantidade] = useState("1");

  const [modoEntrada, setModoEntrada] =
    useState<ModoEntradaSimulador>("VALOR_LIQUIDO");
  const [valorLiquidoBase, setValorLiquidoBase] = useState("1000.00");
  const [precoFinalProposto, setPrecoFinalProposto] = useState("1250.00");

  const [freteEncargos, setFreteEncargos] = useState("");
  const [descontoIncondicional, setDescontoIncondicional] = useState("");
  const [ipi, setIpi] = useState("");
  const [impostoSeletivo, setImpostoSeletivo] = useState("");
  const [aliquotaIcmsIssPct, setAliquotaIcmsIssPct] = useState("");
  const [aliquotaDeclaradaCbsIbsPct, setAliquotaDeclaradaCbsIbsPct] =
    useState("");

  const [recolheCbsIbsPorFora, setRecolheCbsIbsPorFora] = useState(true);
  const [dispensaPresencial, setDispensaPresencial] = useState(false);

  const [precoReferencia2026, setPrecoReferencia2026] = useState("");
  const [pisCofins2026Pct, setPisCofins2026Pct] = useState("9.25");

  const [opcaoSelecionada, setOpcaoSelecionada] =
    useState<OpcaoClassificacaoFiscal | null>(null);

  // Autocomplete NCM/NBS
  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemSugestao[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);

  // Resultado simulação
  const [resultado, setResultado] = useState<ResultadoAuditoriaItem | null>(
    null
  );
  const [consultaReceita, setConsultaReceita] =
    useState<ResultadoConsultaReceita | null>(null);
  const [simulando, setSimulando] = useState(false);
  const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
  const [copiadoSei, setCopiadoSei] = useState(false);

  const reqSeqRef = useRef(0);

  const inputSimulador = useMemo<InputCalculoItem>(() => {
    return {
      id: "simulador-rapido",
      numeroItem: "SIM-01",
      descricao: descricao.trim() || "Item Simulado",
      codigoNcmNbs: codigoNcmNbs.trim() || undefined,
      tipoOperacao,
      quantidade: normalizarDecimalObrigatorio(quantidade, "1"),
      recolheCbsIbsPorFora,
      dispensaPresencial,
      valorLiquidoBase:
        modoEntrada === "VALOR_LIQUIDO"
          ? normalizarDecimalOpcional(valorLiquidoBase)
          : undefined,
      precoFinalProposto:
        modoEntrada === "PRECO_FINAL"
          ? normalizarDecimalOpcional(precoFinalProposto)
          : undefined,
      freteEncargos: normalizarDecimalOpcional(freteEncargos),
      descontoIncondicional: normalizarDecimalOpcional(descontoIncondicional),
      ipi: normalizarDecimalOpcional(ipi),
      impostoSeletivo: normalizarDecimalOpcional(impostoSeletivo),
      aliquotaIcmsIssPct: normalizarDecimalOpcional(aliquotaIcmsIssPct),
      aliquotaDeclaradaCbsIbsPct: normalizarDecimalOpcional(
        aliquotaDeclaradaCbsIbsPct
      ),
      precoReferencia2026: normalizarDecimalOpcional(precoReferencia2026),
      pisCofins2026Pct: precoReferencia2026.trim()
        ? normalizarDecimalOpcional(pisCofins2026Pct)
        : undefined,
      opcaoClassificacao: opcaoSelecionada,
    };
  }, [
    aliquotaDeclaradaCbsIbsPct,
    aliquotaIcmsIssPct,
    codigoNcmNbs,
    descontoIncondicional,
    descricao,
    dispensaPresencial,
    freteEncargos,
    impostoSeletivo,
    ipi,
    modoEntrada,
    opcaoSelecionada,
    pisCofins2026Pct,
    precoFinalProposto,
    precoReferencia2026,
    quantidade,
    recolheCbsIbsPorFora,
    tipoOperacao,
    valorLiquidoBase,
  ]);

  const executarSimulacao = useCallback(
    async (inputAtual: InputCalculoItem) => {
      const hasValor =
        Boolean(inputAtual.valorLiquidoBase) ||
        Boolean(inputAtual.precoFinalProposto);
      if (!hasValor) {
        setResultado(null);
        setErroSimulacao(
          "Informe o Valor Líquido Sem Tributos ou o Preço Final Proposto para simular."
        );
        return;
      }

      const seq = ++reqSeqRef.current;
      setSimulando(true);
      setErroSimulacao(null);

      try {
        const res = await fetch("/api/simular", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: inputAtual,
            configSessao,
          }),
        });

        if (!res.ok) {
          const msg = await res.text();
          throw new Error(msg || `Erro ao simular item (${res.status})`);
        }

        const data = (await res.json()) as SimularApiResponse;
        if (seq !== reqSeqRef.current) return;

        setResultado(data.resultado);
        setConsultaReceita(data.consultaReceita ?? null);
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setErroSimulacao(
          err instanceof Error ? err.message : "Erro ao executar simulação."
        );
      } finally {
        if (seq === reqSeqRef.current) {
          setSimulando(false);
        }
      }
    },
    [configSessao]
  );

  // Debounce automático de simulação quando parâmetros ou configSessao mudarem
  useEffect(() => {
    if (statusCarregando) return;
    const timer = setTimeout(() => {
      void executarSimulacao(inputSimulador);
    }, 300);
    return () => clearTimeout(timer);
  }, [executarSimulacao, inputSimulador, statusCarregando]);

  // Autocomplete GET /api/catalogo?q=...&tipo=...
  useEffect(() => {
    const query = codigoNcmNbs.trim();
    if (query.length < 2) {
      setSugestoesCatalogo([]);
      return;
    }

    let ativo = true;
    const timer = setTimeout(async () => {
      setBuscandoCatalogo(true);
      try {
        const params = new URLSearchParams({
          q: query,
          tipo: tipoOperacao,
        });
        const res = await fetch(`/api/catalogo?${params.toString()}`, {
          cache: "no-store",
        });
        if (!res.ok || !ativo) return;
        const data: unknown = await res.json();
        if (!ativo) return;
        setSugestoesCatalogo(extrairSugestoesCatalogo(data, tipoOperacao));
      } catch {
        if (ativo) setSugestoesCatalogo([]);
      } finally {
        if (ativo) setBuscandoCatalogo(false);
      }
    }, 250);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [codigoNcmNbs, tipoOperacao]);

  const handleSelecionarSugestao = (sug: CatalogoItemSugestao) => {
    setCodigoNcmNbs(sug.codigo);
    if (sug.descricao) {
      setDescricao(sug.descricao);
    }
    setOpcaoSelecionada(null);
    setMostrarSugestoes(false);
  };

  const handleTrocarTipo = (novoTipo: TipoOperacao) => {
    setTipoOperacao(novoTipo);
    setOpcaoSelecionada(null);
    setSugestoesCatalogo([]);
  };

  const handleTrocarCClassTrib = (cltrIdStr: string) => {
    if (!consultaReceita?.opcoes) return;
    const encontrada =
      consultaReceita.opcoes.find((op) => String(op.cltrId) === cltrIdStr) ??
      null;
    setOpcaoSelecionada(encontrada);
  };

  const handleCopiarFundamentacao = async () => {
    if (!resultado?.memoriaCalculoTextoFormal) return;
    try {
      await navigator.clipboard.writeText(resultado.memoriaCalculoTextoFormal);
      setCopiadoSei(true);
      setTimeout(() => setCopiadoSei(false), 2500);
    } catch {
      setCopiadoSei(false);
    }
  };

  const comparativoRedutor = useMemo(() => {
    if (!resultado) return null;
    return calcularTotaisCbsIbs(resultado.cenarioAtivo);
  }, [resultado]);

  const comparativoIvaBase = useMemo(() => {
    if (!resultado) return null;
    const cenarioSemIva = resultado.cenarioAtivo.ivaNaBaseIcmsIss
      ? resultado.cenarioAlternativo
      : resultado.cenarioAtivo;
    const cenarioComIva = resultado.cenarioAtivo.ivaNaBaseIcmsIss
      ? resultado.cenarioAtivo
      : resultado.cenarioAlternativo;

    const pSem = new Decimal(cenarioSemIva.precoTotalAuditado || "0");
    const pCom = new Decimal(cenarioComIva.precoTotalAuditado || "0");
    const diferenca = pCom.minus(pSem);
    const variacaoPct = pSem.gt(0)
      ? diferenca.div(pSem).times(100)
      : new Decimal(0);

    return {
      cenarioSemIva,
      cenarioComIva,
      diferencaReais: diferenca.toFixed(2),
      variacaoPct: variacaoPct.toFixed(2),
    };
  }, [resultado]);

  const paramAnoAtual = useMemo(() => {
    const anoKey = String(configSessao.anoFiscal);
    const oficial = configSistema?.cronograma?.[anoKey];
    const over = configSessao.overrideCronograma;
    return {
      redutorGovPct:
        over?.redutorComprasGovPct ?? oficial?.redutorComprasGovPct ?? "39.70",
      cbsPct: over?.cbsReferenciaPct ?? oficial?.cbsReferenciaPct ?? "8.80",
      ibsUfPct:
        over?.ibsUfReferenciaPct ?? oficial?.ibsUfReferenciaPct ?? "0.05",
      ibsMunPct:
        over?.ibsMunReferenciaPct ?? oficial?.ibsMunReferenciaPct ?? "0.05",
    };
  }, [configSessao, configSistema]);

  const aliquotaPadraoLabel =
    tipoOperacao === "BEM"
      ? `ICMS ${configSessao.uf} (${configSessao.icmsPct}%)`
      : `ISS (${configSessao.issPct}%)`;

  const opcoesClassificacao = consultaReceita?.opcoes ?? [];
  const cClassAtivoId =
    opcaoSelecionada?.cltrId ??
    resultado?.input.opcaoClassificacao?.cltrId ??
    opcoesClassificacao[0]?.cltrId ??
    "";

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* COLUNA ESQUERDA: Parâmetros do Item */}
      <section className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Simulador Rápido de Item
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Calcule a incidência de CBS/IBS e redutor de compras governamentais em tempo real.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void executarSimulacao(inputSimulador)}
              disabled={simulando}
              className="shrink-0 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50"
            >
              {simulando ? "Calculando..." : "Simular Agora"}
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executarSimulacao(inputSimulador);
            }}
            className="space-y-4"
          >
            {/* Tipo BEM / SERVICO */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Tipo de Operação
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["BEM", "SERVICO"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTrocarTipo(t)}
                    className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                      tipoOperacao === t
                        ? "border-blue-600 bg-blue-600 text-white"
                        : "border-slate-300 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                    }`}
                  >
                    {t === "BEM"
                      ? "BEM (NCM · ICMS)"
                      : "SERVIÇO (NBS · ISS)"}
                  </button>
                ))}
              </div>
            </div>

            {/* Código NCM / NBS com Autocomplete */}
            <div className="relative">
              <label
                htmlFor="sim-codigo"
                className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                <span>
                  Código {tipoOperacao === "BEM" ? "NCM" : "NBS"} (Autocomplete Receita)
                </span>
                {buscandoCatalogo && (
                  <span className="text-[11px] text-sky-600 dark:text-sky-400">
                    Consultando catálogo...
                  </span>
                )}
              </label>
              <input
                id="sim-codigo"
                type="text"
                value={codigoNcmNbs}
                onFocus={() => setMostrarSugestoes(true)}
                onBlur={() => setTimeout(() => setMostrarSugestoes(false), 180)}
                onChange={(e) => {
                  setCodigoNcmNbs(e.target.value);
                  setOpcaoSelecionada(null);
                  setMostrarSugestoes(true);
                }}
                placeholder={
                  tipoOperacao === "BEM"
                    ? "Ex: 84713019 ou termo..."
                    : "Ex: 115011000 ou termo..."
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />

              {mostrarSugestoes && sugestoesCatalogo.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {sugestoesCatalogo.map((sug, idx) => (
                    <li key={`${sug.codigo}-${idx}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelecionarSugestao(sug);
                        }}
                        className="flex w-full items-start gap-2 border-b border-slate-100 px-3 py-2 text-left text-xs hover:bg-slate-50 last:border-b-0 dark:border-slate-800 dark:hover:bg-slate-800"
                      >
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono font-semibold text-slate-800 dark:bg-slate-800 dark:text-sky-300">
                          {sug.codigo}
                        </span>
                        <span className="line-clamp-2 text-slate-700 dark:text-slate-300">
                          {sug.descricao || "Sem descrição"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Seletor de cClassTrib quando houver regras na Receita */}
            {opcoesClassificacao.length > 0 && (
              <div className="rounded-lg border border-sky-200 bg-sky-50/70 p-3 dark:border-sky-900/60 dark:bg-sky-950/30">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-semibold text-sky-900 dark:text-sky-200">
                    Classificação Tributária (cClassTrib)
                  </span>
                  <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[10px] font-semibold text-sky-800 dark:bg-sky-900 dark:text-sky-200">
                    {consultaReceita?.estado === "MULTIPLAS_REGRAS"
                      ? `${opcoesClassificacao.length} regras encontradas`
                      : consultaReceita?.estado ?? "REGRA"}
                  </span>
                </div>

                {opcoesClassificacao.length > 1 ? (
                  <select
                    aria-label="Selecionar cClassTrib"
                    value={String(cClassAtivoId)}
                    onChange={(e) => handleTrocarCClassTrib(e.target.value)}
                    className="mt-1 w-full rounded-md border border-sky-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-sky-800 dark:bg-slate-950 dark:text-slate-100"
                  >
                    {opcoesClassificacao.map((op) => (
                      <option key={op.cltrId} value={String(op.cltrId)}>
                        {op.cClassTrib} (CST {op.cst}) · Red. CBS{" "}
                        {formatarPct(op.reducaoCbsPct)} / IBS{" "}
                        {formatarPct(op.reducaoIbsPct)} — {op.descricao}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="text-xs text-sky-800 dark:text-sky-300">
                    <span className="font-mono font-semibold">
                      {opcoesClassificacao[0].cClassTrib}
                    </span>{" "}
                    (CST {opcoesClassificacao[0].cst}) · Redução CBS{" "}
                    {formatarPct(opcoesClassificacao[0].reducaoCbsPct)} / IBS{" "}
                    {formatarPct(opcoesClassificacao[0].reducaoIbsPct)} —{" "}
                    {opcoesClassificacao[0].fundamentoLegal}
                  </p>
                )}
              </div>
            )}

            {/* Descrição e Quantidade */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="sim-desc"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Descrição do Item
                </label>
                <input
                  id="sim-desc"
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-qtd"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Quantidade
                </label>
                <input
                  id="sim-qtd"
                  type="text"
                  inputMode="decimal"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Modo de Entrada */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Modo de Entrada do Valor Unitário
              </label>
              <div className="mb-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModoEntrada("VALOR_LIQUIDO")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    modoEntrada === "VALOR_LIQUIDO"
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  Valor Líquido Sem Tributos
                </button>
                <button
                  type="button"
                  onClick={() => setModoEntrada("PRECO_FINAL")}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    modoEntrada === "PRECO_FINAL"
                      ? "border-emerald-600 bg-emerald-600 text-white"
                      : "border-slate-300 bg-slate-50 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  Preço Final Proposto (Reversa)
                </button>
              </div>

              {modoEntrada === "VALOR_LIQUIDO" ? (
                <div>
                  <label
                    htmlFor="sim-vl-liquido"
                    className="mb-1 block text-xs text-slate-600 dark:text-slate-400"
                  >
                    Valor Líquido Base Unitário (R$)
                  </label>
                  <input
                    id="sim-vl-liquido"
                    type="text"
                    inputMode="decimal"
                    value={valorLiquidoBase}
                    onChange={(e) => setValorLiquidoBase(e.target.value)}
                    placeholder="1000.00"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="sim-preco-final"
                    className="mb-1 block text-xs text-slate-600 dark:text-slate-400"
                  >
                    Preço Final Proposto Unitário (R$)
                  </label>
                  <input
                    id="sim-preco-final"
                    type="text"
                    inputMode="decimal"
                    value={precoFinalProposto}
                    onChange={(e) => setPrecoFinalProposto(e.target.value)}
                    placeholder="1250.00"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              )}
            </div>

            {/* Campos Opcionais */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="sim-frete"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Frete/Encargos (R$)
                </label>
                <input
                  id="sim-frete"
                  type="text"
                  inputMode="decimal"
                  value={freteEncargos}
                  onChange={(e) => setFreteEncargos(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-desconto"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Desconto Incond. (R$)
                </label>
                <input
                  id="sim-desconto"
                  type="text"
                  inputMode="decimal"
                  value={descontoIncondicional}
                  onChange={(e) => setDescontoIncondicional(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-ipi"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  IPI (R$)
                </label>
                <input
                  id="sim-ipi"
                  type="text"
                  inputMode="decimal"
                  value={ipi}
                  onChange={(e) => setIpi(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-is"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Imposto Seletivo (R$)
                </label>
                <input
                  id="sim-is"
                  type="text"
                  inputMode="decimal"
                  value={impostoSeletivo}
                  onChange={(e) => setImpostoSeletivo(e.target.value)}
                  placeholder="0.00"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-icms-iss"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Alíquota ICMS/ISS (%)
                </label>
                <input
                  id="sim-icms-iss"
                  type="text"
                  inputMode="decimal"
                  value={aliquotaIcmsIssPct}
                  onChange={(e) => setAliquotaIcmsIssPct(e.target.value)}
                  placeholder={aliquotaPadraoLabel}
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-decl-cbs"
                  className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  CBS+IBS Declarada (%)
                </label>
                <input
                  id="sim-decl-cbs"
                  type="text"
                  inputMode="decimal"
                  value={aliquotaDeclaradaCbsIbsPct}
                  onChange={(e) => setAliquotaDeclaradaCbsIbsPct(e.target.value)}
                  placeholder="Opcional"
                  className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Switches Regime Compras Gov */}
            <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    recolhe_cbs_ibs_por_fora
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Simples Nacional optante pelo recolhimento regular (LC 214/2025).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={recolheCbsIbsPorFora}
                  onClick={() => setRecolheCbsIbsPorFora((v) => !v)}
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    recolheCbsIbsPorFora
                      ? "bg-blue-600"
                      : "bg-slate-400 dark:bg-slate-600"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform ${
                      recolheCbsIbsPorFora ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 border-t border-slate-200 pt-2 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-200">
                    dispensa_presencial
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Dispensa de licitação presencial (bloqueia redutor governamental).
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dispensaPresencial}
                  onClick={() => setDispensaPresencial((v) => !v)}
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                    dispensaPresencial
                      ? "bg-amber-600"
                      : "bg-slate-400 dark:bg-slate-600"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform ${
                      dispensaPresencial ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Seção Parâmetro de Pesquisa de Preços (2026 -> 2027) */}
            <div className="rounded-lg border border-amber-200 bg-amber-50/70 p-3.5 dark:border-amber-900/60 dark:bg-amber-950/25">
              <h3 className="text-xs font-semibold text-amber-900 dark:text-amber-200">
                Parâmetro de Pesquisa de Preços (2026 &rarr; 2027)
              </h3>
              <div className="mt-2.5 grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="sim-ref-2026"
                    className="mb-1 block text-[11px] font-medium text-amber-900 dark:text-amber-300"
                  >
                    Preço Referência 2026 (R$)
                  </label>
                  <input
                    id="sim-ref-2026"
                    type="text"
                    inputMode="decimal"
                    value={precoReferencia2026}
                    onChange={(e) => setPrecoReferencia2026(e.target.value)}
                    placeholder="Opcional"
                    className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-amber-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-pis-cofins"
                    className="mb-1 block text-[11px] font-medium text-amber-900 dark:text-amber-300"
                  >
                    PIS/COFINS 2026 (%)
                  </label>
                  <input
                    id="sim-pis-cofins"
                    type="text"
                    inputMode="decimal"
                    value={pisCofins2026Pct}
                    onChange={(e) => setPisCofins2026Pct(e.target.value)}
                    placeholder="9.25"
                    className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-amber-800 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
              <p className="mt-2 text-[11px] leading-relaxed text-amber-800 dark:text-amber-300/90">
                <strong>Aviso Metodológico:</strong> A conversão de pesquisa de
                preços de 2026 para 2027 <strong>não equivale a reajuste linear direto</strong>{" "}
                sobre o preço cheio, pois a não cumulatividade plena de CBS/IBS
                altera a estrutura de créditos na cadeia produtiva.
              </p>
            </div>
          </form>
        </div>
      </section>

      {/* COLUNA DIREITA: Projeção Financeira em Tempo Real */}
      <section className="space-y-4 lg:col-span-7">
        {erroSimulacao && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
            {erroSimulacao}
          </div>
        )}

        {resultado && comparativoRedutor && comparativoIvaBase ? (
          <>
            {/* Resumo Executivo e Alerta */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        resultado.alerta === "OK"
                          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                          : resultado.alerta === "REDUTOR_ESQUECIDO" ||
                              resultado.alerta === "DIVERGENCIA_VALOR"
                            ? "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                      }`}
                    >
                      {resultado.alerta}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Ano {configSessao.anoFiscal} · {configSessao.uf} ·{" "}
                      {resultado.aplicaRedutorGov
                        ? `Redutor Gov Ativo (${formatarPct(paramAnoAtual.redutorGovPct)})`
                        : "Redutor Gov Bloqueado"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-slate-900 dark:text-slate-100">
                    {resultado.mensagemDiagnostico}
                  </p>
                  {resultado.motivoBloqueioRedutor && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      Bloqueio do redutor: {resultado.motivoBloqueioRedutor}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Preço Total Auditado
                  </span>
                  <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatarMoedaBRL(resultado.cenarioAtivo.precoTotalAuditado)}
                  </p>
                  <span className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
                    Unitário:{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.precoUnitarioAuditado
                    )}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-200 pt-4 text-xs dark:border-slate-800 sm:grid-cols-4">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Valor Líquido Base
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.valorLiquidoAuditado
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Base ICMS/ISS
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.baseCalculoIcmsIss
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    ICMS/ISS (
                    {formatarPct(
                      resultado.cenarioAtivo.aliquotaIcmsIssAplicadaPct
                    )}
                    )
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatarMoedaBRL(resultado.cenarioAtivo.valorIcmsIss)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Base CBS/IBS
                  </span>
                  <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.baseCalculoCbsIbs
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Comparativo Direto Com Redutor vs Sem Redutor */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Comparativo Com Redutor Gov ({formatarPct(paramAnoAtual.redutorGovPct)}) vs. Sem Redutor
                </h3>
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  Economia: {formatarMoedaBRL(comparativoRedutor.economiaReais)}{" "}
                  ({formatarPct(comparativoRedutor.economiaPct)})
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-emerald-300 bg-emerald-50/70 p-3.5 dark:border-emerald-800/70 dark:bg-emerald-950/30">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      Com Redutor Governamental
                    </span>
                    <span className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                      {formatarPct(comparativoRedutor.aliqComRedutor)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-lg font-bold tabular-nums text-emerald-800 dark:text-emerald-300">
                    {formatarMoedaBRL(comparativoRedutor.totalComRedutor)}
                  </p>
                  <p className="mt-1 text-[11px] tabular-nums text-emerald-700 dark:text-emerald-400">
                    CBS:{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.demonstrativoGov.vCbsEfetivo
                    )}{" "}
                    ({formatarPct(resultado.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct)})
                    {" · "}IBS:{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.demonstrativoGov.vIbsTotalEfetivo
                    )}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Sem Redutor (Alíquota Padrão)
                    </span>
                    <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-400">
                      {formatarPct(comparativoRedutor.aliqSemRedutor)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-800 dark:text-slate-200">
                    {formatarMoedaBRL(comparativoRedutor.totalSemRedutor)}
                  </p>
                  <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    CBS:{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.demonstrativoGov.vCbsSemRedutor
                    )}{" "}
                    ({formatarPct(resultado.cenarioAtivo.demonstrativoGov.aliqCbsSemRedutorPct)})
                    {" · "}IBS UF+Mun:{" "}
                    {formatarMoedaBRL(
                      new Decimal(
                        resultado.cenarioAtivo.demonstrativoGov
                          .vIbsUfSemRedutor || "0"
                      )
                        .plus(
                          resultado.cenarioAtivo.demonstrativoGov
                            .vIbsMunSemRedutor || "0"
                        )
                        .toFixed(2)
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Comparativo Cenário Base vs IVA na Base ICMS/ISS */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Cenário Base vs. IVA na Base ICMS/ISS
                </h3>
                <span className="text-xs font-medium tabular-nums text-slate-600 dark:text-slate-300">
                  Impacto IVA na base:{" "}
                  <strong className="text-amber-600 dark:text-amber-400">
                    {formatarMoedaBRL(comparativoIvaBase.diferencaReais)} (
                    {formatarPct(comparativoIvaBase.variacaoPct)})
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div
                  className={`rounded-lg border p-3.5 ${
                    !configSessao.ivaNaBaseIcmsIss
                      ? "border-blue-500 bg-blue-50/50 dark:border-blue-500/70 dark:bg-blue-950/25"
                      : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Cenário Base (Sem IVA na Base)
                    </span>
                    {!configSessao.ivaNaBaseIcmsIss && (
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        ATIVO
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatarMoedaBRL(
                      comparativoIvaBase.cenarioSemIva.precoTotalAuditado
                    )}
                  </p>
                  <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    ICMS/ISS:{" "}
                    {formatarMoedaBRL(
                      comparativoIvaBase.cenarioSemIva.valorIcmsIss
                    )}{" "}
                    · Unitário:{" "}
                    {formatarMoedaBRL(
                      comparativoIvaBase.cenarioSemIva.precoUnitarioAuditado
                    )}
                  </p>
                </div>

                <div
                  className={`rounded-lg border p-3.5 ${
                    configSessao.ivaNaBaseIcmsIss
                      ? "border-blue-500 bg-blue-50/50 dark:border-blue-500/70 dark:bg-blue-950/25"
                      : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/60"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      IVA na Base ICMS/ISS
                    </span>
                    {configSessao.ivaNaBaseIcmsIss && (
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        ATIVO
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-lg font-bold tabular-nums text-slate-900 dark:text-slate-100">
                    {formatarMoedaBRL(
                      comparativoIvaBase.cenarioComIva.precoTotalAuditado
                    )}
                  </p>
                  <p className="mt-1 text-[11px] tabular-nums text-slate-500 dark:text-slate-400">
                    ICMS/ISS:{" "}
                    {formatarMoedaBRL(
                      comparativoIvaBase.cenarioComIva.valorIcmsIss
                    )}{" "}
                    · Unitário:{" "}
                    {formatarMoedaBRL(
                      comparativoIvaBase.cenarioComIva.precoUnitarioAuditado
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Projeção 2026 -> 2027 (se informado Preço Ref 2026) */}
            {resultado.projecao2026_2027 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-900/60 dark:bg-amber-950/20">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-900 dark:text-amber-300">
                  Projeção Pesquisa de Preços 2026 &rarr; 2027
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                  <div>
                    <span className="text-amber-800/80 dark:text-amber-300/80">
                      Preço 2026
                    </span>
                    <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatarMoedaBRL(
                        resultado.projecao2026_2027.preco2026Informado
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-amber-800/80 dark:text-amber-300/80">
                      Líquido Expurgado
                    </span>
                    <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatarMoedaBRL(
                        resultado.projecao2026_2027.valorLiquido2026Expurgado
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-amber-800/80 dark:text-amber-300/80">
                      Projetado 2027
                    </span>
                    <p className="font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatarMoedaBRL(
                        resultado.projecao2026_2027.preco2027ProjetadoComRedutor
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-amber-800/80 dark:text-amber-300/80">
                      Variação
                    </span>
                    <p className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                      {formatarPct(resultado.projecao2026_2027.variacaoPct)}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-amber-800 dark:text-amber-300">
                  {resultado.projecao2026_2027.avisoNaoCumulatividade}
                </p>
              </div>
            )}

            {/* Equações Passo a Passo + Botão Copiar Fundamentação SEI/ETP */}
            <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Equações Passo a Passo &amp; Memória Formal
                </h3>
                <button
                  type="button"
                  onClick={() => void handleCopiarFundamentacao()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  {copiadoSei
                    ? "Fundamentação Copiada!"
                    : "Copiar Fundamentação SEI/ETP"}
                </button>
              </div>

              <ol className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-800 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                {resultado.equacoesPassoAPasso.map((eq, i) => (
                  <li key={i} className="leading-relaxed">
                    <span className="mr-2 text-slate-400">{i + 1}.</span>
                    {eq}
                  </li>
                ))}
              </ol>

              <details className="mt-3">
                <summary className="cursor-pointer text-xs font-medium text-blue-600 hover:underline dark:text-sky-400">
                  Visualizar Texto Formal Completo (SEI / ETP)
                </summary>
                <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                  {resultado.memoriaCalculoTextoFormal}
                </pre>
              </details>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white/60 p-10 text-center dark:border-slate-800 dark:bg-slate-900/40">
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              {simulando || statusCarregando
                ? "Processando simulação tributária..."
                : "Preencha os parâmetros ao lado para visualizar a projeção financeira."}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
