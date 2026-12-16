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

export type CategoriaPesquisa =
  | "MERCADORIA"
  | "SERVICO"
  | "CESTA_BASICA"
  | "COMBUSTIVEL";

export type OrigemCotacao =
  | "LUCRO_REAL"
  | "LUCRO_PRESUMIDO"
  | "SIMPLES_MEI"
  | "JA_2027";

export type MetodoReferencia = "AUTO" | "MEDIA" | "MEDIANA" | "MENOR";

export type ClassificacaoAmostra =
  | "SEM_COTACOES"
  | "POUCAS_COTACOES"
  | "HOMOGENEA"
  | "HETEROGENEA";

export type StatusOutlier =
  | "NORMAL"
  | "EXCESSIVA"
  | "INEXEQUIVEL"
  | "EXPURGADA"
  | "INVALIDA";

export interface CotacaoInput {
  id: string;
  fonte: string;
  precoInformado: string;
  origem: OrigemCotacao;
  ativa: boolean;
  motivoExpurgo?: string;
}

export interface InputPesquisaPrecos {
  descricaoItem?: string;
  quantidade: string;
  categoria: CategoriaPesquisa;
  aliqIcmsIssPct: string;
  cbsIbsRefPct: string;
  redutorGovPct: string;
  reducaoSetorialPct: string;
  monofasico: boolean;
  dispensaPresencial: boolean;
  ivaNaBaseIcmsIss: boolean;
  metodoEscolhido: MetodoReferencia;
  cotacoes: CotacaoInput[];
}

export interface CotacaoConvertida {
  id: string;
  fonte: string;
  origem: OrigemCotacao;
  ativa: boolean;
  motivoExpurgo?: string;
  precoInformado2026: string;
  preco2027CenarioA: string;
  preco2027CenarioB: string;
  preco2027Final: string;
  variacaoPct: string;
  baseLiquida: string;
  neutra: boolean;
  statusOutlier: StatusOutlier;
  valida: boolean;
}

export interface ResultadoPesquisaPrecos {
  tGovDecimal: string;
  tGovPct: string;
  cotacoes: CotacaoConvertida[];
  qtdAtivasValidas: number;
  qtdExpurgadas: number;
  qtdOutliers: number;
  media2026: string;
  media2027: string;
  mediana2027: string;
  menor2027: string;
  desvioPadrao: string;
  cvPct: string;
  limiteInferiorOutlier: string;
  limiteSuperiorOutlier: string;
  classificacaoAmostra: ClassificacaoAmostra;
  metodoRecomendado: "MEDIA" | "MEDIANA";
  metodoAplicado: "MEDIA" | "MEDIANA" | "MENOR";
  precoReferenciaUnitario: string;
  valorGlobalEstimado: string;
  quantidadeValidada: string;
  precoComErroRepasse: string;
  economiaUnitariaAntiSobrepreco: string;
  economiaGlobalAntiSobrepreco: string;
}

export interface PresetCategoriaPesquisa {
  rotulo: string;
  subtitulo: string;
  aliqIcmsIssPct: string;
  reducaoSetorialPct: string;
  monofasico: boolean;
  origemPadrao: OrigemCotacao;
}

export const CBS_IBS_REF_PADRAO = "10.50";
export const REDUTOR_GOV_PADRAO = "39.70";

export const PRESETS_CATEGORIA: Record<
  CategoriaPesquisa,
  PresetCategoriaPesquisa
> = {
  MERCADORIA: {
    rotulo: "Mercadoria",
    subtitulo: "Produtos e materiais em geral (ICMS 18%)",
    aliqIcmsIssPct: "18.00",
    reducaoSetorialPct: "0.00",
    monofasico: false,
    origemPadrao: "LUCRO_REAL",
  },
  SERVICO: {
    rotulo: "Serviço",
    subtitulo: "Prestação de serviços sem insumo dominante (ISS 5%)",
    aliqIcmsIssPct: "5.00",
    reducaoSetorialPct: "0.00",
    monofasico: false,
    origemPadrao: "LUCRO_PRESUMIDO",
  },
  CESTA_BASICA: {
    rotulo: "Cesta Básica",
    subtitulo: "Alimentos com alíquota zero de CBS/IBS (Redução 100%)",
    aliqIcmsIssPct: "18.00",
    reducaoSetorialPct: "100.00",
    monofasico: false,
    origemPadrao: "LUCRO_REAL",
  },
  COMBUSTIVEL: {
    rotulo: "Combustível",
    subtitulo: "Regime monofásico concentrado na refinaria",
    aliqIcmsIssPct: "18.00",
    reducaoSetorialPct: "0.00",
    monofasico: true,
    origemPadrao: "LUCRO_REAL",
  },
};

