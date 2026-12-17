import {
  CEM,
  DecimalFiscal,
  UM,
  ZERO,
  arredondarValorFiscal,
  d,
  fmt2,
  tentarConverterDecimal,
  type EntradaDecimal,
  type FiscalDecimal,
} from "@/lib/fiscal/arredondamento";

export type AssinaturaContrato = "ATE_2026" | "EM_2027";
export type TipoObjetoContrato = "MERCADORIA" | "SERVICO";
export type RegimeContrato2026 =
  | "LUCRO_REAL"
  | "LUCRO_PRESUMIDO"
  | "SIMPLES_DAS"
  | "SIMPLES_HIBRIDO";

export type TravaInelegibilidade =
  | "CONTRATO_POS_2027"
  | "SIMPLES_DAS"
  | "SIMPLES_HIBRIDO"
  | "MONOFASICO";

export type VereditoRecomposicao =
  | "AGIR_DE_OFICIO"
  | "AGUARDAR_REQUERIMENTO"
  | "SEM_ALTERACAO"
  | "DEFERIMENTO_INTEGRAL"
  | "DEFERIMENTO_PARCIAL"
  | "INDEFERIMENTO"
  | "INDEFERIMENTO_COM_OFICIO";

export type MaterialidadeRecomposicao = "PRIORITARIO" | "BAIXA_MATERIALIDADE";

export interface EtapaCascataRecomposicao {
  ordem: number;
  rotulo: string;
  sinal: "" | "-" | "+" | "=";
  valor: string;
  fonte: string;
  explicacao: string;
}

export interface InputRecomposicaoContrato {
  id?: string;
  numeroContrato?: string;
  fornecedor?: string;
  descricao?: string;
  tipoObjeto: TipoObjetoContrato;
  codigoNcmNbs?: string;
  descricaoRegraReceita?: string;
  fundamentoReceita?: string;
  regime2026: RegimeContrato2026;
  assinatura: AssinaturaContrato;
  precoAtual2026: string;
  saldoRestante2027: string;
  precoPedidoEmpresa?: string;
  aliqIcmsIssPct?: string;
  ufReferencia?: string;
  cbsIbsRefPct?: string;
  reducaoSetorialPct?: string;
  redutorGovPct?: string;
  dispensaPresencial?: boolean;
  monofasico?: boolean;
  ivaNaBaseIcmsIss?: boolean;
  custoAdministrativoAditivo?: string;
}

export interface ResultadoRecomposicaoContrato {
  id: string;
  numeroContrato: string;
  fornecedor: string;
  descricao: string;
  tipoObjeto: TipoObjetoContrato;
  codigoNcmNbs: string;
  regime2026: RegimeContrato2026;
  assinatura: AssinaturaContrato;
  trava: TravaInelegibilidade | null;
  motivoTrava: string | null;
  houvePedido: boolean;
  precoAtual2026: string;
  saldoRestante2027: string;
  precoPedidoEmpresa: string | null;
  aliqIcmsIssPct: string;
  pisCofins2026Pct: string;
  cbsIbsRefPct: string;
  reducaoSetorialPct: string;
  redutorGovPct: string;
  aliqEfetivaGovPct: string;
  baseLimpa: string;
  icmsIss2026: string;
  pisCofins2026: string;
  icmsIss2027: string;
  cbsIbs2027: string;
  precoTetoCenarioA: string;
  precoTetoCenarioB: string;
  precoTeto2027: string;
  precoAprovado2027: string;
  deltaUnitario: string;
  variacaoPct: string;
  impactoSaldo2027: string;
  excessoUnitario: string;
  excessoSaldoTotal: string;
  ivaNaBaseIcmsIss: boolean;
  veredito: VereditoRecomposicao;
  materialidade: MaterialidadeRecomposicao;
  custoAdministrativoAditivo: string;
  orientacaoPratica: string;
  fundamentoLegal: string;
  cascata: EtapaCascataRecomposicao[];
  avisoArredondamentoCascata: boolean;
}

export interface ResumoContratoAgrupado {
  numeroContrato: string;
  fornecedor: string;
  qtdItens: number;
  economiaOficioTotal: string;
  acrescimoAprovadoTotal: string;
  excessoBarradoTotal: string;
  saldoImpactoLiquido: string;
  piorVeredito: VereditoRecomposicao;
}

export interface ResumoCarteiraRecomposicao {
  totalItens: number;
  totalContratos: number;
  qtdAgirDeOficio: number;
  qtdIndeferirOuCortar: number;
  qtdDeferir: number;
  qtdBaixaMaterialidade: number;
  economiaOficioTotal: string;
  excessoBarradoTotal: string;
  acrescimoAprovadoTotal: string;
  saldoImpactoLiquido: string;
}

export const CBS_IBS_REF_PADRAO_PCT = "10.50";
export const REDUTOR_GOV_PADRAO_PCT = "39.70";
export const CUSTO_ADITIVO_PADRAO = "2500.00";
export const TOLERANCIA_PEDIDO_REAIS = "0.02";

const PRIORIDADE_VEREDITO: Record<VereditoRecomposicao, number> = {
  INDEFERIMENTO_COM_OFICIO: 7,
  AGIR_DE_OFICIO: 6,
  DEFERIMENTO_PARCIAL: 5,
  INDEFERIMENTO: 4,
  DEFERIMENTO_INTEGRAL: 3,
  AGUARDAR_REQUERIMENTO: 2,
  SEM_ALTERACAO: 1,
};

function round8(valor: EntradaDecimal): FiscalDecimal {
  return d(valor).toDecimalPlaces(8, DecimalFiscal.ROUND_HALF_EVEN);
}

function round2(valor: EntradaDecimal): FiscalDecimal {
  return arredondarValorFiscal(valor);
}

