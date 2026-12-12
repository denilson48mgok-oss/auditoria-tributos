import ExcelJS from "exceljs";
import Decimal from "decimal.js";
import type {
  CodigoAlerta,
  ConfigSessaoAuditoria,
  ReceitaDbMetadata,
  ResultadoAuditoriaItem,
} from "@/types/auditoria";

const COR_AZUL_MARINHO = "FF0F2744";
const COR_AZUL_SUBTITULO = "FF1E3A5F";
const COR_FUNDO_KPI = "FFF1F5F9";
const COR_FUNDO_TOTAL = "FFE2E8F0";
const COR_BORDA = "FFCBD5E1";

const ESTILOS_ALERTA: Record<
  CodigoAlerta,
  { fill: string; font: string; label: string }
> = {
  OK: { fill: "FFDCFCE7", font: "FF166534", label: "OK" },
  REDUTOR_ESQUECIDO: {
    fill: "FFFEE2E2",
    font: "FF991B1B",
    label: "REDUTOR_ESQUECIDO",
  },
  SIMPLES_REDUTOR_INDEVIDO: {
    fill: "FFFEF3C7",
    font: "FF92400E",
    label: "SIMPLES_REDUTOR_INDEVIDO",
  },
  REVISAO_MANUAL_NCM: {
    fill: "FFFEF3C7",
    font: "FF92400E",
    label: "REVISAO_MANUAL_NCM",
  },
  DIVERGENCIA_BASE: {
    fill: "FFFEE2E2",
    font: "FF991B1B",
    label: "DIVERGENCIA_BASE",
  },
  DIVERGENCIA_VALOR: {
    fill: "FFFFEDD5",
    font: "FF9A3412",
    label: "DIVERGENCIA_VALOR",
  },
  INCONSISTENCIA_ENTRADA: {
    fill: "FFF3E8FF",
    font: "FF6B21A8",
    label: "INCONSISTENCIA_ENTRADA",
  },
};

function parseDecimalSeguro(valor: string | undefined | null): Decimal {
  if (!valor) return new Decimal(0);
  try {
    const dec = new Decimal(valor);
    return dec.isFinite() ? dec : new Decimal(0);
  } catch {
    return new Decimal(0);
  }
}

function celulaDecimalFormatada(
  valor: string | Decimal | undefined | null,
  casas = 2
): number {
  const dec = valor instanceof Decimal ? valor : parseDecimalSeguro(valor);
  return Number(dec.toFixed(casas));
}

function celulaPercentualFormatada(
  valorPct: string | Decimal | undefined | null
): number {
  const dec =
    valorPct instanceof Decimal ? valorPct : parseDecimalSeguro(valorPct);
  return Number(dec.div(100).toFixed(4));
}

function estilizarCabecalhoTabela(row: ExcelJS.Row): void {
  row.height = 28;
  row.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COR_AZUL_MARINHO },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: COR_AZUL_SUBTITULO } },
      bottom: { style: "medium", color: { argb: COR_AZUL_MARINHO } },
      left: { style: "thin", color: { argb: COR_AZUL_SUBTITULO } },
      right: { style: "thin", color: { argb: COR_AZUL_SUBTITULO } },
    };
  });
}

function estilizarLinhaDados(row: ExcelJS.Row, indice: number): void {
  row.height = 22;
  const zebra = indice % 2 === 1 ? "FFF8FAFC" : "FFFFFFFF";
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: zebra },
    };
    cell.font = { name: "Calibri", size: 10, color: { argb: "FF0F172A" } };
    cell.border = {
      top: { style: "thin", color: { argb: COR_BORDA } },
      bottom: { style: "thin", color: { argb: COR_BORDA } },
      left: { style: "thin", color: { argb: COR_BORDA } },
      right: { style: "thin", color: { argb: COR_BORDA } },
    };
  });
}

function estilizarLinhaTotais(row: ExcelJS.Row): void {
  row.height = 24;
  row.eachCell({ includeEmpty: true }, (cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COR_FUNDO_TOTAL },
    };
    cell.font = {
      name: "Calibri",
      size: 10,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.border = {
      top: { style: "medium", color: { argb: COR_AZUL_MARINHO } },
      bottom: { style: "double", color: { argb: COR_AZUL_MARINHO } },
      left: { style: "thin", color: { argb: COR_BORDA } },
      right: { style: "thin", color: { argb: COR_BORDA } },
    };
  });
}

