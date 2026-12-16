import {
  CEM,
  DecimalFiscal,
  UM,
  ZERO,
  arredondarValorFiscal,
  d,
  fmt2,
  fmt4,
  tentarConverterDecimal,
  type FiscalDecimal,
} from "@/lib/fiscal/arredondamento";

export type RegimeReequilibrio2026 =
  | "CUMULATIVO"
  | "NAO_CUMULATIVO"
  | "SIMPLES_DAS"
  | "SIMPLES_HIBRIDO";

export type VereditoReequilibrioTcu =
  | "SEM_FUNDAMENTO_SIMPLES"
  | "ESCOLHA_EMPRESARIAL"
  | "REVISAO_OFICIO_REDUCAO"
  | "TENDENCIA_AUMENTO_REQUER_PROVA"
  | "NEUTRO";

export type VereditoPedidoContratada =
  | "PEDIDO_COMPATIVEL"
  | "PEDIDO_INFLADO"
  | "PEDIDO_INVERSO_CABE_REDUCAO";

export type ClassificacaoMaterialidade = "PRIORITARIO" | "BAIXA_MATERIALIDADE";

export interface InputReequilibrioTcu {
  valorMensal2026: string;
  mesesSaldo2027: number;
  regime2026: RegimeReequilibrio2026;
  pctMat: string;
  aliqIssPct?: string;
  cilPct?: string;
  icmsInsumosPct?: string;
  cbsIbsRefPct?: string;
  redutorGovPct?: string;
  reducaoSetorialPct?: string;
  ivaNaBaseIss: boolean;
  pedidoEmpresaPct?: string;
  pedidoEmpresaMensal?: string;
  estoqueElegivel3112?: string;
  custoInstrucaoOrgao?: string;
}

export interface ResultadoCenarioIss {
  valorMensal2027: string;
  deltaMensal: string;
  variacaoPct: string;
  fator: string;
  pontoInversaoMatPct: string | null;
}

export interface AuditoriaPedidoContratada {
  status: VereditoPedidoContratada;
  valorPedidoMensal: string;
  variacaoPedidaPct: string;
  diferencaMensal: string;
  excessoMensal: string;
  excessoSaldo: string;
}

export interface ResultadoReequilibrioTcu {
  elegivel: boolean;
  veredito: VereditoReequilibrioTcu;
  fundamentacaoVeredito: string;
  aliquotaEfetivaGovPct: string;
  pisInsumosEfetivoPct: string;
  fator: string;
  variacaoPct: string;
  valorMensal2026: string;
  valorMensal2027: string;
  deltaMensal: string;
  mesesSaldo2027: number;
  creditoEstoque: string;
  deltaSaldoBruto: string;
  deltaSaldoLiquido: string;
  pontoInversaoMatPct: string | null;
  materialidade: ClassificacaoMaterialidade;
  custoInstrucaoOrgao: string;
  cenarioA: ResultadoCenarioIss;
  cenarioB: ResultadoCenarioIss;
  auditoriaPedido: AuditoriaPedidoContratada | null;
}

export interface LinhaCurvaTabelaB1 {
  pctMat: string;
  variacaoCenarioAPct: string;
  variacaoCenarioBPct: string;
  valorMensal2027Ativo: string;
  variacaoAtivaPct: string;
  vereditoAtivo: VereditoReequilibrioTcu;
  maisProxima: boolean;
}

export interface ResultadoParseIn05 {
  maoDeObra: string;
  materiais: string;
  pctMatCalculado: string | null;
  cilPctEstimado: string | null;
  valorMensal2026: string | null;
  linhasReconhecidas: number;
}

const PIS_COFINS_CUMULATIVO = d("0.0365");
const PIS_COFINS_NAO_CUMULATIVO = d("0.0925");
const TOLERANCIA_PEDIDO = d("0.02");
const MAX_ISS_PCT = d("99.99");

function decOuPadrao(
  valor: string | undefined,
  padrao: FiscalDecimal,
  min = ZERO,
  max?: FiscalDecimal
): FiscalDecimal {
  const parsed = tentarConverterDecimal(valor);
  let num = parsed.presente && parsed.valido && parsed.valor ? parsed.valor : padrao;
  if (num.lt(min)) num = min;
  if (max && num.gt(max)) num = max;
  return num;
}

