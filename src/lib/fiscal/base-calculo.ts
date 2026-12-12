import type { Projecao2026Para2027, TipoOperacao } from "../../types/auditoria";
import {
  CEM,
  DecimalFiscal,
  UM,
  ZERO,
  arredondarAliquotaPublicada,
  arredondarValorFiscal,
  d,
  fmt2,
  type EntradaDecimal,
  type FiscalDecimal,
} from "./arredondamento";

export const PIS_COFINS_2026_BENS_PCT = d("9.25");
export const PIS_COFINS_2026_SERVICOS_PCT = d("3.65");
export const REDUTOR_COMPRAS_GOV_2027_PCT = d("39.7000");
export const CBS_REF_2027_PCT = d("10.4000");
export const IBS_UF_REF_2027_PCT = d("0.0500");
export const IBS_MUN_REF_2027_PCT = d("0.0500");

export const AVISO_NAO_CUMULATIVIDADE_2026_2027 =
  "ATENÇÃO (SPECS §1): A projeção 2026 -> 2027 estima o preço de referência mediante expurgo linear de PIS/COFINS e ICMS/ISS vigentes em 2026 e incidência da CBS/IBS com redutor de compras governamentais (Art. 472, LC 214/2025). Esse valor NÃO equivale a reajuste ou repactuação direta, pois a CBS e o IBS operam em regime de não cumulatividade plena, alterando a apropriação de créditos ao longo da cadeia produtiva.";

export interface ComponentesBaseUnificada {
  valorLiquido: EntradaDecimal;
  freteEncargos?: EntradaDecimal;
  impostoSeletivo?: EntradaDecimal;
  descontoIncondicional?: EntradaDecimal;
  ipi?: EntradaDecimal;
}

/**
 * BaseCalculoUnificada conforme orientação da Receita Federal (ADR003):
 * V_liq = valorLiquido + freteEncargos + impostoSeletivo - descontoIncondicional - ipi
 * Garante mínimo 0 e preserva precisão integral de 34 dígitos sem arredondamento
 * intermediário antes da publicação das parcelas.
 */
export function calcularBaseUnificada(
  valorLiquido: EntradaDecimal,
  freteEncargos: EntradaDecimal = ZERO,
  impostoSeletivo: EntradaDecimal = ZERO,
  descontoIncondicional: EntradaDecimal = ZERO,
  ipi: EntradaDecimal = ZERO
): FiscalDecimal {
  const resultado = d(valorLiquido)
    .plus(d(freteEncargos))
    .plus(d(impostoSeletivo))
    .minus(d(descontoIncondicional))
    .minus(d(ipi));

  return DecimalFiscal.max(ZERO, resultado);
}

export interface ParametrosProjecao2026Para2027 {
  precoReferencia2026: EntradaDecimal;
  tipoOperacao: TipoOperacao;
  aliquotaIcmsIssPct: EntradaDecimal;
  pisCofins2026Pct?: EntradaDecimal | null;
  redutorSetorialCbsPct?: EntradaDecimal;
  redutorSetorialIbsPct?: EntradaDecimal;
  aliquotaFixaCbsPct?: EntradaDecimal | null;
  aliquotaFixaIbsUfPct?: EntradaDecimal | null;
  aliquotaFixaIbsMunPct?: EntradaDecimal | null;
  cbsReferencia2027Pct?: EntradaDecimal;
  ibsUfReferencia2027Pct?: EntradaDecimal;
  ibsMunReferencia2027Pct?: EntradaDecimal;
  redutorComprasGovPct?: EntradaDecimal;
  ivaNaBaseIcmsIss?: boolean;
}

/**
 * Expurga PIS/COFINS 2026 (9,25% bens ou 3,65% serviços se omitido) e ICMS/ISS
 * vigentes do preço de referência de 2026 para obter `valorLiquido2026Expurgado`,
 * retornando o valor em precisão integral (34 dígitos) para reutilização na
 * engenharia reversa (Prioridade 1) ou projeção 2027.
 */
export function expurgarPrecoReferencia2026(
  precoReferencia2026: EntradaDecimal,
  tipoOperacao: TipoOperacao,
  aliquotaIcmsIssPct: EntradaDecimal,
  pisCofins2026Pct?: EntradaDecimal | null
): FiscalDecimal {
  const preco2026 = d(precoReferencia2026);
  const aliqPisCofins =
    pisCofins2026Pct !== undefined && pisCofins2026Pct !== null
      ? d(pisCofins2026Pct)
      : tipoOperacao === "BEM"
        ? PIS_COFINS_2026_BENS_PCT
        : PIS_COFINS_2026_SERVICOS_PCT;

  const aliqIcmsIss = d(aliquotaIcmsIssPct);
  const cargaTotal2026 = aliqPisCofins.plus(aliqIcmsIss).div(CEM);

  if (cargaTotal2026.gte(UM)) {
    throw new Error(
      "A soma das alíquotas de PIS/COFINS 2026 e ICMS/ISS não pode ser igual ou superior a 100%."
    );
  }

  return DecimalFiscal.max(ZERO, preco2026.times(UM.minus(cargaTotal2026)));
}

