"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  FileText,
  FilterX,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
} from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  extrairSugestoesCatalogo,
  type CatalogoItemSugestao,
} from "@/components/simulador/painel-simulador";
import { formatarCodigoCatalogo } from "@/components/ui/fiscal-badge";
import { BotaoComoUsar, DicaCampo } from "@/components/ui/guia-tela";
import {
  CBS_IBS_REF_PADRAO,
  PRESETS_CATEGORIA,
  REDUTOR_GOV_PADRAO,
  calcularPesquisaPrecos,
  gerarNotaTecnicaEtp,
  gerarTabelaTsvPlanilha,
  parseCotacoesClipboard,
  type CategoriaPesquisa,
  type CotacaoInput,
  type MetodoReferencia,
  type OrigemCotacao,
  type StatusOutlier,
} from "@/lib/fiscal/pesquisa-precos";

const ORDEM_CATEGORIAS: CategoriaPesquisa[] = [
  "MERCADORIA",
  "SERVICO",
  "CESTA_BASICA",
  "COMBUSTIVEL",
];

const OPCOES_ORIGEM: Array<{ valor: OrigemCotacao; rotulo: string }> = [
  { valor: "LUCRO_REAL", rotulo: "Mercado / PNCP (Lucro Real)" },
  { valor: "LUCRO_PRESUMIDO", rotulo: "Serviço (Lucro Presumido)" },
  { valor: "SIMPLES_MEI", rotulo: "Simples Nacional / MEI" },
  { valor: "JA_2027", rotulo: "Já cotado para 2027" },
];

const OPCOES_METODO: Array<{ valor: MetodoReferencia; rotulo: string }> = [
  { valor: "AUTO", rotulo: "Automático" },
  { valor: "MEDIA", rotulo: "Média" },
  { valor: "MEDIANA", rotulo: "Mediana" },
  { valor: "MENOR", rotulo: "Menor" },
];

const COTACOES_INICIAIS: CotacaoInput[] = [
  {
    id: "cot-1",
    fonte: "Ata PNCP 2026",
    precoInformado: "100.00",
    origem: "LUCRO_REAL",
    ativa: true,
  },
  {
    id: "cot-2",
    fonte: "Fornecedor Beta",
    precoInformado: "105.00",
    origem: "LUCRO_REAL",
    ativa: true,
  },
  {
    id: "cot-3",
    fonte: "Fornecedor Simples MEI",
    precoInformado: "98.00",
    origem: "SIMPLES_MEI",
    ativa: true,
  },
];

