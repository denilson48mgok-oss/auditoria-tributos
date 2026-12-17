"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Decimal from "decimal.js";
import { LOTE_TESTE_12_CENARIOS } from "@/components/auditoria/lote-teste-12";
import type {
  ConfigSessaoAuditoria,
  ConfiguracaoFiscalSistema,
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
  ReceitaDbMetadata,
  ResultadoAuditoriaItem,
  ResultadoConsultaReceita,
  ResumoKpisAuditoria,
  TipoOperacao,
} from "@/types/auditoria";

export type AbaNavegacao =
  | "inicio"
  | "auditoria"
  | "consulta"
  | "simulador"
  | "equalizador"
  | "reequilibrio"
  | "recomposicao"
  | "pesquisa"
  | "parametros";
export type TemaInterface = "dark" | "light";

export interface SimuladorDraft {
  version: number;
  tipoOperacao?: TipoOperacao;
  codigoNcmNbs?: string;
  descricao?: string;
  valorLiquidoBase?: string;
}

export interface EqualizadorDraft {
  version: number;
  tipoOperacao: TipoOperacao;
  codigoNcmNbs?: string;
  descricao?: string;
  aliquotaIcmsIssPct?: string;
  dispensaPresencial?: boolean;
  monofasico?: boolean;
  opcaoClassificacao?: OpcaoClassificacaoFiscal | null;
  consultaReceita?: ResultadoConsultaReceita | null;
  fornecedorInicial?: {
    recolheCbsIbsPorFora: boolean;
    modoEntrada: "VALOR_LIQUIDO" | "PRECO_FINAL";
    valorLiquidoBase?: string;
    precoFinalProposto?: string;
  };
}

interface StatusApiResponse {
  metadata: ReceitaDbMetadata;
  config: ConfiguracaoFiscalSistema;
}

interface LoteApiResponse {
  itens: ResultadoAuditoriaItem[];
  resumoKpis: ResumoKpisAuditoria;
}

interface AuditorContextValue {
  operacaoIniciada: boolean;
  portalHidratado: boolean;
  iniciarOperacao: () => void;
  voltarTelaEntrada: () => void;
  nomeOperador: string;
  setNomeOperador: (nome: string) => void;
  abaAtiva: AbaNavegacao;
  setAbaAtiva: (aba: AbaNavegacao) => void;
  tema: TemaInterface;
  setTema: (tema: TemaInterface) => void;
  toggleTema: () => void;
  compararLadoALado: boolean;
  setCompararLadoALado: (ativo: boolean) => void;
  toggleCompararLadoALado: () => void;
  commandMenuAberto: boolean;
  setCommandMenuAberto: (aberto: boolean) => void;
  metadata: ReceitaDbMetadata | null;
  configSistema: ConfiguracaoFiscalSistema | null;
  configSessao: ConfigSessaoAuditoria;
  atualizarConfigSessao: (
    parcial: Partial<ConfigSessaoAuditoria>,
    recalcularSeHouverItens?: boolean
  ) => void;
  restaurarConfigPadrao: () => void;
  statusCarregando: boolean;
  erroStatus: string | null;
  itensAuditados: ResultadoAuditoriaItem[];
  resumoKpis: ResumoKpisAuditoria | null;
  processandoLote: boolean;
  erroLote: string | null;
  definirResultadoLote: (
    itens: ResultadoAuditoriaItem[],
    resumoKpis: ResumoKpisAuditoria
  ) => void;
  recalcularLote: (
    novosInputs?: InputCalculoItem[],
    configOverride?: ConfigSessaoAuditoria
  ) => Promise<void>;
  atualizarItemAuditado: (
    itemAtualizado: InputCalculoItem,
    preservarRegrasNcm?: boolean
  ) => Promise<void>;
  restaurarItemOriginal: (id: string) => Promise<void>;
  itemFoiEditado: (id: string) => boolean;
  carregarLoteTeste12: () => Promise<void>;
  exportandoExcel: boolean;
  baixandoTemplate: boolean;
  exportarRelatorioXlsx: () => Promise<void>;
  baixarPlanilhaModelo: () => Promise<void>;
  limparLote: () => void;
  simuladorDraft: SimuladorDraft | null;
  abrirNoSimulador: (draft: Omit<SimuladorDraft, "version">) => void;
  equalizadorDraft: EqualizadorDraft | null;
  abrirNoEqualizador: (draft: Omit<EqualizadorDraft, "version">) => void;
}

