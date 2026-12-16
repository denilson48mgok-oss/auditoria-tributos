"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Copy,
  RotateCcw,
  Search,
  Zap,
} from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  formatarCodigoCatalogo,
  obterBadgeAlerta,
} from "@/components/ui/fiscal-badge";
import { CampoCnpj } from "@/components/ui/campo-cnpj";
import { BotaoComoUsar, DicaCampo } from "@/components/ui/guia-tela";
import {
  CEM,
  UM,
  ZERO,
  arredondarValorFiscal,
  d,
  fmt2,
  tentarConverterDecimal,
} from "@/lib/fiscal/arredondamento";
import { auditarItem } from "@/lib/fiscal/calculadora";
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
  const res = tentarConverterDecimal(valor);
  return res.presente && res.valido && res.valor ? res.valor.toString() : undefined;
}

function normalizarDecimalObrigatorio(valor: string, fallback: string): string {
  return normalizarDecimalOpcional(valor) ?? fallback;
}

function valorPositivo(valor: string): boolean {
  const res = tentarConverterDecimal(valor);
  return res.presente && res.valido && res.valor !== null && res.valor.gt(ZERO);
}

function limparNumeracaoPasso(texto: string): string {
  return texto.replace(/^\s*\d+[.)]\s*/, "");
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
  const cbsSem = d(gov.vCbsSemRedutor || "0");
  const ibsUfSem = d(gov.vIbsUfSemRedutor || "0");
  const ibsMunSem = d(gov.vIbsMunSemRedutor || "0");
  const totalSemRedutor = cbsSem.plus(ibsUfSem).plus(ibsMunSem);

  const aliqSemRedutor = d(gov.aliqCbsSemRedutorPct || "0")
    .plus(d(gov.aliqIbsUfSemRedutorPct || "0"))
    .plus(d(gov.aliqIbsMunSemRedutorPct || "0"));

  const cbsEfetivo = d(gov.vCbsEfetivo || "0");
  const ibsEfetivo = d(gov.vIbsTotalEfetivo || "0");
  const totalComRedutor = cbsEfetivo.plus(ibsEfetivo);

  const aliqComRedutor = d(gov.aliqCbsEfetivaPct || "0")
    .plus(d(gov.aliqIbsUfEfetivaPct || "0"))
    .plus(d(gov.aliqIbsMunEfetivaPct || "0"));

  const economiaReais = d(gov.economiaRedutorGov || "0");
  const economiaPct = totalSemRedutor.gt(ZERO)
    ? economiaReais.div(totalSemRedutor).times(CEM)
    : ZERO;

  return {
    totalSemRedutor: fmt2(totalSemRedutor),
    aliqSemRedutor: fmt2(aliqSemRedutor),
    totalComRedutor: fmt2(totalComRedutor),
    aliqComRedutor: fmt2(aliqComRedutor),
    economiaReais: fmt2(economiaReais),
    economiaPct: fmt2(economiaPct),
  };
}

interface ResumoEnquadramento {
  titulo: string;
  tom: "violet" | "amber" | "emerald" | "neutral";
}

function traduzirEnquadramento(
  consulta: ResultadoConsultaReceita,
  opcaoAtiva: OpcaoClassificacaoFiscal | null
): ResumoEnquadramento {
  if (consulta.estado === "MULTIPLAS_REGRAS" || consulta.opcoes.length > 1) {
    return { titulo: "Escolha o enquadramento", tom: "violet" };
  }
  if (opcaoAtiva?.aliquotaUniformeMonofasica) {
    return { titulo: "Monofásico · Sem redutor", tom: "amber" };
  }
  const temReducao =
    opcaoAtiva !== null &&
    (d(opcaoAtiva.reducaoCbsPct || "0").gt(ZERO) ||
      d(opcaoAtiva.reducaoIbsPct || "0").gt(ZERO));
  if (temReducao && opcaoAtiva) {
    return {
      titulo: `Redução Setorial (${formatarPct(opcaoAtiva.reducaoCbsPct)} CBS · ${formatarPct(opcaoAtiva.reducaoIbsPct)} IBS)`,
      tom: "emerald",
    };
  }
  return { titulo: "Regra Geral · Sem redução setorial", tom: "neutral" };
}

function obterOrientacaoPratica(
  resultado: ResultadoAuditoriaItem,
  modoEntrada: ModoEntradaSimulador,
  temConfronto: boolean,
  redutorLabel: string
): string {
  switch (resultado.alerta) {
    case "REDUTOR_ESQUECIDO":
      return `Peça readequação em diligência: o fornecedor não aplicou o desconto obrigatório de ${redutorLabel} para compras públicas.`;
    case "SIMPLES_REDUTOR_INDEVIDO":
      return "Peça correção da proposta: empresa do Simples Nacional / MEI recolhe na guia única (DAS) e não pode aplicar o redutor público.";
    case "DIVERGENCIA_BASE":
      return "Peça esclarecimento em diligência: o valor proposto coincide com o outro cenário de cálculo do ICMS/ISS.";
    case "DIVERGENCIA_VALOR":
      return d(resultado.cenarioAtivo.diferencaUnitariaReais).gt(ZERO)
        ? `Negocie ou peça readequação para o teto justo de ${formatarMoedaBRL(resultado.cenarioAtivo.precoUnitarioAuditado)} antes de aceitar a proposta.`
        : "Valor proposto abaixo da referência tributária — confirme a exequibilidade com o fornecedor antes de adjudicar.";
    case "REVISAO_MANUAL_NCM":
      return "Escolha o enquadramento fiscal correto no Passo 1 ao lado para consolidar o preço justo.";
    case "INCONSISTENCIA_ENTRADA":
      return "Revise os valores preenchidos ao lado para liberar o cálculo.";
    default:
      if (temConfronto) {
        return "Proposta dentro do valor justo — pode aprovar a conformidade tributária e copiar o parecer para o SEI.";
      }
      if (modoEntrada === "PRECO_FINAL") {
        return "Composição aberta por dentro — use o parecer abaixo para conferir a planilha de custos do fornecedor.";
      }
      return "Use este valor como referência oficial no edital, ETP ou contrato e copie o parecer pronto para o processo.";
  }
}

