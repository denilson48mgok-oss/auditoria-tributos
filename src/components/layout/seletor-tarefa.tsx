"use client";

import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  BadgeDollarSign,
  Briefcase,
  CalendarClock,
  Clock,
  Compass,
  FileSpreadsheet,
  ReceiptText,
  Search,
  SlidersHorizontal,
  X,
  type LucideIcon,
} from "lucide-react";
import {
  useAuditor,
  type AbaNavegacao,
} from "@/components/providers/auditor-context";

const STORAGE_KEY_RECENTES = "auditor_tarefas_recentes_v1";
const MAX_RECENTES = 3;

export const NOMES_HUMANOS_ABA: Record<AbaNavegacao, string> = {
  inicio: "Início",
  consulta: "Conferir lance no pregão",
  equalizador: "Comparar fornecedores",
  simulador: "Simular preço completo",
  auditoria: "Auditar planilha Excel",
  pesquisa: "Converter pesquisa 2026",
  reequilibrio: "Reequilibrar contrato (IN 05/2017)",
  recomposicao: "Recomposição: Bens e Serviços",
  parametros: "Parâmetros do sistema",
};

const ROTULOS_CURTOS_RECENTES: Partial<Record<AbaNavegacao, string>> = {
  consulta: "Conferir lance",
  equalizador: "Comparar fornecedores",
  simulador: "Simular preço",
  auditoria: "Auditar planilha",
  pesquisa: "Pesquisa 2026",
  reequilibrio: "Terceirização IN 05",
  recomposicao: "Contratos e Atas",
};

type ObjetoMesaId = "preco" | "planilha" | "orcamentos" | "contrato" | "nota";

interface AcaoTarefa {
  id: string;
  titulo: string;
  descricao: string;
  aba?: AbaNavegacao;
  emBreve?: boolean;
  destaque?: boolean;
}

interface ObjetoMesa {
  id: ObjetoMesaId;
  titulo: string;
  subtitulo: string;
  icone: LucideIcon;
  acoes: readonly AcaoTarefa[];
}

const OBJETOS_MESA: readonly ObjetoMesa[] = [
  {
    id: "preco",
    titulo: "Um preço ou lance",
    subtitulo: "No chat do pregão, proposta ou cotação avulsa",
    icone: BadgeDollarSign,
    acoes: [
      {
        id: "conferir-lance",
        titulo: "Conferir se o lance está justo",
        descricao:
          "Descubra na hora se o fornecedor aplicou o desconto de 39,7% e copie a mensagem pro chat",
        aba: "consulta",
        destaque: true,
      },
      {
        id: "comparar-fornecedores",
        titulo: "Comparar dois ou mais fornecedores",
        descricao:
          "Compare Simples Nacional vs. Lucro Real/Presumido em pé de igualdade",
        aba: "equalizador",
      },
      {
        id: "simular-preco",
        titulo: "Montar preço justo ou abrir impostos",
        descricao:
          "Simule um item completo com frete, IPI ou abra um preço final por dentro",
        aba: "simulador",
      },
    ],
  },
  {
    id: "planilha",
    titulo: "Uma planilha Excel",
    subtitulo: "Lista de itens de um fornecedor (.xlsx ou .csv)",
    icone: FileSpreadsheet,
    acoes: [
      {
        id: "auditar-planilha",
        titulo: "Auditar todos os itens da planilha",
        descricao:
          "Envie o Excel/CSV, confira a prévia automática e baixe o relatório auditado",
        aba: "auditoria",
        destaque: true,
      },
    ],
  },
  {
    id: "orcamentos",
    titulo: "Orçamentos de 2026",
    subtitulo: "Cotações antigas para montar ETP ou Termo de Referência",
    icone: CalendarClock,
    acoes: [
      {
        id: "converter-pesquisa",
        titulo: "Converter e limpar preços de 2026 para 2027",
        descricao:
          "Expurgue PIS/Cofins, limpe preços fora da curva e copie a justificativa pro ETP",
        aba: "pesquisa",
        destaque: true,
      },
    ],
  },
  {
    id: "contrato",
    titulo: "Um contrato vigente ou Ata (ARP)",
    subtitulo: "Contratos assinados até 2026 — terceirização, fornecimento ou serviços",
    icone: Briefcase,
    acoes: [
      {
        id: "reequilibrar-contrato",
        titulo: "Terceirização com mão de obra exclusiva (IN 05/2017)",
        descricao:
          "Limpeza, vigilância, apoio administrativo com planilha de postos (Acórdão 3.290/2026-TCU)",
        aba: "reequilibrio",
      },
      {
        id: "recompor-bens-servicos",
        titulo: "Fornecimento de bens ou serviços gerais",
        descricao:
          "Pedidos de aumento, redução de ofício (Art. 375) e revisão de carteira em Excel",
        aba: "recomposicao",
        destaque: true,
      },
    ],
  },
  {
    id: "nota",
    titulo: "Uma Nota Fiscal",
    subtitulo: "Arquivo XML ou DANFE para conferir antes de pagar",
    icone: ReceiptText,
    acoes: [
      {
        id: "conferir-nfe",
        titulo: "Conferir NF-e (XML) ou DANFE antes de pagar",
        descricao:
          "Verifique se o desconto público de 39,7% e os impostos da nota estão corretos",
        emBreve: true,
      },
    ],
  },
];

