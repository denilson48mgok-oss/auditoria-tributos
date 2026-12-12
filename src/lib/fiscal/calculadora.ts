import parametrosFiscaisJson from "../../../config/parametros_fiscais.json";
import type {
  CodigoAlerta,
  ConfigSessaoAuditoria,
  ConfiguracaoFiscalSistema,
  DemonstrativoCompraGov,
  InputCalculoItem,
  ParametrosAnoFiscal,
  Projecao2026Para2027,
  ResultadoAuditoriaItem,
  ResultadoCenarioCalculo,
} from "../../types/auditoria";
import {
  CEM,
  UM,
  ZERO,
  arredondarAliquotaPublicada,
  arredondarValorFiscal,
  d,
  fmt2,
  fmt4,
  tentarConverterDecimal,
  type FiscalDecimal,
} from "./arredondamento";
import {
  calcularBaseUnificada,
  calcularProjecao2026Para2027,
  expurgarPrecoReferencia2026,
} from "./base-calculo";
import { gerarMemoriaCalculo } from "./memoria-calculo";

export const PARAMETROS_FISCAIS: ConfiguracaoFiscalSistema =
  parametrosFiscaisJson as ConfiguracaoFiscalSistema;

const TOLERANCIA_PADRAO_REAIS = d("0.01");
const TOLERANCIA_ALIQUOTA_DECLARADA_PP = d("0.05");

interface AliquotasEfetivasCalculadas {
  aliqCbsSemRed: FiscalDecimal;
  aliqIbsUfSemRed: FiscalDecimal;
  aliqIbsMunSemRed: FiscalDecimal;
  aliqCbsEfet: FiscalDecimal;
  aliqIbsUfEfet: FiscalDecimal;
  aliqIbsMunEfet: FiscalDecimal;
}

interface ElegibilidadeRedutor {
  aplicaRedutorGov: boolean;
  motivoBloqueioRedutor: string | null;
}

interface ValidacaoEntradaResultado {
  valido: boolean;
  erros: string[];
  quantidade: FiscalDecimal;
  valorLiquidoBase: FiscalDecimal | null;
  freteEncargos: FiscalDecimal;
  impostoSeletivo: FiscalDecimal;
  descontoIncondicional: FiscalDecimal;
  ipi: FiscalDecimal;
  precoFinalProposto: FiscalDecimal | null;
  aliquotaIcmsIssNominal: FiscalDecimal;
  aliquotaDeclaradaCbsIbsPct: FiscalDecimal | null;
  aliquotaDasSimplesPct: FiscalDecimal | null;
  reducaoSetorialPct: FiscalDecimal | null;
  precoReferencia2026: FiscalDecimal | null;
  pisCofins2026Pct: FiscalDecimal | null;
  toleranciaReais: FiscalDecimal;
}

export function obterAliquotaIcmsUf(uf: string): string {
  const encontrada = PARAMETROS_FISCAIS.ufs.find(
    (item) => item.uf.toUpperCase() === uf.trim().toUpperCase()
  );
  return encontrada ? encontrada.icmsInternoPct : PARAMETROS_FISCAIS.icmsPadraoPct;
}

export function criarConfigSessaoPadrao(
  overrides?: Partial<ConfigSessaoAuditoria>
): ConfigSessaoAuditoria {
  const uf = overrides?.uf ?? PARAMETROS_FISCAIS.ufPadrao;
  const icmsUf = obterAliquotaIcmsUf(uf);

  return {
    anoFiscal: overrides?.anoFiscal ?? PARAMETROS_FISCAIS.anoPadrao,
    uf,
    icmsPct: overrides?.icmsPct ?? icmsUf,
    issPct: overrides?.issPct ?? PARAMETROS_FISCAIS.issPadraoPct,
    toleranciaReais:
      overrides?.toleranciaReais ?? PARAMETROS_FISCAIS.toleranciaPadraoReais,
    ivaNaBaseIcmsIss:
      overrides?.ivaNaBaseIcmsIss ?? PARAMETROS_FISCAIS.ivaNaBaseIcmsIssPadrao,
    overrideCronograma: overrides?.overrideCronograma,
  };
}

export function resolverParametrosAno(
  config: ConfigSessaoAuditoria
): ParametrosAnoFiscal | null {
  const baseAno = PARAMETROS_FISCAIS.cronograma[String(config.anoFiscal)];
  if (!baseAno) {
    return null;
  }
  if (!config.overrideCronograma) {
    return baseAno;
  }
  return {
    ano: config.overrideCronograma.ano ?? baseAno.ano,
    cbsReferenciaPct:
      config.overrideCronograma.cbsReferenciaPct ?? baseAno.cbsReferenciaPct,
    ibsUfReferenciaPct:
      config.overrideCronograma.ibsUfReferenciaPct ?? baseAno.ibsUfReferenciaPct,
    ibsMunReferenciaPct:
      config.overrideCronograma.ibsMunReferenciaPct ?? baseAno.ibsMunReferenciaPct,
    redutorComprasGovPct:
      config.overrideCronograma.redutorComprasGovPct ?? baseAno.redutorComprasGovPct,
    fatorTransicaoIcmsIss:
      config.overrideCronograma.fatorTransicaoIcmsIss ?? baseAno.fatorTransicaoIcmsIss,
    pisCofinsExtinto:
      config.overrideCronograma.pisCofinsExtinto ?? baseAno.pisCofinsExtinto,
  };
}

export function avaliarElegibilidadeRedutorGov(
  input: InputCalculoItem
): ElegibilidadeRedutor {
  const motivos: string[] = [];
  const ehMonofasico =
    input.monofasico ?? Boolean(input.opcaoClassificacao?.aliquotaUniformeMonofasica);

  if (input.dispensaPresencial === true) {
    motivos.push("Art. 472, I — Dispensa presencial");
  }
  if (ehMonofasico) {
    motivos.push("Art. 472, II — Alíquota uniforme/monofásica");
  }
  if (input.recolheCbsIbsPorFora === false) {
    motivos.push("Art. 472, III — Simples Nacional (DAS) / MEI");
  }

  const aplicaRedutorGov =
    input.recolheCbsIbsPorFora === true &&
    input.dispensaPresencial === false &&
    !ehMonofasico;

  return {
    aplicaRedutorGov,
    motivoBloqueioRedutor: motivos.length > 0 ? motivos.join("; ") : null,
  };
}