export function PainelSimulador() {
  const {
    configSessao,
    configSistema,
    atualizarConfigSessao,
    setAbaAtiva,
    simuladorDraft,
  } = useAuditor();

  const [tipoOperacao, setTipoOperacao] = useState<TipoOperacao>("BEM");
  const [descricao, setDescricao] = useState("Equipamento de Informática");
  const [codigoNcmNbs, setCodigoNcmNbs] = useState("84713019");
  const [quantidade, setQuantidade] = useState("1");

  const [modoEntrada, setModoEntrada] =
    useState<ModoEntradaSimulador>("VALOR_LIQUIDO");
  const [valorLiquidoBase, setValorLiquidoBase] = useState("10000.00");
  const [precoFinalProposto, setPrecoFinalProposto] = useState("12500.00");
  const [valorConfrontoProposto, setValorConfrontoProposto] = useState("");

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

  const [gavetaCustosAberta, setGavetaCustosAberta] = useState(false);
  const [gavetaExcecoesAberta, setGavetaExcecoesAberta] = useState(false);

  const [opcaoSelecionada, setOpcaoSelecionada] =
    useState<OpcaoClassificacaoFiscal | null>(null);
  const [consultaReceita, setConsultaReceita] =
    useState<ResultadoConsultaReceita | null>(null);
  const [consultandoRegra, setConsultandoRegra] = useState(false);

  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemSugestao[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [mostrarSugestoes, setMostrarSugestoes] = useState(false);
  const [copiadoSei, setCopiadoSei] = useState(false);

  const reqRegraSeqRef = useRef(0);
  const lastDraftVersionRef = useRef<number>(0);

  // Recebe draft vindo de outras abas ou Ctrl+K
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
      setMonofasicoOverride(undefined);
    }
    if (simuladorDraft.descricao !== undefined) {
      setDescricao(simuladorDraft.descricao);
    }
    if (simuladorDraft.valorLiquidoBase !== undefined) {
      setModoEntrada("VALOR_LIQUIDO");
      setValorLiquidoBase(simuladorDraft.valorLiquidoBase);
    }
  }, [simuladorDraft]);

  // Busca de autocomplete no catálogo (debounce 150ms)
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

  // Consulta de regra fiscal na Receita apenas quando código/tipo/ano mudam (debounce 150ms)
  useEffect(() => {
    const codigoLimpo = codigoNcmNbs.trim();
    if (!codigoLimpo) {
      setConsultaReceita(null);
      setConsultandoRegra(false);
      return;
    }

    const seq = ++reqRegraSeqRef.current;
    const timer = setTimeout(async () => {
      setConsultandoRegra(true);
      try {
        const payloadInput: InputCalculoItem = {
          id: "consulta-regra",
          numeroItem: "SIM-01",
          descricao: "Consulta de enquadramento",
          codigoNcmNbs: codigoLimpo,
          tipoOperacao,
          quantidade: "1",
          recolheCbsIbsPorFora: true,
          dispensaPresencial: false,
          valorLiquidoBase: "1000.00",
          opcaoClassificacao: null,
        };
        const res = await fetch("/api/simular", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: payloadInput,
            configSessao,
          }),
        });
        if (!res.ok || seq !== reqRegraSeqRef.current) return;
        const data = (await res.json()) as SimularApiResponse;
        if (seq !== reqRegraSeqRef.current) return;
        setConsultaReceita(data.consultaReceita ?? null);
      } catch {
        if (seq === reqRegraSeqRef.current) {
          setConsultaReceita(null);
        }
      } finally {
        if (seq === reqRegraSeqRef.current) {
          setConsultandoRegra(false);
        }
      }
    }, 150);

    return () => {
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codigoNcmNbs, tipoOperacao, configSessao.anoFiscal]);

  const opcoesClassificacao = consultaReceita?.opcoes ?? [];
  const opcaoAtiva = opcaoSelecionada ?? opcoesClassificacao[0] ?? null;

  const inputSimulador = useMemo<InputCalculoItem>(() => {
    const precoPropostoEfetivo =
      modoEntrada === "PRECO_FINAL"
        ? normalizarDecimalOpcional(precoFinalProposto)
        : normalizarDecimalOpcional(valorConfrontoProposto);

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
      precoFinalProposto: precoPropostoEfetivo,
      freteEncargos: normalizarDecimalOpcional(freteEncargos),
      descontoIncondicional: normalizarDecimalOpcional(descontoIncondicional),
      ipi: normalizarDecimalOpcional(ipi),
      impostoSeletivo: normalizarDecimalOpcional(impostoSeletivo),
      aliquotaIcmsIssPct: recolheCbsIbsPorFora
        ? normalizarDecimalOpcional(aliquotaIcmsIssPct)
        : "0",
      aliquotaDasSimplesPct: !recolheCbsIbsPorFora
        ? (normalizarDecimalOpcional(aliquotaIcmsIssPct) ?? "0")
        : undefined,
      reducaoSetorialPct: normalizarDecimalOpcional(reducaoSetorialPct),
      aliquotaDeclaradaCbsIbsPct: normalizarDecimalOpcional(
        aliquotaDeclaradaCbsIbsPct
      ),
      opcaoClassificacao: opcaoAtiva,
      estadoRegraNcm: consultaReceita?.estado,
      opcoesDisponiveisNcm: consultaReceita?.opcoes,
    };
  }, [
    aliquotaDeclaradaCbsIbsPct,
    aliquotaIcmsIssPct,
    codigoNcmNbs,
    consultaReceita,
    descontoIncondicional,
    descricao,
    dispensaPresencial,
    freteEncargos,
    impostoSeletivo,
    ipi,
    modoEntrada,
    monofasicoOverride,
    opcaoAtiva,
    precoFinalProposto,
    quantidade,
    recolheCbsIbsPorFora,
    reducaoSetorialPct,
    tipoOperacao,
    valorConfrontoProposto,
    valorLiquidoBase,
  ]);

  // Motor Instantâneo 0ms (client-side 100% decimal.js)
  const { resultado, erroSimulacao } = useMemo<{
    resultado: ResultadoAuditoriaItem | null;
    erroSimulacao: string | null;
  }>(() => {
    const temValorPrincipal =
      modoEntrada === "VALOR_LIQUIDO"
        ? Boolean(inputSimulador.valorLiquidoBase)
        : Boolean(inputSimulador.precoFinalProposto);

    if (!temValorPrincipal) {
      return {
        resultado: null,
        erroSimulacao:
          modoEntrada === "VALOR_LIQUIDO"
            ? "Digite o preço base (sem impostos) para ver o cálculo na hora."
            : "Digite o preço final da proposta para abrir os impostos por dentro.",
      };
    }

    try {
      return {
        resultado: auditarItem(inputSimulador, configSessao),
        erroSimulacao: null,
      };
    } catch (err) {
      return {
        resultado: null,
        erroSimulacao:
          err instanceof Error ? err.message : "Erro ao calcular simulação.",
      };
    }
  }, [configSessao, inputSimulador, modoEntrada]);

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
    setConsultaReceita(null);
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

  const handleLimpar = () => {
    setTipoOperacao("BEM");
    setDescricao("Equipamento de Informática");
    setCodigoNcmNbs("84713019");
    setQuantidade("1");
    setModoEntrada("VALOR_LIQUIDO");
    setValorLiquidoBase("10000.00");
    setPrecoFinalProposto("12500.00");
    setValorConfrontoProposto("");
    setFreteEncargos("");
    setDescontoIncondicional("");
    setIpi("");
    setImpostoSeletivo("");
    setAliquotaIcmsIssPct("");
    setReducaoSetorialPct("");
    setAliquotaDeclaradaCbsIbsPct("");
    setRecolheCbsIbsPorFora(true);
    setDispensaPresencial(false);
    setMonofasicoOverride(undefined);
    setOpcaoSelecionada(null);
    setGavetaCustosAberta(false);
    setGavetaExcecoesAberta(false);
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

  const redutorCurtoLabel = useMemo(() => {
    const val = d(paramAnoAtual.redutorGovPct);
    const formatado = val.toFixed(1).replace(".", ",");
    return `${formatado}%`;
  }, [paramAnoAtual.redutorGovPct]);

  const comparativoRedutor = useMemo(() => {
    if (!resultado) return null;
    const base = calcularTotaisCbsIbs(resultado.cenarioAtivo);
    const qtdDec = d(normalizarDecimalObrigatorio(quantidade, "1"));

    // Recalcula o cenário de mercado privado (sem redutor Art. 472) via auditarItem
    // para manter precisão exata no Cenário B (IVA na base) e com quantidades fracionárias.
    const cenarioPrivado = auditarItem(
      {
        ...inputSimulador,
        valorLiquidoBase: resultado.cenarioAtivo.valorLiquidoAuditado,
        precoFinalProposto: undefined,
        freteEncargos: undefined,
        descontoIncondicional: undefined,
        ipi: undefined,
        impostoSeletivo: undefined,
        dispensaPresencial: true,
      },
      configSessao
    ).cenarioAtivo;

    const precoTotalCom = d(resultado.cenarioAtivo.precoTotalAuditado);
    const precoTotalSem = d(cenarioPrivado.precoTotalAuditado);
    const economiaTotal = arredondarValorFiscal(
      precoTotalSem.minus(precoTotalCom)
    );
    const totalComQtd = arredondarValorFiscal(
      d(base.totalComRedutor).times(qtdDec)
    );
    const totalSemQtd = arredondarValorFiscal(
      d(base.totalSemRedutor).times(qtdDec)
    );

    return {
      ...base,
      precoTotalSemRedutor: fmt2(precoTotalSem),
      economiaTotalReais: fmt2(economiaTotal.gt(ZERO) ? economiaTotal : ZERO),
      totalComRedutorQtd: fmt2(totalComQtd),
      totalSemRedutorQtd: fmt2(totalSemQtd),
    };
  }, [configSessao, inputSimulador, quantidade, resultado]);

  const comparativoIvaBase = useMemo(() => {
    if (!resultado) return null;
    const cenarioSemIva = resultado.cenarioAtivo.ivaNaBaseIcmsIss
      ? resultado.cenarioAlternativo
      : resultado.cenarioAtivo;
    const cenarioComIva = resultado.cenarioAtivo.ivaNaBaseIcmsIss
      ? resultado.cenarioAtivo
      : resultado.cenarioAlternativo;

    const pSem = d(cenarioSemIva.precoTotalAuditado || "0");
    const pCom = d(cenarioComIva.precoTotalAuditado || "0");
    const diferenca = pCom.minus(pSem);
    const variacaoPct = pSem.gt(ZERO)
      ? diferenca.div(pSem).times(CEM)
      : ZERO;

    return {
      cenarioSemIva,
      cenarioComIva,
      diferencaReais: fmt2(diferenca),
      variacaoPct: fmt2(variacaoPct),
    };
  }, [resultado]);

  // Composição em cascata 100% decimal.js (conferência exata centavo a centavo)
  const cascata = useMemo(() => {
    if (!resultado) return null;
    const c = resultado.cenarioAtivo;
    const baseUnit = d(c.valorLiquidoAuditado || "0");
    const icmsUnit = d(c.valorIcmsIss || "0");
    const cbsIbsUnit = d(c.demonstrativoGov.vCbsEfetivo || "0").plus(
      d(c.demonstrativoGov.vIbsTotalEfetivo || "0")
    );
    const precoUnit = d(c.precoUnitarioAuditado || "0");

    const pctBase = precoUnit.gt(ZERO)
      ? baseUnit.div(precoUnit).times(CEM)
      : ZERO;
    const pctIcms = precoUnit.gt(ZERO)
      ? icmsUnit.div(precoUnit).times(CEM)
      : ZERO;
    const pctCbsIbs = precoUnit.gt(ZERO)
      ? cbsIbsUnit.div(precoUnit).times(CEM)
      : ZERO;

    const qtdDec = d(normalizarDecimalObrigatorio(quantidade, "1"));
    const multiplasUnidades = !qtdDec.eq(UM);

    return {
      baseUnit: fmt2(baseUnit),
      icmsUnit: fmt2(icmsUnit),
      cbsIbsUnit: fmt2(cbsIbsUnit),
      precoUnit: fmt2(precoUnit),
      precoTotal: c.precoTotalAuditado,
      pctBase: fmt2(pctBase),
      pctIcms: fmt2(pctIcms),
      pctCbsIbs: fmt2(pctCbsIbs),
      qtdLabel: qtdDec.toString(),
      multiplasUnidades,
    };
  }, [quantidade, resultado]);

  const aliquotaPadraoLabel =
    tipoOperacao === "BEM"
      ? `Padrão ${configSessao.uf}: ${configSessao.icmsPct}%`
      : `Padrão ISS: ${configSessao.issPct}%`;

  const badgeResultado = resultado ? obterBadgeAlerta(resultado.alerta) : null;
  const monofasicoAtivo =
    monofasicoOverride ?? Boolean(opcaoAtiva?.aliquotaUniformeMonofasica);

  const gavetaCustosAtiva =
    valorPositivo(freteEncargos) ||
    valorPositivo(descontoIncondicional) ||
    valorPositivo(ipi) ||
    valorPositivo(impostoSeletivo);

  const gavetaExcecoesPersonalizada =
    Boolean(aliquotaIcmsIssPct.trim()) ||
    Boolean(reducaoSetorialPct.trim()) ||
    Boolean(aliquotaDeclaradaCbsIbsPct.trim()) ||
    (modoEntrada === "VALOR_LIQUIDO" &&
      Boolean(valorConfrontoProposto.trim())) ||
    dispensaPresencial ||
    monofasicoOverride !== undefined;

  const temConfronto =
    modoEntrada === "VALOR_LIQUIDO" &&
    Boolean(normalizarDecimalOpcional(valorConfrontoProposto));

  const enquadramentoUi = consultaReceita
    ? traduzirEnquadramento(consultaReceita, opcaoAtiva)
    : null;

  const tributoPorDentroNome = !recolheCbsIbsPorFora
    ? "DAS (Simples Nacional)"
    : tipoOperacao === "BEM"
      ? "ICMS"
      : "ISS";

  return (
    <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
      {/* COLUNA ESQUERDA (5 cols): 3 Passos Limpos */}
      <section className="space-y-4 lg:col-span-5">
        <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          {/* Cabeçalho enxuto */}
          <div className="mb-5 flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Zap className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <h2 className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                  Simulador Completo de Preço ({configSessao.anoFiscal})
                </h2>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                Monte o preço justo de um produto ou serviço já com o desconto
                de {redutorCurtoLabel} para compras públicas — ou abra uma
                proposta para ver os impostos por dentro.
              </p>
            </div>
            <div className="flex shrink-0 flex-col items-end gap-1.5">
              <div className="flex items-center gap-1.5">
                <BotaoComoUsar tela="simulador" />
                <button
                  type="button"
                  onClick={handleLimpar}
                  title="Resetar exemplo padrão"
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 text-xs font-medium text-zinc-600 transition-colors duration-150 hover:text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
                >
                  <RotateCcw className="h-3 w-3" />
                  <span>Limpar</span>
                </button>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-600 dark:text-emerald-400">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                Cálculo instantâneo
              </span>
            </div>
          </div>

          <form
            onSubmit={(e) => e.preventDefault()}
            className="space-y-5"
          >
            {/* PASSO 1 — O que você está simulando? */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  1. O que você está simulando?
                </span>
                {(buscandoCatalogo || consultandoRegra) && (
                  <span className="font-mono text-[10px] text-blue-600 dark:text-blue-400">
                    Consultando enquadramento...
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {(["BEM", "SERVICO"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTrocarTipo(t)}
                    className={`h-9 rounded-lg border px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      tipoOperacao === t
                        ? "border-blue-500/40 bg-blue-500/12 text-blue-700 dark:text-blue-400"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-400 dark:hover:text-zinc-100"
                    }`}
                  >
                    {t === "BEM" ? "Produto (NCM)" : "Serviço (NBS)"}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
                <input
                  id="simulador-ncm-search"
                  type="text"
                  aria-label="Código ou nome do produto ou serviço"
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
                  placeholder="Digite o código ou nome (ex.: notebook, arroz, limpeza)"
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 pl-9 pr-3 font-mono text-xs tabular-nums text-zinc-950 placeholder:font-sans placeholder:text-zinc-500 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />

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

              {/* Card de enquadramento traduzido (nunca enum cru) */}
              {consultaReceita && enquadramentoUi && (
                <div
                  className={`rounded-xl border p-3 ${
                    enquadramentoUi.tom === "violet"
                      ? "border-violet-500/25 bg-violet-500/[0.06]"
                      : enquadramentoUi.tom === "amber"
                        ? "border-amber-500/25 bg-amber-500/[0.06]"
                        : enquadramentoUi.tom === "emerald"
                          ? "border-emerald-500/25 bg-emerald-500/[0.06]"
                          : "border-zinc-900/[0.08] bg-zinc-50 dark:border-white/[0.08] dark:bg-[#18181B]/70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-xs font-medium ${
                        enquadramentoUi.tom === "violet"
                          ? "text-violet-800 dark:text-violet-300"
                          : enquadramentoUi.tom === "amber"
                            ? "text-amber-800 dark:text-amber-300"
                            : enquadramentoUi.tom === "emerald"
                              ? "text-emerald-800 dark:text-emerald-300"
                              : "text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      {enquadramentoUi.titulo}
                    </span>
                    {opcoesClassificacao.length > 1 && (
                      <span className="rounded-full border border-violet-500/25 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-700 dark:text-violet-300">
                        {opcoesClassificacao.length} opções
                      </span>
                    )}
                  </div>

                  {opcoesClassificacao.length > 1 ? (
                    <select
                      aria-label="Escolher enquadramento fiscal"
                      value={String(opcaoAtiva?.cltrId ?? "")}
                      onChange={(e) => handleTrocarCClassTrib(e.target.value)}
                      className="mt-2 h-9 w-full rounded-lg border border-violet-500/25 bg-white px-2.5 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-100"
                    >
                      {opcoesClassificacao.map((op) => (
                        <option key={op.cltrId} value={String(op.cltrId)}>
                          {op.descricao} · Red. {formatarPct(op.reducaoCbsPct)} /{" "}
                          {formatarPct(op.reducaoIbsPct)} (cClassTrib{" "}
                          {op.cClassTrib})
                        </option>
                      ))}
                    </select>
                  ) : opcaoAtiva ? (
                    <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                      cClassTrib {opcaoAtiva.cClassTrib} · CST {opcaoAtiva.cst}
                      {opcaoAtiva.fundamentoLegal
                        ? ` · ${opcaoAtiva.fundamentoLegal}`
                        : ""}
                    </p>
                  ) : null}
                </div>
              )}
            </div>

            {/* PASSO 2 — Qual valor você tem em mãos? */}
            <div className="space-y-3 border-t border-zinc-900/[0.06] pt-4 dark:border-white/[0.06]">
              <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                2. Qual valor você tem em mãos?
              </span>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setModoEntrada("VALOR_LIQUIDO")}
                  className={`rounded-lg border p-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    modoEntrada === "VALOR_LIQUIDO"
                      ? "border-blue-500/40 bg-blue-500/12"
                      : "border-zinc-900/[0.08] bg-zinc-50 hover:border-zinc-900/20 dark:border-white/[0.08] dark:bg-[#18181B]"
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      modoEntrada === "VALOR_LIQUIDO"
                        ? "text-blue-700 dark:text-blue-300"
                        : "text-zinc-800 dark:text-zinc-200"
                    }`}
                  >
                    Tenho o preço base (sem impostos)
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                    Descobre quanto o item deve custar no final
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setModoEntrada("PRECO_FINAL")}
                  className={`rounded-lg border p-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                    modoEntrada === "PRECO_FINAL"
                      ? "border-blue-500/40 bg-blue-500/12"
                      : "border-zinc-900/[0.08] bg-zinc-50 hover:border-zinc-900/20 dark:border-white/[0.08] dark:bg-[#18181B]"
                  }`}
                >
                  <p
                    className={`text-xs font-medium ${
                      modoEntrada === "PRECO_FINAL"
                        ? "text-blue-700 dark:text-blue-300"
                        : "text-zinc-800 dark:text-zinc-200"
                    }`}
                  >
                    Tenho o preço final (com impostos)
                  </p>
                  <p className="mt-0.5 text-[11px] leading-snug text-zinc-500">
                    Abre o valor da proposta para ver os impostos por dentro
                  </p>
                </button>
              </div>

              {/* Valor Unitário (destaque) + Quantidade */}
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label
                    htmlFor={
                      modoEntrada === "VALOR_LIQUIDO"
                        ? "sim-vl-liquido"
                        : "sim-preco-final"
                    }
                    className="mb-1 flex items-center gap-1 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    <span>
                      {modoEntrada === "VALOR_LIQUIDO"
                        ? "Valor Unitário Base (R$)"
                        : "Preço Final Unitário (R$)"}
                    </span>
                    <DicaCampo
                      texto={
                        modoEntrada === "VALOR_LIQUIDO"
                          ? "Preço unitário antes de somar ICMS/ISS e CBS/IBS."
                          : "Preço unitário total da proposta ou nota, já com todos os impostos."
                      }
                    />
                  </label>
                  {modoEntrada === "VALOR_LIQUIDO" ? (
                    <input
                      id="sim-vl-liquido"
                      type="text"
                      inputMode="decimal"
                      value={valorLiquidoBase}
                      onChange={(e) => setValorLiquidoBase(e.target.value)}
                      placeholder="10000.00"
                      className="h-10 w-full rounded-lg border border-blue-500/30 bg-zinc-50 px-3 font-mono text-base font-semibold tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-50"
                    />
                  ) : (
                    <input
                      id="sim-preco-final"
                      type="text"
                      inputMode="decimal"
                      value={precoFinalProposto}
                      onChange={(e) => setPrecoFinalProposto(e.target.value)}
                      placeholder="12500.00"
                      className="h-10 w-full rounded-lg border border-blue-500/30 bg-zinc-50 px-3 font-mono text-base font-semibold tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-50"
                    />
                  )}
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
                    className="h-10 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Nome do item (opcional, secundário) */}
              <div>
                <label
                  htmlFor="sim-desc"
                  className="mb-1 block text-[11px] text-zinc-500 dark:text-zinc-400"
                >
                  Nome do item (opcional — sai no parecer)
                </label>
                <input
                  id="sim-desc"
                  type="text"
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex.: Notebook corporativo 16GB"
                  className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
                />
              </div>

              {/* Regime da empresa — 2 pills humanos */}
              <div>
                <CampoCnpj
                  ufSessao={configSessao.uf}
                  onResultado={(dados) => {
                    if (dados.regime2027 === "SIMPLES_DAS") {
                      setRecolheCbsIbsPorFora(false);
                    } else if (dados.regime2027 === "REGULAR") {
                      setRecolheCbsIbsPorFora(true);
                    }
                  }}
                />
                <span className="mb-1.5 block text-xs font-medium text-zinc-700 dark:text-zinc-300">
                  Regime da empresa fornecedora
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setRecolheCbsIbsPorFora(true)}
                    className={`rounded-lg border p-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      recolheCbsIbsPorFora
                        ? "border-blue-500/40 bg-blue-500/12"
                        : "border-zinc-900/[0.08] bg-zinc-50 dark:border-white/[0.08] dark:bg-[#18181B]"
                    }`}
                  >
                    <p
                      className={`text-xs font-medium ${
                        recolheCbsIbsPorFora
                          ? "text-blue-700 dark:text-blue-300"
                          : "text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      Regime Regular / Simples Híbrido
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      Tem desconto gov. de {redutorCurtoLabel}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setRecolheCbsIbsPorFora(false)}
                    className={`rounded-lg border p-2.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      !recolheCbsIbsPorFora
                        ? "border-blue-500/40 bg-blue-500/12"
                        : "border-zinc-900/[0.08] bg-zinc-50 dark:border-white/[0.08] dark:bg-[#18181B]"
                    }`}
                  >
                    <p
                      className={`text-xs font-medium ${
                        !recolheCbsIbsPorFora
                          ? "text-blue-700 dark:text-blue-300"
                          : "text-zinc-800 dark:text-zinc-200"
                      }`}
                    >
                      Simples Nacional (DAS) / MEI
                    </p>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      Imposto único na guia · sem redutor
                    </p>
                  </button>
                </div>
              </div>
            </div>

            {/* PASSO 3 — 2 Gavetas Recolhidas por Padrão */}
            <div className="space-y-2.5 border-t border-zinc-900/[0.06] pt-4 dark:border-white/[0.06]">
              <span className="block text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                3. Ajustes opcionais
              </span>

              {/* Gaveta A — Frete, Desconto, IPI e Imposto Seletivo */}
              <div className="rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 dark:border-white/[0.08] dark:bg-[#18181B]/60">
                <button
                  type="button"
                  onClick={() => setGavetaCustosAberta((v) => !v)}
                  aria-expanded={gavetaCustosAberta}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        Frete, Desconto, IPI e Imposto Seletivo
                      </span>
                      {gavetaCustosAtiva && (
                        <span className="rounded-full bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                          Ativo
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      Frete · Desconto · IPI · Seletivo
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
                      gavetaCustosAberta ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {gavetaCustosAberta && (
                  <div className="grid grid-cols-2 gap-2.5 border-t border-zinc-900/[0.06] p-3.5 dark:border-white/[0.06]">
                    {[
                      {
                        id: "sim-frete",
                        label: "Frete e encargos (R$)",
                        dica: "Valor unitário de frete, seguro ou despesas acessórias cobradas na nota.",
                        val: freteEncargos,
                        set: setFreteEncargos,
                      },
                      {
                        id: "sim-desc-inc",
                        label: "Desconto incondicional (R$)",
                        dica: "Abatimento dado direto na nota fiscal, que reduz a base dos impostos.",
                        val: descontoIncondicional,
                        set: setDescontoIncondicional,
                      },
                      {
                        id: "sim-ipi",
                        label: "IPI (R$)",
                        dica: "Imposto sobre Produtos Industrializados destacado por fora da base de CBS/IBS.",
                        val: ipi,
                        set: setIpi,
                      },
                      {
                        id: "sim-is",
                        label: "Imposto Seletivo (R$)",
                        dica: "Tributo adicional para itens prejudiciais à saúde ou meio ambiente (entra na base).",
                        val: impostoSeletivo,
                        set: setImpostoSeletivo,
                      },
                    ].map((campo) => (
                      <div key={campo.id}>
                        <label
                          htmlFor={campo.id}
                          className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          <span className="truncate">{campo.label}</span>
                          <DicaCampo texto={campo.dica} />
                        </label>
                        <input
                          id={campo.id}
                          type="text"
                          inputMode="decimal"
                          value={campo.val}
                          onChange={(e) => campo.set(e.target.value)}
                          placeholder="0.00"
                          className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-100"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Gaveta B — Alíquota, Exceções e Conferir Proposta */}
              <div className="rounded-xl border border-zinc-900/[0.08] bg-zinc-50/70 dark:border-white/[0.08] dark:bg-[#18181B]/60">
                <button
                  type="button"
                  onClick={() => setGavetaExcecoesAberta((v) => !v)}
                  aria-expanded={gavetaExcecoesAberta}
                  className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        Alíquota, Exceções e Conferir Proposta
                      </span>
                      {gavetaExcecoesPersonalizada && (
                        <span className="rounded-full bg-blue-600 px-2 py-0.5 font-mono text-[10px] font-medium text-white">
                          Personalizado
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-mono text-[10px] text-zinc-500">
                      ICMS/ISS · Redução manual · Art. 472 · Confronto
                    </p>
                  </div>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-150 ${
                      gavetaExcecoesAberta ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {gavetaExcecoesAberta && (
                  <div className="space-y-3 border-t border-zinc-900/[0.06] p-3.5 dark:border-white/[0.06]">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label
                          htmlFor="sim-icms-iss"
                          className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          <span>Alíquota {tributoPorDentroNome} (%)</span>
                          <DicaCampo texto="Deixe vazio para usar o padrão da UF/município no topo da tela." />
                        </label>
                        <input
                          id="sim-icms-iss"
                          type="text"
                          inputMode="decimal"
                          value={aliquotaIcmsIssPct}
                          onChange={(e) => setAliquotaIcmsIssPct(e.target.value)}
                          placeholder={
                            recolheCbsIbsPorFora
                              ? aliquotaPadraoLabel
                              : "Opcional (ex.: 6,00%)"
                          }
                          className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-100"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="sim-red-setorial"
                          className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          <span>Redução setorial (%)</span>
                          <DicaCampo texto="Sobrescreve manualmente o desconto setorial de CBS/IBS (ex.: 60% saúde/educação)." />
                        </label>
                        <input
                          id="sim-red-setorial"
                          type="text"
                          inputMode="decimal"
                          value={reducaoSetorialPct}
                          onChange={(e) => setReducaoSetorialPct(e.target.value)}
                          placeholder="Automático"
                          className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-100"
                        />
                      </div>

                      <div className={modoEntrada === "VALOR_LIQUIDO" ? "" : "col-span-2"}>
                        <label
                          htmlFor="sim-decl-cbs"
                          className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          <span className="truncate">CBS/IBS declarada (%)</span>
                          <DicaCampo texto="Alíquota de CBS+IBS informada na planilha do licitante para detectar redutor esquecido." />
                        </label>
                        <input
                          id="sim-decl-cbs"
                          type="text"
                          inputMode="decimal"
                          value={aliquotaDeclaradaCbsIbsPct}
                          onChange={(e) =>
                            setAliquotaDeclaradaCbsIbsPct(e.target.value)
                          }
                          placeholder="Opcional"
                          className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-100"
                        />
                      </div>

                      {modoEntrada === "VALOR_LIQUIDO" && (
                        <div>
                          <label
                            htmlFor="sim-confronto"
                            className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            <span className="truncate">Proposta fornecedor (R$)</span>
                            <DicaCampo texto="Opcional: informe o preço unitário ofertado pelo fornecedor para confrontar com o teto justo." />
                          </label>
                          <input
                            id="sim-confronto"
                            type="text"
                            inputMode="decimal"
                            value={valorConfrontoProposto}
                            onChange={(e) =>
                              setValorConfrontoProposto(e.target.value)
                            }
                            placeholder="Opcional"
                            className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white px-2.5 font-mono text-xs tabular-nums text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-100"
                          />
                        </div>
                      )}
                    </div>

                    {/* Switches Art. 472 */}
                    <div className="divide-y divide-zinc-900/[0.06] rounded-lg border border-zinc-900/[0.08] bg-white px-3 dark:divide-white/[0.06] dark:border-white/[0.08] dark:bg-[#111113]">
                      <div className="flex items-center justify-between gap-3 py-2">
                        <div className="flex items-center gap-1.5 text-xs text-zinc-800 dark:text-zinc-200">
                          <span>Compra presencial por dispensa (Art. 472, I)</span>
                          <DicaCampo texto="Compras presenciais com pagamento na hora não recebem o redutor de 39,7%." />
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
                              dispensaPresencial
                                ? "translate-x-4"
                                : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3 py-2">
                        <div className="flex items-center gap-1.5 text-xs text-zinc-800 dark:text-zinc-200">
                          <span>Combustível ou produto monofásico (Art. 472, II)</span>
                          <DicaCampo texto="Itens com imposto concentrado na fábrica/refinaria não recebem o desconto governamental." />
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
                              monofasicoAtivo
                                ? "translate-x-4"
                                : "translate-x-0"
                            }`}
                          />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Atalho discreto para Pesquisa de Preços 2026 -> 2027 */}
            <button
              type="button"
              onClick={() => setAbaAtiva("pesquisa")}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 px-3.5 py-2.5 text-left text-xs text-zinc-600 transition-colors duration-150 hover:border-blue-500/30 hover:text-zinc-950 dark:border-white/[0.08] dark:bg-[#18181B]/70 dark:text-zinc-400 dark:hover:text-zinc-100"
            >
              <span>
                Tem cotações de 2026 para converter?{" "}
                <strong className="font-medium text-blue-600 dark:text-blue-400">
                  Abrir Conversor Pesquisa 2026 → 2027
                </strong>
              </span>
              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-blue-600 dark:text-blue-400" />
            </button>
          </form>
        </div>
      </section>

      {/* COLUNA DIREITA (7 cols sticky): "De onde saiu esse preço?" */}
      <section className="space-y-4 lg:sticky lg:top-20 lg:col-span-7 lg:self-start">
        {erroSimulacao && (
          <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-4 text-xs text-rose-700 dark:text-rose-400">
            {erroSimulacao}
          </div>
        )}

        {resultado &&
        comparativoRedutor &&
        comparativoIvaBase &&
        cascata &&
        badgeResultado ? (
          <>
            {/* 1. Card Hero + Composição Visual em Cascata */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${badgeResultado.classe}`}
                  >
                    {badgeResultado.rotuloCurto}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-zinc-500 dark:text-zinc-400">
                    {configSessao.anoFiscal} · {configSessao.uf} ·{" "}
                    {resultado.aplicaRedutorGov
                      ? `Desconto Gov. ${redutorCurtoLabel}`
                      : "Sem desconto gov."}
                  </span>
                </div>
                {resultado.motivoBloqueioRedutor && (
                  <span className="font-mono text-[11px] text-amber-600 dark:text-amber-400">
                    {resultado.motivoBloqueioRedutor}
                  </span>
                )}
              </div>

              {/* Número gigante */}
              <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <span className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                    Preço Final Justo
                  </span>
                  <p className="mt-0.5 font-mono text-3xl font-semibold tracking-tight tabular-nums text-blue-600 dark:text-blue-400 sm:text-4xl">
                    {formatarMoedaBRL(cascata.precoTotal)}
                  </p>
                  {cascata.multiplasUnidades && (
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-zinc-500">
                      Unitário {formatarMoedaBRL(cascata.precoUnit)} ×{" "}
                      {cascata.qtdLabel} un.
                    </p>
                  )}
                </div>

                {temConfronto && (
                  <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 py-2 text-right dark:border-white/[0.08] dark:bg-[#18181B]">
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                      Diferença vs. Proposta
                    </span>
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        d(resultado.cenarioAtivo.diferencaUnitariaReais).gt(
                          ZERO
                        )
                          ? "text-rose-600 dark:text-rose-400"
                          : "text-emerald-600 dark:text-emerald-400"
                      }`}
                    >
                      {formatarMoedaBRL(
                        resultado.cenarioAtivo.diferencaTotalReais
                      )}{" "}
                      ({formatarPct(resultado.cenarioAtivo.diferencaPercentual)}
                      )
                    </span>
                  </div>
                )}
              </div>

              {/* Barra Horizontal Proporcional (Tailwind puro, decimal.js) */}
              <div className="mt-5">
                <div className="flex h-3 w-full overflow-hidden rounded-full bg-zinc-100 dark:bg-[#18181B]">
                  <div
                    style={{ width: `${cascata.pctBase}%` }}
                    className="h-full bg-slate-500 transition-all duration-200 dark:bg-slate-400"
                    title={`Preço Base: ${formatarPct(cascata.pctBase)}`}
                  />
                  {d(cascata.icmsUnit).gt(ZERO) && (
                    <div
                      style={{ width: `${cascata.pctIcms}%` }}
                      className="h-full bg-amber-500/85 transition-all duration-200"
                      title={`${tributoPorDentroNome} por dentro: ${formatarPct(cascata.pctIcms)}`}
                    />
                  )}
                  {d(cascata.cbsIbsUnit).gt(ZERO) && (
                    <div
                      style={{ width: `${cascata.pctCbsIbs}%` }}
                      className="h-full bg-blue-600 transition-all duration-200 dark:bg-blue-500"
                      title={`CBS + IBS: ${formatarPct(cascata.pctCbsIbs)}`}
                    />
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-slate-500 dark:bg-slate-400" />
                    Preço Base ({formatarPct(cascata.pctBase)})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-amber-500/85" />
                    {tributoPorDentroNome} por dentro (
                    {formatarPct(cascata.pctIcms)})
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-blue-600 dark:bg-blue-500" />
                    CBS + IBS ({formatarPct(cascata.pctCbsIbs)})
                  </span>
                </div>
              </div>

              {/* Fita de Soma Explícita ("De onde saiu esse valor?") */}
              <div className="mt-4 rounded-xl border border-zinc-900/[0.08] bg-zinc-50/80 p-3.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                <p className="mb-2.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
                  De onde saiu esse valor?
                  {cascata.multiplasUnidades ? " (por unidade)" : ""}
                </p>

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-700 dark:text-zinc-300">
                      Preço base do item
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-[11px] text-zinc-500">
                        {formatarPct(cascata.pctBase)}
                      </span>
                      <span className="min-w-[92px] text-right font-medium text-zinc-900 dark:text-zinc-100">
                        {formatarMoedaBRL(cascata.baseUnit)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 text-zinc-700 dark:text-zinc-300">
                      <span>
                        + {tributoPorDentroNome} (calculado por dentro ·{" "}
                        {formatarPct(
                          resultado.cenarioAtivo.aliquotaIcmsIssAplicadaPct
                        )}
                        )
                      </span>
                      <DicaCampo texto="Imposto 'por dentro' entra na própria base de cálculo. Ex.: 18% por dentro equivale a 21,95% sobre o preço líquido (Base ÷ 0,82)." />
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-[11px] text-zinc-500">
                        {formatarPct(cascata.pctIcms)}
                      </span>
                      <span className="min-w-[92px] text-right font-medium text-amber-700 dark:text-amber-400">
                        + {formatarMoedaBRL(cascata.icmsUnit)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span className="text-zinc-700 dark:text-zinc-300">
                      {!recolheCbsIbsPorFora
                        ? "+ CBS + IBS (Simples Nacional / MEI)"
                        : resultado.aplicaRedutorGov
                          ? `+ CBS + IBS (com desconto gov. de ${redutorCurtoLabel})`
                          : "+ CBS + IBS (sem desconto gov.)"}
                    </span>
                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      {!recolheCbsIbsPorFora ? (
                        <span className="text-right text-[11px] text-zinc-500">
                          R$ 0,00 · incluso no DAS
                        </span>
                      ) : (
                        <>
                          <span className="text-[11px] text-zinc-500">
                            {formatarPct(cascata.pctCbsIbs)}
                          </span>
                          <span className="min-w-[92px] text-right font-medium text-blue-700 dark:text-blue-400">
                            + {formatarMoedaBRL(cascata.cbsIbsUnit)}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-zinc-900/[0.08] pt-2 dark:border-white/[0.08]">
                    <span className="font-semibold text-zinc-950 dark:text-zinc-50">
                      {cascata.multiplasUnidades
                        ? "= Preço Unitário Justo"
                        : "= Preço Final Justo"}
                    </span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {formatarMoedaBRL(cascata.precoUnit)}
                    </span>
                  </div>

                  {cascata.multiplasUnidades && (
                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">
                        × {cascata.qtdLabel} unidades = Preço Final Justo
                      </span>
                      <span className="font-mono text-sm font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                        {formatarMoedaBRL(cascata.precoTotal)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Box "O que fazer na prática" */}
              <div className="mt-3.5 rounded-lg border border-blue-500/20 bg-blue-500/[0.06] px-3.5 py-2.5 text-xs text-zinc-800 dark:text-zinc-200">
                <span className="font-semibold text-blue-700 dark:text-blue-300">
                  O que fazer na prática:{" "}
                </span>
                {obterOrientacaoPratica(
                  resultado,
                  modoEntrada,
                  temConfronto,
                  redutorCurtoLabel
                )}
              </div>
            </div>

            {/* 2. Card Economia do Governo (Conectado ao Preço Final) */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Economia do Governo na Compra Pública
                </h3>
                <span className="rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-emerald-700 dark:text-emerald-400">
                  Economia pública:{" "}
                  {formatarMoedaBRL(comparativoRedutor.economiaTotalReais)}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-blue-500/30 bg-blue-500/[0.07] p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-blue-800 dark:text-blue-300">
                      {resultado.aplicaRedutorGov
                        ? `Para o Governo (desconto ${redutorCurtoLabel})`
                        : "Para o Governo (sem desconto gov.)"}
                    </span>
                    <span className="font-mono text-[11px] font-medium tabular-nums text-blue-700 dark:text-blue-400">
                      {formatarPct(comparativoRedutor.aliqComRedutor)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                    {formatarMoedaBRL(resultado.cenarioAtivo.precoTotalAuditado)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-600 dark:text-zinc-400">
                    CBS + IBS:{" "}
                    {formatarMoedaBRL(comparativoRedutor.totalComRedutorQtd)}
                  </p>
                </div>

                <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#18181B]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
                      Para o Mercado Privado (alíquota cheia)
                    </span>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-500">
                      {formatarPct(comparativoRedutor.aliqSemRedutor)}
                    </span>
                  </div>
                  <p className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-zinc-800 dark:text-zinc-200">
                    {formatarMoedaBRL(comparativoRedutor.precoTotalSemRedutor)}
                  </p>
                  <p className="mt-1 font-mono text-[11px] tabular-nums text-zinc-500">
                    CBS + IBS:{" "}
                    {formatarMoedaBRL(comparativoRedutor.totalSemRedutorQtd)}
                  </p>
                </div>
              </div>
            </div>

            {/* 3. Dois cenários de ICMS/ISS (clicáveis e sincronizados) */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Dois cenários de {tributoPorDentroNome} (clique para alternar)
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
                    subtitulo: "Mais seguro para o órgão na dúvida",
                    cenario: comparativoIvaBase.cenarioSemIva,
                    ativo: !configSessao.ivaNaBaseIcmsIss,
                    valorSwitch: false,
                  },
                  {
                    titulo: "Cenário B · IVA na Base",
                    subtitulo: `CBS/IBS entram na base do ${tributoPorDentroNome}`,
                    cenario: comparativoIvaBase.cenarioComIva,
                    ativo: configSessao.ivaNaBaseIcmsIss,
                    valorSwitch: true,
                  },
                ].map((c) => (
                  <button
                    key={c.titulo}
                    type="button"
                    onClick={() =>
                      atualizarConfigSessao({
                        ivaNaBaseIcmsIss: c.valorSwitch,
                      })
                    }
                    className={`rounded-lg border p-3.5 text-left transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                      c.ativo
                        ? "border-blue-500/40 bg-blue-500/[0.07]"
                        : "border-zinc-900/[0.08] bg-zinc-50 hover:border-zinc-900/20 dark:border-white/[0.08] dark:bg-[#18181B] dark:hover:border-white/20"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-zinc-900 dark:text-zinc-100">
                        {c.titulo}
                      </span>
                      {c.ativo && (
                        <span className="rounded-full border border-blue-500/30 bg-blue-500/12 px-2 py-0.5 font-mono text-[10px] font-medium text-blue-700 dark:text-blue-300">
                          ATIVO
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] text-zinc-500">
                      {c.subtitulo}
                    </p>
                    <p className="mt-2 font-mono text-lg font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                      {formatarMoedaBRL(c.cenario.precoTotalAuditado)}
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500">
                      {tributoPorDentroNome}{" "}
                      {formatarMoedaBRL(c.cenario.valorIcmsIss)} · Unit.{" "}
                      {formatarMoedaBRL(c.cenario.precoUnitarioAuditado)}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* 4. Parecer e Fórmula Técnica (Limpo + Fix do bug 1. 1.) */}
            <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-5 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                    Parecer Técnico &amp; Memória de Cálculo
                  </h3>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    Texto formal auditável pronto para colar no SEI, ETP ou
                    despacho.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleCopiarFundamentacao()}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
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
                      <span>Copiar parecer p/ SEI / ETP</span>
                    </>
                  )}
                </button>
              </div>

              <details className="mt-3.5 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#09090B]">
                <summary className="cursor-pointer select-none text-xs font-medium text-blue-600 hover:underline dark:text-blue-400">
                  Ver memória de cálculo detalhada (
                  {resultado.equacoesPassoAPasso.length} passos)
                </summary>

                <div className="mt-3 space-y-3 border-t border-zinc-900/[0.08] pt-3 font-mono text-[11px] tabular-nums text-zinc-700 dark:border-white/[0.08] dark:text-zinc-300">
                  <ol className="space-y-1.5">
                    {resultado.equacoesPassoAPasso.map((eq, i) => (
                      <li key={i} className="leading-relaxed">
                        <span className="mr-2 text-zinc-500">{i + 1}.</span>
                        {limparNumeracaoPasso(eq)}
                      </li>
                    ))}
                  </ol>

                  <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-zinc-900/[0.06] bg-white p-3 leading-relaxed text-zinc-600 dark:border-white/[0.06] dark:bg-[#111113] dark:text-zinc-400">
                    {resultado.memoriaCalculoTextoFormal}
                  </pre>
                </div>
              </details>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-6 text-center text-xs text-zinc-500 obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
            Preencha os parâmetros ao lado para visualizar o preço justo na
            hora.
          </div>
        )}
      </section>
    </div>
  );
}