export function formatarMoedaPtBr(valor: string): string {
  const dec = round2(valor);
  const negativo = dec.isNegative();
  const [intPart, decPart = "00"] = dec.abs().toFixed(2).split(".");
  const intFmt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negativo ? "-R$ " : "R$ "}${intFmt},${decPart}`;
}

export function formatarNumeroPtBr(valor: string, casas = 2): string {
  const dec = d(valor).toDecimalPlaces(casas, DecimalFiscal.ROUND_HALF_EVEN);
  const negativo = dec.isNegative();
  const [intPart, decPart] = dec.abs().toFixed(casas).split(".");
  const intFmt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return decPart !== undefined
    ? `${negativo ? "-" : ""}${intFmt},${decPart}`
    : `${negativo ? "-" : ""}${intFmt}`;
}

export function rotuloRegime2026(regime: RegimeContrato2026): string {
  switch (regime) {
    case "LUCRO_REAL":
      return "Lucro Real (PIS/Cofins 9,25%)";
    case "LUCRO_PRESUMIDO":
      return "Lucro Presumido (PIS/Cofins 3,65%)";
    case "SIMPLES_DAS":
      return "Simples Nacional / MEI (DAS)";
    case "SIMPLES_HIBRIDO":
      return "Simples Híbrido (opção por fora)";
  }
}

export function rotuloVereditoCurto(veredito: VereditoRecomposicao): string {
  switch (veredito) {
    case "AGIR_DE_OFICIO":
      return "Agir de Ofício (Redução)";
    case "INDEFERIMENTO_COM_OFICIO":
      return "Indeferir + Agir de Ofício";
    case "DEFERIMENTO_INTEGRAL":
      return "Deferimento Integral";
    case "DEFERIMENTO_PARCIAL":
      return "Deferimento Parcial (Glosa)";
    case "INDEFERIMENTO":
      return "Indeferimento";
    case "AGUARDAR_REQUERIMENTO":
      return "Aguardar Pedido";
    case "SEM_ALTERACAO":
      return "Sem Alteração";
  }
}

function avaliarTrava(input: InputRecomposicaoContrato): {
  trava: TravaInelegibilidade | null;
  motivo: string | null;
  fundamento: string | null;
} {
  if (input.assinatura === "EM_2027") {
    return {
      trava: "CONTRATO_POS_2027",
      motivo:
        "Contrato ou Ata assinado já em 2027 sob a vigência da Reforma Tributária. Os novos tributos eram conhecidos na proposta — não cabe recomposição tributária.",
      fundamento:
        "Art. 374 da LC nº 214/2025 e Art. 124, II, 'd' da Lei nº 14.133/2021 (ausência de fato superveniente).",
    };
  }
  if (input.regime2026 === "SIMPLES_DAS") {
    return {
      trava: "SIMPLES_DAS",
      motivo:
        "Fornecedor optante pelo Simples Nacional/MEI recolhe por guia única (DAS), sem incidência de CBS/IBS por fora e sem redutor do Art. 472.",
      fundamento:
        "Art. 41 e Art. 472 da LC nº 214/2025; LC nº 123/2006.",
    };
  }
  if (input.regime2026 === "SIMPLES_HIBRIDO") {
    return {
      trava: "SIMPLES_HIBRIDO",
      motivo:
        "A opção pelo recolhimento regular por fora (Simples Híbrido) é escolha empresarial voluntária da contratada e não gera direito a reequilíbrio.",
      fundamento:
        "Art. 41, § 3º da LC nº 214/2025 e Acórdão nº 3.290/2026-TCU-Plenário.",
    };
  }
  if (input.monofasico) {
    return {
      trava: "MONOFASICO",
      motivo:
        "Item sujeito a tributação monofásica com alíquota uniforme (ex.: combustíveis e gás) — excluído do redutor de 39,7% e sem repasse automático.",
      fundamento:
        "Art. 472, inciso II da LC nº 214/2025.",
    };
  }
  return { trava: null, motivo: null, fundamento: null };
}

function parseDecimalSeguro(valor: string | undefined, fallback: string): FiscalDecimal {
  const res = tentarConverterDecimal(valor);
  if (!res.presente || !res.valido || !res.valor) {
    return d(fallback);
  }
  return res.valor;
}

function clampDecimal(
  valor: FiscalDecimal,
  min: FiscalDecimal,
  max: FiscalDecimal
): FiscalDecimal {
  if (valor.lt(min)) return min;
  if (valor.gt(max)) return max;
  return valor;
}

export function calcularRecomposicaoContrato(
  input: InputRecomposicaoContrato
): ResultadoRecomposicaoContrato {
  const id = input.id?.trim() || "item-1";
  const numeroContrato = input.numeroContrato?.trim() || "Contrato sem nº";
  const fornecedor = input.fornecedor?.trim() || "Fornecedor não informado";
  const descricao =
    input.descricao?.trim() ||
    (input.tipoObjeto === "MERCADORIA"
      ? "Fornecimento de bens/mercadorias"
      : "Serviço geral sem mão de obra exclusiva");
  const codigoNcmNbs = input.codigoNcmNbs?.trim() || "";
  const uf = input.ufReferencia?.trim().toUpperCase() || "UF";

  const p26Raw = round2(parseDecimalSeguro(input.precoAtual2026, "0"));
  const p26 = p26Raw.gt(ZERO) ? p26Raw : ZERO;
  const saldo = parseDecimalSeguro(input.saldoRestante2027, "1");
  const saldoValido = saldo.gt(ZERO) ? saldo : ZERO;

  const pedidoParse = tentarConverterDecimal(input.precoPedidoEmpresa);
  const houvePedido = Boolean(
    pedidoParse.presente && pedidoParse.valido && pedidoParse.valor && pedidoParse.valor.gt(ZERO)
  );
  const pedidoDec = houvePedido && pedidoParse.valor ? round2(pedidoParse.valor) : null;

  const custoAditivoRaw = round2(
    parseDecimalSeguro(input.custoAdministrativoAditivo, CUSTO_ADITIVO_PADRAO)
  );
  const custoAditivo = custoAditivoRaw.gt(ZERO) ? custoAditivoRaw : ZERO;
  const aliqLocalPadrao = input.tipoObjeto === "MERCADORIA" ? "18.00" : "5.00";
  const aliqLocalPct = clampDecimal(
    parseDecimalSeguro(input.aliqIcmsIssPct, aliqLocalPadrao),
    ZERO,
    d("99.99")
  );
  const cbsIbsRefRaw = parseDecimalSeguro(input.cbsIbsRefPct, CBS_IBS_REF_PADRAO_PCT);
  const cbsIbsRefPct = cbsIbsRefRaw.gt(ZERO) ? cbsIbsRefRaw : ZERO;
  const reducaoSetorialPct = clampDecimal(
    parseDecimalSeguro(input.reducaoSetorialPct, "0"),
    ZERO,
    CEM
  );
  const redutorGovPct = input.dispensaPresencial
    ? ZERO
    : clampDecimal(
        parseDecimalSeguro(input.redutorGovPct, REDUTOR_GOV_PADRAO_PCT),
        ZERO,
        CEM
      );
  const ivaNaBase = Boolean(input.ivaNaBaseIcmsIss);
  const tolerancia = d(TOLERANCIA_PEDIDO_REAIS);

  const nomeTributoLocal = input.tipoObjeto === "MERCADORIA" ? "ICMS" : "ISS";
  const fonteAliqLocal =
    input.tipoObjeto === "MERCADORIA"
      ? input.ufReferencia
        ? `Alíquota ${uf} da sessão`
        : "ICMS informado"
      : "ISS informado";

  // 1. Travas bloqueantes ANTES de qualquer conta
  const { trava, motivo: motivoTrava, fundamento: fundamentoTrava } = avaliarTrava(input);

  if (trava !== null) {
    const excessoUnit =
      houvePedido && pedidoDec && pedidoDec.gt(p26.plus(tolerancia))
        ? round2(pedidoDec.minus(p26))
        : ZERO;
    const excessoSaldo = round2(excessoUnit.mul(saldoValido));
    const veredito: VereditoRecomposicao = houvePedido ? "INDEFERIMENTO" : "SEM_ALTERACAO";
    const orientacaoPratica = houvePedido
      ? `Indeferir o pedido da empresa e manter o preço atual (${formatarMoedaPtBr(fmt2(p26))}). ${motivoTrava}`
      : `Nenhuma alteração necessária: manter o preço vigente (${formatarMoedaPtBr(fmt2(p26))}). ${motivoTrava}`;

    const cascataTrava: EtapaCascataRecomposicao[] = [
      {
        ordem: 1,
        rotulo: "Preço atual do contrato (2026)",
        sinal: "",
        valor: fmt2(p26),
        fonte: "Informado por você",
        explicacao: "Valor unitário ou mensal vigente antes da análise.",
      },
      {
        ordem: 2,
        rotulo: "Trava legal de inelegibilidade aplicada",
        sinal: "=",
        valor: fmt2(p26),
        fonte:
          trava === "CONTRATO_POS_2027"
            ? "Art. 374 · Contrato 2027"
            : trava === "SIMPLES_HIBRIDO"
              ? "Acórdão 3.290/2026-TCU"
              : trava === "MONOFASICO"
                ? "Art. 472, II · Monofásico"
                : "LC 123/2006 · Simples DAS",
        explicacao: motivoTrava ?? "Item inelegível para recomposição tributária.",
      },
    ];

    return {
      id,
      numeroContrato,
      fornecedor,
      descricao,
      tipoObjeto: input.tipoObjeto,
      codigoNcmNbs,
      regime2026: input.regime2026,
      assinatura: input.assinatura,
      trava,
      motivoTrava,
      houvePedido,
      precoAtual2026: fmt2(p26),
      saldoRestante2027: saldoValido.toString(),
      precoPedidoEmpresa: pedidoDec ? fmt2(pedidoDec) : null,
      aliqIcmsIssPct: fmt2(aliqLocalPct),
      pisCofins2026Pct: "0.00",
      cbsIbsRefPct: fmt2(cbsIbsRefPct),
      reducaoSetorialPct: fmt2(reducaoSetorialPct),
      redutorGovPct: fmt2(redutorGovPct),
      aliqEfetivaGovPct: "0.00",
      baseLimpa: fmt2(p26),
      icmsIss2026: "0.00",
      pisCofins2026: "0.00",
      icmsIss2027: "0.00",
      cbsIbs2027: "0.00",
      precoTetoCenarioA: fmt2(p26),
      precoTetoCenarioB: fmt2(p26),
      precoTeto2027: fmt2(p26),
      precoAprovado2027: fmt2(p26),
      deltaUnitario: "0.00",
      variacaoPct: "0.00",
      impactoSaldo2027: "0.00",
      excessoUnitario: fmt2(excessoUnit),
      excessoSaldoTotal: fmt2(excessoSaldo),
      ivaNaBaseIcmsIss: ivaNaBase,
      veredito,
      materialidade: "BAIXA_MATERIALIDADE",
      custoAdministrativoAditivo: fmt2(custoAditivo),
      orientacaoPratica,
      fundamentoLegal: fundamentoTrava ?? "LC nº 214/2025.",
      cascata: cascataTrava,
      avisoArredondamentoCascata: false,
    };
  }

  // 2. Equações exatas em 8 casas (decimal.js)
  const tLocal = aliqLocalPct.div(CEM);
  const umMenosTLocal = UM.minus(tLocal);
  const pis26 = input.regime2026 === "LUCRO_REAL" ? d("0.0925") : d("0.0365");
  const pis26Pct = pis26.mul(CEM);
  const redGov = redutorGovPct.div(CEM);
  const redSetorial = reducaoSetorialPct.div(CEM);

  const tGov = round8(
    cbsIbsRefPct.div(CEM).mul(UM.minus(redSetorial)).mul(UM.minus(redGov))
  );
  const aliqEfetivaGovPct = round2(tGov.mul(CEM));

  // Etapa 2: Expurgo de tributos de 2026 (STF Tema 69)
  const icmsIss2026 = round8(p26.mul(tLocal));
  const pisCofins2026 = round8(p26.mul(umMenosTLocal).mul(pis26));
  const baseLimpa = round8(p26.mul(umMenosTLocal).mul(UM.minus(pis26)));

  // Etapa 3: Recomposição 2027 — Cenários A e B
  const divisorLocal = umMenosTLocal.gt(ZERO) ? umMenosTLocal : UM;

  // Cenário A (Conservador — SEM IVA na base de ICMS/ISS)
  const subLocalA = round8(baseLimpa.div(divisorLocal));
  const icmsIss2027A = round8(subLocalA.minus(baseLimpa));
  const cbsIbs2027A = round8(baseLimpa.mul(tGov));
  const p27ARaw = round8(subLocalA.plus(cbsIbs2027A));

  // Cenário B (COM IVA na base de ICMS/ISS)
  const cbsIbs2027B = round8(baseLimpa.mul(tGov));
  const p27BRaw = round8(baseLimpa.plus(cbsIbs2027B).div(divisorLocal));
  const icmsIss2027B = round8(p27BRaw.minus(baseLimpa).minus(cbsIbs2027B));

  const p27A = round2(p27ARaw);
  const p27B = round2(p27BRaw);
  const p27Raw = ivaNaBase ? p27BRaw : p27ARaw;
  const p27 = ivaNaBase ? p27B : p27A;
  const icmsIss2027 = ivaNaBase ? icmsIss2027B : icmsIss2027A;
  const cbsIbs2027 = ivaNaBase ? cbsIbs2027B : cbsIbs2027A;

  const deltaUnitario = round2(p27.minus(p26));
  const variacaoPct = p26.gt(ZERO)
    ? round2(p27Raw.div(p26).minus(UM).mul(CEM))
    : ZERO;
  const impactoSaldo2027 = round2(deltaUnitario.mul(saldoValido));

  // Veredito + Proteção Anti-Ultra Petita
  let veredito: VereditoRecomposicao;
  let precoAprovado = p27;
  let excessoUnit = ZERO;

  if (!houvePedido || !pedidoDec) {
    if (deltaUnitario.lt(ZERO)) {
      veredito = "AGIR_DE_OFICIO";
      precoAprovado = p27;
    } else if (deltaUnitario.gt(ZERO)) {
      veredito = "AGUARDAR_REQUERIMENTO";
      precoAprovado = p26;
    } else {
      veredito = "SEM_ALTERACAO";
      precoAprovado = p26;
    }
  } else {
    const limiteAceite = p27.plus(tolerancia);
    const pediuAcimaDoTeto = pedidoDec.gt(limiteAceite);

    if (pediuAcimaDoTeto) {
      excessoUnit = round2(pedidoDec.minus(p27));
    }

    if (deltaUnitario.lt(ZERO)) {
      if (pediuAcimaDoTeto) {
        veredito = "INDEFERIMENTO_COM_OFICIO";
        precoAprovado = p27;
      } else {
        veredito = "DEFERIMENTO_INTEGRAL";
        precoAprovado = pedidoDec.lt(p27) ? pedidoDec : p27;
      }
    } else if (deltaUnitario.eq(ZERO)) {
      if (pediuAcimaDoTeto) {
        veredito = "INDEFERIMENTO";
        precoAprovado = p26;
      } else {
        veredito = "SEM_ALTERACAO";
        precoAprovado = pedidoDec.lt(p26) ? pedidoDec : p26;
      }
    } else {
      if (pediuAcimaDoTeto) {
        veredito = "DEFERIMENTO_PARCIAL";
        precoAprovado = p27;
      } else {
        veredito = "DEFERIMENTO_INTEGRAL";
        // Trava Anti-Ultra Petita: nunca conceder mais do que a empresa pediu
        precoAprovado = pedidoDec.lt(p27) ? pedidoDec : p27;
      }
    }
  }

  const excessoSaldo = round2(excessoUnit.mul(saldoValido));
  const materialidade: MaterialidadeRecomposicao = impactoSaldo2027
    .abs()
    .gte(custoAditivo)
    ? "PRIORITARIO"
    : "BAIXA_MATERIALIDADE";

  const orientacaoPratica = gerarOrientacaoPratica({
    veredito,
    p26,
    p27,
    precoAprovado,
    pedidoDec,
    impactoSaldo2027,
    excessoSaldo,
    materialidade,
  });

  const fonteRegraSetorial = codigoNcmNbs
    ? reducaoSetorialPct.gt(ZERO)
      ? `${input.tipoObjeto === "MERCADORIA" ? "NCM" : "NBS"} ${codigoNcmNbs} · Redução ${formatarNumeroPtBr(fmt2(reducaoSetorialPct))}% (RFB)`
      : `${input.tipoObjeto === "MERCADORIA" ? "NCM" : "NBS"} ${codigoNcmNbs} · Senado 61/2026`
    : reducaoSetorialPct.gt(ZERO)
      ? `Redução setorial ${formatarNumeroPtBr(fmt2(reducaoSetorialPct))}% · Art. 472`
      : input.dispensaPresencial
        ? "Senado 61/2026 · Sem redutor (presencial)"
        : "Senado 61/2026 · Art. 472 (-39,7%)";

  const cascata: EtapaCascataRecomposicao[] = [
    {
      ordem: 1,
      rotulo: "Preço atual do contrato (2026)",
      sinal: "",
      valor: fmt2(p26),
      fonte: "Informado por você",
      explicacao: "Valor unitário ou mensal vigente assinado antes de 2027.",
    },
    {
      ordem: 2,
      rotulo: `Retira ${nomeTributoLocal} (${formatarNumeroPtBr(fmt2(aliqLocalPct))}%) e PIS/Cofins (${formatarNumeroPtBr(fmt2(pis26Pct))}%) de 2026`,
      sinal: "-",
      valor: fmt2(baseLimpa),
      fonte: `Regra 2026 · STF Tema 69 (${input.regime2026 === "LUCRO_REAL" ? "Lucro Real" : "Lucro Presumido"})`,
      explicacao: `Remove ${formatarMoedaPtBr(fmt2(icmsIss2026))} de ${nomeTributoLocal} e ${formatarMoedaPtBr(fmt2(pisCofins2026))} de PIS/Cofins, chegando à base limpa sem tributos.`,
    },
    {
      ordem: 3,
      rotulo: `Mantém ${nomeTributoLocal} (${formatarNumeroPtBr(fmt2(aliqLocalPct))}% por dentro${ivaNaBase ? " · com IVA na base" : ""})`,
      sinal: "+",
      valor: fmt2(icmsIss2027),
      fonte: fonteAliqLocal,
      explicacao: ivaNaBase
        ? `Recompõe o ${nomeTributoLocal} considerando CBS+IBS dentro da base (Cenário B).`
        : `Recompõe o ${nomeTributoLocal} apenas sobre a base limpa, sem IVA na base (Cenário A).`,
    },
    {
      ordem: 4,
      rotulo: `Soma CBS + IBS Público (${formatarNumeroPtBr(fmt2(aliqEfetivaGovPct))}%)`,
      sinal: "+",
      valor: fmt2(cbsIbs2027),
      fonte: fonteRegraSetorial,
      explicacao: reducaoSetorialPct.eq(CEM)
        ? "Item com redução setorial de 100% (alíquota zero de CBS+IBS em 2027)."
        : `Aplica alíquota efetiva pública de ${formatarNumeroPtBr(tGov.mul(CEM).toFixed(4), 4)}% sobre a base limpa.`,
    },
  ];

  // Verifica se a soma visual das parcelas arredondadas em 2 casas difere em R$ 0,01 do P27
  const somaVisual2Casas = round2(
    round2(baseLimpa).plus(round2(icmsIss2027)).plus(round2(cbsIbs2027))
  );
  const avisoArredondamentoCascata = !somaVisual2Casas.eq(p27);

  const fundamentoLegal = [
    "LC nº 214/2025 (Arts. 374, 375 e 472)",
    "Resolução do Senado nº 61/2026 (CBS 10,4% + IBS 0,1%)",
    "STF Tema 69 (exclusão do ICMS/ISS da base de PIS/Cofins)",
    "Acórdão nº 3.290/2026-TCU-Plenário",
    input.fundamentoReceita ? `Base RFB: ${input.fundamentoReceita}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return {
    id,
    numeroContrato,
    fornecedor,
    descricao,
    tipoObjeto: input.tipoObjeto,
    codigoNcmNbs,
    regime2026: input.regime2026,
    assinatura: input.assinatura,
    trava: null,
    motivoTrava: null,
    houvePedido,
    precoAtual2026: fmt2(p26),
    saldoRestante2027: saldoValido.toString(),
    precoPedidoEmpresa: pedidoDec ? fmt2(pedidoDec) : null,
    aliqIcmsIssPct: fmt2(aliqLocalPct),
    pisCofins2026Pct: fmt2(pis26Pct),
    cbsIbsRefPct: fmt2(cbsIbsRefPct),
    reducaoSetorialPct: fmt2(reducaoSetorialPct),
    redutorGovPct: fmt2(redutorGovPct),
    aliqEfetivaGovPct: fmt2(aliqEfetivaGovPct),
    baseLimpa: fmt2(baseLimpa),
    icmsIss2026: fmt2(icmsIss2026),
    pisCofins2026: fmt2(pisCofins2026),
    icmsIss2027: fmt2(icmsIss2027),
    cbsIbs2027: fmt2(cbsIbs2027),
    precoTetoCenarioA: fmt2(p27A),
    precoTetoCenarioB: fmt2(p27B),
    precoTeto2027: fmt2(p27),
    precoAprovado2027: fmt2(precoAprovado),
    deltaUnitario: fmt2(deltaUnitario),
    variacaoPct: fmt2(variacaoPct),
    impactoSaldo2027: fmt2(impactoSaldo2027),
    excessoUnitario: fmt2(excessoUnit),
    excessoSaldoTotal: fmt2(excessoSaldo),
    ivaNaBaseIcmsIss: ivaNaBase,
    veredito,
    materialidade,
    custoAdministrativoAditivo: fmt2(custoAditivo),
    orientacaoPratica,
    fundamentoLegal,
    cascata,
    avisoArredondamentoCascata,
  };
}

