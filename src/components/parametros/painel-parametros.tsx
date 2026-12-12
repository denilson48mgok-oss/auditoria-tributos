"use client";

import React, { useEffect, useMemo, useState } from "react";
import Decimal from "decimal.js";
import {
  formatarMoedaBRL,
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
    configSistema,
    configSessao,
    atualizarConfigSessao,
    statusCarregando,
  } = useAuditor();

  const paramAnoOficial = useMemo<ParametrosAnoFiscal | null>(() => {
    if (!configSistema) return null;
    return configSistema.cronograma[String(configSessao.anoFiscal)] ?? null;
  }, [configSessao.anoFiscal, configSistema]);

  const [toleranciaReais, setToleranciaReais] = useState(
    configSessao.toleranciaReais
  );
  const [icmsPct, setIcmsPct] = useState(configSessao.icmsPct);
  const [issPct, setIssPct] = useState(configSessao.issPct);

  const [cbsReferenciaPct, setCbsReferenciaPct] = useState(
    configSessao.overrideCronograma?.cbsReferenciaPct ??
      paramAnoOficial?.cbsReferenciaPct ??
      "8.80"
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
      setErroForm(`IBS UF Referência (%): ${ibsUfRes.erro}`);
      return;
    }

    const ibsMunRes = parseDecimalSeguro(ibsMunReferenciaPct, "0.00", "100.00");
    if (!ibsMunRes.ok) {
      setErroForm(`IBS Mun Referência (%): ${ibsMunRes.erro}`);
      return;
    }

    const redutorRes = parseDecimalSeguro(
      redutorComprasGovPct,
      "0.00",
      "100.00"
    );
    if (!redutorRes.ok) {
      setErroForm(`Redutor Compras Gov (%): ${redutorRes.erro}`);
      return;
    }

    const houveOverrideCronograma =
      !paramAnoOficial ||
      !new Decimal(cbsRes.valor).eq(paramAnoOficial.cbsReferenciaPct) ||
      !new Decimal(ibsUfRes.valor).eq(paramAnoOficial.ibsUfReferenciaPct) ||
      !new Decimal(ibsMunRes.valor).eq(paramAnoOficial.ibsMunReferenciaPct) ||
      !new Decimal(redutorRes.valor).eq(paramAnoOficial.redutorComprasGovPct);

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
      "Parâmetros temporários aplicados à sessão e lote recalculado (se houver itens)."
    );
  };

  const handleRestaurarPadroes = () => {
    if (!configSistema) return;
    setErroForm(null);
    atualizarConfigSessao({
      anoFiscal: configSistema.anoPadrao,
      uf: configSistema.ufPadrao,
      icmsPct: configSistema.icmsPadraoPct,
      issPct: configSistema.issPadraoPct,
      toleranciaReais: configSistema.toleranciaPadraoReais,
      ivaNaBaseIcmsIss: configSistema.ivaNaBaseIcmsIssPadrao,
      overrideCronograma: undefined,
    });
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
    <div className="space-y-6">
      {/* Formulário de Ajuste Temporário de Sessão */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Ajuste Temporário de Sessão ({configSessao.anoFiscal} ·{" "}
                {configSessao.uf})
              </h2>
              {overrideAtivo && (
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                  Override Ativo
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Altere alíquotas ou tolerância apenas nesta sessão sem modificar{" "}
              <code className="font-mono">config/parametros_fiscais.json</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={handleRestaurarPadroes}
            disabled={!configSistema || statusCarregando}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Restaurar Padrões Oficiais
          </button>
        </div>

        <form onSubmit={handleAplicarSessao} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {/* Tolerância 0.01 a 0.04 */}
            <div>
              <label
                htmlFor="param-tol"
                className="mb-1 flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                <span>Tolerância Centavos (R$)</span>
                <span className="font-mono font-semibold text-blue-600 dark:text-sky-400">
                  {formatarMoedaBRL(toleranciaReais)}
                </span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="param-tol"
                  type="range"
                  min="0.01"
                  max={configSistema?.toleranciaMaxCompraGovReais ?? "0.04"}
                  step="0.01"
                  value={toleranciaReais}
                  onChange={(e) => setToleranciaReais(e.target.value)}
                  className="w-full accent-blue-600"
                />
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label="Tolerância em Reais"
                  value={toleranciaReais}
                  onChange={(e) => setToleranciaReais(e.target.value)}
                  className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                />
              </div>
              <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Faixa permitida: R$ 0,01 a R${" "}
                {(configSistema?.toleranciaMaxCompraGovReais ?? "0.04").replace(
                  ".",
                  ","
                )}
              </p>
            </div>

            {/* ICMS (%) */}
            <div>
              <label
                htmlFor="param-icms"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                ICMS Interno Sessão (%)
              </label>
              <input
                id="param-icms"
                type="text"
                inputMode="decimal"
                value={icmsPct}
                onChange={(e) => setIcmsPct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* ISS (%) */}
            <div>
              <label
                htmlFor="param-iss"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                ISS Sessão (%)
              </label>
              <input
                id="param-iss"
                type="text"
                inputMode="decimal"
                value={issPct}
                onChange={(e) => setIssPct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* Redutor Compras Gov (%) */}
            <div>
              <label
                htmlFor="param-redutor"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Override Redutor Gov (%)
              </label>
              <input
                id="param-redutor"
                type="text"
                inputMode="decimal"
                value={redutorComprasGovPct}
                onChange={(e) => setRedutorComprasGovPct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* CBS Referência (%) */}
            <div>
              <label
                htmlFor="param-cbs"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Override CBS Referência (%)
              </label>
              <input
                id="param-cbs"
                type="text"
                inputMode="decimal"
                value={cbsReferenciaPct}
                onChange={(e) => setCbsReferenciaPct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* IBS UF Referência (%) */}
            <div>
              <label
                htmlFor="param-ibs-uf"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Override IBS UF Referência (%)
              </label>
              <input
                id="param-ibs-uf"
                type="text"
                inputMode="decimal"
                value={ibsUfReferenciaPct}
                onChange={(e) => setIbsUfReferenciaPct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            {/* IBS Mun Referência (%) */}
            <div>
              <label
                htmlFor="param-ibs-mun"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Override IBS Mun Referência (%)
              </label>
              <input
                id="param-ibs-mun"
                type="text"
                inputMode="decimal"
                value={ibsMunReferenciaPct}
                onChange={(e) => setIbsMunReferenciaPct(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={statusCarregando}
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-blue-500 disabled:opacity-50"
              >
                Aplicar Ajustes na Sessão
              </button>
            </div>
          </div>

          {erroForm && (
            <div className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300">
              {erroForm}
            </div>
          )}

          {mensagemSucesso && (
            <div className="rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
              {mensagemSucesso}
            </div>
          )}
        </form>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Tabela Cronograma 2027-2033 */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-7">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Cronograma de Transição Tributária (2027&ndash;2033)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Parâmetros oficiais carregados de{" "}
                <code className="font-mono">config/parametros_fiscais.json</code>.
                Clique em um ano para ativá-lo.
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-semibold">Ano</th>
                  <th className="py-2 pr-3 font-semibold">CBS Ref.</th>
                  <th className="py-2 pr-3 font-semibold">IBS UF</th>
                  <th className="py-2 pr-3 font-semibold">IBS Mun</th>
                  <th className="py-2 pr-3 font-semibold">Total CBS+IBS</th>
                  <th className="py-2 pr-3 font-semibold">Redutor Gov</th>
                  <th className="py-2 pr-3 font-semibold">Fator ICMS/ISS</th>
                  <th className="py-2 font-semibold">PIS/COFINS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                      className={`cursor-pointer transition-colors ${
                        ativo
                          ? "bg-blue-50/80 dark:bg-blue-950/35"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        <span className="inline-flex items-center gap-1.5">
                          {row.ano}
                          {ativo && (
                            <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] text-white">
                              Ativo
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-700 dark:text-slate-300">
                        {formatarPct(row.cbsReferenciaPct)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-700 dark:text-slate-300">
                        {formatarPct(row.ibsUfReferenciaPct)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-700 dark:text-slate-300">
                        {formatarPct(row.ibsMunReferenciaPct)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatarPct(totalRef)}
                      </td>
                      <td className="py-2.5 pr-3 font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {formatarPct(row.redutorComprasGovPct)}
                      </td>
                      <td className="py-2.5 pr-3 tabular-nums text-slate-700 dark:text-slate-300">
                        {row.fatorTransicaoIcmsIss}
                      </td>
                      <td className="py-2.5">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-medium ${
                            row.pisCofinsExtinto
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                          }`}
                        >
                          {row.pisCofinsExtinto ? "Extinto" : "Vigente"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Tabela das 27 UFs */}
        <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Alíquotas Modais de ICMS ({configSistema?.ufs.length ?? 27} UFs)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Clique em uma UF para aplicá-la na sessão.
              </p>
            </div>
            <input
              type="text"
              value={filtroUf}
              onChange={(e) => setFiltroUf(e.target.value)}
              placeholder="Filtrar UF..."
              aria-label="Filtrar UF"
              className="w-32 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
            />
          </div>

          <div className="max-h-96 overflow-y-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="sticky top-0 bg-white dark:bg-slate-900">
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-semibold">UF</th>
                  <th className="py-2 pr-3 font-semibold">Unidade Federativa</th>
                  <th className="py-2 text-right font-semibold">
                    ICMS Interno
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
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
                      className={`cursor-pointer transition-colors ${
                        ativa
                          ? "bg-blue-50/80 dark:bg-blue-950/35"
                          : "hover:bg-slate-50 dark:hover:bg-slate-800/50"
                      }`}
                    >
                      <td className="py-2 pr-3 font-mono font-bold text-slate-900 dark:text-slate-100">
                        {item.uf}
                      </td>
                      <td className="py-2 pr-3 text-slate-700 dark:text-slate-300">
                        {item.nome}
                      </td>
                      <td className="py-2 text-right font-semibold tabular-nums text-slate-900 dark:text-slate-100">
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
    </div>
  );
}
