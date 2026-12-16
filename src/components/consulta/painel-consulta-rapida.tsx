"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, Check, Copy, RotateCcw, Search, Zap } from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  calcularTotaisCbsIbs,
  extrairSugestoesCatalogo,
  type CatalogoItemSugestao,
  type SimularApiResponse,
} from "@/components/simulador/painel-simulador";
import {
  formatarCodigoCatalogo,
  obterBadgeAlerta,
} from "@/components/ui/fiscal-badge";
import { BotaoComoUsar } from "@/components/ui/guia-tela";
import {
  d,
  fmt2,
  tentarConverterDecimal,
  ZERO,
} from "@/lib/fiscal/arredondamento";
import type {
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
  ResultadoAuditoriaItem,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

type ModoConsulta = "CONFERIR" | "TETO";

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

function gerarJustificativaChatPregao(params: {
  modo: ModoConsulta;
  resultado: ResultadoAuditoriaItem;
  anoFiscal: number;
  uf: string;
}): string {
  const { modo, resultado, anoFiscal, uf } = params;
  const cen = resultado.cenarioAtivo;
  const { aliqComRedutor } = calcularTotaisCbsIbs(cen);
  const codigo = resultado.input.codigoNcmNbs?.trim();
  const refCodigo = codigo
    ? `${resultado.input.tipoOperacao === "BEM" ? "NCM" : "NBS"} ${codigo}`
    : resultado.input.tipoOperacao === "BEM"
      ? "mercadoria"
      : "serviço";
  const regimeTxt = resultado.input.recolheCbsIbsPorFora
    ? "Regime Regular / Simples Híbrido (CBS/IBS por fora)"
    : "Simples Nacional (DAS/MEI)";
  const redutorTxt = resultado.aplicaRedutorGov
    ? "com aplicação do redutor de 39,7% nas compras governamentais (LC nº 214/2025, art. 472, e Resolução do Senado nº 61/2026)"
    : `sem aplicação do redutor de compras governamentais (${resultado.motivoBloqueioRedutor ?? "LC nº 214/2025, art. 472"})`;

  if (modo === "TETO") {
    const precoSemRedutor = fmt2(
      d(cen.precoTotalAuditado).plus(d(cen.demonstrativoGov.economiaRedutorGov))
    );
    return `Conferência de preço teto (${anoFiscal}/${uf}, ${refCodigo}, ${regimeTxt}): a partir do valor líquido de ${formatarMoedaBRL(cen.valorLiquidoAuditado)}, incluindo ICMS/ISS por dentro de ${formatarMoedaBRL(cen.valorIcmsIss)} (${formatarPct(cen.aliquotaIcmsIssAplicadaPct)}) e CBS/IBS efetivo de ${formatarPct(aliqComRedutor)} ${redutorTxt}, o valor máximo auditado é ${formatarMoedaBRL(cen.precoTotalAuditado)} (economia de ${formatarMoedaBRL(cen.demonstrativoGov.economiaRedutorGov)} frente ao preço cheio de ${formatarMoedaBRL(precoSemRedutor)}).`;
  }

  const diffAbs = fmt2(d(cen.diferencaTotalReais).abs());
  const direcao = d(cen.diferencaTotalReais).isNegative() ? "abaixo" : "acima";
  const situacaoTxt =
    resultado.alerta === "OK"
      ? `proposta aceita por estar aderente ao valor auditado de ${formatarMoedaBRL(cen.precoTotalAuditado)}`
      : `${resultado.mensagemDiagnostico.replace(/\.$/, "")}, apresentando diferença de ${formatarMoedaBRL(diffAbs)} (${formatarPct(cen.diferencaPercentual)}) ${direcao} do valor auditado de ${formatarMoedaBRL(cen.precoTotalAuditado)}`;

  return `Análise fiscal da proposta de ${formatarMoedaBRL(cen.precoTotalProposto)} (${anoFiscal}/${uf}, ${refCodigo}, ${regimeTxt}, base líquida ${formatarMoedaBRL(cen.valorLiquidoAuditado)}, ICMS/ISS ${formatarPct(cen.aliquotaIcmsIssAplicadaPct)} e CBS/IBS efetivo ${formatarPct(aliqComRedutor)}), ${redutorTxt}: ${situacaoTxt}. Providência: ${resultado.acaoSugerida}`;
}

export function PainelConsultaRapida() {
  const {
    configSessao,
    atualizarConfigSessao,
    statusCarregando,
    abrirNoEqualizador,
  } = useAuditor();

  const [modo, setModo] = useState<ModoConsulta>("CONFERIR");
  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>("BEM");
  const [codigoNcmNbs, setCodigoNcmNbs] = useState("84713019");
  const [descricaoItem, setDescricaoItem] = useState("");
  const [valorLiquido, setValorLiquido] = useState("1000,00");
  const [valorProposto, setValorProposto] = useState("1324,51");
  const [recolhePorFora, setRecolhePorFora] = useState(true);
  const [aliquotaIcmsIss, setAliquotaIcmsIss] = useState(configSessao.icmsPct);
  const [icmsIssEditadoManual, setIcmsIssEditadoManual] = useState(false);
  const [dispensaPresencial, setDispensaPresencial] = useState(false);
  const [monofasico, setMonofasico] = useState(false);

  const [opcaoSelecionada, setOpcaoSelecionada] =
    useState<OpcaoClassificacaoFiscal | null>(null);
  const [consultaReceita, setConsultaReceita] =
    useState<ResultadoConsultaReceita | null>(null);

  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemSugestao[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);

  const [resultado, setResultado] = useState<ResultadoAuditoriaItem | null>(
    null
  );
  const [simulando, setSimulando] = useState(false);
  const [erroSimulacao, setErroSimulacao] = useState<string | null>(null);
  const [copiadoChat, setCopiadoChat] = useState(false);

  const reqSeqRef = useRef(0);

  // Sincroniza alíquota padrão da sessão quando usuário ainda não editou manualmente
  useEffect(() => {
    if (!recolhePorFora) return;
    if (icmsIssEditadoManual) return;
    setAliquotaIcmsIss(
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct
    );
  }, [
    configSessao.icmsPct,
    configSessao.issPct,
    icmsIssEditadoManual,
    recolhePorFora,
    tipoOperacao,
  ]);

  // Busca NCM/NBS no catálogo com debounce 150ms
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

  const inputSimulacao = useMemo<InputCalculoItem | null>(() => {
    const vl = normalizarDecimalPositivo(valorLiquido, false);
    if (!vl) return null;

    const vp =
      modo === "CONFERIR"
        ? normalizarDecimalPositivo(valorProposto, false)
        : undefined;
    if (modo === "CONFERIR" && !vp) return null;

    const aliqIcmsIss = recolhePorFora
      ? normalizarDecimalPositivo(aliquotaIcmsIss, true) ?? "0"
      : "0";

    return {
      id: "consulta-rapida",
      numeroItem: "CR-01",
      descricao: descricaoItem.trim() || "Consulta Rápida Pregão",
      codigoNcmNbs: codigoNcmNbs.trim() || undefined,
      tipoOperacao,
      quantidade: "1",
      recolheCbsIbsPorFora: recolhePorFora,
      dispensaPresencial,
      monofasico,
      valorLiquidoBase: vl,
      precoFinalProposto: vp,
      aliquotaIcmsIssPct: aliqIcmsIss,
      opcaoClassificacao: opcaoSelecionada,
    };
  }, [
    aliquotaIcmsIss,
    codigoNcmNbs,
    descricaoItem,
    dispensaPresencial,
    modo,
    monofasico,
    opcaoSelecionada,
    recolhePorFora,
    tipoOperacao,
    valorLiquido,
    valorProposto,
  ]);

  const executarConsulta = useCallback(
    async (inputAtual: InputCalculoItem | null) => {
      if (!inputAtual) {
        setResultado(null);
        setErroSimulacao(
          modo === "CONFERIR"
            ? "Informe Valor Líquido e Valor Proposto maiores que zero."
            : "Informe o Valor Líquido Base maior que zero."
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
          throw new Error(msg || `Erro ao consultar simulação (${res.status})`);
        }

        const data = (await res.json()) as SimularApiResponse;
        if (seq !== reqSeqRef.current) return;

        setResultado(data.resultado);
        // Preserva consultaReceita quando opcaoSelecionada foi enviada manualmente
        if (data.consultaReceita) {
          setConsultaReceita(data.consultaReceita);
        }
      } catch (err) {
        if (seq !== reqSeqRef.current) return;
        setErroSimulacao(
          err instanceof Error ? err.message : "Erro ao processar consulta."
        );
      } finally {
        if (seq === reqSeqRef.current) {
          setSimulando(false);
        }
      }
    },
    [configSessao, modo]
  );

  // Disparo automático via debounce 200ms (reativo a configSessao)
  useEffect(() => {
    if (statusCarregando) return;
    const timer = setTimeout(() => {
      void executarConsulta(inputSimulacao);
    }, 200);
    return () => clearTimeout(timer);
  }, [executarConsulta, inputSimulacao, statusCarregando]);

  const handleTrocarTipo = (novoTipo: TipoOperacao) => {
    setTipoOperacao(novoTipo);
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setSugestoesCatalogo([]);
    setIcmsIssEditadoManual(false);
    if (recolhePorFora) {
      setAliquotaIcmsIss(
        novoTipo === "BEM" ? configSessao.icmsPct : configSessao.issPct
      );
    }
  };

  const handleTrocarRegime = (ehRegular: boolean) => {
    setRecolhePorFora(ehRegular);
    if (!ehRegular) {
      setAliquotaIcmsIss("0,00");
      setIcmsIssEditadoManual(false);
      return;
    }
    const padrao =
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct;
    const conv = tentarConverterDecimal(aliquotaIcmsIss);
    if (!conv.presente || !conv.valido || !conv.valor || conv.valor.isZero()) {
      setAliquotaIcmsIss(padrao);
    }
  };

  const handleSelecionarSugestao = (sug: CatalogoItemSugestao) => {
    setCodigoNcmNbs(sug.codigo);
    if (sug.descricao) setDescricaoItem(sug.descricao);
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setMostrarSugestoes(false);
  };

  const handleTrocarCClassTrib = (cltrIdStr: string) => {
    if (!consultaReceita?.opcoes) return;
    const encontrada =
      consultaReceita.opcoes.find((op) => String(op.cltrId) === cltrIdStr) ??
      null;
    setOpcaoSelecionada(encontrada);
  };

  const handleLimpar = () => {
    setCodigoNcmNbs("");
    setDescricaoItem("");
    setValorLiquido("");
    setValorProposto("");
    setOpcaoSelecionada(null);
    setConsultaReceita(null);
    setDispensaPresencial(false);
    setMonofasico(false);
    setRecolhePorFora(true);
    setIcmsIssEditadoManual(false);
    setAliquotaIcmsIss(
      tipoOperacao === "BEM" ? configSessao.icmsPct : configSessao.issPct
    );
    setResultado(null);
    setErroSimulacao(null);
  };

  const handleCopiarChat = async () => {
    if (!resultado) return;
    const texto = gerarJustificativaChatPregao({
      modo,
      resultado,
      anoFiscal: configSessao.anoFiscal,
      uf: configSessao.uf,
    });
    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoChat(true);
      setTimeout(() => setCopiadoChat(false), 2200);
    } catch {
      setCopiadoChat(false);
    }
  };

  const handleEnviarEqualizador = () => {
    abrirNoEqualizador({
      tipoOperacao,
      codigoNcmNbs: codigoNcmNbs.trim() || undefined,
      descricao: descricaoItem.trim() || undefined,
      aliquotaIcmsIssPct: recolhePorFora
        ? aliquotaIcmsIss
        : tipoOperacao === "BEM"
          ? configSessao.icmsPct
          : configSessao.issPct,
      dispensaPresencial,
      monofasico,
      opcaoClassificacao: opcaoSelecionada,
      consultaReceita,
      fornecedorInicial: {
        recolheCbsIbsPorFora: recolhePorFora,
        modoEntrada: modo === "CONFERIR" ? "PRECO_FINAL" : "VALOR_LIQUIDO",
        valorLiquidoBase: valorLiquido,
        precoFinalProposto: modo === "CONFERIR" ? valorProposto : undefined,
      },
    });
  };

  const totaisCbsIbs = useMemo(() => {
    if (!resultado) return null;
    return calcularTotaisCbsIbs(resultado.cenarioAtivo);
  }, [resultado]);

  const opcoesClassificacao = consultaReceita?.opcoes ?? [];
  const mostrarSeletorCClass =
    opcoesClassificacao.length > 1 ||
    resultado?.alerta === "REVISAO_MANUAL_NCM";
  const cClassAtivoId =
    opcaoSelecionada?.cltrId ??
    resultado?.input.opcaoClassificacao?.cltrId ??
    opcoesClassificacao[0]?.cltrId ??
    "";

  const badgeResultado = resultado ? obterBadgeAlerta(resultado.alerta) : null;
  const precoSemRedutorTeto = resultado
    ? fmt2(
        d(resultado.cenarioAtivo.precoTotalAuditado).plus(
          d(resultado.cenarioAtivo.demonstrativoGov.economiaRedutorGov)
        )
      )
    : "0.00";

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* COLUNA ESQUERDA: Entradas de Pregão */}
      <section className="lg:col-span-5">
        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                  Consulta Rápida
                </h2>
              </div>
              <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                Conferência instantânea durante a sessão de pregão.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <BotaoComoUsar tela="consulta" />
              <button
                type="button"
                onClick={handleLimpar}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 text-xs font-medium text-zinc-600 transition-colors hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Limpar</span>
              </button>
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void executarConsulta(inputSimulacao);
            }}
            className="space-y-3.5"
          >
            {/* Modo de Conferência */}
            <div>
              <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                Objetivo da consulta
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModo("CONFERIR")}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    modo === "CONFERIR"
                      ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                      : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                  }`}
                >
                  Conferir Proposta
                </button>
                <button
                  type="button"
                  onClick={() => setModo("TETO")}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    modo === "TETO"
                      ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                      : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                  }`}
                >
                  Descobrir Preço Teto
                </button>
              </div>
            </div>

            {/* Mercadoria | Serviço + Busca NCM/NBS */}
            <div className="space-y-2">
              <div className="grid grid-cols-2 gap-2">
                {(["BEM", "SERVICO"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTrocarTipo(t)}
                    className={`h-8 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      tipoOperacao === t
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {t === "BEM" ? "Mercadoria" : "Serviço"}
                  </button>
                ))}
              </div>

              <div className="relative">
                <label
                  htmlFor="consulta-ncm-search"
                  className="mb-1 flex items-center justify-between text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  <span>
                    Código {tipoOperacao === "BEM" ? "NCM" : "NBS"} (opcional)
                  </span>
                  {buscandoCatalogo && (
                    <span className="font-mono text-[11px] text-blue-600 dark:text-blue-400">
                      Buscando...
                    </span>
                  )}
                </label>
                <div className="relative">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                  <input
                    id="consulta-ncm-search"
                    type="text"
                    value={codigoNcmNbs}
                    onFocus={() => setMostrarSugestoes(true)}
                    onBlur={() =>
                      setTimeout(() => setMostrarSugestoes(false), 180)
                    }
                    onChange={(e) => {
                      const val = e.target.value;
                      setCodigoNcmNbs(val);
                      setOpcaoSelecionada(null);
                      setConsultaReceita(null);
                      setMostrarSugestoes(true);
                    }}
                    placeholder={
                      tipoOperacao === "BEM"
                        ? "Digite NCM ou descrição..."
                        : "Digite NBS ou descrição..."
                    }
                    className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 pl-9 pr-3 font-mono text-sm tabular-nums text-zinc-950 placeholder:font-sans placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </div>
                <p className="mt-1 text-[11px] text-zinc-500">
                  Identifica alíquotas setoriais, isenções e regime monofásico na base RFB.
                </p>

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
            </div>

            {/* Seletor inline cClassTrib em caso de REVISAO_MANUAL_NCM */}
            {mostrarSeletorCClass && opcoesClassificacao.length > 0 && (
              <div className="rounded-xl border border-violet-500/25 bg-violet-500/[0.06] p-3">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-violet-800 dark:text-violet-300">
                    Enquadramento Tributário Específico
                  </span>
                  <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-700 dark:text-violet-300">
                    {opcoesClassificacao.length} opções
                  </span>
                </div>
                <select
                  aria-label="Selecionar enquadramento tributário"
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
                <p className="mt-1 text-[11px] text-violet-700/80 dark:text-violet-300/80">
                  Múltiplas regras encontradas para este código; escolha a aplicável ao objeto licitado.
                </p>
              </div>
            )}

            {/* Valores Monéticos */}
            <div
              className={`grid grid-cols-1 gap-3 ${
                modo === "CONFERIR" ? "sm:grid-cols-2" : ""
              }`}
            >
              <div>
                <label
                  htmlFor="consulta-vl-liquido"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Valor Líquido Base (R$)
                </label>
                <input
                  id="consulta-vl-liquido"
                  type="text"
                  inputMode="decimal"
                  value={valorLiquido}
                  onChange={(e) => setValorLiquido(e.target.value)}
                  placeholder="1000,00"
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-sm font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  Preço sem tributos diretos (líquido).
                </p>
              </div>

              {modo === "CONFERIR" && (
                <div>
                  <label
                    htmlFor="consulta-vl-proposto"
                    className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    Valor Proposto (R$)
                  </label>
                  <input
                    id="consulta-vl-proposto"
                    type="text"
                    inputMode="decimal"
                    value={valorProposto}
                    onChange={(e) => setValorProposto(e.target.value)}
                    placeholder="1324,51"
                    className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-sm font-medium tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-50"
                  />
                  <p className="mt-1 text-[11px] text-zinc-500">
                    Lance final ofertado pelo fornecedor.
                  </p>
                </div>
              )}
            </div>

            {/* Regime Tributário + ICMS/ISS */}
            <div className="space-y-2.5">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Regime do Fornecedor
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleTrocarRegime(true)}
                    className={`h-8 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      recolhePorFora
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                    }`}
                  >
                    Regime Regular / Híbrido
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTrocarRegime(false)}
                    className={`h-8 rounded-lg border px-2 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      !recolhePorFora
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400"
                    }`}
                  >
                    Simples DAS / MEI
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="consulta-icms-iss"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  {tipoOperacao === "BEM"
                    ? `Alíquota ICMS ${configSessao.uf} (%)`
                    : "Alíquota ISS (%)"}
                </label>
                <input
                  id="consulta-icms-iss"
                  type="text"
                  inputMode="decimal"
                  disabled={!recolhePorFora}
                  value={aliquotaIcmsIss}
                  onChange={(e) => {
                    setIcmsIssEditadoManual(true);
                    setAliquotaIcmsIss(e.target.value);
                  }}
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-950 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />
                <p className="mt-1 text-[11px] text-zinc-500">
                  {recolhePorFora
                    ? "Tributo estadual/municipal cobrado por dentro do preço."
                    : "Zerado automaticamente para optante pelo Simples Nacional (DAS)."}
                </p>
              </div>
            </div>

            {/* Travas Legais Art. 472 */}
            <div className="space-y-2 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-3 dark:border-white/[0.08] dark:bg-[#18181B]/60">
              <label className="flex cursor-pointer items-start gap-2.5">
                <input
                  type="checkbox"
                  checked={dispensaPresencial}
                  onChange={(e) => setDispensaPresencial(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-[#111113]"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Dispensa Presencial (Art. 472, I)
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    Bloqueia o redutor de 39,7% para compras diretas presenciais.
                  </span>
                </span>
              </label>

              <label className="flex cursor-pointer items-start gap-2.5 border-t border-zinc-900/[0.06] pt-2 dark:border-white/[0.06]">
                <input
                  type="checkbox"
                  checked={monofasico}
                  onChange={(e) => setMonofasico(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500 dark:border-zinc-700 dark:bg-[#111113]"
                />
                <span className="min-w-0">
                  <span className="block text-xs font-medium text-zinc-900 dark:text-zinc-100">
                    Monofásico / Combustível (Art. 472, II)
                  </span>
                  <span className="block text-[11px] text-zinc-500">
                    Alíquota uniforme na origem; sem incidência do redutor governamental.
                  </span>
                </span>
              </label>
            </div>

            <button
              type="submit"
              disabled={simulando}
              className="h-9 w-full rounded-lg bg-blue-600 px-3 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
            >
              {simulando ? "Auditando..." : "Atualizar Veredito (Enter)"}
            </button>
          </form>
        </div>
      </section>

      {/* COLUNA DIREITA: Veredito e Resumo */}
      <section className="space-y-4 lg:col-span-7">
        {/* Barra de Cenário Global Reativa */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-900/[0.08] bg-white px-4 py-3 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          <div className="text-xs">
            <span className="font-mono text-zinc-500">
              Exercício {configSessao.anoFiscal} · {configSessao.uf}
            </span>
            <span className="mx-2 text-zinc-400">·</span>
            <span className="font-medium text-zinc-800 dark:text-zinc-200">
              {configSessao.ivaNaBaseIcmsIss
                ? "Cenário B: IVA integra base ICMS/ISS"
                : "Cenário A: Conservador (sem IVA na base)"}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              IVA na base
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

        {erroSimulacao && (
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-400">
            {erroSimulacao}
          </div>
        )}

        {resultado && totaisCbsIbs && badgeResultado ? (
          <div className="space-y-4">
            {/* Veredito em Destaque */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              {modo === "CONFERIR" ? (
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="max-w-lg space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${badgeResultado.classe}`}
                      >
                        {badgeResultado.rotulo}
                      </span>
                      <span className="font-mono text-xs tabular-nums text-zinc-500">
                        {resultado.aplicaRedutorGov
                          ? "Redutor 39,7% aplicado"
                          : "Redutor bloqueado"}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                      {resultado.mensagemDiagnostico}
                    </p>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      {resultado.acaoSugerida}
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Diferença vs. Auditado
                    </span>
                    <p
                      className={`font-mono text-2xl font-semibold tabular-nums ${
                        resultado.alerta === "OK"
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-amber-600 dark:text-amber-400"
                      }`}
                    >
                      {d(resultado.cenarioAtivo.diferencaTotalReais).gt(ZERO)
                        ? "+"
                        : ""}
                      {formatarMoedaBRL(
                        resultado.cenarioAtivo.diferencaTotalReais
                      )}
                    </p>
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      ({formatarPct(resultado.cenarioAtivo.diferencaPercentual)}
                      ) · Teto{" "}
                      {formatarMoedaBRL(
                        resultado.cenarioAtivo.precoTotalAuditado
                      )}
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                      Preço Teto de Referência
                    </span>
                    <span className="font-mono text-xs text-zinc-500">
                      {resultado.aplicaRedutorGov
                        ? "Com redutor de 39,7%"
                        : "Sem redutor governamental"}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-lg border border-blue-500/35 bg-blue-500/[0.08] p-3.5">
                      <span className="text-[11px] font-medium text-blue-700 dark:text-blue-300">
                        Preço Auditado (Ativo)
                      </span>
                      <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                        {formatarMoedaBRL(
                          resultado.cenarioAtivo.precoTotalAuditado
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                      <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        {resultado.cenarioAlternativo.ivaNaBaseIcmsIss
                          ? "Cenário IVA na Base"
                          : "Cenário Conservador"}
                      </span>
                      <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                        {formatarMoedaBRL(
                          resultado.cenarioAlternativo.precoTotalAuditado
                        )}
                      </p>
                    </div>

                    <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                      <span className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        Preço Sem Redutor
                      </span>
                      <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                        {formatarMoedaBRL(precoSemRedutorTeto)}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* Resumo Numérico */}
              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-zinc-900/[0.08] pt-4 text-xs dark:border-white/[0.08] sm:grid-cols-4">
                <div>
                  <span className="text-zinc-500">Base Líquida</span>
                  <p className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(
                      resultado.cenarioAtivo.valorLiquidoAuditado
                    )}
                  </p>
                </div>
                <div>
                  <span className="text-zinc-500">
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
                  <span className="text-zinc-500">
                    CBS/IBS Efetivo ({formatarPct(totaisCbsIbs.aliqComRedutor)})
                  </span>
                  <p className="mt-0.5 font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(totaisCbsIbs.totalComRedutor)}
                  </p>
                </div>
                <div>
                  <span className="text-zinc-500">Economia Redutor 39,7%</span>
                  <p className="mt-0.5 font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatarMoedaBRL(totaisCbsIbs.economiaReais)}
                  </p>
                </div>
              </div>
            </div>

            {/* Ações da Sessão */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <button
                type="button"
                onClick={() => void handleCopiarChat()}
                className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  copiadoChat
                    ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-blue-600 text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] hover:bg-blue-500"
                }`}
              >
                {copiadoChat ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Justificativa copiada</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar justificativa p/ chat do pregão</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleEnviarEqualizador}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3.5 text-xs font-medium text-zinc-800 transition-colors hover:border-blue-500/40 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-200 dark:hover:text-blue-400"
              >
                <span>Enviar para Equalizador</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-6 text-center text-xs text-zinc-500 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            {simulando || statusCarregando
              ? "Calculando cenário fiscal..."
              : "Preencha os campos ao lado para obter o veredito instantâneo."}
          </div>
        )}
      </section>
    </div>
  );
}