function gerarOrientacaoPratica(params: {
  veredito: VereditoRecomposicao;
  p26: FiscalDecimal;
  p27: FiscalDecimal;
  precoAprovado: FiscalDecimal;
  pedidoDec: FiscalDecimal | null;
  impactoSaldo2027: FiscalDecimal;
  excessoSaldo: FiscalDecimal;
  materialidade: MaterialidadeRecomposicao;
}): string {
  const {
    veredito,
    p27,
    precoAprovado,
    pedidoDec,
    impactoSaldo2027,
    excessoSaldo,
    materialidade,
  } = params;

  switch (veredito) {
    case "AGIR_DE_OFICIO":
      return materialidade === "PRIORITARIO"
        ? `A carga tributária caiu: notifique a empresa de ofício (Art. 375) para reduzir o valor para ${formatarMoedaPtBr(fmt2(p27))} e recuperar ${formatarMoedaPtBr(fmt2(impactoSaldo2027.abs()))} no saldo de 2027.`
        : `Houve redução tributária para ${formatarMoedaPtBr(fmt2(p27))}, mas a economia no saldo (${formatarMoedaPtBr(fmt2(impactoSaldo2027.abs()))}) ficou abaixo do custo administrativo de aditivo — avalie conveniência ou agrupe com outros itens da Ata.`;
    case "INDEFERIMENTO_COM_OFICIO":
      return `Indefira o aumento pedido (${pedidoDec ? formatarMoedaPtBr(fmt2(pedidoDec)) : ""}) — economia evitada de ${formatarMoedaPtBr(fmt2(excessoSaldo))} — e abra revisão de ofício (Art. 375) para reduzir o preço para ${formatarMoedaPtBr(fmt2(p27))}.`;
    case "DEFERIMENTO_INTEGRAL":
      return `Pedido dentro do teto legal (${formatarMoedaPtBr(fmt2(p27))}). Pode deferir exatamente o valor solicitado de ${formatarMoedaPtBr(fmt2(precoAprovado))} (regra anti-ultra petita aplicada).`;
    case "DEFERIMENTO_PARCIAL":
      return `Aprovar somente até o teto legal de ${formatarMoedaPtBr(fmt2(p27))}, glosando o excesso de ${formatarMoedaPtBr(fmt2(excessoSaldo))} sobre o saldo de 2027.`;
    case "INDEFERIMENTO":
      return `Indefira o pedido e mantenha o preço atual, barrando ${formatarMoedaPtBr(fmt2(excessoSaldo))} indevidos no saldo de 2027.`;
    case "AGUARDAR_REQUERIMENTO":
      return `A carga tributária tende a subir até ${formatarMoedaPtBr(fmt2(p27))}, mas NÃO reajuste por conta própria: pelo Art. 374, aguarde requerimento formal comprovado da contratada.`;
    case "SEM_ALTERACAO":
      return "Impacto tributário neutro (0,00%). Mantenha o preço vigente do contrato sem necessidade de aditivo.";
  }
}

