"use client";

import React from "react";
import {
  AuditorProvider,
  useAuditor,
} from "@/components/providers/auditor-context";
import { HeaderGlobal } from "@/components/layout/header-global";
import { PainelLote } from "@/components/auditoria/painel-lote";
import { PainelSimulador } from "@/components/simulador/painel-simulador";
import { PainelParametros } from "@/components/parametros/painel-parametros";

function ConteudoAbas() {
  const { abaAtiva } = useAuditor();

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
      {abaAtiva === "lote" && <PainelLote />}
      {abaAtiva === "simulador" && <PainelSimulador />}
      {abaAtiva === "parametros" && <PainelParametros />}
    </main>
  );
}

export default function HomePage() {
  return (
    <AuditorProvider>
      <div className="min-h-screen">
        <HeaderGlobal />
        <ConteudoAbas />
      </div>
    </AuditorProvider>
  );
}
