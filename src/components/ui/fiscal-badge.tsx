import Decimal from "decimal.js";
import type {
  CodigoAlerta,
  ResultadoConsultaReceita,
  TipoOperacao,
} from "@/types/auditoria";

export interface BadgeConfig {
  rotulo: string;
  rotuloCurto: string;
  classe: string;
}

export const BADGES_FISCAIS: Record<CodigoAlerta, BadgeConfig> = {
  OK: {
    rotulo: "OK",
    rotuloCurto: "OK",
    classe:
      "bg-emerald-500/10 text-emerald-700 border-emerald-500/25 dark:text-emerald-400",
  },
  REDUTOR_ESQUECIDO: {
    rotulo: "REDUTOR_ESQUECIDO",
    rotuloCurto: "Redutor Esquecido",
    classe:
      "bg-rose-500/10 text-rose-700 border-rose-500/25 dark:text-rose-400",
  },
  DIVERGENCIA_BASE: {
    rotulo: "DIVERGENCIA_BASE",
    rotuloCurto: "Divergência Base",
    classe:
      "bg-amber-500/10 text-amber-700 border-amber-500/25 dark:text-amber-400",
  },
  SIMPLES_REDUTOR_INDEVIDO: {
    rotulo: "SIMPLES_REDUTOR_INDEVIDO",
    rotuloCurto: "Simples Indevido",
    classe:
      "bg-orange-500/10 text-orange-700 border-orange-500/25 dark:text-orange-400",
  },
  REVISAO_MANUAL_NCM: {
    rotulo: "REVISAO_MANUAL_NCM",
    rotuloCurto: "Revisão NCM",
    classe:
      "bg-violet-500/10 text-violet-700 border-violet-500/25 dark:text-violet-300",
  },
  DIVERGENCIA_VALOR: {
    rotulo: "DIVERGENCIA_VALOR",
    rotuloCurto: "Divergência Valor",
    classe:
      "bg-red-500/10 text-red-700 border-red-500/25 dark:text-red-400",
  },
  INCONSISTENCIA_ENTRADA: {
    rotulo: "INCONSISTENCIA_ENTRADA",
    rotuloCurto: "Inconsistência",
    classe:
      "bg-red-500/10 text-red-700 border-red-500/25 dark:text-red-400",
  },
};

export function obterBadgeAlerta(alerta: CodigoAlerta): {
  rotulo: string;
  rotuloCurto: string;
  classe: string;
} {
  return BADGES_FISCAIS[alerta] ?? BADGES_FISCAIS.INCONSISTENCIA_ENTRADA;
}

export function classificarRegraReceita(regra: ResultadoConsultaReceita): {
  rotulo: string;
  classe: string;
} {
  if (regra.estado === "MULTIPLAS_REGRAS") {
    return {
      rotulo: "Revisão Manual",
      classe: BADGES_FISCAIS.REVISAO_MANUAL_NCM.classe,
    };
  }

  if (regra.estado === "PADRAO_SEM_EXCECAO" || regra.opcoes.length === 0) {
    return {
      rotulo: "Padrão",
      classe:
        "bg-zinc-500/10 text-zinc-600 border-zinc-500/20 dark:text-zinc-400",
    };
  }

  const op = regra.opcoes[0];

  if (op.aliquotaUniformeMonofasica) {
    return {
      rotulo: "Monofásico",
      classe: BADGES_FISCAIS.DIVERGENCIA_BASE.classe,
    };
  }

  let redCbs = 0;
  try {
    redCbs = new Decimal(op.reducaoCbsPct || "0").toNumber();
  } catch {
    redCbs = 0;
  }

  const anexoLower = (op.anexo ?? "").toLowerCase();
  const descLower = `${op.descricao} ${op.fundamentoLegal}`.toLowerCase();

  if (redCbs >= 100) {
    const isCestaBasica =
      anexoLower.includes("anexo i ") ||
      anexoLower === "anexo i" ||
      descLower.includes("cesta") ||
      descLower.includes("alimenta");
    return {
      rotulo: isCestaBasica ? "Cesta Básica · 0%" : "Alíquota Zero · 0%",
      classe: BADGES_FISCAIS.OK.classe,
    };
  }

  if (redCbs > 0) {
    const isSaude =
      descLower.includes("saúde") ||
      descLower.includes("saude") ||
      descLower.includes("médic") ||
      descLower.includes("medic") ||
      descLower.includes("dispositivo");
    const redInt = Number.isInteger(redCbs)
      ? String(redCbs)
      : redCbs.toFixed(1).replace(".", ",");
    return {
      rotulo: isSaude ? `Saúde · -${redInt}%` : `Redução · -${redInt}%`,
      classe: BADGES_FISCAIS.OK.classe,
    };
  }

  return {
    rotulo: "Padrão",
    classe:
      "bg-zinc-500/10 text-zinc-600 border-zinc-500/20 dark:text-zinc-400",
  };
}

export function formatarCodigoCatalogo(
  codigo: string,
  tipo: TipoOperacao
): string {
  const dig = codigo.replace(/\D/g, "");
  if (tipo === "BEM" && dig.length === 8) {
    return `${dig.slice(0, 4)}.${dig.slice(4, 6)}.${dig.slice(6, 8)}`;
  }
  if (tipo === "SERVICO" && dig.length === 9) {
    return `${dig.slice(0, 1)}.${dig.slice(1, 5)}.${dig.slice(5, 7)}.${dig.slice(7, 9)}`;
  }
  return codigo;
}