function auditarPedido(
  input: InputReequilibrioTcu,
  valor26: FiscalDecimal,
  valor27Ativo: FiscalDecimal,
  deltaMensalAtivo: FiscalDecimal,
  mesesDec: FiscalDecimal
): AuditoriaPedidoContratada | null {
  const mensalParsed = tentarConverterDecimal(input.pedidoEmpresaMensal);
  const pctParsed = tentarConverterDecimal(input.pedidoEmpresaPct);

  let valorPedido: FiscalDecimal | null = null;
  if (mensalParsed.presente && mensalParsed.valido && mensalParsed.valor) {
    valorPedido = arredondarValorFiscal(DecimalFiscal.max(ZERO, mensalParsed.valor));
  } else if (pctParsed.presente && pctParsed.valido && pctParsed.valor) {
    valorPedido = arredondarValorFiscal(
      DecimalFiscal.max(ZERO, valor26.times(UM.plus(pctParsed.valor.div(CEM))))
    );
  }

  if (!valorPedido) return null;

  const diferencaMensal = arredondarValorFiscal(valorPedido.minus(valor27Ativo));
  const variacaoPedida = valor26.gt(ZERO)
    ? valorPedido.minus(valor26).div(valor26).times(CEM)
    : ZERO;

  let status: VereditoPedidoContratada;
  if (
    diferencaMensal.gt(TOLERANCIA_PEDIDO) &&
    deltaMensalAtivo.lt(ZERO) &&
    valorPedido.gte(valor26)
  ) {
    status = "PEDIDO_INVERSO_CABE_REDUCAO";
  } else if (diferencaMensal.gt(TOLERANCIA_PEDIDO)) {
    status = "PEDIDO_INFLADO";
  } else {
    status = "PEDIDO_COMPATIVEL";
  }

  const excessoMensal =
    status === "PEDIDO_COMPATIVEL" ? ZERO : DecimalFiscal.max(ZERO, diferencaMensal);
  const excessoSaldo = arredondarValorFiscal(excessoMensal.times(mesesDec));

  return {
    status,
    valorPedidoMensal: fmt2(valorPedido),
    variacaoPedidaPct: fmt2(variacaoPedida),
    diferencaMensal: fmt2(diferencaMensal),
    excessoMensal: fmt2(excessoMensal),
    excessoSaldo: fmt2(excessoSaldo),
  };
}

