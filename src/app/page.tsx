"use client";

import React from "react";
import {
  AuditorProvider,
  useAuditor,
} from "@/components/providers/auditor-context";
import { HeaderGlobal } from "@/components/layout/header-global";
import { CommandMenu } from "@/components/layout/command-menu";
import { TelaEntrada } from "@/components/cockpit/tela-entrada";
import { TelaInicial } from "@/components/cockpit/tela-inicial";
import { PainelLote } from "@/components/auditoria/painel-lote";
import { PainelConsultaRapida } from "@/components/consulta/painel-consulta-rapida";
import { PainelEqualizador } from "@/components/modulos/painel-equalizador";
import { PainelPesquisaPrecos } from "@/components/modulos/painel-pesquisa-precos";
import { PainelReequilibrioTcu } from "@/components/modulos/painel-reequilibrio-tcu";
import { PainelSimulador } from "@/components/simulador/painel-simulador";
import { PainelParametros } from "@/components/parametros/painel-parametros";

function ConteudoAbas({ abaAtiva }: { abaAtiva: ReturnType<typeof useAuditor>["abaAtiva"] }) {
  if (abaAtiva === "inicio") {
    return (
      <main>
        <TelaInicial />
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6">
      {abaAtiva === "auditoria" && <PainelLote />}
      {abaAtiva === "consulta" && <PainelConsultaRapida />}
      {abaAtiva === "simulador" && <PainelSimulador />}
      {abaAtiva === "equalizador" && <PainelEqualizador />}
      {abaAtiva === "reequilibrio" && <PainelReequilibrioTcu />}
      {abaAtiva === "pesquisa" && <PainelPesquisaPrecos />}
      {abaAtiva === "parametros" && <PainelParametros />}
    </main>
  );
}

function ShellAplicacao() {
  const { operacaoIniciada, portalHidratado, abaAtiva } = useAuditor();

  if (!portalHidratado) {
    return <div className="h-screen w-full bg-[#09090B]" />;
  }

  if (!operacaoIniciada) {
    return <TelaEntrada />;
  }

  return (
    <div className="min-h-screen bg-[var(--obs-canvas)] text-[var(--obs-text-primary)]">
      <HeaderGlobal />
      <CommandMenu />
      <ConteudoAbas abaAtiva={abaAtiva} />
    </div>
  );
}

export default function HomePage() {
  return (
    <AuditorProvider>
      <ShellAplicacao />
    </AuditorProvider>
  );
}
