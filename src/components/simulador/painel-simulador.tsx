"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Decimal from "decimal.js";
import { Check, Copy, Search, Zap } from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  formatarCodigoCatalogo,
  obterBadgeAlerta,
} from "@/components/ui/fiscal-badge";
import { BotaoComoUsar } from "@/components/ui/guia-tela";
import { FIELD_META } from "@/lib/fiscal/campos-fiscais-meta";
import type {
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
  ResultadoAuditoriaItem,
  ResultadoCenarioCalculo,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

type ModoEntradaSimulador = "VALOR_LIQUIDO" | "PRECO_FINAL";

export interface CatalogoItemSugestao {
  codigo: string;
  descricao: string;
  tipo: TipoOperacao;
  lc116?: string | null;
}

export interface SimularApiResponse {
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

export function extrairSugestoesCatalogo(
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
    const tipoRaw =
      obj.tipo === "SERVICO" || obj.tipo === "BEM" ? obj.tipo : tipoPadrao;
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

export function calcularTotaisCbsIbs(cenario: ResultadoCenarioCalculo) {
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
  const { configSessao, configSistema, statusCarregando, simuladorDraft } =
    useAuditor();

  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>("BEM");
  const [descricao, setDescricao] = useState("Equipamento de Informática");
  const [codigoNcmNbs, setCodigoNcmNbs] = useState("84713019");
  const [quantidade, setQuantidade] = useState("1");

  const [modoEntrada, setModoEntrada] =
    useState<ModoEntradaSimulador>("VALOR_LIQUIDO");
  const [valorLiquidoBase, setValorLiquidoBase] = useState("10000.00");
  const [precoFinalProposto, setPrecoFinalProposto] = useState("12500.00");

  const [freteEncargos, setFreteEncargos] = useState("");
  const [descontoIncondicional, setDescontoIncondicional] = useState("");
  const [ipi, setIpi] = useState("");
  const [impostoSeletivo, setImpostoSeletivo] = useState("");
  const [aliquotaIcmsIssPct, setAliquotaIcmsIssPct] = useState("");
  const [reducaoSetorialPct, setReducaoSetorialPct] = useState("");
  const [aliquotaDeclaradaCbsIbsPct, setAliquotaDeclaradaCbsIbsPct] =
    useState("");

  const [recolheCbsIbsPorFora, setRecolheCbsIbsPorFora] = useState(true);
  const [dispensaPresencial, setDispensaPresencial] = useState(false);
  const [monofasicoOverride, setMonofasicoOverride] = useState<
    boolean | undefined
  >(undefined);

  const [precoReferencia2026, setPrecoReferencia2026] = useState("");
  const [pisCofins2026Pct, setPisCofins2026Pct] = useState("9.25");

  const [opcaoSelecionada, setOpcaoSelecionada] =
    useState<OpcaoClassificacaoFiscal | null>(null);

  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemSugestao[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);

  const [resultado, setResultado] = useState<ResultadoAuditoriaItem | null>(
    null
  );
  const [consultaReceita, setConsultaReceita] =
    useState<ResultadoConsultaReceita | null>(null);
  const [simulando, setSimulando] = useState(false);
  const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
  const [copiadoSei, setCopiadoSei] = useState(false);

  const reqSeqRef = useRef(0);
  const lastDraftVersionRef = useRef<number>(0);

  // Recebe draft vindo do Teste Relâmpago, Radar NCM/NBS ou Ctrl+K
  useEffect(() => {
    if (!simuladorDraft) return;
    if (simuladorDraft.version === lastDraftVersionRef.current) return;
    lastDraftVersionRef.current = simuladorDraft.version;

    if (simuladorDraft.tipoOperacao) {
      setTipoOperacao(simuladorDraft.tipoOperacao);
    }
    if (simuladorDraft.codigoNcmNbs !== undefined) {
      setCodigoNcmNbs(simuladorDraft.codigoNcmNbs);
      setOpcaoSelecionada(null);
    }
    if (simuladorDraft.descricao !== undefined) {
      setDescricao(simuladorDraft.descricao);
    }
    if (simuladorDraft.valorLiquidoBase !== undefined) {
      setModoEntrada("VALOR_LIQUIDO");
      setValorLiquidoBase(simuladorDraft.valorLiquidoBase);
    }
  }, [simuladorDraft]);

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
      monofasico: monofasicoOverride,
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
      reducaoSetorialPct: normalizarDecimalOpcional(reducaoSetorialPct),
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
    monofasicoOverride,
    opcaoSelecionada,
    pisCofins2026Pct,
    precoFinalProposto,
    precoReferencia2026,
    quantidade,
    recolheCbsIbsPorFora,
    reducaoSetorialPct,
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
          "Informe o Valor Líquido Base ou o Preço Final Proposto para simular."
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

  useEffect(() => {
    if (statusCarregando) return;
    const timer = setTimeout(() => {
      void executarSimulacao(inputSimulador);
    }, 240);
    return () => clearTimeout(timer);
  }, [executarSimulacao, inputSimulador, statusCarregando]);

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
    }, 200);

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
    setMonofasicoOverride(undefined);
    setMostrarSugestoes(false);
  };

  const handleTrocarTipo = (novoTipo: TipoOperacao) => {
    setTipoOperacao(novoTipo);
    setOpcaoSelecionada(null);
    setMonofasicoOverride(undefined);
    setSugestoesCatalogo([]);
  };

  const handleTrocarCClassTrib = (cltrIdStr: string) => {
    if (!consultaReceita?.opcoes) return;
    const encontrada =
      consultaReceita.opcoes.find((op) => String(op.cltrId) === cltrIdStr) ??
      null;
    setOpcaoSelecionada(encontrada);
    setMonofasicoOverride(undefined);
  };

  const handleCopiarFundamentacao = async () => {
    if (!resultado?.memoriaCalculoTextoFormal) return;
    try {
      await navigator.clipboard.writeText(resultado.memoriaCalculoTextoFormal);
      setCopiadoSei(true);
      setTimeout(() => setCopiadoSei(false), 2200);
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
      cbsPct: over?.cbsReferenciaPct ?? oficial?.cbsReferenciaPct ?? "10.40",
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

  const badgeResultado = resultado ? obterBadgeAlerta(resultado.alerta) : null;
  const monofasicoAtivo =
    monofasicoOverride ??
    Boolean(resultado?.input.opcaoClassificacao?.aliquotaUniformeMonofasica);

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* COLUNA ESQUERDA (5 cols): Parâmetros do Item */}
      <section className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          <div className="mb-4 flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                  Simulador Unitário
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Cálculo instantâneo com redutor Art. 472 e base SQLite RFB.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <BotaoComoUsar tela="simulador" />
              <button
                type="button"
                onClick={() => void executarSimulacao(inputSimulador)}
                disabled={simulando}
                className="h-8 shrink-0 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
              >
                {simulando ? "Calculando..." : "Recalcular"}
              </button>
            </div>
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
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Natureza da Operação
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(["BEM", "SERVICO"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTrocarTipo(t)}
                    className={`h-9 rounded-lg border px-3 font-mono text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      tipoOperacao === t
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {t === "BEM"
                      ? "Mercadoria (NCM · ICMS)"
                      : "Serviço (NBS · ISS)"}
                  </button>
                ))}
              </div>
            </div>

            {/* Código NCM / NBS com Autocomplete */}
            <div className="relative">
              <label
                htmlFor="simulador-ncm-search"
                className="mb-1 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <span>
                  Código {tipoOperacao === "BEM" ? "NCM" : "NBS"} (SQLite RFB)
                </span>
                {buscandoCatalogo && (
                  <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                    Consultando...
                  </span>
                )}
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  id="simulador-ncm-search"
                  type="text"
                  value={codigoNcmNbs}
                  onFocus={() => setMostrarSugestoes(true)}
                  onBlur={() =>
                    setTimeout(() => setMostrarSugestoes(false), 180)
                  }
                  onChange={(e) => {
                    setCodigoNcmNbs(e.target.value);
                    setOpcaoSelecionada(null);
                    setMonofasicoOverride(undefined);
                    setMostrarSugestoes(true);
                  }}
                  placeholder={
                    tipoOperacao === "BEM"
                      ? "Ex: 84713019 ou termo..."
                      : "Ex: 115011000 ou termo..."
                  }
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 pl-9 pr-3 font-mono text-sm tabular-nums text-zinc-950 placeholder:font-sans placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>

              {mostrarSugestoes && sugestoesCatalogo.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-xl border border-zinc-900/[0.10] bg-white p-1 obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
                  {sugestoesCatalogo.map((sug, idx) => (
                    <li key={`${sug.codigo}-${idx}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelecionarSugestao(sug);
                        }}
                        className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs transition-colors duration-150 hover:bg-zinc-100 dark:hover:bg-[#18181B]"
                      >
                        <span className="shrink-0 font-mono font-medium tabular-nums text-blue-600 dark:text-blue-400">
                          {formatarCodigoCatalogo(sug.codigo, sug.tipo)}
                        </span>
                        <span className="line-clamp-2 text-zinc-700 dark:text-zinc-300">
                          {sug.descricao || "Sem descrição"}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Seletor cClassTrib */}
            {opcoesClassificacao.length > 0 && (
              <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-violet-800 dark:text-violet-300">
                    Classificação cClassTrib
                  </span>
                  <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-700 dark:text-violet-300">
                    {consultaReceita?.estado === "MULTIPLAS_REGRAS"
                      ? `${opcoesClassificacao.length} regras`
                      : consultaReceita?.estado ?? "REGRA"}
                  </span>
                </div>

                {opcoesClassificacao.length > 1 ? (
                  <select
                    aria-label="Selecionar cClassTrib"
                    value={String(cClassAtivoId)}
                    onChange={(e) => handleTrocarCClassTrib(e.target.value)}
                    className="h-9 w-full rounded-lg border border-violet-500/25 bg-white px-2.5 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-100"
                  >
                    {opcoesClassificacao.map((op) => (
                      <option key={op.cltrId} value={String(op.cltrId)}>
                        {op.cClassTrib} (CST {op.cst}) · Red.{" "}
                        {formatarPct(op.reducaoCbsPct)} /{" "}
                        {formatarPct(op.reducaoIbsPct)} — {op.descricao}
                      </option>
                    ))}
                  </select>
                ) : (
                  <p className="font-mono text-[11px] tabular-nums text-zinc-700 dark:text-zinc-300">
                    <span className="font-semibold text-violet-700 dark:text-violet-300">
                      {opcoesClassificacao[0].cClassTrib}
                    </span>{" "}
                    (CST {opcoesClassificacao[0].cst}) · Redução{" "}
                    {formatarPct(opcoesClassificacao[0].reducaoCbsPct)} /{" "}
                    {formatarPct(opcoesClassificacao[0].reducaoIbsPct)} —{" "}
                    <span className="font-sans">
                      {opcoesClassificacao[0].fundamentoLegal}
                    </span>
                  </p>
                )}
              </div>
            )}

            {/* Descrição e Quantidade */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="sim-desc"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Descrição
                </label>
                <input
                  id="sim-desc"
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-xs text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>
              <div>
                <label
                  htmlFor="sim-qtd"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Quantidade
                </label>
                <input
                  id="sim-qtd"
                  type="text"
                  inputMode="decimal"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>
            </div>

            {/* Modo de Entrada */}
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Base de Cálculo Unitária
              </label>
              <div className="mb-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModoEntrada("VALOR_LIQUIDO")}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 ${
                    modoEntrada === "VALOR_LIQUIDO"
                      ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                      : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                  }`}
                >
                  Valor Líquido Base
                </button>
                <button
                  type="button"
                  onClick={() => setModoEntrada("PRECO_FINAL")}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 ${
                    modoEntrada === "PRECO_FINAL"
                      ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                      : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                  }`}
                >
                  Preço Final (Reversa)
                </button>
              </div>

              {modoEntrada === "VALOR_LIQUIDO" ? (
                <>
                  <input
                    id="sim-vl-liquido"
                    type="text"
                    inputMode="decimal"
                    aria-label={FIELD_META.valorLiquidoBase.label}
                    value={valorLiquidoBase}
                    onChange={(e) => setValorLiquidoBase(e.target.value)}
                    placeholder="10000.00"
                    className="h-10 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-base font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {FIELD_META.valorLiquidoBase.hint}
                  </p>
                </>
              ) : (
                <>
                  <input
                    id="sim-preco-final"
                    type="text"
                    inputMode="decimal"
                    aria-label={FIELD_META.precoFinalProposto.label}
                    value={precoFinalProposto}
                    onChange={(e) => setPrecoFinalProposto(e.target.value)}
                    placeholder="12500.00"
                    className="h-10 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-base font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500">
                    {FIELD_META.precoFinalProposto.hint}
                  </p>
                </>
              )}
            </div>

            {/* Campos Opcionais */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {[
                {
                  id: "sim-frete",
                  label: FIELD_META.freteEncargos.label,
                  hint: FIELD_META.freteEncargos.hint,
                  val: freteEncargos,
                  set: setFreteEncargos,
                  ph: "0.00",
                },
                {
                  id: "sim-desc-inc",
                  label: FIELD_META.descontoIncondicional.label,
                  hint: FIELD_META.descontoIncondicional.hint,
                  val: descontoIncondicional,
                  set: setDescontoIncondicional,
                  ph: "0.00",
                },
                {
                  id: "sim-ipi",
                  label: FIELD_META.ipi.label,
                  hint: FIELD_META.ipi.hint,
                  val: ipi,
                  set: setIpi,
                  ph: "0.00",
                },
                {
                  id: "sim-is",
                  label: FIELD_META.impostoSeletivo.label,
                  hint: FIELD_META.impostoSeletivo.hint,
                  val: impostoSeletivo,
                  set: setImpostoSeletivo,
                  ph: "0.00",
                },
                {
                  id: "sim-icms-iss",
                  label: FIELD_META.aliquotaIcmsIssPct.label,
                  hint: FIELD_META.aliquotaIcmsIssPct.hint,
                  val: aliquotaIcmsIssPct,
                  set: setAliquotaIcmsIssPct,
                  ph: aliquotaPadraoLabel,
                },
                {
                  id: "sim-red-setorial",
                  label: FIELD_META.reducaoSetorialPct.label,
                  hint: FIELD_META.reducaoSetorialPct.hint,
                  val: reducaoSetorialPct,
                  set: setReducaoSetorialPct,
                  ph: "Via NCM/NBS ou manual",
                },
                {
                  id: "sim-decl-cbs",
                  label: FIELD_META.aliquotaDeclaradaCbsIbsPct.label,
                  hint: FIELD_META.aliquotaDeclaradaCbsIbsPct.hint,
                  val: aliquotaDeclaradaCbsIbsPct,
                  set: setAliquotaDeclaradaCbsIbsPct,
                  ph: "Opcional",
                },
              ].map((campo) => (
                <div key={campo.id} className={campo.id === "sim-decl-cbs" ? "sm:col-span-2" : ""}>
                  <label
                    htmlFor={campo.id}
                    className="mb-1 block text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    {campo.label}
                  </label>
                  <input
                    id={campo.id}
                    type="text"
                    inputMode="decimal"
                    value={campo.val}
                    onChange={(e) => campo.set(e.target.value)}
                    placeholder={campo.ph}
                    className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                  />
                  <p className="mt-0.5 text-[10px] leading-snug text-zinc-500">
                    {campo.hint}
                  </p>
                </div>
              ))}
            </div>

            {/* Switches Regime Compras Gov */}
            <div className="divide-y divide-zinc-900/[0.06] rounded-xl border border-zinc-900/[0.08] bg-zinc-50 px-3.5 dark:divide-white/[0.06] dark:border-white/[0.08] dark:bg-[#18181B]/60">
              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {FIELD_META.recolheCbsIbsPorFora.label}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {FIELD_META.recolheCbsIbsPorFora.hint}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={recolheCbsIbsPorFora}
                  onClick={() => setRecolheCbsIbsPorFora((v) => !v)}
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
                    recolheCbsIbsPorFora
                      ? "bg-blue-600"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                      recolheCbsIbsPorFora ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {FIELD_META.dispensaPresencial.label}
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {FIELD_META.dispensaPresencial.hint}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={dispensaPresencial}
                  onClick={() => setDispensaPresencial((v) => !v)}
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
                    dispensaPresencial
                      ? "bg-amber-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                      dispensaPresencial ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    {FIELD_META.monofasico.label} (Art. 472, II)
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {FIELD_META.monofasico.hint}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={monofasicoAtivo}
                  onClick={() => setMonofasicoOverride(!monofasicoAtivo)}
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
                    monofasicoAtivo
                      ? "bg-amber-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                      monofasicoAtivo ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Pesquisa de Preços 2026 -> 2027 */}
            <div className="rounded-xl border border-amber-500/20 bg-amber-500/[0.05] p-3.5">
              <p className="font-mono text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400">
                {FIELD_META.pesquisaPrecos2026.label}
              </p>
              <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                {FIELD_META.pesquisaPrecos2026.hint}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                <div>
                  <label
                    htmlFor="sim-ref-2026"
                    className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400"
                  >
                    Preço Ref. 2026 (R$)
                  </label>
                  <input
                    id="sim-ref-2026"
                    type="text"
                    inputMode="decimal"
                    value={precoReferencia2026}
                    onChange={(e) => setPrecoReferencia2026(e.target.value)}
                    placeholder="Opcional"
                    className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums dark:border-white/[0.08] dark:bg-[#18181B]"
                  />
                </div>
                <div>
                  <label
                    htmlFor="sim-pis-cofins"
                    className="mb-1 block text-[11px] text-zinc-600 dark:text-zinc-400"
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
                    className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums dark:border-white/[0.08] dark:bg-[#18181B]"
                  />
                </div>
              </div>
            </div>
          </form>
        </div>
      </section>

      {/* COLUNA DIREITA (7 cols sticky): Resultado em Tempo Real */}
      <section className="space-y-4 lg:sticky lg:top-20 lg:col-span-7 lg:self-start">
        {erroSimulacao && (
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-400">
            {erroSimulacao}
          </div>
        )}

        {resultado && comparativoRedutor && comparativoIvaBase && badgeResultado ? (
          <>
            {/* Resumo Executivo */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="max-w-lg">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${badgeResultado.classe}`}
                    >
                      {badgeResultado.rotulo}
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      {configSessao.anoFiscal} · {configSessao.uf} ·{" "}
                      {resultado.aplicaRedutorGov
                        ? `Redutor ${formatarPct(paramAnoAtual.redutorGovPct)}`
                        : "Redutor Bloqueado"}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-zinc-900 dark:text-zinc-100">
                    {resultado.mensagemDiagnostico}
                  </p>
                  {resultado.motivoBloqueioRedutor && (
                    <p className="mt-1 text-xs text-amber-700 dark:text-amber-400">
                      Bloqueio: {resultado.motivoBloqueioRedutor}
                    </p>
                  )}
                </div>

                <div className="text-right">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                    Preço Total Auditado
                  </span>
                  <p className="font-mono text-2xl font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                    {formatarMoedaBRL(resultado.cenarioAtivo.precoTotalAuditado)}
                  </p>
                  <span className="font-mono text-xs tabular-nums text-zinc-500">
                    Unitário{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.precoUnitarioAuditado
                    )}
                  </span>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-900/[0.08] pt-4 text-xs dark:border-white/[0.08] sm:grid-cols-4">
                <div>
                  <span className="text-zinc-500">Valor Líquido Base</span>
                  <p className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.valorLiquidoAuditado
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-zinc-500">Base ICMS/ISS</span>
                  <p className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.baseCalculoIcmsIss
                    )}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-zinc-500">
                    ICMS/ISS (
                    {formatarPct(
                      resultado.cenarioAtivo.aliquotaIcmsIssAplicadaPct
                    )}
                    )
                  </span>
                  <p className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(resultado.cenarioAtivo.valorIcmsIss)}
                  </p>
                </div>
                <div>
                  <span className="text-zinc-500">Base CBS/IBS</span>
                  <p className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.baseCalculoCbsIbs
                    )}
                  </p>
                </div>
              </div>
            </div>

            {/* Com Redutor vs Sem Redutor */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Redutor Gov. ({formatarPct(paramAnoAtual.redutorGovPct)}) vs.
                  Custo sem Redutor
                </h3>
                <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                  Economia {formatarMoedaBRL(comparativoRedutor.economiaReais)}{" "}
                  ({formatarPct(comparativoRedutor.economiaPct)})
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-blue-500/30 bg-blue-500/[0.07] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-blue-800 dark:text-blue-300">
                      Com Redutor Gov.
                    </span>
                    <span className="font-mono text-xs font-medium tabular-nums text-blue-700 dark:text-blue-400">
                      {formatarPct(comparativoRedutor.aliqComRedutor)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {formatarMoedaBRL(comparativoRedutor.totalComRedutor)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-400">
                    CBS{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.demonstrativoGov.vCbsEfetivo
                    )}{" "}
                    · IBS{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.demonstrativoGov.vIbsTotalEfetivo
                    )}
                  </p>
                </div>

                <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Sem Redutor (Cheia)
                    </span>
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      {formatarPct(comparativoRedutor.aliqSemRedutor)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                    {formatarMoedaBRL(comparativoRedutor.totalSemRedutor)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
                    CBS{" "}
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.demonstrativoGov.vCbsSemRedutor
                    )}{" "}
                    · IBS{" "}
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

            {/* Cenário A vs Cenário B */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Cenário A (Conservador) vs. Cenário B (IVA na Base)
                </h3>
                <span className="font-mono text-xs tabular-nums text-zinc-500">
                  Impacto:{" "}
                  <strong className="text-amber-600 dark:text-amber-400">
                    {formatarMoedaBRL(comparativoIvaBase.diferencaReais)} (
                    {formatarPct(comparativoIvaBase.variacaoPct)})
                  </strong>
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {[
                  {
                    titulo: "Cenário A · Conservador",
                    cenario: comparativoIvaBase.cenarioSemIva,
                    ativo: !configSessao.ivaNaBaseIcmsIss,
                  },
                  {
                    titulo: "Cenário B · IVA na Base",
                    cenario: comparativoIvaBase.cenarioComIva,
                    ativo: configSessao.ivaNaBaseIcmsIss,
                  },
                ].map((c) => (
                  <div
                    key={c.titulo}
                    className={`rounded-lg border p-3.5 transition-colors duration-150 ${
                      c.ativo
                        ? "border-blue-500/40 bg-blue-500/[0.07]"
                        : "border-zinc-900/[0.08] bg-zinc-50 dark:border-white/[0.08] dark:bg-[#18181B]"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200">
                        {c.titulo}
                      </span>
                      {c.ativo && (
                        <span className="rounded-full border border-blue-500/30 bg-blue-500/12 px-2 py-0.5 font-mono text-[10px] font-medium text-blue-700 dark:text-blue-300">
                          ATIVO
                        </span>
                      )}
                    </div>
                    <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {formatarMoedaBRL(c.cenario.precoTotalAuditado)}
                    </p>
                    <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
                      ICMS/ISS {formatarMoedaBRL(c.cenario.valorIcmsIss)} ·
                      Unit. {formatarMoedaBRL(c.cenario.precoUnitarioAuditado)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Projeção 2026 -> 2027 */}
            {resultado.projecao2026_2027 && (
              <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.06] p-4">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400">
                  Projeção Pesquisa de Preços 2026 → 2027
                </h3>
                <div className="mt-2 grid grid-cols-2 gap-3 font-mono text-xs tabular-nums sm:grid-cols-4">
                  <div>
                    <span className="text-zinc-500">Preço 2026</span>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(
                        resultado.projecao2026_2027.preco2026Informado
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Líquido Exp.</span>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(
                        resultado.projecao2026_2027.valorLiquido2026Expurgado
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Projetado 2027</span>
                    <p className="font-semibold text-blue-700 dark:text-blue-400">
                      {formatarMoedaBRL(
                        resultado.projecao2026_2027.preco2027ProjetadoComRedutor
                      )}
                    </p>
                  </div>
                  <div>
                    <span className="text-zinc-500">Variação</span>
                    <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                      {formatarPct(resultado.projecao2026_2027.variacaoPct)}
                    </p>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                  {resultado.projecao2026_2027.avisoNaoCumulatividade}
                </p>
              </div>
            )}

            {/* Memória de Cálculo Copiável */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                  Memória de Cálculo &amp; Parecer SEI/ETP
                </h3>
                <button
                  type="button"
                  onClick={() => void handleCopiarFundamentacao()}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    copiadoSei
                      ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                      : "bg-blue-600 text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] hover:bg-blue-500"
                  }`}
                >
                  {copiadoSei ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Copiado ✓</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copiar memória</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-3 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-4 font-mono text-[11px] tabular-nums text-zinc-700 dark:border-white/[0.08] dark:bg-[#09090B] dark:text-zinc-300">
                <ol className="space-y-1">
                  {resultado.equacoesPassoAPasso.map((eq, i) => (
                    <li key={i} className="leading-relaxed">
                      <span className="mr-2 text-zinc-500">{i + 1}.</span>
                      {eq}
                    </li>
                  ))}
                </ol>

                <details className="border-t border-zinc-900/[0.08] pt-2.5 dark:border-white/[0.08]">
                  <summary className="cursor-pointer font-sans text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                    Visualizar texto formal completo (SEI / ETP)
                  </summary>
                  <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {resultado.memoriaCalculoTextoFormal}
                  </pre>
                </details>
              </div>
            </div>
          </>
        ) : (
          <div className="space-y-3 rounded-xl border border-zinc-900/[0.08] bg-white p-6 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            {simulando || statusCarregando ? (
              <>
                <div className="h-6 w-48 animate-pulse rounded bg-zinc-100 dark:bg-[#18181B]" />
                <div className="h-20 animate-pulse rounded-lg bg-zinc-100 dark:bg-[#18181B]" />
                <div className="h-28 animate-pulse rounded-lg bg-zinc-100 dark:bg-[#18181B]" />
              </>
            ) : (
              <p className="text-center text-xs text-zinc-500">
                Preencha os parâmetros ao lado para visualizar a projeção
                financeira.
              </p>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