const ABAS_RECENTES_VALIDAS = new Set<AbaNavegacao>([
  "consulta",
  "equalizador",
  "simulador",
  "auditoria",
  "pesquisa",
  "reequilibrio",
  "recomposicao",
]);

function lerTarefasRecentes(): AbaNavegacao[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_RECENTES);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is AbaNavegacao =>
        typeof item === "string" && ABAS_RECENTES_VALIDAS.has(item as AbaNavegacao)
      )
      .slice(0, MAX_RECENTES);
  } catch {
    return [];
  }
}

function registrarTarefaRecente(aba: AbaNavegacao): AbaNavegacao[] {
  if (!ABAS_RECENTES_VALIDAS.has(aba)) {
    return lerTarefasRecentes();
  }
  const atuais = lerTarefasRecentes().filter((item) => item !== aba);
  const proximas = [aba, ...atuais].slice(0, MAX_RECENTES);
  try {
    window.localStorage.setItem(STORAGE_KEY_RECENTES, JSON.stringify(proximas));
  } catch {
    // Ignora falhas de storage em modo privado/SSR
  }
  return proximas;
}

function obterObjetoPorAba(aba: AbaNavegacao): ObjetoMesaId {
  for (const obj of OBJETOS_MESA) {
    if (obj.acoes.some((a) => a.aba === aba)) {
      return obj.id;
    }
  }
  return "preco";
}

interface SeletorTarefaProps {
  modo: "inline" | "modal";
  aberto?: boolean;
  onFechar?: () => void;
}