/**
 * Projeta o preço de referência de 2026 para o regime de 2027 aplicando o
 * expurgo de PIS/COFINS + ICMS/ISS de 2026 e a incidência da CBS/IBS de 2027
 * com o redutor governamental de 39,7% (Art. 472, LC 214/2025), anexando o aviso
 * expresso de não-equivalência a reajuste direto (SPECS §1).
 */
export function calcularProjecao2026Para2027(
  params: ParametrosProjecao2026Para2027
): Projecao2026Para2027 {
  const preco2026 = d(params.precoReferencia2026);
  const vLiqExpurgado = expurgarPrecoReferencia2026(
    preco2026,
    params.tipoOperacao,
    params.aliquotaIcmsIssPct,
    params.pisCofins2026Pct
  );

  const pCbs =
    params.aliquotaFixaCbsPct !== undefined && params.aliquotaFixaCbsPct !== null
      ? d(params.aliquotaFixaCbsPct)
      : d(params.cbsReferencia2027Pct ?? CBS_REF_2027_PCT);
  const pIbsUf =
    params.aliquotaFixaIbsUfPct !== undefined && params.aliquotaFixaIbsUfPct !== null
      ? d(params.aliquotaFixaIbsUfPct)
      : d(params.ibsUfReferencia2027Pct ?? IBS_UF_REF_2027_PCT);
  const pIbsMun =
    params.aliquotaFixaIbsMunPct !== undefined && params.aliquotaFixaIbsMunPct !== null
      ? d(params.aliquotaFixaIbsMunPct)
      : d(params.ibsMunReferencia2027Pct ?? IBS_MUN_REF_2027_PCT);

  const rSetCbs = d(params.redutorSetorialCbsPct ?? ZERO);
  const rSetIbs = d(params.redutorSetorialIbsPct ?? ZERO);
  const redutorGov = d(params.redutorComprasGovPct ?? REDUTOR_COMPRAS_GOV_2027_PCT);
  const fatorGov = UM.minus(redutorGov.div(CEM));

  const aliqCbsEfet = arredondarAliquotaPublicada(
    pCbs.times(UM.minus(rSetCbs.div(CEM))).times(fatorGov)
  );
  const aliqIbsUfEfet = arredondarAliquotaPublicada(
    pIbsUf.times(UM.minus(rSetIbs.div(CEM))).times(fatorGov)
  );
  const aliqIbsMunEfet = arredondarAliquotaPublicada(
    pIbsMun.times(UM.minus(rSetIbs.div(CEM))).times(fatorGov)
  );

  const vBC = arredondarValorFiscal(vLiqExpurgado);
  const vCBS = arredondarValorFiscal(vBC.times(aliqCbsEfet).div(CEM));
  const vIBSUF = arredondarValorFiscal(vBC.times(aliqIbsUfEfet).div(CEM));
  const vIBSMun = arredondarValorFiscal(vBC.times(aliqIbsMunEfet).div(CEM));
  const vIBS = vIBSUF.plus(vIBSMun);

  const tIn = d(params.aliquotaIcmsIssPct).div(CEM);
  const umMenosTIn = UM.minus(tIn);

  let preco2027: FiscalDecimal;
  if (params.ivaNaBaseIcmsIss) {
    preco2027 = arredondarValorFiscal(vBC.plus(vCBS).plus(vIBS).div(umMenosTIn));
  } else {
    const baseIcmsIss = arredondarValorFiscal(vLiqExpurgado.div(umMenosTIn));
    preco2027 = arredondarValorFiscal(baseIcmsIss.plus(vCBS).plus(vIBS));
  }

  const variacaoPct = preco2026.gt(ZERO)
    ? preco2027.minus(preco2026).div(preco2026).times(CEM)
    : ZERO;

  return {
    preco2026Informado: fmt2(preco2026),
    valorLiquido2026Expurgado: fmt2(vLiqExpurgado),
    preco2027ProjetadoComRedutor: fmt2(preco2027),
    variacaoPct: fmt2(variacaoPct),
    avisoNaoCumulatividade: AVISO_NAO_CUMULATIVIDADE_2026_2027,
  };
}
