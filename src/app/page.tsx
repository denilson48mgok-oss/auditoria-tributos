"use client";

import React from "react";
import {
  AuditorProvider,
  useAuditor,
} from "@/components/providers/auditor-context";
import { HeaderGlobal } from "@/components/layout/header-global";
import { CommandMenu } from "@/components/layout/command-menu";
import { TelaInicial } from "@/components/cockpit/tela-inicial";
import { PainelLote } from "@/components/auditoria/painel-lote";
import { PainelSimulador } from "@/components/simulador/painel-simulador";
import { PainelParametros } from "@/components/parametros/painel-parametros";

function ConteudoAbas() {
  const { abaAtiva } = useAuditor();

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
      {abaAtiva === "simulador" && <PainelSimulador />}
      {abaAtiva === "parametros" && <PainelParametros />}
    </main>
  );
}

export default function HomePage() {
  return (
    <AuditorProvider>
      <div className="min-h-screen bg-[var(--obs-canvas)] text-[var(--obs-text-primary)]">
        <HeaderGlobal />
        <CommandMenu />
        <ConteudoAbas />
      </div>
    </AuditorProvider>
  );
}