function aplicarLargurasColunas(
  sheet: ExcelJS.Worksheet,
  larguras: number[]
): void {
  larguras.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });
}

function construirAbaAuditoria(
  workbook: ExcelJS.Workbook,
  itens: ResultadoAuditoriaItem[],
  config: ConfigSessaoAuditoria
): void {
  const sheet = workbook.addWorksheet("Auditoria", {
    views: [{ state: "frozen", ySplit: 9 }],
  });

  // Cabecalho institucional
  sheet.mergeCells("A1:T1");
  const tituloCell = sheet.getCell("A1");
  tituloCell.value =
    "AUDITORIA TRIBUTÁRIA DE LICITAÇÕES — REFORMA TRIBUTÁRIA (EC 132/2023 & LC 214/2025)";
  tituloCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COR_AZUL_MARINHO },
  };
  tituloCell.font = {
    name: "Calibri",
    size: 13,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  tituloCell.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(1).height = 30;

  sheet.mergeCells("A2:T2");
  const subtituloCell = sheet.getCell("A2");
  const teseTexto = config.ivaNaBaseIcmsIss
    ? "IVA na Base do ICMS/ISS (Ativa)"
    : "IVA Fora da Base do ICMS/ISS (Ativa)";
  subtituloCell.value = `Ano Fiscal: ${config.anoFiscal} | UF: ${config.uf} | ICMS Padrão: ${config.icmsPct}% | ISS Padrão: ${config.issPct}% | Tolerância: R$ ${config.toleranciaReais} | Tese: ${teseTexto}`;
  subtituloCell.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COR_AZUL_SUBTITULO },
  };
  subtituloCell.font = {
    name: "Calibri",
    size: 10,
    color: { argb: "FFFFFFFF" },
  };
  subtituloCell.alignment = {
    vertical: "middle",
    horizontal: "left",
    indent: 1,
  };
  sheet.getRow(2).height = 22;

  // Somas exatas em Decimal
  let somaProposto = new Decimal(0);
  let somaAuditado = new Decimal(0);
  let somaIcmsIss = new Decimal(0);
  let somaCbs = new Decimal(0);
  let somaIbs = new Decimal(0);
  let somaEconomiaRedutor = new Decimal(0);

  const contagemAlertas: Record<CodigoAlerta, number> = {
    OK: 0,
    REDUTOR_ESQUECIDO: 0,
    SIMPLES_REDUTOR_INDEVIDO: 0,
    REVISAO_MANUAL_NCM: 0,
    DIVERGENCIA_BASE: 0,
    DIVERGENCIA_VALOR: 0,
    INCONSISTENCIA_ENTRADA: 0,
  };

  for (const item of itens) {
    contagemAlertas[item.alerta] = (contagemAlertas[item.alerta] ?? 0) + 1;
    somaProposto = somaProposto.plus(
      parseDecimalSeguro(item.cenarioAtivo.precoTotalProposto)
    );
    somaAuditado = somaAuditado.plus(
      parseDecimalSeguro(item.cenarioAtivo.precoTotalAuditado)
    );
    somaIcmsIss = somaIcmsIss.plus(
      parseDecimalSeguro(item.cenarioAtivo.valorIcmsIss)
    );
    somaCbs = somaCbs.plus(
      parseDecimalSeguro(item.cenarioAtivo.demonstrativoGov.vCbsEfetivo)
    );
    somaIbs = somaIbs.plus(
      parseDecimalSeguro(item.cenarioAtivo.demonstrativoGov.vIbsTotalEfetivo)
    );
    somaEconomiaRedutor = somaEconomiaRedutor.plus(
      parseDecimalSeguro(item.cenarioAtivo.demonstrativoGov.economiaRedutorGov)
    );
  }

  const diferencaTotal = somaProposto.minus(somaAuditado);
  const diferencaPct = somaProposto.gt(0)
    ? diferencaTotal.div(somaProposto).mul(100)
    : new Decimal(0);

  // KPIs consolidados (linhas 4 a 7)
  const kpiHeaderRow = sheet.getRow(4);
  kpiHeaderRow.values = [
    "KPIs CONSOLIDADOS",
    "Total de Itens",
    "Total Proposto (R$)",
    "Total Auditado (R$)",
    "Economia / Diferença Potencial (R$)",
    "Diferença (%)",
    "Economia Redutor Gov (R$)",
    "Itens OK",
    "Redutor Esquecido",
    "Outros Alertas",
  ];
  kpiHeaderRow.height = 22;
  for (let c = 1; c <= 10; c++) {
    const cell = kpiHeaderRow.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: COR_FUNDO_KPI },
    };
    cell.font = {
      name: "Calibri",
      size: 9,
      bold: true,
      color: { argb: "FF334155" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: COR_BORDA } },
      left: { style: "thin", color: { argb: COR_BORDA } },
      right: { style: "thin", color: { argb: COR_BORDA } },
    };
  }

  const outrosAlertas =
    itens.length - contagemAlertas.OK - contagemAlertas.REDUTOR_ESQUECIDO;
  const kpiValRow = sheet.getRow(5);
  kpiValRow.values = [
    "Resumo",
    itens.length,
    celulaDecimalFormatada(somaProposto),
    celulaDecimalFormatada(somaAuditado),
    celulaDecimalFormatada(diferencaTotal),
    celulaPercentualFormatada(diferencaPct),
    celulaDecimalFormatada(somaEconomiaRedutor),
    contagemAlertas.OK,
    contagemAlertas.REDUTOR_ESQUECIDO,
    outrosAlertas,
  ];
  kpiValRow.height = 24;
  kpiValRow.getCell(3).numFmt = "R$ #,##0.00";
  kpiValRow.getCell(4).numFmt = "R$ #,##0.00";
  kpiValRow.getCell(5).numFmt = "R$ #,##0.00";
  kpiValRow.getCell(6).numFmt = "0.00%";
  kpiValRow.getCell(7).numFmt = "R$ #,##0.00";
  for (let c = 1; c <= 10; c++) {
    const cell = kpiValRow.getCell(c);
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFFFFFF" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FF0F172A" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      bottom: { style: "medium", color: { argb: COR_AZUL_MARINHO } },
      left: { style: "thin", color: { argb: COR_BORDA } },
      right: { style: "thin", color: { argb: COR_BORDA } },
    };
  }

  // Quadro resumo de contagem por alerta (linha 7)
  const resumoAlertasRow = sheet.getRow(7);
  resumoAlertasRow.values = [
    "Contagem por Alerta:",
    `OK: ${contagemAlertas.OK}`,
    `REDUTOR_ESQUECIDO: ${contagemAlertas.REDUTOR_ESQUECIDO}`,
    `SIMPLES_REDUTOR_INDEVIDO: ${contagemAlertas.SIMPLES_REDUTOR_INDEVIDO}`,
    `REVISAO_MANUAL_NCM: ${contagemAlertas.REVISAO_MANUAL_NCM}`,
    `DIVERGENCIA_BASE: ${contagemAlertas.DIVERGENCIA_BASE}`,
    `DIVERGENCIA_VALOR: ${contagemAlertas.DIVERGENCIA_VALOR}`,
    `INCONSISTENCIA_ENTRADA: ${contagemAlertas.INCONSISTENCIA_ENTRADA}`,
  ];
  resumoAlertasRow.font = {
    name: "Calibri",
    size: 9,
    italic: true,
    color: { argb: "FF475569" },
  };

  // Tabela de itens (linha 9 = cabecalho)
  const cabecalhoRow = sheet.getRow(9);
  cabecalhoRow.values = [
    "Item",
    "Descrição",
    "NCM/NBS",
    "Tipo",
    "Regime",
    "Qtd",
    "Valor Líquido Base",
    "ICMS/ISS (R$)",
    "CBS Efetiva (R$)",
    "IBS Efetivo (R$)",
    "Preço Unit. Proposto",
    "Preço Unit. Auditado",
    "Total Proposto",
    "Total Auditado",
    "Diferença (R$)",
    "Diferença (%)",
    "Economia Redutor Gov",
    "Alerta",
    "Diagnóstico",
    "Ação Sugerida",
  ];
  estilizarCabecalhoTabela(cabecalhoRow);

  itens.forEach((item, idx) => {
    const rowIdx = 10 + idx;
    const row = sheet.getRow(rowIdx);
    const cenario = item.cenarioAtivo;

    row.values = [
      item.input.numeroItem,
      item.input.descricao,
      item.input.codigoNcmNbs ?? "-",
      item.input.tipoOperacao,
      item.input.recolheCbsIbsPorFora ? "Regular (Por Fora)" : "Simples/DAS",
      celulaDecimalFormatada(item.input.quantidade),
      celulaDecimalFormatada(cenario.valorLiquidoAuditado),
      celulaDecimalFormatada(cenario.valorIcmsIss),
      celulaDecimalFormatada(cenario.demonstrativoGov.vCbsEfetivo),
      celulaDecimalFormatada(cenario.demonstrativoGov.vIbsTotalEfetivo),
      celulaDecimalFormatada(cenario.precoUnitarioProposto),
      celulaDecimalFormatada(cenario.precoUnitarioAuditado),
      celulaDecimalFormatada(cenario.precoTotalProposto),
      celulaDecimalFormatada(cenario.precoTotalAuditado),
      celulaDecimalFormatada(cenario.diferencaTotalReais),
      celulaPercentualFormatada(cenario.diferencaPercentual),
      celulaDecimalFormatada(cenario.demonstrativoGov.economiaRedutorGov),
      item.alerta,
      item.mensagemDiagnostico,
      item.acaoSugerida,
    ];

    estilizarLinhaDados(row, idx);

    row.getCell(1).alignment = { vertical: "middle", horizontal: "center" };
    row.getCell(4).alignment = { vertical: "middle", horizontal: "center" };
    row.getCell(6).numFmt = "#,##0.00";
    for (const c of [7, 8, 9, 10, 11, 12, 13, 14, 15, 17]) {
      row.getCell(c).numFmt = "R$ #,##0.00";
      row.getCell(c).alignment = { vertical: "middle", horizontal: "right" };
    }
    row.getCell(16).numFmt = "0.00%";
    row.getCell(16).alignment = { vertical: "middle", horizontal: "right" };

    const estiloBadge = ESTILOS_ALERTA[item.alerta] ?? ESTILOS_ALERTA.OK;
    const alertaCell = row.getCell(18);
    alertaCell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: estiloBadge.fill },
    };
    alertaCell.font = {
      name: "Calibri",
      size: 9,
      bold: true,
      color: { argb: estiloBadge.font },
    };
    alertaCell.alignment = { vertical: "middle", horizontal: "center" };

    row.getCell(19).alignment = { vertical: "middle", wrapText: true };
    row.getCell(20).alignment = { vertical: "middle", wrapText: true };
  });

  // Linha de Totais
  const linhaTotalIdx = 10 + itens.length;
  const totalRow = sheet.getRow(linhaTotalIdx);
  totalRow.values = [
    "TOTAIS",
    `${itens.length} item(ns) auditado(s)`,
    "",
    "",
    "",
    "",
    "",
    celulaDecimalFormatada(somaIcmsIss),
    celulaDecimalFormatada(somaCbs),
    celulaDecimalFormatada(somaIbs),
    "",
    "",
    celulaDecimalFormatada(somaProposto),
    celulaDecimalFormatada(somaAuditado),
    celulaDecimalFormatada(diferencaTotal),
    celulaPercentualFormatada(diferencaPct),
    celulaDecimalFormatada(somaEconomiaRedutor),
    "",
    "",
    "",
  ];
  estilizarLinhaTotais(totalRow);
  for (const c of [8, 9, 10, 13, 14, 15, 17]) {
    totalRow.getCell(c).numFmt = "R$ #,##0.00";
    totalRow.getCell(c).alignment = { vertical: "middle", horizontal: "right" };
  }
  totalRow.getCell(16).numFmt = "0.00%";
  totalRow.getCell(16).alignment = { vertical: "middle", horizontal: "right" };

  aplicarLargurasColunas(sheet, [
    10, 38, 14, 10, 18, 10, 18, 16, 16, 16, 18, 18, 18, 18, 16, 14, 18, 26, 42,
    42,
  ]);
}