function calcularAliquotasEfetivas(
  input: InputCalculoItem,
  paramsAno: ParametrosAnoFiscal,
  aplicaRedutorGov: boolean,
  forcarRedutorGovPct?: FiscalDecimal,
  forcarPorFora?: boolean
): AliquotasEfetivasCalculadas {
  const porFora = forcarPorFora ?? input.recolheCbsIbsPorFora;
  const opcao = input.opcaoClassificacao;

  const pCbs =
    opcao?.aliquotaFixaCbsPct && opcao.aliquotaFixaCbsPct.trim().length > 0
      ? d(opcao.aliquotaFixaCbsPct)
      : d(paramsAno.cbsReferenciaPct);
  const pIbsUf =
    opcao?.aliquotaFixaIbsUfPct && opcao.aliquotaFixaIbsUfPct.trim().length > 0
      ? d(opcao.aliquotaFixaIbsUfPct)
      : d(paramsAno.ibsUfReferenciaPct);
  const pIbsMun =
    opcao?.aliquotaFixaIbsMunPct && opcao.aliquotaFixaIbsMunPct.trim().length > 0
      ? d(opcao.aliquotaFixaIbsMunPct)
      : d(paramsAno.ibsMunReferenciaPct);

  const redManualConv = tentarConverterDecimal(input.reducaoSetorialPct);
  const redManual =
    redManualConv.presente && redManualConv.valido && redManualConv.valor
      ? redManualConv.valor
      : null;

  const rSetCbs =
    redManual ??
    (opcao?.reducaoCbsPct && opcao.reducaoCbsPct.trim().length > 0
      ? d(opcao.reducaoCbsPct)
      : ZERO);
  const rSetIbs =
    redManual ??
    (opcao?.reducaoIbsPct && opcao.reducaoIbsPct.trim().length > 0
      ? d(opcao.reducaoIbsPct)
      : ZERO);

  if (!porFora) {
    return {
      aliqCbsSemRed: ZERO,
      aliqIbsUfSemRed: ZERO,
      aliqIbsMunSemRed: ZERO,
      aliqCbsEfet: ZERO,
      aliqIbsUfEfet: ZERO,
      aliqIbsMunEfet: ZERO,
    };
  }

  const fatorSetorialCbs = UM.minus(rSetCbs.div(CEM));
  const fatorSetorialIbs = UM.minus(rSetIbs.div(CEM));

  const aliqCbsSemRed = arredondarAliquotaPublicada(pCbs.times(fatorSetorialCbs));
  const aliqIbsUfSemRed = arredondarAliquotaPublicada(pIbsUf.times(fatorSetorialIbs));
  const aliqIbsMunSemRed = arredondarAliquotaPublicada(pIbsMun.times(fatorSetorialIbs));

  const redutorGovPct =
    forcarRedutorGovPct !== undefined
      ? forcarRedutorGovPct
      : aplicaRedutorGov
        ? d(paramsAno.redutorComprasGovPct)
        : ZERO;

  const fatorGov = UM.minus(redutorGovPct.div(CEM));

  const aliqCbsEfet = arredondarAliquotaPublicada(
    pCbs.times(fatorSetorialCbs).times(fatorGov)
  );
  const aliqIbsUfEfet = arredondarAliquotaPublicada(
    pIbsUf.times(fatorSetorialIbs).times(fatorGov)
  );
  const aliqIbsMunEfet = arredondarAliquotaPublicada(
    pIbsMun.times(fatorSetorialIbs).times(fatorGov)
  );

  return {
    aliqCbsSemRed,
    aliqIbsUfSemRed,
    aliqIbsMunSemRed,
    aliqCbsEfet,
    aliqIbsUfEfet,
    aliqIbsMunEfet,
  };
}

