import {
  arredondarValorFiscal,
  CEM,
  d,
  DecimalFiscal,
  fmt2,
  tentarConverterDecimal,
  ZERO,
  type FiscalDecimal,
} from "./arredondamento";

export type StatusDiagnosticoLance =
  | "LANCE_ACEITAVEL"
  | "REDUTOR_ESQUECIDO_DECLARADO"
  | "ALIQUOTA_ACIMA_LEGAL"
  | "PROVAVEL_CENARIO_B"
  | "INDICIO_REDUTOR_ESQUECIDO"
  | "ACIMA_DO_IMPOSTO_CHEIO"
  | "DIVERGENCIA_INTERMEDIARIA"
  | "VALOR_MICRO_INCONCLUSIVO";

export interface InputDiagnosticoLance {
  valorLiquidoBase: string;
  subtotalBaseLocal: string;
  precoJusto: string;
  precoCenarioB: string;
  precoSemRedutor: string;
  ivaJusto: string;
  ivaCheio: string;
  aliquotaEfetivaPct: string;
  aliquotaCheiaPct: string;
  lanceProposto: string;
  aliquotaDeclaradaPct?: string | null;
  elegivelRedutorGov: boolean;
  recolheCbsIbsPorFora: boolean;
  ivaNaBaseAtivo: boolean;
}

export interface CoordenadasReguaLance {
  posJusto: number;
  posCenarioB: number | null;
  posCheio: number;
  posLance: number;
  mostrarRegua: boolean;
}

export interface ResultadoDiagnosticoLance {
  status: StatusDiagnosticoLance;
  precoTeto: string;
  diferencaReais: string;
  diferencaPct: string;
  abaixoDoTeto: boolean;
  excessoAlemCheio: string;
  ivaImplicito: string | null;
  aliquotaImplicitaPct: string | null;
  aliquotaDeclaradaPct: string | null;
  certezaPorDeclaracao: boolean;
  toleranciaJusto: string;
  toleranciaCenarioB: string;
  toleranciaCheio: string;
  regua: CoordenadasReguaLance;
}

const DOIS_CENTAVOS = d("0.02");
const QUATRO_CENTAVOS = d("0.04");
const DEZ_CENTAVOS = d("0.10");
const FATOR_TOL_ESCALA = d("0.0015");
const FATOR_TOL_DIST = d("0.30");
const TOL_ALIQ_CHEIA = d("0.15");
const TOL_ALIQ_EFETIVA = d("0.05");

const r2 = (v: FiscalDecimal): FiscalDecimal => arredondarValorFiscal(v);

function clampDecimal(
  valor: FiscalDecimal,
  min: FiscalDecimal,
  max: FiscalDecimal
): FiscalDecimal {
  if (valor.lt(min)) return min;
  if (valor.gt(max)) return max;
  return valor;
}

function calcularTolerancia(
  marco: FiscalDecimal,
  dist: FiscalDecimal
): FiscalDecimal {
  const porEscala = r2(marco.abs().times(FATOR_TOL_ESCALA));
  if (dist.lte(ZERO)) {
    return DecimalFiscal.max(DOIS_CENTAVOS, porEscala);
  }
  const porDist = r2(dist.abs().times(FATOR_TOL_DIST));
  return DecimalFiscal.max(
    DOIS_CENTAVOS,
    DecimalFiscal.min(porEscala, porDist)
  );
}

function calcularRegua(params: {
  pJusto: FiscalDecimal;
  pCenB: FiscalDecimal;
  pCheio: FiscalDecimal;
  lance: FiscalDecimal;
  gapAB: FiscalDecimal;
  gapCheio: FiscalDecimal;
  elegivelRedutorGov: boolean;
  recolheCbsIbsPorFora: boolean;
}): CoordenadasReguaLance {
  const {
    pJusto,
    pCenB,
    pCheio,
    lance,
    gapAB,
    gapCheio,
    elegivelRedutorGov,
    recolheCbsIbsPorFora,
  } = params;

  const mostrarRegua =
    recolheCbsIbsPorFora && elegivelRedutorGov && gapCheio.gte(DEZ_CENTAVOS);

  let posCenarioB: number | null = null;
  if (gapAB.gte(QUATRO_CENTAVOS) && gapCheio.gt(ZERO)) {
    const rawB = d("20").plus(
      pCenB.minus(pJusto).div(gapCheio).times(d("58"))
    );
    posCenarioB = r2(clampDecimal(rawB, d("26"), d("72"))).toNumber();
  }

  let posLanceDec: FiscalDecimal;
  if (gapCheio.lte(ZERO)) {
    posLanceDec = lance.lt(pJusto)
      ? d("12")
      : lance.gt(pJusto)
        ? d("85")
        : d("20");
  } else if (lance.lt(pJusto)) {
    const ratio = clampDecimal(
      pJusto.minus(lance).div(gapCheio),
      ZERO,
      d("1")
    );
    posLanceDec = clampDecimal(
      d("18").minus(ratio.times(d("14"))),
      d("4"),
      d("18")
    );
  } else if (lance.lte(pCheio)) {
    posLanceDec = clampDecimal(
      d("20").plus(lance.minus(pJusto).div(gapCheio).times(d("58"))),
      d("20"),
      d("78")
    );
  } else {
    const ratio = clampDecimal(
      lance.minus(pCheio).div(gapCheio),
      ZERO,
      d("1")
    );
    posLanceDec = clampDecimal(
      d("80").plus(ratio.times(d("16"))),
      d("80"),
      d("96")
    );
  }

  return {
    posJusto: 20,
    posCenarioB,
    posCheio: 78,
    posLance: r2(posLanceDec).toNumber(),
    mostrarRegua,
  };
}

