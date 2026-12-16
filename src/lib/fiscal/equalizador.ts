import {
  arredondarValorFiscal,
  CEM,
  d,
  fmt2,
  ZERO,
  type EntradaDecimal,
  type FiscalDecimal,
} from "./arredondamento";
import type { ResultadoAuditoriaItem } from "@/types/auditoria";

export interface PropostaFornecedorInput {
  id: string;
  nome: string;
  resultado: ResultadoAuditoriaItem;
}

export interface ItemRankingEqualizador {
  posicao: number;
  id: string;
  nome: string;
  recolheCbsIbsPorFora: boolean;
  modoValorProposto: boolean;
  custoUnitarioEfetivo: string;
  custoTotalEfetivo: string;
  custoUnitarioAuditado: string;
  custoTotalAuditado: string;
  deltaUnitarioReais: string;
  deltaTotalReais: string;
  deltaPercentual: string;
  empatadoComPrimeiro: boolean;
  passariaAPrimeiroComRedutor: boolean;
  resultado: ResultadoAuditoriaItem;
}

export interface AlertaViradaRedutor {
  fornecedorId: string;
  fornecedorNome: string;
  posicaoAtual: number;
  custoUnitarioAtual: string;
  custoTotalAtual: string;
  custoUnitarioReadequado: string;
  custoTotalReadequado: string;
  liderAtualId: string;
  liderAtualNome: string;
  custoTotalLiderAtual: string;
  economiaAdicionalUnitariaReais: string;
  economiaAdicionalTotalReais: string;
  economiaAdicionalPct: string;
}

export interface ContextoAtaEqualizador {
  descricaoItem?: string;
  codigoNcmNbs?: string;
  anoFiscal?: number;
  uf?: string;
  ivaNaBaseIcmsIss?: boolean;
}

export interface ResultadoEqualizacao {
  quantidade: string;
  houveEmpateNoPrimeiro: boolean;
  ranking: ItemRankingEqualizador[];
  viradaRedutor: AlertaViradaRedutor | null;
  textoAtaMarkdown: string;
}

interface ItemProcessado {
  id: string;
  nome: string;
  ordemOriginal: number;
  recolheCbsIbsPorFora: boolean;
  modoValorProposto: boolean;
  unitEfetivoDec: FiscalDecimal;
  totalEfetivoDec: FiscalDecimal;
  unitAuditadoDec: FiscalDecimal;
  totalAuditadoDec: FiscalDecimal;
  resultado: ResultadoAuditoriaItem;
}