function validarEntradas(
  input: InputCalculoItem,
  config: ConfigSessaoAuditoria,
  paramsAno: ParametrosAnoFiscal | null
): ValidacaoEntradaResultado {
  const erros: string[] = [];

  if (!paramsAno) {
    erros.push(`Ano fiscal "${config.anoFiscal}" não configurado no cronograma.`);
  }

  const qtdConv = tentarConverterDecimal(input.quantidade);
  if (!qtdConv.presente || !qtdConv.valido || !qtdConv.valor || qtdConv.valor.lte(ZERO)) {
    erros.push("Quantidade deve ser numérica e maior que zero.");
  }

  const vLiqConv = tentarConverterDecimal(input.valorLiquidoBase);
  if (vLiqConv.presente && (!vLiqConv.valido || (vLiqConv.valor && vLiqConv.valor.lt(ZERO)))) {
    erros.push("Valor líquido base inválido ou negativo.");
  }

  const pPropConv = tentarConverterDecimal(input.precoFinalProposto);
  if (
    pPropConv.presente &&
    (!pPropConv.valido || (pPropConv.valor && pPropConv.valor.lte(ZERO)))
  ) {
    erros.push("Preço final proposto deve ser numérico e maior que zero.");
  }

  const ref2026Conv = tentarConverterDecimal(input.precoReferencia2026);
  if (
    ref2026Conv.presente &&
    (!ref2026Conv.valido || (ref2026Conv.valor && ref2026Conv.valor.lte(ZERO)))
  ) {
    erros.push("Preço de referência 2026 deve ser numérico e maior que zero.");
  }

  if (!vLiqConv.presente && !pPropConv.presente && !ref2026Conv.presente) {
    erros.push(
      "Informe ao menos o valor líquido base, o preço final proposto ou o preço de referência 2026."
    );
  }

  const freteConv = tentarConverterDecimal(input.freteEncargos);
  if (freteConv.presente && (!freteConv.valido || (freteConv.valor && freteConv.valor.lt(ZERO)))) {
    erros.push("Frete/encargos inválido ou negativo.");
  }

  const isConv = tentarConverterDecimal(input.impostoSeletivo);
  if (isConv.presente && (!isConv.valido || (isConv.valor && isConv.valor.lt(ZERO)))) {
    erros.push("Imposto Seletivo inválido ou negativo.");
  }

  const descConv = tentarConverterDecimal(input.descontoIncondicional);
  if (descConv.presente && (!descConv.valido || (descConv.valor && descConv.valor.lt(ZERO)))) {
    erros.push("Desconto incondicional inválido ou negativo.");
  }

  const ipiConv = tentarConverterDecimal(input.ipi);
  if (ipiConv.presente && (!ipiConv.valido || (ipiConv.valor && ipiConv.valor.lt(ZERO)))) {
    erros.push("IPI inválido ou negativo.");
  }

  const icmsIssOverrideConv = tentarConverterDecimal(input.aliquotaIcmsIssPct);
  const icmsIssSessaoConv = tentarConverterDecimal(
    input.tipoOperacao === "BEM" ? config.icmsPct : config.issPct
  );
  if (icmsIssOverrideConv.presente && !icmsIssOverrideConv.valido) {
    erros.push("Alíquota de ICMS/ISS informada no item é inválida.");
  }
  if (!icmsIssSessaoConv.presente || !icmsIssSessaoConv.valido) {
    erros.push("Alíquota de ICMS/ISS da sessão é inválida.");
  }

  const aliqIcmsIssNominal =
    icmsIssOverrideConv.presente && icmsIssOverrideConv.valido && icmsIssOverrideConv.valor
      ? icmsIssOverrideConv.valor
      : icmsIssSessaoConv.valor ?? ZERO;

  if (aliqIcmsIssNominal.lt(ZERO) || aliqIcmsIssNominal.gte(CEM)) {
    erros.push("Alíquota de ICMS/ISS deve estar entre 0% e 99,99%.");
  }

  const declConv = tentarConverterDecimal(input.aliquotaDeclaradaCbsIbsPct);
  if (declConv.presente && (!declConv.valido || (declConv.valor && declConv.valor.lt(ZERO)))) {
    erros.push("Alíquota declarada de CBS/IBS inválida ou negativa.");
  }

  const redSetConv = tentarConverterDecimal(input.reducaoSetorialPct);
  if (
    redSetConv.presente &&
    (!redSetConv.valido ||
      !redSetConv.valor ||
      redSetConv.valor.lt(ZERO) ||
      redSetConv.valor.gt(CEM))
  ) {
    erros.push("Redução setorial deve estar entre 0% e 100%.");
  }

  const dasConv = tentarConverterDecimal(input.aliquotaDasSimplesPct);
  if (
    dasConv.presente &&
    (!dasConv.valido ||
      (dasConv.valor && (dasConv.valor.lt(ZERO) || dasConv.valor.gte(CEM))))
  ) {
    erros.push("Alíquota DAS do Simples Nacional deve estar entre 0% e 99,99%.");
  }

  const pisCofinsConv = tentarConverterDecimal(input.pisCofins2026Pct);
  if (
    pisCofinsConv.presente &&
    (!pisCofinsConv.valido ||
      (pisCofinsConv.valor && (pisCofinsConv.valor.lt(ZERO) || pisCofinsConv.valor.gte(CEM))))
  ) {
    erros.push("Alíquota PIS/COFINS 2026 inválida.");
  }

  if (ref2026Conv.presente && ref2026Conv.valido) {
    const pisDefault =
      pisCofinsConv.presente && pisCofinsConv.valor
        ? pisCofinsConv.valor
        : input.tipoOperacao === "BEM"
          ? d("9.25")
          : d("3.65");
    if (pisDefault.plus(aliqIcmsIssNominal).gte(CEM)) {
      erros.push("Soma de PIS/COFINS 2026 e ICMS/ISS não pode ser >= 100%.");
    }
  }

  const tolConv = tentarConverterDecimal(config.toleranciaReais);
  if (tolConv.presente && (!tolConv.valido || (tolConv.valor && tolConv.valor.lt(ZERO)))) {
    erros.push("Tolerância em reais inválida ou negativa.");
  }

  if (paramsAno) {
    const fatorTrans = d(paramsAno.fatorTransicaoIcmsIss);
    const tIn = aliqIcmsIssNominal.div(CEM).times(fatorTrans);
    if (tIn.gte(UM) || tIn.lt(ZERO)) {
      erros.push("Fator de transição multiplicado pela alíquota ICMS/ISS resulta em carga >= 100% ou < 0%.");
    }
  }

  return {
    valido: erros.length === 0,
    erros,
    quantidade: qtdConv.valor ?? UM,
    valorLiquidoBase: vLiqConv.valor,
    freteEncargos: freteConv.valor ?? ZERO,
    impostoSeletivo: isConv.valor ?? ZERO,
    descontoIncondicional: descConv.valor ?? ZERO,
    ipi: ipiConv.valor ?? ZERO,
    precoFinalProposto: pPropConv.valor,
    aliquotaIcmsIssNominal: aliqIcmsIssNominal,
    aliquotaDeclaradaCbsIbsPct: declConv.valor,
    aliquotaDasSimplesPct: dasConv.valor,
    reducaoSetorialPct: redSetConv.valor,
    precoReferencia2026: ref2026Conv.valor,
    pisCofins2026Pct: pisCofinsConv.valor,
    toleranciaReais: tolConv.valor ?? TOLERANCIA_PADRAO_REAIS,
  };
}

interface ParamsCalculoCenario {
  vLiq: FiscalDecimal;
  quantidade: FiscalDecimal;
  ivaNaBaseIcmsIss: boolean;
  modoEngenhariaReversa: boolean;
  recolheCbsIbsPorFora: boolean;
  aliquotas: AliquotasEfetivasCalculadas;
  aliqIcmsIssNominal: FiscalDecimal;
  fatorTransicaoIcmsIss: FiscalDecimal;
  aliquotaDasSimplesPct: FiscalDecimal | null;
  precoFinalProposto: FiscalDecimal | null;
}