export function agruparPorContrato(
  resultados: ResultadoRecomposicaoContrato[]
): ResumoContratoAgrupado[] {
  const mapa = new Map<
    string,
    {
      numeroContrato: string;
      fornecedor: string;
      qtdItens: number;
      economiaOficio: FiscalDecimal;
      acrescimoAprovado: FiscalDecimal;
      excessoBarrado: FiscalDecimal;
      impactoLiquido: FiscalDecimal;
      piorVeredito: VereditoRecomposicao;
    }
  >();

  for (const item of resultados) {
    const numeroOriginal = item.numeroContrato.trim() || "SEM Nº CONTRATO";
    const chave = numeroOriginal.toUpperCase();
    const existente = mapa.get(chave);

    const p26 = d(item.precoAtual2026);
    const pAprov = d(item.precoAprovado2027);
    const saldo = d(item.saldoRestante2027);
    const impacto = d(item.impactoSaldo2027);
    const excesso = d(item.excessoSaldoTotal);

    const economiaItem =
      item.veredito === "AGIR_DE_OFICIO" ||
      item.veredito === "INDEFERIMENTO_COM_OFICIO"
        ? impacto.abs()
        : ZERO;

    const acrescimoItem =
      (item.veredito === "DEFERIMENTO_INTEGRAL" ||
        item.veredito === "DEFERIMENTO_PARCIAL") &&
      pAprov.gt(p26)
        ? round2(pAprov.minus(p26).mul(saldo))
        : ZERO;

    if (!existente) {
      mapa.set(chave, {
        numeroContrato: numeroOriginal,
        fornecedor: item.fornecedor,
        qtdItens: 1,
        economiaOficio: economiaItem,
        acrescimoAprovado: acrescimoItem,
        excessoBarrado: excesso,
        impactoLiquido: impacto,
        piorVeredito: item.veredito,
      });
    } else {
      existente.qtdItens += 1;
      existente.economiaOficio = existente.economiaOficio.plus(economiaItem);
      existente.acrescimoAprovado =
        existente.acrescimoAprovado.plus(acrescimoItem);
      existente.excessoBarrado = existente.excessoBarrado.plus(excesso);
      existente.impactoLiquido = existente.impactoLiquido.plus(impacto);
      if (
        PRIORIDADE_VEREDITO[item.veredito] >
        PRIORIDADE_VEREDITO[existente.piorVeredito]
      ) {
        existente.piorVeredito = item.veredito;
      }
    }
  }

  return Array.from(mapa.values())
    .sort(
      (a, b) =>
        PRIORIDADE_VEREDITO[b.piorVeredito] -
        PRIORIDADE_VEREDITO[a.piorVeredito]
    )
    .map((g) => ({
      numeroContrato: g.numeroContrato,
      fornecedor: g.fornecedor,
      qtdItens: g.qtdItens,
      economiaOficioTotal: fmt2(g.economiaOficio),
      acrescimoAprovadoTotal: fmt2(g.acrescimoAprovado),
      excessoBarradoTotal: fmt2(g.excessoBarrado),
      saldoImpactoLiquido: fmt2(g.impactoLiquido),
      piorVeredito: g.piorVeredito,
    }));
}