const STORAGE_KEY_SESSAO = "auditor_obsidian_sessao_v1";
const STORAGE_KEY_TEMA = "auditor_obsidian_tema_v1";
const STORAGE_KEY_OPERADOR = "auditor_obsidian_operador_v1";
const SESSION_KEY_PORTAL = "auditor_operacao_iniciada_v1";

export const NOME_OPERADOR_PADRAO = "Setor de Licitações e Contratos";

const CONFIG_SESSAO_INICIAL: ConfigSessaoAuditoria = {
  anoFiscal: 2027,
  uf: "SP",
  icmsPct: "18.00",
  issPct: "5.00",
  toleranciaReais: "0.01",
  ivaNaBaseIcmsIss: false,
};

const AuditorContext = createContext<AuditorContextValue | undefined>(undefined);

function parseAbaFromLocation(): AbaNavegacao {
  if (typeof window === "undefined") return "inicio";
  const tab = new URLSearchParams(window.location.search).get("tab");
  if (tab === "auditoria" || tab === "lote") return "auditoria";
  if (tab === "consulta") return "consulta";
  if (tab === "simulador") return "simulador";
  if (tab === "equalizador") return "equalizador";
  if (tab === "reequilibrio") return "reequilibrio";
  if (tab === "recomposicao") return "recomposicao";
  if (tab === "pesquisa") return "pesquisa";
  if (tab === "parametros") return "parametros";
  return "inicio";
}

function sincronizarUrlComAba(aba: AbaNavegacao, replace = false) {
  if (typeof window === "undefined") return;
  const url = new URL(window.location.href);
  const currentTab = url.searchParams.get("tab");
  const targetTab = aba === "inicio" ? null : aba;
  if (currentTab === targetTab) return;

  if (targetTab === null) {
    url.searchParams.delete("tab");
  } else {
    url.searchParams.set("tab", targetTab);
  }
  const nextUrl = `${url.pathname}${url.search}${url.hash}`;
  if (replace) {
    window.history.replaceState({ tab: aba }, "", nextUrl);
  } else {
    window.history.pushState({ tab: aba }, "", nextUrl);
  }
}

export function formatarMoedaBRL(valorStr: string | undefined | null): string {
  try {
    const dec = new Decimal(
      valorStr && valorStr.trim() !== "" ? valorStr.trim() : "0"
    );
    const negativo = dec.isNegative();
    const abs = dec.abs().toFixed(2);
    const [inteiro, decimal] = abs.split(".");
    const inteiroFormatado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return `${negativo ? "-R$ " : "R$ "}${inteiroFormatado},${decimal}`;
  } catch {
    return "R$ 0,00";
  }
}

export function formatarPct(
  valorStr: string | undefined | null,
  casas = 2
): string {
  try {
    const dec = new Decimal(
      valorStr && valorStr.trim() !== "" ? valorStr.trim() : "0"
    );
    return `${dec.toFixed(casas).replace(".", ",")}%`;
  } catch {
    return casas === 4 ? "0,0000%" : "0,00%";
  }
}