export function calcularReequilibrioTcu(
  input: InputReequilibrioTcu
): ResultadoReequilibrioTcu {
  const valor26 = arredondarValorFiscal(decOuPadrao(input.valorMensal2026, ZERO));
  const mesesDec = decOuPadrao(
    Number.isFinite(input.mesesSaldo2027) ? String(input.mesesSaldo2027) : "12",
    d("12"),
    ZERO,
    d("120")
  ).toDecimalPlaces(0, DecimalFiscal.ROUND_DOWN);
  const mesesInt = Number(mesesDec.toFixed(0));

  const pctMatDec = decOuPadrao(input.pctMat, ZERO, ZERO, CEM);
  const issPctDec = decOuPadrao(input.aliqIssPct, d("5"), ZERO, MAX_ISS_PCT);
  const cilPctDec = decOuPadrao(input.cilPct, d("15"), ZERO);
  const icmsPctDec = decOuPadrao(input.icmsInsumosPct, d("18"), ZERO, CEM);
  const cbsIbsPctDec = decOuPadrao(input.cbsIbsRefPct, d("10.5"), ZERO);
  const redGovPctDec = decOuPadrao(input.redutorGovPct, d("39.7"), ZERO, CEM);
  const redSetPctDec = decOuPadrao(input.reducaoSetorialPct, ZERO, ZERO, CEM);
  const estoqueDec = decOuPadrao(input.estoqueElegivel3112, ZERO, ZERO);
  const custoInstDec = decOuPadrao(input.custoInstrucaoOrgao, d("2500"), ZERO);

  const iss = issPctDec.div(CEM);
  const cil = cilPctDec.div(CEM);
  const icms = icmsPctDec.div(CEM);
  const m = pctMatDec.div(CEM);

  const tGov = cbsIbsPctDec
    .div(CEM)
    .times(UM.minus(redSetPctDec.div(CEM)))
    .times(UM.minus(redGovPctDec.div(CEM)));
  const pisInsumos = UM.minus(icms).times(PIS_COFINS_NAO_CUMULATIVO);

  const aliquotaEfetivaGovPct = fmt4(tGov.times(CEM));
  const pisInsumosEfetivoPct = fmt4(pisInsumos.times(CEM));

  if (input.regime2026 === "SIMPLES_DAS" || input.regime2026 === "SIMPLES_HIBRIDO") {
    const isDas = input.regime2026 === "SIMPLES_DAS";
    const cenarioFixo: ResultadoCenarioIss = {
      valorMensal2027: fmt2(valor26),
      deltaMensal: "0.00",
      variacaoPct: "0.00",
      fator: "1.00000000",
      pontoInversaoMatPct: null,
    };

    return {
      elegivel: false,
      veredito: isDas ? "SEM_FUNDAMENTO_SIMPLES" : "ESCOLHA_EMPRESARIAL",
      fundamentacaoVeredito: isDas
        ? "Simples Nacional (DAS): sem fundamento automático para reequilíbrio em 2027; CBS substitui PIS/Cofins sem alterar a tabela do DAS e não há redutor do art. 472."
        : "Simples Híbrido (art. 41, § 3º, LC 214/2025): opção voluntária da contratada. Conforme Acórdão 3.290/2026-TCU, escolhas empresariais não geram direito a aumento nem revisão de ofício.",
      aliquotaEfetivaGovPct,
      pisInsumosEfetivoPct,
      fator: "1.00000000",
      variacaoPct: "0.00",
      valorMensal2026: fmt2(valor26),
      valorMensal2027: fmt2(valor26),
      deltaMensal: "0.00",
      mesesSaldo2027: mesesInt,
      creditoEstoque: "0.00",
      deltaSaldoBruto: "0.00",
      deltaSaldoLiquido: "0.00",
      pontoInversaoMatPct: null,
      materialidade: ZERO.gte(custoInstDec) ? "PRIORITARIO" : "BAIXA_MATERIALIDADE",
      custoInstrucaoOrgao: fmt2(custoInstDec),
      cenarioA: cenarioFixo,
      cenarioB: cenarioFixo,
      auditoriaPedido: auditarPedido(input, valor26, valor26, ZERO, mesesDec),
    };
  }

  const isCumulativo = input.regime2026 === "CUMULATIVO";
  const pis26 = isCumulativo ? PIS_COFINS_CUMULATIVO : PIS_COFINS_NAO_CUMULATIVO;
  const cred26 = isCumulativo ? ZERO : m.times(pisInsumos);
  const den26 = UM.minus(iss).times(UM.minus(pis26));
  const p26Unit = UM.plus(cil).minus(cred26).div(den26);

  const cd27Unit = UM.minus(m.times(pisInsumos));
  const base27Unit = cd27Unit.times(UM.plus(cil));
  const p27UnitA = base27Unit.div(UM.minus(iss)).plus(base27Unit.times(tGov));
  const p27UnitB = base27Unit.times(UM.plus(tGov)).div(UM.minus(iss));

  const montarCenario = (p27Unit: FiscalDecimal, ivaNaBase: boolean) => {
    const fatorDec = p27Unit.div(p26Unit);
    const val27Dec = arredondarValorFiscal(valor26.times(fatorDec));
    const deltaDec = arredondarValorFiscal(val27Dec.minus(valor26));
    const fatorM0 = (
      ivaNaBase
        ? UM.plus(tGov).div(UM.minus(iss))
        : UM.div(UM.minus(iss)).plus(tGov)
    ).times(den26);

    const pontoInversao =
      isCumulativo && fatorM0.gt(UM) && pisInsumos.gt(ZERO)
        ? fmt2(UM.minus(UM.div(fatorM0)).div(pisInsumos).times(CEM))
        : null;

    return {
      fatorDec,
      val27Dec,
      deltaDec,
      resumo: {
        valorMensal2027: fmt2(val27Dec),
        deltaMensal: fmt2(deltaDec),
        variacaoPct: fmt2(fatorDec.minus(UM).times(CEM)),
        fator: fatorDec.toFixed(8),
        pontoInversaoMatPct: pontoInversao,
      } satisfies ResultadoCenarioIss,
    };
  };

  const cenA = montarCenario(p27UnitA, false);
  const cenB = montarCenario(p27UnitB, true);
  const ativo = input.ivaNaBaseIss ? cenB : cenA;

  const creditoEstoqueDec = isCumulativo
    ? arredondarValorFiscal(estoqueDec.times(PIS_COFINS_NAO_CUMULATIVO))
    : ZERO;
  const deltaSaldoBrutoDec = arredondarValorFiscal(ativo.deltaDec.times(mesesDec));
  const deltaSaldoLiquidoDec = arredondarValorFiscal(
    deltaSaldoBrutoDec.minus(creditoEstoqueDec)
  );

  let veredito: VereditoReequilibrioTcu = "NEUTRO";
  let fundamentacaoVeredito =
    "Impacto tributário neutro para a estrutura de custos informada.";
  if (ativo.deltaDec.lt(ZERO)) {
    veredito = "REVISAO_OFICIO_REDUCAO";
    fundamentacaoVeredito =
      "Redução da carga tributária efetiva em 2027: cabe revisão de ofício em favor do erário (art. 375 da LC nº 214/2025 e Acórdão 3.290/2026-TCU).";
  } else if (ativo.deltaDec.gt(ZERO)) {
    veredito = "TENDENCIA_AUMENTO_REQUER_PROVA";
    fundamentacaoVeredito =
      "Tendência de acréscimo tributário: exige requerimento formal da contratada, comprovação analítica dos insumos e validação de créditos (art. 374 da LC nº 214/2025).";
  }

  return {
    elegivel: true,
    veredito,
    fundamentacaoVeredito,
    aliquotaEfetivaGovPct,
    pisInsumosEfetivoPct,
    fator: ativo.resumo.fator,
    variacaoPct: ativo.resumo.variacaoPct,
    valorMensal2026: fmt2(valor26),
    valorMensal2027: ativo.resumo.valorMensal2027,
    deltaMensal: ativo.resumo.deltaMensal,
    mesesSaldo2027: mesesInt,
    creditoEstoque: fmt2(creditoEstoqueDec),
    deltaSaldoBruto: fmt2(deltaSaldoBrutoDec),
    deltaSaldoLiquido: fmt2(deltaSaldoLiquidoDec),
    pontoInversaoMatPct: ativo.resumo.pontoInversaoMatPct,
    materialidade: deltaSaldoLiquidoDec.abs().gte(custoInstDec)
      ? "PRIORITARIO"
      : "BAIXA_MATERIALIDADE",
    custoInstrucaoOrgao: fmt2(custoInstDec),
    cenarioA: cenA.resumo,
    cenarioB: cenB.resumo,
    auditoriaPedido: auditarPedido(
      input,
      valor26,
      ativo.val27Dec,
      ativo.deltaDec,
      mesesDec
    ),
  };
}

