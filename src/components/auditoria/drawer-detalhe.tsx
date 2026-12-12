"use client";

import React, { useEffect, useState } from "react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import { obterBadgeAlerta } from "@/components/auditoria/tabela-auditoria";
import type {
  OpcaoClassificacaoFiscal,
  ResultadoAuditoriaItem,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

interface ItemCatalogoReceita {
  codigo: string;
  tipo: TipoOperacao;
  descricao: string;
  lc116?: string | null;
}

interface DrawerDetalheProps {
  item: ResultadoAuditoriaItem | null;
  onClose: () => void;
}

export function DrawerDetalhe({ item, onClose }: DrawerDetalheProps) {
  const { atualizarItemAuditado, processandoLote, configSessao } = useAuditor();

  const [tipoBusca, setTipoBusca] = useState<TipoOperacao>("BEM");
  const [termoBusca, setTermoBusca] = useState("");
  const [resultadosCatalogo, setResultadosCatalogo] = useState<
    ItemCatalogoReceita[]
  >([]);
  const [buscandoCatalogo, setBuscandoCatalogo] = useState(false);
  const [erroCatalogo, setErroCatalogo] = useState<string | null>(null);
  const [mostrarBuscadorNcm, setMostrarBuscadorNcm] = useState(false);

  const [aliquotaIcmsIssLocal, setAliquotaIcmsIssLocal] = useState("");
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (!item) return;
    setTipoBusca(item.input.tipoOperacao);
    setAliquotaIcmsIssLocal(item.input.aliquotaIcmsIssPct ?? "");
    setTermoBusca("");
    setResultadosCatalogo([]);
    setErroCatalogo(null);
    setMostrarBuscadorNcm(!item.input.codigoNcmNbs);
    setCopiado(false);
  }, [item?.input.id, item?.input.codigoNcmNbs, item?.input.tipoOperacao, item?.input.aliquotaIcmsIssPct]);

  if (!item) return null;

  const badge = obterBadgeAlerta(item.alerta);
  const opcoesNcm = item.input.opcoesDisponiveisNcm ?? [];
  const exigeRevisaoManualNcm =
    opcoesNcm.length > 1 || item.alerta === "REVISAO_MANUAL_NCM";

  const cenarioConservador = item.cenarioAtivo.ivaNaBaseIcmsIss
    ? item.cenarioAlternativo
    : item.cenarioAtivo;
  const cenarioIvaNaBase = item.cenarioAtivo.ivaNaBaseIcmsIss
    ? item.cenarioAtivo
    : item.cenarioAlternativo;

  const gov = item.cenarioAtivo.demonstrativoGov;

  const handleSelecionarClassificacao = async (cltrIdStr: string) => {
    const escolhida: OpcaoClassificacaoFiscal | undefined = opcoesNcm.find(
      (op) => String(op.cltrId) === cltrIdStr
    );
    if (!escolhida) return;
    await atualizarItemAuditado({
      ...item.input,
      opcaoClassificacao: escolhida,
    });
  };

  const handleBuscarCatalogo = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = termoBusca.trim();
    if (q.length < 2) {
      setErroCatalogo("Informe pelo menos 2 caracteres para buscar.");
      return;
    }
    setBuscandoCatalogo(true);
    setErroCatalogo(null);
    try {
      const res = await fetch(
        `/api/catalogo?q=${encodeURIComponent(q)}&tipo=${encodeURIComponent(tipoBusca)}`
      );
      if (!res.ok) {
        throw new Error(`Erro ao consultar catálogo (${res.status})`);
      }
      const lista = (await res.json()) as ItemCatalogoReceita[];
      setResultadosCatalogo(lista);
      if (lista.length === 0) {
        setErroCatalogo("Nenhum NCM/NBS encontrado para o termo informado.");
      }
    } catch (err) {
      setErroCatalogo(
        err instanceof Error ? err.message : "Erro ao consultar catálogo."
      );
    } finally {
      setBuscandoCatalogo(false);
    }
  };

  const handleAplicarCodigoCatalogo = async (
    registro: ItemCatalogoReceita
  ) => {
    setBuscandoCatalogo(true);
    setErroCatalogo(null);
    try {
      const res = await fetch(
        `/api/catalogo?codigo=${encodeURIComponent(registro.codigo)}&tipo=${encodeURIComponent(registro.tipo)}`
      );
      if (!res.ok) {
        throw new Error(`Falha ao carregar regras do código (${res.status})`);
      }
      const consulta = (await res.json()) as ResultadoConsultaReceita;
      await atualizarItemAuditado({
        ...item.input,
        codigoNcmNbs: consulta.codigoNormalizado || registro.codigo,
        tipoOperacao: registro.tipo,
        estadoRegraNcm: consulta.estado,
        opcoesDisponiveisNcm: consulta.opcoes,
        opcaoClassificacao:
          consulta.opcoes.length === 1 ? consulta.opcoes[0] : null,
      });
      setMostrarBuscadorNcm(false);
      setResultadosCatalogo([]);
    } catch (err) {
      setErroCatalogo(
        err instanceof Error
          ? err.message
          : "Erro ao aplicar NCM/NBS selecionado."
      );
    } finally {
      setBuscandoCatalogo(false);
    }
  };

  const handleTogglePorFora = async () => {
    await atualizarItemAuditado({
      ...item.input,
      recolheCbsIbsPorFora: !item.input.recolheCbsIbsPorFora,
    });
  };

  const handleToggleDispensa = async () => {
    await atualizarItemAuditado({
      ...item.input,
      dispensaPresencial: !item.input.dispensaPresencial,
    });
  };

  const handleAplicarAliquotaPontual = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpa = aliquotaIcmsIssLocal.trim().replace(",", ".");
    await atualizarItemAuditado({
      ...item.input,
      aliquotaIcmsIssPct: limpa === "" ? undefined : limpa,
    });
  };

  const handleCopiarParecer = async () => {
    try {
      await navigator.clipboard.writeText(item.memoriaCalculoTextoFormal);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      setCopiado(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do Item ${item.input.numeroItem}`}
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/70 backdrop-blur-xs"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        {/* Cabeçalho do Drawer */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-200 tabular-nums">
                Item {item.input.numeroItem || "—"}
              </span>
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.classe}`}
              >
                {badge.rotulo}
              </span>
              {processandoLote && (
                <span className="text-[11px] text-sky-500">
                  Recalculando...
                </span>
              )}
            </div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 sm:text-base">
              {item.input.descricao}
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {item.mensagemDiagnostico}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de detalhes"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            ✕
          </button>
        </div>

        {/* Conteúdo Rolável */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Ação Sugerida */}
          <div className="rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900 dark:border-sky-800/70 dark:bg-sky-950/40 dark:text-sky-200">
            <p className="font-semibold">Ação Sugerida:</p>
            <p className="mt-0.5">{item.acaoSugerida}</p>
          </div>

          {/* Seletor cClassTrib (quando REVISAO_MANUAL_NCM / múltiplas opções) */}
          {exigeRevisaoManualNcm && opcoesNcm.length > 0 && (
            <div className="space-y-2 rounded-lg border border-amber-300 bg-amber-50/70 p-3.5 dark:border-amber-700/70 dark:bg-amber-950/30">
              <label className="block font-semibold text-amber-900 dark:text-amber-200">
                Classificação Tributária (cClassTrib) — Múltiplas Regras na
                Receita
              </label>
              <select
                value={
                  item.input.opcaoClassificacao
                    ? String(item.input.opcaoClassificacao.cltrId)
                    : ""
                }
                onChange={(e) => handleSelecionarClassificacao(e.target.value)}
                disabled={processandoLote}
                className="w-full rounded-lg border border-amber-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-amber-700 dark:bg-slate-950 dark:text-slate-100"
              >
                <option value="">
                  — Selecione o enquadramento cClassTrib aplicável —
                </option>
                {opcoesNcm.map((op) => (
                  <option key={op.cltrId} value={String(op.cltrId)}>
                    {op.cClassTrib} (CST {op.cst}) — {op.descricao} [Red. CBS{" "}
                    {op.reducaoCbsPct}% / IBS {op.reducaoIbsPct}%]
                  </option>
                ))}
              </select>

              {item.input.opcaoClassificacao && (
                <div className="rounded border border-amber-200 bg-white/80 p-2.5 text-[11px] text-slate-700 dark:border-amber-800/60 dark:bg-slate-900/70 dark:text-slate-300">
                  <p>
                    <span className="font-semibold">Fundamento Legal:</span>{" "}
                    {item.input.opcaoClassificacao.fundamentoLegal}
                  </p>
                  {item.input.opcaoClassificacao.anexo && (
                    <p className="mt-0.5">
                      <span className="font-semibold">Anexo:</span>{" "}
                      {item.input.opcaoClassificacao.anexo}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* NCM/NBS + Buscador no Catálogo da Receita */}
          <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-semibold text-slate-800 dark:text-slate-200">
                  Código NCM/NBS:
                </span>{" "}
                <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                  {item.input.codigoNcmNbs || "Não informado"}
                </span>{" "}
                <span className="text-slate-500 dark:text-slate-400">
                  ({item.input.tipoOperacao})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMostrarBuscadorNcm((prev) => !prev)}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                {mostrarBuscadorNcm
                  ? "Ocultar busca catálogo"
                  : "Alterar / Buscar NCM-NBS"}
              </button>
            </div>

            {mostrarBuscadorNcm && (
              <div className="space-y-2 border-t border-slate-200 pt-2.5 dark:border-slate-800">
                <form
                  onSubmit={handleBuscarCatalogo}
                  className="flex flex-wrap items-center gap-2"
                >
                  <select
                    value={tipoBusca}
                    onChange={(e) =>
                      setTipoBusca(e.target.value as TipoOperacao)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="BEM">BEM (NCM)</option>
                    <option value="SERVICO">SERVIÇO (NBS)</option>
                  </select>
                  <input
                    type="text"
                    value={termoBusca}
                    onChange={(e) => setTermoBusca(e.target.value)}
                    placeholder="Buscar código ou descrição no catálogo..."
                    className="min-w-[180px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                  />
                  <button
                    type="submit"
                    disabled={buscandoCatalogo}
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
                  >
                    {buscandoCatalogo ? "Buscando..." : "Buscar"}
                  </button>
                </form>

                {erroCatalogo && (
                  <p className="text-[11px] text-red-600 dark:text-red-400">
                    {erroCatalogo}
                  </p>
                )}

                {resultadosCatalogo.length > 0 && (
                  <div className="max-h-44 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                    {resultadosCatalogo.map((reg) => (
                      <button
                        key={`${reg.tipo}-${reg.codigo}`}
                        type="button"
                        onClick={() => handleAplicarCodigoCatalogo(reg)}
                        className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left hover:bg-blue-50 dark:hover:bg-slate-800"
                      >
                        <div>
                          <span className="font-mono font-bold text-sky-600 dark:text-sky-400">
                            {reg.codigo}
                          </span>
                          <p className="text-[11px] text-slate-700 dark:text-slate-300">
                            {reg.descricao}
                          </p>
                        </div>
                        <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 text-[10px] dark:bg-slate-800">
                          {reg.tipo}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Controles Pontuais do Item */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3.5 dark:border-slate-800 dark:bg-slate-950/60 sm:grid-cols-2">
            {/* Switch recolheCbsIbsPorFora */}
            <button
              type="button"
              role="switch"
              aria-checked={item.input.recolheCbsIbsPorFora}
              onClick={handleTogglePorFora}
              disabled={processandoLote}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Recolhe CBS/IBS por fora
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.input.recolheCbsIbsPorFora
                    ? "Regime Regular / Simples Híbrido"
                    : "Simples DAS / MEI (vedado redutor)"}
                </p>
              </div>
              <span
                className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  item.input.recolheCbsIbsPorFora
                    ? "bg-blue-600"
                    : "bg-slate-400 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    item.input.recolheCbsIbsPorFora
                      ? "translate-x-4"
                      : "translate-x-0"
                  }`}
                />
              </span>
            </button>

            {/* Switch dispensaPresencial */}
            <button
              type="button"
              role="switch"
              aria-checked={item.input.dispensaPresencial}
              onClick={handleToggleDispensa}
              disabled={processandoLote}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  Dispensa Presencial
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {item.input.dispensaPresencial
                    ? "Sem redução de compras gov."
                    : "Aplica redutor compras gov. (se regular)"}
                </p>
              </div>
              <span
                className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                  item.input.dispensaPresencial
                    ? "bg-amber-600"
                    : "bg-slate-400 dark:bg-slate-700"
                }`}
              >
                <span
                  className={`h-4 w-4 rounded-full bg-white transition-transform ${
                    item.input.dispensaPresencial
                      ? "translate-x-4"
                      : "translate-x-0"
                  }`}
                />
              </span>
            </button>

            {item.motivoBloqueioRedutor && (
              <div className="sm:col-span-2 rounded border border-amber-300/70 bg-amber-50 px-2.5 py-1.5 text-[11px] text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/40 dark:text-amber-300">
                Redutor bloqueado: {item.motivoBloqueioRedutor}
              </div>
            )}

            {/* Input pontual Alíquota ICMS/ISS */}
            <form
              onSubmit={handleAplicarAliquotaPontual}
              className="sm:col-span-2 flex flex-wrap items-end gap-2 pt-1"
            >
              <label className="flex-1">
                <span className="block font-semibold text-slate-700 dark:text-slate-300">
                  Alíquota Pontual{" "}
                  {item.input.tipoOperacao === "BEM" ? "ICMS" : "ISS"} (%)
                  <span className="ml-1 font-normal text-slate-500">
                    (padrão sessão:{" "}
                    {item.input.tipoOperacao === "BEM"
                      ? configSessao.icmsPct
                      : configSessao.issPct}
                    %)
                  </span>
                </span>
                <input
                  type="text"
                  value={aliquotaIcmsIssLocal}
                  onChange={(e) => setAliquotaIcmsIssLocal(e.target.value)}
                  placeholder="Deixe vazio para usar padrão da UF/sessão"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs tabular-nums focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
                />
              </label>
              <button
                type="submit"
                disabled={processandoLote}
                className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-50"
              >
                Aplicar Alíquota
              </button>
            </form>
          </div>

          {/* Comparativo Lado a Lado */}
          <div>
            <h3 className="mb-2 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Comparativo de Cenários (Conservador vs. IVA na Base ICMS/ISS)
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  titulo: "Cenário Conservador",
                  subtitulo: "Sem IVA na base por dentro do ICMS/ISS",
                  cenario: cenarioConservador,
                  ativo: !item.cenarioAtivo.ivaNaBaseIcmsIss,
                },
                {
                  titulo: "IVA na Base ICMS/ISS",
                  subtitulo: "Com CBS/IBS na base do ICMS/ISS",
                  cenario: cenarioIvaNaBase,
                  ativo: item.cenarioAtivo.ivaNaBaseIcmsIss,
                },
              ].map((bloco) => (
                <div
                  key={bloco.titulo}
                  className={`rounded-lg border p-3 ${
                    bloco.ativo
                      ? "border-blue-500 bg-blue-500/10"
                      : "border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950/50"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {bloco.titulo}
                    </span>
                    {bloco.ativo && (
                      <span className="rounded bg-blue-600 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        Ativo
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {bloco.subtitulo}
                  </p>
                  <dl className="mt-2.5 space-y-1 text-[11px] tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-slate-500 dark:text-slate-400">
                        Base ICMS/ISS ({formatarPct(bloco.cenario.aliquotaIcmsIssAplicadaPct)}):
                      </dt>
                      <dd className="font-medium">
                        {formatarMoedaBRL(bloco.cenario.baseCalculoIcmsIss)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500 dark:text-slate-400">
                        Valor ICMS/ISS:
                      </dt>
                      <dd className="font-medium">
                        {formatarMoedaBRL(bloco.cenario.valorIcmsIss)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500 dark:text-slate-400">
                        Base CBS/IBS:
                      </dt>
                      <dd className="font-medium">
                        {formatarMoedaBRL(bloco.cenario.baseCalculoCbsIbs)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-1 dark:border-slate-800">
                      <dt className="font-semibold">Total Auditado:</dt>
                      <dd className="font-bold text-sky-600 dark:text-sky-400">
                        {formatarMoedaBRL(bloco.cenario.precoTotalAuditado)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-slate-500 dark:text-slate-400">
                        Diferença vs. Proposto:
                      </dt>
                      <dd className="font-semibold">
                        {formatarMoedaBRL(bloco.cenario.diferencaTotalReais)} (
                        {formatarPct(bloco.cenario.diferencaPercentual)})
                      </dd>
                    </div>
                  </dl>
                </div>
              ))}
            </div>
          </div>

          {/* Demonstrativo gTribCompraGov */}
          <div>
            <h3 className="mb-2 font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Demonstrativo gTribCompraGov (Com e Sem Redutor Gov.)
            </h3>
            <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
              <table className="min-w-full divide-y divide-slate-200 text-[11px] dark:divide-slate-800 tabular-nums">
                <thead className="bg-slate-50 dark:bg-slate-950">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">Tributo</th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Alíq. s/ Redutor
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Valor s/ Redutor
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Alíq. Efetiva
                    </th>
                    <th className="px-3 py-2 text-right font-semibold">
                      Valor Efetivo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  <tr>
                    <td className="px-3 py-1.5 font-medium">CBS (União)</td>
                    <td className="px-3 py-1.5 text-right">
                      {formatarPct(gov.aliqCbsSemRedutorPct)}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {formatarMoedaBRL(gov.vCbsSemRedutor)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-sky-600 dark:text-sky-400">
                      {formatarPct(gov.aliqCbsEfetivaPct)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold">
                      {formatarMoedaBRL(gov.vCbsEfetivo)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-medium">IBS Estadual</td>
                    <td className="px-3 py-1.5 text-right">
                      {formatarPct(gov.aliqIbsUfSemRedutorPct)}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {formatarMoedaBRL(gov.vIbsUfSemRedutor)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-sky-600 dark:text-sky-400">
                      {formatarPct(gov.aliqIbsUfEfetivaPct)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold">
                      {formatarMoedaBRL(gov.vIbsUfEfetivo)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-medium">IBS Municipal</td>
                    <td className="px-3 py-1.5 text-right">
                      {formatarPct(gov.aliqIbsMunSemRedutorPct)}
                    </td>
                    <td className="px-3 py-1.5 text-right">
                      {formatarMoedaBRL(gov.vIbsMunSemRedutor)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-sky-600 dark:text-sky-400">
                      {formatarPct(gov.aliqIbsMunEfetivaPct)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold">
                      {formatarMoedaBRL(gov.vIbsMunEfetivo)}
                    </td>
                  </tr>
                </tbody>
                <tfoot className="bg-slate-50 font-semibold dark:bg-slate-950">
                  <tr>
                    <td colSpan={3} className="px-3 py-2">
                      IBS Total Efetivo:{" "}
                      {formatarMoedaBRL(gov.vIbsTotalEfetivo)}
                    </td>
                    <td
                      colSpan={2}
                      className="px-3 py-2 text-right text-emerald-600 dark:text-emerald-400"
                    >
                      Economia Redutor: {formatarMoedaBRL(gov.economiaRedutorGov)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Projeção 2026 -> 2027 (quando houver) */}
          {item.projecao2026_2027 && (
            <div className="rounded-lg border border-indigo-200 bg-indigo-50/70 p-3 dark:border-indigo-800/60 dark:bg-indigo-950/30">
              <h3 className="font-semibold text-indigo-900 dark:text-indigo-200">
                Projeção Referência 2026 → 2027
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-2 text-[11px] tabular-nums sm:grid-cols-4">
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Preço 2026:
                  </span>
                  <div className="font-semibold">
                    {formatarMoedaBRL(item.projecao2026_2027.preco2026Informado)}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Líquido Expurgado:
                  </span>
                  <div className="font-semibold">
                    {formatarMoedaBRL(
                      item.projecao2026_2027.valorLiquido2026Expurgado
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Projetado 2027:
                  </span>
                  <div className="font-semibold text-sky-600 dark:text-sky-400">
                    {formatarMoedaBRL(
                      item.projecao2026_2027.preco2027ProjetadoComRedutor
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-slate-500 dark:text-slate-400">
                    Variação:
                  </span>
                  <div className="font-semibold">
                    {formatarPct(item.projecao2026_2027.variacaoPct)}
                  </div>
                </div>
              </div>
              <p className="mt-1.5 text-[11px] text-indigo-800 dark:text-indigo-300">
                {item.projecao2026_2027.avisoNaoCumulatividade}
              </p>
            </div>
          )}

          {/* Memória de Cálculo Passo a Passo + Copiar Parecer SEI/ETP */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Memória de Cálculo Passo a Passo
              </h3>
              <button
                type="button"
                onClick={handleCopiarParecer}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-500"
              >
                <span>
                  {copiado ? "Parecer Copiado!" : "Copiar Parecer SEI/ETP"}
                </span>
              </button>
            </div>

            {item.equacoesPassoAPasso.length > 0 && (
              <ol className="list-decimal space-y-1 rounded-lg border border-slate-200 bg-slate-50 py-2.5 pl-7 pr-3 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                {item.equacoesPassoAPasso.map((eq, idx) => (
                  <li key={idx}>{eq}</li>
                ))}
              </ol>
            )}

            <pre className="max-h-52 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
              {item.memoriaCalculoTextoFormal}
            </pre>
          </div>
        </div>
      </aside>
    </div>
  );
}
