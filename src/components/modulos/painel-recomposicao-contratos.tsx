"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Layers,
  Loader2,
  Scale,
  Search,
  ShieldAlert,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import { BotaoComoUsar, DicaCampo } from "@/components/ui/guia-tela";
import { CampoCnpj } from "@/components/ui/campo-cnpj";
import { formatarCodigoCatalogo } from "@/components/ui/fiscal-badge";
import {
  extrairSugestoesCatalogo,
  type CatalogoItemSugestao,
} from "@/components/simulador/painel-simulador";
import {
  CENARIOS_EXEMPLO_RECOMPOSICAO,
  CUSTO_ADITIVO_PADRAO,
  agruparPorContrato,
  calcularRecomposicaoContrato,
  formatarMoedaPtBr,
  formatarNumeroPtBr,
  gerarTextoDecisaoSei,
  gerarTextoNotificacaoEmpresa,
  resumirCarteiraRecomposicao,
  rotuloRegime2026,
  rotuloVereditoCurto,
  type AssinaturaContrato,
  type RegimeContrato2026,
  type ResultadoRecomposicaoContrato,
  type ResumoCarteiraRecomposicao,
  type ResumoContratoAgrupado,
  type TipoObjetoContrato,
  type VereditoRecomposicao,
} from "@/lib/fiscal/recomposicao-contratos";
import type { ConsultaCnpjResultado } from "@/lib/cnpj/consulta-cnpj";
import type { ResultadoConsultaReceita } from "@/types/auditoria";
import { d, tentarConverterDecimal } from "@/lib/fiscal/arredondamento";

interface SugestaoComRegra extends CatalogoItemSugestao {
  regra?: ResultadoConsultaReceita;
}

type ModoTela = "individual" | "lote";
type FiltroCarteira =
  | "TODOS"
  | "OFICIO"
  | "CORTAR"
  | "DEFERIR"
  | "BAIXA_MAT";
type VisaoCarteira = "ITENS" | "CONTRATOS";

interface EstiloVeredito {
  tituloBanner: string;
  badgeClasse: string;
  cardBorder: string;
}

function obterEstiloVeredito(v: VereditoRecomposicao): EstiloVeredito {
  switch (v) {
    case "AGIR_DE_OFICIO":
      return {
        tituloBanner: "RECOMENDA AGIR DE OFÍCIO · REDUÇÃO (ART. 375)",
        badgeClasse:
          "border-emerald-500/40 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
        cardBorder: "border-emerald-500/35",
      };
    case "INDEFERIMENTO_COM_OFICIO":
      return {
        tituloBanner: "INDEFERIR AUMENTO E AGIR DE OFÍCIO PARA REDUZIR",
        badgeClasse:
          "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300",
        cardBorder: "border-red-500/35",
      };
    case "DEFERIMENTO_INTEGRAL":
      return {
        tituloBanner: "DEFERIMENTO INTEGRAL",
        badgeClasse:
          "border-emerald-500/35 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
        cardBorder: "border-emerald-500/30",
      };
    case "DEFERIMENTO_PARCIAL":
      return {
        tituloBanner: "DEFERIMENTO PARCIAL (COM GLOSA)",
        badgeClasse:
          "border-amber-500/40 bg-amber-500/15 text-amber-700 dark:text-amber-300",
        cardBorder: "border-amber-500/35",
      };
    case "INDEFERIMENTO":
      return {
        tituloBanner: "INDEFERIMENTO",
        badgeClasse:
          "border-red-500/40 bg-red-500/15 text-red-700 dark:text-red-300",
        cardBorder: "border-red-500/35",
      };
    case "AGUARDAR_REQUERIMENTO":
      return {
        tituloBanner: "NÃO REAJUSTAR DE OFÍCIO · AGUARDAR PEDIDO",
        badgeClasse:
          "border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300",
        cardBorder: "border-amber-500/30",
      };
    case "SEM_ALTERACAO":
      return {
        tituloBanner: "MANTER PREÇO ATUAL (0,00%)",
        badgeClasse:
          "border-zinc-500/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
        cardBorder: "border-zinc-500/25",
      };
  }
}