function calcularCenario(params: ParamsCalculoCenario): ResultadoCenarioCalculo {
  const {
    vLiq,
    quantidade,
    ivaNaBaseIcmsIss,
    modoEngenhariaReversa,
    recolheCbsIbsPorFora,
    aliquotas,
    aliqIcmsIssNominal,
    fatorTransicaoIcmsIss,
    aliquotaDasSimplesPct,
    precoFinalProposto,
  } = params;

  const vLiqArred = arredondarValorFiscal(vLiq);
  const vBC_CbsIbs = vLiqArred;

  const tIn = aliqIcmsIssNominal.div(CEM).times(fatorTransicaoIcmsIss);
  const umMenosTIn = UM.minus(tIn);

  let vCBS = ZERO;
  let vIBSUF = ZERO;
  let vIBSMun = ZERO;
  let vIBS = ZERO;
  let vCbsSemRed = ZERO;
  let vIbsUfSemRed = ZERO;
  let vIbsMunSemRed = ZERO;
  let economiaRedutorGov = ZERO;

  if (recolheCbsIbsPorFora) {
    vCBS = arredondarValorFiscal(vBC_CbsIbs.times(aliquotas.aliqCbsEfet).div(CEM));
    vIBSUF = arredondarValorFiscal(vBC_CbsIbs.times(aliquotas.aliqIbsUfEfet).div(CEM));
    vIBSMun = arredondarValorFiscal(vBC_CbsIbs.times(aliquotas.aliqIbsMunEfet).div(CEM));
    vIBS = vIBSUF.plus(vIBSMun);

    vCbsSemRed = arredondarValorFiscal(
      vBC_CbsIbs.times(aliquotas.aliqCbsSemRed).div(CEM)
    );
    vIbsUfSemRed = arredondarValorFiscal(
      vBC_CbsIbs.times(aliquotas.aliqIbsUfSemRed).div(CEM)
    );
    vIbsMunSemRed = arredondarValorFiscal(
      vBC_CbsIbs.times(aliquotas.aliqIbsMunSemRed).div(CEM)
    );

    economiaRedutorGov = vCbsSemRed
      .plus(vIbsUfSemRed)
      .plus(vIbsMunSemRed)
      .minus(vCBS.plus(vIBS));
  }

  let baseCalculoIcmsIss: FiscalDecimal;
  let valorIcmsIss: FiscalDecimal;
  let precoUnitarioAuditado: FiscalDecimal;
  let aliqAplicadaPct: FiscalDecimal;

  if (!recolheCbsIbsPorFora) {
    const tSimples = aliquotaDasSimplesPct
      ? aliquotaDasSimplesPct.div(CEM)
      : tIn;
    aliqAplicadaPct = aliquotaDasSimplesPct
      ? aliquotaDasSimplesPct
      : aliqIcmsIssNominal.times(fatorTransicaoIcmsIss);

    baseCalculoIcmsIss = arredondarValorFiscal(vLiq.div(UM.minus(tSimples)));
    valorIcmsIss = arredondarValorFiscal(baseCalculoIcmsIss.minus(vLiqArred));
    precoUnitarioAuditado = baseCalculoIcmsIss;
  } else if (!ivaNaBaseIcmsIss) {
    aliqAplicadaPct = aliqIcmsIssNominal.times(fatorTransicaoIcmsIss);
    baseCalculoIcmsIss = arredondarValorFiscal(vLiq.div(umMenosTIn));
    valorIcmsIss = arredondarValorFiscal(baseCalculoIcmsIss.minus(vLiqArred));
    precoUnitarioAuditado = arredondarValorFiscal(
      baseCalculoIcmsIss.plus(vCBS).plus(vIBS)
    );
  } else {
    aliqAplicadaPct = aliqIcmsIssNominal.times(fatorTransicaoIcmsIss);
    precoUnitarioAuditado = arredondarValorFiscal(
      vLiqArred.plus(vCBS).plus(vIBS).div(umMenosTIn)
    );
    baseCalculoIcmsIss = precoUnitarioAuditado;
    valorIcmsIss = arredondarValorFiscal(
      precoUnitarioAuditado.minus(vLiqArred).minus(vCBS).minus(vIBS)
    );
  }

  const precoTotalAuditado = arredondarValorFiscal(
    precoUnitarioAuditado.times(quantidade)
  );

  const temProposto = precoFinalProposto !== null;
  const precoUnitarioProposto = temProposto
    ? arredondarValorFiscal(precoFinalProposto)
    : ZERO;
  const precoTotalProposto = temProposto
    ? arredondarValorFiscal(precoUnitarioProposto.times(quantidade))
    : ZERO;

  const diferencaUnitaria = temProposto
    ? arredondarValorFiscal(precoUnitarioProposto.minus(precoUnitarioAuditado))
    : ZERO;
  const diferencaTotal = temProposto
    ? arredondarValorFiscal(precoTotalProposto.minus(precoTotalAuditado))
    : ZERO;
  const diferencaPercentual =
    temProposto && precoUnitarioAuditado.gt(ZERO)
      ? arredondarValorFiscal(
          diferencaUnitaria.div(precoUnitarioAuditado).times(CEM)
        )
      : ZERO;

  const demonstrativoGov: DemonstrativoCompraGov = {
    aliqCbsSemRedutorPct: fmt4(aliquotas.aliqCbsSemRed),
    aliqIbsUfSemRedutorPct: fmt4(aliquotas.aliqIbsUfSemRed),
    aliqIbsMunSemRedutorPct: fmt4(aliquotas.aliqIbsMunSemRed),
    vCbsSemRedutor: fmt2(vCbsSemRed),
    vIbsUfSemRedutor: fmt2(vIbsUfSemRed),
    vIbsMunSemRedutor: fmt2(vIbsMunSemRed),
    aliqCbsEfetivaPct: fmt4(aliquotas.aliqCbsEfet),
    aliqIbsUfEfetivaPct: fmt4(aliquotas.aliqIbsUfEfet),
    aliqIbsMunEfetivaPct: fmt4(aliquotas.aliqIbsMunEfet),
    vCbsEfetivo: fmt2(vCBS),
    vIbsUfEfetivo: fmt2(vIBSUF),
    vIbsMunEfetivo: fmt2(vIBSMun),
    vIbsTotalEfetivo: fmt2(vIBS),
    economiaRedutorGov: fmt2(economiaRedutorGov),
  };

  return {
    ivaNaBaseIcmsIss,
    modoEngenhariaReversa,
    valorLiquidoAuditado: fmt2(vLiq),
    baseCalculoIcmsIss: fmt2(baseCalculoIcmsIss),
    aliquotaIcmsIssAplicadaPct: fmt2(aliqAplicadaPct),
    valorIcmsIss: fmt2(valorIcmsIss),
    baseCalculoCbsIbs: fmt2(vBC_CbsIbs),
    demonstrativoGov,
    precoUnitarioAuditado: fmt2(precoUnitarioAuditado),
    precoTotalAuditado: fmt2(precoTotalAuditado),
    precoUnitarioProposto: fmt2(precoUnitarioProposto),
    precoTotalProposto: fmt2(precoTotalProposto),
    diferencaUnitariaReais: fmt2(diferencaUnitaria),
    diferencaTotalReais: fmt2(diferencaTotal),
    diferencaPercentual: fmt2(diferencaPercentual),
  };
}