const PIS_REAL = new DecimalFiscal("0.0925");
const PIS_PRESUMIDO = new DecimalFiscal("0.0365");
const LIMITE_CV_HOMOGENEA = new DecimalFiscal("25");
const FATOR_OUTLIER_INF = new DecimalFiscal("0.70");
const FATOR_OUTLIER_SUP = new DecimalFiscal("1.30");
const DOIS = new DecimalFiscal("2");
const TETO_LOCAL = new DecimalFiscal("0.99");

function round8(valor: FiscalDecimal): FiscalDecimal {
  return valor.toDecimalPlaces(8, DecimalFiscal.ROUND_HALF_EVEN);
}

function clampPct(valor: string | undefined, fallback: string): FiscalDecimal {
  const conv = tentarConverterDecimal(valor);
  if (!conv.presente || !conv.valido || conv.valor === null) {
    return d(fallback);
  }
  if (conv.valor.lt(ZERO)) return ZERO;
  if (conv.valor.gt(CEM)) return CEM;
  return conv.valor;
}

function converterCotacaoIndividual(
  item: CotacaoInput,
  tLocal: FiscalDecimal,
  tGov: FiscalDecimal,
  monofasico: boolean,
  ivaNaBaseIcmsIss: boolean
): {
  convertida: CotacaoConvertida;
  p26Dec: FiscalDecimal | null;
  p27Dec: FiscalDecimal | null;
} {
  const conv = tentarConverterDecimal(item.precoInformado);
  if (!conv.presente || !conv.valido || conv.valor === null || conv.valor.lte(ZERO)) {
    return {
      convertida: {
        id: item.id,
        fonte: item.fonte,
        origem: item.origem,
        ativa: item.ativa,
        motivoExpurgo: item.motivoExpurgo,
        precoInformado2026: "0.00",
        preco2027CenarioA: "0.00",
        preco2027CenarioB: "0.00",
        preco2027Final: "0.00",
        variacaoPct: "0.00",
        baseLiquida: "0.00",
        neutra: false,
        statusOutlier: "INVALIDA",
        valida: false,
      },
      p26Dec: null,
      p27Dec: null,
    };
  }

  const p26 = conv.valor;
  const neutra =
    item.origem === "SIMPLES_MEI" ||
    item.origem === "JA_2027" ||
    monofasico;

  if (neutra) {
    const p27Arred = arredondarValorFiscal(p26);
    const p27Str = fmt2(p27Arred);
    return {
      convertida: {
        id: item.id,
        fonte: item.fonte,
        origem: item.origem,
        ativa: item.ativa,
        motivoExpurgo: item.motivoExpurgo,
        precoInformado2026: fmt2(p26),
        preco2027CenarioA: p27Str,
        preco2027CenarioB: p27Str,
        preco2027Final: p27Str,
        variacaoPct: "0.00",
        baseLiquida: fmt2(p26),
        neutra: true,
        statusOutlier: item.ativa ? "NORMAL" : "EXPURGADA",
        valida: true,
      },
      p26Dec: p26,
      p27Dec: p27Arred,
    };
  }

  const pis26 = item.origem === "LUCRO_REAL" ? PIS_REAL : PIS_PRESUMIDO;
  const umMenosTLocal = UM.minus(tLocal);
  const baseLiq = round8(p26.times(umMenosTLocal).times(UM.minus(pis26)));

  const p27ARaw = round8(baseLiq.div(umMenosTLocal).plus(baseLiq.times(tGov)));
  const p27BRaw = round8(baseLiq.times(UM.plus(tGov)).div(umMenosTLocal));
  const p27Raw = ivaNaBaseIcmsIss ? p27BRaw : p27ARaw;

  const p27AArred = arredondarValorFiscal(p27ARaw);
  const p27BArred = arredondarValorFiscal(p27BRaw);
  const p27FinalArred = arredondarValorFiscal(p27Raw);
  const variacao = p27Raw.div(p26).minus(UM).times(CEM);

  return {
    convertida: {
      id: item.id,
      fonte: item.fonte,
      origem: item.origem,
      ativa: item.ativa,
      motivoExpurgo: item.motivoExpurgo,
      precoInformado2026: fmt2(p26),
      preco2027CenarioA: fmt2(p27AArred),
      preco2027CenarioB: fmt2(p27BArred),
      preco2027Final: fmt2(p27FinalArred),
      variacaoPct: fmt2(variacao),
      baseLiquida: fmt2(baseLiq),
      neutra: false,
      statusOutlier: item.ativa ? "NORMAL" : "EXPURGADA",
      valida: true,
    },
    p26Dec: p26,
    p27Dec: p27FinalArred,
  };
}