export function resumirCarteiraRecomposicao(
  resultados: ResultadoRecomposicaoContrato[],
  agrupados?: ResumoContratoAgrupado[]
): ResumoCarteiraRecomposicao {
  const grupos = agrupados ?? agruparPorContrato(resultados);
  let qtdAgirDeOficio = 0;
  let qtdIndeferirOuCortar = 0;
  let qtdDeferir = 0;
  let qtdBaixaMaterialidade = 0;

  let economiaOficio = ZERO;
  let excessoBarrado = ZERO;
  let acrescimoAprovado = ZERO;
  let impactoLiquido = ZERO;

  for (const item of resultados) {
    const impacto = d(item.impactoSaldo2027);
    const excesso = d(item.excessoSaldoTotal);
    const p26 = d(item.precoAtual2026);
    const pAprov = d(item.precoAprovado2027);
    const saldo = d(item.saldoRestante2027);

    if (
      item.veredito === "AGIR_DE_OFICIO" ||
      item.veredito === "INDEFERIMENTO_COM_OFICIO"
    ) {
      qtdAgirDeOficio += 1;
      economiaOficio = economiaOficio.plus(impacto.abs());
    }
    if (
      item.veredito === "INDEFERIMENTO" ||
      item.veredito === "INDEFERIMENTO_COM_OFICIO" ||
      item.veredito === "DEFERIMENTO_PARCIAL"
    ) {
      qtdIndeferirOuCortar += 1;
    }
    if (
      item.veredito === "DEFERIMENTO_INTEGRAL" ||
      item.veredito === "DEFERIMENTO_PARCIAL"
    ) {
      qtdDeferir += 1;
      if (pAprov.gt(p26)) {
        acrescimoAprovado = acrescimoAprovado.plus(
          round2(pAprov.minus(p26).mul(saldo))
        );
      }
    }
    if (item.materialidade === "BAIXA_MATERIALIDADE") {
      qtdBaixaMaterialidade += 1;
    }

    excessoBarrado = excessoBarrado.plus(excesso);
    impactoLiquido = impactoLiquido.plus(impacto);
  }

  return {
    totalItens: resultados.length,
    totalContratos: grupos.length,
    qtdAgirDeOficio,
    qtdIndeferirOuCortar,
    qtdDeferir,
    qtdBaixaMaterialidade,
    economiaOficioTotal: fmt2(economiaOficio),
    excessoBarradoTotal: fmt2(excessoBarrado),
    acrescimoAprovadoTotal: fmt2(acrescimoAprovado),
    saldoImpactoLiquido: fmt2(impactoLiquido),
  };
}

