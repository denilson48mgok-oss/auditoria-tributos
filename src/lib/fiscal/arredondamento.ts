import Decimal from "decimal.js";

/**
 * Núcleo de precisão numérica fiscal (ADR003).
 * Precisão de 34 dígitos significativos (IEEE 754 decimal128) e arredondamento
 * bancário / simétrico ao par (ROUND_HALF_EVEN).
 * Proibido o uso de primitivos `number`/`float` em cálculos monetários ou fiscais.
 */
export const DecimalFiscal = Decimal.clone({
  precision: 34,
  rounding: Decimal.ROUND_HALF_EVEN,
});

export type FiscalDecimal = InstanceType<typeof DecimalFiscal>;
export type EntradaDecimal = string | FiscalDecimal;

export const ZERO: FiscalDecimal = new DecimalFiscal("0");
export const UM: FiscalDecimal = new DecimalFiscal("1");
export const CEM: FiscalDecimal = new DecimalFiscal("100");

const PADRAO_NUMERO_VALIDO = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/;

/**
 * Sanitiza representações monetárias ou percentuais (incluindo padrão PT-BR
 * com vírgula decimal, separador de milhar ".", prefixo "R$" e sufixo "%")
 * para formato decimal canônico compatível com `DecimalFiscal`.
 */
export function sanitizarStringNumerica(valor: string): string {
  const limpo = valor
    .replace(/R\$/gi, "")
    .replace(/%/g, "")
    .replace(/\s+/g, "")
    .trim();

  if (!limpo) {
    throw new Error("Valor numérico fiscal vazio.");
  }

  const temVirgula = limpo.includes(",");
  const temPonto = limpo.includes(".");

  let normalizado = limpo;

  if (temVirgula && temPonto) {
    const ultimaVirgula = limpo.lastIndexOf(",");
    const ultimoPonto = limpo.lastIndexOf(".");
    if (ultimaVirgula > ultimoPonto) {
      // Padrão PT-BR: 1.234,56 -> 1234.56
      normalizado = limpo.replace(/\./g, "").replace(",", ".");
    } else {
      // Padrão EN-US: 1,234.56 -> 1234.56
      normalizado = limpo.replace(/,/g, "");
    }
  } else if (temVirgula) {
    const qtdVirgulas = (limpo.match(/,/g) ?? []).length;
    if (qtdVirgulas === 1) {
      // Padrão PT-BR: 39,7 ou 100,00 -> 39.7 / 100.00
      normalizado = limpo.replace(",", ".");
    } else {
      // Separadores de milhar apenas com vírgula: 1,000,000
      normalizado = limpo.replace(/,/g, "");
    }
  } else if (temPonto) {
    const qtdPontos = (limpo.match(/\./g) ?? []).length;
    if (qtdPontos > 1) {
      // Múltiplos pontos são separadores de milhar: 1.000.000
      normalizado = limpo.replace(/\./g, "");
    }
  }

  if (!PADRAO_NUMERO_VALIDO.test(normalizado)) {
    throw new Error(`Valor numérico fiscal inválido: "${valor}"`);
  }

  return normalizado;
}

/**
 * Converte string (com sanitização PT-BR) ou instância Decimal para `DecimalFiscal`.
 * Aceita exclusivamente `string | FiscalDecimal` para impedir uso acidental de `number`.
 */
export function d(valor: EntradaDecimal): FiscalDecimal {
  if (Decimal.isDecimal(valor)) {
    return new DecimalFiscal(valor);
  }
  const normalizado = sanitizarStringNumerica(valor);
  const dec = new DecimalFiscal(normalizado);
  if (!dec.isFinite()) {
    throw new Error(`Valor numérico fiscal não finito: "${valor}"`);
  }
  return dec;
}

/**
 * Tenta converter string opcional para `DecimalFiscal`; retorna `null` se vazia
 * ou sinaliza erro via `invalido: true` se sintaticamente incorreta.
 */
export function tentarConverterDecimal(valor?: string | null): {
  presente: boolean;
  valido: boolean;
  valor: FiscalDecimal | null;
} {
  if (valor === undefined || valor === null) {
    return { presente: false, valido: true, valor: null };
  }
  const aparado = valor.trim();
  if (aparado.length === 0) {
    return { presente: false, valido: true, valor: null };
  }
  try {
    return { presente: true, valido: true, valor: d(aparado) };
  } catch {
    return { presente: true, valido: false, valor: null };
  }
}

/**
 * Arredondamento para valores monetários fiscais (2 casas, ROUND_HALF_EVEN).
 */
export function arredondarValorFiscal(valor: EntradaDecimal): FiscalDecimal {
  return d(valor).toDecimalPlaces(2, DecimalFiscal.ROUND_HALF_EVEN);
}

/**
 * Arredondamento para alíquotas efetivas publicadas (4 casas, ROUND_HALF_EVEN).
 */
export function arredondarAliquotaPublicada(valor: EntradaDecimal): FiscalDecimal {
  return d(valor).toDecimalPlaces(4, DecimalFiscal.ROUND_HALF_EVEN);
}

/**
 * Formata valor fiscal com 2 casas decimais utilizando ROUND_HALF_EVEN.
 */
export function fmt2(valor: EntradaDecimal): string {
  return arredondarValorFiscal(valor).toFixed(2);
}

/**
 * Formata alíquota fiscal publicada com 4 casas decimais utilizando ROUND_HALF_EVEN.
 */
export function fmt4(valor: EntradaDecimal): string {
  return arredondarAliquotaPublicada(valor).toFixed(4);
}