/**
 * Executa a conversão tributária 2026 -> 2027, estatísticas IN 65/2021,
 * saneamento de outliers e comparativo anti-sobrepreço com precisão decimal.js.
 */
export function calcularPesquisaPrecos(
  input: InputPesquisaPrecos
): ResultadoPesquisaPrecos {
  const cbsIbsRef = clampPct(input.cbsIbsRefPct, CBS_IBS_REF_PADRAO).div(CEM);
  const redSetorial = clampPct(input.reducaoSetorialPct, "0").div(CEM);
  const redGovPct = clampPct(input.redutorGovPct, REDUTOR_GOV_PADRAO);
  const redGov =
    input.monofasico || input.dispensaPresencial ? ZERO : redGovPct.div(CEM);

  const tGov = round8(
    cbsIbsRef.times(UM.minus(redSetorial)).times(UM.minus(redGov))
  );

  const tLocalBruto = clampPct(input.aliqIcmsIssPct, "0").div(CEM);
  const tLocal = tLocalBruto.gt(TETO_LOCAL) ? TETO_LOCAL : tLocalBruto;

  const processadas = input.cotacoes.map((c) =>
    converterCotacaoIndividual(
      c,
      tLocal,
      tGov,
      input.monofasico,
      input.ivaNaBaseIcmsIss
    )
  );

  const ativasValidas = processadas.filter(
    (p) => p.convertida.ativa && p.convertida.valida && p.p27Dec !== null && p.p26Dec !== null
  );

  const qtdAtivasValidas = ativasValidas.length;
  const qtdExpurgadas = processadas.filter(
    (p) => !p.convertida.ativa && p.convertida.valida
  ).length;

  const convQtd = tentarConverterDecimal(input.quantidade);
  const qtdDec =
    convQtd.presente && convQtd.valido && convQtd.valor !== null && convQtd.valor.gt(ZERO)
      ? convQtd.valor
      : UM;

  if (qtdAtivasValidas === 0) {
    return {
      tGovDecimal: tGov.toFixed(6),
      tGovPct: fmt4(tGov.times(CEM)),
      cotacoes: processadas.map((p) => p.convertida),
      qtdAtivasValidas: 0,
      qtdExpurgadas,
      qtdOutliers: 0,
      media2026: "0.00",
      media2027: "0.00",
      mediana2027: "0.00",
      menor2027: "0.00",
      desvioPadrao: "0.00",
      cvPct: "0.00",
      limiteInferiorOutlier: "0.00",
      limiteSuperiorOutlier: "0.00",
      classificacaoAmostra: "SEM_COTACOES",
      metodoRecomendado: "MEDIA",
      metodoAplicado:
        input.metodoEscolhido === "AUTO" ? "MEDIA" : input.metodoEscolhido,
      precoReferenciaUnitario: "0.00",
      valorGlobalEstimado: "0.00",
      quantidadeValidada: qtdDec.toString(),
      precoComErroRepasse: "0.00",
      economiaUnitariaAntiSobrepreco: "0.00",
      economiaGlobalAntiSobrepreco: "0.00",
    };
  }

  const nDec = new DecimalFiscal(String(qtdAtivasValidas));
  let soma27 = ZERO;
  let soma26 = ZERO;
  const valores27: FiscalDecimal[] = [];

  for (const item of ativasValidas) {
    const p27 = item.p27Dec as FiscalDecimal;
    const p26 = item.p26Dec as FiscalDecimal;
    soma27 = soma27.plus(p27);
    soma26 = soma26.plus(p26);
    valores27.push(p27);
  }

  const media27Raw = soma27.div(nDec);
  const media27 = arredondarValorFiscal(media27Raw);
  const media26Raw = soma26.div(nDec);
  const media26 = arredondarValorFiscal(media26Raw);

  const ordenados = [...valores27].sort((a, b) => a.comparedTo(b));
  const menor27 = arredondarValorFiscal(ordenados[0]);

  const meio = (qtdAtivasValidas - (qtdAtivasValidas % 2)) / 2;
  const mediana27 =
    qtdAtivasValidas % 2 === 1
      ? arredondarValorFiscal(ordenados[meio])
      : arredondarValorFiscal(
          ordenados[meio - 1].plus(ordenados[meio]).div(DOIS)
        );

  let dpRaw = ZERO;
  let desvioPadrao = ZERO;
  let cvPct = ZERO;

  if (qtdAtivasValidas >= 2) {
    let somaQuadrados = ZERO;
    for (const val of valores27) {
      const diff = val.minus(media27Raw);
      somaQuadrados = somaQuadrados.plus(diff.times(diff));
    }
    const variancia = somaQuadrados.div(
      new DecimalFiscal(String(qtdAtivasValidas - 1))
    );
    dpRaw = variancia.sqrt();
    desvioPadrao = arredondarValorFiscal(dpRaw);
    if (media27Raw.gt(ZERO)) {
      cvPct = arredondarValorFiscal(dpRaw.div(media27Raw).times(CEM));
    }
  }

  let classificacaoAmostra: ClassificacaoAmostra;
  let metodoRecomendado: "MEDIA" | "MEDIANA";

  if (qtdAtivasValidas < 3) {
    classificacaoAmostra = "POUCAS_COTACOES";
    metodoRecomendado = "MEDIA";
  } else if (cvPct.lte(LIMITE_CV_HOMOGENEA)) {
    classificacaoAmostra = "HOMOGENEA";
    metodoRecomendado = "MEDIA";
  } else {
    classificacaoAmostra = "HETEROGENEA";
    metodoRecomendado = "MEDIANA";
  }

  let limiteInferiorOutlier = ZERO;
  let limiteSuperiorOutlier = ZERO;
  let qtdOutliers = 0;

  if (qtdAtivasValidas >= 3) {
    limiteInferiorOutlier = arredondarValorFiscal(
      mediana27.times(FATOR_OUTLIER_INF)
    );
    limiteSuperiorOutlier = arredondarValorFiscal(
      mediana27.times(FATOR_OUTLIER_SUP)
    );

    for (const item of processadas) {
      if (!item.convertida.valida) {
        item.convertida.statusOutlier = "INVALIDA";
        continue;
      }
      if (!item.convertida.ativa) {
        item.convertida.statusOutlier = "EXPURGADA";
        continue;
      }
      const val = item.p27Dec as FiscalDecimal;
      if (val.gt(limiteSuperiorOutlier)) {
        item.convertida.statusOutlier = "EXCESSIVA";
        qtdOutliers += 1;
      } else if (val.lt(limiteInferiorOutlier)) {
        item.convertida.statusOutlier = "INEXEQUIVEL";
        qtdOutliers += 1;
      } else {
        item.convertida.statusOutlier = "NORMAL";
      }
    }
  }

  const metodoAplicado: "MEDIA" | "MEDIANA" | "MENOR" =
    input.metodoEscolhido === "AUTO"
      ? metodoRecomendado
      : input.metodoEscolhido;

  const precoRef =
    metodoAplicado === "MEDIA"
      ? media27
      : metodoAplicado === "MEDIANA"
        ? mediana27
        : menor27;

  const valorGlobal = arredondarValorFiscal(precoRef.times(qtdDec));
  const precoComErro = arredondarValorFiscal(
    media26Raw.times(UM.plus(tGov))
  );
  const economiaUnitaria = arredondarValorFiscal(precoComErro.minus(precoRef));
  const economiaGlobal = arredondarValorFiscal(economiaUnitaria.times(qtdDec));

  return {
    tGovDecimal: tGov.toFixed(6),
    tGovPct: fmt4(tGov.times(CEM)),
    cotacoes: processadas.map((p) => p.convertida),
    qtdAtivasValidas,
    qtdExpurgadas,
    qtdOutliers,
    media2026: fmt2(media26),
    media2027: fmt2(media27),
    mediana2027: fmt2(mediana27),
    menor2027: fmt2(menor27),
    desvioPadrao: fmt2(desvioPadrao),
    cvPct: fmt2(cvPct),
    limiteInferiorOutlier: fmt2(limiteInferiorOutlier),
    limiteSuperiorOutlier: fmt2(limiteSuperiorOutlier),
    classificacaoAmostra,
    metodoRecomendado,
    metodoAplicado,
    precoReferenciaUnitario: fmt2(precoRef),
    valorGlobalEstimado: fmt2(valorGlobal),
    quantidadeValidada: qtdDec.toString(),
    precoComErroRepasse: fmt2(precoComErro),
    economiaUnitariaAntiSobrepreco: fmt2(economiaUnitaria),
    economiaGlobalAntiSobrepreco: fmt2(economiaGlobal),
  };
}