export const CENARIOS_EXEMPLO_RECOMPOSICAO: readonly InputRecomposicaoContrato[] = [
  {
    id: "ex-1",
    numeroContrato: "ARP 05/2026",
    fornecedor: "TechGov Distribuidora Ltda",
    descricao: "Notebooks corporativos 16GB RAM",
    tipoObjeto: "MERCADORIA",
    codigoNcmNbs: "84713019",
    regime2026: "LUCRO_REAL",
    assinatura: "ATE_2026",
    precoAtual2026: "1000.00",
    saldoRestante2027: "100",
    aliqIcmsIssPct: "18.00",
  },
  {
    id: "ex-2",
    numeroContrato: "ARP 05/2026",
    fornecedor: "Alimentos Brasil S.A.",
    descricao: "Arroz tipo 1 (Cesta Básica Nacional)",
    tipoObjeto: "MERCADORIA",
    codigoNcmNbs: "10063021",
    regime2026: "LUCRO_REAL",
    assinatura: "ATE_2026",
    precoAtual2026: "100.00",
    saldoRestante2027: "500",
    aliqIcmsIssPct: "18.00",
    reducaoSetorialPct: "100.00",
  },
  {
    id: "ex-3",
    numeroContrato: "CT 014/2026",
    fornecedor: "PrintService Soluções Ltda",
    descricao: "Manutenção preventiva de impressoras",
    tipoObjeto: "SERVICO",
    codigoNcmNbs: "120013900",
    regime2026: "LUCRO_PRESUMIDO",
    assinatura: "ATE_2026",
    precoAtual2026: "1000.00",
    saldoRestante2027: "12",
    precoPedidoEmpresa: "1063.32",
    aliqIcmsIssPct: "5.00",
  },
  {
    id: "ex-4",
    numeroContrato: "CT 029/2026",
    fornecedor: "Papelaria Central ME",
    descricao: "Material de expediente geral",
    tipoObjeto: "MERCADORIA",
    regime2026: "SIMPLES_DAS",
    assinatura: "ATE_2026",
    precoAtual2026: "1000.00",
    saldoRestante2027: "12",
    precoPedidoEmpresa: "1050.00",
    aliqIcmsIssPct: "18.00",
  },
  {
    id: "ex-5",
    numeroContrato: "CT 041/2026",
    fornecedor: "Posto Rodovia Combustíveis Ltda",
    descricao: "Óleo Diesel S10 (Tributação Monofásica)",
    tipoObjeto: "MERCADORIA",
    codigoNcmNbs: "27101921",
    regime2026: "LUCRO_REAL",
    assinatura: "ATE_2026",
    precoAtual2026: "6.20",
    saldoRestante2027: "10000",
    precoPedidoEmpresa: "6.50",
    aliqIcmsIssPct: "18.00",
    monofasico: true,
  },
];

