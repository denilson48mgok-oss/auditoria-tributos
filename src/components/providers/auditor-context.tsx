"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Decimal from "decimal.js";
import type {
  ConfigSessaoAuditoria,
  ConfiguracaoFiscalSistema,
  InputCalculoItem,
  ReceitaDbMetadata,
  ResultadoAuditoriaItem,
  ResumoKpisAuditoria,
} from "@/types/auditoria";

export type AbaNavegacao = "lote" | "simulador" | "parametros";
export type TemaInterface = "dark" | "light";

interface StatusApiResponse {
  metadata: ReceitaDbMetadata;
  config: ConfiguracaoFiscalSistema;
}

interface LoteApiResponse {
  itens: ResultadoAuditoriaItem[];
  resumoKpis: ResumoKpisAuditoria;
}

interface AuditorContextValue {
  abaAtiva: AbaNavegacao;
  setAbaAtiva: (aba: AbaNavegacao) => void;
  tema: TemaInterface;
  setTema: (tema: TemaInterface) => void;
  toggleTema: () => void;
  compararLadoALado: boolean;
  setCompararLadoALado: (ativo: boolean) => void;
  toggleCompararLadoALado: () => void;
  metadata: ReceitaDbMetadata | null;
  configSistema: ConfiguracaoFiscalSistema | null;
  configSessao: ConfigSessaoAuditoria;
  atualizarConfigSessao: (
    parcial: Partial<ConfigSessaoAuditoria>,
    recalcularSeHouverItens?: boolean
  ) => void;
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
  atualizarItemAuditado: (itemAtualizado: InputCalculoItem) => Promise<void>;
  limparLote: () => void;
}

const CONFIG_SESSAO_INICIAL: ConfigSessaoAuditoria = {
  anoFiscal: 2027,
  uf: "DF",
  icmsPct: "20.00",
  issPct: "5.00",
  toleranciaReais: "0.02",
  ivaNaBaseIcmsIss: false,
};

const AuditorContext = createContext<AuditorContextValue | undefined>(undefined);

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
    return "0,00%";
  }
}

export function AuditorProvider({ children }: { children: ReactNode }) {
  const [abaAtiva, setAbaAtiva] = useState<AbaNavegacao>("lote");
  const [tema, setTemaState] = useState<TemaInterface>("dark");
  const [compararLadoALado, setCompararLadoALado] = useState<boolean>(false);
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
  const [resumoKpis, setResumoKpis] = useState<ResumoKpisAuditoria | null>(
    null
  );
  const [processandoLote, setProcessandoLote] = useState<boolean>(false);
  const [erroLote, setErroLote] = useState<string | null>(null);

  const aplicarTemaNoDocumento = useCallback((novoTema: TemaInterface) => {
    if (typeof document === "undefined") return;
    const html = document.documentElement;
    const body = document.body;
    if (novoTema === "dark") {
      html.classList.add("dark");
      body.classList.remove("bg-slate-50", "text-slate-900");
      body.classList.add("bg-slate-950", "text-slate-100");
    } else {
      html.classList.remove("dark");
      body.classList.remove("bg-slate-950", "text-slate-100");
      body.classList.add("bg-slate-50", "text-slate-900");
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

  const toggleCompararLadoALado = useCallback(() => {
    setCompararLadoALado((prev) => !prev);
  }, []);

  useEffect(() => {
    aplicarTemaNoDocumento("dark");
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
        setConfigSessao({
          anoFiscal: data.config.anoPadrao,
          uf: data.config.ufPadrao,
          icmsPct: data.config.icmsPadraoPct,
          issPct: data.config.issPadraoPct,
          toleranciaReais: data.config.toleranciaPadraoReais,
          ivaNaBaseIcmsIss: data.config.ivaNaBaseIcmsIssPadrao,
        });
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

  const definirResultadoLote = useCallback(
    (itens: ResultadoAuditoriaItem[], resumo: ResumoKpisAuditoria) => {
      setItensAuditados(itens);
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
        if (recalcularSeHouverItens && itensAuditados.length > 0) {
          void recalcularLote(undefined, next);
        }
        return next;
      });
    },
    [itensAuditados.length, recalcularLote]
  );

  const atualizarItemAuditado = useCallback(
    async (itemAtualizado: InputCalculoItem) => {
      const novosInputs = itensAuditados.map((item) =>
        item.input.id === itemAtualizado.id ? itemAtualizado : item.input
      );
      await recalcularLote(novosInputs);
    },
    [itensAuditados, recalcularLote]
  );

  const limparLote = useCallback(() => {
    setItensAuditados([]);
    setResumoKpis(null);
    setErroLote(null);
  }, []);

  return (
    <AuditorContext.Provider
      value={{
        abaAtiva,
        setAbaAtiva,
        tema,
        setTema,
        toggleTema,
        compararLadoALado,
        setCompararLadoALado,
        toggleCompararLadoALado,
        metadata,
        configSistema,
        configSessao,
        atualizarConfigSessao,
        statusCarregando,
        erroStatus,
        itensAuditados,
        resumoKpis,
        processandoLote,
        erroLote,
        definirResultadoLote,
        recalcularLote,
        atualizarItemAuditado,
        limparLote,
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
