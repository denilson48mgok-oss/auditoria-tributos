import { describe, expect, it } from "vitest";
import type {
  ConfigSessaoAuditoria,
  InputCalculoItem,
  OpcaoClassificacaoFiscal,
} from "../../../types/auditoria";
import {
  AVISO_NAO_CUMULATIVIDADE_2026_2027,
  DecimalFiscal,
  arredondarAliquotaPublicada,
  arredondarValorFiscal,
  auditarItem,
  auditarLote,
  calcularBaseUnificada,
  calcularProjecao2026Para2027,
  criarConfigSessaoPadrao,
  d,
  fmt2,
  fmt4,
} from "../index";

function configSp2027(
  overrides?: Partial<ConfigSessaoAuditoria>
): ConfigSessaoAuditoria {
  return criarConfigSessaoPadrao({
    anoFiscal: 2027,
    uf: "SP",
    icmsPct: "18.00",
    issPct: "5.00",
    toleranciaReais: "0.01",
    ivaNaBaseIcmsIss: false,
    ...overrides,
  });
}

describe("Motor Fiscal ADR003 — 8 Testes Obrigatórios (SPECS §6) e Precisão Decimal", () => {
  it("Teste 1 (SPECS §6): Pregão Eletrônico 2027, Bem, Regime Normal, SP 18%, elegível ao redutor de 39,7% (OK)", () => {
    const config = configSp2027();
    const input: InputCalculoItem = {
      id: "item-1",
      numeroItem: "01",
      descricao: "Notebook Corporativo",
      codigoNcmNbs: "84713012",
      tipoOperacao: "BEM",
      quantidade: "10",
      recolheCbsIbsPorFora: true,
      dispensaPresencial: false,
      valorLiquidoBase: "100.00",
      precoFinalProposto: "128.28",
      estadoRegraNcm: "PADRAO_SEM_EXCECAO",
    };

    const res = auditarItem(input, config);

    expect(res.aplicaRedutorGov).toBe(true);
    expect(res.motivoBloqueioRedutor).toBeNull();
    expect(res.alerta).toBe("OK");

    // Alíquotas 2027 com redutor 39,7% (fator 0,603) e ROUND_HALF_EVEN
    expect(res.cenarioAtivo.demonstrativoGov.aliqCbsSemRedutorPct).toBe("10.4000");
    expect(res.cenarioAtivo.demonstrativoGov.aliqIbsUfSemRedutorPct).toBe("0.0500");
    expect(res.cenarioAtivo.demonstrativoGov.aliqIbsMunSemRedutorPct).toBe("0.0500");
    expect(res.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct).toBe("6.2712");
    expect(res.cenarioAtivo.demonstrativoGov.aliqIbsUfEfetivaPct).toBe("0.0302");
    expect(res.cenarioAtivo.demonstrativoGov.aliqIbsMunEfetivaPct).toBe("0.0302");

    // Parcelas e economia Art. 472
    expect(res.cenarioAtivo.valorLiquidoAuditado).toBe("100.00");
    expect(res.cenarioAtivo.baseCalculoIcmsIss).toBe("121.95");
    expect(res.cenarioAtivo.valorIcmsIss).toBe("21.95");
    expect(res.cenarioAtivo.demonstrativoGov.vCbsEfetivo).toBe("6.27");
    expect(res.cenarioAtivo.demonstrativoGov.vIbsUfEfetivo).toBe("0.03");
    expect(res.cenarioAtivo.demonstrativoGov.vIbsMunEfetivo).toBe("0.03");
    expect(res.cenarioAtivo.demonstrativoGov.vIbsTotalEfetivo).toBe("0.06");
    expect(res.cenarioAtivo.demonstrativoGov.economiaRedutorGov).toBe("4.17");

    expect(res.cenarioAtivo.precoUnitarioAuditado).toBe("128.28");
    expect(res.cenarioAtivo.precoTotalAuditado).toBe("1282.80");
    expect(res.cenarioAtivo.diferencaUnitariaReais).toBe("0.00");
    expect(res.cenarioAtivo.diferencaTotalReais).toBe("0.00");
  });

  it("Teste 2 (SPECS §6): Detecção de REDUTOR_ESQUECIDO via preço cheio e via alíquota declarada (±0,05 p.p.)", () => {
    const config = configSp2027();

    // 2A: Licitante aplicou alíquota cheia 10,50% no preço (121.95 + 10.50 = 132.45)
    const inputPrecoCheio: InputCalculoItem = {
      id: "item-2a",
      numeroItem: "02",
      descricao: "Cadeira Ergonômica",
      codigoNcmNbs: "94013090",
      tipoOperacao: "BEM",
      quantidade: "5",
      recolheCbsIbsPorFora: true,
      dispensaPresencial: false,
      valorLiquidoBase: "100.00",
      precoFinalProposto: "132.45",
      estadoRegraNcm: "PADRAO_SEM_EXCECAO",
    };

    const resPreco = auditarItem(inputPrecoCheio, config);
    expect(resPreco.aplicaRedutorGov).toBe(true);
    expect(resPreco.alerta).toBe("REDUTOR_ESQUECIDO");
    expect(resPreco.cenarioAtivo.precoUnitarioAuditado).toBe("128.28");
    expect(resPreco.cenarioAtivo.diferencaUnitariaReais).toBe("4.17");
    expect(resPreco.cenarioAtivo.diferencaTotalReais).toBe("20.85");

    // 2B: Detecção por alíquota declarada dentro de ±0,05 p.p. da cheia (10,48% vs 10,50%)
    const inputAliqDeclarada: InputCalculoItem = {
      id: "item-2b",
      numeroItem: "02B",
      descricao: "Mesa de Escritório",
      tipoOperacao: "BEM",
      quantidade: "2",
      recolheCbsIbsPorFora: true,
      dispensaPresencial: false,
      precoFinalProposto: "132.40",
      aliquotaDeclaradaCbsIbsPct: "10.48",
    };

    const resDecl = auditarItem(inputAliqDeclarada, config);
    expect(resDecl.cenarioAtivo.modoEngenhariaReversa).toBe(true);
    expect(resDecl.alerta).toBe("REDUTOR_ESQUECIDO");
  });

  it("Teste 3 (SPECS §6): Simples Nacional / MEI — Art. 472, III bloqueia redutor e detecta SIMPLES_REDUTOR_INDEVIDO", () => {
    const config = configSp2027();

    // 3A: Simples Nacional conforme usando DAS 6,00% (100 / 0.94 = 106.38)
    const inputSimplesOk: InputCalculoItem = {
      id: "item-3a",
      numeroItem: "03",
      descricao: "Serviço de Manutenção Predial",
      tipoOperacao: "SERVICO",
      quantidade: "4",
      recolheCbsIbsPorFora: false,
      dispensaPresencial: false,
      valorLiquidoBase: "100.00",
      aliquotaDasSimplesPct: "6.00",
      precoFinalProposto: "106.38",
    };

    const resOk = auditarItem(inputSimplesOk, config);
    expect(resOk.aplicaRedutorGov).toBe(false);
    expect(resOk.motivoBloqueioRedutor).toContain("Art. 472, III");
    expect(resOk.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct).toBe("0.0000");
    expect(resOk.cenarioAtivo.demonstrativoGov.aliqIbsUfEfetivaPct).toBe("0.0000");
    expect(resOk.cenarioAtivo.demonstrativoGov.economiaRedutorGov).toBe("0.00");
    expect(resOk.cenarioAtivo.precoUnitarioAuditado).toBe("106.38");
    expect(resOk.alerta).toBe("OK");

    // 3B: Simples aplicou indevidamente redutor 39,7% no DAS (100 / (1 - 0.06 * 0.603) = 103.75)
    const resDasReduzido = auditarItem(
      { ...inputSimplesOk, id: "item-3b", precoFinalProposto: "103.75" },
      config
    );
    expect(resDasReduzido.alerta).toBe("SIMPLES_REDUTOR_INDEVIDO");

    // 3C: Simples destacou CBS/IBS reduzido por fora (aliquotaDeclarada = 6,33% e preço = 112,71)
    const resPorForaIndevido = auditarItem(
      {
        id: "item-3c",
        numeroItem: "03C",
        descricao: "Fornecimento MEI/Simples",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: false,
        dispensaPresencial: false,
        aliquotaDasSimplesPct: "6.00",
        aliquotaDeclaradaCbsIbsPct: "6.33",
        precoFinalProposto: "112.71",
      },
      config
    );
    expect(resPorForaIndevido.alerta).toBe("SIMPLES_REDUTOR_INDEVIDO");
    expect(resPorForaIndevido.cenarioAtivo.precoUnitarioAuditado).toBe("106.38");

    // 3D: Simples sem aliquotaDasSimplesPct usa t_in (ISS 5% -> 100 / 0.95 = 105.26)
    const resSemDas = auditarItem(
      {
        id: "item-3d",
        numeroItem: "03D",
        descricao: "Serviço Simples sem DAS explícito",
        tipoOperacao: "SERVICO",
        quantidade: "1",
        recolheCbsIbsPorFora: false,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        precoFinalProposto: "105.26",
      },
      config
    );
    expect(resSemDas.cenarioAtivo.precoUnitarioAuditado).toBe("105.26");
    expect(resSemDas.alerta).toBe("OK");
  });

  it("Teste 4 (SPECS §6): Dispensa Presencial — Art. 472, I bloqueia redutor de 39,7% mantendo alíquota cheia", () => {
    const config = configSp2027();
    const input: InputCalculoItem = {
      id: "item-4",
      numeroItem: "04",
      descricao: "Aquisição Emergencial Presencial",
      tipoOperacao: "BEM",
      quantidade: "3",
      recolheCbsIbsPorFora: true,
      dispensaPresencial: true,
      valorLiquidoBase: "100.00",
      precoFinalProposto: "132.45",
    };

    const res = auditarItem(input, config);
    expect(res.aplicaRedutorGov).toBe(false);
    expect(res.motivoBloqueioRedutor).toContain("Art. 472, I");
    expect(res.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct).toBe("10.4000");
    expect(res.cenarioAtivo.demonstrativoGov.aliqIbsUfEfetivaPct).toBe("0.0500");
    expect(res.cenarioAtivo.demonstrativoGov.aliqIbsMunEfetivaPct).toBe("0.0500");
    expect(res.cenarioAtivo.demonstrativoGov.economiaRedutorGov).toBe("0.00");
    expect(res.cenarioAtivo.precoUnitarioAuditado).toBe("132.45");
    expect(res.alerta).toBe("OK");
  });

  it("Teste 5 (SPECS §6): Alíquota Monofásica (Art. 472, II), Redutor Setorial Cumulativo e REVISAO_MANUAL_NCM", () => {
    const config = configSp2027();

    // 5A: Monofásico com alíquota fixa bloqueia redutor gov (Art. 472, II)
    const opcaoMonofasica: OpcaoClassificacaoFiscal = {
      cltrId: 901,
      cClassTrib: "620001",
      cst: "620",
      descricao: "Combustível monofásico",
      tipoAliquota: "Fixa",
      reducaoCbsPct: "0.00",
      reducaoIbsPct: "0.00",
      aliquotaUniformeMonofasica: true,
      aliquotaFixaCbsPct: "8.0000",
      aliquotaFixaIbsUfPct: "2.0000",
      aliquotaFixaIbsMunPct: "0.0000",
      fundamentoLegal: "LC 214/2025, art. 172 e art. 472, II",
    };

    const resMono = auditarItem(
      {
        id: "item-5a",
        numeroItem: "05A",
        descricao: "Óleo Diesel S10",
        codigoNcmNbs: "27101921",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        opcaoClassificacao: opcaoMonofasica,
        estadoRegraNcm: "UNIVOCA",
      },
      config
    );

    expect(resMono.aplicaRedutorGov).toBe(false);
    expect(resMono.motivoBloqueioRedutor).toContain("Art. 472, II");
    expect(resMono.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct).toBe("8.0000");
    expect(resMono.cenarioAtivo.demonstrativoGov.aliqIbsUfEfetivaPct).toBe("2.0000");
    expect(resMono.cenarioAtivo.demonstrativoGov.aliqIbsMunEfetivaPct).toBe("0.0000");

    // 5B: Redução setorial de 60% combinada com redutor gov 39,7%: 10.40 * 0.40 * 0.603 = 2.5085%
    const opcaoSetorial60: OpcaoClassificacaoFiscal = {
      cltrId: 201,
      cClassTrib: "200028",
      cst: "200",
      descricao: "Dispositivo médico com redução de 60%",
      tipoAliquota: "Reduzida",
      reducaoCbsPct: "60.00",
      reducaoIbsPct: "60.00",
      aliquotaUniformeMonofasica: false,
      fundamentoLegal: "LC 214/2025, art. 144 e Anexo XII",
    };

    const resSetorial = auditarItem(
      {
        id: "item-5b",
        numeroItem: "05B",
        descricao: "Kit Hospitalar",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "1000.00",
        opcaoClassificacao: opcaoSetorial60,
        estadoRegraNcm: "UNIVOCA",
      },
      config
    );

    expect(resSetorial.aplicaRedutorGov).toBe(true);
    expect(resSetorial.cenarioAtivo.demonstrativoGov.aliqCbsSemRedutorPct).toBe("4.1600");
    expect(resSetorial.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct).toBe("2.5085");
    expect(resSetorial.cenarioAtivo.demonstrativoGov.aliqIbsUfEfetivaPct).toBe("0.0121");
    expect(resSetorial.cenarioAtivo.demonstrativoGov.aliqIbsMunEfetivaPct).toBe("0.0121");

    // 5C: MULTIPLAS_REGRAS sem seleção explícita -> REVISAO_MANUAL_NCM
    const resRevisao = auditarItem(
      {
        id: "item-5c",
        numeroItem: "05C",
        descricao: "Produto Alimentício Ambíguo",
        codigoNcmNbs: "04021010",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        estadoRegraNcm: "MULTIPLAS_REGRAS",
        opcaoClassificacao: null,
        opcoesDisponiveisNcm: [opcaoSetorial60],
      },
      config
    );

    expect(resRevisao.alerta).toBe("REVISAO_MANUAL_NCM");
  });

  it("Teste 6 (SPECS §6): DIVERGENCIA_BASE (IVA na base ICMS/ISS), Serviço ISS 5%, DIVERGENCIA_VALOR e tolerância", () => {
    const config = configSp2027({ toleranciaReais: "0.02" });

    // Cenário conservador = 128.28; Cenário alternativo (IVA na base ICMS 18%) = (100 + 6.33)/0.82 = 129.67
    const resDivBase = auditarItem(
      {
        id: "item-6a",
        numeroItem: "06A",
        descricao: "Switch Gerenciável",
        tipoOperacao: "BEM",
        quantidade: "2",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        precoFinalProposto: "129.67",
      },
      config
    );

    expect(resDivBase.cenarioAtivo.ivaNaBaseIcmsIss).toBe(false);
    expect(resDivBase.cenarioAtivo.precoUnitarioAuditado).toBe("128.28");
    expect(resDivBase.cenarioAlternativo.ivaNaBaseIcmsIss).toBe(true);
    expect(resDivBase.cenarioAlternativo.precoUnitarioAuditado).toBe("129.67");
    expect(resDivBase.alerta).toBe("DIVERGENCIA_BASE");

    // Serviço com ISS 5%: V_liq = 100 -> base ISS = 100 / 0.95 = 105.26, + 6.33 = 111.59
    const resServicoTol = auditarItem(
      {
        id: "item-6b",
        numeroItem: "06B",
        descricao: "Consultoria de TI",
        tipoOperacao: "SERVICO",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        precoFinalProposto: "111.61", // 0.02 acima, dentro da tolerância 0.02
      },
      config
    );
    expect(resServicoTol.cenarioAtivo.aliquotaIcmsIssAplicadaPct).toBe("5.00");
    expect(resServicoTol.cenarioAtivo.precoUnitarioAuditado).toBe("111.59");
    expect(resServicoTol.alerta).toBe("OK");

    // DIVERGENCIA_VALOR e INCONSISTENCIA_ENTRADA
    const resDivValor = auditarItem(
      {
        id: "item-6c",
        numeroItem: "06C",
        descricao: "Item Sobrepreço",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        precoFinalProposto: "150.00",
      },
      config
    );
    expect(resDivValor.alerta).toBe("DIVERGENCIA_VALOR");

    const resInconsistente = auditarItem(
      {
        id: "item-6d",
        numeroItem: "06D",
        descricao: "Item Inválido",
        tipoOperacao: "BEM",
        quantidade: "0",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
      },
      config
    );
    expect(resInconsistente.alerta).toBe("INCONSISTENCIA_ENTRADA");
  });

  it("Teste 7 (SPECS §6): Engenharia Reversa (Prioridades 1, 2 e 3) e Projeção 2026 -> 2027", () => {
    const config = configSp2027();

    // Prioridade 1: precoReferencia2026 = 100.00 (BEM, ICMS 18% + PIS/COFINS 9.25% = 27.25% -> V_liq = 72.75)
    // 2027 com redutor: 72.75 / 0.82 = 88.72 + CBS 4.56 + IBSUF 0.02 + IBSMun 0.02 = 93.32
    const resPrio1 = auditarItem(
      {
        id: "item-7a",
        numeroItem: "07A",
        descricao: "Papel A4 (Histórico 2026)",
        tipoOperacao: "BEM",
        quantidade: "100",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        precoReferencia2026: "100.00",
        precoFinalProposto: "93.32",
      },
      config
    );

    expect(resPrio1.cenarioAtivo.modoEngenhariaReversa).toBe(true);
    expect(resPrio1.cenarioAtivo.valorLiquidoAuditado).toBe("72.75");
    expect(resPrio1.cenarioAtivo.precoUnitarioAuditado).toBe("93.32");
    expect(resPrio1.alerta).toBe("OK");
    expect(resPrio1.projecao2026_2027).not.toBeNull();
    expect(resPrio1.projecao2026_2027?.valorLiquido2026Expurgado).toBe("72.75");
    expect(resPrio1.projecao2026_2027?.preco2027ProjetadoComRedutor).toBe("93.32");
    expect(resPrio1.projecao2026_2027?.variacaoPct).toBe("-6.68");
    expect(resPrio1.projecao2026_2027?.avisoNaoCumulatividade).toBe(
      AVISO_NAO_CUMULATIVIDADE_2026_2027
    );

    // Projeção direta para SERVICO (3.65% PIS/COFINS + 5% ISS = 8.65% expurgado)
    const projServ = calcularProjecao2026Para2027({
      precoReferencia2026: "100.00",
      tipoOperacao: "SERVICO",
      aliquotaIcmsIssPct: "5.00",
    });
    expect(projServ.valorLiquido2026Expurgado).toBe("91.35");
    expect(projServ.avisoNaoCumulatividade).toContain("não cumulatividade plena");

    // Prioridade 2: sem valorLiquidoBase, com precoFinalProposto e aliquotaDeclaradaCbsIbsPct (cenário alternativo)
    const configAlt = configSp2027({ ivaNaBaseIcmsIss: true });
    const resPrio2Alt = auditarItem(
      {
        id: "item-7b",
        numeroItem: "07B",
        descricao: "Equipamento (Prioridade 2 Alternativo)",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        precoFinalProposto: "134.76", // (100 + 10.50) / 0.82 = 134.756 -> 134.76
        aliquotaDeclaradaCbsIbsPct: "10.50",
      },
      configAlt
    );
    expect(resPrio2Alt.cenarioAtivo.modoEngenhariaReversa).toBe(true);
    expect(resPrio2Alt.cenarioAtivo.valorLiquidoAuditado).toBe("100.00");
    expect(resPrio2Alt.cenarioAtivo.precoUnitarioAuditado).toBe("129.67");
    expect(resPrio2Alt.alerta).toBe("REDUTOR_ESQUECIDO");

    // Prioridade 3: apenas precoFinalProposto
    const resPrio3 = auditarItem(
      {
        id: "item-7c",
        numeroItem: "07C",
        descricao: "Material Decomposição Legal",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        precoFinalProposto: "128.28",
      },
      config
    );
    expect(resPrio3.cenarioAtivo.modoEngenhariaReversa).toBe(true);
    expect(resPrio3.cenarioAtivo.valorLiquidoAuditado).toBe("100.00");
    expect(resPrio3.cenarioAtivo.valorIcmsIss).toBe("21.95");
    expect(resPrio3.cenarioAtivo.demonstrativoGov.vCbsEfetivo).toBe("6.27");
    expect(resPrio3.alerta).toBe("OK");
  });

  it("Teste 8 (SPECS §6): Transição 2033, Base Unificada, Memória SEI/TCE e Arredondamento ADR003 (ROUND_HALF_EVEN)", () => {
    // 8A: Transição 2033 (ICMS/ISS zerado, CBS 10.40, IBS UF 10.50, IBS Mun 6.50, redutor 39,7%)
    const config2033 = configSp2027({ anoFiscal: 2033 });
    const opcaoItem: OpcaoClassificacaoFiscal = {
      cltrId: 1,
      cClassTrib: "000001",
      cst: "000",
      descricao: "Tributação integral",
      tipoAliquota: "Padrão",
      reducaoCbsPct: "0.00",
      reducaoIbsPct: "0.00",
      aliquotaUniformeMonofasica: false,
      fundamentoLegal: "LC 214/2025, art. 472",
    };

    const res2033 = auditarItem(
      {
        id: "item-8a",
        numeroItem: "08",
        descricao: "Licença Perpétua (Cenário 2033)",
        codigoNcmNbs: "85234990",
        tipoOperacao: "BEM",
        quantidade: "2",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "100.00",
        freteEncargos: "10.00",
        impostoSeletivo: "5.00",
        descontoIncondicional: "10.00",
        ipi: "5.00", // V_liq = 100 + 10 + 5 - 10 - 5 = 100.00
        precoFinalProposto: "116.52",
        opcaoClassificacao: opcaoItem,
      },
      config2033
    );

    expect(res2033.cenarioAtivo.valorLiquidoAuditado).toBe("100.00");
    expect(res2033.cenarioAtivo.aliquotaIcmsIssAplicadaPct).toBe("0.00");
    expect(res2033.cenarioAtivo.valorIcmsIss).toBe("0.00");
    expect(res2033.cenarioAtivo.demonstrativoGov.aliqCbsEfetivaPct).toBe("6.2712");
    expect(res2033.cenarioAtivo.demonstrativoGov.aliqIbsUfEfetivaPct).toBe("6.3315");
    expect(res2033.cenarioAtivo.demonstrativoGov.aliqIbsMunEfetivaPct).toBe("3.9195");
    expect(res2033.cenarioAtivo.precoUnitarioAuditado).toBe("116.52");
    expect(res2033.cenarioAtivo.demonstrativoGov.economiaRedutorGov).toBe("10.88");
    expect(res2033.alerta).toBe("OK");

    // Verificação de Memória SEI/TCE obrigatória
    expect(res2033.equacoesPassoAPasso.length).toBeGreaterThanOrEqual(5);
    expect(res2033.memoriaCalculoTextoFormal).toContain("14.133/2021");
    expect(res2033.memoriaCalculoTextoFormal).toContain("214/2025");
    expect(res2033.memoriaCalculoTextoFormal).toContain("art. 472");
    expect(res2033.memoriaCalculoTextoFormal).toContain("61/2026");
    expect(res2033.memoriaCalculoTextoFormal).toContain("000001");
    expect(res2033.memoriaCalculoTextoFormal).toContain("Ação Sugerida:");

    // 8B: BaseCalculoUnificada piso zero
    expect(
      calcularBaseUnificada("50.00", "0", "0", "80.00", "10.00").toFixed(2)
    ).toBe("0.00");

    // 8C: Arredondamento ADR003 (precision 34, ROUND_HALF_EVEN, sanitização PT-BR)
    expect(DecimalFiscal.precision).toBe(34);
    expect(DecimalFiscal.rounding).toBe(DecimalFiscal.ROUND_HALF_EVEN);
    expect(fmt2("1.005")).toBe("1.00");
    expect(fmt2("1.015")).toBe("1.02");
    expect(fmt2("2.345")).toBe("2.34");
    expect(fmt2("2.355")).toBe("2.36");
    expect(fmt4("0.03015")).toBe("0.0302");
    expect(fmt4("0.03025")).toBe("0.0302");
    expect(arredondarValorFiscal(d("0.1").plus(d("0.2"))).toFixed(2)).toBe("0.30");
    expect(arredondarAliquotaPublicada("39,7%").toFixed(4)).toBe("39.7000");
    expect(fmt2("R$ 1.234,56")).toBe("1234.56");

    // Entradas PT-BR diretamente no motor fiscal
    const resPtBr = auditarItem(
      {
        id: "item-8b",
        numeroItem: "08B",
        descricao: "Entrada PT-BR",
        tipoOperacao: "BEM",
        quantidade: "10",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        valorLiquidoBase: "R$ 100,00",
        precoFinalProposto: "128,28",
      },
      configSp2027()
    );
    expect(resPtBr.alerta).toBe("OK");
    expect(resPtBr.cenarioAtivo.precoTotalAuditado).toBe("1282.80");

    // auditarLote preserva múltiplos itens
    const lote = auditarLote([res2033.input], config2033);
    expect(lote).toHaveLength(1);
    expect(lote[0].alerta).toBe("OK");
  });

  it("Teste 9 (Bugfix Art. 472, II & Redução Setorial Manual): Monofásico trava redutor em Óleo Diesel S-10 (OK) e reducaoSetorialPct aplica desconto", () => {
    const config = configSp2027();

    // Sem flag monofasico no NCM 27101921 (alíquota cheia 10,50%): 100 / 0.82 + 10.50 = 132.45
    const resDiesel = auditarItem(
      {
        id: "diesel-s10",
        numeroItem: "10",
        descricao: "Óleo Diesel S-10",
        codigoNcmNbs: "27101921",
        tipoOperacao: "BEM",
        quantidade: "100",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        monofasico: true,
        valorLiquidoBase: "100.00",
        precoFinalProposto: "132.45",
      },
      config
    );
    expect(resDiesel.aplicaRedutorGov).toBe(false);
    expect(resDiesel.motivoBloqueioRedutor).toContain("Art. 472, II");
    expect(resDiesel.alerta).toBe("OK");

    // Redução setorial manual 100% (cesta básica): CBS/IBS = 0.00, preço = 100 / 0.82 = 121.95
    const resCestaManual = auditarItem(
      {
        id: "cesta-manual",
        numeroItem: "11",
        descricao: "Item Cesta Básica Manual",
        tipoOperacao: "BEM",
        quantidade: "1",
        recolheCbsIbsPorFora: true,
        dispensaPresencial: false,
        reducaoSetorialPct: "100",
        valorLiquidoBase: "100.00",
        precoFinalProposto: "121.95",
      },
      config
    );
    expect(resCestaManual.cenarioAtivo.demonstrativoGov.vCbsEfetivo).toBe("0.00");
    expect(resCestaManual.cenarioAtivo.demonstrativoGov.vIbsTotalEfetivo).toBe("0.00");
    expect(resCestaManual.alerta).toBe("OK");
  });
});