export function gerarCurvaTabelaB1(
  input: InputReequilibrioTcu,
  faixas: string[] = ["0", "10", "20", "30", "40", "50"]
): LinhaCurvaTabelaB1[] {
  const pctAtual = decOuPadrao(input.pctMat, ZERO, ZERO, CEM);
  let menorDistancia: FiscalDecimal | null = null;
  let indiceMaisProximo = 0;

  const calculos = faixas.map((faixa, idx) => {
    const res = calcularReequilibrioTcu({ ...input, pctMat: faixa });
    const dist = d(faixa).minus(pctAtual).abs();
    if (menorDistancia === null || dist.lt(menorDistancia)) {
      menorDistancia = dist;
      indiceMaisProximo = idx;
    }
    return { faixa, res };
  });

  return calculos.map(({ faixa, res }, idx) => ({
    pctMat: faixa,
    variacaoCenarioAPct: res.cenarioA.variacaoPct,
    variacaoCenarioBPct: res.cenarioB.variacaoPct,
    valorMensal2027Ativo: res.valorMensal2027,
    variacaoAtivaPct: res.variacaoPct,
    vereditoAtivo: res.veredito,
    maisProxima: idx === indiceMaisProximo,
  }));
}

function normalizarSemAcento(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function extrairUltimoValorLinha(linha: string): FiscalDecimal | null {
  const colunas = linha.split("\t").map((c) => c.trim()).filter(Boolean);
  const alvo = colunas.length > 1 ? colunas[colunas.length - 1] : linha;
  const padrao =
    colunas.length > 1
      ? /(?:r\$\s*)?-?\d{1,3}(?:\.\d{3})*,\d{1,2}|(?:r\$\s*)?-?\d+(?:[.,]\d{1,2})?/gi
      : /(?:r\$\s*)-?\d+(?:[.,]\d{1,2})?|-?\d{1,3}(?:\.\d{3})*,\d{1,2}|-?\d+[.,]\d{1,2}/gi;
  const matches = alvo.match(padrao);
  if (!matches || matches.length === 0) return null;
  for (let i = matches.length - 1; i >= 0; i--) {
    const cand = tentarConverterDecimal(matches[i]);
    if (cand.presente && cand.valido && cand.valor && cand.valor.gte(ZERO)) {
      return cand.valor;
    }
  }
  return null;
}

export function parseResumoIn05Clipboard(texto: string): ResultadoParseIn05 {
  const linhas = texto.split(/\r?\n/);
  let maoDeObra = ZERO;
  let materiais = ZERO;
  let custosIndiretosLucro = ZERO;
  let totalMensal: FiscalDecimal | null = null;
  let linhasReconhecidas = 0;

  for (const bruta of linhas) {
    const norm = normalizarSemAcento(bruta).trim();
    if (!norm || /\bsubtotal\b/.test(norm)) continue;

    const valor = extrairUltimoValorLinha(bruta);
    if (!valor) continue;

    if (/(modulo\s*5|mod\.?\s*5|\binsumos\b|\bmateriais\b|\buniformes\b|\bequipamentos\b)/.test(norm)) {
      materiais = materiais.plus(valor);
      linhasReconhecidas++;
    } else if (
      /(modulo\s*[1-4]|mod\.?\s*[1-4]|\bremuneracao\b|\bencargos\b|\brescisao\b|\breposicao\b)/.test(
        norm
      )
    ) {
      maoDeObra = maoDeObra.plus(valor);
      linhasReconhecidas++;
    } else if (
      /(\bcustos\s+indiretos\b|\blucro\b|modulo\s*6|mod\.?\s*6)/.test(norm) &&
      !/\btributos\b/.test(norm)
    ) {
      custosIndiretosLucro = custosIndiretosLucro.plus(valor);
      linhasReconhecidas++;
    } else if (
      /(\bvalor\s+mensal\b|\bvalor\s+total\b|\btotal\s+geral\b|\btotal\s+mensal\b|^total\b)/.test(
        norm
      )
    ) {
      totalMensal = valor;
      linhasReconhecidas++;
    }
  }

  const custoDireto = maoDeObra.plus(materiais);
  const pctMatCalculado = custoDireto.gt(ZERO)
    ? fmt2(materiais.div(custoDireto).times(CEM))
    : null;
  const cilPctEstimado =
    custoDireto.gt(ZERO) && custosIndiretosLucro.gt(ZERO)
      ? fmt2(custosIndiretosLucro.div(custoDireto).times(CEM))
      : null;

  return {
    maoDeObra: fmt2(maoDeObra),
    materiais: fmt2(materiais),
    pctMatCalculado,
    cilPctEstimado,
    valorMensal2026: totalMensal ? fmt2(totalMensal) : null,
    linhasReconhecidas,
  };
}

const ROTULO_REGIME_NOTA: Record<RegimeReequilibrio2026, string> = {
  CUMULATIVO: "Lucro Presumido / Cumulativo (PIS/Cofins 3,65%)",
  NAO_CUMULATIVO: "Lucro Real / Não Cumulativo (PIS/Cofins 9,25%)",
  SIMPLES_DAS: "Simples Nacional (DAS — Anexo)",
  SIMPLES_HIBRIDO: "Simples Nacional Híbrido (art. 41, § 3º, LC 214/2025)",
};

function fmtBRL(valor: string): string {
  const dec = tentarConverterDecimal(valor).valor ?? ZERO;
  const sinal = dec.lt(ZERO) ? "-" : "";
  const [int, frac] = dec.abs().toFixed(2).split(".");
  return `${sinal}R$ ${int.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${frac}`;
}

export function gerarNotaTecnicaReequilibrioTcu(
  input: InputReequilibrioTcu,
  res: ResultadoReequilibrioTcu,
  operador = "Setor de Licitações e Contratos"
): string {
  const cenarioTexto = input.ivaNaBaseIss
    ? "Cenário B (CBS/IBS integrando a base de cálculo do ISS)"
    : "Cenário A (Conservador — sem CBS/IBS na base do ISS)";
  const redSetDec = decOuPadrao(input.reducaoSetorialPct, ZERO, ZERO, CEM);
  const fmtPctBr = (v: string | undefined, def: string) =>
    (v && v.trim() ? v.trim() : def).replace(".", ",");
  const trechoRedSetorial = redSetDec.gt(ZERO)
    ? ` | Redução Setorial ${fmt2(redSetDec).replace(".", ",")}%`
    : "";
  const linhas = [
    `NOTA TÉCNICA / DESPACHO DE REEQUILÍBRIO ECONÔMICO-FINANCEIRO (TRANSIÇÃO TRIBUTÁRIA 2027)`,
    `Unidade Responsável: ${operador}`,
    `Fundamentação Legal: Acórdão nº 3.290/2026-TCU-Plenário (TC 021.739/2026-9, Apêndice B), LC nº 214/2025 (arts. 41 § 3º, 374, 375, 381 e 472), Decreto nº 12.955/2026 e Resolução do Senado nº 61/2026.`,
    ``,
    `1. PARÂMETROS ANALISADOS`,
    `- Regime Tributário 2026: ${ROTULO_REGIME_NOTA[input.regime2026]}`,
    `- Participação de Materiais/Insumos no Custo Direto: ${input.pctMat.replace(".", ",")}%`,
    `- Premissas Tributárias: ISS ${fmtPctBr(input.aliqIssPct, "5")}% | CI+L ${fmtPctBr(input.cilPct, "15")}% | ICMS Insumos ${fmtPctBr(input.icmsInsumosPct, "18")}% | CBS/IBS Referência ${fmtPctBr(input.cbsIbsRefPct, "10.5")}% | Redutor Compras Gov. ${fmtPctBr(input.redutorGovPct, "39.7")}%${trechoRedSetorial} (Alíquota Efetiva: ${res.aliquotaEfetivaGovPct.replace(".", ",")}%)`,
    `- Hipótese de Incidência: ${cenarioTexto}`,
    ``,
    `2. RESULTADO QUANTITATIVO (${res.mesesSaldo2027} meses de saldo em 2027)`,
    `- Valor Mensal Vigente (2026): ${fmtBRL(res.valorMensal2026)}`,
    `- Valor Mensal Projetado (2027): ${fmtBRL(res.valorMensal2027)} (${res.variacaoPct.replace(".", ",")}%)`,
    `- Diferença Mensal: ${fmtBRL(res.deltaMensal)} | Impacto Bruto no Saldo: ${fmtBRL(res.deltaSaldoBruto)}`,
    `- Crédito Presumido de Estoque (art. 381, LC 214/2025): ${fmtBRL(res.creditoEstoque)}`,
    `- Impacto Líquido no Saldo 2027: ${fmtBRL(res.deltaSaldoLiquido)} (${res.materialidade === "PRIORITARIO" ? "Prioritário" : "Baixa Materialidade"} frente ao custo de instrução de ${fmtBRL(res.custoInstrucaoOrgao)})`,
  ];

  if (res.pontoInversaoMatPct) {
    linhas.push(
      `- Ponto de Inversão de Materiais (Regime Cumulativo): ${res.pontoInversaoMatPct.replace(".", ",")}%`
    );
  }

  if (res.auditoriaPedido) {
    linhas.push(
      ``,
      `3. AUDITORIA DO REQUERIMENTO DA CONTRATADA`,
      `- Valor Pleiteado: ${fmtBRL(res.auditoriaPedido.valorPedidoMensal)} (${res.auditoriaPedido.variacaoPedidaPct.replace(".", ",")}%)`,
      `- Diferença frente ao teto técnico: ${fmtBRL(res.auditoriaPedido.diferencaMensal)}/mês (Excesso no saldo: ${fmtBRL(res.auditoriaPedido.excessoSaldo)})`
    );
  }

  linhas.push(``, `CONCLUSÃO TÉCNICA`, res.fundamentacaoVeredito);
  return linhas.join("\n");
}

export function gerarQuadroResumoMarkdown(
  input: InputReequilibrioTcu,
  res: ResultadoReequilibrioTcu
): string {
  return [
    `| Indicador (IN 05/2017 · Acórdão 3.290/2026-TCU) | Valor |`,
    `|---|---:|`,
    `| Regime 2026 | ${ROTULO_REGIME_NOTA[input.regime2026]} |`,
    `| Participação de Materiais | ${input.pctMat.replace(".", ",")}% |`,
    `| Valor Mensal 2026 | ${fmtBRL(res.valorMensal2026)} |`,
    `| Valor Mensal 2027 (${input.ivaNaBaseIss ? "Cenário B" : "Cenário A"}) | ${fmtBRL(res.valorMensal2027)} (${res.variacaoPct.replace(".", ",")}%) |`,
    `| Diferença Mensal | ${fmtBRL(res.deltaMensal)} |`,
    `| Crédito Estoque (art. 381) | ${fmtBRL(res.creditoEstoque)} |`,
    `| Impacto Líquido (${res.mesesSaldo2027} meses) | ${fmtBRL(res.deltaSaldoLiquido)} |`,
  ].join("\n");
}
