import type {
  CodigoAlerta,
  ConfigSessaoAuditoria,
  InputCalculoItem,
  ParametrosAnoFiscal,
  Projecao2026Para2027,
  ResultadoCenarioCalculo,
} from "../../types/auditoria";

export interface ContextoMemoriaCalculo {
  input: InputCalculoItem;
  config: ConfigSessaoAuditoria;
  paramsAno: ParametrosAnoFiscal;
  aplicaRedutorGov: boolean;
  motivoBloqueioRedutor: string | null;
  cenarioAtivo: ResultadoCenarioCalculo;
  cenarioAlternativo: ResultadoCenarioCalculo;
  alerta: CodigoAlerta;
  mensagemDiagnostico: string;
  acaoSugerida: string;
  projecao2026_2027?: Projecao2026Para2027 | null;
  temPrecoProposto: boolean;
  motivoEngenhariaReversa?: string | null;
}

/**
 * Gera `equacoesPassoAPasso` e `memoriaCalculoTextoFormal` prontos para colagem
 * em ETP, Ata de Registro de Preços, Diligência SEI ou Parecer TCE, citando
 * expressamente Lei 14.133/2021, LC 214/2025 (art. 472), Res. Senado 61/2026 e cClassTrib.
 */
export function gerarMemoriaCalculo(ctx: ContextoMemoriaCalculo): {
  equacoesPassoAPasso: string[];
  memoriaCalculoTextoFormal: string;
} {
  const {
    input,
    config,
    paramsAno,
    aplicaRedutorGov,
    motivoBloqueioRedutor,
    cenarioAtivo,
    cenarioAlternativo,
    alerta,
    mensagemDiagnostico,
    acaoSugerida,
    projecao2026_2027,
    temPrecoProposto,
    motivoEngenhariaReversa,
  } = ctx;

  const tributoPorDentro = input.tipoOperacao === "BEM" ? "ICMS" : "ISS";
  const cClassTribTexto = input.opcaoClassificacao
    ? `${input.opcaoClassificacao.cClassTrib} (CST ${input.opcaoClassificacao.cst} — ${input.opcaoClassificacao.descricao})`
    : "Padrão sem exceção setorial (alíquota integral de referência)";
  const fundamentoCClass = input.opcaoClassificacao?.fundamentoLegal
    ? input.opcaoClassificacao.fundamentoLegal
    : "LC 214/2025 (regra geral de incidência)";

  if (alerta === "INCONSISTENCIA_ENTRADA") {
    const equacoes = [
      `1. Validação de entradas interrompida: ${mensagemDiagnostico}`,
      `2. Parâmetros de sessão: Exercício ${config.anoFiscal} | UF ${config.uf} | ${tributoPorDentro} padrão ${
        input.tipoOperacao === "BEM" ? config.icmsPct : config.issPct
      }%.`,
    ];

    const textoFormal = [
      `MEMÓRIA DE AUDITORIA TRIBUTÁRIA — REFORMA TRIBUTÁRIA (SEI/TCE)`,
      `Item: ${input.numeroItem} — ${input.descricao}`,
      `Classificação Tributária (cClassTrib): ${cClassTribTexto}`,
      `Base Legal: Lei nº 14.133/2021; Lei Complementar nº 214/2025 (art. 472); Resolução do Senado Federal nº 61/2026.`,
      `Diagnóstico [${alerta}]: ${mensagemDiagnostico}`,
      `Ação Sugerida: ${acaoSugerida}`,
    ].join("\n");

    return { equacoesPassoAPasso: equacoes, memoriaCalculoTextoFormal: textoFormal };
  }

  const equacoes: string[] = [];
  const demo = cenarioAtivo.demonstrativoGov;

  // Passo 1: Base Unificada / Origem do V_liq
  if (cenarioAtivo.modoEngenhariaReversa) {
    equacoes.push(
      `1. Base de Cálculo Unificada (Engenharia Reversa${motivoEngenhariaReversa ? ` — ${motivoEngenhariaReversa}` : ""}): V_liq implícito = R$ ${cenarioAtivo.valorLiquidoAuditado}`
    );
  } else {
    const compFrete = input.freteEncargos?.trim() || "0.00";
    const compIs = input.impostoSeletivo?.trim() || "0.00";
    const compDesc = input.descontoIncondicional?.trim() || "0.00";
    const compIpi = input.ipi?.trim() || "0.00";
    equacoes.push(
      `1. Base de Cálculo Unificada (Receita Federal): V_liq = (${input.valorLiquidoBase ?? "0.00"}) + Frete(${compFrete}) + IS(${compIs}) - Desc(${compDesc}) - IPI(${compIpi}) = R$ ${cenarioAtivo.valorLiquidoAuditado}`
    );
  }

  // Passo 2: Elegibilidade Art. 472 LC 214/2025
  if (!input.recolheCbsIbsPorFora) {
    equacoes.push(
      `2. Elegibilidade Art. 472, LC 214/2025: BLOQUEADA (${motivoBloqueioRedutor ?? "Art. 472, III — Simples Nacional (DAS) / MEI"}). Sem CBS/IBS por fora e sem redutor de ${paramsAno.redutorComprasGovPct}%.`
    );
  } else if (aplicaRedutorGov) {
    equacoes.push(
      `2. Elegibilidade Art. 472, LC 214/2025: ELEGÍVEL — Redutor de Compras Governamentais de ${paramsAno.redutorComprasGovPct}% aplicado (fator = 1 - ${paramsAno.redutorComprasGovPct}%).`
    );
  } else {
    equacoes.push(
      `2. Elegibilidade Art. 472, LC 214/2025: BLOQUEADA (${motivoBloqueioRedutor ?? "Vedação legal"}). Fator governamental = 1,0000.`
    );
  }

  // Passo 3: Alíquotas e Parcelas CBS / IBS
  if (!input.recolheCbsIbsPorFora) {
    equacoes.push(
      `3. CBS/IBS por fora: R$ 0,00 (alíquotas efetivas por fora = 0,0000% em razão do regime DAS/MEI).`
    );
  } else {
    equacoes.push(
      `3. Alíquotas Efetivas (${cClassTribTexto}): CBS ${demo.aliqCbsEfetivaPct}% (cheia ${demo.aliqCbsSemRedutorPct}%) | IBS UF ${demo.aliqIbsUfEfetivaPct}% (cheia ${demo.aliqIbsUfSemRedutorPct}%) | IBS Mun ${demo.aliqIbsMunEfetivaPct}% (cheia ${demo.aliqIbsMunSemRedutorPct}%).`
    );
    equacoes.push(
      `4. Parcelas CBS/IBS sobre vBC (R$ ${cenarioAtivo.baseCalculoCbsIbs}): vCBS = R$ ${demo.vCbsEfetivo} | vIBSUF = R$ ${demo.vIbsUfEfetivo} | vIBSMun = R$ ${demo.vIbsMunEfetivo} | vIBS Total = R$ ${demo.vIbsTotalEfetivo} | Economia Art. 472 = R$ ${demo.economiaRedutorGov}.`
    );
  }

  // Passo 4/5: Gross-up ICMS/ISS ou DAS e Cenário Ativo vs Alternativo
  const passoBaseNum = input.recolheCbsIbsPorFora ? 5 : 4;
  if (!input.recolheCbsIbsPorFora) {
    const labelTaxa = input.aliquotaDasSimplesPct
      ? `DAS (${cenarioAtivo.aliquotaIcmsIssAplicadaPct}%)`
      : `${tributoPorDentro} (${cenarioAtivo.aliquotaIcmsIssAplicadaPct}%)`;
    equacoes.push(
      `${passoBaseNum}. Cálculo por dentro (${labelTaxa}): Preço Unitário Auditado = V_liq / (1 - t) = R$ ${cenarioAtivo.precoUnitarioAuditado} (Parcela tributo por dentro = R$ ${cenarioAtivo.valorIcmsIss}).`
    );
  } else if (!cenarioAtivo.ivaNaBaseIcmsIss) {
    equacoes.push(
      `${passoBaseNum}. Cenário Conservador (IVA fora da base ${tributoPorDentro} ${cenarioAtivo.aliquotaIcmsIssAplicadaPct}%): Base ${tributoPorDentro} = V_liq / (1 - t_in) = R$ ${cenarioAtivo.baseCalculoIcmsIss} (${tributoPorDentro} = R$ ${cenarioAtivo.valorIcmsIss}) -> Preço Unitário Auditado = R$ ${cenarioAtivo.baseCalculoIcmsIss} + R$ ${demo.vCbsEfetivo} + R$ ${demo.vIbsTotalEfetivo} = R$ ${cenarioAtivo.precoUnitarioAuditado}.`
    );
  } else {
    equacoes.push(
      `${passoBaseNum}. Cenário Alternativo (IVA na base ${tributoPorDentro} ${cenarioAtivo.aliquotaIcmsIssAplicadaPct}%): Preço Unitário Auditado = (V_liq + vCBS + vIBS) / (1 - t_in) = R$ ${cenarioAtivo.precoUnitarioAuditado} (${tributoPorDentro} = R$ ${cenarioAtivo.valorIcmsIss}).`
    );
  }

  equacoes.push(
    `${passoBaseNum + 1}. Comparativo de Cenário Alternativo (${
      cenarioAlternativo.ivaNaBaseIcmsIss ? "IVA na base" : "IVA fora da base"
    }): Preço Unitário = R$ ${cenarioAlternativo.precoUnitarioAuditado} | Total (${input.quantidade} un.) = R$ ${cenarioAlternativo.precoTotalAuditado}.`
  );

  // Passo Totalização e Confronto
  if (temPrecoProposto) {
    equacoes.push(
      `${passoBaseNum + 2}. Confronto com Proposta (Qtd ${input.quantidade}): Auditado Total = R$ ${cenarioAtivo.precoTotalAuditado} | Proposto Total = R$ ${cenarioAtivo.precoTotalProposto} | Diferença Unitária = R$ ${cenarioAtivo.diferencaUnitariaReais} | Diferença Total = R$ ${cenarioAtivo.diferencaTotalReais} (${cenarioAtivo.diferencaPercentual}%).`
    );
  } else {
    equacoes.push(
      `${passoBaseNum + 2}. Totalização (Qtd ${input.quantidade}): Preço Total Auditado = R$ ${cenarioAtivo.precoTotalAuditado} (sem preço proposto informado para confronto).`
    );
  }

  if (projecao2026_2027) {
    equacoes.push(
      `${passoBaseNum + 3}. Projeção 2026 -> 2027: Preço 2026 (R$ ${projecao2026_2027.preco2026Informado}) expurgado -> V_liq = R$ ${projecao2026_2027.valorLiquido2026Expurgado} -> Projeção 2027 c/ redutor = R$ ${projecao2026_2027.preco2027ProjetadoComRedutor} (variação ${projecao2026_2027.variacaoPct}%).`
    );
  }

  const regimeTexto = input.recolheCbsIbsPorFora
    ? "Regime Normal / Lucro Real ou Presumido (CBS/IBS destacados por fora)"
    : "Simples Nacional / MEI (recolhimento unificado via DAS — sem CBS/IBS por fora)";

  const linhasFormal: string[] = [
    `MEMÓRIA DE CÁLCULO E AUDITORIA TRIBUTÁRIA (PARA ETP / ATA / DILIGÊNCIA SEI / TCE)`,
    `==================================================================================`,
    `Item: ${input.numeroItem} — ${input.descricao}`,
    `Operação: ${input.tipoOperacao} | Código NCM/NBS: ${input.codigoNcmNbs ?? "Não informado"} | Quantidade: ${input.quantidade}`,
    `Exercício Fiscal: ${config.anoFiscal} | UF: ${config.uf} | Fator Transição ${tributoPorDentro}: ${paramsAno.fatorTransicaoIcmsIss}`,
    `Regime Tributário: ${regimeTexto}`,
    `Classificação Tributária (cClassTrib): ${cClassTribTexto}`,
    `Fundamentação Legal: Lei nº 14.133/2021 (art. 11, art. 23 e art. 59); Lei Complementar nº 214/2025, art. 472; Resolução do Senado Federal nº 61/2026; ${fundamentoCClass}.`,
    ``,
    `1. ELEGIBILIDADE AO REDUTOR DE COMPRAS GOVERNAMENTAIS (Art. 472, LC 214/2025):`,
    aplicaRedutorGov
      ? `   Elegível. Aplicado redutor governamental de ${paramsAno.redutorComprasGovPct}% sobre as alíquotas efetivas da CBS e do IBS.`
      : `   Não elegível. Bloqueio legal: ${motivoBloqueioRedutor ?? "Vedação normativa do art. 472, LC 214/2025"}.`,
    ``,
    `2. DEMONSTRATIVO NUMÉRICO DO CENÁRIO ATIVO (${
      cenarioAtivo.ivaNaBaseIcmsIss
        ? `IVA na base do ${tributoPorDentro}`
        : `Conservador — IVA fora da base do ${tributoPorDentro}`
    }):`,
    `   - Valor Líquido Auditado (Base Unificada V_liq): R$ ${cenarioAtivo.valorLiquidoAuditado}`,
    `   - Base de Cálculo ${tributoPorDentro}${!input.recolheCbsIbsPorFora && input.aliquotaDasSimplesPct ? " / DAS" : ""}: R$ ${cenarioAtivo.baseCalculoIcmsIss} (Alíquota aplicada: ${cenarioAtivo.aliquotaIcmsIssAplicadaPct}% | Valor: R$ ${cenarioAtivo.valorIcmsIss})`,
    `   - Base de Cálculo CBS/IBS: R$ ${cenarioAtivo.baseCalculoCbsIbs}`,
    `   - CBS Efetiva: ${demo.aliqCbsEfetivaPct}% -> R$ ${demo.vCbsEfetivo} (sem redutor gov: ${demo.aliqCbsSemRedutorPct}% -> R$ ${demo.vCbsSemRedutor})`,
    `   - IBS UF Efetivo: ${demo.aliqIbsUfEfetivaPct}% -> R$ ${demo.vIbsUfEfetivo} (sem redutor gov: ${demo.aliqIbsUfSemRedutorPct}% -> R$ ${demo.vIbsUfSemRedutor})`,
    `   - IBS Mun Efetivo: ${demo.aliqIbsMunEfetivaPct}% -> R$ ${demo.vIbsMunEfetivo} (sem redutor gov: ${demo.aliqIbsMunSemRedutorPct}% -> R$ ${demo.vIbsMunSemRedutor})`,
    `   - Economia Unitária do Redutor Art. 472: R$ ${demo.economiaRedutorGov}`,
    `   - Preço Unitário Auditado: R$ ${cenarioAtivo.precoUnitarioAuditado} | Preço Total Auditado: R$ ${cenarioAtivo.precoTotalAuditado}`,
    `   - Cenário Alternativo (${cenarioAlternativo.ivaNaBaseIcmsIss ? "IVA na base" : "IVA fora da base"}): Unitário R$ ${cenarioAlternativo.precoUnitarioAuditado} | Total R$ ${cenarioAlternativo.precoTotalAuditado}`,
    ``,
    `3. CONFRONTO COM A PROPOSTA:`,
    temPrecoProposto
      ? `   - Preço Unitário Proposto: R$ ${cenarioAtivo.precoUnitarioProposto} | Preço Total Proposto: R$ ${cenarioAtivo.precoTotalProposto}\n   - Diferença Unitária: R$ ${cenarioAtivo.diferencaUnitariaReais} | Diferença Total: R$ ${cenarioAtivo.diferencaTotalReais} (${cenarioAtivo.diferencaPercentual}%)`
      : `   - Não foi informado preço final proposto para confronto direto.`,
  ];

  if (projecao2026_2027) {
    linhasFormal.push(
      ``,
      `4. PROJEÇÃO COMPARATIVA 2026 -> 2027:`,
      `   - Preço Referência 2026: R$ ${projecao2026_2027.preco2026Informado} | V_liq Expurgado: R$ ${projecao2026_2027.valorLiquido2026Expurgado}`,
      `   - Preço 2027 Projetado c/ Redutor Gov: R$ ${projecao2026_2027.preco2027ProjetadoComRedutor} (Variação: ${projecao2026_2027.variacaoPct}%)`,
      `   - Nota Técnica: ${projecao2026_2027.avisoNaoCumulatividade}`
    );
  }

  linhasFormal.push(
    ``,
    `CONCLUSÃO DA AUDITORIA [${alerta}]:`,
    `Diagnóstico: ${mensagemDiagnostico}`,
    `Ação Sugerida: ${acaoSugerida}`
  );

  return {
    equacoesPassoAPasso: equacoes,
    memoriaCalculoTextoFormal: linhasFormal.join("\n"),
  };
}
