"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Calculator,
  Database,
  Download,
  FileSpreadsheet,
  Home,
  Moon,
  Power,
  Scale,
  Search,
  Settings,
  SlidersHorizontal,
  Sun,
  Zap,
} from "lucide-react";
import { useAuditor } from "@/components/providers/auditor-context";
import {
  classificarRegraReceita,
  formatarCodigoCatalogo,
} from "@/components/ui/fiscal-badge";
import type {
  AnoFiscal,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

interface CatalogoComRegra {
  codigo: string;
  descricao: string;
  tipo: TipoOperacao;
  regra?: ResultadoConsultaReceita;
}

interface CommandItem {
  id: string;
  grupo: "Navegação" | "Ações Fiscais" | "Exercício" | "Catálogo RFB";
  titulo: string;
  subtitulo?: string;
  atalho?: string;
  badge?: { rotulo: string; classe: string };
  icon: React.ReactNode;
  onSelect: () => void;
}

const ANOS_COMANDO: AnoFiscal[] = [2027, 2028, 2029, 2033];

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function CommandMenu() {
  const {
    operacaoIniciada,
    voltarTelaEntrada,
    abaAtiva,
    setAbaAtiva,
    tema,
    toggleTema,
    commandMenuAberto,
    setCommandMenuAberto,
    configSessao,
    atualizarConfigSessao,
    itensAuditados,
    carregarLoteTeste12,
    exportarRelatorioXlsx,
    baixarPlanilhaModelo,
    abrirNoSimulador,
  } = useAuditor();

  const [busca, setBusca] = useState("");
  const [indiceAtivo, setIndiceAtivo] = useState(0);
  const [resultadosCatalogo, setResultadosCatalogo] = useState<
    CatalogoComRegra[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);

  const inputRef = useRef<HTMLInputElement | null>(null);

  // Atalhos globais de pregoeiro + Ctrl+K (ativos somente com operação iniciada)
  useEffect(() => {
    if (!operacaoIniciada) return;

    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandMenuAberto(!commandMenuAberto);
        return;
      }

      if (commandMenuAberto) return;
      if (isEditableElement(e.target)) return;

      if (e.altKey && !e.ctrlKey && !e.metaKey) {
        if (e.key === "1") {
          e.preventDefault();
          setAbaAtiva("inicio");
          return;
        }
        if (e.key === "2") {
          e.preventDefault();
          setAbaAtiva("auditoria");
          return;
        }
        if (e.key === "3") {
          e.preventDefault();
          setAbaAtiva("consulta");
          return;
        }
        if (e.key === "4") {
          e.preventDefault();
          setAbaAtiva("simulador");
          return;
        }
        if (e.key === "5") {
          e.preventDefault();
          setAbaAtiva("parametros");
          return;
        }
      }

      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const searchIds: Record<typeof abaAtiva, string> = {
          inicio: "cockpit-radar-search",
          auditoria: "auditoria-table-search",
          consulta: "consulta-ncm-search",
          simulador: "simulador-ncm-search",
          equalizador: "eq-ncm",
          reequilibrio: "reequilibrio-valor-input",
          recomposicao: "recomposicao-contrato-input",
          pesquisa: "pesquisa-descricao-input",
          parametros: "parametros-uf-search",
        };
        const targetInput = document.getElementById(searchIds[abaAtiva]);
        if (targetInput instanceof HTMLInputElement) {
          e.preventDefault();
          targetInput.focus();
          targetInput.select();
        }
      }
    };

    window.addEventListener("keydown", handleGlobalKeyDown);
    return () => window.removeEventListener("keydown", handleGlobalKeyDown);
  }, [
    abaAtiva,
    commandMenuAberto,
    operacaoIniciada,
    setAbaAtiva,
    setCommandMenuAberto,
  ]);

  useEffect(() => {
    if (!commandMenuAberto) {
      setBusca("");
      setResultadosCatalogo([]);
      setIndiceAtivo(0);
      return;
    }
    const timer = setTimeout(() => inputRef.current?.focus(), 20);
    return () => clearTimeout(timer);
  }, [commandMenuAberto]);

  useEffect(() => {
    if (!commandMenuAberto) return;
    const q = busca.trim();
    if (q.length < 2) {
      setResultadosCatalogo([]);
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
          incluirRegra: "true",
          dataReferencia: `${configSessao.anoFiscal}-01-01`,
        });
        const res = await fetch(`/api/catalogo?${params.toString()}`, {
          signal: controller.signal,
          cache: "no-store",
        });
        if (!res.ok || !ativo) return;
        const data = (await res.json()) as CatalogoComRegra[];
        if (ativo) setResultadosCatalogo(Array.isArray(data) ? data : []);
      } catch {
        if (ativo) setResultadosCatalogo([]);
      } finally {
        if (ativo) setBuscandoCatalogo(false);
      }
    }, 150);

    return () => {
      ativo = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [busca, commandMenuAberto, configSessao.anoFiscal]);

  const comandos = useMemo<CommandItem[]>(() => {
    const q = busca.trim().toLowerCase();
    const listaBase: CommandItem[] = [
      {
        id: "nav-inicio",
        grupo: "Navegação",
        titulo: "Ir para Início (Cockpit)",
        subtitulo: "Dropzone, Teste Relâmpago e Radar NCM/NBS",
        atalho: "Alt+1",
        icon: <Home className="h-3.5 w-3.5" />,
        onSelect: () => {
          setAbaAtiva("inicio");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-auditoria",
        grupo: "Navegação",
        titulo: `Ir para Auditoria${itensAuditados.length > 0 ? ` (${itensAuditados.length} itens)` : ""}`,
        subtitulo: "Tabela TanStack, KPIs e Drawer SEI/ETP",
        atalho: "Alt+2",
        icon: <FileSpreadsheet className="h-3.5 w-3.5" />,
        onSelect: () => {
          setAbaAtiva("auditoria");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-simulador",
        grupo: "Navegação",
        titulo: "Ir para Simulador",
        subtitulo: "Cálculo avulso com engenharia reversa e projeção 2026→2027",
        atalho: "Alt+3",
        icon: <Calculator className="h-3.5 w-3.5" />,
        onSelect: () => {
          setAbaAtiva("simulador");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-reequilibrio",
        grupo: "Navegação",
        titulo: "Ir para Reequilíbrio IN 05/2017 · TCU",
        subtitulo: "Acórdão 3.290/2026-TCU, scanner IN 05/2017 e despacho SEI",
        icon: <Scale className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />,
        onSelect: () => {
          setAbaAtiva("reequilibrio");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-recomposicao",
        grupo: "Navegação",
        titulo: "Ir para Recomposição: Bens e Serviços (Art. 374/375)",
        subtitulo: "Pedidos de aumento, redução de ofício e revisão de carteira .xlsx",
        icon: <Scale className="h-3.5 w-3.5 text-emerald-500 dark:text-emerald-400" />,
        onSelect: () => {
          setAbaAtiva("recomposicao");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-pesquisa",
        grupo: "Navegação",
        titulo: "Ir para Pesquisa de Preços 2026 → 2027",
        subtitulo: "Conversor e saneador de cesta ETP/TR com estatísticas IN 65/2021",
        icon: <Calculator className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />,
        onSelect: () => {
          setAbaAtiva("pesquisa");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-parametros",
        grupo: "Navegação",
        titulo: "Ir para Parâmetros",
        subtitulo: "Operador, UF, alíquotas, tolerância e cronograma 2027–2033",
        atalho: "Alt+4",
        icon: <Settings className="h-3.5 w-3.5" />,
        onSelect: () => {
          setAbaAtiva("parametros");
          setCommandMenuAberto(false);
        },
      },
      {
        id: "nav-portal",
        grupo: "Navegação",
        titulo: "Retornar à Tela de Entrada (Portal)",
        subtitulo: "Exibe o portal de abertura Iniciar Operação",
        icon: <Power className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />,
        onSelect: () => {
          voltarTelaEntrada();
        },
      },
      {
        id: "acao-iva-base",
        grupo: "Ações Fiscais",
        titulo: configSessao.ivaNaBaseIcmsIss
          ? "Desativar IVA na base ICMS/ISS (Cenário A)"
          : "Ativar IVA na base ICMS/ISS (Cenário B)",
        subtitulo: "Alterna tese tributária e recalcula sessão",
        icon: (
          <SlidersHorizontal className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
        ),
        onSelect: () => {
          atualizarConfigSessao({
            ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss,
          });
          setCommandMenuAberto(false);
        },
      },
      {
        id: "acao-lote-teste",
        grupo: "Ações Fiscais",
        titulo: "Carregar lote de teste (12 cenários)",
        subtitulo: "Audita 12 cenários-armadilha e abre a guia Auditoria",
        icon: <Zap className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />,
        onSelect: () => {
          setCommandMenuAberto(false);
          void carregarLoteTeste12();
        },
      },
      {
        id: "acao-template",
        grupo: "Ações Fiscais",
        titulo: "Baixar planilha modelo (.xlsx)",
        subtitulo: "Planilha padrão com colunas pré-formatadas",
        icon: <Download className="h-3.5 w-3.5" />,
        onSelect: () => {
          setCommandMenuAberto(false);
          void baixarPlanilhaModelo();
        },
      },
      {
        id: "acao-tema",
        grupo: "Ações Fiscais",
        titulo:
          tema === "dark"
            ? "Alternar para modo claro (Zinc Paper)"
            : "Alternar para Obsidian Dark",
        subtitulo: "Alterna tema visual preservando sessão",
        icon:
          tema === "dark" ? (
            <Sun className="h-3.5 w-3.5" />
          ) : (
            <Moon className="h-3.5 w-3.5" />
          ),
        onSelect: () => {
          toggleTema();
          setCommandMenuAberto(false);
        },
      },
    ];

    if (itensAuditados.length > 0) {
      listaBase.splice(7, 0, {
        id: "acao-exportar",
        grupo: "Ações Fiscais",
        titulo: "Exportar relatório auditado (.xlsx)",
        subtitulo: `${itensAuditados.length} itens em 3 abas analíticas`,
        icon: (
          <Download className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400" />
        ),
        onSelect: () => {
          setCommandMenuAberto(false);
          void exportarRelatorioXlsx();
        },
      });
    }

    for (const ano of ANOS_COMANDO) {
      listaBase.push({
        id: `ano-${ano}`,
        grupo: "Exercício",
        titulo: `Definir exercício fiscal ${ano}`,
        subtitulo:
          configSessao.anoFiscal === ano
            ? "Ativo na sessão"
            : "Atualiza cronograma de transição",
        icon: <ArrowRight className="h-3.5 w-3.5" />,
        onSelect: () => {
          atualizarConfigSessao({ anoFiscal: ano });
          setCommandMenuAberto(false);
        },
      });
    }

    const comandosFiltrados = q
      ? listaBase.filter(
          (item) =>
            item.titulo.toLowerCase().includes(q) ||
            (item.subtitulo ?? "").toLowerCase().includes(q) ||
            item.grupo.toLowerCase().includes(q)
        )
      : listaBase.filter((item) => item.grupo !== "Exercício");

    const itensCatalogo: CommandItem[] = resultadosCatalogo.map((cat) => {
      const badge = cat.regra ? classificarRegraReceita(cat.regra) : undefined;
      return {
        id: `cat-${cat.tipo}-${cat.codigo}`,
        grupo: "Catálogo RFB",
        titulo: `${formatarCodigoCatalogo(cat.codigo, cat.tipo)} · ${cat.descricao}`,
        subtitulo: `${cat.tipo === "BEM" ? "NCM" : "NBS"} — Abrir no Simulador`,
        badge,
        icon: <Database className="h-3.5 w-3.5 text-blue-400" />,
        onSelect: () => {
          setCommandMenuAberto(false);
          abrirNoSimulador({
            tipoOperacao: cat.tipo,
            codigoNcmNbs: cat.codigo,
            descricao: cat.descricao,
          });
        },
      };
    });

    return [...itensCatalogo, ...comandosFiltrados];
  }, [
    abrirNoSimulador,
    atualizarConfigSessao,
    baixarPlanilhaModelo,
    busca,
    carregarLoteTeste12,
    configSessao.anoFiscal,
    configSessao.ivaNaBaseIcmsIss,
    exportarRelatorioXlsx,
    itensAuditados.length,
    resultadosCatalogo,
    setAbaAtiva,
    setCommandMenuAberto,
    tema,
    toggleTema,
    voltarTelaEntrada,
  ]);

  useEffect(() => {
    setIndiceAtivo(0);
  }, [comandos.length, busca]);

  if (!commandMenuAberto || !operacaoIniciada) return null;

  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      setCommandMenuAberto(false);
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setIndiceAtivo((prev) =>
        comandos.length === 0 ? 0 : (prev + 1) % comandos.length
      );
      return;
    }
    if (e.key === "ArrowUp") {
      e.preventDefault();
      setIndiceAtivo((prev) =>
        comandos.length === 0
          ? 0
          : (prev - 1 + comandos.length) % comandos.length
      );
      return;
    }
    if (e.key === "Enter" && comandos[indiceAtivo]) {
      e.preventDefault();
      comandos[indiceAtivo].onSelect();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Menu de Comandos Rápidos"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh] backdrop-blur-xs"
    >
      <div
        className="fixed inset-0"
        onClick={() => setCommandMenuAberto(false)}
        aria-hidden="true"
      />
      <div className="animate-dialog-in relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-zinc-900/[0.12] bg-white obs-hairline dark:border-white/[0.10] dark:bg-[#111113]">
        {/* Campo de busca */}
        <div className="flex items-center gap-2.5 border-b border-zinc-900/[0.08] px-4 py-3 dark:border-white/[0.08]">
          <Search className="h-4 w-4 shrink-0 text-blue-500 dark:text-blue-400" />
          <input
            ref={inputRef}
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder="Ir para guia, buscar NCM/NBS no SQLite ou alternar IVA na base..."
            className="w-full bg-transparent text-sm text-zinc-950 placeholder:text-zinc-500 focus:outline-none dark:text-zinc-50"
          />
          {buscandoCatalogo && (
            <span className="shrink-0 font-mono text-[11px] text-blue-600 dark:text-blue-400">
              SQLite...
            </span>
          )}
          <kbd className="shrink-0 rounded border border-zinc-900/[0.10] bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.10] dark:bg-[#18181B]">
            ESC
          </kbd>
        </div>

        {/* Lista de resultados */}
        <div className="max-h-[52vh] overflow-y-auto p-2">
          {comandos.length === 0 ? (
            <p className="px-3 py-8 text-center text-xs text-zinc-500">
              Nenhum comando ou NCM/NBS encontrado.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {comandos.map((cmd, idx) => {
                const ativo = idx === indiceAtivo;
                const mostrarCabecalhoGrupo =
                  idx === 0 || comandos[idx - 1].grupo !== cmd.grupo;
                return (
                  <li key={cmd.id}>
                    {mostrarCabecalhoGrupo && (
                      <div className="px-2.5 pb-1 pt-2 font-mono text-[10px] uppercase tracking-wider text-zinc-500">
                        {cmd.grupo}
                      </div>
                    )}
                    <button
                      type="button"
                      onMouseEnter={() => setIndiceAtivo(idx)}
                      onClick={cmd.onSelect}
                      className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left transition-colors duration-150 ${
                        ativo
                          ? "bg-blue-500/10 text-zinc-950 dark:bg-[#18181B] dark:text-zinc-50"
                          : "text-zinc-700 hover:bg-zinc-50 dark:text-zinc-300 dark:hover:bg-[#18181B]/60"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-900/[0.08] bg-zinc-50 text-zinc-600 dark:border-white/[0.08] dark:bg-[#09090B] dark:text-zinc-400">
                          {cmd.icon}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-medium">
                            {cmd.titulo}
                          </p>
                          {cmd.subtitulo && (
                            <p className="truncate text-[11px] text-zinc-500">
                              {cmd.subtitulo}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {cmd.badge && (
                          <span
                            className={`rounded-full border px-2 py-0.5 font-mono text-[10px] font-medium ${cmd.badge.classe}`}
                          >
                            {cmd.badge.rotulo}
                          </span>
                        )}
                        {cmd.atalho && (
                          <kbd className="rounded border border-zinc-900/[0.08] bg-zinc-100 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.08] dark:bg-[#09090B]">
                            {cmd.atalho}
                          </kbd>
                        )}
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Rodapé discreto */}
        <div className="flex items-center justify-between border-t border-zinc-900/[0.08] bg-zinc-50/70 px-4 py-2 font-mono text-[10px] text-zinc-500 dark:border-white/[0.08] dark:bg-[#09090B]/60">
          <span>↑↓ navegar · Enter executar</span>
          <span>/ busca rápida · Alt+1..4 guias</span>
        </div>
      </div>
    </div>
  );
}