export function diagnosticarLanceConsulta(
  input: InputDiagnosticoLance
): ResultadoDiagnosticoLance {
  const base = d(input.valorLiquidoBase);
  const subtotalLocal = d(input.subtotalBaseLocal);
  const pJusto = d(input.precoJusto);
  const pCenB = d(input.precoCenarioB);
  const pCheio = d(input.precoSemRedutor);
  const lance = d(input.lanceProposto);
  const aliqEfetiva = d(input.aliquotaEfetivaPct);
  const aliqCheia = d(input.aliquotaCheiaPct);

  const pTeto = input.ivaNaBaseAtivo ? pCenB : pJusto;
  const diferenca = r2(lance.minus(pTeto));
  const diferencaPct = pTeto.gt(ZERO)
    ? r2(diferenca.div(pTeto).times(CEM))
    : ZERO;
  const abaixoDoTeto = lance.lt(pTeto.minus(DOIS_CENTAVOS));
  const excessoAlemCheio = DecimalFiscal.max(ZERO, r2(lance.minus(pCheio)));

  const calcularIvaImplicito = input.recolheCbsIbsPorFora && base.gt(ZERO);
  const ivaImplicitoDec = calcularIvaImplicito
    ? r2(lance.minus(subtotalLocal))
    : null;
  const aliqImplicitaDec =
    ivaImplicitoDec !== null ? r2(ivaImplicitoDec.div(base).times(CEM)) : null;

  const decConv = tentarConverterDecimal(input.aliquotaDeclaradaPct);
  const aliqDec =
    decConv.presente && decConv.valido && decConv.valor && decConv.valor.gt(ZERO)
      ? decConv.valor
      : null;

  const gapAB = pCenB.minus(pJusto).abs();
  const gapBC = pCheio.minus(pCenB).abs();
  const gapCheio = pCheio.minus(pJusto);
  const temDiferencialRedutor =
    input.elegivelRedutorGov && aliqCheia.gt(aliqEfetiva);

  const distJusto = input.ivaNaBaseAtivo
    ? gapBC
    : gapAB.gte(QUATRO_CENTAVOS)
      ? gapAB
      : gapCheio.abs();
  const distB =
    temDiferencialRedutor && gapBC.gt(ZERO)
      ? DecimalFiscal.min(gapAB, gapBC)
      : gapAB;
  const distCheio =
    gapAB.gte(QUATRO_CENTAVOS) && gapBC.gt(ZERO) ? gapBC : gapCheio.abs();

  const tolJusto = calcularTolerancia(pTeto, distJusto);
  const tolB = calcularTolerancia(pCenB, distB);
  const tolCheio = calcularTolerancia(pCheio, distCheio);

  const regua = calcularRegua({
    pJusto,
    pCenB,
    pCheio,
    lance,
    gapAB,
    gapCheio,
    elegivelRedutorGov: temDiferencialRedutor,
    recolheCbsIbsPorFora: input.recolheCbsIbsPorFora,
  });

  let status: StatusDiagnosticoLance;
  let certezaPorDeclaracao = false;

  // 1. Alíquota declarada na proposta (certeza documental)
  if (input.recolheCbsIbsPorFora && aliqDec !== null) {
    if (
      temDiferencialRedutor &&
      aliqDec.minus(aliqCheia).abs().lte(TOL_ALIQ_CHEIA)
    ) {
      status = "REDUTOR_ESQUECIDO_DECLARADO";
      certezaPorDeclaracao = true;
    } else if (aliqDec.gt(aliqEfetiva.plus(TOL_ALIQ_EFETIVA))) {
      status = "ALIQUOTA_ACIMA_LEGAL";
      certezaPorDeclaracao = true;
    } else {
      status = classificarPorPreco({
        input,
        temDiferencialRedutor,
        lance,
        pTeto,
        pCenB,
        pCheio,
        gapAB,
        gapCheio,
        tolJusto,
        tolB,
        tolCheio,
      });
    }
  } else {
    status = classificarPorPreco({
      input,
      temDiferencialRedutor,
      lance,
      pTeto,
      pCenB,
      pCheio,
      gapAB,
      gapCheio,
      tolJusto,
      tolB,
      tolCheio,
    });
  }

  return {
    status,
    precoTeto: fmt2(pTeto),
    diferencaReais: fmt2(diferenca),
    diferencaPct: fmt2(diferencaPct),
    abaixoDoTeto,
    excessoAlemCheio: fmt2(excessoAlemCheio),
    ivaImplicito: ivaImplicitoDec !== null ? fmt2(ivaImplicitoDec) : null,
    aliquotaImplicitaPct:
      aliqImplicitaDec !== null ? fmt2(aliqImplicitaDec) : null,
    aliquotaDeclaradaPct: aliqDec !== null ? fmt2(aliqDec) : null,
    certezaPorDeclaracao,
    toleranciaJusto: fmt2(tolJusto),
    toleranciaCenarioB: fmt2(tolB),
    toleranciaCheio: fmt2(tolCheio),
    regua,
  };
}