function normalizarTextoBusca(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function deduzirOrigemLinha(
  linha: string,
  origemPadrao: OrigemCotacao
): OrigemCotacao {
  const norm = normalizarTextoBusca(linha);
  if (/\b(simples|mei|das)\b/.test(norm)) {
    return "SIMPLES_MEI";
  }
  if (/\b(2027|novo|atual)\b/.test(norm)) {
    return "JA_2027";
  }
  if (/\b(presumido|cumulativo)\b/.test(norm) || /3[,.]65/.test(norm)) {
    return "LUCRO_PRESUMIDO";
  }
  if (
    /\b(real|pncp|ata|painel)\b/.test(norm) ||
    /9[,.]25/.test(norm)
  ) {
    return "LUCRO_REAL";
  }
  return origemPadrao;
}

const PADRAO_VALOR_MONETARIO_FIM =
  /(?:R\$\s*)?(\d{1,3}(?:\.\d{3})*,\d{1,4}|\d+,\d{1,4}|\d{1,3}(?:,\d{3})*\.\d{1,4}|\d+\.\d{1,4}|\d+)\s*$/i;

/**
 * Converte linhas coladas do Excel, PNCP ou notas avulsas em cotações estruturadas.
 */
export function parseCotacoesClipboard(
  texto: string,
  origemPadrao: OrigemCotacao
): CotacaoInput[] {
  const linhas = texto.split(/\r?\n/);
  const resultado: CotacaoInput[] = [];

  for (const linhaBruta of linhas) {
    const linha = linhaBruta.trim();
    if (!linha) continue;

    // Remove delimitadores finais antes de capturar o montante monetário
    const partes = linha
      .split(/\t|;|(?:\s+[-–—|]\s+)|\s{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);

    let valorStr: string | null = null;
    let fonteTexto = "";

    if (partes.length >= 2) {
      const ultimaParte = partes[partes.length - 1];
      const matchParte = ultimaParte.match(PADRAO_VALOR_MONETARIO_FIM);
      if (matchParte) {
        valorStr = matchParte[1];
        fonteTexto = partes.slice(0, -1).join(" - ");
      }
    }

    if (!valorStr) {
      const matchLinha = linha.match(PADRAO_VALOR_MONETARIO_FIM);
      if (!matchLinha || matchLinha.index === undefined) continue;
      valorStr = matchLinha[1];
      fonteTexto = linha
        .slice(0, matchLinha.index)
        .replace(/[\t;|–—-]+$/g, "")
        .replace(/R\$\s*$/i, "")
        .trim();
    }

    const conv = tentarConverterDecimal(valorStr);
    if (!conv.presente || !conv.valido || conv.valor === null || conv.valor.lte(ZERO)) {
      continue;
    }

    const idx = resultado.length + 1;
    const fonteLimpa = fonteTexto.replace(/\s+/g, " ").trim() || `Cotação #${idx}`;
    const origem = deduzirOrigemLinha(linha, origemPadrao);

    resultado.push({
      id: `clip-${idx}-${conv.valor.toFixed(2)}`,
      fonte: fonteLimpa,
      precoInformado: fmt2(conv.valor),
      origem,
      ativa: true,
    });
  }

  return resultado;
}

const ROTULO_ORIGEM_ETP: Record<OrigemCotacao, string> = {
  LUCRO_REAL: "Lucro Real (PIS/Cofins 9,25%)",
  LUCRO_PRESUMIDO: "Lucro Presumido (PIS/Cofins 3,65%)",
  SIMPLES_MEI: "Simples Nacional / MEI (Neutro)",
  JA_2027: "Já cotado em base 2027 (Neutro)",
};

const ROTULO_METODO_ETP: Record<"MEDIA" | "MEDIANA" | "MENOR", string> = {
  MEDIA: "Média aritmética",
  MEDIANA: "Mediana",
  MENOR: "Menor preço válido",
};

function fmtBRL(valorStr: string): string {
  const conv = tentarConverterDecimal(valorStr);
  if (!conv.presente || !conv.valido || conv.valor === null) return "R$ 0,00";
  const neg = conv.valor.isNegative();
  const abs = conv.valor.abs().toFixed(2);
  const [inteiro, dec] = abs.split(".");
  const milhar = inteiro.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${neg ? "-R$ " : "R$ "}${milhar},${dec}`;
}

function fmtPctBr(valorStr: string): string {
  return `${valorStr.replace(".", ",")}%`;
}

/**
 * Gera nota técnica formal pronta para instrução processual de ETP/TR.
 */
export function gerarNotaTecnicaEtp(
  input: InputPesquisaPrecos,
  resultado: ResultadoPesquisaPrecos
): string {
  const itemDesc =
    input.descricaoItem?.trim() || PRESETS_CATEGORIA[input.categoria].rotulo;
  const cenarioTexto = input.ivaNaBaseIcmsIss
    ? "Cenário B (CBS/IBS integrando a base local de ICMS/ISS)"
    : "Cenário A (CBS/IBS calculados por fora da base local, sem cascata)";

  const expurgadas = resultado.cotacoes.filter((c) => !c.ativa && c.valida);
  const linhasExpurgo =
    expurgadas.length > 0
      ? expurgadas
          .map(
            (c) =>
              `- ${c.fonte} (2026: ${fmtBRL(c.precoInformado2026)} -> 2027: ${fmtBRL(c.preco2027Final)}): ${
                c.motivoExpurgo?.trim() ||
                "Descartada no saneamento por destoar da mediana da cesta (IN SEGES/ME nº 65/2021)."
              }`
          )
          .join("\n")
      : "- Nenhuma cotação precisou ser expurgada.";

  return [
    "NOTA TÉCNICA DE FORMAÇÃO DE PREÇO DE REFERÊNCIA (TRANSIÇÃO TRIBUTÁRIA 2026 → 2027)",
    `Objeto: ${itemDesc} | Quantidade: ${resultado.quantidadeValidada} | Categoria: ${PRESETS_CATEGORIA[input.categoria].rotulo}`,
    "",
    "1. Fundamentação Legal e Metodologia de Conversão",
    "Pesquisa de preços instruída nos termos do art. 23 da Lei nº 14.133/2021 e da IN SEGES/ME nº 65/2021, com equalização tributária para o exercício de 2027 conforme a LC nº 214/2025 (art. 472), Resolução do Senado Federal nº 61/2026, Tema 69 do STF (exclusão do ICMS/ISS da base de PIS/Cofins) e Acórdão nº 3.290/2026-TCU-Plenário.",
    `Para evitar efeito cascata sobre os preços colhidos em 2026, foi promovido o expurgo prévio do tributo local (${fmtPctBr(input.aliqIcmsIssPct)}) e de PIS/Cofins (9,25% no Lucro Real ou 3,65% no Lucro Presumido), recompondo-se a alíquota efetiva governamental de ${fmtPctBr(resultado.tGovPct)} no ${cenarioTexto}. Cotações do Simples Nacional/MEI, operações monofásicas e preços já expressos para 2027 foram mantidos neutros.`,
    "",
    "2. Análise Estatística e Saneamento da Cesta (IN SEGES/ME nº 65/2021)",
    `- Cotações válidas consideradas: ${resultado.qtdAtivasValidas} | Expurgadas: ${resultado.qtdExpurgadas}`,
    `- Média 2027: ${fmtBRL(resultado.media2027)} | Mediana 2027: ${fmtBRL(resultado.mediana2027)} | Menor preço: ${fmtBRL(resultado.menor2027)}`,
    `- Desvio Padrão Amostral: ${fmtBRL(resultado.desvioPadrao)} | Coeficiente de Variação (CV): ${fmtPctBr(resultado.cvPct)}`,
    `- Classificação da amostra: ${
      resultado.classificacaoAmostra === "HOMOGENEA"
        ? "Homogênea (CV <= 25%, recomenda-se a Média)"
        : resultado.classificacaoAmostra === "HETEROGENEA"
          ? "Heterogênea (CV > 25%, recomenda-se a Mediana)"
          : "Amostra reduzida (< 3 cotações válidas)"
    }`,
    `- Método aplicado: ${ROTULO_METODO_ETP[resultado.metodoAplicado]}`,
    "",
    "3. Registro de Saneamento (Valores Fora da Curva)",
    linhasExpurgo,
    "",
    "4. Preço Estimado de Referência e Proteção Anti-Sobrepreço",
    `- Preço Unitário de Referência (2027): ${fmtBRL(resultado.precoReferenciaUnitario)}`,
    `- Valor Global Estimado (${resultado.quantidadeValidada} un.): ${fmtBRL(resultado.valorGlobalEstimado)}`,
    `- Comparativo anti-sobrepreço: o repasse simples de ${fmtPctBr(resultado.tGovPct)} sobre a média nominal de 2026 (${fmtBRL(resultado.media2026)}) resultaria em ${fmtBRL(resultado.precoComErroRepasse)}/un.; a recomposição técnica gera economia estimada de ${fmtBRL(resultado.economiaUnitariaAntiSobrepreco)}/un. (${fmtBRL(resultado.economiaGlobalAntiSobrepreco)} no global).`,
  ].join("\n");
}

/**
 * Gera tabela TSV (separada por TAB) para colagem direta no Excel ou LibreOffice Calc.
 */
export function gerarTabelaTsvPlanilha(
  input: InputPesquisaPrecos,
  resultado: ResultadoPesquisaPrecos
): string {
  const cabecalho = [
    "Fonte",
    "Origem Fiscal",
    "Preço 2026 (R$)",
    "Preço 2027 Cen. A (R$)",
    "Preço 2027 Cen. B (R$)",
    "Preço 2027 Aplicado (R$)",
    "Variação (%)",
    "Situação",
    "Justificativa",
  ].join("\t");

  const linhas = resultado.cotacoes.map((c) => {
    const situacao = !c.valida
      ? "Inválida"
      : !c.ativa
        ? "Expurgada"
        : c.statusOutlier === "EXCESSIVA"
          ? "Excessiva (>130% mediana)"
          : c.statusOutlier === "INEXEQUIVEL"
            ? "Inexequível (<70% mediana)"
            : "Válida";

    return [
      c.fonte,
      ROTULO_ORIGEM_ETP[c.origem],
      c.precoInformado2026.replace(".", ","),
      c.preco2027CenarioA.replace(".", ","),
      c.preco2027CenarioB.replace(".", ","),
      c.preco2027Final.replace(".", ","),
      c.variacaoPct.replace(".", ","),
      situacao,
      c.motivoExpurgo?.trim() || "",
    ].join("\t");
  });

  const resumo = [
    `RESUMO (${ROTULO_METODO_ETP[resultado.metodoAplicado]})`,
    `Item: ${input.descricaoItem?.trim() || PRESETS_CATEGORIA[input.categoria].rotulo}`,
    `Média 2026: ${resultado.media2026.replace(".", ",")}`,
    `Média 2027: ${resultado.media2027.replace(".", ",")}`,
    `Mediana 2027: ${resultado.mediana2027.replace(".", ",")}`,
    `Ref. Unitária: ${resultado.precoReferenciaUnitario.replace(".", ",")}`,
    `CV: ${resultado.cvPct.replace(".", ",")}%`,
    `Qtd: ${resultado.quantidadeValidada}`,
    `Global: ${resultado.valorGlobalEstimado.replace(".", ",")}`,
  ].join("\t");

  return [cabecalho, ...linhas, resumo].join("\n");
}