function criarCenarioZerado(ivaNaBaseIcmsIss: boolean): ResultadoCenarioCalculo {
  const demoZerado: DemonstrativoCompraGov = {
    aliqCbsSemRedutorPct: "0.0000",
    aliqIbsUfSemRedutorPct: "0.0000",
    aliqIbsMunSemRedutorPct: "0.0000",
    vCbsSemRedutor: "0.00",
    vIbsUfSemRedutor: "0.00",
    vIbsMunSemRedutor: "0.00",
    aliqCbsEfetivaPct: "0.0000",
    aliqIbsUfEfetivaPct: "0.0000",
    aliqIbsMunEfetivaPct: "0.0000",
    vCbsEfetivo: "0.00",
    vIbsUfEfetivo: "0.00",
    vIbsMunEfetivo: "0.00",
    vIbsTotalEfetivo: "0.00",
    economiaRedutorGov: "0.00",
  };

  return {
    ivaNaBaseIcmsIss,
    modoEngenhariaReversa: false,
    valorLiquidoAuditado: "0.00",
    baseCalculoIcmsIss: "0.00",
    aliquotaIcmsIssAplicadaPct: "0.00",
    valorIcmsIss: "0.00",
    baseCalculoCbsIbs: "0.00",
    demonstrativoGov: demoZerado,
    precoUnitarioAuditado: "0.00",
    precoTotalAuditado: "0.00",
    precoUnitarioProposto: "0.00",
    precoTotalProposto: "0.00",
    diferencaUnitariaReais: "0.00",
    diferencaTotalReais: "0.00",
    diferencaPercentual: "0.00",
  };
}

function inverterPrecoPorCenario(
  precoProp: FiscalDecimal,
  tIn: FiscalDecimal,
  tCbsIbs: FiscalDecimal,
  ivaNaBaseIcmsIss: boolean
): FiscalDecimal {
  if (ivaNaBaseIcmsIss) {
    // Alternativo: P_prop = V_liq * (1 + t_cbs_ibs) / (1 - t_in)
    return precoProp.times(UM.minus(tIn)).div(UM.plus(tCbsIbs));
  }
  // Conservador: P_prop = V_liq / (1 - t_in) + V_liq * t_cbs_ibs
  const fatorConservador = UM.div(UM.minus(tIn)).plus(tCbsIbs);
  return precoProp.div(fatorConservador);
}

/**
 * Executa a auditoria tributária completa de um item conforme ADR003,
 * LC 214/2025 (art. 472) e especificações do Motor Fiscal.
 */
