"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  Copy,
  Plus,
  Scale,
  Search,
  Trash2,
  Trophy,
} from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  extrairSugestoesCatalogo,
  type CatalogoItemSugestao,
  type SimularApiResponse,
} from "@/components/simulador/painel-simulador";
import {
  formatarCodigoCatalogo,
  obterBadgeAlerta,
} from "@/components/ui/fiscal-badge";
import { CampoCnpj } from "@/components/ui/campo-cnpj";
import { BotaoComoUsar } from "@/components/ui/guia-tela";
import {
  tentarConverterDecimal,
  ZERO,
} from "@/lib/fiscal/arredondamento";
import {
  equalizarPropostas,
  type ResultadoEqualizacao,
} from "@/lib/fiscal/equalizador";
import type {
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
  ResultadoAuditoriaItem,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

type ModoValorFornecedor = "VALOR_LIQUIDO" | "PRECO_FINAL";

interface FornecedorCardState {
  id: string;
  nome: string;
  recolheCbsIbsPorFora: boolean;
  valorPrincipal: string;
  valorLiquidoConferencia: string;
}

function normalizarDecimalPositivo(
  valor: string,
  permitirZero = false
): string | undefined {
  const conv = tentarConverterDecimal(valor);
  if (!conv.presente || !conv.valido || !conv.valor) return undefined;
  if (permitirZero ? conv.valor.lt(ZERO) : conv.valor.lte(ZERO)) {
    return undefined;
  }
  return conv.valor.toString();
}

function criarFornecedoresIniciais(): FornecedorCardState[] {
  return [
    {
      id: "forn-1",
      nome: "Licitante A (Regime Regular)",
      recolheCbsIbsPorFora: true,
      valorPrincipal: "1000,00",
      valorLiquidoConferencia: "1000,00",
    },
    {
      id: "forn-2",
      nome: "Licitante B (Simples DAS)",
      recolheCbsIbsPorFora: false,
      valorPrincipal: "1250,00",
      valorLiquidoConferencia: "1250,00",
    },
  ];
}

export function PainelEqualizador() {
  const {
    configSessao,
    atualizarConfigSessao,
    statusCarregando,
    equalizadorDraft,
  } = useAuditor();

  const [descricaoItem, setDescricaoItem] = useState("Equipamento de Informática");
  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>("BEM");
  const [codigoNcmNbs, setCodigoNcmNbs] = useState("84713019");
  const [aliquotaIcmsIss, setAliquotaIcmsIss] = useState(configSessao.icmsPct);
  const [icmsIssEditadoManual, setIcmsIssEditadoManual] = useState(false);
  const [quantidade, setQuantidade] = useState("1");
  const [dispensaPresencial, setDispensaPresencial] = useState(false);
  const [monofasico, setMonofasico] = useState(false);
  const [modoValor, setModoValor] =
    useState<ModoValorFornecedor>("VALOR_LIQUIDO");

  const [opcaoSelecionada, setOpcaoSelecionada] =
    useState<OpcaoClassificacaoFiscal | null>(null);
  const [consultaReceita, setConsultaReceita] =
    useState<ResultadoConsultaReceita | null>(null);

  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemSugestao[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);

  const [fornecedores, setFornecedores] = useState<FornecedorCardState[]>(
    criarFornecedoresIniciais
  );
  const [equalizacao, setEqualizacao] = useState<ResultadoEqualizacao | null>(
    null
  );
  const [calculando, setCalculando] = useState(false);
  const [erroEqualizador, setErroEqualizador] = useState<string | null>(null);
  const [copiadoQuadro, setCopiadoQuadro] = useState(false);

  const reqSeqRef = useRef(0);
  const nextFornecedorNumRef = useRef(3);
  const lastDraftVersionRef = useRef(0);

  // Recebe contexto vindo de "Consulta Rápida -> Enviar para Equalizador"
  useEffect(() => {
    if (!equalizadorDraft) return;
    if (equalizadorDraft.version === lastDraftVersionRef.current) return;
    lastDraftVersionRef.current = equalizadorDraft.version;

    setTipoOperacao(equalizadorDraft.tipoOperacao);
    setCodigoNcmNbs(equalizadorDraft.codigoNcmNbs ?? "");
    setDescricaoItem(equalizadorDraft.descricao ?? "");
    if (equalizadorDraft.aliquotaIcmsIssPct !== undefined) {
      setAliquotaIcmsIss(equalizadorDraft.aliquotaIcmsIssPct);
      setIcmsIssEditadoManual(true);
    }
    setDispensaPresencial(Boolean(equalizadorDraft.dispensaPresencial));
    setMonofasico(Boolean(equalizadorDraft.monofasico));
    setOpcaoSelecionada(equalizadorDraft.opcaoClassificacao ?? null);
    setConsultaReceita(equalizadorDraft.consultaReceita ?? null);

    if (equalizadorDraft.fornecedorInicial) {
      const fi = equalizadorDraft.fornecedorInicial;
      setModoValor(fi.modoEntrada);
      const valorInicial =
        fi.modoEntrada === "PRECO_FINAL"
          ? fi.precoFinalProposto ?? ""
          : fi.valorLiquidoBase ?? "";

      setFornecedores([
        {
          id: "forn-1",
          nome: fi.recolheCbsIbsPorFora
            ? "Licitante A (Regime Regular)"
            : "Licitante A (Simples DAS)",
          recolheCbsIbsPorFora: fi.recolheCbsIbsPorFora,
          valorPrincipal: valorInicial,
          valorLiquidoConferencia: fi.valorLiquidoBase ?? "",
        },
        {
          id: "forn-2",
          nome: !fi.recolheCbsIbsPorFora
            ? "Licitante B (Regime Regular)"
            : "Licitante B (Simples DAS)",
          recolheCbsIbsPorFora: !fi.recolheCbsIbsPorFora,
          valorPrincipal: "",
          valorLiquidoConferencia: "",
        },
      ]);
    }
  }, [equalizadorDraft]);

  // Atualiza alíquota padrão se ainda não editada manualmente
  useEffect(() => {
    if (icmsIssEditadoManual) return;
    setAliquotaIcmsIss(
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct
    );
  }, [
    configSessao.icmsPct,
    configSessao.issPct,
    icmsIssEditadoManual,
    tipoOperacao,
  ]);

  // Busca NCM/NBS no catálogo (debounce 150ms)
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
    }, 150);

    return () => {
      ativo = false;
      clearTimeout(timer);
    };
  }, [codigoNcmNbs, tipoOperacao]);

  const executarEqualizacao = useCallback(async () => {
    const qtdNormalizada = normalizarDecimalPositivo(quantidade, false);
    if (!qtdNormalizada) {
      setEqualizacao(null);
      setErroEqualizador("Informe uma quantidade maior que zero.");
      return;
    }

    const aliqPadraoNormalizada =
      normalizarDecimalPositivo(aliquotaIcmsIss, true) ?? "0";

    const entradasValidas: Array<{
      card: FornecedorCardState;
      input: InputCalculoItem;
    }> = [];

    for (const card of fornecedores) {
      const principal = normalizarDecimalPositivo(card.valorPrincipal, false);
      if (!principal) continue;

      const liqConf =
        modoValor === "PRECO_FINAL"
          ? normalizarDecimalPositivo(card.valorLiquidoConferencia, false)
          : undefined;

      entradasValidas.push({
        card,
        input: {
          id: card.id,
          numeroItem: "EQ-01",
          descricao: descricaoItem.trim() || "Item em Disputa",
          codigoNcmNbs: codigoNcmNbs.trim() || undefined,
          tipoOperacao,
          quantidade: "1",
          recolheCbsIbsPorFora: card.recolheCbsIbsPorFora,
          dispensaPresencial,
          monofasico,
          valorLiquidoBase: modoValor === "VALOR_LIQUIDO" ? principal : liqConf,
          precoFinalProposto: modoValor === "PRECO_FINAL" ? principal : undefined,
          aliquotaIcmsIssPct: card.recolheCbsIbsPorFora
            ? aliqPadraoNormalizada
            : "0",
          opcaoClassificacao: opcaoSelecionada,
        },
      });
    }

    if (entradasValidas.length < 2) {
      setEqualizacao(null);
      setErroEqualizador(
        "Preencha valores válidos maiores que zero em pelo menos 2 fornecedores para comparar."
      );
      return;
    }

    const seq = ++reqSeqRef.current;
    setCalculando(true);
    setErroEqualizador(null);

    try {
      const respostas = await Promise.all(
        entradasValidas.map(async ({ card, input }) => {
          const res = await fetch("/api/simular", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ input, configSessao }),
          });
          if (!res.ok) {
            const msg = await res.text();
            throw new Error(msg || `Erro ao simular ${card.nome} (${res.status})`);
          }
          const data = (await res.json()) as SimularApiResponse;
          return {
            id: card.id,
            nome: card.nome,
            resultado: data.resultado,
            consultaReceita: data.consultaReceita,
          };
        })
      );

      if (seq !== reqSeqRef.current) return;

      const consultaEncontrada = respostas.find((r) => r.consultaReceita)?.consultaReceita;
      if (consultaEncontrada) {
        setConsultaReceita(consultaEncontrada);
      }

      const resultadoEq = equalizarPropostas(
        respostas.map((r) => ({
          id: r.id,
          nome: r.nome,
          resultado: r.resultado,
        })),
        qtdNormalizada,
        {
          descricaoItem: descricaoItem.trim() || undefined,
          codigoNcmNbs: codigoNcmNbs.trim() || undefined,
          anoFiscal: configSessao.anoFiscal,
          uf: configSessao.uf,
          ivaNaBaseIcmsIss: configSessao.ivaNaBaseIcmsIss,
        }
      );

      setEqualizacao(resultadoEq);
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      setErroEqualizador(
        err instanceof Error
          ? err.message
          : "Erro ao processar comparação entre fornecedores."
      );
    } finally {
      if (seq === reqSeqRef.current) {
        setCalculando(false);
      }
    }
  }, [
    aliquotaIcmsIss,
    codigoNcmNbs,
    configSessao,
    descricaoItem,
    dispensaPresencial,
    fornecedores,
    modoValor,
    monofasico,
    opcaoSelecionada,
    quantidade,
    tipoOperacao,
  ]);

  useEffect(() => {
    if (statusCarregando) return;
    const timer = setTimeout(() => {
      void executarEqualizacao();
    }, 200);
    return () => clearTimeout(timer);
  }, [executarEqualizacao, statusCarregando]);

  const handleTrocarTipo = (novoTipo: TipoOperacao) => {
    setTipoOperacao(novoTipo);
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setSugestoesCatalogo([]);
    setIcmsIssEditadoManual(false);
    setAliquotaIcmsIss(
      novoTipo === "BEM" ? configSessao.icmsPct : configSessao.issPct
    );
  };

  const handleSelecionarSugestao = (sug: CatalogoItemSugestao) => {
    setCodigoNcmNbs(sug.codigo);
    if (sug.descricao && !descricaoItem.trim()) {
      setDescricaoItem(sug.descricao);
    }
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setMostrarSugestoes(false);
  };

  const handleAdicionarFornecedor = () => {
    if (fornecedores.length >= 4) return;
    const n = nextFornecedorNumRef.current++;
    const letra = String.fromCharCode(64 + fornecedores.length + 1);
    setFornecedores((prev) => [
      ...prev,
      {
        id: `forn-${n}`,
        nome: `Licitante ${letra}`,
        recolheCbsIbsPorFora: true,
        valorPrincipal: "",
        valorLiquidoConferencia: "",
      },
    ]);
  };

  const handleRemoverFornecedor = (id: string) => {
    if (fornecedores.length <= 2) return;
    setFornecedores((prev) => prev.filter((f) => f.id !== id));
  };

  const atualizarFornecedor = (
    id: string,
    parcial: Partial<FornecedorCardState>
  ) => {
    setFornecedores((prev) =>
      prev.map((f) => (f.id === id ? { ...f, ...parcial } : f))
    );
  };

  const handleCopiarQuadro = async () => {
    if (!equalizacao?.textoAtaMarkdown) return;
    try {
      await navigator.clipboard.writeText(equalizacao.textoAtaMarkdown);
      setCopiadoQuadro(true);
      setTimeout(() => setCopiadoQuadro(false), 2200);
    } catch {
      setCopiadoQuadro(false);
    }
  };

  const opcoesClassificacao = consultaReceita?.opcoes ?? [];
  const cClassAtivoId =
    opcaoSelecionada?.cltrId ?? opcoesClassificacao[0]?.cltrId ?? "";

  const resultadoPorFornecedor = useMemo(() => {
    const mapa = new Map<string, ResultadoAuditoriaItem>();
    if (equalizacao) {
      for (const r of equalizacao.ranking) {
        mapa.set(r.id, r.resultado);
      }
    }
    return mapa;
  }, [equalizacao]);

  return (
    <div className="space-y-5">
      {/* Contexto Comum Compacto */}
      <section className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Scale className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                Equalizador de Propostas
              </h2>
            </div>
            <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
              Compare de 2 a 4 licitantes entre Regime Regular e Simples Nacional pelo custo efetivo real.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <BotaoComoUsar tela="equalizador" />
            <div className="flex items-center gap-2 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 py-1.5 dark:border-white/[0.08] dark:bg-[#18181B]">
              <span className="text-xs text-zinc-600 dark:text-zinc-400">
                IVA na base ({configSessao.anoFiscal}/{configSessao.uf})
              </span>
              <button
                type="button"
                role="switch"
                aria-label="Alternar IVA na base de ICMS/ISS"
                aria-checked={configSessao.ivaNaBaseIcmsIss}
                onClick={() =>
                  atualizarConfigSessao({
                    ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss,
                  })
                }
                className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  configSessao.ivaNaBaseIcmsIss
                    ? "bg-blue-600"
                    : "bg-zinc-300 dark:bg-zinc-700"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                    configSessao.ivaNaBaseIcmsIss
                      ? "translate-x-4"
                      : "translate-x-0"
                  }`}
                />
              </button>
            </div>
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executarEqualizacao();
          }}
          className="space-y-3.5"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            {/* Descrição */}
            <div className="md:col-span-4">
              <label
                htmlFor="eq-descricao"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Descrição do Item (opcional)
              </label>
              <input
                id="eq-descricao"
                type="text"
                value={descricaoItem}
                onChange={(e) => setDescricaoItem(e.target.value)}
                placeholder="Ex: Item 01 - Notebook corporativo"
                className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-xs text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
            </div>

            {/* Mercadoria | Serviço */}
            <div className="md:col-span-2">
              <span className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Natureza
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(["BEM", "SERVICO"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTrocarTipo(t)}
                    className={`h-9 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      tipoOperacao === t
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                    }`}
                  >
                    {t === "BEM" ? "Merc." : "Serv."}
                  </button>
                ))}
              </div>
            </div>

            {/* Busca NCM/NBS */}
            <div className="relative md:col-span-3">
              <label
                htmlFor="eq-ncm"
                className="mb-1 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                <span>{tipoOperacao === "BEM" ? "NCM" : "NBS"}</span>
                {buscandoCatalogo && (
                  <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                    Buscando...
                  </span>
                )}
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  id="eq-ncm"
                  type="text"
                  value={codigoNcmNbs}
                  onFocus={() => setMostrarSugestoes(true)}
                  onBlur={() =>
                    setTimeout(() => setMostrarSugestoes(false), 180)
                  }
                  onChange={(e) => {
                    setCodigoNcmNbs(e.target.value);
                    setOpcaoSelecionada(null);
                    setConsultaReceita(null);
                    setMostrarSugestoes(true);
                  }}
                  placeholder="Código ou termo..."
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 pl-8 pr-2.5 font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>

              {mostrarSugestoes && sugestoesCatalogo.length > 0 && (
                <ul className="absolute z-20 mt-1 max-h-52 w-full overflow-y-auto rounded-xl border border-zinc-900/[0.10] bg-white p-1 obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
                  {sugestoesCatalogo.map((sug, idx) => (
                    <li key={`${sug.codigo}-${idx}`}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          handleSelecionarSugestao(sug);
                        }}
                        className="flex w-full items-start gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-zinc-100 dark:hover:bg-[#18181B]"
                      >
                        <span className="shrink-0 font-mono font-medium text-blue-600 dark:text-blue-400">
                          {formatarCodigoCatalogo(sug.codigo, sug.tipo)}
                        </span>
                        <span className="line-clamp-2 text-zinc-700 dark:text-zinc-300">
                          {sug.descricao}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* ICMS/ISS Padrão */}
            <div className="md:col-span-2">
              <label
                htmlFor="eq-icms-iss"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                {tipoOperacao === "BEM" ? "ICMS Padrão (%)" : "ISS Padrão (%)"}
              </label>
              <input
                id="eq-icms-iss"
                type="text"
                inputMode="decimal"
                value={aliquotaIcmsIss}
                onChange={(e) => {
                  setIcmsIssEditadoManual(true);
                  setAliquotaIcmsIss(e.target.value);
                }}
                className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
            </div>

            {/* Quantidade */}
            <div className="md:col-span-1">
              <label
                htmlFor="eq-qtd"
                className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
              >
                Qtd.
              </label>
              <input
                id="eq-qtd"
                type="text"
                inputMode="decimal"
                value={quantidade}
                onChange={(e) => setQuantidade(e.target.value)}
                className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
            </div>
          </div>

          {opcoesClassificacao.length > 1 && (
            <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-3">
              <div className="mb-1 flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-violet-800 dark:text-violet-300">
                  Enquadramento Tributário (Múltiplas Regras RFB)
                </span>
                <span className="font-mono text-[10px] text-violet-700 dark:text-violet-300">
                  {opcoesClassificacao.length} opções
                </span>
              </div>
              <select
                aria-label="Selecionar classificação tributária"
                value={String(cClassAtivoId)}
                onChange={(e) => {
                  const found =
                    opcoesClassificacao.find(
                      (op) => String(op.cltrId) === e.target.value
                    ) ?? null;
                  setOpcaoSelecionada(found);
                }}
                className="h-8 w-full rounded-lg border border-violet-500/25 bg-white px-2.5 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-100"
              >
                {opcoesClassificacao.map((op) => (
                  <option key={op.cltrId} value={String(op.cltrId)}>
                    {op.cClassTrib} (CST {op.cst}) · Red.{" "}
                    {formatarPct(op.reducaoCbsPct)} /{" "}
                    {formatarPct(op.reducaoIbsPct)} — {op.descricao}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Modo de Entrada + Travas Art. 472 */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-900/[0.06] pt-3 dark:border-white/[0.06]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                Base das propostas:
              </span>
              <div className="inline-flex rounded-lg border border-zinc-900/[0.08] bg-zinc-50 p-0.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                <button
                  type="button"
                  onClick={() => setModoValor("VALOR_LIQUIDO")}
                  className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
                    modoValor === "VALOR_LIQUIDO"
                      ? "bg-blue-600 text-white"
                      : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  Valor Líquido
                </button>
                <button
                  type="button"
                  onClick={() => setModoValor("PRECO_FINAL")}
                  className={`h-7 rounded-md px-2.5 text-xs font-medium transition-colors ${
                    modoValor === "PRECO_FINAL"
                      ? "bg-blue-600 text-white"
                      : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
                  }`}
                >
                  Valor Proposto Final
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={dispensaPresencial}
                  onChange={(e) => setDispensaPresencial(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-[#111113]"
                />
                <span>Dispensa Presencial (Art. 472, I)</span>
              </label>

              <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={monofasico}
                  onChange={(e) => setMonofasico(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-[#111113]"
                />
                <span>Monofásico / Combustível (Art. 472, II)</span>
              </label>

              <button
                type="submit"
                disabled={calculando}
                className="h-8 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
              >
                {calculando ? "Comparando..." : "Comparar"}
              </button>
            </div>
          </div>
        </form>
      </section>

      {/* Cards de Fornecedores (2 a 4) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-medium uppercase tracking-wider text-zinc-500">
            Propostas dos Licitantes ({fornecedores.length}/4)
          </h3>
          {fornecedores.length < 4 && (
            <button
              type="button"
              onClick={handleAdicionarFornecedor}
              className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-white px-3 text-xs font-medium text-zinc-800 transition-colors hover:border-blue-500/40 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-200 dark:hover:text-blue-400"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar fornecedor</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {fornecedores.map((card, idx) => {
            const resForn = resultadoPorFornecedor.get(card.id);
            const badge = resForn ? obterBadgeAlerta(resForn.alerta) : null;

            return (
              <div
                key={card.id}
                className="flex flex-col justify-between rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      aria-label={`Nome do fornecedor ${idx + 1}`}
                      value={card.nome}
                      onChange={(e) =>
                        atualizarFornecedor(card.id, { nome: e.target.value })
                      }
                      className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 text-xs font-medium text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                    />
                    {fornecedores.length > 2 && (
                      <button
                        type="button"
                        onClick={() => handleRemoverFornecedor(card.id)}
                        aria-label={`Remover ${card.nome}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-900/[0.08] text-zinc-500 transition-colors hover:border-rose-500/30 hover:text-rose-500 dark:border-white/[0.08]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  <CampoCnpj
                    modo="compacto"
                    ufSessao={configSessao.uf}
                    onResultado={(dados) => {
                      const patch: Partial<FornecedorCardState> = {
                        nome: dados.nomeFantasia || dados.razaoSocial,
                      };
                      if (dados.regime2027 === "SIMPLES_DAS") {
                        patch.recolheCbsIbsPorFora = false;
                      } else if (dados.regime2027 === "REGULAR") {
                        patch.recolheCbsIbsPorFora = true;
                      }
                      atualizarFornecedor(card.id, patch);
                    }}
                  />

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        atualizarFornecedor(card.id, {
                          recolheCbsIbsPorFora: true,
                        })
                      }
                      className={`h-7 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                        card.recolheCbsIbsPorFora
                          ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                          : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                      }`}
                    >
                      Regular / Híbrido
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        atualizarFornecedor(card.id, {
                          recolheCbsIbsPorFora: false,
                        })
                      }
                      className={`h-7 rounded-md border px-2 text-[11px] font-medium transition-colors ${
                        !card.recolheCbsIbsPorFora
                          ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                          : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                      }`}
                    >
                      Simples DAS / MEI
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor={`eq-val-${card.id}`}
                      className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      {modoValor === "VALOR_LIQUIDO"
                        ? "Valor Líquido Unitário (R$)"
                        : "Valor Proposto Final Unit. (R$)"}
                    </label>
                    <input
                      id={`eq-val-${card.id}`}
                      type="text"
                      inputMode="decimal"
                      value={card.valorPrincipal}
                      onChange={(e) =>
                        atualizarFornecedor(card.id, {
                          valorPrincipal: e.target.value,
                        })
                      }
                      placeholder="0,00"
                      className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-sm font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                    />
                  </div>

                  {modoValor === "PRECO_FINAL" && (
                    <div>
                      <label
                        htmlFor={`eq-liq-${card.id}`}
                        className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                      >
                        Base Líquida p/ Conferência (opcional)
                      </label>
                      <input
                        id={`eq-liq-${card.id}`}
                        type="text"
                        inputMode="decimal"
                        value={card.valorLiquidoConferencia}
                        onChange={(e) =>
                          atualizarFornecedor(card.id, {
                            valorLiquidoConferencia: e.target.value,
                          })
                        }
                        placeholder="Para detectar redutor esquecido"
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                      />
                    </div>
                  )}
                </div>

                {resForn && badge && (
                  <div className="mt-3 flex items-center justify-between border-t border-zinc-900/[0.06] pt-2.5 dark:border-white/[0.06]">
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${badge.classe}`}
                    >
                      {badge.rotulo}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(resForn.cenarioAtivo.precoUnitarioAuditado)}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {erroEqualizador && (
        <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-400">
          {erroEqualizador}
        </div>
      )}

      {/* Quadro de Ranking e Virada */}
      {equalizacao && (
        <section className="space-y-4">
          {equalizacao.viradaRedutor && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[0.08] p-4">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-1 text-xs">
                <p className="font-semibold text-amber-900 dark:text-amber-300">
                  Alerta de Virada de Ranking (Redutor de 39,7% não aplicado)
                </p>
                <p className="text-amber-800 dark:text-amber-200/90">
                  <strong>{equalizacao.viradaRedutor.fornecedorNome}</strong>{" "}
                  ({equalizacao.viradaRedutor.posicaoAtual}º colocado nominal com{" "}
                  <span className="font-mono tabular-nums">
                    {formatarMoedaBRL(equalizacao.viradaRedutor.custoTotalAtual)}
                  </span>
                  ) esqueceu o redutor de compras governamentais (LC nº 214/2025, art. 472).
                  Após readequação para{" "}
                  <span className="font-mono font-semibold tabular-nums">
                    {formatarMoedaBRL(
                      equalizacao.viradaRedutor.custoTotalReadequado
                    )}
                  </span>
                  , assume a <strong>1ª colocação</strong> gerando economia adicional de{" "}
                  <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {formatarMoedaBRL(
                      equalizacao.viradaRedutor.economiaAdicionalTotalReais
                    )}{" "}
                    ({formatarPct(equalizacao.viradaRedutor.economiaAdicionalPct)})
                  </span>{" "}
                  frente a {equalizacao.viradaRedutor.liderAtualNome}.
                </p>
              </div>
            </div>
          )}

          {equalizacao.houveEmpateNoPrimeiro && (
            <div className="rounded-xl border border-blue-500/30 bg-blue-500/[0.07] px-4 py-3 text-xs text-blue-800 dark:text-blue-300">
              Empate técnico identificado no 1º lugar. Recomenda-se aplicar os critérios de desempate previstos no art. 60 da Lei nº 14.133/2021.
            </div>
          )}

          <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  Quadro Comparativo de Custo Efetivo
                </h3>
                <p className="text-xs text-zinc-500">
                  Ordenação crescente para {equalizacao.quantidade} un. no cenário ativo ({configSessao.ivaNaBaseIcmsIss ? "IVA na base" : "Conservador"}).
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleCopiarQuadro()}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  copiadoQuadro
                    ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-blue-600 text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] hover:bg-blue-500"
                }`}
              >
                {copiadoQuadro ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Quadro copiado</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar quadro comparativo</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-2.5">
              {equalizacao.ranking.map((item) => {
                const badge = obterBadgeAlerta(item.resultado.alerta);
                const primeiro = item.posicao === 1;

                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      primeiro
                        ? "border-emerald-500/30 bg-emerald-500/[0.05]"
                        : item.passariaAPrimeiroComRedutor
                          ? "border-amber-500/30 bg-amber-500/[0.05]"
                          : "border-zinc-900/[0.08] bg-zinc-50 dark:border-white/[0.08] dark:bg-[#18181B]"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${
                          primeiro
                            ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                            : "border-zinc-900/[0.10] bg-white text-zinc-700 dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-300"
                        }`}
                      >
                        {primeiro && <Trophy className="h-3 w-3" />}
                        {primeiro
                          ? item.empatadoComPrimeiro && equalizacao.houveEmpateNoPrimeiro
                            ? "1º Empate"
                            : "1º Menor Custo"
                          : `${item.posicao}º (+${formatarMoedaBRL(item.deltaTotalReais)} | +${formatarPct(item.deltaPercentual)})`}
                      </span>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="truncate text-sm font-medium text-zinc-950 dark:text-zinc-50">
                            {item.nome}
                          </span>
                          <span
                            className={`inline-flex rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${badge.classe}`}
                          >
                            {badge.rotulo}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-zinc-500">
                          {item.recolheCbsIbsPorFora
                            ? "Regime Regular / Híbrido (CBS/IBS por fora)"
                            : "Simples Nacional (DAS / MEI)"}
                          {item.passariaAPrimeiroComRedutor &&
                            ` · Readequado p/ ${formatarMoedaBRL(item.custoTotalAuditado)} assumiria o 1º lugar`}
                        </p>
                      </div>
                    </div>

                    <div className="text-right font-mono tabular-nums">
                      <p className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                        {formatarMoedaBRL(item.custoTotalEfetivo)}
                      </p>
                      <p className="text-[11px] text-zinc-500">
                        Unit. {formatarMoedaBRL(item.custoUnitarioEfetivo)}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
