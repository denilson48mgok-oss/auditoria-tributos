import ExcelJS from "exceljs";
import Decimal from "decimal.js";

interface LinhaExemploModelo {
  item: string;
  descricao: string;
  ncmNbs: string;
  tipo: string;
  regime: string;
  quantidade: string;
  precoProposto: string;
  valorLiquido: string;
  icmsIss: string;
  aliqCbsIbs: string;
  estimado2026: string;
}

const CABECALHOS_MODELO = [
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
] as const;

const LINHAS_EXEMPLO: LinhaExemploModelo[] = [
  {
    item: "1",
    descricao:
      "Notebook Corporativo 16GB RAM SSD 512GB - Mercadoria Regime Regular",
    ncmNbs: "84713012",
    tipo: "BEM",
    regime: "Regime Regular (Lucro Real)",
    quantidade: "10",
    precoProposto: "4500.00",
    valorLiquido: "",
    icmsIss: "18.00",
    aliqCbsIbs: "",
    estimado2026: "4650.00",
  },
  {
    item: "2",
    descricao: "Serviço de Desenvolvimento e Manutenção de Software - ISS",
    ncmNbs: "1.1502.10.00",
    tipo: "SERVICO",
    regime: "Regime Regular (Lucro Presumido)",
    quantidade: "12",
    precoProposto: "8000.00",
    valorLiquido: "",
    icmsIss: "5.00",
    aliqCbsIbs: "",
    estimado2026: "8200.00",
  },
  {
    item: "3",
    descricao:
      "Medicamento de Uso Hospitalar (Anexo IV - Redução 60% CBS/IBS)",
    ncmNbs: "30049099",
    tipo: "BEM",
    regime: "Regime Regular (Lucro Real)",
    quantidade: "500",
    precoProposto: "120.00",
    valorLiquido: "",
    icmsIss: "18.00",
    aliqCbsIbs: "",
    estimado2026: "125.00",
  },
  {
    item: "4",
    descricao: "Material de Expediente e Papelaria - Simples Nacional DAS",
    ncmNbs: "48025610",
    tipo: "BEM",
    regime: "Simples Nacional (DAS)",
    quantidade: "200",
    precoProposto: "25.00",
    valorLiquido: "",
    icmsIss: "0.00",
    aliqCbsIbs: "0.00",
    estimado2026: "24.50",
  },
];

function valorCelulaDecimal(valor: string): number | null {
  if (!valor.trim()) return null;
  return Number(new Decimal(valor).toFixed(2));
}

export async function gerarPlanilhaModeloBuffer(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Auditor Tributário de Licitações (Reforma 2027)";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Itens_Licitacao", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  const headerRow = sheet.addRow([...CABECALHOS_MODELO]);
  headerRow.height = 28;

  headerRow.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F2744" },
    };
    cell.font = {
      name: "Calibri",
      size: 11,
      bold: true,
      color: { argb: "FFFFFFFF" },
    };
    cell.alignment = {
      vertical: "middle",
      horizontal: "center",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF1E3A5F" } },
      bottom: { style: "medium", color: { argb: "FF0A192F" } },
      left: { style: "thin", color: { argb: "FF1E3A5F" } },
      right: { style: "thin", color: { argb: "FF1E3A5F" } },
    };
  });

  for (const exemplo of LINHAS_EXEMPLO) {
    const row = sheet.addRow([
      exemplo.item,
      exemplo.descricao,
      exemplo.ncmNbs,
      exemplo.tipo,
      exemplo.regime,
      Number(new Decimal(exemplo.quantidade).toFixed(2)),
      valorCelulaDecimal(exemplo.precoProposto),
      valorCelulaDecimal(exemplo.valorLiquido),
      valorCelulaDecimal(exemplo.icmsIss),
      valorCelulaDecimal(exemplo.aliqCbsIbs),
      valorCelulaDecimal(exemplo.estimado2026),
    ]);

    row.height = 22;

    row.getCell(6).numFmt = "#,##0.00";
    row.getCell(7).numFmt = "R$ #,##0.00";
    row.getCell(8).numFmt = "R$ #,##0.00";
    row.getCell(9).numFmt = '0.00"%"';
    row.getCell(10).numFmt = '0.00"%"';
    row.getCell(11).numFmt = "R$ #,##0.00";

    row.eachCell({ includeEmpty: true }, (cell, colNumber) => {
      cell.font = { name: "Calibri", size: 10, color: { argb: "FF1F2937" } };
      cell.alignment = {
        vertical: "middle",
        horizontal:
          colNumber === 1 || colNumber === 4 ? "center" : colNumber >= 6 ? "right" : "left",
      };
      cell.border = {
        top: { style: "thin", color: { argb: "FFE5E7EB" } },
        bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
        left: { style: "thin", color: { argb: "FFE5E7EB" } },
        right: { style: "thin", color: { argb: "FFE5E7EB" } },
      };
    });
  }

  // Largura automatica baseada no conteudo e cabecalhos
  sheet.columns.forEach((column, idx) => {
    let maxLen = CABECALHOS_MODELO[idx]?.length ?? 12;
    column.eachCell?.({ includeEmpty: false }, (cell) => {
      const len = String(cell.value ?? "").length;
      if (len > maxLen) maxLen = len;
    });
    column.width = Math.min(Math.max(maxLen + 5, 14), 56);
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer);
}