export function gerarTextoDecisaoSei(r: ResultadoRecomposicaoContrato): string {
  const linhasCascata = r.cascata
    .map(
      (et) =>
        `  ${et.ordem}. ${et.sinal ? `(${et.sinal}) ` : ""}${et.rotulo}: ${formatarMoedaPtBr(et.valor)} [${et.fonte}]`
    )
    .join("\n");

  const blocoPedido = r.houvePedido && r.precoPedidoEmpresa
    ? `- Preço pleiteado pela contratada: ${formatarMoedaPtBr(r.precoPedidoEmpresa)}\n- Excesso apurado (glosa): ${formatarMoedaPtBr(r.excessoUnitario)}/unid (${formatarMoedaPtBr(r.excessoSaldoTotal)} no saldo de 2027)`
    : "- Tipo de análise: Revisão preventiva / de ofício pela Administração (sem requerimento prévio da contratada)";

  const tituloConclusao =
    r.veredito === "AGIR_DE_OFICIO"
      ? "CONCLUSÃO: REVISÃO DE OFÍCIO PARA REDUÇÃO DE PREÇO (ART. 375, LC 214/2025)"
      : r.veredito === "INDEFERIMENTO_COM_OFICIO"
        ? "CONCLUSÃO: INDEFERIMENTO DO PEDIDO DE ACRÉSCIMO E ABERTURA DE REVISÃO DE OFÍCIO PARA REDUÇÃO"
        : r.veredito === "DEFERIMENTO_INTEGRAL"
          ? "CONCLUSÃO: DEFERIMENTO INTEGRAL DO PEDIDO DE RECOMPOSIÇÃO"
          : r.veredito === "DEFERIMENTO_PARCIAL"
            ? "CONCLUSÃO: DEFERIMENTO PARCIAL COM GLOSA DO EXCESSO"
            : r.veredito === "INDEFERIMENTO"
              ? "CONCLUSÃO: INDEFERIMENTO DO PEDIDO DE RECOMPOSIÇÃO"
              : r.veredito === "AGUARDAR_REQUERIMENTO"
                ? "CONCLUSÃO: MANUTENÇÃO DO PREÇO ATUAL ATÉ EVENTUAL REQUERIMENTO COMPROVADO (ART. 374)"
                : "CONCLUSÃO: MANUTENÇÃO DO PREÇO VIGENTE (IMPACTO NEUTRO)";

  return [
    "DESPACHO TÉCNICO — ANÁLISE DE RECOMPOSIÇÃO TRIBUTÁRIA 2027 (LC Nº 214/2025)",
    "",
    `1. IDENTIFICAÇÃO DO INSTRUMENTO`,
    `- Contrato / ARP: ${r.numeroContrato}`,
    `- Contratada: ${r.fornecedor}`,
    `- Objeto / Item: ${r.descricao}${r.codigoNcmNbs ? ` (Código ${r.tipoObjeto === "MERCADORIA" ? "NCM" : "NBS"}: ${r.codigoNcmNbs})` : ""}`,
    `- Regime Tributário 2026: ${rotuloRegime2026(r.regime2026)}`,
    `- Vigência de assinatura: ${r.assinatura === "ATE_2026" ? "Firmado até 2026 (elegível à análise de transição)" : "Firmado já em 2027 (inelegível)"}`,
    `- Preço vigente (2026): ${formatarMoedaPtBr(r.precoAtual2026)} | Saldo restante em 2027: ${formatarNumeroPtBr(r.saldoRestante2027, 0)} unid./meses`,
    blocoPedido,
    "",
    "2. MEMORIAL DE CÁLCULO TRANSPARENTE (PRECISÃO DECIMAL · ROUND_HALF_EVEN)",
    linhasCascata,
    `  => Teto Legal Apurado 2027 (${r.ivaNaBaseIcmsIss ? "Cenário B - com IVA na base" : "Cenário A - conservador, sem IVA na base"}): ${formatarMoedaPtBr(r.precoTeto2027)} (variação de ${formatarNumeroPtBr(r.variacaoPct)}%)`,
    `  => Preço Aprovado / Recomendado 2027: ${formatarMoedaPtBr(r.precoAprovado2027)} | Impacto no saldo 2027: ${formatarMoedaPtBr(r.impactoSaldo2027)}`,
    "",
    "3. FUNDAMENTAÇÃO LEGAL",
    `- ${r.fundamentoLegal}`,
    r.motivoTrava ? `- Trava aplicada: ${r.motivoTrava}` : null,
    "",
    `4. ${tituloConclusao}`,
    r.orientacaoPratica,
  ]
    .filter((linha) => linha !== null)
    .join("\n");
}