export function auditarItem(
  input: InputCalculoItem,
  config: ConfigSessaoAuditoria
): ResultadoAuditoriaItem {
  const paramsAno = resolverParametrosAno(config);
  const validacao = validarEntradas(input, config, paramsAno);
  const elegibilidade = avaliarElegibilidadeRedutorGov(input);

  if (!validacao.valido || !paramsAno) {
    const fallbackAno: ParametrosAnoFiscal = paramsAno ?? {
      ano: config.anoFiscal,
      cbsReferenciaPct: "10.4000",
      ibsUfReferenciaPct: "0.0500",
      ibsMunReferenciaPct: "0.0500",
      redutorComprasGovPct: "39.7000",
      fatorTransicaoIcmsIss: "1.0000",
      pisCofinsExtinto: true,
    };
    const cenarioAtivo = criarCenarioZerado(config.ivaNaBaseIcmsIss);
    const cenarioAlternativo = criarCenarioZerado(!config.ivaNaBaseIcmsIss);
    const mensagemDiagnostico = validacao.erros.join(" ");
    const acaoSugerida =
      "Corrija os dados de entrada inconsistentes (valores, quantidades ou alíquotas) antes de prosseguir com a auditoria.";

    const memoria = gerarMemoriaCalculo({
      input,
      config,
      paramsAno: fallbackAno,
      aplicaRedutorGov: elegibilidade.aplicaRedutorGov,
      motivoBloqueioRedutor: elegibilidade.motivoBloqueioRedutor,
      cenarioAtivo,
      cenarioAlternativo,
      alerta: "INCONSISTENCIA_ENTRADA",
      mensagemDiagnostico,
      acaoSugerida,
      projecao2026_2027: null,
      temPrecoProposto: false,
    });

    return {
      input,
      aplicaRedutorGov: elegibilidade.aplicaRedutorGov,
      motivoBloqueioRedutor: elegibilidade.motivoBloqueioRedutor,
      cenarioAtivo,
      cenarioAlternativo,
      alerta: "INCONSISTENCIA_ENTRADA",
      mensagemDiagnostico,
      acaoSugerida,
      memoriaCalculoTextoFormal: memoria.memoriaCalculoTextoFormal,
      equacoesPassoAPasso: memoria.equacoesPassoAPasso,
      projecao2026_2027: null,
    };
  }

  const fatorTransicao = d(paramsAno.fatorTransicaoIcmsIss);
  const tIn = validacao.aliquotaIcmsIssNominal.div(CEM).times(fatorTransicao);

  const aliquotas = calcularAliquotasEfetivas(
    input,
    paramsAno,
    elegibilidade.aplicaRedutorGov
  );

  // Projeção 2026 -> 2027 sempre que precoReferencia2026 for informado
  let projecao2026_2027: Projecao2026Para2027 | null = null;
  if (validacao.precoReferencia2026 !== null) {
    const params2027 =
      config.anoFiscal === 2027
        ? paramsAno
        : PARAMETROS_FISCAIS.cronograma["2027"];
    projecao2026_2027 = calcularProjecao2026Para2027({
      precoReferencia2026: validacao.precoReferencia2026,
      tipoOperacao: input.tipoOperacao,
      aliquotaIcmsIssPct: validacao.aliquotaIcmsIssNominal,
      pisCofins2026Pct: validacao.pisCofins2026Pct,
      redutorSetorialCbsPct:
        validacao.reducaoSetorialPct ?? input.opcaoClassificacao?.reducaoCbsPct ?? ZERO,
      redutorSetorialIbsPct:
        validacao.reducaoSetorialPct ?? input.opcaoClassificacao?.reducaoIbsPct ?? ZERO,
      aliquotaFixaCbsPct: input.opcaoClassificacao?.aliquotaFixaCbsPct ?? null,
      aliquotaFixaIbsUfPct: input.opcaoClassificacao?.aliquotaFixaIbsUfPct ?? null,
      aliquotaFixaIbsMunPct: input.opcaoClassificacao?.aliquotaFixaIbsMunPct ?? null,
      cbsReferencia2027Pct: params2027.cbsReferenciaPct,
      ibsUfReferencia2027Pct: params2027.ibsUfReferenciaPct,
      ibsMunReferencia2027Pct: params2027.ibsMunReferenciaPct,
      redutorComprasGovPct: params2027.redutorComprasGovPct,
      ivaNaBaseIcmsIss: config.ivaNaBaseIcmsIss,
    });
  }

  // Determinação de V_liq (Direto vs. Engenharia Reversa Prioridades 1, 2, 3)
  let modoEngenhariaReversa = false;
  let motivoEngenhariaReversa: string | null = null;
  let vLiq: FiscalDecimal;

  if (validacao.valorLiquidoBase !== null) {
    vLiq = calcularBaseUnificada(
      validacao.valorLiquidoBase,
      validacao.freteEncargos,
      validacao.impostoSeletivo,
      validacao.descontoIncondicional,
      validacao.ipi
    );
  } else if (validacao.precoReferencia2026 !== null) {
    // Prioridade 1: Expurgo de PIS/COFINS 2026 + ICMS/ISS
    modoEngenhariaReversa = true;
    motivoEngenhariaReversa = "Prioridade 1 (expurgo preço referência 2026)";
    const vLiqExpurgado = expurgarPrecoReferencia2026(
      validacao.precoReferencia2026,
      input.tipoOperacao,
      validacao.aliquotaIcmsIssNominal,
      validacao.pisCofins2026Pct
    );
    vLiq = calcularBaseUnificada(
      vLiqExpurgado,
      validacao.freteEncargos,
      validacao.impostoSeletivo,
      validacao.descontoIncondicional,
      validacao.ipi
    );
  } else if (
    validacao.precoFinalProposto !== null &&
    validacao.aliquotaDeclaradaCbsIbsPct !== null
  ) {
    // Prioridade 2: Inversão usando t_in (ou t_das) e alíquota declarada de CBS/IBS
    modoEngenhariaReversa = true;
    motivoEngenhariaReversa = "Prioridade 2 (alíquota CBS/IBS declarada)";
    const tEfetivaPorDentro =
      !input.recolheCbsIbsPorFora && validacao.aliquotaDasSimplesPct
        ? validacao.aliquotaDasSimplesPct.div(CEM)
        : tIn;
    const tDecl = validacao.aliquotaDeclaradaCbsIbsPct.div(CEM);
    vLiq = inverterPrecoPorCenario(
      validacao.precoFinalProposto,
      tEfetivaPorDentro,
      tDecl,
      config.ivaNaBaseIcmsIss
    );
  } else {
    // Prioridade 3: Apenas precoFinalProposto -> inverter cenário ativo assumindo carga legal
    modoEngenhariaReversa = true;
    motivoEngenhariaReversa = "Prioridade 3 (decomposição pela carga legal)";
    const pProp = validacao.precoFinalProposto ?? ZERO;
    if (!input.recolheCbsIbsPorFora) {
      const tSimples = validacao.aliquotaDasSimplesPct
        ? validacao.aliquotaDasSimplesPct.div(CEM)
        : tIn;
      vLiq = pProp.times(UM.minus(tSimples));
    } else {
      const tLegal = aliquotas.aliqCbsEfet
        .plus(aliquotas.aliqIbsUfEfet)
        .plus(aliquotas.aliqIbsMunEfet)
        .div(CEM);
      vLiq = inverterPrecoPorCenario(pProp, tIn, tLegal, config.ivaNaBaseIcmsIss);
    }
  }

  const cenarioAtivo = calcularCenario({
    vLiq,
    quantidade: validacao.quantidade,
    ivaNaBaseIcmsIss: config.ivaNaBaseIcmsIss,
    modoEngenhariaReversa,
    recolheCbsIbsPorFora: input.recolheCbsIbsPorFora,
    aliquotas,
    aliqIcmsIssNominal: validacao.aliquotaIcmsIssNominal,
    fatorTransicaoIcmsIss: fatorTransicao,
    aliquotaDasSimplesPct: validacao.aliquotaDasSimplesPct,
    precoFinalProposto: validacao.precoFinalProposto,
  });

  const cenarioAlternativo = calcularCenario({
    vLiq,
    quantidade: validacao.quantidade,
    ivaNaBaseIcmsIss: !config.ivaNaBaseIcmsIss,
    modoEngenhariaReversa,
    recolheCbsIbsPorFora: input.recolheCbsIbsPorFora,
    aliquotas,
    aliqIcmsIssNominal: validacao.aliquotaIcmsIssNominal,
    fatorTransicaoIcmsIss: fatorTransicao,
    aliquotaDasSimplesPct: validacao.aliquotaDasSimplesPct,
    precoFinalProposto: validacao.precoFinalProposto,
  });

  // Diagnóstico e Alertas (SPECS §3.3)
  let alerta: CodigoAlerta = "OK";
  let mensagemDiagnostico = "";
  let acaoSugerida = "";

  const temProposto = validacao.precoFinalProposto !== null;
  const pPropArred = temProposto
    ? arredondarValorFiscal(validacao.precoFinalProposto!)
    : ZERO;
  const pAtivo = d(cenarioAtivo.precoUnitarioAuditado);
  const pAlt = d(cenarioAlternativo.precoUnitarioAuditado);
  const difAbsAtivo = temProposto ? pPropArred.minus(pAtivo).abs() : ZERO;
  const difAbsAlt = temProposto ? pPropArred.minus(pAlt).abs() : ZERO;
  const foraToleranciaAtivo = temProposto && difAbsAtivo.gt(validacao.toleranciaReais);

  // Alíquotas totais cheia vs reduzida para checagem ±0,05 p.p.
  const aliqCheiaTotal = aliquotas.aliqCbsSemRed
    .plus(aliquotas.aliqIbsUfSemRed)
    .plus(aliquotas.aliqIbsMunSemRed);
  const aliqEfetTotal = aliquotas.aliqCbsEfet
    .plus(aliquotas.aliqIbsUfEfet)
    .plus(aliquotas.aliqIbsMunEfet);

  const aliquotasRegimeGeralComRedutor = calcularAliquotasEfetivas(
    input,
    paramsAno,
    true,
    d(paramsAno.redutorComprasGovPct),
    true
  );
  const aliqRegimeGeralReduzidaTotal = aliquotasRegimeGeralComRedutor.aliqCbsEfet
    .plus(aliquotasRegimeGeralComRedutor.aliqIbsUfEfet)
    .plus(aliquotasRegimeGeralComRedutor.aliqIbsMunEfet);

  if (input.estadoRegraNcm === "MULTIPLAS_REGRAS" && !input.opcaoClassificacao) {
    alerta = "REVISAO_MANUAL_NCM";
    mensagemDiagnostico =
      "O código NCM/NBS informado possui múltiplas regras tributárias (cClassTrib) possíveis na base da Receita Federal e requer seleção manual pelo auditor.";
    acaoSugerida =
      "Selecione a classificação tributária (cClassTrib) específica compatível com a descrição do item no edital antes de validar ou diligenciar o preço.";
  } else {
    // Verificar REDUTOR_ESQUECIDO (apenas quando elegível ao redutor governamental)
    let detectouRedutorEsquecido = false;
    if (elegibilidade.aplicaRedutorGov) {
      if (
        validacao.aliquotaDeclaradaCbsIbsPct !== null &&
        aliqCheiaTotal.gt(aliqEfetTotal) &&
        validacao.aliquotaDeclaradaCbsIbsPct
          .minus(aliqCheiaTotal)
          .abs()
          .lte(TOLERANCIA_ALIQUOTA_DECLARADA_PP)
      ) {
        detectouRedutorEsquecido = true;
      }

      if (!detectouRedutorEsquecido && foraToleranciaAtivo) {
        const aliqSemRedGov = calcularAliquotasEfetivas(
          input,
          paramsAno,
          false,
          ZERO,
          true
        );
        const simSemRedAtivo = calcularCenario({
          vLiq,
          quantidade: validacao.quantidade,
          ivaNaBaseIcmsIss: config.ivaNaBaseIcmsIss,
          modoEngenhariaReversa,
          recolheCbsIbsPorFora: true,
          aliquotas: aliqSemRedGov,
          aliqIcmsIssNominal: validacao.aliquotaIcmsIssNominal,
          fatorTransicaoIcmsIss: fatorTransicao,
          aliquotaDasSimplesPct: null,
          precoFinalProposto: validacao.precoFinalProposto,
        });
        const simSemRedAlt = calcularCenario({
          vLiq,
          quantidade: validacao.quantidade,
          ivaNaBaseIcmsIss: !config.ivaNaBaseIcmsIss,
          modoEngenhariaReversa,
          recolheCbsIbsPorFora: true,
          aliquotas: aliqSemRedGov,
          aliqIcmsIssNominal: validacao.aliquotaIcmsIssNominal,
          fatorTransicaoIcmsIss: fatorTransicao,
          aliquotaDasSimplesPct: null,
          precoFinalProposto: validacao.precoFinalProposto,
        });

        const difSemRedAtivo = pPropArred
          .minus(d(simSemRedAtivo.precoUnitarioAuditado))
          .abs();
        const difSemRedAlt = pPropArred
          .minus(d(simSemRedAlt.precoUnitarioAuditado))
          .abs();

        if (
          difSemRedAtivo.lte(validacao.toleranciaReais) ||
          difSemRedAlt.lte(validacao.toleranciaReais)
        ) {
          detectouRedutorEsquecido = true;
        }
      }
    }

    // Verificar SIMPLES_REDUTOR_INDEVIDO (apenas quando Simples Nacional / MEI)
    let detectouSimplesRedutorIndevido = false;
    if (!input.recolheCbsIbsPorFora) {
      const redutorGovPct = d(paramsAno.redutorComprasGovPct);
      const fatorGov = UM.minus(redutorGovPct.div(CEM));

      if (validacao.aliquotaDeclaradaCbsIbsPct !== null) {
        const pertoCbsIbsReduzida = validacao.aliquotaDeclaradaCbsIbsPct
          .minus(aliqRegimeGeralReduzidaTotal)
          .abs()
          .lte(TOLERANCIA_ALIQUOTA_DECLARADA_PP);

        const pertoDasReduzido =
          validacao.aliquotaDasSimplesPct !== null &&
          validacao.aliquotaDeclaradaCbsIbsPct
            .minus(validacao.aliquotaDasSimplesPct.times(fatorGov))
            .abs()
            .lte(TOLERANCIA_ALIQUOTA_DECLARADA_PP);

        if (pertoCbsIbsReduzida || pertoDasReduzido) {
          detectouSimplesRedutorIndevido = true;
        }
      }

      if (!detectouSimplesRedutorIndevido && foraToleranciaAtivo) {
        // Simulação A: DAS / ICMS-ISS com desconto indevido de 39,7%
        const tSimplesBase = validacao.aliquotaDasSimplesPct
          ? validacao.aliquotaDasSimplesPct.div(CEM)
          : tIn;
        const tSimplesComRedutor = tSimplesBase.times(fatorGov);
        const simDasReduzido = arredondarValorFiscal(
          vLiq.div(UM.minus(tSimplesComRedutor))
        );

        // Simulação B: Simples com inclusão indevida de CBS/IBS reduzido por fora
        const vLiqArred = arredondarValorFiscal(vLiq);
        const vCbsSim = arredondarValorFiscal(
          vLiqArred.times(aliquotasRegimeGeralComRedutor.aliqCbsEfet).div(CEM)
        );
        const vIbsUfSim = arredondarValorFiscal(
          vLiqArred.times(aliquotasRegimeGeralComRedutor.aliqIbsUfEfet).div(CEM)
        );
        const vIbsMunSim = arredondarValorFiscal(
          vLiqArred.times(aliquotasRegimeGeralComRedutor.aliqIbsMunEfet).div(CEM)
        );
        const vCbsIbsSim = vCbsSim.plus(vIbsUfSim).plus(vIbsMunSim);

        const baseSimplesSemRed = arredondarValorFiscal(
          vLiq.div(UM.minus(tSimplesBase))
        );
        const simSimplesMaisCbsIbsRed = arredondarValorFiscal(
          baseSimplesSemRed.plus(vCbsIbsSim)
        );

        const simRegimeGeralComRedAtivo = calcularCenario({
          vLiq,
          quantidade: validacao.quantidade,
          ivaNaBaseIcmsIss: config.ivaNaBaseIcmsIss,
          modoEngenhariaReversa,
          recolheCbsIbsPorFora: true,
          aliquotas: aliquotasRegimeGeralComRedutor,
          aliqIcmsIssNominal: validacao.aliquotaIcmsIssNominal,
          fatorTransicaoIcmsIss: fatorTransicao,
          aliquotaDasSimplesPct: null,
          precoFinalProposto: validacao.precoFinalProposto,
        });

        const simRegimeGeralComRedAlt = calcularCenario({
          vLiq,
          quantidade: validacao.quantidade,
          ivaNaBaseIcmsIss: !config.ivaNaBaseIcmsIss,
          modoEngenhariaReversa,
          recolheCbsIbsPorFora: true,
          aliquotas: aliquotasRegimeGeralComRedutor,
          aliqIcmsIssNominal: validacao.aliquotaIcmsIssNominal,
          fatorTransicaoIcmsIss: fatorTransicao,
          aliquotaDasSimplesPct: null,
          precoFinalProposto: validacao.precoFinalProposto,
        });

        const candidatosSimplesIndevido = [
          simDasReduzido,
          simSimplesMaisCbsIbsRed,
          d(simRegimeGeralComRedAtivo.precoUnitarioAuditado),
          d(simRegimeGeralComRedAlt.precoUnitarioAuditado),
        ];

        if (
          candidatosSimplesIndevido.some((cand) =>
            pPropArred.minus(cand).abs().lte(validacao.toleranciaReais)
          )
        ) {
          detectouSimplesRedutorIndevido = true;
        }
      }
    }

    if (detectouRedutorEsquecido) {
      alerta = "REDUTOR_ESQUECIDO";
      mensagemDiagnostico = `Proposta desconsiderou o redutor de compras governamentais de ${paramsAno.redutorComprasGovPct}% (Art. 472, LC 214/2025), elevando a carga de CBS/IBS para a alíquota cheia (${fmt4(aliqCheiaTotal)}%) em vez da alíquota efetiva (${fmt4(aliqEfetTotal)}%).`;
      acaoSugerida = `Promover diligência para readequação da planilha de custos, exigindo aplicação do redutor de ${paramsAno.redutorComprasGovPct}% (Art. 472, LC 214/2025), reduzindo o preço unitário para R$ ${cenarioAtivo.precoUnitarioAuditado}.`;
    } else if (detectouSimplesRedutorIndevido) {
      alerta = "SIMPLES_REDUTOR_INDEVIDO";
      mensagemDiagnostico =
        "Optante pelo Simples Nacional / MEI aplicou indevidamente o redutor governamental de 39,7% ou destacou CBS/IBS por fora, em desacordo com o art. 472, III, da LC 214/2025.";
      acaoSugerida = `Diligenciar a licitante para recomposição da proposta exclusivamente com a tributação unificada do DAS (sem redutor art. 472 e sem destaque por fora), ajustando ao valor auditado de R$ ${cenarioAtivo.precoUnitarioAuditado}.`;
    } else if (foraToleranciaAtivo) {
      if (!pAtivo.eq(pAlt) && difAbsAlt.lte(validacao.toleranciaReais)) {
        alerta = "DIVERGENCIA_BASE";
        mensagemDiagnostico = `O preço proposto (R$ ${cenarioAtivo.precoUnitarioProposto}) diverge do cenário ativo (R$ ${cenarioAtivo.precoUnitarioAuditado}), mas coincide com o cenário alternativo (${
          cenarioAlternativo.ivaNaBaseIcmsIss
            ? "inclusão da CBS/IBS na base do ICMS/ISS"
            : "exclusão da CBS/IBS da base do ICMS/ISS"
        }: R$ ${cenarioAlternativo.precoUnitarioAuditado}).`;
        acaoSugerida =
          "Esclarecer em diligência a composição da base de cálculo do ICMS/ISS frente à CBS/IBS (tributação por fora vs. por dentro) conforme entendimento da Administração.";
      } else {
        alerta = "DIVERGENCIA_VALOR";
        mensagemDiagnostico = `Diferença unitária de R$ ${cenarioAtivo.diferencaUnitariaReais} (${cenarioAtivo.diferencaPercentual}%) entre o preço proposto (R$ ${cenarioAtivo.precoUnitarioProposto}) e o preço auditado (R$ ${cenarioAtivo.precoUnitarioAuditado}), acima da tolerância de R$ ${fmt2(validacao.toleranciaReais)}.`;
        acaoSugerida = d(cenarioAtivo.diferencaUnitariaReais).gt(ZERO)
          ? `Negociar ou diligenciar a redução do preço unitário proposto para o teto auditado de R$ ${cenarioAtivo.precoUnitarioAuditado} (economia total potencial de R$ ${cenarioAtivo.diferencaTotalReais}).`
          : "Verificar a exequibilidade da proposta apresentada abaixo do parâmetro tributário auditado (Lei 14.133/2021, art. 59).";
      }
    } else {
      alerta = "OK";
      mensagemDiagnostico = temProposto
        ? `Preço unitário proposto (R$ ${cenarioAtivo.precoUnitarioProposto}) em conformidade com o cálculo tributário auditado (R$ ${cenarioAtivo.precoUnitarioAuditado}), dentro da tolerância de R$ ${fmt2(validacao.toleranciaReais)}.`
        : "Cálculo direto efetuado conforme parâmetros legais vigentes, sem preço proposto informado para confronto.";
      acaoSugerida = temProposto
        ? "Aprovar conformidade tributária do item para fins de aceitação da proposta."
        : "Utilizar o preço auditado como referência oficial para estimativa de contratação ou confronto de propostas.";
    }
  }

  const memoria = gerarMemoriaCalculo({
    input,
    config,
    paramsAno,
    aplicaRedutorGov: elegibilidade.aplicaRedutorGov,
    motivoBloqueioRedutor: elegibilidade.motivoBloqueioRedutor,
    cenarioAtivo,
    cenarioAlternativo,
    alerta,
    mensagemDiagnostico,
    acaoSugerida,
    projecao2026_2027,
    temPrecoProposto: temProposto,
    motivoEngenhariaReversa,
  });

  return {
    input,
    aplicaRedutorGov: elegibilidade.aplicaRedutorGov,
    motivoBloqueioRedutor: elegibilidade.motivoBloqueioRedutor,
    cenarioAtivo,
    cenarioAlternativo,
    alerta,
    mensagemDiagnostico,
    acaoSugerida,
    memoriaCalculoTextoFormal: memoria.memoriaCalculoTextoFormal,
    equacoesPassoAPasso: memoria.equacoesPassoAPasso,
    projecao2026_2027,
  };
}

export function auditarLote(
  itens: InputCalculoItem[],
  config: ConfigSessaoAuditoria
): ResultadoAuditoriaItem[] {
  return itens.map((item) => auditarItem(item, config));
}
