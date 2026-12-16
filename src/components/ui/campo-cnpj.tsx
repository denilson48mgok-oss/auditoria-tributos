"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { AlertTriangle, Loader2, Search, X } from "lucide-react";
import { DicaCampo } from "@/components/ui/guia-tela";
import type { ConsultaCnpjResultado } from "@/lib/cnpj/consulta-cnpj";

export interface CampoCnpjProps {
  onResultado: (dados: ConsultaCnpjResultado) => void;
  modo?: "padrao" | "compacto";
  rotulo?: string;
  ufSessao?: string;
}

const PESOS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const PESOS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const TEXTO_DICA_CNPJ =
  "Consulta a base aberta da Receita Federal e preenche automaticamente se a empresa é do Simples, MEI, Lucro Real ou Presumido. Fica salvo no seu computador por 7 dias.";

function limparDigitosCnpj(raw: string): string {
  return raw.replace(/\D/g, "").slice(0, 14);
}

function mascararCnpj(raw: string): string {
  const d = limparDigitosCnpj(raw);
  if (d.length <= 2) return d;
  if (d.length <= 5) return `${d.slice(0, 2)}.${d.slice(2)}`;
  if (d.length <= 8) return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5)}`;
  if (d.length <= 12) {
    return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8)}`;
  }
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`;
}

function validarCnpjLocal(digitos: string): boolean {
  if (digitos.length !== 14 || /^(\d)\1{13}$/.test(digitos)) return false;
  let soma1 = 0;
  for (let i = 0; i < PESOS_DV1.length; i += 1) {
    soma1 += Number(digitos[i]) * PESOS_DV1[i];
  }
  const r1 = soma1 % 11;
  const dv1 = r1 < 2 ? 0 : 11 - r1;
  if (dv1 !== Number(digitos[12])) return false;

  let soma2 = 0;
  for (let i = 0; i < PESOS_DV2.length; i += 1) {
    soma2 += Number(digitos[i]) * PESOS_DV2[i];
  }
  const r2 = soma2 % 11;
  const dv2 = r2 < 2 ? 0 : 11 - r2;
  return dv2 === Number(digitos[13]);
}

function obterBadgeRegime(dados: ConsultaCnpjResultado): {
  texto: string;
  classe: string;
} {
  if (dados.regime2027 === "SIMPLES_DAS") {
    return {
      texto: dados.optanteMei ? "MEI · Simples DAS" : "Simples / MEI",
      classe:
        "border-amber-500/30 bg-amber-500/12 text-amber-700 dark:text-amber-300",
    };
  }
  if (dados.regime2026 === "LUCRO_REAL") {
    return {
      texto: "Regime Regular · 39,7% (Lucro Real)",
      classe:
        "border-blue-500/30 bg-blue-500/12 text-blue-700 dark:text-blue-300",
    };
  }
  if (dados.regime2026 === "LUCRO_PRESUMIDO") {
    return {
      texto: "Regime Regular · 39,7% (Lucro Presumido)",
      classe:
        "border-blue-500/30 bg-blue-500/12 text-blue-700 dark:text-blue-300",
    };
  }
  if (dados.regime2027 === "REGULAR") {
    return {
      texto: "Regime Regular · 39,7%",
      classe:
        "border-blue-500/30 bg-blue-500/12 text-blue-700 dark:text-blue-300",
    };
  }
  return {
    texto: "Confirmar regime manualmente",
    classe:
      "border-zinc-500/30 bg-zinc-500/10 text-zinc-700 dark:text-zinc-300",
  };
}

export function CampoCnpj({
  onResultado,
  modo = "padrao",
  rotulo = "Não sabe o regime? Cole o CNPJ da empresa (opcional)",
  ufSessao,
}: CampoCnpjProps) {
  const inputId = useId();
  const [valor, setValor] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [erroLocal, setErroLocal] = useState<string | null>(null);
  const [erroRede, setErroRede] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ConsultaCnpjResultado | null>(
    null
  );

  const abortRef = useRef<AbortController | null>(null);
  const ultimoCnpjConsultadoRef = useRef<string | null>(null);
  const onResultadoRef = useRef(onResultado);

  useEffect(() => {
    onResultadoRef.current = onResultado;
  }, [onResultado]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const executarConsulta = useCallback(async (digitos: string) => {
    if (!validarCnpjLocal(digitos)) {
      setErroLocal("CNPJ com número inválido — confira os 14 dígitos");
      setErroRede(null);
      setResultado(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    ultimoCnpjConsultadoRef.current = digitos;

    setCarregando(true);
    setErroLocal(null);
    setErroRede(null);

    try {
      const res = await fetch(`/api/cnpj/${digitos}`, {
        signal: controller.signal,
      });
      const payload = (await res.json()) as ConsultaCnpjResultado & {
        erro?: string;
      };

      if (!res.ok) {
        setResultado(null);
        setErroRede(
          payload.erro ??
            "Não foi possível consultar o CNPJ online agora. Selecione o regime manualmente abaixo."
        );
        return;
      }

      setResultado(payload);
      onResultadoRef.current(payload);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setResultado(null);
      setErroRede(
        "Não foi possível consultar o CNPJ online agora (rede indisponível ou bloqueada). Selecione o regime manualmente abaixo."
      );
    } finally {
      if (abortRef.current === controller) {
        setCarregando(false);
      }
    }
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const digitos = limparDigitosCnpj(e.target.value);
    setValor(mascararCnpj(digitos));
    setErroRede(null);

    if (digitos.length < 14) {
      abortRef.current?.abort();
      setCarregando(false);
      setErroLocal(null);
      if (resultado && resultado.cnpj !== digitos) {
        setResultado(null);
        ultimoCnpjConsultadoRef.current = null;
      }
      return;
    }

    if (!validarCnpjLocal(digitos)) {
      abortRef.current?.abort();
      setCarregando(false);
      setResultado(null);
      ultimoCnpjConsultadoRef.current = null;
      setErroLocal("CNPJ com número inválido — confira os 14 dígitos");
      return;
    }

    setErroLocal(null);
    if (ultimoCnpjConsultadoRef.current !== digitos) {
      void executarConsulta(digitos);
    }
  };

  const handleLimpar = () => {
    abortRef.current?.abort();
    setValor("");
    setCarregando(false);
    setErroLocal(null);
    setErroRede(null);
    setResultado(null);
    ultimoCnpjConsultadoRef.current = null;
  };

  const handleBotaoConsultar = () => {
    const digitos = limparDigitosCnpj(valor);
    if (digitos.length < 14) {
      setErroLocal("Digite ou cole os 14 dígitos do CNPJ");
      return;
    }
    void executarConsulta(digitos);
  };

  const compacto = modo === "compacto";
  const badgeRegime = resultado ? obterBadgeRegime(resultado) : null;
  const ufDivergente =
    Boolean(ufSessao) &&
    Boolean(resultado?.uf) &&
    resultado!.uf.toUpperCase() !== ufSessao!.toUpperCase();

  return (
    <div className={compacto ? "space-y-1.5" : "mb-2.5 space-y-1.5"}>
      {!compacto && (
        <div className="flex items-center gap-1.5">
          <label
            htmlFor={inputId}
            className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400"
          >
            {rotulo}
          </label>
          <DicaCampo texto={TEXTO_DICA_CNPJ} />
        </div>
      )}

      <div className="flex items-center gap-1.5">
        <div className="relative flex-1">
          <input
            id={inputId}
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={valor}
            onChange={handleChange}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleBotaoConsultar();
              }
            }}
            aria-label={compacto ? rotulo : undefined}
            placeholder={
              compacto ? "CNPJ (opcional) · 00.000.000/0001-91" : "00.000.000/0001-91"
            }
            className={`w-full rounded-lg border bg-zinc-50 font-mono tabular-nums text-zinc-900 placeholder:font-sans placeholder:text-zinc-400 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:bg-[#18181B] dark:text-zinc-100 dark:placeholder:text-zinc-500 ${
              erroLocal
                ? "border-amber-500/50"
                : "border-zinc-900/[0.08] dark:border-white/[0.08]"
            } ${
              compacto
                ? "h-7 px-2 pr-7 text-[11px]"
                : "h-8 px-2.5 pr-28 text-xs"
            }`}
          />

          {carregando && (
            <span className="pointer-events-none absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1 text-[10px] text-blue-600 dark:text-blue-400">
              <Loader2 className="h-3 w-3 animate-spin" />
              {!compacto && <span>Buscando na Receita...</span>}
            </span>
          )}
        </div>

        {compacto && <DicaCampo texto={TEXTO_DICA_CNPJ} />}

        <button
          type="button"
          onClick={handleBotaoConsultar}
          disabled={carregando || limparDigitosCnpj(valor).length < 14}
          title="Consultar CNPJ na Receita Federal"
          className={`inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-zinc-900/[0.08] bg-white font-medium text-zinc-700 transition-colors hover:border-blue-500/40 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-45 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-300 dark:hover:border-blue-500/40 dark:hover:text-blue-300 ${
            compacto ? "h-7 px-2 text-[10px]" : "h-8 px-2.5 text-[11px]"
          }`}
        >
          <Search className="h-3 w-3" />
          {!compacto && <span>Consultar</span>}
        </button>
      </div>

      {erroLocal && (
        <p
          role="alert"
          className="text-[11px] font-medium text-amber-600 dark:text-amber-400"
        >
          {erroLocal}
        </p>
      )}

      {erroRede && (
        <p
          role="alert"
          className="rounded-lg border border-amber-500/25 bg-amber-500/8 px-2.5 py-1.5 text-[11px] leading-snug text-amber-700 dark:text-amber-300"
        >
          {erroRede}
        </p>
      )}

      {resultado && badgeRegime && (
        <div className="space-y-1.5 rounded-lg border border-zinc-900/[0.08] bg-zinc-50/90 p-2.5 dark:border-white/[0.08] dark:bg-[#09090B]/80">
          {/* Linha 1: Razão Social + UF + Situação + Limpar */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span
                title={resultado.razaoSocial}
                className="truncate text-xs font-medium text-zinc-900 dark:text-zinc-100"
              >
                {resultado.razaoSocial}
              </span>
              {resultado.uf && (
                <span className="shrink-0 rounded border border-zinc-900/[0.08] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-zinc-600 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-300">
                  {resultado.uf}
                </span>
              )}
              {resultado.empresaAtiva ? (
                <span className="shrink-0 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                  ● Ativa
                </span>
              ) : (
                <span className="shrink-0 rounded-full border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:text-rose-300">
                  ⚠ {resultado.situacaoCadastral}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleLimpar}
              aria-label="Limpar consulta de CNPJ"
              className="inline-flex shrink-0 items-center gap-0.5 rounded px-1 py-0.5 text-[10px] text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-white/[0.08] dark:hover:text-zinc-200"
            >
              <X className="h-3 w-3" />
              {!compacto && <span>Limpar</span>}
            </button>
          </div>

          {/* Alerta crítico de empresa irregular */}
          {!resultado.empresaAtiva && (
            <div
              role="alert"
              className="flex items-start gap-1.5 rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-300"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>
                Atenção: CNPJ com situação {resultado.situacaoCadastral} na
                Receita Federal — confira antes de contratar.
              </span>
            </div>
          )}

          {/* Linha 2: Badge do regime + tag de origem + aviso honesto */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span
              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium ${badgeRegime.classe}`}
            >
              {badgeRegime.texto}
            </span>
            <span className="rounded border border-zinc-900/[0.06] bg-white/80 px-1.5 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.06] dark:bg-white/[0.04] dark:text-zinc-400">
              {resultado.origemDados === "CACHE_LOCAL"
                ? "Cache local"
                : "Receita"}
            </span>
          </div>

          <p className="text-[11px] leading-snug text-zinc-600 dark:text-zinc-400">
            {resultado.avisoRegime}
          </p>

          {ufDivergente && (
            <p className="text-[10px] leading-snug text-blue-700 dark:text-blue-400">
              Empresa de {resultado.uf} (sessão atual está em {ufSessao}) —
              ajuste a alíquota se for operação interestadual.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