function formatarMoedaBrDec(valor: FiscalDecimal): string {
  const negativo = valor.isNegative();
  const abs = arredondarValorFiscal(valor).abs().toFixed(2);
  const [inteiro, decimal] = abs.split(".");
  const inteiroFormatado = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativo ? "-R$ " : "R$ "}${inteiroFormatado},${decimal}`;
}

function formatarPctBrDec(valor: FiscalDecimal): string {
  return `${arredondarValorFiscal(valor).toFixed(2).replace(".", ",")}%`;
}

/**
 * Ranqueia de 2 a 4 propostas pelo menor Custo Efetivo à Administração,
 * calcula deltas em R$ e % contra o 1º colocado e detecta virada de ranking
 * quando fornecedor em regime regular deixou de aplicar o redutor de 39,7%.
 */
export function equalizarPropostas(
  propostas: PropostaFornecedorInput[],
  quantidade: EntradaDecimal = "1",
  contexto?: ContextoAtaEqualizador
): ResultadoEqualizacao {
  if (propostas.length < 2 || propostas.length > 4) {
    throw new Error("O equalizador exige entre 2 e 4 propostas para comparação.");
  }

  const qtd = d(quantidade);
  if (qtd.lte(ZERO)) {
    throw new Error("A quantidade para equalização deve ser maior que zero.");
  }

  const processados: ItemProcessado[] = propostas.map((p, idx) => {
    const cenario = p.resultado.cenarioAtivo;
    const modoValorProposto = Boolean(
      p.resultado.input.precoFinalProposto &&
        p.resultado.input.precoFinalProposto.trim() !== ""
    );

    const unitEfetivoDec = arredondarValorFiscal(
      modoValorProposto
        ? cenario.precoUnitarioProposto
        : cenario.precoUnitarioAuditado
    );
    const totalEfetivoDec = arredondarValorFiscal(unitEfetivoDec.times(qtd));

    const unitAuditadoDec = arredondarValorFiscal(cenario.precoUnitarioAuditado);
    const totalAuditadoDec = arredondarValorFiscal(unitAuditadoDec.times(qtd));

    return {
      id: p.id,
      nome: p.nome.trim() || `Fornecedor ${idx + 1}`,
      ordemOriginal: idx,
      recolheCbsIbsPorFora: p.resultado.input.recolheCbsIbsPorFora,
      modoValorProposto,
      unitEfetivoDec,
      totalEfetivoDec,
      unitAuditadoDec,
      totalAuditadoDec,
      resultado: p.resultado,
    };
  });

  const ordenados = [...processados].sort((a, b) => {
    const cmpTotal = a.totalEfetivoDec.cmp(b.totalEfetivoDec);
    if (cmpTotal !== 0) return cmpTotal;

    const cmpUnit = a.unitEfetivoDec.cmp(b.unitEfetivoDec);
    if (cmpUnit !== 0) return cmpUnit;

    const aOk = a.resultado.alerta === "OK" ? 0 : 1;
    const bOk = b.resultado.alerta === "OK" ? 0 : 1;
    if (aOk !== bOk) return aOk - bOk;

    return a.ordemOriginal - b.ordemOriginal;
  });

  const lider = ordenados[0];
  const houveEmpateNoPrimeiro =
    ordenados.length > 1 && ordenados[1].totalEfetivoDec.eq(lider.totalEfetivoDec);

  const custoRefLiderTotal =
    lider.resultado.alerta === "REDUTOR_ESQUECIDO"
      ? lider.totalAuditadoDec
      : lider.totalEfetivoDec;
  const custoRefLiderUnit =
    lider.resultado.alerta === "REDUTOR_ESQUECIDO"
      ? lider.unitAuditadoDec
      : lider.unitEfetivoDec;

  const ranking: ItemRankingEqualizador[] = ordenados.map((item, index) => {
    const deltaUnitDec = arredondarValorFiscal(
      item.unitEfetivoDec.minus(lider.unitEfetivoDec)
    );
    const deltaTotalDec = arredondarValorFiscal(
      item.totalEfetivoDec.minus(lider.totalEfetivoDec)
    );
    const deltaPctDec = lider.totalEfetivoDec.gt(ZERO)
      ? arredondarValorFiscal(deltaTotalDec.div(lider.totalEfetivoDec).times(CEM))
      : ZERO;

    const empatadoComPrimeiro = deltaTotalDec.isZero();
    const passariaAPrimeiroComRedutor =
      index > 0 &&
      item.resultado.alerta === "REDUTOR_ESQUECIDO" &&
      item.totalAuditadoDec.lt(custoRefLiderTotal);

    return {
      posicao: index + 1,
      id: item.id,
      nome: item.nome,
      recolheCbsIbsPorFora: item.recolheCbsIbsPorFora,
      modoValorProposto: item.modoValorProposto,
      custoUnitarioEfetivo: fmt2(item.unitEfetivoDec),
      custoTotalEfetivo: fmt2(item.totalEfetivoDec),
      custoUnitarioAuditado: fmt2(item.unitAuditadoDec),
      custoTotalAuditado: fmt2(item.totalAuditadoDec),
      deltaUnitarioReais: fmt2(deltaUnitDec),
      deltaTotalReais: fmt2(deltaTotalDec),
      deltaPercentual: fmt2(deltaPctDec),
      empatadoComPrimeiro,
      passariaAPrimeiroComRedutor,
      resultado: item.resultado,
    };
  });

  const candidatosVirada = ordenados
    .map((item, idx) => ({ item, posicaoAtual: idx + 1 }))
    .filter(({ item, posicaoAtual }) => ranking[posicaoAtual - 1].passariaAPrimeiroComRedutor)
    .sort((a, b) => a.item.totalAuditadoDec.cmp(b.item.totalAuditadoDec));

  let viradaRedutor: AlertaViradaRedutor | null = null;
  if (candidatosVirada.length > 0) {
    const vencedor = candidatosVirada[0];
    const econUnitDec = arredondarValorFiscal(
      custoRefLiderUnit.minus(vencedor.item.unitAuditadoDec)
    );
    const econTotalDec = arredondarValorFiscal(
      custoRefLiderTotal.minus(vencedor.item.totalAuditadoDec)
    );
    const econPctDec = custoRefLiderTotal.gt(ZERO)
      ? arredondarValorFiscal(econTotalDec.div(custoRefLiderTotal).times(CEM))
      : ZERO;

    viradaRedutor = {
      fornecedorId: vencedor.item.id,
      fornecedorNome: vencedor.item.nome,
      posicaoAtual: vencedor.posicaoAtual,
      custoUnitarioAtual: fmt2(vencedor.item.unitEfetivoDec),
      custoTotalAtual: fmt2(vencedor.item.totalEfetivoDec),
      custoUnitarioReadequado: fmt2(vencedor.item.unitAuditadoDec),
      custoTotalReadequado: fmt2(vencedor.item.totalAuditadoDec),
      liderAtualId: lider.id,
      liderAtualNome: lider.nome,
      custoTotalLiderAtual: fmt2(custoRefLiderTotal),
      economiaAdicionalUnitariaReais: fmt2(econUnitDec),
      economiaAdicionalTotalReais: fmt2(econTotalDec),
      economiaAdicionalPct: fmt2(econPctDec),
    };
  }

  const textoAtaMarkdown = gerarTextoAtaMarkdown({
    qtd,
    ranking,
    houveEmpateNoPrimeiro,
    viradaRedutor,
    contexto,
  });

  return {
    quantidade: qtd.toString(),
    houveEmpateNoPrimeiro,
    ranking,
    viradaRedutor,
    textoAtaMarkdown,
  };
}

function gerarTextoAtaMarkdown(params: {
  qtd: FiscalDecimal;
  ranking: ItemRankingEqualizador[];
  houveEmpateNoPrimeiro: boolean;
  viradaRedutor: AlertaViradaRedutor | null;
  contexto?: ContextoAtaEqualizador;
}): string {
  const { qtd, ranking, houveEmpateNoPrimeiro, viradaRedutor, contexto } = params;
  const tituloItem = contexto?.descricaoItem?.trim() || "Item em disputa";
  const codigo = contexto?.codigoNcmNbs?.trim()
    ? ` (${contexto.codigoNcmNbs.trim()})`
    : "";
  const exercicio = contexto?.anoFiscal ? ` · Exercício ${contexto.anoFiscal}` : "";
  const uf = contexto?.uf ? `/${contexto.uf}` : "";
  const cenarioIva =
    contexto?.ivaNaBaseIcmsIss === undefined
      ? ""
      : contexto.ivaNaBaseIcmsIss
        ? " · Cenário IVA na base (B)"
        : " · Cenário Conservador (A)";

  const linhas: string[] = [
    `### Quadro Comparativo de Equalização Tributária — ${tituloItem}${codigo}`,
    `Quantidade: ${qtd.toString()} un.${exercicio}${uf}${cenarioIva} | Base legal: LC 214/2025 (art. 472) e Res. Senado 61/2026.`,
    "",
    "| Pos. | Fornecedor | Regime | Custo Unit. Efetivo | Custo Total Efetivo | Diferença vs. 1º | Situação |",
    "| --- | --- | --- | ---: | ---: | ---: | --- |",
  ];

  for (const item of ranking) {
    const regime = item.recolheCbsIbsPorFora
      ? "Regular / Híbrido"
      : "Simples DAS / MEI";
    const diff =
      item.empatadoComPrimeiro
        ? item.posicao === 1
          ? "1º colocado"
          : "Empate (0,00%)"
        : `+${formatarMoedaBrDec(d(item.deltaTotalReais))} (+${formatarPctBrDec(d(item.deltaPercentual))})`;

    linhas.push(
      `| ${item.posicao}º | ${item.nome} | ${regime} | ${formatarMoedaBrDec(d(item.custoUnitarioEfetivo))} | ${formatarMoedaBrDec(d(item.custoTotalEfetivo))} | ${diff} | ${item.resultado.alerta} |`
    );
  }

  if (houveEmpateNoPrimeiro) {
    linhas.push(
      "",
      "**Empate no 1º lugar:** Aplicar critérios de desempate previstos no art. 60 da Lei nº 14.133/2021."
    );
  }

  if (viradaRedutor) {
    linhas.push(
      "",
      `**Alerta de Virada (Redutor 39,7%):** O fornecedor ${viradaRedutor.fornecedorNome} (${viradaRedutor.posicaoAtual}º colocado nominal com ${formatarMoedaBrDec(d(viradaRedutor.custoTotalAtual))}) apresentou proposta sem o redutor de compras governamentais da LC 214/2025, art. 472. Readequada a proposta ao preço auditado de ${formatarMoedaBrDec(d(viradaRedutor.custoTotalReadequado))}, passa ao 1º lugar com economia adicional de ${formatarMoedaBrDec(d(viradaRedutor.economiaAdicionalTotalReais))} (${formatarPctBrDec(d(viradaRedutor.economiaAdicionalPct))}) em relação a ${viradaRedutor.liderAtualNome}.`
    );
  }

  return linhas.join("\n");
}
