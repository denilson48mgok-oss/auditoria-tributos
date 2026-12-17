"use client";

import React, { useEffect, useState } from "react";
import {
  AuditorProvider,
  useAuditor,
} from "@/components/providers/auditor-context";
import { HeaderGlobal } from "@/components/layout/header-global";
import { CommandMenu } from "@/components/layout/command-menu";
import {
  BotaoFlutuanteTarefa,
  SeletorTarefa,
} from "@/components/layout/seletor-tarefa";
import { TelaEntrada } from "@/components/cockpit/tela-entrada";
import { TelaInicial } from "@/components/cockpit/tela-inicial";
import { PainelLote } from "@/components/auditoria/painel-lote";
import { PainelConsultaRapida } from "@/components/consulta/painel-consulta-rapida";
import { PainelEqualizador } from "@/components/modulos/painel-equalizador";
import { PainelPesquisaPrecos } from "@/components/modulos/painel-pesquisa-precos";
import { PainelRecomposicaoContratos } from "@/components/modulos/painel-recomposicao-contratos";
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
    <main className="mx-auto max-w-7xl px-4 py-6 pb-20 sm:px-6">
      {abaAtiva === "auditoria" && <PainelLote />}
      {abaAtiva === "consulta" && <PainelConsultaRapida />}
      {abaAtiva === "simulador" && <PainelSimulador />}
      {abaAtiva === "equalizador" && <PainelEqualizador />}
      {abaAtiva === "reequilibrio" && <PainelReequilibrioTcu />}
      {abaAtiva === "recomposicao" && <PainelRecomposicaoContratos />}
      {abaAtiva === "pesquisa" && <PainelPesquisaPrecos />}
      {abaAtiva === "parametros" && <PainelParametros />}
    </main>
  );
}

function ShellAplicacao() {
  const { operacaoIniciada, portalHidratado, abaAtiva } = useAuditor();
  const [seletorAberto, setSeletorAberto] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && seletorAberto) {
        setSeletorAberto(false);
        return;
      }

      if (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === "m") {
        const alvo = e.target as HTMLElement | null;
        const tag = alvo?.tagName;
        if (
          tag === "INPUT" ||
          tag === "TEXTAREA" ||
          tag === "SELECT" ||
          alvo?.isContentEditable
        ) {
          return;
        }
        e.preventDefault();
        setSeletorAberto((v) => !v);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [seletorAberto]);

  if (!portalHidratado) {
    return <div className="h-screen w-full bg-[#09090B]" />;
  }

  if (!operacaoIniciada) {
    return <TelaEntrada />;
  }

  return (
    <div className="min-h-screen bg-[var(--obs-canvas)] text-[var(--obs-text-primary)]">
      <HeaderGlobal onAbrirSeletor={() => setSeletorAberto(true)} />
      <CommandMenu />
      <ConteudoAbas abaAtiva={abaAtiva} />
      <SeletorTarefa
        modo="modal"
        aberto={seletorAberto}
        onFechar={() => setSeletorAberto(false)}
      />
      {abaAtiva !== "inicio" && (
        <BotaoFlutuanteTarefa onClick={() => setSeletorAberto(true)} />
      )}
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