function construirAbaCenarioAlternativo(
  workbook: ExcelJS.Workbook,
  itens: ResultadoAuditoriaItem[],
  config: ConfigSessaoAuditoria
): void {
  const sheet = workbook.addWorksheet("Cenario_Alternativo", {
    views: [{ state: "frozen", ySplit: 4 }],
  });

  const teseAtivaDesc = config.ivaNaBaseIcmsIss
    ? "IVA na Base do ICMS/ISS = SIM"
    : "IVA na Base do ICMS/ISS = NÃO";
  const teseInversaDesc = !config.ivaNaBaseIcmsIss
    ? "IVA na Base do ICMS/ISS = SIM"
    : "IVA na Base do ICMS/ISS = NÃO";

  sheet.mergeCells("A1:N1");
  const title = sheet.getCell("A1");
  title.value =
    "CENÁRIO ALTERNATIVO — RECÁLCULO SOB TESE TRIBUTÁRIA INVERSA E IMPACTO COMPARATIVO";
  title.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COR_AZUL_MARINHO },
  };
  title.font = {
    name: "Calibri",
    size: 13,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  title.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(1).height = 28;

  sheet.mergeCells("A2:N2");
  const sub = sheet.getCell("A2");
  sub.value = `Tese Ativa: ${teseAtivaDesc} | Tese Inversa Simulada: ${teseInversaDesc} | Impacto = Total Tese Inversa menos Total Tese Ativa`;
  sub.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COR_AZUL_SUBTITULO },
  };
  sub.font = { name: "Calibri", size: 10, color: { argb: "FFFFFFFF" } };
  sub.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(2).height = 22;

  const headerRow = sheet.getRow(4);
  headerRow.values = [
    "Item",
    "Descrição",
    "NCM/NBS",
    "Qtd",
    "Total Tese Ativa (R$)",
    "Base ICMS/ISS Inversa",
    "ICMS/ISS Inverso (R$)",
    "Base CBS/IBS Inversa",
    "CBS Efetiva Inversa",
    "IBS Efetivo Inverso",
    "Preço Unit. Inverso",
    "Total Tese Inversa (R$)",
    "Impacto Entre Teses (R$)",
    "Impacto (%)",
  ];
  estilizarCabecalhoTabela(headerRow);

  let somaAtiva = new Decimal(0);
  let somaInversa = new Decimal(0);
  let somaIcmsIssInv = new Decimal(0);
  let somaCbsInv = new Decimal(0);
  let somaIbsInv = new Decimal(0);

  itens.forEach((item, idx) => {
    const row = sheet.getRow(5 + idx);
    const ativo = item.cenarioAtivo;
    const alt = item.cenarioAlternativo;

    const totalAtivoDec = parseDecimalSeguro(ativo.precoTotalAuditado);
    const totalAltDec = parseDecimalSeguro(alt.precoTotalAuditado);
    const impactoDec = totalAltDec.minus(totalAtivoDec);
    const impactoPctDec = totalAtivoDec.gt(0)
      ? impactoDec.div(totalAtivoDec).mul(100)
      : new Decimal(0);

    somaAtiva = somaAtiva.plus(totalAtivoDec);
    somaInversa = somaInversa.plus(totalAltDec);
    somaIcmsIssInv = somaIcmsIssInv.plus(parseDecimalSeguro(alt.valorIcmsIss));
    somaCbsInv = somaCbsInv.plus(
      parseDecimalSeguro(alt.demonstrativoGov.vCbsEfetivo)
    );
    somaIbsInv = somaIbsInv.plus(
      parseDecimalSeguro(alt.demonstrativoGov.vIbsTotalEfetivo)
    );

    row.values = [
      item.input.numeroItem,
      item.input.descricao,
      item.input.codigoNcmNbs ?? "-",
      celulaDecimalFormatada(item.input.quantidade),
      celulaDecimalFormatada(totalAtivoDec),
      celulaDecimalFormatada(alt.baseCalculoIcmsIss),
      celulaDecimalFormatada(alt.valorIcmsIss),
      celulaDecimalFormatada(alt.baseCalculoCbsIbs),
      celulaDecimalFormatada(alt.demonstrativoGov.vCbsEfetivo),
      celulaDecimalFormatada(alt.demonstrativoGov.vIbsTotalEfetivo),
      celulaDecimalFormatada(alt.precoUnitarioAuditado),
      celulaDecimalFormatada(totalAltDec),
      celulaDecimalFormatada(impactoDec),
      celulaPercentualFormatada(impactoPctDec),
    ];

    estilizarLinhaDados(row, idx);
    row.getCell(1).alignment = { vertical: "middle", horizontal: "center" };
    row.getCell(4).numFmt = "#,##0.00";
    for (const c of [5, 6, 7, 8, 9, 10, 11, 12, 13]) {
      row.getCell(c).numFmt = "R$ #,##0.00";
      row.getCell(c).alignment = { vertical: "middle", horizontal: "right" };
    }
    row.getCell(14).numFmt = "0.00%";
    row.getCell(14).alignment = { vertical: "middle", horizontal: "right" };
  });

  const impactoTotal = somaInversa.minus(somaAtiva);
  const impactoTotalPct = somaAtiva.gt(0)
    ? impactoTotal.div(somaAtiva).mul(100)
    : new Decimal(0);

  const totalRow = sheet.getRow(5 + itens.length);
  totalRow.values = [
    "TOTAIS",
    `${itens.length} item(ns) comparados`,
    "",
    "",
    celulaDecimalFormatada(somaAtiva),
    "",
    celulaDecimalFormatada(somaIcmsIssInv),
    "",
    celulaDecimalFormatada(somaCbsInv),
    celulaDecimalFormatada(somaIbsInv),
    "",
    celulaDecimalFormatada(somaInversa),
    celulaDecimalFormatada(impactoTotal),
    celulaPercentualFormatada(impactoTotalPct),
  ];
  estilizarLinhaTotais(totalRow);
  for (const c of [5, 7, 9, 10, 12, 13]) {
    totalRow.getCell(c).numFmt = "R$ #,##0.00";
    totalRow.getCell(c).alignment = { vertical: "middle", horizontal: "right" };
  }
  totalRow.getCell(14).numFmt = "0.00%";
  totalRow.getCell(14).alignment = { vertical: "middle", horizontal: "right" };

  aplicarLargurasColunas(sheet, [
    10, 38, 14, 10, 18, 18, 18, 18, 16, 16, 16, 18, 20, 14,
  ]);
}

