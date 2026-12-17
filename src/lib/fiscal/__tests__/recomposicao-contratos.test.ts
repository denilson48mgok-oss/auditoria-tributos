import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import {
  CENARIOS_EXEMPLO_RECOMPOSICAO,
  agruparPorContrato,
  calcularRecomposicaoContrato,
  gerarTextoDecisaoSei,
  gerarTextoNotificacaoEmpresa,
  resumirCarteiraRecomposicao,
} from "@/lib/fiscal/recomposicao-contratos";
import {
  exportarRelatorioRecomposicaoXlsx,
  gerarPlanilhaModeloRecomposicao,
  lerPlanilhaRecomposicao,
} from "@/lib/fiscal/recomposicao-excel";

describe("Motor Recomposição de Contratos e Atas (Art. 374/375 LC 214/2025)", () => {
  it("Vetor 1: Mercadoria LR 18% sem pedido (P26=1000, saldo=100) -> AGIR_DE_OFICIO", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "100",
      aliqIcmsIssPct: "18.00",
    });

    expect(r.baseLimpa).toBe("744.15");
    expect(r.icmsIss2027).toBe("163.35");
    expect(r.cbsIbs2027).toBe("47.12");
    expect(r.precoTetoCenarioA).toBe("954.62");
    expect(r.precoTetoCenarioB).toBe("964.96");
    expect(r.precoTeto2027).toBe("954.62");
    expect(r.variacaoPct).toBe("-4.54");
    expect(r.impactoSaldo2027).toBe("-4538.00");
    expect(r.veredito).toBe("AGIR_DE_OFICIO");
    expect(r.materialidade).toBe("PRIORITARIO");
    expect(r.cascata).toHaveLength(4);
  });

  it("Vetor 2: Mercadoria LR 18% + pedido inflado 1063.32 (saldo=100) -> INDEFERIMENTO_COM_OFICIO", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "100",
      precoPedidoEmpresa: "1063.32",
      aliqIcmsIssPct: "18.00",
    });

    expect(r.precoTeto2027).toBe("954.62");
    expect(r.veredito).toBe("INDEFERIMENTO_COM_OFICIO");
    expect(r.excessoSaldoTotal).toBe("10870.00");
    expect(r.impactoSaldo2027).toBe("-4538.00");
  });

  it("Vetor 3: Cesta Básica LR 18% (reducaoSetorial=100%, P26=100, saldo=500) -> AGIR_DE_OFICIO (-9.25%)", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "ATE_2026",
      precoAtual2026: "100.00",
      saldoRestante2027: "500",
      aliqIcmsIssPct: "18.00",
      reducaoSetorialPct: "100.00",
    });

    expect(r.precoTetoCenarioA).toBe("90.75");
    expect(r.precoTetoCenarioB).toBe("90.75");
    expect(r.precoTeto2027).toBe("90.75");
    expect(r.variacaoPct).toBe("-9.25");
    expect(r.impactoSaldo2027).toBe("-4625.00");
    expect(r.veredito).toBe("AGIR_DE_OFICIO");
    expect(r.materialidade).toBe("PRIORITARIO");
  });

  it("Vetor 4: Serviço LP 5% + pedido inflado 1063.32 (P26=1000, saldo=12) -> DEFERIMENTO_PARCIAL", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "SERVICO",
      regime2026: "LUCRO_PRESUMIDO",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "12",
      precoPedidoEmpresa: "1063.32",
      aliqIcmsIssPct: "5.00",
    });

    expect(r.baseLimpa).toBe("915.32");
    expect(r.icmsIss2027).toBe("48.18");
    expect(r.cbsIbs2027).toBe("57.95");
    expect(r.precoTetoCenarioA).toBe("1021.45");
    expect(r.precoTetoCenarioB).toBe("1024.50");
    expect(r.precoTeto2027).toBe("1021.45");
    expect(r.variacaoPct).toBe("2.15");
    expect(r.veredito).toBe("DEFERIMENTO_PARCIAL");
    expect(r.excessoSaldoTotal).toBe("502.44");
    expect(r.materialidade).toBe("BAIXA_MATERIALIDADE");
  });

  it("Vetor 5: Serviço LP 5% + pedido justo 1020.00 -> DEFERIMENTO_INTEGRAL com trava anti-ultra petita", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "SERVICO",
      regime2026: "LUCRO_PRESUMIDO",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "12",
      precoPedidoEmpresa: "1020.00",
      aliqIcmsIssPct: "5.00",
    });

    expect(r.precoTeto2027).toBe("1021.45");
    expect(r.veredito).toBe("DEFERIMENTO_INTEGRAL");
    expect(r.precoAprovado2027).toBe("1020.00");
    expect(r.excessoSaldoTotal).toBe("0.00");
  });

  it("Vetor 6: Serviço Saúde LP 5% (reducaoSetorial=60%, sem pedido) -> AGIR_DE_OFICIO", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "SERVICO",
      regime2026: "LUCRO_PRESUMIDO",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "12",
      aliqIcmsIssPct: "5.00",
      reducaoSetorialPct: "60.00",
    });

    expect(r.cbsIbs2027).toBe("23.18");
    expect(r.precoTetoCenarioA).toBe("986.68");
    expect(r.precoTetoCenarioB).toBe("987.90");
    expect(r.precoTeto2027).toBe("986.68");
    expect(r.variacaoPct).toBe("-1.33");
    expect(r.impactoSaldo2027).toBe("-159.84");
    expect(r.veredito).toBe("AGIR_DE_OFICIO");
  });

  it("Vetor 7: Simples DAS + pedido 1050.00 -> trava SIMPLES_DAS e INDEFERIMENTO", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "SIMPLES_DAS",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "12",
      precoPedidoEmpresa: "1050.00",
    });

    expect(r.trava).toBe("SIMPLES_DAS");
    expect(r.veredito).toBe("INDEFERIMENTO");
    expect(r.precoTeto2027).toBe("1000.00");
    expect(r.excessoSaldoTotal).toBe("600.00");
  });

  it("Vetor 8: Contrato assinado em 2027 + pedido 1050.00 -> trava CONTRATO_POS_2027 e INDEFERIMENTO", () => {
    const r = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "EM_2027",
      precoAtual2026: "1000.00",
      saldoRestante2027: "12",
      precoPedidoEmpresa: "1050.00",
    });

    expect(r.trava).toBe("CONTRATO_POS_2027");
    expect(r.veredito).toBe("INDEFERIMENTO");
    expect(r.precoTeto2027).toBe("1000.00");
    expect(r.excessoSaldoTotal).toBe("600.00");
  });

  it("Travas SIMPLES_HIBRIDO (Acórdão 3.290/2026-TCU) e MONOFASICO (Art. 472, II) bloqueiam recomposição", () => {
    const hibrido = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "SIMPLES_HIBRIDO",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "10",
      precoPedidoEmpresa: "1040.00",
    });
    expect(hibrido.trava).toBe("SIMPLES_HIBRIDO");
    expect(hibrido.veredito).toBe("INDEFERIMENTO");
    expect(hibrido.excessoSaldoTotal).toBe("400.00");

    const monoSemPedido = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "ATE_2026",
      precoAtual2026: "6.20",
      saldoRestante2027: "1000",
      monofasico: true,
    });
    expect(monoSemPedido.trava).toBe("MONOFASICO");
    expect(monoSemPedido.veredito).toBe("SEM_ALTERACAO");
    expect(monoSemPedido.precoTeto2027).toBe("6.20");
  });

  it("Cobre AGUARDAR_REQUERIMENTO, dispensaPresencial, SEM_ALTERACAO e guarda de alíquota >= 100%", () => {
    const aguardar = calcularRecomposicaoContrato({
      tipoObjeto: "SERVICO",
      regime2026: "LUCRO_PRESUMIDO",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "12",
      aliqIcmsIssPct: "5.00",
    });
    expect(aguardar.veredito).toBe("AGUARDAR_REQUERIMENTO");
    expect(aguardar.precoAprovado2027).toBe("1000.00");

    const presencial = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "ATE_2026",
      precoAtual2026: "1000.00",
      saldoRestante2027: "10",
      aliqIcmsIssPct: "18.00",
      dispensaPresencial: true,
    });
    expect(presencial.redutorGovPct).toBe("0.00");
    expect(presencial.aliqEfetivaGovPct).toBe("10.50");
    expect(presencial.precoTeto2027).toBe("985.64");
    expect(presencial.veredito).toBe("AGIR_DE_OFICIO");

    const neutro = calcularRecomposicaoContrato({
      tipoObjeto: "MERCADORIA",
      regime2026: "LUCRO_REAL",
      assinatura: "ATE_2026",
      precoAtual2026: "0.00",
      saldoRestante2027: "10",
      aliqIcmsIssPct: "120.00",
    });
    expect(neutro.veredito).toBe("SEM_ALTERACAO");
    expect(neutro.aliqIcmsIssPct).toBe("99.99");
    expect(neutro.precoTeto2027).toBe("0.00");
  });

  it("Agrupa itens repetidos por Nº de Contrato/ARP (case-insensitive) e gera textos SEI/Notificação", () => {
    const resultados = CENARIOS_EXEMPLO_RECOMPOSICAO.map((c) =>
      calcularRecomposicaoContrato(c)
    );
    const agrupados = agruparPorContrato(resultados);
    const resumo = resumirCarteiraRecomposicao(resultados, agrupados);

    // 5 exemplos com 2 itens na mesma ARP 05/2026 -> 4 contratos distintos
    expect(agrupados).toHaveLength(4);
    const arp = agrupados.find((g) => g.numeroContrato === "ARP 05/2026");
    expect(arp).toBeDefined();
    expect(arp?.qtdItens).toBe(2);
    expect(arp?.piorVeredito).toBe("AGIR_DE_OFICIO");
    expect(arp?.economiaOficioTotal).toBe("9163.00");
    expect(resumo.totalItens).toBe(5);
    expect(resumo.totalContratos).toBe(4);

    const textoSei = gerarTextoDecisaoSei(resultados[0]);
    expect(textoSei).toContain("DESPACHO TÉCNICO");
    expect(textoSei).toContain("954,62");

    const notif = gerarTextoNotificacaoEmpresa(resultados[0]);
    expect(notif).toContain("NOTIFICAÇÃO ADMINISTRATIVA");
    expect(notif).toContain("Arts. 375 e 472");
  });

  it("Round-trip ExcelJS: gera planilha modelo (2 abas), lê de volta os 5 exemplos e exporta relatório auditado", async () => {
    const bufferModelo = await gerarPlanilhaModeloRecomposicao();
    expect(bufferModelo.byteLength).toBeGreaterThan(2000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(bufferModelo as unknown as Parameters<ExcelJS.Xlsx["load"]>[0]);
    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Contratos",
      "Como preencher",
    ]);

    const linhas = await lerPlanilhaRecomposicao(
      bufferModelo,
      "modelo-recomposicao-contratos-2027.xlsx"
    );
    expect(linhas).toHaveLength(5);
    expect(linhas[0].input.numeroContrato).toBe("ARP 05/2026");
    expect(linhas[1].input.codigoNcmNbs).toBe("10063021");
    expect(linhas[2].input.precoPedidoEmpresa).toBe("1063.32");
    expect(linhas[3].input.regime2026).toBe("SIMPLES_DAS");

    const resultados = linhas.map((l) => calcularRecomposicaoContrato(l.input));
    const agrupados = agruparPorContrato(resultados);
    const bufferRelatorio = await exportarRelatorioRecomposicaoXlsx(
      resultados,
      agrupados
    );

    const wbRel = new ExcelJS.Workbook();
    await wbRel.xlsx.load(
      bufferRelatorio as unknown as Parameters<ExcelJS.Xlsx["load"]>[0]
    );
    expect(wbRel.worksheets.map((w) => w.name)).toEqual([
      "Itens Auditados",
      "Resumo por Contrato ou ARP",
    ]);
  });
});