export function AuditorProvider({ children }: { children: ReactNode }) {
  const [operacaoIniciada, setOperacaoIniciada] = useState<boolean>(false);
  const [portalHidratado, setPortalHidratado] = useState<boolean>(false);
  const [nomeOperador, setNomeOperadorState] =
    useState<string>(NOME_OPERADOR_PADRAO);
  const [abaAtiva, setAbaAtivaState] = useState<AbaNavegacao>("inicio");
  const [tema, setTemaState] = useState<TemaInterface>("dark");
  const [compararLadoALado, setCompararLadoALado] = useState<boolean>(false);
  const [commandMenuAberto, setCommandMenuAberto] = useState<boolean>(false);
  const [metadata, setMetadata] = useState<ReceitaDbMetadata | null>(null);
  const [configSistema, setConfigSistema] =
    useState<ConfiguracaoFiscalSistema | null>(null);
  const [configSessao, setConfigSessao] = useState<ConfigSessaoAuditoria>(
    CONFIG_SESSAO_INICIAL
  );
  const [statusCarregando, setStatusCarregando] = useState<boolean>(true);
  const [erroStatus, setErroStatus] = useState<string | null>(null);
  const [itensAuditados, setItensAuditados] = useState<
    ResultadoAuditoriaItem[]
  >([]);
  const [originaisPorId, setOriginaisPorId] = useState<
    Record<string, InputCalculoItem>
  >({});
  const [resumoKpis, setResumoKpis] = useState<ResumoKpisAuditoria | null>(
    null
  );
  const [processandoLote, setProcessandoLote] = useState<boolean>(false);
  const [erroLote, setErroLote] = useState<string | null>(null);
  const [exportandoExcel, setExportandoExcel] = useState<boolean>(false);
  const [baixandoTemplate, setBaixandoTemplate] = useState<boolean>(false);
  const [simuladorDraft, setSimuladorDraft] = useState<SimuladorDraft | null>(
    null
  );
  const [equalizadorDraft, setEqualizadorDraft] =
    useState<EqualizadorDraft | null>(null);

  const draftVersionRef = useRef(0);

  const aplicarTemaNoDocumento = useCallback((novoTema: TemaInterface) => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    if (novoTema === "dark") {
      html.classList.add("dark");
    } else {
      html.classList.remove("dark");
    }
    try {
      window.localStorage.setItem(STORAGE_KEY_TEMA, novoTema);
    } catch {
      // ignora erro de armazenamento local
    }
  }, []);

  const setTema = useCallback(
    (novoTema: TemaInterface) => {
      setTemaState(novoTema);
      aplicarTemaNoDocumento(novoTema);
    },
    [aplicarTemaNoDocumento]
  );

  const toggleTema = useCallback(() => {
    setTemaState((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      aplicarTemaNoDocumento(next);
      return next;
    });
  }, [aplicarTemaNoDocumento]);

  const setNomeOperador = useCallback((novoNome: string) => {
    const limpo = novoNome.trim() || NOME_OPERADOR_PADRAO;
    setNomeOperadorState(limpo);
    try {
      window.localStorage.setItem(STORAGE_KEY_OPERADOR, limpo);
    } catch {
      // ignora erro de armazenamento local
    }
  }, []);

  const iniciarOperacao = useCallback(() => {
    setOperacaoIniciada(true);
    setAbaAtivaState("inicio");
    sincronizarUrlComAba("inicio", true);
    try {
      window.sessionStorage.setItem(SESSION_KEY_PORTAL, "1");
    } catch {
      // ignora erro de armazenamento de sessão
    }
  }, []);

  const voltarTelaEntrada = useCallback(() => {
    setCommandMenuAberto(false);
    setOperacaoIniciada(false);
    setAbaAtivaState("inicio");
    sincronizarUrlComAba("inicio", true);
    try {
      window.sessionStorage.removeItem(SESSION_KEY_PORTAL);
    } catch {
      // ignora erro de armazenamento de sessão
    }
  }, []);

  const setAbaAtiva = useCallback((aba: AbaNavegacao) => {
    setOperacaoIniciada(true);
    try {
      window.sessionStorage.setItem(SESSION_KEY_PORTAL, "1");
    } catch {
      // ignora erro de armazenamento de sessão
    }
    setAbaAtivaState(aba);
    sincronizarUrlComAba(aba);
  }, []);

  const toggleCompararLadoALado = useCallback(() => {
    setCompararLadoALado((prev) => !prev);
  }, []);

  useEffect(() => {
    const abaInicial = parseAbaFromLocation();
    const temTabExplicita =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).has("tab");

    setAbaAtivaState(abaInicial);
    sincronizarUrlComAba(abaInicial, true);

    try {
      const portalAtivo =
        window.sessionStorage.getItem(SESSION_KEY_PORTAL) === "1" ||
        temTabExplicita;
      if (portalAtivo) {
        window.sessionStorage.setItem(SESSION_KEY_PORTAL, "1");
      }
      setOperacaoIniciada(portalAtivo);
    } catch {
      setOperacaoIniciada(temTabExplicita);
    }

    try {
      const operadorSalvo = window.localStorage.getItem(STORAGE_KEY_OPERADOR);
      if (operadorSalvo && operadorSalvo.trim()) {
        setNomeOperadorState(operadorSalvo.trim());
      }
    } catch {
      // mantém default
    }

    try {
      const temaSalvo = window.localStorage.getItem(STORAGE_KEY_TEMA);
      const temaInicial: TemaInterface =
        temaSalvo === "light" ? "light" : "dark";
      setTemaState(temaInicial);
      aplicarTemaNoDocumento(temaInicial);
    } catch {
      aplicarTemaNoDocumento("dark");
    }

    setPortalHidratado(true);

    const handlePopState = () => {
      setAbaAtivaState(parseAbaFromLocation());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [aplicarTemaNoDocumento]);

  useEffect(() => {
    let ativo = true;
    async function carregarStatus() {
      setStatusCarregando(true);
      setErroStatus(null);
      try {
        const res = await fetch("/api/status", { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Falha ao carregar /api/status (${res.status})`);
        }
        const data = (await res.json()) as StatusApiResponse;
        if (!ativo) return;
        setMetadata(data.metadata);
        setConfigSistema(data.config);

        const baseConfig: ConfigSessaoAuditoria = {
          anoFiscal: data.config.anoPadrao,
          uf: data.config.ufPadrao,
          icmsPct: data.config.icmsPadraoPct,
          issPct: data.config.issPadraoPct,
          toleranciaReais: data.config.toleranciaPadraoReais,
          ivaNaBaseIcmsIss: data.config.ivaNaBaseIcmsIssPadrao,
        };

        try {
          const salvoRaw = window.localStorage.getItem(STORAGE_KEY_SESSAO);
          if (salvoRaw) {
            const salvo = JSON.parse(
              salvoRaw
            ) as Partial<ConfigSessaoAuditoria>;
            setConfigSessao({
              ...baseConfig,
              ...salvo,
              anoFiscal:
                salvo.anoFiscal &&
                data.config.cronograma[String(salvo.anoFiscal)]
                  ? salvo.anoFiscal
                  : baseConfig.anoFiscal,
            });
            return;
          }
        } catch {
          // fallback silencioso para baseConfig
        }

        setConfigSessao(baseConfig);
      } catch (err) {
        if (!ativo) return;
        setErroStatus(
          err instanceof Error
            ? err.message
            : "Erro desconhecido ao consultar status fiscal."
        );
      } finally {
        if (ativo) setStatusCarregando(false);
      }
    }
    void carregarStatus();
    return () => {
      ativo = false;
    };
  }, []);

  const persistirSessaoLocal = useCallback((config: ConfigSessaoAuditoria) => {
    try {
      window.localStorage.setItem(STORAGE_KEY_SESSAO, JSON.stringify(config));
    } catch {
      // ignora erro de armazenamento local
    }
  }, []);

  const definirResultadoLote = useCallback(
    (itens: ResultadoAuditoriaItem[], resumo: ResumoKpisAuditoria) => {
      setItensAuditados(itens);
      setOriginaisPorId({});
      setResumoKpis(resumo);
      setErroLote(null);
    },
    []
  );

  const recalcularLote = useCallback(
    async (
      novosInputs?: InputCalculoItem[],
      configOverride?: ConfigSessaoAuditoria
    ) => {
      const inputsParaEnviar =
        novosInputs ?? itensAuditados.map((item) => item.input);
      if (inputsParaEnviar.length === 0) return;

      const configParaEnviar = configOverride ?? configSessao;
      setProcessandoLote(true);
      setErroLote(null);
      try {
        const res = await fetch("/api/auditoria/lote", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            itens: inputsParaEnviar,
            configSessao: configParaEnviar,
          }),
        });
        if (!res.ok) {
          const texto = await res.text();
          throw new Error(
            texto || `Erro ao processar auditoria em lote (${res.status})`
          );
        }
        const data = (await res.json()) as LoteApiResponse;
        setItensAuditados(data.itens);
        setResumoKpis(data.resumoKpis);
      } catch (err) {
        setErroLote(
          err instanceof Error
            ? err.message
            : "Erro inesperado ao recalcular lote."
        );
      } finally {
        setProcessandoLote(false);
      }
    },
    [configSessao, itensAuditados]
  );

  const atualizarConfigSessao = useCallback(
    (
      parcial: Partial<ConfigSessaoAuditoria>,
      recalcularSeHouverItens = true
    ) => {
      setConfigSessao((prev) => {
        const next: ConfigSessaoAuditoria = { ...prev, ...parcial };
        persistirSessaoLocal(next);
        if (recalcularSeHouverItens && itensAuditados.length > 0) {
          void recalcularLote(undefined, next);
        }
        return next;
      });
    },
    [itensAuditados.length, persistirSessaoLocal, recalcularLote]
  );

  const restaurarConfigPadrao = useCallback(() => {
    if (!configSistema) return;
    const padrao: ConfigSessaoAuditoria = {
      anoFiscal: configSistema.anoPadrao,
      uf: configSistema.ufPadrao,
      icmsPct: configSistema.icmsPadraoPct,
      issPct: configSistema.issPadraoPct,
      toleranciaReais: configSistema.toleranciaPadraoReais,
      ivaNaBaseIcmsIss: configSistema.ivaNaBaseIcmsIssPadrao,
      overrideCronograma: undefined,
    };
    try {
      window.localStorage.removeItem(STORAGE_KEY_SESSAO);
    } catch {
      // ignora erro de armazenamento local
    }
    setConfigSessao(padrao);
    if (itensAuditados.length > 0) {
      void recalcularLote(undefined, padrao);
    }
  }, [configSistema, itensAuditados.length, recalcularLote]);

  const atualizarItemAuditado = useCallback(
    async (itemAtualizado: InputCalculoItem, preservarRegrasNcm = false) => {
      const anterior = itensAuditados.find(
        (item) => item.input.id === itemAtualizado.id
      )?.input;

      if (anterior) {
        setOriginaisPorId((prev) =>
          prev[anterior.id] ? prev : { ...prev, [anterior.id]: anterior }
        );
      }

      const codigoOuTipoMudou =
        Boolean(anterior) &&
        (itemAtualizado.codigoNcmNbs !== anterior?.codigoNcmNbs ||
          itemAtualizado.tipoOperacao !== anterior?.tipoOperacao);

      const inputNormalizado: InputCalculoItem =
        !preservarRegrasNcm && codigoOuTipoMudou
          ? {
              ...itemAtualizado,
              estadoRegraNcm: undefined,
              opcoesDisponiveisNcm: undefined,
              opcaoClassificacao: undefined,
            }
          : itemAtualizado;

      const novosInputs = itensAuditados.map((item) =>
        item.input.id === inputNormalizado.id ? inputNormalizado : item.input
      );
      await recalcularLote(novosInputs);
    },
    [itensAuditados, recalcularLote]
  );

  const restaurarItemOriginal = useCallback(
    async (id: string) => {
      const original = originaisPorId[id];
      if (!original) return;
      const novosInputs = itensAuditados.map((item) =>
        item.input.id === id ? original : item.input
      );
      setOriginaisPorId((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
      await recalcularLote(novosInputs);
    },
    [itensAuditados, originaisPorId, recalcularLote]
  );

  const itemFoiEditado = useCallback(
    (id: string) => Boolean(originaisPorId[id]),
    [originaisPorId]
  );

  const carregarLoteTeste12 = useCallback(async () => {
    setProcessandoLote(true);
    setErroLote(null);
    try {
      const res = await fetch("/api/auditoria/lote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: LOTE_TESTE_12_CENARIOS,
          configSessao,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Erro ao auditar lote de teste (${res.status})`);
      }
      const data = (await res.json()) as LoteApiResponse;
      setItensAuditados(data.itens);
      setOriginaisPorId({});
      setResumoKpis(data.resumoKpis);
      setAbaAtiva("auditoria");
    } catch (err) {
      setErroLote(
        err instanceof Error
          ? err.message
          : "Erro inesperado ao carregar lote de teste."
      );
    } finally {
      setProcessandoLote(false);
    }
  }, [configSessao, setAbaAtiva]);

  const exportarRelatorioXlsx = useCallback(async () => {
    if (itensAuditados.length === 0) return;
    setExportandoExcel(true);
    setErroLote(null);
    try {
      const res = await fetch("/api/auditoria/exportar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itens: itensAuditados,
          configSessao,
        }),
      });
      if (!res.ok) {
        const msg = await res.text();
        throw new Error(msg || `Falha ao exportar relatório (${res.status})`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `auditoria-reforma-${configSessao.anoFiscal}-${configSessao.uf}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setErroLote(
        err instanceof Error ? err.message : "Erro ao exportar arquivo .xlsx."
      );
    } finally {
      setExportandoExcel(false);
    }
  }, [configSessao, itensAuditados]);

  const baixarPlanilhaModelo = useCallback(async () => {
    setBaixandoTemplate(true);
    setErroLote(null);
    try {
      const res = await fetch("/api/auditoria/template");
      if (!res.ok) {
        throw new Error(`Falha ao baixar planilha modelo (${res.status})`);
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
      setErroLote(
        err instanceof Error ? err.message : "Erro ao baixar planilha modelo."
      );
    } finally {
      setBaixandoTemplate(false);
    }
  }, []);

  const limparLote = useCallback(() => {
    setItensAuditados([]);
    setOriginaisPorId({});
    setResumoKpis(null);
    setErroLote(null);
  }, []);

  const abrirNoSimulador = useCallback(
    (draft: Omit<SimuladorDraft, "version">) => {
      draftVersionRef.current += 1;
      setSimuladorDraft({
        ...draft,
        version: draftVersionRef.current,
      });
      setAbaAtiva("simulador");
    },
    [setAbaAtiva]
  );

  const abrirNoEqualizador = useCallback(
    (draft: Omit<EqualizadorDraft, "version">) => {
      draftVersionRef.current += 1;
      setEqualizadorDraft({
        ...draft,
        version: draftVersionRef.current,
      });
      setAbaAtiva("equalizador");
    },
    [setAbaAtiva]
  );

  return (
    <AuditorContext.Provider
      value={{
        operacaoIniciada,
        portalHidratado,
        iniciarOperacao,
        voltarTelaEntrada,
        nomeOperador,
        setNomeOperador,
        abaAtiva,
        setAbaAtiva,
        tema,
        setTema,
        toggleTema,
        compararLadoALado,
        setCompararLadoALado,
        toggleCompararLadoALado,
        commandMenuAberto,
        setCommandMenuAberto,
        metadata,
        configSistema,
        configSessao,
        atualizarConfigSessao,
        restaurarConfigPadrao,
        statusCarregando,
        erroStatus,
        itensAuditados,
        resumoKpis,
        processandoLote,
        erroLote,
        definirResultadoLote,
        recalcularLote,
        atualizarItemAuditado,
        restaurarItemOriginal,
        itemFoiEditado,
        carregarLoteTeste12,
        exportandoExcel,
        baixandoTemplate,
        exportarRelatorioXlsx,
        baixarPlanilhaModelo,
        limparLote,
        simuladorDraft,
        abrirNoSimulador,
        equalizadorDraft,
        abrirNoEqualizador,
      }}
    >
      {children}
    </AuditorContext.Provider>
  );
}

export function useAuditor(): AuditorContextValue {
  const ctx = useContext(AuditorContext);
  if (!ctx) {
    throw new Error("useAuditor deve ser utilizado dentro de AuditorProvider.");
  }
  return ctx;
}
