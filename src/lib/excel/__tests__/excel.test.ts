import { describe, it, expect } from "vitest";
import ExcelJS from "exceljs";
import Decimal from "decimal.js";
import {
  gerarPlanilhaModeloBuffer,
  inspecionarPlanilha,
  converterLinhasParaInputs,
  converterRegistrosParaInputs,
  normalizarPercentualDecimalString,
  sanitizarNumeroDecimalString,
  gerarRelatorioAuditoriaBuffer,
} from "../index";
import type {
  ConfigSessaoAuditoria,
  ReceitaDbMetadata,
  ResultadoAuditoriaItem,
} from "@/types/auditoria";

describe("Processamento Excel/CSV (Ingestão, Template e Exportação)", () => {
  it("sanitizarNumeroDecimalString trata formatos PT-BR, EN, percentuais e preserva inválidos", () => {
    expect(sanitizarNumeroDecimalString("R$ 1.234,56")).toBe("1234.56");
    expect(sanitizarNumeroDecimalString("1234.56")).toBe("1234.56");
    expect(sanitizarNumeroDecimalString("18,00%")).toBe("18.00");
    expect(sanitizarNumeroDecimalString("-R$ 2.500,75")).toBe("-2500.75");
    expect(sanitizarNumeroDecimalString("1.000.000,10")).toBe("1000000.10");
    expect(sanitizarNumeroDecimalString("VALOR_INVALIDO")).toBe(
      "VALOR_INVALIDO"
    );
    expect(sanitizarNumeroDecimalString("   ")).toBeUndefined();
  });

  it("round-trip completo: gerarPlanilhaModeloBuffer -> inspecionarPlanilha -> converterLinhasParaInputs", async () => {
    const buffer = await gerarPlanilhaModeloBuffer();
    expect(Buffer.isBuffer(buffer)).toBe(true);
    expect(buffer.length).toBeGreaterThan(0);

    const inspecao = await inspecionarPlanilha(buffer, "modelo_licitacao.xlsx");
    expect(inspecao.totalLinhas).toBe(4);
    expect(inspecao.preview).toHaveLength(4);
    expect(inspecao.colunas).toEqual([
      "Item",
      "Descrição",
      "NCM/NBS",
      "Tipo",
      "Regime",
      "Quantidade",
      "Preço Proposto (R$)",
      "Valor Líquido (R$)",
      "ICMS/ISS (%)",
      "Alíquota CBS/IBS (%)",
      "Estimado 2026 (R$)",
    ]);

    expect(inspecao.mapeamentoSugerido).toEqual({
      numeroItem: "Item",
      descricao: "Descrição",
      codigoNcmNbs: "NCM/NBS",
      tipoOperacao: "Tipo",
      regimeTributario: "Regime",
      quantidade: "Quantidade",
      precoFinalProposto: "Preço Proposto (R$)",
      valorLiquidoBase: "Valor Líquido (R$)",
      aliquotaIcmsIssPct: "ICMS/ISS (%)",
      aliquotaDeclaradaCbsIbsPct: "Alíquota CBS/IBS (%)",
      precoReferencia2026: "Estimado 2026 (R$)",
    });

    const inputs = await converterLinhasParaInputs(
      buffer,
      "modelo_licitacao.xlsx",
      inspecao.mapeamentoSugerido
    );
    expect(inputs).toHaveLength(4);

    // Linha 1: Mercadoria Regime Regular
    expect(inputs[0]).toMatchObject({
      numeroItem: "1",
      codigoNcmNbs: "84713012",
      tipoOperacao: "BEM",
      recolheCbsIbsPorFora: true,
      quantidade: "10",
      precoFinalProposto: "4500",
      aliquotaIcmsIssPct: "18",
      precoReferencia2026: "4650",
    });

    // Linha 2: Serviço ISS
    expect(inputs[1]).toMatchObject({
      numeroItem: "2",
      codigoNcmNbs: "1.1502.10.00",
      tipoOperacao: "SERVICO",
      recolheCbsIbsPorFora: true,
      quantidade: "12",
      precoFinalProposto: "8000",
      aliquotaIcmsIssPct: "5",
    });

    // Linha 3: Medicamento Redução 60%
    expect(inputs[2]).toMatchObject({
      numeroItem: "3",
      codigoNcmNbs: "30049099",
      tipoOperacao: "BEM",
      recolheCbsIbsPorFora: true,
      quantidade: "500",
      precoFinalProposto: "120",
    });

    // Linha 4: Simples Nacional DAS
    expect(inputs[3]).toMatchObject({
      numeroItem: "4",
      codigoNcmNbs: "48025610",
      tipoOperacao: "BEM",
      recolheCbsIbsPorFora: false,
      quantidade: "200",
      precoFinalProposto: "25",
      aliquotaIcmsIssPct: "0",
      aliquotaDeclaradaCbsIbsPct: "0",
      precoReferencia2026: "24.5",
    });
  });

  it("faz parsing de CSV PT-BR com BOM, delimitador ';' e 'R$ 1.250,50', preservando linha malformada", async () => {
    const csvContent =
      "\uFEFF" +
      [
        "Lote;Objeto;NCM/NBS;Enquadramento;Qtd;Valor Unitário;ICMS/ISS;Alíquota CBS/IBS;Referência 2026",
        '01;"Equipamento Médico; Série A";90189099;Lucro Real;2;"R$ 1.250,50";"18,00%";"12,50%";"R$ 1.300,00"',
        '02;"Manutenção Preventiva";14.01;Simples Híbrido;1;1234.56;5,00%;;1300.00',
        '03;"Item com Erro de Digitação";84713012;MEI;abc;"N/A";0%;;',
      ].join("\r\n");

    const buffer = Buffer.from(csvContent, "utf8");
    const inspecao = await inspecionarPlanilha(buffer, "pregao_comprasgov.csv");

    expect(inspecao.totalLinhas).toBe(3);
    expect(inspecao.mapeamentoSugerido.numeroItem).toBe("Lote");
    expect(inspecao.mapeamentoSugerido.descricao).toBe("Objeto");
    expect(inspecao.mapeamentoSugerido.precoFinalProposto).toBe(
      "Valor Unitário"
    );

    const inputs = await converterLinhasParaInputs(
      buffer,
      "pregao_comprasgov.csv",
      inspecao.mapeamentoSugerido
    );

    expect(inputs).toHaveLength(3);

    expect(inputs[0]).toMatchObject({
      numeroItem: "01",
      descricao: "Equipamento Médico; Série A",
      codigoNcmNbs: "90189099",
      tipoOperacao: "BEM",
      recolheCbsIbsPorFora: true,
      quantidade: "2",
      precoFinalProposto: "1250.50",
      aliquotaIcmsIssPct: "18.00",
      aliquotaDeclaradaCbsIbsPct: "12.50",
      precoReferencia2026: "1300.00",
    });

    // LC 116 (14.01) detectado como SERVICO e Simples Híbrido como por fora = true
    expect(inputs[1]).toMatchObject({
      numeroItem: "02",
      codigoNcmNbs: "14.01",
      tipoOperacao: "SERVICO",
      recolheCbsIbsPorFora: true,
      quantidade: "1",
      precoFinalProposto: "1234.56",
      aliquotaIcmsIssPct: "5.00",
    });

    // Linha malformada nao aborta o lote e preserva valores invalidos
    expect(inputs[2]).toMatchObject({
      numeroItem: "03",
      recolheCbsIbsPorFora: false,
      quantidade: "abc",
      precoFinalProposto: "N/A",
    });
  });

  it("faz parsing de CSV com delimitador ',' e aspas", async () => {
    const csv = [
      "Item,Descrição,NCM/NBS,Quantidade,Preço Proposto",
      '1,"Cabo de Rede, Cat6",85444200,50,"15.90"',
    ].join("\n");

    const buffer = Buffer.from(csv, "utf8");
    const inspecao = await inspecionarPlanilha(buffer, "itens.csv");
    expect(inspecao.totalLinhas).toBe(1);

    const inputs = await converterLinhasParaInputs(
      buffer,
      "itens.csv",
      inspecao.mapeamentoSugerido
    );
    expect(inputs[0].descricao).toBe("Cabo de Rede, Cat6");
    expect(inputs[0].precoFinalProposto).toBe("15.90");
    expect(inputs[0].quantidade).toBe("50");
  });

  it("gera workbook analítico 3 abas com totais em Decimal, cenário alternativo e SHA-1 na Aba 3", async () => {
    const config: ConfigSessaoAuditoria = {
      anoFiscal: 2027,
      uf: "SP",
      icmsPct: "18.00",
      issPct: "5.00",
      toleranciaReais: "0.05",
      ivaNaBaseIcmsIss: false,
    };

    const metadata: ReceitaDbMetadata = {
      compiladoEm: "2026-12-01T10:00:00Z",
      repositorioOrigem: "receita-federal/classificacao-tributaria",
      commitSha1: "a1b2c3d4e5f6789012345678901234567890abcd",
      versaoBanco: "2026.12.1",
      totalNcm: 10500,
      totalNbs: 980,
      totalClassificacoes: 412,
    };

    const itens: ResultadoAuditoriaItem[] = [
      {
        input: {
          id: "item-1",
          numeroItem: "1",
          descricao: "Notebook Corporativo",
          codigoNcmNbs: "84713012",
          tipoOperacao: "BEM",
          quantidade: "2",
          recolheCbsIbsPorFora: true,
          dispensaPresencial: false,
          precoFinalProposto: "5000.00",
          opcaoClassificacao: {
            cltrId: 101,
            cClassTrib: "000001",
            cst: "000",
            descricao: "Tributação Integral",
            tipoAliquota: "Padrão",
            reducaoCbsPct: "0.00",
            reducaoIbsPct: "0.00",
            aliquotaUniformeMonofasica: false,
            fundamentoLegal: "LC 214/2025, art. 12 e art. 472",
          },
        },
        aplicaRedutorGov: true,
        cenarioAtivo: {
          ivaNaBaseIcmsIss: false,
          modoEngenhariaReversa: true,
          valorLiquidoAuditado: "3800.00",
          baseCalculoIcmsIss: "4634.15",
          aliquotaIcmsIssAplicadaPct: "18.00",
          valorIcmsIss: "834.15",
          baseCalculoCbsIbs: "3800.00",
          demonstrativoGov: {
            aliqCbsSemRedutorPct: "8.80",
            aliqIbsUfSemRedutorPct: "10.00",
            aliqIbsMunSemRedutorPct: "7.00",
            vCbsSemRedutor: "334.40",
            vIbsUfSemRedutor: "380.00",
            vIbsMunSemRedutor: "266.00",
            aliqCbsEfetivaPct: "6.16",
            aliqIbsUfEfetivaPct: "7.00",
            aliqIbsMunEfetivaPct: "4.90",
            vCbsEfetivo: "234.08",
            vIbsUfEfetivo: "266.00",
            vIbsMunEfetivo: "186.20",
            vIbsTotalEfetivo: "452.20",
            economiaRedutorGov: "294.12",
          },
          precoUnitarioAuditado: "4750.00",
          precoTotalAuditado: "9500.00",
          precoUnitarioProposto: "5000.00",
          precoTotalProposto: "10000.00",
          diferencaUnitariaReais: "250.00",
          diferencaTotalReais: "500.00",
          diferencaPercentual: "5.00",
        },
        cenarioAlternativo: {
          ivaNaBaseIcmsIss: true,
          modoEngenhariaReversa: true,
          valorLiquidoAuditado: "3800.00",
          baseCalculoIcmsIss: "5300.00",
          aliquotaIcmsIssAplicadaPct: "18.00",
          valorIcmsIss: "954.00",
          baseCalculoCbsIbs: "3800.00",
          demonstrativoGov: {
            aliqCbsSemRedutorPct: "8.80",
            aliqIbsUfSemRedutorPct: "10.00",
            aliqIbsMunSemRedutorPct: "7.00",
            vCbsSemRedutor: "334.40",
            vIbsUfSemRedutor: "380.00",
            vIbsMunSemRedutor: "266.00",
            aliqCbsEfetivaPct: "6.16",
            aliqIbsUfEfetivaPct: "7.00",
            aliqIbsMunEfetivaPct: "4.90",
            vCbsEfetivo: "234.08",
            vIbsUfEfetivo: "266.00",
            vIbsMunEfetivo: "186.20",
            vIbsTotalEfetivo: "452.20",
            economiaRedutorGov: "294.12",
          },
          precoUnitarioAuditado: "4900.00",
          precoTotalAuditado: "9800.00",
          precoUnitarioProposto: "5000.00",
          precoTotalProposto: "10000.00",
          diferencaUnitariaReais: "100.00",
          diferencaTotalReais: "200.00",
          diferencaPercentual: "2.00",
        },
        alerta: "REDUTOR_ESQUECIDO",
        mensagemDiagnostico:
          "Proposta não aplicou o redutor de compras governamentais de 30%.",
        acaoSugerida: "Solicitar readequação da proposta para R$ 4.750,00.",
        memoriaCalculoTextoFormal:
          "Nos termos do art. 472 da LC 214/2025 e Res. Senado 61/2026, aplica-se redutor de 30% sobre CBS/IBS.",
        equacoesPassoAPasso: [
          "1. Base CBS/IBS = R$ 3.800,00",
          "2. CBS Efetiva (6,16%) = R$ 234,08",
          "3. IBS Efetivo (11,90%) = R$ 452,20",
        ],
      },
    ];

    const buffer = await gerarRelatorioAuditoriaBuffer(itens, config, metadata);
    expect(Buffer.isBuffer(buffer)).toBe(true);

    const wb = new ExcelJS.Workbook();
    const arrayBuffer = buffer.buffer.slice(
      buffer.byteOffset,
      buffer.byteOffset + buffer.byteLength
    ) as ArrayBuffer;
    await wb.xlsx.load(arrayBuffer);

    expect(wb.worksheets.map((w) => w.name)).toEqual([
      "Auditoria",
      "Cenario_Alternativo",
      "Memoria_de_Calculo",
    ]);

    const aba1 = wb.getWorksheet("Auditoria")!;
    // KPI Total Proposto (C5) e Total Auditado (D5)
    expect(
      new Decimal(String(aba1.getCell("C5").value)).toFixed(2)
    ).toBe("10000.00");
    expect(
      new Decimal(String(aba1.getCell("D5").value)).toFixed(2)
    ).toBe("9500.00");
    // Linha de item 10: Alerta = REDUTOR_ESQUECIDO
    expect(aba1.getCell("R10").value).toBe("REDUTOR_ESQUECIDO");
    // Linha de Totais (11)
    expect(aba1.getCell("A11").value).toBe("TOTAIS");
    expect(
      new Decimal(String(aba1.getCell("N11").value)).toFixed(2)
    ).toBe("9500.00");

    const aba2 = wb.getWorksheet("Cenario_Alternativo")!;
    // Impacto entre teses linha 5: 9800.00 - 9500.00 = 300.00
    expect(
      new Decimal(String(aba2.getCell("M5").value)).toFixed(2)
    ).toBe("300.00");
    expect(aba2.getCell("A6").value).toBe("TOTAIS");

    const aba3 = wb.getWorksheet("Memoria_de_Calculo")!;
    const textosAba3: string[] = [];
    aba3.eachRow((row) => {
      row.eachCell((cell) => {
        if (cell.value !== null && cell.value !== undefined) {
          textosAba3.push(String(cell.value));
        }
      });
    });
    const textoConsolidado = textosAba3.join(" | ");
    expect(textoConsolidado).toContain(metadata.commitSha1);
    expect(textoConsolidado).toContain(metadata.versaoBanco);
    expect(textoConsolidado).toContain("LC 214/2025");
    expect(textoConsolidado).toContain("61/2026");
    expect(textoConsolidado).toContain("000001");
    expect(textoConsolidado).toContain("Nos termos do art. 472 da LC 214/2025");
  });

  it("normaliza percentuais do Excel (0.18 -> 18, 0.05 -> 5, 1.0 c/ % -> 100, 1 puro -> 1%, 18 -> 18) e sinaliza badge", async () => {
    expect(normalizarPercentualDecimalString("0.18")).toEqual({
      valor: "18",
      normalizou: true,
    });
    expect(normalizarPercentualDecimalString("0.01")).toEqual({
      valor: "1",
      normalizou: true,
    });
    // Regra explicita: 1 puro sem mascara '%' permanece 1 (1%), igual a 0,01
    expect(normalizarPercentualDecimalString("1")).toEqual({
      valor: "1",
      normalizou: false,
    });
    expect(normalizarPercentualDecimalString("18")).toEqual({
      valor: "18",
      normalizou: false,
    });

    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Itens");
    sheet.addRow([
      "Item",
      "Descrição",
      "NCM/NBS",
      "Aliq_ICMS_ISS",
      "Reducao_Setorial",
      "Aliq_CBS_IBS_Declarada",
      "Preco_Proposto",
    ]);

    const r1 = sheet.addRow(["1", "ICMS 18% (0.18)", "84713012", 0.18, 0, 0.0633, 100]);
    r1.getCell(4).numFmt = "0%";
    r1.getCell(6).numFmt = "0.00%";

    const r2 = sheet.addRow(["2", "ISS 5% (0.05 sem fmt)", "01.07", 0.05, 0.6, 18, 200]);

    const r3 = sheet.addRow(["3", "Cesta Básica 100% (1.0 c/ %)", "02011000", 0.01, 1.0, 0, 50]);
    r3.getCell(5).numFmt = "0%";

    const r4 = sheet.addRow(["4", "Alíquota 1% puro e 18 inteiro", "84713012", 1, 0, 18, 80]);

    const buffer = Buffer.from(await wb.xlsx.writeBuffer());
    const inspecao = await inspecionarPlanilha(buffer, "percentuais.xlsx");

    expect(inspecao.percentuaisNormalizados).toBe(true);
    expect(inspecao.mapeamentoSugerido.aliquotaIcmsIssPct).toBe("Aliq_ICMS_ISS");
    expect(inspecao.mapeamentoSugerido.reducaoSetorialPct).toBe("Reducao_Setorial");
    expect(inspecao.mapeamentoSugerido.aliquotaDeclaradaCbsIbsPct).toBe(
      "Aliq_CBS_IBS_Declarada"
    );

    const inputs = await converterLinhasParaInputs(
      buffer,
      "percentuais.xlsx",
      inspecao.mapeamentoSugerido
    );
    expect(inputs).toHaveLength(4);
    expect(inputs[0].aliquotaIcmsIssPct).toBe("18");
    expect(inputs[0].aliquotaDeclaradaCbsIbsPct).toBe("6.33");
    expect(inputs[1].aliquotaIcmsIssPct).toBe("5");
    expect(inputs[1].reducaoSetorialPct).toBe("60");
    expect(inputs[1].aliquotaDeclaradaCbsIbsPct).toBe("18");
    expect(inputs[2].aliquotaIcmsIssPct).toBe("1");
    expect(inputs[2].reducaoSetorialPct).toBe("100");
    expect(inputs[3].aliquotaIcmsIssPct).toBe("1");
    expect(inputs[3].aliquotaDeclaradaCbsIbsPct).toBe("18");
  });

  it("auto-map tipado impede texto SIM/NAO em campo numérico e mapeia os 4 novos campos", async () => {
    const csv = [
      "Item;Descricao;NCM;Quantidade;Valor_Proposto;Recolhe_CBS_IBS_Por_Fora;Reducao_Setorial;Dispensa_Presencial;Monofasico",
      "1;Óleo Diesel S-10;27101921;100;6.50;SIM;0;NAO;SIM",
      "2;Serviço Simples;01.07;10;150.00;NAO;0;NAO;NAO",
    ].join("\n");

    const buffer = Buffer.from(csv, "utf8");
    const inspecao = await inspecionarPlanilha(buffer, "auto_map_4_campos.csv");

    expect(inspecao.mapeamentoSugerido.aliquotaDeclaradaCbsIbsPct).toBeUndefined();
    expect(inspecao.mapeamentoSugerido.recolheCbsIbsPorFora).toBe(
      "Recolhe_CBS_IBS_Por_Fora"
    );
    expect(inspecao.mapeamentoSugerido.reducaoSetorialPct).toBe(
      "Reducao_Setorial"
    );
    expect(inspecao.mapeamentoSugerido.dispensaPresencial).toBe(
      "Dispensa_Presencial"
    );
    expect(inspecao.mapeamentoSugerido.monofasico).toBe("Monofasico");

    const inputs = converterRegistrosParaInputs(
      inspecao.linhas,
      inspecao.mapeamentoSugerido
    );
    expect(inputs[0]).toMatchObject({
      recolheCbsIbsPorFora: true,
      dispensaPresencial: false,
      monofasico: true,
      reducaoSetorialPct: "0",
    });
    expect(inputs[1]).toMatchObject({
      recolheCbsIbsPorFora: false,
      dispensaPresencial: false,
      monofasico: false,
    });
  });
});