function classificarPorPreco(params: {
  input: InputDiagnosticoLance;
  temDiferencialRedutor: boolean;
  lance: FiscalDecimal;
  pTeto: FiscalDecimal;
  pCenB: FiscalDecimal;
  pCheio: FiscalDecimal;
  gapAB: FiscalDecimal;
  gapCheio: FiscalDecimal;
  tolJusto: FiscalDecimal;
  tolB: FiscalDecimal;
  tolCheio: FiscalDecimal;
}): StatusDiagnosticoLance {
  const {
    input,
    temDiferencialRedutor,
    lance,
    pTeto,
    pCenB,
    pCheio,
    gapAB,
    gapCheio,
    tolJusto,
    tolB,
    tolCheio,
  } = params;

  // 2. Simples Nacional / MEI (DAS)
  if (!input.recolheCbsIbsPorFora) {
    const tolDas = DecimalFiscal.max(
      DOIS_CENTAVOS,
      r2(pTeto.abs().times(FATOR_TOL_ESCALA))
    );
    return lance.lte(pTeto.plus(tolDas))
      ? "LANCE_ACEITAVEL"
      : "DIVERGENCIA_INTERMEDIARIA";
  }

  // 3. Trava Micro-Valor
  if (temDiferencialRedutor && gapCheio.lt(DEZ_CENTAVOS)) {
    return lance.lte(pTeto.plus(DOIS_CENTAVOS))
      ? "LANCE_ACEITAVEL"
      : "VALOR_MICRO_INCONCLUSIVO";
  }

  // 4. Classificação por proximidade escala-invariante
  if (lance.lte(pTeto.plus(tolJusto))) {
    return "LANCE_ACEITAVEL";
  }
  if (
    !input.ivaNaBaseAtivo &&
    gapAB.gte(QUATRO_CENTAVOS) &&
    lance.minus(pCenB).abs().lte(tolB)
  ) {
    return "PROVAVEL_CENARIO_B";
  }
  if (
    temDiferencialRedutor &&
    lance.minus(pCheio).abs().lte(tolCheio)
  ) {
    return "INDICIO_REDUTOR_ESQUECIDO";
  }
  if (temDiferencialRedutor && lance.gt(pCheio.plus(tolCheio))) {
    return "ACIMA_DO_IMPOSTO_CHEIO";
  }
  return "DIVERGENCIA_INTERMEDIARIA";
}

export interface ParamsMensagemChatConsulta {
  diagnostico: ResultadoDiagnosticoLance;
  anoFiscal: number;
  uf: string;
  refCodigo: string;
  regimeTxt: string;
  elegivelRedutorGov: boolean;
  valorBaseFmt: string;
  icmsAliqFmt: string;
  aliqEfetivaFmt: string;
  aliqCheiaFmt: string;
  lanceFmt: string;
  precoTetoFmt: string;
  precoCheioFmt: string;
  ivaJustoFmt: string;
  ivaImplicitoFmt: string | null;
  excessoAlemCheioFmt: string;
  diferencaAbsFmt: string;
  diferencaPctFmt: string;
  ivaNaBaseAtivo: boolean;
}