export function SeletorTarefa({
  modo,
  aberto = false,
  onFechar,
}: SeletorTarefaProps) {
  const { abaAtiva, setAbaAtiva, setCommandMenuAberto, itensAuditados } =
    useAuditor();

  const [objetoSelecionado, setObjetoSelecionado] =
    useState<ObjetoMesaId>("preco");
  const [recentes, setRecentes] = useState<AbaNavegacao[]>([]);

  useEffect(() => {
    if (ABAS_RECENTES_VALIDAS.has(abaAtiva)) {
      setRecentes(registrarTarefaRecente(abaAtiva));
    } else {
      setRecentes(lerTarefasRecentes());
    }
  }, [abaAtiva]);

  useEffect(() => {
    if (modo === "modal" && aberto) {
      setRecentes(lerTarefasRecentes());
      setObjetoSelecionado(obterObjetoPorAba(abaAtiva));
    }
  }, [modo, aberto, abaAtiva]);

  const objetoAtual =
    OBJETOS_MESA.find((obj) => obj.id === objetoSelecionado) ?? OBJETOS_MESA[0];

  const abrirTarefa = (aba: AbaNavegacao) => {
    setRecentes(registrarTarefaRecente(aba));
    setAbaAtiva(aba);
    if (modo === "modal") {
      onFechar?.();
    }
  };

  const conteudoDuasColunas = (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
      {/* Coluna Esquerda: 1. O que você tem em mãos? */}
      <div className="space-y-2 md:col-span-5">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          1. O que você tem em mãos?
        </p>
        <div className="space-y-1.5" role="tablist" aria-label="O que você tem em mãos?">
          {OBJETOS_MESA.map((obj) => {
            const Icone = obj.icone;
            const ativo = obj.id === objetoSelecionado;
            return (
              <button
                key={obj.id}
                type="button"
                role="tab"
                aria-selected={ativo}
                onClick={() => setObjetoSelecionado(obj.id)}
                className={`group flex w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  ativo
                    ? "border-blue-600/45 bg-[#FCFBF9] text-[#16181D] shadow-[0_1px_2px_rgba(15,23,42,0.06),0_6px_16px_-10px_rgba(27,66,112,0.16)] ring-1 ring-blue-600/15 dark:border-blue-500/50 dark:bg-blue-500/12 dark:text-[#F1F4F9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] dark:ring-0"
                    : "border-[#D6D1C6] bg-[#F6F3EC]/90 text-[#4E5563] hover:border-[#BEB8AA] hover:bg-[#FCFBF9] hover:text-[#16181D] dark:border-white/[0.08] dark:bg-[#161B26]/85 dark:text-[#9CA6B8] dark:hover:border-white/[0.16] dark:hover:bg-[#1D2433] dark:hover:text-[#F1F4F9]"
                }`}
              >
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors duration-150 ${
                    ativo
                      ? "border-[#143359]/25 bg-[#1B4270] text-white dark:border-blue-400/45 dark:bg-blue-600 dark:text-white"
                      : "border-[#D6D1C6] bg-[#FCFBF9] text-[#4E5563] group-hover:border-blue-600/35 group-hover:text-blue-600 dark:border-white/[0.08] dark:bg-[#11151E] dark:text-[#9CA6B8] dark:group-hover:text-blue-400"
                  }`}
                >
                  <Icone className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-medium leading-tight">
                    {obj.titulo}
                  </span>
                  <span className="mt-0.5 block truncate text-xs text-[#4E5563] dark:text-[#9CA6B8]">
                    {obj.subtitulo}
                  </span>
                </span>
                <ArrowRight
                  className={`h-3.5 w-3.5 shrink-0 transition-all duration-150 ${
                    ativo
                      ? "translate-x-0.5 text-blue-600 dark:text-blue-400"
                      : "text-slate-400 opacity-0 group-hover:translate-x-0.5 group-hover:opacity-100"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Coluna Direita: 2. O que você quer fazer? */}
      <div className="flex flex-col space-y-2 md:col-span-7">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
          2. O que você quer fazer?
        </p>
        <div
          role="tabpanel"
          aria-label={`Ações para ${objetoAtual.titulo}`}
          className="flex flex-1 flex-col gap-2.5"
        >
          {objetoAtual.acoes.map((acao) => {
            const desabilitada = Boolean(acao.emBreve || !acao.aba);
            const mostrarBadgeLote =
              acao.aba === "auditoria" && itensAuditados.length > 0;
            const ehAbaAtual = Boolean(acao.aba && acao.aba === abaAtiva);

            return (
              <button
                key={acao.id}
                type="button"
                disabled={desabilitada}
                aria-disabled={desabilitada}
                onClick={() => {
                  if (acao.aba && !desabilitada) {
                    abrirTarefa(acao.aba);
                  }
                }}
                className={`group flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  desabilitada
                    ? "cursor-not-allowed border-slate-900/[0.07] bg-[#F6F3EC]/70 opacity-70 dark:border-white/[0.06] dark:bg-[#161B26]/50"
                    : acao.destaque
                      ? "border-blue-600/25 bg-[#FCFBF9] shadow-[0_1px_2px_rgba(15,23,42,0.05)] hover:border-blue-600/50 hover:bg-white dark:border-blue-500/35 dark:bg-blue-500/[0.07] dark:hover:border-blue-400/65 dark:hover:bg-blue-500/[0.12]"
                      : "border-[#D6D1C6] bg-[#FCFBF9] hover:border-[#BEB8AA] hover:bg-white dark:border-white/[0.08] dark:bg-[#161B26] dark:hover:border-white/[0.18] dark:hover:bg-[#1D2433]"
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                      {acao.titulo}
                    </span>
                    {desabilitada && (
                      <span className="rounded-full border border-zinc-900/[0.10] bg-zinc-100 px-2 py-0.5 font-mono text-[10px] font-medium text-zinc-500 dark:border-white/[0.10] dark:bg-white/[0.05] dark:text-zinc-400">
                        Em breve
                      </span>
                    )}
                    {mostrarBadgeLote && (
                      <span className="rounded-full border border-blue-500/30 bg-blue-500/10 px-2 py-0.5 font-mono text-[10px] font-medium tabular-nums text-blue-700 dark:text-blue-300">
                        {itensAuditados.length} itens carregados
                      </span>
                    )}
                    {ehAbaAtual && modo === "modal" && (
                      <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        Tela atual
                      </span>
                    )}
                  </div>
                  <p className="text-xs leading-relaxed text-zinc-600 dark:text-zinc-400">
                    {acao.descricao}
                  </p>
                </div>

                {!desabilitada && (
                  <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-[#D6D1C6] bg-[#F6F3EC] text-[#4E5563] transition-all duration-150 group-hover:border-[#16181D] group-hover:bg-[#16181D] group-hover:text-[#FCFBF9] dark:border-white/[0.09] dark:bg-[#11151E] dark:text-[#9CA6B8] dark:group-hover:border-blue-500/50 dark:group-hover:bg-blue-600 dark:group-hover:text-white">
                    <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );

  if (modo === "inline") {
    return (
      <section
        aria-labelledby="seletor-mesa-titulo"
        className="rounded-2xl border border-zinc-900/[0.08] bg-white p-4 obs-hairline dark:border-white/[0.08] dark:bg-[#111113] sm:p-5"
      >
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2
              id="seletor-mesa-titulo"
              className="font-editorial text-lg text-[#16181D] dark:text-[#F1F4F9]"
            >
              O que está na sua mesa agora?
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Escolha o documento ou situação à esquerda e clique no que deseja
              fazer à direita.
            </p>
          </div>
        </div>
        {conteudoDuasColunas}
      </section>
    );
  }

  if (!aberto) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="seletor-modal-titulo"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onFechar?.();
        }
      }}
    >
      <div className="animate-dialog-in flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-zinc-900/[0.12] bg-white shadow-2xl obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
        {/* Cabeçalho do Modal */}
        <div className="flex items-center justify-between gap-3 border-b border-zinc-900/[0.08] px-5 py-3.5 dark:border-white/[0.08]">
          <div>
            <h2
              id="seletor-modal-titulo"
              className="font-editorial text-lg text-[#16181D] dark:text-[#F1F4F9]"
            >
              O que está na sua mesa?
            </h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Troque de tarefa em 2 cliques — seus dados da sessão continuam
              salvos.
            </p>
          </div>
          <button
            type="button"
            onClick={onFechar}
            aria-label="Fechar seletor de tarefas"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-900/[0.08] text-zinc-500 transition-colors hover:border-zinc-900/[0.18] hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:border-white/[0.18] dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Faixa Recentes (1 clique) */}
        {recentes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 border-b border-zinc-900/[0.06] bg-zinc-50/80 px-5 py-2.5 dark:border-white/[0.06] dark:bg-[#09090B]/60">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <Clock className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
              <span>Recentes:</span>
            </span>
            {recentes.map((aba) => (
              <button
                key={aba}
                type="button"
                onClick={() => abrirTarefa(aba)}
                className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 ${
                  aba === abaAtiva
                    ? "border-blue-500/40 bg-blue-500/15 text-blue-700 dark:text-blue-300"
                    : "border-zinc-900/[0.08] bg-white text-zinc-700 hover:border-blue-500/40 hover:text-blue-600 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-200 dark:hover:border-blue-500/40 dark:hover:text-blue-400"
                }`}
              >
                <span>{ROTULOS_CURTOS_RECENTES[aba] ?? NOMES_HUMANOS_ABA[aba]}</span>
              </button>
            ))}
          </div>
        )}

        {/* Corpo com as 2 colunas */}
        <div className="overflow-y-auto p-5">{conteudoDuasColunas}</div>

        {/* Rodapé utilitário discreto */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-900/[0.06] bg-zinc-50/70 px-5 py-2.5 text-xs dark:border-white/[0.06] dark:bg-[#09090B]/50">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setAbaAtiva("parametros");
                onFechar?.();
              }}
              className="inline-flex items-center gap-1.5 text-zinc-600 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:text-zinc-400 dark:hover:text-blue-400"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Configurar UF e alíquotas (Parâmetros)</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onFechar?.();
                setCommandMenuAberto(true);
              }}
              className="inline-flex items-center gap-1.5 text-zinc-600 transition-colors hover:text-blue-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:text-zinc-400 dark:hover:text-blue-400"
            >
              <Search className="h-3.5 w-3.5" />
              <span>Busca rápida (Ctrl K)</span>
            </button>
          </div>
          <span className="hidden font-mono text-[11px] text-zinc-500 sm:inline">
            Esc para fechar
          </span>
        </div>
      </div>
    </div>
  );
}

export function BotaoFlutuanteTarefa({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Abrir seletor de tarefas (Alt+M)"
      title="Trocar tarefa (Alt+M)"
      className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full border border-slate-900/20 bg-[#16181D] px-4 py-2.5 text-xs font-medium text-[#FCFBF9] shadow-[0_12px_28px_-8px_rgba(22,24,29,0.38)] backdrop-blur-xl transition-all duration-150 hover:bg-[#232730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/70 dark:border-blue-500/45 dark:bg-[#11151E]/95 dark:text-[#F1F4F9] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_30px_-8px_rgba(0,0,0,0.8)] dark:hover:border-blue-400/75 dark:hover:bg-[#181E2B]"
    >
      <Compass className="h-4 w-4 text-[#6E9FF5] dark:text-blue-400" />
      <span>O que quer fazer?</span>
      <kbd className="hidden rounded border border-white/15 bg-white/10 px-1.5 py-0.5 font-mono text-[10px] text-slate-200 dark:border-white/[0.12] dark:bg-white/[0.06] dark:text-[#9CA6B8] sm:inline-block">
        Alt+M
      </kbd>
    </button>
  );
}
