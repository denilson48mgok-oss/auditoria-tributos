"use client";

import React, { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import { RotateCcw, Search } from "lucide-react";
import {
  NOME_OPERADOR_PADRAO,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import type { AnoFiscal, ParametrosAnoFiscal } from "@/types/auditoria";

const ANOS_ORDENADOS: AnoFiscal[] = [2027, 2028, 2029, 2030, 2031, 2032, 2033];

function parseDecimalSeguro(
  valor: string,
  minStr: string,
  maxStr: string
): { ok: true; valor: string } | { ok: false; erro: string } {
  const limpo = valor.trim().replace(",", ".");
  if (!limpo) {
    return { ok: false, erro: "Campo obrigatório." };
  }
  try {
    const dec = new Decimal(limpo);
    if (!dec.isFinite()) {
      return { ok: false, erro: "Valor numérico inválido." };
    }
    const min = new Decimal(minStr);
    const max = new Decimal(maxStr);
    if (dec.lt(min) || dec.gt(max)) {
      return {
        ok: false,
        erro: `Valor deve estar entre ${minStr} e ${maxStr}.`,
      };
    }
    return { ok: true, valor: dec.toFixed(2) };
  } catch {
    return { ok: false, erro: "Formato numérico inválido." };
  }
}

export function PainelParametros() {
  const {
    nomeOperador,
    setNomeOperador,
    configSistema,
    configSessao,
    atualizarConfigSessao,
    restaurarConfigPadrao,
    statusCarregando,
  } = useAuditor();

  const paramAnoOficial = useMemo<ParametrosAnoFiscal | null>(() => {
    if (!configSistema) return null;
    return configSistema.cronograma[String(configSessao.anoFiscal)] ?? null;
  }, [configSessao.anoFiscal, configSistema]);

  const [operadorLocal, setOperadorLocal] = useState(nomeOperador);
  const [toleranciaReais, setToleranciaReais] = useState(
    configSessao.toleranciaReais
  );
  const [icmsPct, setIcmsPct] = useState(configSessao.icmsPct);
  const [issPct, setIssPct] = useState(configSessao.issPct);

  const [cbsReferenciaPct, setCbsReferenciaPct] = useState(
    configSessao.overrideCronograma?.cbsReferenciaPct ??
      paramAnoOficial?.cbsReferenciaPct ??
      "10.40"
  );
  const [ibsUfReferenciaPct, setIbsUfReferenciaPct] = useState(
    configSessao.overrideCronograma?.ibsUfReferenciaPct ??
      paramAnoOficial?.ibsUfReferenciaPct ??
      "0.05"
  );
  const [ibsMunReferenciaPct, setIbsMunReferenciaPct] = useState(
    configSessao.overrideCronograma?.ibsMunReferenciaPct ??
      paramAnoOficial?.ibsMunReferenciaPct ??
      "0.05"
  );
  const [redutorComprasGovPct, setRedutorComprasGovPct] = useState(
    configSessao.overrideCronograma?.redutorComprasGovPct ??
      paramAnoOficial?.redutorComprasGovPct ??
      "39.70"
  );

  const [erroForm, setErroForm] = useState<string | null>(null);
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null);
  const [filtroUf, setFiltroUf] = useState("");

  useEffect(() => {
    setOperadorLocal(nomeOperador);
  }, [nomeOperador]);

  useEffect(() => {
    setToleranciaReais(configSessao.toleranciaReais);
    setIcmsPct(configSessao.icmsPct);
    setIssPct(configSessao.issPct);
    setCbsReferenciaPct(
      configSessao.overrideCronograma?.cbsReferenciaPct ??
        paramAnoOficial?.cbsReferenciaPct ??
        ""
    );
    setIbsUfReferenciaPct(
      configSessao.overrideCronograma?.ibsUfReferenciaPct ??
        paramAnoOficial?.ibsUfReferenciaPct ??
        ""
    );
    setIbsMunReferenciaPct(
      configSessao.overrideCronograma?.ibsMunReferenciaPct ??
        paramAnoOficial?.ibsMunReferenciaPct ??
        ""
    );
    setRedutorComprasGovPct(
      configSessao.overrideCronograma?.redutorComprasGovPct ??
        paramAnoOficial?.redutorComprasGovPct ??
        ""
    );
  }, [configSessao, paramAnoOficial]);

  const handleAplicarSessao = (e: React.FormEvent) => {
    e.preventDefault();
    setErroForm(null);
    setMensagemSucesso(null);

    const maxTol = configSistema?.toleranciaMaxCompraGovReais ?? "0.04";
    const tolRes = parseDecimalSeguro(toleranciaReais, "0.01", maxTol);
    if (!tolRes.ok) {
      setErroForm(`Tolerância de Centavos: ${tolRes.erro}`);
      return;
    }

    const icmsRes = parseDecimalSeguro(icmsPct, "0.00", "100.00");
    if (!icmsRes.ok) {
      setErroForm(`ICMS (%): ${icmsRes.erro}`);
      return;
    }

    const issRes = parseDecimalSeguro(issPct, "0.00", "100.00");
    if (!issRes.ok) {
      setErroForm(`ISS (%): ${issRes.erro}`);
      return;
    }

    const cbsRes = parseDecimalSeguro(cbsReferenciaPct, "0.00", "100.00");
    if (!cbsRes.ok) {
      setErroForm(`CBS Referência (%): ${cbsRes.erro}`);
      return;
    }

    const ibsUfRes = parseDecimalSeguro(ibsUfReferenciaPct, "0.00", "100.00");
    if (!ibsUfRes.ok) {
      setErroForm(`IBS UF (%): ${ibsUfRes.erro}`);
      return;
    }

    const ibsMunRes = parseDecimalSeguro(ibsMunReferenciaPct, "0.00", "100.00");
    if (!ibsMunRes.ok) {
      setErroForm(`IBS Municipal (%): ${ibsMunRes.erro}`);
      return;
    }

    const redutorRes = parseDecimalSeguro(
      redutorComprasGovPct,
      "0.00",
      "100.00"
    );
    if (!redutorRes.ok) {
      setErroForm(`Redutor Gov (%): ${redutorRes.erro}`);
      return;
    }

    const houveOverrideCronograma =
      !paramAnoOficial ||
      !new Decimal(cbsRes.valor).eq(paramAnoOficial.cbsReferenciaPct) ||
      !new Decimal(ibsUfRes.valor).eq(paramAnoOficial.ibsUfReferenciaPct) ||
      !new Decimal(ibsMunRes.valor).eq(paramAnoOficial.ibsMunReferenciaPct) ||
      !new Decimal(redutorRes.valor).eq(paramAnoOficial.redutorComprasGovPct);

    setNomeOperador(operadorLocal);
    atualizarConfigSessao({
      toleranciaReais: tolRes.valor,
      icmsPct: icmsRes.valor,
      issPct: issRes.valor,
      overrideCronograma: houveOverrideCronograma
        ? {
            cbsReferenciaPct: cbsRes.valor,
            ibsUfReferenciaPct: ibsUfRes.valor,
            ibsMunReferenciaPct: ibsMunRes.valor,
            redutorComprasGovPct: redutorRes.valor,
          }
        : undefined,
    });

    setMensagemSucesso(
      "Ajustes aplicados à sessão local (config/parametros_fiscais.json preservado)."
    );
  };

  const handleRestaurar = () => {
    setErroForm(null);
    setNomeOperador(NOME_OPERADOR_PADRAO);
    restaurarConfigPadrao();
    setMensagemSucesso(
      "Padrões oficiais de config/parametros_fiscais.json restaurados."
    );
  };

  const ufsFiltradas = useMemo(() => {
    const lista = configSistema?.ufs ?? [];
    const termo = filtroUf.trim().toLowerCase();
    if (!termo) return lista;
    return lista.filter(
      (u) =>
        u.uf.toLowerCase().includes(termo) ||
        u.nome.toLowerCase().includes(termo)
    );
  }, [configSistema?.ufs, filtroUf]);

  const overrideAtivo = Boolean(configSessao.overrideCronograma);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Cabeçalho estilo Linear */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-900/[0.08] pb-5 dark:border-white/[0.08]">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Parâmetros Fiscais
            </h2>
            {overrideAtivo && (
              <span className="rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-0.5 font-mono text-[11px] font-medium text-amber-700 dark:text-amber-400">
                Override na sessão
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Ajustes aplicados apenas nesta sessão (memória/localStorage). O
            arquivo oficial{" "}
            <code className="font-mono text-zinc-700 dark:text-zinc-300">
              config/parametros_fiscais.json
            </code>{" "}
            permanece intacto.
          </p>
        </div>

        <button
          type="button"
          onClick={handleRestaurar}
          disabled={!configSistema || statusCarregando}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-900/[0.10] bg-white px-3 text-xs font-medium text-zinc-700 transition-colors duration-150 hover:border-blue-500/40 hover:bg-zinc-50 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-300 dark:hover:border-blue-500/40 dark:hover:bg-[#18181B]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          <span>Restaurar padrão oficial</span>
        </button>
      </div>

      {/* Formulário Linear: rótulo à esquerda, controle à direita */}
      <form onSubmit={handleAplicarSessao} className="space-y-6">
        <div className="divide-y divide-zinc-900/[0.08] rounded-xl border border-zinc-900/[0.08] bg-white px-5 obs-hairline dark:divide-white/[0.08] dark:border-white/[0.08] dark:bg-[#111113]">
          {/* Identificação do Operador / Unidade (Tela de Entrada) */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <label
                htmlFor="param-operador"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Operador / Unidade Administrativa
              </label>
              <p className="text-xs text-zinc-500">
                Exibido no subtítulo da Tela de Entrada (Portal).
              </p>
            </div>
            <input
              id="param-operador"
              type="text"
              maxLength={64}
              value={operadorLocal}
              onChange={(e) => setOperadorLocal(e.target.value)}
              placeholder={NOME_OPERADOR_PADRAO}
              className="h-9 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-xs text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100 sm:w-64"
            />
          </div>

          {/* Exercício e UF */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                Exercício Fiscal &amp; UF Padrão
              </p>
              <p className="text-xs text-zinc-500">
                Define o ano do cronograma de transição e o ICMS interno modal.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <select
                aria-label="Exercício Fiscal"
                value={configSessao.anoFiscal}
                onChange={(e) =>
                  atualizarConfigSessao({
                    anoFiscal: Number(e.target.value) as AnoFiscal,
                  })
                }
                className="h-9 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              >
                {ANOS_ORDENADOS.map((ano) => (
                  <option key={ano} value={ano}>
                    {ano}
                  </option>
                ))}
              </select>

              <select
                aria-label="Unidade Federativa"
                value={configSessao.uf}
                onChange={(e) => {
                  const ufSelecionada = configSistema?.ufs.find(
                    (u) => u.uf === e.target.value
                  );
                  atualizarConfigSessao({
                    uf: e.target.value,
                    icmsPct: ufSelecionada
                      ? ufSelecionada.icmsInternoPct
                      : configSessao.icmsPct,
                  });
                }}
                className="h-9 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              >
                {(configSistema?.ufs ?? []).map((u) => (
                  <option key={u.uf} value={u.uf}>
                    {u.uf} ({u.icmsInternoPct}%)
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Tese Tributária */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
                IVA na base de ICMS / ISS
              </p>
              <p className="text-xs text-zinc-500">
                Alterna entre Cenário A (Conservador) e Cenário B (por dentro).
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={configSessao.ivaNaBaseIcmsIss}
              onClick={() =>
                atualizarConfigSessao({
                  ivaNaBaseIcmsIss: !configSessao.ivaNaBaseIcmsIss,
                })
              }
              className="inline-flex h-9 items-center gap-2.5 self-start rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 font-mono text-xs text-zinc-800 transition-colors duration-150 hover:border-blue-500/40 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-200 sm:self-auto"
            >
              <span>
                {configSessao.ivaNaBaseIcmsIss ? "Cenário B" : "Cenário A"}
              </span>
              <span
                className={`inline-flex h-4 w-7 items-center rounded-full p-0.5 transition-colors duration-150 ${
                  configSessao.ivaNaBaseIcmsIss
                    ? "bg-blue-600"
                    : "bg-zinc-300 dark:bg-zinc-700"
                }`}
              >
                <span
                  className={`h-3 w-3 rounded-full bg-white transition-transform duration-150 ${
                    configSessao.ivaNaBaseIcmsIss
                      ? "translate-x-3"
                      : "translate-x-0"
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Tolerância de centavos */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <label
                htmlFor="param-tol"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                Tolerância de Centavos (R$)
              </label>
              <p className="text-xs text-zinc-500">
                Faixa permitida: R$ 0,01 a R${" "}
                {(configSistema?.toleranciaMaxCompraGovReais ?? "0.04").replace(
                  ".",
                  ","
                )}
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <input
                type="range"
                min="0.01"
                max={configSistema?.toleranciaMaxCompraGovReais ?? "0.04"}
                step="0.01"
                value={toleranciaReais}
                onChange={(e) => setToleranciaReais(e.target.value)}
                className="w-28 accent-blue-600"
              />
              <input
                id="param-tol"
                type="text"
                inputMode="decimal"
                value={toleranciaReais}
                onChange={(e) => setToleranciaReais(e.target.value)}
                className="h-9 w-24 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-right font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
            </div>
          </div>

          {/* ICMS e ISS */}
          <div className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center">
            <div>
              <label
                htmlFor="param-icms"
                className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
              >
                ICMS Interno (%) &amp; ISS Municipal (%)
              </label>
              <p className="text-xs text-zinc-500">
                Alíquotas nominais padrão aplicadas a bens e serviços.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                id="param-icms"
                type="text"
                inputMode="decimal"
                aria-label="ICMS Interno (%)"
                value={icmsPct}
                onChange={(e) => setIcmsPct(e.target.value)}
                className="h-9 w-24 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-right font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
              <input
                id="param-iss"
                type="text"
                inputMode="decimal"
                aria-label="ISS Municipal (%)"
                value={issPct}
                onChange={(e) => setIssPct(e.target.value)}
                className="h-9 w-24 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-right font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Alíquotas de referência e Redutor */}
          {[
            {
              id: "param-redutor",
              titulo: "Redutor Compras Governamentais (%)",
              desc: "Art. 472 da LC 214/2025 (padrão oficial 39,70%).",
              val: redutorComprasGovPct,
              set: setRedutorComprasGovPct,
            },
            {
              id: "param-cbs",
              titulo: "CBS Referência (%)",
              desc: "Alíquota federal de referência do exercício ativo.",
              val: cbsReferenciaPct,
              set: setCbsReferenciaPct,
            },
            {
              id: "param-ibs-uf",
              titulo: "IBS Estadual Referência (%)",
              desc: "Parcela estadual do IBS no exercício ativo.",
              val: ibsUfReferenciaPct,
              set: setIbsUfReferenciaPct,
            },
            {
              id: "param-ibs-mun",
              titulo: "IBS Municipal Referência (%)",
              desc: "Parcela municipal do IBS no exercício ativo.",
              val: ibsMunReferenciaPct,
              set: setIbsMunReferenciaPct,
            },
          ].map((campo) => (
            <div
              key={campo.id}
              className="flex flex-col justify-between gap-3 py-4 sm:flex-row sm:items-center"
            >
              <div>
                <label
                  htmlFor={campo.id}
                  className="text-sm font-medium text-zinc-900 dark:text-zinc-100"
                >
                  {campo.titulo}
                </label>
                <p className="text-xs text-zinc-500">{campo.desc}</p>
              </div>
              <input
                id={campo.id}
                type="text"
                inputMode="decimal"
                value={campo.val}
                onChange={(e) => campo.set(e.target.value)}
                className="h-9 w-28 rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-3 text-right font-mono text-xs tabular-nums text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-100"
              />
            </div>
          ))}
        </div>

        {erroForm && (
          <div className="rounded-lg border border-rose-500/25 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-400">
            {erroForm}
          </div>
        )}

        {mensagemSucesso && (
          <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-400">
            {mensagemSucesso}
          </div>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={statusCarregando}
            className="h-9 rounded-lg bg-blue-600 px-4 text-xs font-medium text-white shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)] transition-colors duration-150 hover:bg-blue-500 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60"
          >
            Aplicar ajustes na sessão
          </button>
        </div>
      </form>

      {/* Cronograma de Transição 2027-2033 */}
      <section className="space-y-3 border-t border-zinc-900/[0.08] pt-6 dark:border-white/[0.08]">
        <div>
          <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Cronograma de Transição (2027–2033)
          </h3>
          <p className="text-xs text-zinc-500">
            Clique em qualquer ano para ativar os parâmetros oficiais de
            referência.
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-zinc-900/[0.08] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          <table className="w-full divide-y divide-zinc-900/[0.08] text-left font-mono text-xs tabular-nums dark:divide-white/[0.08]">
            <thead className="bg-zinc-50 text-[11px] text-zinc-500 dark:bg-[#09090B]">
              <tr>
                <th className="px-4 py-2.5 font-medium">Ano</th>
                <th className="px-3 py-2.5 text-right font-medium">CBS</th>
                <th className="px-3 py-2.5 text-right font-medium">IBS UF</th>
                <th className="px-3 py-2.5 text-right font-medium">IBS Mun</th>
                <th className="px-3 py-2.5 text-right font-medium">Total</th>
                <th className="px-3 py-2.5 text-right font-medium">Redutor</th>
                <th className="px-4 py-2.5 text-right font-medium">
                  ICMS/ISS
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
              {ANOS_ORDENADOS.map((ano) => {
                const row = configSistema?.cronograma[String(ano)];
                if (!row) return null;
                const ativo = configSessao.anoFiscal === ano;
                const totalRef = new Decimal(row.cbsReferenciaPct)
                  .plus(row.ibsUfReferenciaPct)
                  .plus(row.ibsMunReferenciaPct)
                  .toFixed(2);
                return (
                  <tr
                    key={ano}
                    onClick={() => atualizarConfigSessao({ anoFiscal: ano })}
                    className={`cursor-pointer transition-colors duration-150 ${
                      ativo
                        ? "bg-blue-500/[0.09]"
                        : "hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <td className="px-4 py-2.5 font-semibold text-zinc-950 dark:text-zinc-100">
                      <span className="inline-flex items-center gap-2">
                        {row.ano}
                        {ativo && (
                          <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
                        )}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right text-zinc-600 dark:text-zinc-400">
                      {formatarPct(row.cbsReferenciaPct)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-zinc-600 dark:text-zinc-400">
                      {formatarPct(row.ibsUfReferenciaPct)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-zinc-600 dark:text-zinc-400">
                      {formatarPct(row.ibsMunReferenciaPct)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {formatarPct(totalRef)}
                    </td>
                    <td className="px-3 py-2.5 text-right text-emerald-700 dark:text-emerald-400">
                      -{formatarPct(row.redutorComprasGovPct)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-zinc-600 dark:text-zinc-400">
                      {new Decimal(row.fatorTransicaoIcmsIss)
                        .times(100)
                        .toFixed(0)}
                      %
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Tabela das 27 UFs */}
      <section className="space-y-3 border-t border-zinc-900/[0.08] pt-6 dark:border-white/[0.08]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
              Alíquotas Modais de ICMS ({configSistema?.ufs.length ?? 27} UFs)
            </h3>
            <p className="text-xs text-zinc-500">
              Clique em uma UF para aplicá-la imediatamente na sessão.
            </p>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              id="parametros-uf-search"
              type="text"
              value={filtroUf}
              onChange={(e) => setFiltroUf(e.target.value)}
              placeholder="Filtrar UF..."
              aria-label="Filtrar UF"
              className="h-8 w-40 rounded-lg border border-zinc-900/[0.08] bg-white pl-8 pr-2.5 text-xs text-zinc-950 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-500/60 dark:border-white/[0.08] dark:bg-[#111113] dark:text-zinc-100"
            />
          </div>
        </div>

        <div className="max-h-72 overflow-y-auto rounded-xl border border-zinc-900/[0.08] bg-white obs-hairline dark:border-white/[0.08] dark:bg-[#111113]">
          <table className="w-full divide-y divide-zinc-900/[0.08] text-left text-xs dark:divide-white/[0.08]">
            <thead className="sticky top-0 bg-zinc-50 font-mono text-[11px] text-zinc-500 dark:bg-[#09090B]">
              <tr>
                <th className="px-4 py-2 font-medium">UF</th>
                <th className="px-3 py-2 font-medium">Unidade Federativa</th>
                <th className="px-4 py-2 text-right font-medium">
                  ICMS Interno
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
              {ufsFiltradas.map((item) => {
                const ativa = configSessao.uf === item.uf;
                return (
                  <tr
                    key={item.uf}
                    onClick={() =>
                      atualizarConfigSessao({
                        uf: item.uf,
                        icmsPct: item.icmsInternoPct,
                      })
                    }
                    className={`cursor-pointer transition-colors duration-150 ${
                      ativa
                        ? "bg-blue-500/[0.09]"
                        : "hover:bg-zinc-50 dark:hover:bg-white/[0.03]"
                    }`}
                  >
                    <td className="px-4 py-2 font-mono font-semibold text-zinc-950 dark:text-zinc-100">
                      {item.uf}
                    </td>
                    <td className="px-3 py-2 text-zinc-700 dark:text-zinc-300">
                      {item.nome}
                    </td>
                    <td className="px-4 py-2 text-right font-mono font-medium tabular-nums text-zinc-900 dark:text-zinc-100">
                      {formatarPct(item.icmsInternoPct)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