function badgeOutlier(status: StatusOutlier): {
  rotulo: string;
  classe: string;
} {
  switch (status) {
    case "EXCESSIVA":
      return {
        rotulo: "Muito alto",
        classe:
          "border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300",
      };
    case "INEXEQUIVEL":
      return {
        rotulo: "Muito baixo",
        classe:
          "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      };
    case "EXPURGADA":
      return {
        rotulo: "Descartado",
        classe:
          "border-zinc-900/[0.10] bg-zinc-100 text-zinc-500 dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-400",
      };
    case "INVALIDA":
      return {
        rotulo: "Sem valor",
        classe:
          "border-zinc-900/[0.10] bg-zinc-100 text-zinc-500 dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-400",
      };
    default:
      return {
        rotulo: "Ok",
        classe:
          "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      };
  }
}

export function PainelPesquisaPrecos() {
  const { configSessao } = useAuditor();

  const [descricaoItem, setDescricaoItem] = useState(
    "Equipamento / Material de Consumo"
  );
  const [quantidade, setQuantidade] = useState("100");
  const [categoria, setCategoria] = useState<CategoriaPesquisa>("MERCADORIA");
  const [aliqIcmsIssPct, setAliqIcmsIssPct] = useState(
    configSessao.icmsPct || "18.00"
  );
  const [cbsIbsRefPct, setCbsIbsRefPct] = useState(CBS_IBS_REF_PADRAO);
  const [redutorGovPct, setRedutorGovPct] = useState(REDUTOR_GOV_PADRAO);
  const [reducaoSetorialPct, setReducaoSetorialPct] = useState("0.00");
  const [monofasico, setMonofasico] = useState(false);
  const [dispensaPresencial, setDispensaPresencial] = useState(false);
  const [ivaNaBaseIcmsIss, setIvaNaBaseIcmsIss] = useState(
    configSessao.ivaNaBaseIcmsIss
  );
  const [metodoEscolhido, setMetodoEscolhido] =
    useState<MetodoReferencia>("AUTO");
  const [cotacoes, setCotacoes] = useState<CotacaoInput[]>(COTACOES_INICIAIS);

  const [avancadoAberto, setAvancadoAberto] = useState(false);
  const [coladorAberto, setColadorAberto] = useState(false);
  const [textoColado, setTextoColado] = useState("");
  const [avisoColagem, setAvisoColagem] = useState<string | null>(null);

  const [buscaCatalogo, setBuscaCatalogo] = useState("");
  const [sugestoesCatalogo, setSugestoesCatalogo] = useState<
    CatalogoItemSugestao[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);

  const [copiadoEtp, setCopiadoEtp] = useState(false);
  const [copiadoTsv, setCopiadoTsv] = useState(false);
  const seqRef = useRef(10);

  const inputCalculo = useMemo(
    () => ({
      descricaoItem,
      quantidade,
      categoria,
      aliqIcmsIssPct,
      cbsIbsRefPct,
      redutorGovPct,
      reducaoSetorialPct,
      monofasico,
      dispensaPresencial,
      ivaNaBaseIcmsIss,
      metodoEscolhido,
      cotacoes,
    }),
    [
      aliqIcmsIssPct,
      categoria,
      cbsIbsRefPct,
      cotacoes,
      descricaoItem,
      dispensaPresencial,
      ivaNaBaseIcmsIss,
      metodoEscolhido,
      monofasico,
      quantidade,
      reducaoSetorialPct,
      redutorGovPct,
    ]
  );

  const resultado = useMemo(
    () => calcularPesquisaPrecos(inputCalculo),
    [inputCalculo]
  );

  // Busca opcional de NCM/NBS no catálogo local
  useEffect(() => {
    const q = buscaCatalogo.trim();
    if (!avancadoAberto || q.length < 2) {
      setSugestoesCatalogo([]);
      setBuscandoCatalogo(false);
      return;
    }

    let ativo = true;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setBuscandoCatalogo(true);
      try {
        const params = new URLSearchParams({
          q,
          limite: "5",
          dataReferencia: `${configSessao.anoFiscal}-01-01`,
        });
        const res = await fetch(`/api/catalogo?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok || !ativo) return;
        const data = (await res.json()) as unknown;
        if (!ativo) return;
        setSugestoesCatalogo(
          extrairSugestoesCatalogo(
            data,
            categoria === "SERVICO" ? "SERVICO" : "BEM"
          )
        );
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
  }, [avancadoAberto, buscaCatalogo, categoria, configSessao.anoFiscal]);

  const selecionarCategoria = (nova: CategoriaPesquisa) => {
    const preset = PRESETS_CATEGORIA[nova];
    setCategoria(nova);
    setAliqIcmsIssPct(
      nova === "SERVICO"
        ? configSessao.issPct || preset.aliqIcmsIssPct
        : configSessao.icmsPct || preset.aliqIcmsIssPct
    );
    setReducaoSetorialPct(preset.reducaoSetorialPct);
    setMonofasico(preset.monofasico);
  };

  const carregarExemploOutlier = () => {
    setDescricaoItem("Papel A4 / Suprimento de Escritório");
    setQuantidade("100");
    setCategoria("MERCADORIA");
    setAliqIcmsIssPct("18.00");
    setCbsIbsRefPct(CBS_IBS_REF_PADRAO);
    setRedutorGovPct(REDUTOR_GOV_PADRAO);
    setReducaoSetorialPct("0.00");
    setMonofasico(false);
    setDispensaPresencial(false);
    setIvaNaBaseIcmsIss(false);
    setMetodoEscolhido("AUTO");
    setCotacoes([
      {
        id: "ex-1",
        fonte: "Ata PNCP",
        precoInformado: "100.00",
        origem: "LUCRO_REAL",
        ativa: true,
      },
      {
        id: "ex-2",
        fonte: "Empresa Beta",
        precoInformado: "105.00",
        origem: "LUCRO_REAL",
        ativa: true,
      },
      {
        id: "ex-3",
        fonte: "Simples Nacional",
        precoInformado: "98.00",
        origem: "SIMPLES_MEI",
        ativa: true,
      },
      {
        id: "ex-4",
        fonte: "Proposta Desproporcional",
        precoInformado: "180.00",
        origem: "LUCRO_REAL",
        ativa: true,
      },
    ]);
  };

  const adicionarCotacao = () => {
    seqRef.current += 1;
    const origemPadrao = PRESETS_CATEGORIA[categoria].origemPadrao;
    setCotacoes((prev) => [
      ...prev,
      {
        id: `cot-${seqRef.current}`,
        fonte: `Cotação ${prev.length + 1}`,
        precoInformado: "",
        origem: origemPadrao,
        ativa: true,
      },
    ]);
  };

  const atualizarCotacao = (
    id: string,
    parcial: Partial<CotacaoInput>
  ) => {
    setCotacoes((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...parcial } : c))
    );
  };

  const removerCotacao = (id: string) => {
    setCotacoes((prev) => prev.filter((c) => c.id !== id));
  };

  const limparOutliers = () => {
    const mapaStatus = new Map(
      resultado.cotacoes.map((c) => [c.id, c.statusOutlier])
    );
    setCotacoes((prev) =>
      prev.map((c) => {
        const st = mapaStatus.get(c.id);
        if (st === "EXCESSIVA" || st === "INEXEQUIVEL") {
          return {
            ...c,
            ativa: false,
            motivoExpurgo:
              st === "EXCESSIVA"
                ? "Valor acima de 130% da mediana (expurgado pela IN SEGES/ME nº 65/2021)."
                : "Valor abaixo de 70% da mediana, indício de inexequibilidade (IN SEGES/ME nº 65/2021).",
          };
        }
        return c;
      })
    );
  };

  const importarTextoColado = (substituir: boolean) => {
    const origemPadrao = PRESETS_CATEGORIA[categoria].origemPadrao;
    const importadas = parseCotacoesClipboard(textoColado, origemPadrao);
    if (importadas.length === 0) {
      setAvisoColagem(
        "Não encontrei preços válidos no texto colado. Confira se cada linha termina com um valor em R$."
      );
      return;
    }
    const comIdsUnicos = importadas.map((item) => {
      seqRef.current += 1;
      return { ...item, id: `clip-${seqRef.current}` };
    });
    setCotacoes((prev) =>
      substituir ? comIdsUnicos : [...prev, ...comIdsUnicos]
    );
    setTextoColado("");
    setAvisoColagem(null);
    setColadorAberto(false);
  };

  const copiarTexto = async (texto: string, tipo: "etp" | "tsv") => {
    try {
      await navigator.clipboard.writeText(texto);
      if (tipo === "etp") {
        setCopiadoEtp(true);
        setTimeout(() => setCopiadoEtp(false), 2000);
      } else {
        setCopiadoTsv(true);
        setTimeout(() => setCopiadoTsv(false), 2000);
      }
    } catch {
      // ignora erro de clipboard em ambiente restrito
    }
  };

  const semaforo = useMemo(() => {
    switch (resultado.classificacaoAmostra) {
      case "HOMOGENEA":
        return {
          titulo: "Preços equilibrados · Use a Média",
          subtitulo: `Variação de ${formatarPct(resultado.cvPct)} (dentro do limite de 25% da IN 65/2021).`,
          classe:
            "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
          Icone: CheckCircle2,
        };
      case "HETEROGENEA":
        return {
          titulo: "Preços muito diferentes · Use a Mediana",
          subtitulo: `Variação de ${formatarPct(resultado.cvPct)} (acima de 25%). Remova valores fora da curva ou adote a mediana.`,
          classe:
            "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
          Icone: AlertTriangle,
        };
      case "POUCAS_COTACOES":
        return {
          titulo: "Menos de 3 cotações válidas",
          subtitulo:
            "A IN 65/2021 recomenda ao menos 3 preços de mercado para formar a cesta.",
          classe:
            "border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300",
          Icone: AlertTriangle,
        };
      default:
        return {
          titulo: "Adicione cotações para calcular",
          subtitulo:
            "Inclua preços de 2026 ou 2027 na tabela ao lado para obter o valor de referência.",
          classe:
            "border-zinc-900/[0.10] bg-zinc-100 text-zinc-700 dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-300",
          Icone: AlertTriangle,
        };
    }
  }, [resultado.classificacaoAmostra, resultado.cvPct]);

  const SemaforoIcone = semaforo.Icone;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col justify-between gap-4 border-b border-zinc-900/[0.08] pb-5 dark:border-white/[0.08] sm:flex-row sm:items-center">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Pesquisa de Preços 2026 → 2027
            </h1>
            <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-blue-600 dark:text-blue-400">
              Conversor &amp; Saneador ETP/TR
            </span>
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Converta cotações antigas (PNCP, atas e orçamentos de 2026) para o
            preço justo de 2027, remova valores fora da curva e gere o texto
            pronto do ETP/TR.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={carregarExemploOutlier}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-white px-3 text-xs font-medium text-zinc-700 transition-colors hover:border-blue-500/40 hover:text-blue-600 dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-200 dark:hover:border-blue-500/40 dark:hover:text-blue-400"
          >
            <Sparkles className="h-3.5 w-3.5 text-blue-500" />
            <span>Carregar exemplo prático</span>
          </button>
          <BotaoComoUsar tela="pesquisa" />
        </div>
      </div>

      {/* Layout 2 colunas */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Painel Esquerdo: Entrada e Cesta */}
        <div className="space-y-5 lg:col-span-7">
          {/* Passo 1: Objeto e Categoria */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                1. O que você está comprando?
              </h2>
              <span className="font-mono text-[11px] text-zinc-500">
                Alíquota gov. 2027: {formatarPct(resultado.tGovPct, 4)}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div className="sm:col-span-3">
                <label
                  htmlFor="pesquisa-descricao-input"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Descrição do item ou serviço
                </label>
                <input
                  id="pesquisa-descricao-input"
                  type="text"
                  value={descricaoItem}
                  onChange={(e) => setDescricaoItem(e.target.value)}
                  placeholder="Ex.: Papel A4, Limpeza Predial, Diesel S10..."
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.12] bg-zinc-50 px-3 text-sm text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.12] dark:bg-[#09090B] dark:text-zinc-50"
                />
              </div>
              <div>
                <label
                  htmlFor="pesquisa-qtd-input"
                  className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                >
                  Quantidade
                </label>
                <input
                  id="pesquisa-qtd-input"
                  type="text"
                  inputMode="decimal"
                  value={quantidade}
                  onChange={(e) => setQuantidade(e.target.value)}
                  placeholder="100"
                  className="h-9 w-full rounded-lg border border-zinc-900/[0.12] bg-zinc-50 px-3 font-mono text-sm tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.12] dark:bg-[#09090B] dark:text-zinc-50"
                />
              </div>
            </div>

            {/* 4 Categorias */}
            <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              {ORDEM_CATEGORIAS.map((cat) => {
                const preset = PRESETS_CATEGORIA[cat];
                const ativa = categoria === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => selecionarCategoria(cat)}
                    className={`rounded-xl border p-2.5 text-left transition-all ${
                      ativa
                        ? "border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                        : "border-zinc-900/[0.08] bg-zinc-50/60 text-zinc-700 hover:border-zinc-900/[0.20] dark:border-white/[0.08] dark:bg-white/[0.02] dark:text-zinc-300 dark:hover:border-white/[0.18]"
                    }`}
                  >
                    <p className="text-xs font-semibold">{preset.rotulo}</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-zinc-500 dark:text-zinc-400">
                      {preset.subtitulo}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Painel retrátil de parâmetros avançados */}
            <div className="mt-4 border-t border-zinc-900/[0.06] pt-3 dark:border-white/[0.06]">
              <button
                type="button"
                onClick={() => setAvancadoAberto((v) => !v)}
                aria-expanded={avancadoAberto}
                className="flex w-full items-center justify-between text-xs font-medium text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-100"
              >
                <span>
                  Ajustes avançados (alíquota local, NCM/NBS, dispensa e
                  reduções)
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${
                    avancadoAberto ? "rotate-180" : ""
                  }`}
                />
              </button>

              {avancadoAberto && (
                <div className="mt-3 space-y-3 rounded-xl border border-zinc-900/[0.06] bg-zinc-50/80 p-3.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                  {/* Busca opcional no catálogo RFB */}
                  <div>
                    <label
                      htmlFor="pesquisa-catalogo-input"
                      className="mb-1 flex items-center gap-1.5 text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      <span>Buscar NCM ou NBS no catálogo (opcional)</span>
                      <DicaCampo texto="Ajuda a preencher o nome oficial do produto (NCM) ou serviço (NBS) direto da base da Receita Federal." />
                    </label>
                    <div className="relative">
                      <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-400" />
                      <input
                        id="pesquisa-catalogo-input"
                        type="text"
                        value={buscaCatalogo}
                        onChange={(e) => setBuscaCatalogo(e.target.value)}
                        placeholder="Digite código ou nome (ex.: 8471, limpeza)..."
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.12] bg-white pl-8 pr-3 text-xs text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.12] dark:bg-[#111113] dark:text-zinc-50"
                      />
                    </div>
                    {buscandoCatalogo && (
                      <p className="mt-1 text-[11px] text-zinc-500">
                        Consultando catálogo...
                      </p>
                    )}
                    {sugestoesCatalogo.length > 0 && (
                      <div className="mt-1.5 divide-y divide-zinc-900/[0.06] rounded-lg border border-zinc-900/[0.08] bg-white dark:divide-white/[0.06] dark:border-white/[0.08] dark:bg-[#111113]">
                        {sugestoesCatalogo.map((item) => (
                          <button
                            key={`${item.tipo}-${item.codigo}`}
                            type="button"
                            onClick={() => {
                              setDescricaoItem(
                                `${formatarCodigoCatalogo(item.codigo, item.tipo)} — ${item.descricao}`
                              );
                              if (item.tipo === "SERVICO") {
                                selecionarCategoria("SERVICO");
                              }
                              setBuscaCatalogo("");
                              setSugestoesCatalogo([]);
                            }}
                            className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left text-xs hover:bg-blue-500/10"
                          >
                            <span className="truncate text-zinc-800 dark:text-zinc-200">
                              <strong className="font-mono text-blue-600 dark:text-blue-400">
                                {formatarCodigoCatalogo(
                                  item.codigo,
                                  item.tipo
                                )}
                              </strong>{" "}
                              {item.descricao}
                            </span>
                            <span className="shrink-0 font-mono text-[10px] text-zinc-400">
                              Usar
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        <span>{categoria === "SERVICO" ? "ISS (%)" : "ICMS (%)"}</span>
                        <DicaCampo texto="Alíquota de ICMS (mercadorias, padrão 18%) ou ISS (serviços, padrão 5%) embutida no preço de 2026." />
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={aliqIcmsIssPct}
                        onChange={(e) => setAliqIcmsIssPct(e.target.value)}
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.12] bg-white px-2.5 font-mono text-xs tabular-nums dark:border-white/[0.12] dark:bg-[#111113]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        <span>CBS+IBS (%)</span>
                        <DicaCampo texto="Alíquota cheia de referência da transição 2027 (padrão 10,50%)." />
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={cbsIbsRefPct}
                        onChange={(e) => setCbsIbsRefPct(e.target.value)}
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.12] bg-white px-2.5 font-mono text-xs tabular-nums dark:border-white/[0.12] dark:bg-[#111113]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        <span>Redutor Gov (%)</span>
                        <DicaCampo texto="Desconto obrigatório para compras públicas na LC 214/2025 e Resolução SF 61/2026 (padrão 39,70%)." />
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={redutorGovPct}
                        onChange={(e) => setRedutorGovPct(e.target.value)}
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.12] bg-white px-2.5 font-mono text-xs tabular-nums dark:border-white/[0.12] dark:bg-[#111113]"
                      />
                    </div>
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                        <span>Red. Setorial (%)</span>
                        <DicaCampo texto="Desconto específico da lei para o setor: 100% para Cesta Básica, 60% para saúde/educação, 0% regra geral." />
                      </label>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={reducaoSetorialPct}
                        onChange={(e) => setReducaoSetorialPct(e.target.value)}
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.12] bg-white px-2.5 font-mono text-xs tabular-nums dark:border-white/[0.12] dark:bg-[#111113]"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-4 pt-1">
                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        checked={dispensaPresencial}
                        onChange={(e) =>
                          setDispensaPresencial(e.target.checked)
                        }
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Dispensa presencial (art. 472, LC 214)</span>
                      <DicaCampo texto="Marque apenas para compras presenciais de pequeno valor sem redutor governamental (zera o desconto de 39,70%)." />
                    </label>

                    <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                      <input
                        type="checkbox"
                        checked={monofasico}
                        onChange={(e) => setMonofasico(e.target.checked)}
                        className="h-3.5 w-3.5 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Operação monofásica (combustíveis)</span>
                      <DicaCampo texto="Imposto concentrado na fábrica ou refinaria; mantém o preço de 2026 neutro na conversão." />
                    </label>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Passo 2: Cesta de Cotações */}
          <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 dark:border-white/[0.08] dark:bg-[#111113]">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                  2. Cotações encontradas (2026 ou 2027)
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Informe quem forneceu o preço para aplicar o ajuste fiscal
                  correto em cada linha.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {resultado.qtdOutliers > 0 && (
                  <button
                    type="button"
                    onClick={limparOutliers}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-500/25 dark:text-amber-300"
                  >
                    <FilterX className="h-3.5 w-3.5" />
                    <span>Limpar fora da curva ({resultado.qtdOutliers})</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setColadorAberto((v) => !v);
                    setAvisoColagem(null);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 text-xs font-medium text-zinc-700 hover:border-blue-500/40 hover:text-blue-600 dark:border-white/[0.10] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:text-blue-400"
                >
                  <ClipboardPaste className="h-3.5 w-3.5" />
                  <span>Colar do Excel / PNCP</span>
                </button>

                <button
                  type="button"
                  onClick={adicionarCotacao}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-500"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            </div>

            {/* Área de colagem em lote */}
            {coladorAberto && (
              <div className="mb-4 rounded-xl border border-blue-500/30 bg-blue-500/[0.05] p-3.5">
                <p className="mb-1.5 text-xs font-medium text-zinc-800 dark:text-zinc-200">
                  Cole linhas com fonte e preço no final (do Excel, PNCP ou
                  bloco de notas):
                </p>
                <textarea
                  rows={4}
                  value={textoColado}
                  onChange={(e) => setTextoColado(e.target.value)}
                  placeholder={`Ata PNCP 12/2026\tR$ 100,00\nFornecedor Simples Nacional; 98,00\nProposta Presumido - 105,00`}
                  className="w-full rounded-lg border border-zinc-900/[0.12] bg-white p-2.5 font-mono text-xs text-zinc-900 focus:border-blue-500 focus:outline-none dark:border-white/[0.12] dark:bg-[#09090B] dark:text-zinc-100"
                />
                {avisoColagem && (
                  <p className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                    {avisoColagem}
                  </p>
                )}
                <div className="mt-2.5 flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setColadorAberto(false)}
                    className="h-7 rounded-lg px-2.5 text-xs text-zinc-600 hover:bg-zinc-900/5 dark:text-zinc-400 dark:hover:bg-white/5"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => importarTextoColado(false)}
                    className="h-7 rounded-lg border border-blue-500/40 bg-white px-3 text-xs font-medium text-blue-700 hover:bg-blue-500/10 dark:bg-[#111113] dark:text-blue-300"
                  >
                    Somar na cesta
                  </button>
                  <button
                    type="button"
                    onClick={() => importarTextoColado(true)}
                    className="h-7 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-500"
                  >
                    Substituir cesta
                  </button>
                </div>
              </div>
            )}

            {/* Tabela de Cotações */}
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-900/[0.08] text-[11px] text-zinc-500 dark:border-white/[0.08] dark:text-zinc-400">
                    <th className="py-2 pr-2 font-medium">Usar</th>
                    <th className="py-2 pr-2 font-medium">Fonte / Fornecedor</th>
                    <th className="py-2 pr-2 font-medium">Valor Informado</th>
                    <th className="py-2 pr-2 font-medium">Regime da Fonte</th>
                    <th className="py-2 pr-2 text-right font-medium">
                      Preço 2027
                    </th>
                    <th className="py-2 pr-2 font-medium">Situação</th>
                    <th className="py-2 text-right font-medium"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
                  {cotacoes.map((item, idx) => {
                    const calc = resultado.cotacoes[idx];
                    const badge = badgeOutlier(
                      calc?.statusOutlier ?? "INVALIDA"
                    );
                    const varNum = calc ? calc.variacaoPct : "0.00";
                    const negativa = varNum.startsWith("-");
                    const neutra = varNum === "0.00";

                    return (
                      <React.Fragment key={item.id}>
                        <tr
                          className={
                            item.ativa
                              ? ""
                              : "bg-zinc-50/70 opacity-65 dark:bg-white/[0.015]"
                          }
                        >
                          <td className="py-2.5 pr-2 align-middle">
                            <input
                              type="checkbox"
                              checked={item.ativa}
                              aria-label={`Ativar cotação ${item.fonte}`}
                              onChange={(e) =>
                                atualizarCotacao(item.id, {
                                  ativa: e.target.checked,
                                })
                              }
                              className="h-4 w-4 rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                            />
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <input
                              type="text"
                              value={item.fonte}
                              onChange={(e) =>
                                atualizarCotacao(item.id, {
                                  fonte: e.target.value,
                                })
                              }
                              placeholder="Nome da fonte"
                              className="h-8 w-full min-w-[130px] rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 text-xs text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                            />
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={item.precoInformado}
                              onChange={(e) =>
                                atualizarCotacao(item.id, {
                                  precoInformado: e.target.value,
                                })
                              }
                              placeholder="0,00"
                              className="h-8 w-28 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                            />
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <select
                              value={item.origem}
                              onChange={(e) =>
                                atualizarCotacao(item.id, {
                                  origem: e.target.value as OrigemCotacao,
                                })
                              }
                              className="h-8 w-full min-w-[165px] rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-2 text-xs text-zinc-950 focus:border-blue-500 focus:outline-none dark:border-white/[0.10] dark:bg-[#09090B] dark:text-zinc-50"
                            >
                              {OPCOES_ORIGEM.map((op) => (
                                <option key={op.valor} value={op.valor}>
                                  {op.rotulo}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-2.5 pr-2 text-right align-middle">
                            <div className="font-mono text-xs font-semibold tabular-nums text-zinc-950 dark:text-zinc-50">
                              {calc?.valida
                                ? formatarMoedaBRL(calc.preco2027Final)
                                : "—"}
                            </div>
                            {calc?.valida && (
                              <div
                                className={`font-mono text-[10px] tabular-nums ${
                                  neutra
                                    ? "text-zinc-400"
                                    : negativa
                                      ? "text-emerald-600 dark:text-emerald-400"
                                      : "text-amber-600 dark:text-amber-400"
                                }`}
                              >
                                {negativa || neutra ? "" : "+"}
                                {formatarPct(varNum)}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-2 align-middle">
                            <span
                              className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium ${badge.classe}`}
                            >
                              {badge.rotulo}
                            </span>
                          </td>
                          <td className="py-2.5 text-right align-middle">
                            <button
                              type="button"
                              onClick={() => removerCotacao(item.id)}
                              aria-label={`Remover ${item.fonte}`}
                              className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 transition-colors hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                        {!item.ativa && (
                          <tr className="bg-zinc-50/70 dark:bg-white/[0.015]">
                            <td colSpan={7} className="pb-2.5 pl-8 pr-2">
                              <input
                                type="text"
                                value={item.motivoExpurgo ?? ""}
                                onChange={(e) =>
                                  atualizarCotacao(item.id, {
                                    motivoExpurgo: e.target.value,
                                  })
                                }
                                placeholder="Motivo do descarte para constar no ETP (ex.: acima de 130% da mediana)"
                                className="h-7 w-full rounded-md border border-zinc-900/[0.08] bg-white px-2.5 text-[11px] text-zinc-700 focus:border-blue-500 focus:outline-none dark:border-white/[0.08] dark:bg-[#09090B] dark:text-zinc-300"
                              />
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>

              {cotacoes.length === 0 && (
                <div className="py-8 text-center text-xs text-zinc-500">
                  Nenhuma cotação na cesta. Clique em <strong>Adicionar</strong>{" "}
                  ou <strong>Colar do Excel / PNCP</strong>.
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Painel Direito: Resultados e Exportação */}
        <div className="space-y-4 lg:col-span-5">
          <div className="sticky top-20 space-y-4">
            {/* Card Principal: Preço de Referência */}
            <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-5 dark:border-white/[0.08] dark:bg-[#111113]">
              {/* Semáforo */}
              <div
                className={`mb-4 flex items-start gap-2.5 rounded-xl border p-3 ${semaforo.classe}`}
              >
                <SemaforoIcone className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="text-xs font-semibold">{semaforo.titulo}</p>
                  <p className="mt-0.5 text-[11px] opacity-90">
                    {semaforo.subtitulo}
                  </p>
                </div>
              </div>

              {/* Valor em destaque */}
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    Preço Unitário de Referência (2027)
                  </p>
                  <p className="mt-0.5 font-mono text-3xl font-semibold tracking-tight tabular-nums text-zinc-950 dark:text-zinc-50">
                    {formatarMoedaBRL(resultado.precoReferenciaUnitario)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    Estimado global ({resultado.quantidadeValidada} un.)
                  </p>
                  <p className="font-mono text-base font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                    {formatarMoedaBRL(resultado.valorGlobalEstimado)}
                  </p>
                </div>
              </div>

              {/* Mini-cards estatísticos */}
              <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50 p-2.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                  <p className="text-[10px] text-zinc-500">Média</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {formatarMoedaBRL(resultado.media2027)}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50 p-2.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                  <p className="text-[10px] text-zinc-500">Mediana</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {formatarMoedaBRL(resultado.mediana2027)}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50 p-2.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                  <p className="text-[10px] text-zinc-500">Menor</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {formatarMoedaBRL(resultado.menor2027)}
                  </p>
                </div>
                <div className="rounded-xl border border-zinc-900/[0.06] bg-zinc-50 p-2.5 dark:border-white/[0.06] dark:bg-[#09090B]">
                  <p className="text-[10px] text-zinc-500">Variação (CV)</p>
                  <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums">
                    {formatarPct(resultado.cvPct)}
                  </p>
                </div>
              </div>

              {/* Seletor de método */}
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300">
                    Método de cálculo
                  </span>
                  <span className="text-[11px] text-zinc-500">
                    Aplicado:{" "}
                    <strong>
                      {resultado.metodoAplicado === "MEDIA"
                        ? "Média"
                        : resultado.metodoAplicado === "MEDIANA"
                          ? "Mediana"
                          : "Menor preço"}
                    </strong>
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1 rounded-xl border border-zinc-900/[0.08] bg-zinc-100 p-1 dark:border-white/[0.08] dark:bg-[#09090B]">
                  {OPCOES_METODO.map((op) => {
                    const ativo = metodoEscolhido === op.valor;
                    return (
                      <button
                        key={op.valor}
                        type="button"
                        onClick={() => setMetodoEscolhido(op.valor)}
                        className={`rounded-lg py-1.5 text-xs font-medium transition-colors ${
                          ativo
                            ? "bg-white text-zinc-950 shadow-xs dark:bg-white/[0.12] dark:text-zinc-50"
                            : "text-zinc-600 hover:text-zinc-950 dark:text-zinc-400 dark:hover:text-zinc-200"
                        }`}
                      >
                        {op.rotulo}
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Demonstrativo Anti-Sobrepreço */}
            <section className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.05] p-4 dark:bg-emerald-500/[0.06]">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="flex-1 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                      Proteção contra Sobrepreço
                    </h3>
                    <DicaCampo texto="Mostra quanto o órgão economiza ao retirar PIS/Cofins antigos antes de aplicar a alíquota de 2027, em vez de somar o imposto novo por cima do preço de 2026." />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="rounded-lg bg-white/80 p-2 dark:bg-[#09090B]/70">
                      <p className="text-[10px] text-zinc-500">
                        Se somasse por cima (erro)
                      </p>
                      <p className="font-mono font-medium tabular-nums text-rose-600 line-through dark:text-rose-400">
                        {formatarMoedaBRL(resultado.precoComErroRepasse)}
                      </p>
                    </div>
                    <div className="rounded-lg bg-white/80 p-2 dark:bg-[#09090B]/70">
                      <p className="text-[10px] text-zinc-500">
                        Economia real por item
                      </p>
                      <p className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
                        {formatarMoedaBRL(
                          resultado.economiaUnitariaAntiSobrepreco
                        )}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-emerald-800/90 dark:text-emerald-300/90">
                    Economia total estimada no processo:{" "}
                    <strong className="font-mono tabular-nums">
                      {formatarMoedaBRL(resultado.economiaGlobalAntiSobrepreco)}
                    </strong>
                  </p>
                </div>
              </div>
            </section>

            {/* Seletor Cenário A vs B */}
            <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-4 dark:border-white/[0.08] dark:bg-[#111113]">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                  Regra de cálculo (ICMS/ISS na transição)
                </span>
                <DicaCampo texto="No Cenário A (recomendado), o novo imposto fica fora da base do ICMS/ISS. No Cenário B, ele entra na conta do ICMS/ISS." />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIvaNaBaseIcmsIss(false)}
                  className={`rounded-xl border p-2.5 text-left text-xs transition-colors ${
                    !ivaNaBaseIcmsIss
                      ? "border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-zinc-900/[0.08] text-zinc-600 hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:text-zinc-400"
                  }`}
                >
                  <p className="font-semibold">Cenário A (Recomendado)</p>
                  <p className="mt-0.5 text-[10px] opacity-80">
                    Sem imposto novo na base local
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setIvaNaBaseIcmsIss(true)}
                  className={`rounded-xl border p-2.5 text-left text-xs transition-colors ${
                    ivaNaBaseIcmsIss
                      ? "border-blue-500/60 bg-blue-500/10 text-blue-700 dark:text-blue-300"
                      : "border-zinc-900/[0.08] text-zinc-600 hover:border-zinc-900/[0.18] dark:border-white/[0.08] dark:text-zinc-400"
                  }`}
                >
                  <p className="font-semibold">Cenário B (Por dentro)</p>
                  <p className="mt-0.5 text-[10px] opacity-80">
                    Com imposto novo na base local
                  </p>
                </button>
              </div>
            </section>

            {/* Exportação Administrativa */}
            <section className="rounded-2xl border border-zinc-900/[0.08] bg-white p-4 dark:border-white/[0.08] dark:bg-[#111113]">
              <p className="mb-2.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Pronto para colar no processo
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={resultado.qtdAtivasValidas === 0}
                  onClick={() =>
                    copiarTexto(
                      gerarNotaTecnicaEtp(inputCalculo, resultado),
                      "etp"
                    )
                  }
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-3 text-xs font-medium text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {copiadoEtp ? (
                    <>
                      <Check className="h-3.5 w-3.5" />
                      <span>Texto ETP copiado!</span>
                    </>
                  ) : (
                    <>
                      <FileText className="h-3.5 w-3.5" />
                      <span>Copiar texto do ETP/TR</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  disabled={resultado.qtdAtivasValidas === 0}
                  onClick={() =>
                    copiarTexto(
                      gerarTabelaTsvPlanilha(inputCalculo, resultado),
                      "tsv"
                    )
                  }
                  className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-zinc-900/[0.12] bg-zinc-50 px-3 text-xs font-medium text-zinc-800 transition-colors hover:border-blue-500/40 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[0.12] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:text-blue-400"
                >
                  {copiadoTsv ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-500" />
                      <span>Tabela copiada!</span>
                    </>
                  ) : (
                    <>
                      <Table2 className="h-3.5 w-3.5" />
                      <span>Copiar tabela p/ Excel</span>
                    </>
                  )}
                </button>
              </div>
              <p className="mt-2 flex items-center gap-1 text-[11px] text-zinc-500">
                <Copy className="h-3 w-3 shrink-0" />
                <span>
                  O texto inclui a fundamentação legal (Lei 14.133, IN 65/2021 e
                  LC 214/2025) e os expurgos justificados.
                </span>
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