function construirAbaMemoriaCalculo(
  workbook: ExcelJS.Workbook,
  itens: ResultadoAuditoriaItem[],
  config: ConfigSessaoAuditoria,
  metadata: ReceitaDbMetadata
): void {
  const sheet = workbook.addWorksheet("Memoria_de_Calculo", {
    views: [{ state: "frozen", ySplit: 11 }],
  });

  sheet.mergeCells("A1:I1");
  const title = sheet.getCell("A1");
  title.value =
    "MEMÓRIA DE CÁLCULO AUDITÁVEL E RASTREABILIDADE NORMATIVA (SEI / ETP)";
  title.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: COR_AZUL_MARINHO },
  };
  title.font = {
    name: "Calibri",
    size: 13,
    bold: true,
    color: { argb: "FFFFFFFF" },
  };
  title.alignment = { vertical: "middle", horizontal: "left", indent: 1 };
  sheet.getRow(1).height = 28;

  const linhasMetadados: Array<[string, string, string, string]> = [
    ["versaoBanco", metadata.versaoBanco, "anoFiscal", String(config.anoFiscal)],
    ["commitSha1", metadata.commitSha1, "uf", config.uf],
    [
      "compiladoEm",
      metadata.compiladoEm,
      "toleranciaReais",
      `R$ ${config.toleranciaReais}`,
    ],
    [
      "repositorioOrigem",
      metadata.repositorioOrigem,
      "ivaNaBaseIcmsIss",
      config.ivaNaBaseIcmsIss ? "Sim" : "Não",
    ],
    [
      "Base Normativa",
      "LC 214/2025, art. 472 (Redutor de Compras Governamentais) & Resolução do Senado Federal nº 61/2026 & EC 132/2023",
      "Totais Catálogo",
      `NCM: ${metadata.totalNcm} | NBS: ${metadata.totalNbs} | Classificações: ${metadata.totalClassificacoes}`,
    ],
  ];

  linhasMetadados.forEach(([k1, v1, k2, v2], i) => {
    const r = sheet.getRow(3 + i);
    r.height = 20;
    r.getCell(1).value = k1;
    r.getCell(2).value = v1;
    sheet.mergeCells(3 + i, 2, 3 + i, 5);
    r.getCell(6).value = k2;
    r.getCell(7).value = v2;
    sheet.mergeCells(3 + i, 7, 3 + i, 9);

    for (const labelCol of [1, 6]) {
      const c = r.getCell(labelCol);
      c.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: COR_FUNDO_KPI },
      };
      c.font = {
        name: "Calibri",
        size: 9,
        bold: true,
        color: { argb: "FF1E293B" },
      };
    }
    for (let col = 1; col <= 9; col++) {
      const cell = r.getCell(col);
      if (col !== 1 && col !== 6) {
        cell.font = { name: "Calibri", size: 9, color: { argb: "FF0F172A" } };
      }
      cell.alignment = { vertical: "middle", wrapText: true };
      cell.border = {
        top: { style: "thin", color: { argb: COR_BORDA } },
        bottom: { style: "thin", color: { argb: COR_BORDA } },
        left: { style: "thin", color: { argb: COR_BORDA } },
        right: { style: "thin", color: { argb: COR_BORDA } },
      };
    }
  });

  const headerRow = sheet.getRow(11);
  headerRow.values = [
    "Item",
    "Descrição",
    "NCM/NBS",
    "cClassTrib",
    "CST",
    "Fundamento Legal",
    "Redutor Gov",
    "Equações Passo a Passo",
    "Texto Formal SEI/ETP",
  ];
  estilizarCabecalhoTabela(headerRow);

  itens.forEach((item, idx) => {
    const row = sheet.getRow(12 + idx);
    const opcao = item.input.opcaoClassificacao;
    const redutorDesc = item.aplicaRedutorGov
      ? "Aplicado (LC 214/2025 art. 472)"
      : `Não aplicado${item.motivoBloqueioRedutor ? ` — ${item.motivoBloqueioRedutor}` : ""}`;

    const equacoesTexto = item.equacoesPassoAPasso.join("\n");

    row.values = [
      item.input.numeroItem,
      item.input.descricao,
      item.input.codigoNcmNbs ?? "-",
      opcao?.cClassTrib ?? "Padrão / N/A",
      opcao?.cst ?? "-",
      opcao?.fundamentoLegal ?? "Regra Geral LC 214/2025",
      redutorDesc,
      equacoesTexto,
      item.memoriaCalculoTextoFormal,
    ];

    estilizarLinhaDados(row, idx);
    const linhasEq = Math.max(
      item.equacoesPassoAPasso.length,
      Math.ceil((item.memoriaCalculoTextoFormal?.length ?? 40) / 55),
      2
    );
    row.height = Math.min(Math.max(linhasEq * 15, 30), 180);

    row.getCell(1).alignment = { vertical: "top", horizontal: "center" };
    row.getCell(3).alignment = { vertical: "top", horizontal: "center" };
    row.getCell(4).alignment = { vertical: "top", horizontal: "center" };
    row.getCell(5).alignment = { vertical: "top", horizontal: "center" };
    for (const c of [2, 6, 7, 8, 9]) {
      row.getCell(c).alignment = { vertical: "top", wrapText: true };
    }
  });

  aplicarLargurasColunas(sheet, [10, 32, 14, 14, 10, 30, 26, 48, 56]);
}

export async function gerarRelatorioAuditoriaBuffer(
  itens: ResultadoAuditoriaItem[],
  config: ConfigSessaoAuditoria,
  metadata: ReceitaDbMetadata
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Auditor Tributário de Licitações (Reforma 2027)";
  workbook.created = new Date();

  construirAbaAuditoria(workbook, itens, config);
  construirAbaCenarioAlternativo(workbook, itens, config);
  construirAbaMemoriaCalculo(workbook, itens, config, metadata);

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
