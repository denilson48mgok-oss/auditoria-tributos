"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, Copy, Search, X } from "lucide-react";
import {
  formatarMoedaBRL,
  formatarPct,
  useAuditor,
} from "@/components/providers/auditor-context";
import {
  formatarCodigoCatalogo,
  obterBadgeAlerta,
} from "@/components/ui/fiscal-badge";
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
  }, [
    item?.input.id,
    item?.input.codigoNcmNbs,
    item?.input.tipoOperacao,
    item?.input.aliquotaIcmsIssPct,
  ]);

  const handleCopiarParecer = useCallback(async () => {
    if (!item) return;
    try {
      await navigator.clipboard.writeText(item.memoriaCalculoTextoFormal);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setCopiado(false);
    }
  }, [item]);

  // Atalho Esc e Ctrl+Shift+C dentro do Drawer
  useEffect(() => {
    if (!item) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
        return;
      }
      if (
        (e.ctrlKey || e.metaKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "c"
      ) {
        e.preventDefault();
        void handleCopiarParecer();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCopiarParecer, item, onClose]);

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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Detalhes do Item ${item.input.numeroItem}`}
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <aside className="animate-drawer-in relative z-10 flex h-full w-full max-w-2xl flex-col border-l border-zinc-900/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#111113]">
        {/* Cabeçalho do Drawer */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-900/[0.08] px-5 py-4 dark:border-white/[0.08]">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md border border-zinc-900/[0.08] bg-zinc-100 px-2 py-0.5 font-mono text-xs font-medium tabular-nums text-zinc-800 dark:border-white/[0.08] dark:bg-[#18181B] dark:text-zinc-200">
                Item {item.input.numeroItem || "—"}
              </span>
              <span
                className={`inline-flex rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums ${badge.classe}`}
              >
                {badge.rotulo}
              </span>
              {processandoLote && (
                <span className="font-mono text-[11px] text-emerald-600 dark:text-emerald-400">
                  Recalculando...
                </span>
              )}
            </div>
            <h2 className="text-sm font-semibold tracking-tight text-zinc-950 dark:text-zinc-50 sm:text-base">
              {item.input.descricao}
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              {item.mensagemDiagnostico}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar painel de detalhes"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-zinc-900/[0.08] text-zinc-500 transition-colors duration-150 hover:bg-zinc-100 hover:text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 dark:border-white/[0.08] dark:text-zinc-400 dark:hover:bg-[#18181B] dark:hover:text-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Conteúdo Rolável */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5 text-xs">
          {/* Seletores de Exceção e NCM no Topo */}
          <div className="space-y-3">
            {exigeRevisaoManualNcm && opcoesNcm.length > 0 && (
              <div className="space-y-2 rounded-xl border border-sky-500/25 bg-sky-500/[0.07] p-3.5">
                <label className="block font-medium text-sky-800 dark:text-sky-300">
                  Classificação Tributária (cClassTrib) — Múltiplas Regras na
                  Receita
                </label>
                <select
                  value={
                    item.input.opcaoClassificacao
                      ? String(item.input.opcaoClassificacao.cltrId)
                      : ""
                  }
                  onChange={(e) =>
                    handleSelecionarClassificacao(e.target.value)
                  }
                  disabled={processandoLote}
                  className="h-9 w-full rounded-lg border border-sky-500/30 bg-white px-2.5 text-xs text-zinc-900 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 dark:bg-[#18181B] dark:text-zinc-100"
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
                  <div className="rounded-lg border border-zinc-900/[0.08] bg-white/80 p-2.5 text-[11px] text-zinc-700 dark:border-white/[0.08] dark:bg-[#09090B]/70 dark:text-zinc-300">
                    <p>
                      <span className="font-medium text-zinc-900 dark:text-zinc-100">
                        Fundamento Legal:
                      </span>{" "}
                      {item.input.opcaoClassificacao.fundamentoLegal}
                    </p>
                    {item.input.opcaoClassificacao.anexo && (
                      <p className="mt-0.5">
                        <span className="font-medium text-zinc-900 dark:text-zinc-100">
                          Anexo:
                        </span>{" "}
                        {item.input.opcaoClassificacao.anexo}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* NCM/NBS + Buscador no Catálogo */}
            <div className="space-y-2.5 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-3.5 dark:border-white/[0.08] dark:bg-[#18181B]/60">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-zinc-500">NCM/NBS:</span>{" "}
                  <span className="font-mono font-semibold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {item.input.codigoNcmNbs
                      ? formatarCodigoCatalogo(
                          item.input.codigoNcmNbs,
                          item.input.tipoOperacao
                        )
                      : "Não informado"}
                  </span>{" "}
                  <span className="font-mono text-[11px] text-zinc-500">
                    ({item.input.tipoOperacao})
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMostrarBuscadorNcm((prev) => !prev)}
                  className="rounded-lg border border-zinc-900/[0.10] bg-white px-2.5 py-1 text-[11px] font-medium text-zinc-700 transition-colors duration-150 hover:bg-zinc-100 dark:border-white/[0.10] dark:bg-[#111113] dark:text-zinc-300 dark:hover:bg-white/[0.06]"
                >
                  {mostrarBuscadorNcm
                    ? "Ocultar catálogo"
                    : "Alterar / Buscar NCM-NBS"}
                </button>
              </div>

              {mostrarBuscadorNcm && (
                <div className="space-y-2 border-t border-zinc-900/[0.08] pt-2.5 dark:border-white/[0.08]">
                  <form
                    onSubmit={handleBuscarCatalogo}
                    className="flex flex-wrap items-center gap-2"
                  >
                    <select
                      value={tipoBusca}
                      onChange={(e) =>
                        setTipoBusca(e.target.value as TipoOperacao)
                      }
                      className="h-8 rounded-lg border border-zinc-900/[0.08] bg-white px-2 text-xs dark:border-white/[0.08] dark:bg-[#111113]"
                    >
                      <option value="BEM">BEM (NCM)</option>
                      <option value="SERVICO">SERVIÇO (NBS)</option>
                    </select>
                    <div className="relative min-w-[180px] flex-1">
                      <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-zinc-500" />
                      <input
                        type="text"
                        value={termoBusca}
                        onChange={(e) => setTermoBusca(e.target.value)}
                        placeholder="Buscar código ou descrição..."
                        className="h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-white pl-7 pr-2.5 text-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 dark:border-white/[0.08] dark:bg-[#111113]"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={buscandoCatalogo}
                      className="h-8 rounded-lg bg-emerald-500 px-3 text-xs font-medium text-zinc-950 transition-colors duration-150 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      {buscandoCatalogo ? "Buscando..." : "Buscar"}
                    </button>
                  </form>

                  {erroCatalogo && (
                    <p className="text-[11px] text-rose-600 dark:text-rose-400">
                      {erroCatalogo}
                    </p>
                  )}

                  {resultadosCatalogo.length > 0 && (
                    <div className="max-h-44 divide-y divide-zinc-900/[0.06] overflow-y-auto rounded-lg border border-zinc-900/[0.08] bg-white dark:divide-white/[0.06] dark:border-white/[0.08] dark:bg-[#111113]">
                      {resultadosCatalogo.map((reg) => (
                        <button
                          key={`${reg.tipo}-${reg.codigo}`}
                          type="button"
                          onClick={() => handleAplicarCodigoCatalogo(reg)}
                          className="flex w-full items-start justify-between gap-2 px-3 py-2 text-left transition-colors duration-150 hover:bg-zinc-50 dark:hover:bg-[#18181B]"
                        >
                          <div>
                            <span className="font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400">
                              {formatarCodigoCatalogo(reg.codigo, reg.tipo)}
                            </span>
                            <p className="text-[11px] text-zinc-700 dark:text-zinc-300">
                              {reg.descricao}
                            </p>
                          </div>
                          <span className="shrink-0 rounded-full border border-zinc-900/[0.08] px-2 py-0.5 font-mono text-[10px] text-zinc-500 dark:border-white/[0.08]">
                            {reg.tipo}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Controles Pontuais de Exceção */}
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                role="switch"
                aria-checked={item.input.recolheCbsIbsPorFora}
                onClick={handleTogglePorFora}
                disabled={processandoLote}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 px-3 py-2.5 text-left transition-colors duration-150 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#18181B] dark:hover:border-white/[0.16]"
              >
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    Recolhe CBS/IBS por fora
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {item.input.recolheCbsIbsPorFora
                      ? "Regular / Simples Híbrido"
                      : "Simples DAS / MEI (vedado redutor)"}
                  </p>
                </div>
                <span
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
                    item.input.recolheCbsIbsPorFora
                      ? "bg-emerald-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                      item.input.recolheCbsIbsPorFora
                        ? "translate-x-4"
                        : "translate-x-0"
                    }`}
                  />
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={item.input.dispensaPresencial}
                onClick={handleToggleDispensa}
                disabled={processandoLote}
                className="flex items-center justify-between gap-2 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 px-3 py-2.5 text-left transition-colors duration-150 hover:border-zinc-900/[0.16] dark:border-white/[0.08] dark:bg-[#18181B] dark:hover:border-white/[0.16]"
              >
                <div>
                  <p className="font-medium text-zinc-900 dark:text-zinc-100">
                    Dispensa Presencial
                  </p>
                  <p className="text-[11px] text-zinc-500">
                    {item.input.dispensaPresencial
                      ? "Art. 472, I — Bloqueia redutor"
                      : "Elegível ao redutor gov."}
                  </p>
                </div>
                <span
                  className={`inline-flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-150 ${
                    item.input.dispensaPresencial
                      ? "bg-amber-500"
                      : "bg-zinc-300 dark:bg-zinc-700"
                  }`}
                >
                  <span
                    className={`h-4 w-4 rounded-full bg-white transition-transform duration-150 ${
                      item.input.dispensaPresencial
                        ? "translate-x-4"
                        : "translate-x-0"
                    }`}
                  />
                </span>
              </button>
            </div>

            {item.motivoBloqueioRedutor && (
              <div className="rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-800 dark:text-amber-300">
                Redutor bloqueado: {item.motivoBloqueioRedutor}
              </div>
            )}

            <form
              onSubmit={handleAplicarAliquotaPontual}
              className="flex flex-wrap items-end gap-2"
            >
              <label className="flex-1">
                <span className="block font-medium text-zinc-700 dark:text-zinc-300">
                  Alíquota Pontual{" "}
                  {item.input.tipoOperacao === "BEM" ? "ICMS" : "ISS"} (%)
                  <span className="ml-1 font-mono text-[11px] font-normal tabular-nums text-zinc-500">
                    (padrão{" "}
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
                  placeholder="Vazio usa padrão da sessão"
                  className="mt-1 h-8 w-full rounded-lg border border-zinc-900/[0.08] bg-zinc-50 px-2.5 font-mono text-xs tabular-nums focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 dark:border-white/[0.08] dark:bg-[#18181B]"
                />
              </label>
              <button
                type="submit"
                disabled={processandoLote}
                className="h-8 rounded-lg border border-zinc-900/[0.10] bg-zinc-50 px-3 text-xs font-medium text-zinc-800 transition-colors duration-150 hover:bg-zinc-100 disabled:opacity-50 dark:border-white/[0.10] dark:bg-[#18181B] dark:text-zinc-200 dark:hover:bg-white/[0.08]"
              >
                Aplicar Alíquota
              </button>
            </form>
          </div>

          {/* Ação Sugerida */}
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/[0.07] p-3.5 text-zinc-800 dark:text-zinc-200">
            <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
              Ação Sugerida
            </p>
            <p className="mt-1 leading-relaxed">{item.acaoSugerida}</p>
          </div>

          {/* Comparativo Cenário A vs B */}
          <div>
            <h3 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Comparativo Cenário A vs. Cenário B
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  titulo: "Cenário A · Conservador",
                  subtitulo: "Sem IVA na base por dentro",
                  cenario: cenarioConservador,
                  ativo: !item.cenarioAtivo.ivaNaBaseIcmsIss,
                },
                {
                  titulo: "Cenário B · IVA na Base",
                  subtitulo: "Com CBS/IBS na base ICMS/ISS",
                  cenario: cenarioIvaNaBase,
                  ativo: item.cenarioAtivo.ivaNaBaseIcmsIss,
                },
              ].map((bloco) => (
                <div
                  key={bloco.titulo}
                  className={`rounded-xl border p-3.5 transition-colors duration-150 ${
                    bloco.ativo
                      ? "border-emerald-500/35 bg-emerald-500/[0.06]"
                      : "border-zinc-900/[0.08] bg-zinc-50 dark:border-white/[0.08] dark:bg-[#18181B]/60"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium text-zinc-900 dark:text-zinc-100">
                      {bloco.titulo}
                    </span>
                    {bloco.ativo && (
                      <span className="rounded-full border border-emerald-500/25 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                        Ativo
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-[11px] text-zinc-500">
                    {bloco.subtitulo}
                  </p>
                  <dl className="mt-2.5 space-y-1 font-mono text-[11px] tabular-nums">
                    <div className="flex justify-between">
                      <dt className="text-zinc-500">
                        Base ICMS/ISS (
                        {formatarPct(bloco.cenario.aliquotaIcmsIssAplicadaPct)}
                        )
                      </dt>
                      <dd className="text-zinc-800 dark:text-zinc-200">
                        {formatarMoedaBRL(bloco.cenario.baseCalculoIcmsIss)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-zinc-500">Valor ICMS/ISS</dt>
                      <dd className="text-zinc-800 dark:text-zinc-200">
                        {formatarMoedaBRL(bloco.cenario.valorIcmsIss)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-zinc-500">Base CBS/IBS</dt>
                      <dd className="text-zinc-800 dark:text-zinc-200">
                        {formatarMoedaBRL(bloco.cenario.baseCalculoCbsIbs)}
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-zinc-900/[0.08] pt-1.5 dark:border-white/[0.08]">
                      <dt className="font-medium text-zinc-900 dark:text-zinc-100">
                        Total Auditado
                      </dt>
                      <dd className="font-semibold text-emerald-700 dark:text-emerald-400">
                        {formatarMoedaBRL(bloco.cenario.precoTotalAuditado)}
                      </dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-zinc-500">Diferença</dt>
                      <dd className="text-zinc-800 dark:text-zinc-200">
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
            <h3 className="mb-2 font-mono text-[11px] uppercase tracking-wider text-zinc-500">
              Demonstrativo gTribCompraGov
            </h3>
            <div className="overflow-x-auto rounded-xl border border-zinc-900/[0.08] dark:border-white/[0.08]">
              <table className="min-w-full divide-y divide-zinc-900/[0.08] font-mono text-[11px] tabular-nums dark:divide-white/[0.08]">
                <thead className="bg-zinc-50 dark:bg-[#09090B]">
                  <tr className="text-zinc-500">
                    <th className="px-3 py-2 text-left font-medium">Tributo</th>
                    <th className="px-3 py-2 text-right font-medium">
                      Alíq. Cheia
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      Valor Cheio
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      Alíq. Efetiva
                    </th>
                    <th className="px-3 py-2 text-right font-medium">
                      Valor Efetivo
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-900/[0.06] dark:divide-white/[0.06]">
                  <tr>
                    <td className="px-3 py-1.5 font-sans font-medium text-zinc-900 dark:text-zinc-100">
                      CBS (União)
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-500">
                      {formatarPct(gov.aliqCbsSemRedutorPct, 4)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-500">
                      {formatarMoedaBRL(gov.vCbsSemRedutor)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-emerald-700 dark:text-emerald-400">
                      {formatarPct(gov.aliqCbsEfetivaPct, 4)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(gov.vCbsEfetivo)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-sans font-medium text-zinc-900 dark:text-zinc-100">
                      IBS Estadual
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-500">
                      {formatarPct(gov.aliqIbsUfSemRedutorPct, 4)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-500">
                      {formatarMoedaBRL(gov.vIbsUfSemRedutor)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-emerald-700 dark:text-emerald-400">
                      {formatarPct(gov.aliqIbsUfEfetivaPct, 4)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(gov.vIbsUfEfetivo)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-3 py-1.5 font-sans font-medium text-zinc-900 dark:text-zinc-100">
                      IBS Municipal
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-500">
                      {formatarPct(gov.aliqIbsMunSemRedutorPct, 4)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-zinc-500">
                      {formatarMoedaBRL(gov.vIbsMunSemRedutor)}
                    </td>
                    <td className="px-3 py-1.5 text-right text-emerald-700 dark:text-emerald-400">
                      {formatarPct(gov.aliqIbsMunEfetivaPct, 4)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-medium text-zinc-900 dark:text-zinc-100">
                      {formatarMoedaBRL(gov.vIbsMunEfetivo)}
                    </td>
                  </tr>
                </tbody>
                <tfoot className="bg-zinc-50 dark:bg-[#09090B]">
                  <tr>
                    <td colSpan={3} className="px-3 py-2 text-zinc-700 dark:text-zinc-300">
                      IBS Total: {formatarMoedaBRL(gov.vIbsTotalEfetivo)}
                    </td>
                    <td
                      colSpan={2}
                      className="px-3 py-2 text-right font-semibold text-emerald-700 dark:text-emerald-400"
                    >
                      Economia: {formatarMoedaBRL(gov.economiaRedutorGov)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Projeção 2026 -> 2027 */}
          {item.projecao2026_2027 && (
            <div className="rounded-xl border border-amber-500/25 bg-amber-500/[0.07] p-3.5">
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Projeção Referência 2026 → 2027
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums sm:grid-cols-4">
                <div>
                  <span className="text-zinc-500">Preço 2026</span>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(item.projecao2026_2027.preco2026Informado)}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500">Líquido Exp.</span>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatarMoedaBRL(
                      item.projecao2026_2027.valorLiquido2026Expurgado
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500">Projetado 2027</span>
                  <div className="font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatarMoedaBRL(
                      item.projecao2026_2027.preco2027ProjetadoComRedutor
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-zinc-500">Variação</span>
                  <div className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {formatarPct(item.projecao2026_2027.variacaoPct)}
                  </div>
                </div>
              </div>
              <p className="mt-2 text-[11px] text-zinc-600 dark:text-zinc-400">
                {item.projecao2026_2027.avisoNaoCumulatividade}
              </p>
            </div>
          )}

          {/* Memória de Cálculo */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-mono text-[11px] uppercase tracking-wider text-zinc-500">
                Memória de Cálculo
              </h3>
              <button
                type="button"
                onClick={() => void handleCopiarParecer()}
                title="Copiar memória de cálculo (Ctrl+Shift+C)"
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60 ${
                  copiado
                    ? "border border-emerald-500/30 bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
                    : "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                }`}
              >
                {copiado ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copiado ✓</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copiar memória</span>
                  </>
                )}
              </button>
            </div>

            <div className="space-y-3 rounded-xl border border-zinc-900/[0.08] bg-zinc-50 p-4 font-mono text-[11px] tabular-nums text-zinc-700 dark:border-white/[0.08] dark:bg-[#09090B] dark:text-zinc-300">
              {item.equacoesPassoAPasso.length > 0 && (
                <ol className="list-decimal space-y-1 pl-4">
                  {item.equacoesPassoAPasso.map((eq, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {eq}
                    </li>
                  ))}
                </ol>
              )}

              <pre className="max-h-52 overflow-auto whitespace-pre-wrap border-t border-zinc-900/[0.08] pt-3 leading-relaxed dark:border-white/[0.08]">
                {item.memoriaCalculoTextoFormal}
              </pre>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