export function PainelRecomposicaoContratos() {
  const { configSessao, setAbaAtiva } = useAuditor();
  const [modoTela, setModoTela] = useState<ModoTela>("individual");

  // --- Estado Modo 1: Contrato Individual ---
  const [assinatura, setAssinatura] = useState<AssinaturaContrato>("ATE_2026");
  const [numeroContrato, setNumeroContrato] = useState("CT 014/2026");
  const [fornecedor, setFornecedor] = useState("");
  const [descricao, setDescricao] = useState("");
  const [regime2026, setRegime2026] = useState<RegimeContrato2026>("LUCRO_REAL");
  const [tipoObjeto, setTipoObjeto] = useState<TipoObjetoContrato>("MERCADORIA");
  const [precoAtual2026, setPrecoAtual2026] = useState("1000,00");
  const [saldoRestante2027, setSaldoRestante2027] = useState("100");
  const [houvePedidoUi, setHouvePedidoUi] = useState(false);
  const [precoPedidoEmpresa, setPrecoPedidoEmpresa] = useState("");
  const [ivaNaBase, setIvaNaBase] = useState(configSessao.ivaNaBaseIcmsIss);

  // Busca opcional NCM/NBS RFB
  const [termoCatalogo, setTermoCatalogo] = useState("");
  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<SugestaoComRegra[]>([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [itemCatalogoSelecionado, setItemCatalogoSelecionado] =
    useState<SugestaoComRegra | null>(null);
  const [reducaoSetorialManual, setReducaoSetorialManual] = useState("0");
  const [monofasicoManual, setMonofasicoManual] = useState(false);
  const [fundamentoReceita, setFundamentoReceita] = useState<string | undefined>(
    undefined
  );

  // Gaveta avançada recolhida
  const [gavetaAberta, setGavetaAberta] = useState(false);
  const [aliqCustom, setAliqCustom] = useState("");
  const [dispensaPresencial, setDispensaPresencial] = useState(false);
  const [custoAditivo, setCustoAditivo] = useState(CUSTO_ADITIVO_PADRAO);

  const [copiadoTipo, setCopiadoTipo] = useState<"sei" | "empresa" | null>(null);

  // --- Estado Modo 2: Carteira em Lote (.xlsx) ---
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [processandoLote, setProcessandoLote] = useState(false);
  const [exportandoLote, setExportandoLote] = useState(false);
  const [erroLote, setErroLote] = useState<string | null>(null);
  const [nomeArquivoLote, setNomeArquivoLote] = useState<string | null>(null);
  const [itensLote, setItensLote] = useState<ResultadoRecomposicaoContrato[]>([]);
  const [agrupadosLote, setAgrupadosLote] = useState<ResumoContratoAgrupado[]>([]);
  const [resumoLote, setResumoLote] = useState<ResumoCarteiraRecomposicao | null>(null);
  const [filtroCarteira, setFiltroCarteira] = useState<FiltroCarteira>("TODOS");
  const [visaoCarteira, setVisaoCarteira] = useState<VisaoCarteira>("ITENS");
  const [itemDrawer, setItemDrawer] = useState<ResultadoRecomposicaoContrato | null>(null);
  const [copiadoDrawer, setCopiadoDrawer] = useState<"sei" | "empresa" | null>(null);

  // Sincroniza busca opcional no catálogo RFB
  useEffect(() => {
    const q = termoCatalogo.trim();
    if (q.length < 2) {
      setSugestoesCatalogo([]);
      setBuscandoCatalogo(false);
      return;
    }
    let ativo = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBuscandoCatalogo(true);
      try {
        const tipoApi = tipoObjeto === "MERCADORIA" ? "BEM" : "SERVICO";
        const params = new URLSearchParams({
          q,
          tipo: tipoApi,
          limite: "6",
          incluirRegra: "true",
          dataReferencia: "2027-01-01",
        });
        const res = await fetch(`/api/catalogo?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok || !ativo) return;
        const data = (await res.json()) as unknown;
        if (ativo) {
          const base = extrairSugestoesCatalogo(data, tipoApi);
          const listaBruta = Array.isArray(data)
            ? (data as Array<Record<string, unknown>>)
            : [];
          const comRegra: SugestaoComRegra[] = base.map((s) => {
            const match = listaBruta.find(
              (raw) => String(raw.codigo ?? raw.ncm ?? raw.nbs ?? "") === s.codigo
            );
            return {
              ...s,
              regra: match?.regra as ResultadoConsultaReceita | undefined,
            };
          });
          setSugestoesCatalogo(comRegra);
        }
      } catch {
        if (ativo) setSugestoesCatalogo([]);
      } finally {
        if (ativo) setBuscandoCatalogo(false);
      }
    }, 180);

    return () => {
      ativo = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [termoCatalogo, tipoObjeto]);

  const aliqEfetivaLocal =
    aliqCustom.trim() ||
    (tipoObjeto === "MERCADORIA" ? configSessao.icmsPct : configSessao.issPct);

  const temAjusteAvancado =
    aliqCustom.trim().length > 0 ||
    reducaoSetorialManual !== "0" ||
    dispensaPresencial ||
    monofasicoManual ||
    custoAditivo !== CUSTO_ADITIVO_PADRAO;

  // Cálculo instantâneo client-side (0ms)
  const resultadoIndividual = useMemo(() => {
    return calcularRecomposicaoContrato({
      numeroContrato,
      fornecedor,
      descricao:
        descricao.trim() || itemCatalogoSelecionado?.descricao || undefined,
      tipoObjeto,
      codigoNcmNbs: itemCatalogoSelecionado?.codigo,
      fundamentoReceita,
      regime2026,
      assinatura,
      precoAtual2026,
      saldoRestante2027,
      precoPedidoEmpresa: houvePedidoUi ? precoPedidoEmpresa : undefined,
      aliqIcmsIssPct: aliqEfetivaLocal,
      ufReferencia: configSessao.uf,
      reducaoSetorialPct: reducaoSetorialManual,
      dispensaPresencial,
      monofasico: monofasicoManual,
      ivaNaBaseIcmsIss: ivaNaBase,
      custoAdministrativoAditivo: custoAditivo,
    });
  }, [
    numeroContrato,
    fornecedor,
    descricao,
    itemCatalogoSelecionado,
    tipoObjeto,
    fundamentoReceita,
    regime2026,
    assinatura,
    precoAtual2026,
    saldoRestante2027,
    houvePedidoUi,
    precoPedidoEmpresa,
    aliqEfetivaLocal,
    configSessao.uf,
    reducaoSetorialManual,
    dispensaPresencial,
    monofasicoManual,
    ivaNaBase,
    custoAditivo,
  ]);

  const estiloVeredito = obterEstiloVeredito(resultadoIndividual.veredito);

  function aplicarResultadoCnpj(res: ConsultaCnpjResultado) {
    if (res.razaoSocial) {
      setFornecedor(res.razaoSocial);
    }
    if (res.regime2026 === "SIMPLES_DAS") {
      setRegime2026("SIMPLES_DAS");
    } else if (res.regime2026 === "LUCRO_PRESUMIDO") {
      setRegime2026("LUCRO_PRESUMIDO");
    } else if (res.regime2026 === "LUCRO_REAL") {
      setRegime2026("LUCRO_REAL");
    }
  }

  function selecionarItemCatalogo(item: SugestaoComRegra) {
    setItemCatalogoSelecionado(item);
    setTermoCatalogo("");
    setSugestoesCatalogo([]);
    if (!descricao.trim()) {
      setDescricao(item.descricao);
    }
    const opcoes = item.regra?.opcoes ?? [];
    const op =
      opcoes.length <= 1
        ? opcoes[0]
        : [...opcoes].sort((a, b) => d(a.reducaoCbsPct).cmp(d(b.reducaoCbsPct)))[0];
    if (op) {
      setReducaoSetorialManual(op.reducaoCbsPct || "0");
      setMonofasicoManual(Boolean(op.aliquotaUniformeMonofasica));
      setFundamentoReceita(op.fundamentoLegal || undefined);
    } else {
      setReducaoSetorialManual("0");
      setMonofasicoManual(false);
      setFundamentoReceita(undefined);
    }
  }

  function limparItemCatalogo() {
    setItemCatalogoSelecionado(null);
    setReducaoSetorialManual("0");
    setMonofasicoManual(false);
    setFundamentoReceita(undefined);
  }

  async function copiarTexto(
    texto: string,
    tipo: "sei" | "empresa",
    isDrawer = false
  ) {
    try {
      await navigator.clipboard.writeText(texto);
      if (isDrawer) {
        setCopiadoDrawer(tipo);
        setTimeout(() => setCopiadoDrawer(null), 2000);
      } else {
        setCopiadoTipo(tipo);
        setTimeout(() => setCopiadoTipo(null), 2000);
      }
    } catch {
      // Silencioso em navegadores sem permissão clipboard
    }
  }

  // --- Handlers Modo 2 (Carteira em Lote) ---
  function baixarPlanilhaModelo() {
    window.location.href = "/api/recomposicao/lote";
  }

  async function processarArquivoLote(file: File) {
    setErroLote(null);
    setProcessandoLote(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("uf", configSessao.uf);
      fd.append("icmsPct", configSessao.icmsPct);
      fd.append("issPct", configSessao.issPct);
      fd.append("ivaNaBaseIcmsIss", String(ivaNaBase));
      fd.append("custoAdministrativoAditivo", custoAditivo);

      const res = await fetch("/api/recomposicao/lote", {
        method: "POST",
        body: fd,
      });
      const data = (await res.json()) as {
        error?: string;
        arquivo?: string;
        itens?: ResultadoRecomposicaoContrato[];
        agrupados?: ResumoContratoAgrupado[];
        resumo?: ResumoCarteiraRecomposicao;
      };
      if (!res.ok || !data.itens || !data.agrupados || !data.resumo) {
        throw new Error(data.error || "Não foi possível auditar a planilha.");
      }
      setNomeArquivoLote(data.arquivo || file.name);
      setItensLote(data.itens);
      setAgrupadosLote(data.agrupados);
      setResumoLote(data.resumo);
      setFiltroCarteira("TODOS");
      setVisaoCarteira("ITENS");
    } catch (err) {
      setErroLote(
        err instanceof Error ? err.message : "Erro ao processar planilha."
      );
    } finally {
      setProcessandoLote(false);
    }
  }

  function testarCom5Exemplos() {
    setErroLote(null);
    const resultados = CENARIOS_EXEMPLO_RECOMPOSICAO.map((ex) =>
      calcularRecomposicaoContrato({
        ...ex,
        ufReferencia: configSessao.uf,
        ivaNaBaseIcmsIss: ivaNaBase,
      })
    );
    const agrupados = agruparPorContrato(resultados);
    const resumo = resumirCarteiraRecomposicao(resultados, agrupados);
    setNomeArquivoLote("Carteira Exemplo (5 contratos reais)");
    setItensLote(resultados);
    setAgrupadosLote(agrupados);
    setResumoLote(resumo);
    setFiltroCarteira("TODOS");
    setVisaoCarteira("ITENS");
  }

  async function exportarRelatorioCarteira() {
    if (itensLote.length === 0) return;
    setExportandoLote(true);
    try {
      const res = await fetch("/api/recomposicao/lote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modo: "exportar", itens: itensLote }),
      });
      if (!res.ok) throw new Error("Falha ao gerar relatório .xlsx");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "relatorio-recomposicao-contratos-2027.xlsx";
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErroLote(
        err instanceof Error ? err.message : "Erro ao exportar relatório."
      );
    } finally {
      setExportandoLote(false);
    }
  }

  const itensFiltrados = useMemo(() => {
    return itensLote.filter((item) => {
      if (filtroCarteira === "TODOS") return true;
      if (filtroCarteira === "OFICIO") {
        return (
          item.veredito === "AGIR_DE_OFICIO" ||
          item.veredito === "INDEFERIMENTO_COM_OFICIO"
        );
      }
      if (filtroCarteira === "CORTAR") {
        return (
          item.veredito === "INDEFERIMENTO" ||
          item.veredito === "INDEFERIMENTO_COM_OFICIO" ||
          item.veredito === "DEFERIMENTO_PARCIAL"
        );
      }
      if (filtroCarteira === "DEFERIR") {
        return (
          item.veredito === "DEFERIMENTO_INTEGRAL" ||
          item.veredito === "DEFERIMENTO_PARCIAL"
        );
      }
      return item.materialidade === "BAIXA_MATERIALIDADE";
    });
  }, [itensLote, filtroCarteira]);

  return (
    <div className="space-y-6">
      {/* Cabeçalho + Seletor de 2 Modos */}
      <div className="flex flex-col gap-4 border-b border-zinc-900/[0.08] pb-5 dark:border-white/[0.08] sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1.5">
          <div className="inline-flex items-center gap-2 rounded-full border border-blue-500/25 bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-medium text-blue-700 dark:text-blue-300">
            <Scale className="h-3 w-3" />
            <span>Art. 374 e 375 · LC 214/2025 + Res. Senado 61/2026</span>
          </div>
          <h1 className="text-xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sm:text-2xl">
            Recomposição de Contratos e Atas (Bens e Serviços)
          </h1>
          <p className="max-w-3xl text-sm text-zinc-600 dark:text-zinc-400">
            Analise pedidos de reequilíbrio ou revise contratos vigentes de compras e serviços comuns (para terceirização de mão de obra exclusiva, use o{" "}
            <button
              type="button"
              onClick={() => setAbaAtiva("reequilibrio")}
              className="font-medium text-blue-600 underline decoration-blue-500/40 underline-offset-2 hover:text-blue-500 dark:text-blue-400"
            >
              módulo IN 05/2017
            </button>
            ).
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <BotaoComoUsar tela="recomposicao" />
        </div>
      </div>

      {/* Seletor de 2 modos */}
      <div className="ui-segmented-track inline-flex rounded-xl p-1">
        <button
          type="button"
          onClick={() => setModoTela("individual")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
            modoTela === "individual"
              ? "ui-segmented-active"
              : "ui-segmented-idle"
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          Analisar 1 Contrato / Pedido
        </button>
        <button
          type="button"
          onClick={() => setModoTela("lote")}
          className={`flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-all ${
            modoTela === "lote"
              ? "ui-segmented-active"
              : "ui-segmented-idle"
          }`}
        >
          <FileSpreadsheet className="h-3.5 w-3.5" />
          Revisar Carteira em Lote (.xlsx)
          {itensLote.length > 0 && (
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                modoTela === "lote"
                  ? "bg-white/20 text-white"
                  : "bg-zinc-900/[0.08] text-zinc-700 dark:bg-white/10 dark:text-zinc-200"
              }`}
            >
              {itensLote.length}
            </span>
          )}
        </button>
      </div>

      {/* MODO 1: CONTRATO INDIVIDUAL */}
      {modoTela === "individual" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Coluna Esquerda (5 cols): 3 Passos Numerados */}
          <div className="space-y-4 lg:col-span-5">
            {/* Passo 1 */}
            <section className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                    1
                  </span>
                  <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Dados do contrato e vigência
                  </h2>
                </div>
                <DicaCampo texto="Contratos assinados já em 2027 foram firmados sob a lei nova e não têm direito a recomposição pela Reforma." />
              </div>

              {/* Toggle Vigência */}
              <div className="mb-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAssinatura("ATE_2026")}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    assinatura === "ATE_2026"
                      ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-[#D6D1C6] bg-[#F6F3EC] text-[#4E5563] hover:bg-[#ECE8DF] hover:text-[#16181D] dark:border-white/10 dark:bg-[#161B26] dark:text-[#9CA6B8] dark:hover:bg-[#1E2534] dark:hover:text-[#F1F4F9]"
                  }`}
                >
                  <div className="font-semibold">Assinado até 2026</div>
                  <div className="text-[11px] opacity-80">Elegível à revisão</div>
                </button>
                <button
                  type="button"
                  onClick={() => setAssinatura("EM_2027")}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    assinatura === "EM_2027"
                      ? "border-red-500 bg-red-500/10 text-red-700 dark:text-red-300"
                      : "border-[#D6D1C6] bg-[#F6F3EC] text-[#4E5563] hover:bg-[#ECE8DF] hover:text-[#16181D] dark:border-white/10 dark:bg-[#161B26] dark:text-[#9CA6B8] dark:hover:bg-[#1E2534] dark:hover:text-[#F1F4F9]"
                  }`}
                >
                  <div className="font-semibold">Assinado já em 2027</div>
                  <div className="text-[11px] opacity-80">Não cabe recomposição</div>
                </button>
              </div>

              {/* Campos curtos p/ SEI */}
              <div className="mb-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="recomposicao-contrato-input"
                    className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
                  >
                    Nº Contrato ou ARP (opcional)
                  </label>
                  <input
                    id="recomposicao-contrato-input"
                    type="text"
                    value={numeroContrato}
                    onChange={(e) => setNumeroContrato(e.target.value)}
                    placeholder="Ex.: CT 014/2026"
                    className="w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-100"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Empresa contratada (opcional)
                  </label>
                  <input
                    type="text"
                    value={fornecedor}
                    onChange={(e) => setFornecedor(e.target.value)}
                    placeholder="Razão social"
                    className="w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 py-1.5 text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Consulta CNPJ reaproveitada */}
              <div className="mb-3">
                <CampoCnpj
                  modo="compacto"
                  rotulo="Consultar CNPJ da empresa (preenche o regime 2026 automático)"
                  ufSessao={configSessao.uf}
                  onResultado={aplicarResultadoCnpj}
                />
              </div>

              {/* 4 pills de Regime 2026 */}
              <div>
                <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  <span>Regime tributário da empresa em 2026</span>
                  <DicaCampo texto="Empresas no Lucro Real pagavam 9,25% de PIS/Cofins (tendem a cair em 2027). Lucro Presumido pagava 3,65%. Simples Nacional/MEI e Híbrido não têm direito a recomposição." />
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ["LUCRO_REAL", "Lucro Real (9,25%)"],
                      ["LUCRO_PRESUMIDO", "Lucro Presumido (3,65%)"],
                      ["SIMPLES_DAS", "Simples Nacional / MEI"],
                      ["SIMPLES_HIBRIDO", "Simples Híbrido"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setRegime2026(val)}
                      className={`rounded-lg border px-2.5 py-1.5 text-left text-xs font-medium transition-colors ${
                        regime2026 === val
                          ? "border-blue-500 bg-blue-500/15 text-blue-700 dark:text-blue-300"
                          : "border-[#D6D1C6] bg-[#F6F3EC] text-[#4E5563] hover:bg-[#ECE8DF] hover:text-[#16181D] dark:border-white/10 dark:bg-[#161B26] dark:text-[#9CA6B8] dark:hover:bg-[#1E2534] dark:hover:text-[#F1F4F9]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </section>

            {/* Passo 2 */}
            <section className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                  2
                </span>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  O que o contrato fornece?
                </h2>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setTipoObjeto("MERCADORIA");
                    limparItemCatalogo();
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tipoObjeto === "MERCADORIA"
                      ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400"
                  }`}
                >
                  <div className="font-semibold">Produto / Mercadoria</div>
                  <div className="text-[11px] opacity-80">ICMS ({configSessao.uf}) · NCM</div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTipoObjeto("SERVICO");
                    limparItemCatalogo();
                  }}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    tipoObjeto === "SERVICO"
                      ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400"
                  }`}
                >
                  <div className="font-semibold">Serviço comum</div>
                  <div className="text-[11px] opacity-80">ISS ({configSessao.issPct}%) · NBS</div>
                </button>
              </div>

              {/* Busca opcional NCM/NBS na Receita */}
              <div className="relative mb-3">
                <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                  Buscar {tipoObjeto === "MERCADORIA" ? "NCM ou produto" : "NBS ou serviço"} na base RFB (opcional — puxa Cesta Básica, Saúde ou Monofásico)
                </label>
                {itemCatalogoSelecionado ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-2 text-xs">
                    <div className="min-w-0">
                      <span className="font-mono font-semibold text-blue-700 dark:text-blue-300">
                        {formatarCodigoCatalogo(
                          itemCatalogoSelecionado.codigo,
                          itemCatalogoSelecionado.tipo
                        )}
                      </span>{" "}
                      <span className="text-zinc-700 dark:text-zinc-200">
                        {itemCatalogoSelecionado.descricao}
                      </span>
                      {monofasicoManual && (
                        <span className="ml-1.5 rounded bg-red-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:text-red-300">
                          Monofásico
                        </span>
                      )}
                      {(tentarConverterDecimal(reducaoSetorialManual).valor?.gt(0) ??
                        false) && (
                        <span className="ml-1.5 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                          Redução -{formatarNumeroPtBr(reducaoSetorialManual)}%
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={limparItemCatalogo}
                      className="rounded p-1 text-zinc-500 hover:bg-white/10 hover:text-zinc-200"
                      title="Remover item"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-zinc-400" />
                    <input
                      type="text"
                      value={termoCatalogo}
                      onChange={(e) => setTermoCatalogo(e.target.value)}
                      placeholder={
                        tipoObjeto === "MERCADORIA"
                          ? "Ex.: 1006.30.21 (Arroz) ou 2710.19.21 (Diesel)"
                          : "Ex.: saúde, manutenção, engenharia..."
                      }
                      className="w-full rounded-lg border border-zinc-900/[0.10] bg-zinc-50 py-1.5 pl-8 pr-8 text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-100"
                    />
                    {buscandoCatalogo && (
                      <Loader2 className="absolute right-2.5 top-2 h-3.5 w-3.5 animate-spin text-blue-500" />
                    )}
                    {sugestoesCatalogo.length > 0 && (
                      <div className="absolute z-20 mt-1 max-h-56 w-full overflow-auto rounded-lg border border-zinc-900/[0.12] bg-white p-1 shadow-xl dark:border-white/[0.12] dark:bg-[#141417]">
                        {sugestoesCatalogo.map((s) => (
                          <button
                            key={`${s.tipo}-${s.codigo}`}
                            type="button"
                            onClick={() => selecionarItemCatalogo(s)}
                            className="flex w-full items-start justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs hover:bg-blue-500/10"
                          >
                            <div className="min-w-0">
                              <div className="font-mono font-semibold text-blue-600 dark:text-blue-400">
                                {formatarCodigoCatalogo(s.codigo, s.tipo)}
                              </div>
                              <div className="truncate text-zinc-700 dark:text-zinc-300">
                                {s.descricao}
                              </div>
                            </div>
                            {s.regra?.opcoes?.[0]?.reducaoCbsPct &&
                              Number(s.regra.opcoes[0].reducaoCbsPct) > 0 && (
                                <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-600 dark:text-emerald-300">
                                  -{s.regra.opcoes[0].reducaoCbsPct}%
                                </span>
                              )}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Gaveta recolhida */}
              <div className="rounded-lg border border-zinc-900/[0.08] bg-zinc-50/70 dark:border-white/[0.08] dark:bg-white/[0.02]">
                <button
                  type="button"
                  onClick={() => setGavetaAberta((v) => !v)}
                  className="flex w-full items-center justify-between px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  <span className="flex items-center gap-2">
                    Ajustar ICMS/ISS, redução manual ou exceções
                    {temAjusteAvancado && (
                      <span className="rounded-full bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Ajustado
                      </span>
                    )}
                  </span>
                  {gavetaAberta ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                </button>
                {gavetaAberta && (
                  <div className="space-y-3 border-t border-zinc-900/[0.08] p-3 dark:border-white/[0.08]">
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500">
                          {tipoObjeto === "MERCADORIA" ? "ICMS (%)" : "ISS (%)"}
                        </label>
                        <input
                          type="text"
                          value={aliqCustom}
                          onChange={(e) => setAliqCustom(e.target.value)}
                          placeholder={
                            tipoObjeto === "MERCADORIA"
                              ? configSessao.icmsPct
                              : configSessao.issPct
                          }
                          className="w-full rounded-md border border-zinc-900/[0.10] bg-white px-2 py-1 font-mono text-xs dark:border-white/[0.10] dark:bg-[#09090B]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] text-zinc-500">
                          Redução setorial (%)
                        </label>
                        <input
                          type="text"
                          value={reducaoSetorialManual}
                          onChange={(e) => setReducaoSetorialManual(e.target.value)}
                          placeholder="0, 60 ou 100"
                          className="w-full rounded-md border border-zinc-900/[0.10] bg-white px-2 py-1 font-mono text-xs dark:border-white/[0.10] dark:bg-[#09090B]"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-zinc-500">
                        Custo mínimo de aditivo para materialidade (R$)
                      </label>
                      <input
                        type="text"
                        value={custoAditivo}
                        onChange={(e) => setCustoAditivo(e.target.value)}
                        className="w-full rounded-md border border-zinc-900/[0.10] bg-white px-2 py-1 font-mono text-xs dark:border-white/[0.10] dark:bg-[#09090B]"
                      />
                    </div>
                    <div className="flex flex-wrap gap-3 text-xs">
                      <label className="flex cursor-pointer items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={monofasicoManual}
                          onChange={(e) => setMonofasicoManual(e.target.checked)}
                          className="rounded border-zinc-400"
                        />
                        Combustível / Monofásico (Art. 472, II)
                      </label>
                      <label className="flex cursor-pointer items-center gap-1.5 text-zinc-700 dark:text-zinc-300">
                        <input
                          type="checkbox"
                          checked={dispensaPresencial}
                          onChange={(e) => setDispensaPresencial(e.target.checked)}
                          className="rounded border-zinc-400"
                        />
                        Compra presencial sem redutor 39,7%
                      </label>
                    </div>
                  </div>
                )}
              </div>
            </section>

            {/* Passo 3 */}
            <section className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-3 flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-blue-600 text-[11px] font-bold text-white">
                  3
                </span>
                <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Preço atual, saldo e pedido da empresa
                </h2>
              </div>

              <div className="mb-3 grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    Preço Atual 2026 (R$)
                  </label>
                  <input
                    type="text"
                    value={precoAtual2026}
                    onChange={(e) => setPrecoAtual2026(e.target.value)}
                    placeholder="1000,00"
                    className="w-full rounded-lg border border-zinc-900/[0.12] bg-zinc-50 px-3 py-2 font-mono text-sm font-semibold tabular-nums text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.12] dark:bg-[#09090B] dark:text-zinc-100"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                    <span>Saldo em 2027 (Qtd/Meses)</span>
                    <DicaCampo texto="Informe quantas unidades ou meses ainda serão pagos em 2027 para calcular o impacto financeiro total e saber se vale formalizar aditivo." />
                  </div>
                  <input
                    type="text"
                    value={saldoRestante2027}
                    onChange={(e) => setSaldoRestante2027(e.target.value)}
                    placeholder="100"
                    className="w-full rounded-lg border border-zinc-900/[0.12] bg-zinc-50 px-3 py-2 font-mono text-sm font-semibold tabular-nums text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.12] dark:bg-[#09090B] dark:text-zinc-100"
                  />
                </div>
              </div>

              {/* Seletor de Cenário de Entrada */}
              <div className="space-y-2">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setHouvePedidoUi(false)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      !houvePedidoUi
                        ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400"
                    }`}
                  >
                    <div className="font-semibold">Revisão preventiva</div>
                    <div className="text-[11px] opacity-80">
                      A empresa NÃO pediu (avalia Agir de Ofício)
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setHouvePedidoUi(true)}
                    className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                      houvePedidoUi
                        ? "border-blue-500 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                        : "border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-400"
                    }`}
                  >
                    <div className="font-semibold">A empresa pediu aumento</div>
                    <div className="text-[11px] opacity-80">
                      Emitir Deferimento, Glosa ou Indeferimento
                    </div>
                  </button>
                </div>

                {houvePedidoUi && (
                  <div className="rounded-lg border border-blue-500/25 bg-blue-500/5 p-3">
                    <label className="mb-1 block text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                      Preço pedido pela empresa (R$ unitário ou mensal)
                    </label>
                    <input
                      type="text"
                      value={precoPedidoEmpresa}
                      onChange={(e) => setPrecoPedidoEmpresa(e.target.value)}
                      placeholder="Ex.: 1063,32"
                      className="w-full rounded-lg border border-blue-500/35 bg-white px-3 py-2 font-mono text-sm font-semibold tabular-nums text-zinc-900 focus:border-blue-500 focus:outline-none dark:bg-[#09090B] dark:text-zinc-100"
                    />
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* Coluna Direita Sticky (7 cols): Veredito + Cascata Transparente */}
          <div className="space-y-4 lg:sticky lg:top-20 lg:col-span-7">
            {/* Card Hero de Veredito */}
            <div
              className={`rounded-xl border bg-white p-5 shadow-sm dark:bg-[#111113] ${estiloVeredito.cardBorder}`}
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold tracking-wide ${estiloVeredito.badgeClasse}`}
                >
                  {resultadoIndividual.veredito === "AGIR_DE_OFICIO" ||
                  resultadoIndividual.veredito === "DEFERIMENTO_INTEGRAL" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : resultadoIndividual.veredito === "INDEFERIMENTO" ||
                    resultadoIndividual.veredito === "INDEFERIMENTO_COM_OFICIO" ? (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  ) : (
                    <AlertTriangle className="h-3.5 w-3.5" />
                  )}
                  {estiloVeredito.tituloBanner}
                </span>

                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                    resultadoIndividual.materialidade === "PRIORITARIO"
                      ? "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-zinc-500/25 bg-zinc-500/10 text-zinc-600 dark:text-zinc-400"
                  }`}
                >
                  {resultadoIndividual.materialidade === "PRIORITARIO"
                    ? "Vale fazer aditivo"
                    : "Impacto baixo · avaliar custo"}
                </span>
              </div>

              {/* Placar de 3 KPIs */}
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="ui-well rounded-lg p-3">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {resultadoIndividual.houvePedido
                      ? "Preço Aprovado 2027"
                      : "Preço Justo 2027"}
                  </div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {formatarMoedaPtBr(resultadoIndividual.precoAprovado2027)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    Teto legal: {formatarMoedaPtBr(resultadoIndividual.precoTeto2027)}
                  </div>
                </div>

                <div className="ui-well rounded-lg p-3">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    Variação Tributária
                  </div>
                  <div
                    className={`mt-1 flex items-center gap-1 font-mono text-xl font-bold tabular-nums ${
                      Number(resultadoIndividual.variacaoPct) < 0
                        ? "text-emerald-600 dark:text-emerald-400"
                        : Number(resultadoIndividual.variacaoPct) > 0
                          ? "text-amber-600 dark:text-amber-400"
                          : "text-zinc-700 dark:text-zinc-300"
                    }`}
                  >
                    {Number(resultadoIndividual.variacaoPct) < 0 ? (
                      <ArrowDownRight className="h-4 w-4" />
                    ) : Number(resultadoIndividual.variacaoPct) > 0 ? (
                      <ArrowUpRight className="h-4 w-4" />
                    ) : null}
                    {Number(resultadoIndividual.variacaoPct) > 0 ? "+" : ""}
                    {formatarNumeroPtBr(resultadoIndividual.variacaoPct)}%
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {Number(resultadoIndividual.deltaUnitario) > 0 ? "+" : ""}
                    {formatarMoedaPtBr(resultadoIndividual.deltaUnitario)} / unid.
                  </div>
                </div>

                <div className="ui-well rounded-lg p-3">
                  <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    {Number(resultadoIndividual.excessoSaldoTotal) > 0
                      ? "Excesso Barrado (Glosa)"
                      : "Impacto no Saldo 2027"}
                  </div>
                  <div
                    className={`mt-1 font-mono text-xl font-bold tabular-nums ${
                      Number(resultadoIndividual.excessoSaldoTotal) > 0
                        ? "text-blue-600 dark:text-blue-400"
                        : Number(resultadoIndividual.impactoSaldo2027) < 0
                          ? "text-emerald-600 dark:text-emerald-400"
                          : "text-zinc-900 dark:text-zinc-100"
                    }`}
                  >
                    {Number(resultadoIndividual.excessoSaldoTotal) > 0
                      ? formatarMoedaPtBr(resultadoIndividual.excessoSaldoTotal)
                      : formatarMoedaPtBr(resultadoIndividual.impactoSaldo2027)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    Saldo 2027:{" "}
                    {formatarMoedaPtBr(resultadoIndividual.impactoSaldo2027)}
                  </div>
                </div>
              </div>

              {/* Box O que fazer agora na prática */}
              <div className="rounded-lg border border-blue-500/20 bg-blue-500/[0.07] p-3">
                <div className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-blue-700 dark:text-blue-300">
                  O que fazer agora na prática
                </div>
                <p className="text-xs leading-relaxed text-zinc-800 dark:text-zinc-200">
                  {resultadoIndividual.orientacaoPratica}
                </p>
              </div>
            </div>

            {/* Card Cascata Transparente: "De onde saiu cada número?" */}
            <CascataTransparente resultado={resultadoIndividual} />

            {/* Comparativo Cenário A vs. Cenário B */}
            {!resultadoIndividual.trava && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setIvaNaBase(false)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    !ivaNaBase
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-[#D6D1C6] bg-[#FCFBF9] hover:bg-[#F6F3EC] dark:border-white/10 dark:bg-[#161B26] dark:hover:bg-[#1E2534]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                    <span>Cenário A · Mais seguro (Recomendado)</span>
                    {!ivaNaBase && (
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                        Ativo
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaPtBr(resultadoIndividual.precoTetoCenarioA)}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-[#9CA6B8]">
                    Sem CBS/IBS na base do ICMS/ISS
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setIvaNaBase(true)}
                  className={`rounded-xl border p-3 text-left transition-colors ${
                    ivaNaBase
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-[#D6D1C6] bg-[#FCFBF9] hover:bg-[#F6F3EC] dark:border-white/10 dark:bg-[#161B26] dark:hover:bg-[#1E2534]"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                    <span>Cenário B · Com IVA na base</span>
                    {ivaNaBase && (
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                        Ativo
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-mono text-base font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaPtBr(resultadoIndividual.precoTetoCenarioB)}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-[#9CA6B8]">
                    Inclui CBS/IBS na base do ICMS/ISS
                  </div>
                </button>
              </div>
            )}

            {/* Barra de Ações 1-Clique */}
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  copiarTexto(gerarTextoDecisaoSei(resultadoIndividual), "sei")
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-blue-500"
              >
                {copiadoTipo === "sei" ? (
                  <>
                    <Check className="h-4 w-4" />
                    Parecer SEI copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar Parecer / Decisão p/ SEI
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  copiarTexto(
                    gerarTextoNotificacaoEmpresa(resultadoIndividual),
                    "empresa"
                  )
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-900/[0.12] bg-white px-4 py-2.5 text-xs font-semibold text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-white/[0.12] dark:bg-[#111113] dark:text-zinc-100 dark:hover:bg-white/[0.04]"
              >
                {copiadoTipo === "empresa" ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    Notificação copiada!
                  </>
                ) : (
                  <>
                    <Building2 className="h-4 w-4" />
                    Copiar Notificação p/ Empresa
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* MODO 2: CARTEIRA EM LOTE (.xlsx) */
        <div className="space-y-5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                void processarArquivoLote(f);
              }
              e.target.value = "";
            }}
          />

          {erroLote && (
            <div className="flex items-center justify-between rounded-xl border border-red-500/35 bg-red-500/10 px-4 py-3 text-xs text-red-700 dark:text-red-300">
              <span>{erroLote}</span>
              <button type="button" onClick={() => setErroLote(null)}>
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {itensLote.length === 0 ? (
            /* Estado Vazio: 1 card limpo */
            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                const f = e.dataTransfer.files?.[0];
                if (f) void processarArquivoLote(f);
              }}
              className="rounded-2xl border border-dashed border-zinc-900/[0.18] bg-white p-8 text-center dark:border-white/[0.15] dark:bg-[#111113]"
            >
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-600 dark:text-blue-400">
                {processandoLote ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : (
                  <FileSpreadsheet className="h-6 w-6" />
                )}
              </div>
              <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Revise toda a sua carteira de contratos e Atas de uma vez
              </h2>
              <p className="mx-auto mt-1 max-w-xl text-xs text-zinc-600 dark:text-zinc-400">
                Arraste sua planilha .xlsx ou .csv aqui, ou baixe nosso modelo pronto com exemplos e a aba explicativa &quot;Como preencher&quot;.
              </p>

              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={baixarPlanilhaModelo}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-blue-500"
                >
                  <Download className="h-4 w-4" />
                  Baixar Planilha Modelo (.xlsx)
                </button>
                <button
                  type="button"
                  disabled={processandoLote}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D6D1C6] bg-[#F6F3EC] px-4 py-2.5 text-xs font-semibold text-[#16181D] hover:bg-[#ECE8DF] dark:border-white/12 dark:bg-[#161B26] dark:text-[#F1F4F9] dark:hover:bg-[#1E2534]"
                >
                  <Upload className="h-4 w-4" />
                  Selecionar planilha preenchida
                </button>
                <button
                  type="button"
                  onClick={testarCom5Exemplos}
                  className="inline-flex items-center gap-2 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-500/15 dark:text-blue-300"
                >
                  <Sparkles className="h-4 w-4" />
                  Testar com 5 contratos exemplo
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t border-zinc-900/[0.06] pt-4 text-[11px] text-zinc-500 dark:border-white/[0.06]">
                <span>1. Baixe o modelo (.xlsx)</span>
                <span>→</span>
                <span>2. Preencha os contratos (veja a aba &quot;Como preencher&quot;)</span>
                <span>→</span>
                <span>3. Envie e descubra onde agir de ofício</span>
              </div>
            </div>
          ) : (
            /* Estado Carregado: Painel de Decisão da Carteira */
            <div className="space-y-4">
              {/* 4 KPI Cards */}
              {resumoLote && (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="ui-kpi-card ui-kpi-accent-neutral rounded-xl p-4">
                    <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Contratos / Itens Auditados
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                      {resumoLote.totalContratos}{" "}
                      <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
                        / {resumoLote.totalItens} itens
                      </span>
                    </div>
                    <div className="mt-1 truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                      {nomeArquivoLote}
                    </div>
                  </div>

                  <div className="ui-kpi-card ui-kpi-accent-emerald rounded-xl p-4">
                    <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                      Economia de Ofício a Recuperar
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      {formatarMoedaPtBr(resumoLote.economiaOficioTotal)}
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {resumoLote.qtdAgirDeOficio} item(ns) com redução (Art. 375)
                    </div>
                  </div>

                  <div className="ui-kpi-card ui-kpi-accent-cobalt rounded-xl p-4">
                    <div className="text-[11px] font-semibold text-zinc-600 dark:text-zinc-300">
                      Excesso Barrado em Pedidos
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                      {formatarMoedaPtBr(resumoLote.excessoBarradoTotal)}
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {resumoLote.qtdIndeferirOuCortar} pedido(s) glosados ou indeferidos
                    </div>
                  </div>

                  <div className="ui-kpi-card ui-kpi-accent-amber rounded-xl p-4">
                    <div className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Acréscimos Aprováveis
                    </div>
                    <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-600 dark:text-amber-400">
                      {formatarMoedaPtBr(resumoLote.acrescimoAprovadoTotal)}
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                      {resumoLote.qtdDeferir} deferimento(s) dentro do teto
                    </div>
                  </div>
                </div>
              )}

              {/* Barra de Filtros + Toggle de Visão + Exportar */}
              <div className="ui-surface flex flex-wrap items-center justify-between gap-3 rounded-xl p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      ["TODOS", `Todos (${itensLote.length})`],
                      ["OFICIO", "Agir de Ofício"],
                      ["CORTAR", "Indeferir / Cortar"],
                      ["DEFERIR", "Deferir"],
                      ["BAIXA_MAT", "Baixa Materialidade"],
                    ] as const
                  ).map(([val, label]) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setFiltroCarteira(val)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all ${
                        filtroCarteira === val
                          ? "ui-segmented-active"
                          : "bg-[#ECE8DF] text-[#4E5563] hover:bg-[#E1DCD0] hover:text-[#16181D] dark:bg-[#181E2B] dark:text-[#9CA6B8] dark:hover:bg-[#21293A] dark:hover:text-[#F1F4F9]"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {resumoLote && resumoLote.totalContratos < resumoLote.totalItens && (
                    <div className="ui-segmented-track inline-flex rounded-lg p-0.5">
                      <button
                        type="button"
                        onClick={() => setVisaoCarteira("ITENS")}
                        className={`rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                          visaoCarteira === "ITENS"
                            ? "ui-segmented-active"
                            : "ui-segmented-idle"
                        }`}
                      >
                        Por Item ({resumoLote.totalItens})
                      </button>
                      <button
                        type="button"
                        onClick={() => setVisaoCarteira("CONTRATOS")}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-all ${
                          visaoCarteira === "CONTRATOS"
                            ? "ui-segmented-active"
                            : "ui-segmented-idle"
                        }`}
                      >
                        <Layers className="h-3 w-3" />
                        Agrupado por Contrato/ARP ({resumoLote.totalContratos})
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg border border-zinc-900/[0.12] px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-white/[0.12] dark:text-zinc-200 dark:hover:bg-white/[0.05]"
                  >
                    Trocar planilha
                  </button>
                  <button
                    type="button"
                    disabled={exportandoLote}
                    onClick={() => void exportarRelatorioCarteira()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    {exportandoLote ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Download className="h-3.5 w-3.5" />
                    )}
                    Exportar Relatório (.xlsx)
                  </button>
                </div>
              </div>

              {/* Tabela Limpa */}
              {visaoCarteira === "ITENS" ? (
                <div className="overflow-x-auto rounded-xl border border-zinc-900/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#111113]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-900/[0.08] bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                      <tr>
                        <th className="px-3 py-2.5">Contrato / Item</th>
                        <th className="px-3 py-2.5">Regime</th>
                        <th className="px-3 py-2.5 text-right">Atual 2026</th>
                        <th className="px-3 py-2.5 text-right">Teto 2027</th>
                        <th className="px-3 py-2.5 text-right">Variação</th>
                        <th className="px-3 py-2.5 text-right">Impacto Saldo</th>
                        <th className="px-3 py-2.5">Veredito</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
                      {itensFiltrados.map((item) => {
                        const est = obterEstiloVeredito(item.veredito);
                        return (
                          <tr
                            key={item.id}
                            onClick={() => setItemDrawer(item)}
                            className="cursor-pointer transition-colors hover:bg-blue-500/[0.06]"
                          >
                            <td className="px-3 py-2.5">
                              <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                                {item.numeroContrato} · {item.descricao}
                              </div>
                              <div className="text-[11px] text-zinc-500">
                                {item.fornecedor}
                                {item.codigoNcmNbs ? (
                                  <span className="font-mono tabular-nums">
                                    {" "}
                                    · {item.codigoNcmNbs}
                                  </span>
                                ) : null}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-zinc-600 dark:text-zinc-300">
                              {rotuloRegime2026(item.regime2026).split(" (")[0]}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              {formatarMoedaPtBr(item.precoAtual2026)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                              {formatarMoedaPtBr(item.precoTeto2027)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">
                              {Number(item.variacaoPct) > 0 ? "+" : ""}
                              {formatarNumeroPtBr(item.variacaoPct)}%
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums">
                              {formatarMoedaPtBr(item.impactoSaldo2027)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${est.badgeClasse}`}
                              >
                                {rotuloVereditoCurto(item.veredito)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-zinc-900/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#111113]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-zinc-900/[0.08] bg-zinc-50 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-white/[0.08] dark:bg-white/[0.02]">
                      <tr>
                        <th className="px-3 py-2.5">Nº Contrato / ARP</th>
                        <th className="px-3 py-2.5">Fornecedor</th>
                        <th className="px-3 py-2.5 text-center">Itens</th>
                        <th className="px-3 py-2.5 text-right">Economia Ofício</th>
                        <th className="px-3 py-2.5 text-right">Excesso Barrado</th>
                        <th className="px-3 py-2.5 text-right">Acréscimo Aprovado</th>
                        <th className="px-3 py-2.5">Status Prioritário</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
                      {agrupadosLote.map((g) => {
                        const est = obterEstiloVeredito(g.piorVeredito);
                        return (
                          <tr key={g.numeroContrato}>
                            <td className="px-3 py-2.5 font-semibold text-zinc-900 dark:text-zinc-100">
                              {g.numeroContrato}
                            </td>
                            <td className="px-3 py-2.5 text-zinc-600 dark:text-zinc-300">
                              {g.fornecedor}
                            </td>
                            <td className="px-3 py-2.5 text-center font-mono">
                              {g.qtdItens}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                              {formatarMoedaPtBr(g.economiaOficioTotal)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-blue-600 dark:text-blue-400">
                              {formatarMoedaPtBr(g.excessoBarradoTotal)}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400">
                              {formatarMoedaPtBr(g.acrescimoAprovadoTotal)}
                            </td>
                            <td className="px-3 py-2.5">
                              <span
                                className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${est.badgeClasse}`}
                              >
                                {rotuloVereditoCurto(g.piorVeredito)}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Drawer lateral da linha selecionada no Lote */}
      {itemDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
          onClick={() => setItemDrawer(null)}
        >
          <div
            className="flex h-full w-full max-w-xl flex-col overflow-y-auto border-l border-zinc-900/[0.10] bg-white p-5 shadow-2xl dark:border-white/[0.10] dark:bg-[#09090B]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-start justify-between gap-3 border-b border-zinc-900/[0.08] pb-3 dark:border-white/[0.08]">
              <div>
                <div className="text-xs font-semibold text-blue-600 dark:text-blue-400">
                  {itemDrawer.numeroContrato}
                </div>
                <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                  {itemDrawer.descricao}
                </h3>
                <p className="text-xs text-zinc-500">{itemDrawer.fornecedor}</p>
              </div>
              <button
                type="button"
                onClick={() => setItemDrawer(null)}
                className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-white/[0.06]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 rounded-xl border border-blue-500/25 bg-blue-500/[0.07] p-3 text-xs text-zinc-800 dark:text-zinc-200">
              <div className="mb-1 font-bold">
                {obterEstiloVeredito(itemDrawer.veredito).tituloBanner}
              </div>
              <p>{itemDrawer.orientacaoPratica}</p>
            </div>

            <CascataTransparente resultado={itemDrawer} />

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() =>
                  copiarTexto(gerarTextoDecisaoSei(itemDrawer), "sei", true)
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                {copiadoDrawer === "sei" ? (
                  <>
                    <Check className="h-4 w-4" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4" />
                    Copiar Parecer p/ SEI
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() =>
                  copiarTexto(
                    gerarTextoNotificacaoEmpresa(itemDrawer),
                    "empresa",
                    true
                  )
                }
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-900/[0.12] px-3 py-2.5 text-xs font-semibold text-zinc-800 dark:border-white/[0.12] dark:text-zinc-100"
              >
                {copiadoDrawer === "empresa" ? (
                  <>
                    <Check className="h-4 w-4 text-emerald-500" />
                    Copiado!
                  </>
                ) : (
                  <>
                    <Building2 className="h-4 w-4" />
                    Copiar Notificação
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CascataTransparente({
  resultado,
}: {
  resultado: ResultadoRecomposicaoContrato;
}) {
  return (
    <div className="rounded-xl border border-zinc-900/[0.08] bg-white p-4 shadow-sm dark:border-white/[0.08] dark:bg-[#111113]">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          De onde saiu cada número?
        </h3>
        <span className="text-[11px] text-zinc-500">
          Memória passo a passo · 8 casas decimais
        </span>
      </div>

      <div className="space-y-2">
        {resultado.cascata.map((etapa) => (
          <div
            key={etapa.ordem}
            className="flex flex-col gap-1.5 rounded-lg border border-zinc-900/[0.06] bg-zinc-50/70 px-3 py-2.5 dark:border-white/[0.06] dark:bg-[#09090B] sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-900 dark:text-zinc-100">
                <span className="font-mono text-[11px] font-bold text-blue-600 dark:text-blue-400">
                  {etapa.ordem}.
                </span>
                {etapa.sinal && (
                  <span className="font-mono text-xs font-bold text-zinc-500">
                    ({etapa.sinal})
                  </span>
                )}
                <span>{etapa.rotulo}</span>
              </div>
              <p className="text-[11px] text-zinc-500">{etapa.explicacao}</p>
            </div>

            <div className="flex shrink-0 flex-row items-center justify-between gap-2 sm:flex-col sm:items-end">
              <span className="font-mono text-sm font-bold tabular-nums text-zinc-900 dark:text-zinc-100">
                {etapa.sinal === "+" ? "+ " : ""}
                {formatarMoedaPtBr(etapa.valor)}
              </span>
              <span className="rounded-full border border-zinc-900/[0.08] bg-white px-2 py-0.5 text-[10px] font-medium text-zinc-600 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400">
                {etapa.fonte}
              </span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-900/[0.08] pt-3 dark:border-white/[0.08]">
        <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
          = Preço Justo 2027 (Teto Legal)
        </span>
        <span className="font-mono text-base font-bold tabular-nums text-blue-600 dark:text-blue-400">
          {formatarMoedaPtBr(resultado.precoTeto2027)}
        </span>
      </div>

      {resultado.avisoArredondamentoCascata && (
        <p className="mt-1.5 text-[11px] text-zinc-500">
          Nota: eventual diferença de R$ 0,01 na soma visual das parcelas decorre do arredondamento individual de exibição frente ao cálculo oficial em 8 casas decimais (ROUND_HALF_EVEN).
        </p>
      )}
    </div>
  );
}