export function gerarTextoNotificacaoEmpresa(
  r: ResultadoRecomposicaoContrato
): string {
  const cabecalho = `NOTIFICAÇÃO ADMINISTRATIVA — ${r.numeroContrato}\nÀ empresa: ${r.fornecedor}\nObjeto: ${r.descricao}\n`;

  if (
    r.veredito === "AGIR_DE_OFICIO" ||
    r.veredito === "INDEFERIMENTO_COM_OFICIO"
  ) {
    return [
      cabecalho,
      `Prezados(as),`,
      "",
      r.veredito === "INDEFERIMENTO_COM_OFICIO" && r.precoPedidoEmpresa
        ? `Em resposta ao pedido de recomposição protocolado no valor de ${formatarMoedaPtBr(r.precoPedidoEmpresa)}, comunicamos seu INDEFERIMENTO, visto que a entrada em vigor da Reforma Tributária em 2027 resultou em REDUÇÃO efetiva da carga tributária aplicável às compras governamentais.`
        : `Comunicamos que, em revisão preventiva dos contratos vigentes firmados até 2026, apurou-se redução efetiva da carga tributária incidente sobre o objeto contratado a partir de 2027.`,
      "",
      `Com fundamento nos Arts. 375 e 472 da Lei Complementar nº 214/2025 (redutor governamental de ${formatarNumeroPtBr(r.redutorGovPct)}%), na Resolução do Senado nº 61/2026 e no Tema 69 do STF, o preço unitário justo readequado passa de ${formatarMoedaPtBr(r.precoAtual2026)} para ${formatarMoedaPtBr(r.precoTeto2027)} (variação de ${formatarNumeroPtBr(r.variacaoPct)}%), gerando economia estimada de ${formatarMoedaPtBr(fmt2(d(r.impactoSaldo2027).abs()))} no saldo remanescente de 2027.`,
      "",
      `Solicitamos manifestação formal no prazo de 5 (cinco) dias úteis para formalização do Termo Aditivo de readequação de ofício ou apresentação de memória fiscal comprobatória divergente.`,
      "",
      `Atenciosamente,`,
      `Gestão de Contratos / Setor de Licitações`,
    ].join("\n");
  }

  if (r.veredito === "DEFERIMENTO_INTEGRAL") {
    return [
      cabecalho,
      `Prezados(as),`,
      "",
      `Comunicamos o DEFERIMENTO INTEGRAL do pedido de recomposição tributária referente ao ${r.numeroContrato}, passando o valor unitário de ${formatarMoedaPtBr(r.precoAtual2026)} para ${formatarMoedaPtBr(r.precoAprovado2027)}, conforme memória de cálculo baseada nos Arts. 374 e 472 da LC nº 214/2025 e Resolução do Senado nº 61/2026.`,
      "",
      `Encaminharemos a minuta do Termo Aditivo para assinatura eletrônica.`,
      "",
      `Atenciosamente,`,
      `Gestão de Contratos / Setor de Licitações`,
    ].join("\n");
  }

  if (r.veredito === "DEFERIMENTO_PARCIAL") {
    return [
      cabecalho,
      `Prezados(as),`,
      "",
      `Comunicamos o DEFERIMENTO PARCIAL do pedido de recomposição tributária. Considerando o expurgo de PIS/Cofins de 2026 (STF Tema 69) e a aplicação do redutor de compras públicas de ${formatarNumeroPtBr(r.redutorGovPct)}% (Art. 472, LC nº 214/2025), o teto legal apurado é de ${formatarMoedaPtBr(r.precoTeto2027)} (glosa de ${formatarMoedaPtBr(r.excessoUnitario)}/unid frente ao pleito de ${r.precoPedidoEmpresa ? formatarMoedaPtBr(r.precoPedidoEmpresa) : ""}).`,
      "",
      `Solicitamos confirmação de concordância no prazo de 5 (cinco) dias úteis para lavratura do Termo Aditivo.`,
      "",
      `Atenciosamente,`,
      `Gestão de Contratos / Setor de Licitações`,
    ].join("\n");
  }

  return [
    cabecalho,
    `Prezados(as),`,
    "",
    `Comunicamos que, após análise técnica nos termos da LC nº 214/2025, mantém-se inalterado o valor contratual vigente de ${formatarMoedaPtBr(r.precoAtual2026)}.`,
    r.motivoTrava ? `Fundamento: ${r.motivoTrava}` : r.orientacaoPratica,
    "",
    `Atenciosamente,`,
    `Gestão de Contratos / Setor de Licitações`,
  ].join("\n");
}