export function gerarMensagemChatConsulta(
  p: ParamsMensagemChatConsulta
): string {
  const { diagnostico } = p;
  const cabecalho = `Análise do lance de ${p.lanceFmt} (${p.anoFiscal}/${p.uf}, ${p.refCodigo}, ${p.regimeTxt}, base ${p.valorBaseFmt}, ICMS/ISS ${p.icmsAliqFmt}, CBS/IBS legal ${p.aliqEfetivaFmt})`;

  switch (diagnostico.status) {
    case "LANCE_ACEITAVEL":
      return diagnostico.abaixoDoTeto
        ? `${cabecalho}: lance aceitável, ${p.diferencaAbsFmt} (${p.diferencaPctFmt}) abaixo do teto de referência de ${p.precoTetoFmt}. Pode prosseguir com a aceitação.`
        : `${cabecalho}: lance aderente ao preço justo de referência de ${p.precoTetoFmt}. Pode prosseguir com a aceitação.`;

    case "REDUTOR_ESQUECIDO_DECLARADO":
      return `${cabecalho}: a proposta declarou alíquota de CBS/IBS de ${diagnostico.aliquotaDeclaradaPct?.replace(".", ",")}% (alíquota cheia ${p.aliqCheiaFmt}), deixando de aplicar o desconto governamental de 39,7% (LC nº 214/2025, art. 472, e Resolução do Senado nº 61/2026). Solicitamos a readequação do lance de ${p.lanceFmt} para ${p.precoTetoFmt} (CBS/IBS efetivo de ${p.aliqEfetivaFmt}).`;

    case "ALIQUOTA_ACIMA_LEGAL":
      return `${cabecalho}: a proposta declarou CBS/IBS de ${diagnostico.aliquotaDeclaradaPct?.replace(".", ",")}%, acima da alíquota legal efetiva de ${p.aliqEfetivaFmt}. Solicitamos o ajuste da composição tributária e do lance de ${p.lanceFmt} para o teto de ${p.precoTetoFmt}.`;

    case "PROVAVEL_CENARIO_B":
      return `${cabecalho}: o valor proposto coincide com o Cenário B (inclusão de CBS/IBS na base do ICMS/ISS), ficando ${p.diferencaAbsFmt} (${p.diferencaPctFmt}) acima do Cenário A (${p.precoTetoFmt}). Solicitamos confirmar a composição e ajustar o lance para ${p.precoTetoFmt} (sem IVA na base do ICMS/ISS).`;

    case "INDICIO_REDUTOR_ESQUECIDO": {
      const prova =
        p.ivaImplicitoFmt && diagnostico.aliquotaImplicitaPct
          ? ` O imposto implícito no lance é de ${p.ivaImplicitoFmt} (${diagnostico.aliquotaImplicitaPct.replace(".", ",")}%), frente ao devido de ${p.ivaJustoFmt} (${p.aliqEfetivaFmt}).`
          : "";
      return `${cabecalho}: forte indício de não aplicação do desconto governamental de 39,7% (LC nº 214/2025, art. 472), pois o lance coincide com o preço de mercado sem desconto (${p.precoCheioFmt}).${prova} Solicitamos readequação do lance de ${p.lanceFmt} para ${p.precoTetoFmt}.`;
    }

    case "ACIMA_DO_IMPOSTO_CHEIO":
      return `${cabecalho}: o lance de ${p.lanceFmt} supera em ${p.excessoAlemCheioFmt} até o preço sem desconto governamental (${p.precoCheioFmt}), ficando ${p.diferencaAbsFmt} (${p.diferencaPctFmt}) acima do teto legal de ${p.precoTetoFmt}. Solicitamos negociação e planilha de custos para readequação ao teto.`;

    case "VALOR_MICRO_INCONCLUSIVO":
      return `${cabecalho}: pelo valor unitário reduzido, a diferença entre o preço com e sem desconto de 39,7% é inferior a R$ 0,10, impedindo confirmar a causa apenas pelo total. Solicitamos informar a alíquota de CBS/IBS aplicada na proposta (legal: ${p.aliqEfetivaFmt}) e adequar ao teto de ${p.precoTetoFmt}.`;

    case "DIVERGENCIA_INTERMEDIARIA":
    default: {
      const cenarioTxt = p.ivaNaBaseAtivo ? "Cenário B" : "Cenário A";
      return `${cabecalho}: lance ${p.diferencaAbsFmt} (${p.diferencaPctFmt}) acima do teto de referência de ${p.precoTetoFmt} (${cenarioTxt}). Solicitamos a composição de preços e tributos para esclarecimento ou readequação.`;
    }
  }
}
