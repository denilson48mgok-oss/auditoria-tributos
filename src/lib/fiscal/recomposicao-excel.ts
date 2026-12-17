import ExcelJS from "exceljs";
import {
  CENARIOS_EXEMPLO_RECOMPOSICAO,
  rotuloRegime2026,
  rotuloVereditoCurto,
  type AssinaturaContrato,
  type InputRecomposicaoContrato,
  type RegimeContrato2026,
  type ResultadoRecomposicaoContrato,
  type ResumoContratoAgrupado,
  type TipoObjetoContrato,
} from "@/lib/fiscal/recomposicao-contratos";
import { sanitizarStringNumerica } from "@/lib/fiscal/arredondamento";

export interface LinhaPlanilhaRecomposicao {
  linhaPlanilha: number;
  input: InputRecomposicaoContrato;
}

const COLUNAS_MODELO = [
  {
    key: "numeroContrato",
    header: "Nº Contrato ou ARP",
    width: 22,
    note: "Ex.: CT 014/2026 ou ARP 05/2026. Repita o mesmo número se a Ata tiver vários itens; o sistema agrupa automaticamente.",
  },
  {
    key: "fornecedor",
    header: "Fornecedor",
    width: 30,
    note: "Nome ou Razão Social da empresa contratada.",
  },
  {
    key: "descricao",
    header: "Descrição do Item / Objeto",
    width: 36,
    note: "Ex.: Arroz tipo 1, Notebooks, Manutenção de impressoras.",
  },
  {
    key: "tipoObjeto",
    header: "Tipo (Mercadoria ou Serviço)",
    width: 24,
    note: "Aceita: Mercadoria, Produto, Bem ou Serviço.",
  },
  {
    key: "codigoNcmNbs",
    header: "Código NCM ou NBS (opcional)",
    width: 24,
    note: "8 dígitos NCM ou código NBS. O sistema busca isenção/redução ou monofásico na base da Receita Federal automaticamente.",
  },
  {
    key: "regime2026",
    header: "Regime 2026 (Real / Presumido / Simples)",
    width: 32,
    note: "Aceita: Lucro Real, Real, Lucro Presumido, Presumido, Simples, MEI ou Híbrido.",
  },
  {
    key: "assinatura",
    header: "Assinado até 2026? (Sim / Não)",
    width: 24,
    note: "Padrão: Sim. Se colocar Não ou 2027, o sistema indefere automaticamente (contrato firmado sob a lei nova).",
  },
  {
    key: "precoAtual2026",
    header: "Preço Atual 2026 (R$)",
    width: 22,
    note: "Valor unitário ou mensal vigente no contrato em 2026.",
  },
  {
    key: "saldoRestante2027",
    header: "Saldo Restante em 2027 (Qtd ou Meses)",
    width: 26,
    note: "Quantas unidades ou meses ainda serão pagos em 2027.",
  },
  {
    key: "precoPedidoEmpresa",
    header: "Preço Pedido pela Empresa (R$ — deixe vazio se não pediu)",
    width: 34,
    note: "Preencha só se houve requerimento de aumento. Se deixar vazio, o sistema avalia se cabe Agir de Ofício (Art. 375).",
  },
  {
    key: "aliqIcmsIssPct",
    header: "ICMS ou ISS % (opcional)",
    width: 22,
    note: "Se vazio, usa a alíquota padrão da UF da sessão para Mercadoria (ex.: 18%) ou 5% para Serviço.",
  },
] as const;

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function extrairTextoCelula(valor: ExcelJS.CellValue): string {
  if (valor === null || valor === undefined) return "";
  if (typeof valor === "string") return valor.trim();
  if (typeof valor === "number" || typeof valor === "boolean") {
    return String(valor).trim();
  }
  if (valor instanceof Date) {
    return valor.toISOString().slice(0, 10);
  }
  if (typeof valor === "object") {
    if ("result" in valor && valor.result !== undefined && valor.result !== null) {
      return String(valor.result).trim();
    }
    if ("richText" in valor && Array.isArray(valor.richText)) {
      return valor.richText.map((r) => r.text).join("").trim();
    }
    if ("text" in valor && typeof valor.text === "string") {
      return valor.text.trim();
    }
  }
  return String(valor).trim();
}

function parseTipoObjeto(raw: string): TipoObjetoContrato {
  const norm = normalizarTexto(raw);
  if (norm.includes("serv") || norm.includes("nbs") || norm.includes("iss")) {
    return "SERVICO";
  }
  return "MERCADORIA";
}

function parseRegime2026(raw: string): RegimeContrato2026 {
  const norm = normalizarTexto(raw);
  if (norm.includes("hibrid") || norm.includes("fora")) {
    return "SIMPLES_HIBRIDO";
  }
  if (norm.includes("simples") || norm.includes("mei") || norm.includes("das")) {
    return "SIMPLES_DAS";
  }
  if (norm.includes("presum") || norm.includes("lp") || norm.includes("3,65") || norm.includes("3.65")) {
    return "LUCRO_PRESUMIDO";
  }
  return "LUCRO_REAL";
}

function parseAssinatura(raw: string): AssinaturaContrato {
  const norm = normalizarTexto(raw);
  if (!norm) return "ATE_2026";
  if (
    norm === "nao" ||
    norm === "n" ||
    norm === "no" ||
    norm.includes("2027") ||
    norm.includes("pos")
  ) {
    return "EM_2027";
  }
  return "ATE_2026";
}

function parseNumeroOpcional(raw: string): string | undefined {
  const limpo = raw.trim();
  if (!limpo) return undefined;
  try {
    return sanitizarStringNumerica(limpo);
  } catch {
    return undefined;
  }
}

export async function gerarPlanilhaModeloRecomposicao(): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Auditor 2027";
  workbook.created = new Date();

  // Aba 1: Contratos
  const wsContratos = workbook.addWorksheet("Contratos", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  wsContratos.columns = COLUNAS_MODELO.map((c) => ({
    header: c.header,
    key: c.key,
    width: c.width,
  }));

  const headerRow = wsContratos.getRow(1);
  headerRow.height = 34;
  headerRow.eachCell((cell, colNumber) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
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
      bottom: { style: "thin", color: { argb: "FF1D4ED8" } },
    };
    const meta = COLUNAS_MODELO[colNumber - 1];
    if (meta?.note) {
      cell.note = meta.note;
    }
  });

  const regimeLabelModelo: Record<RegimeContrato2026, string> = {
    LUCRO_REAL: "Lucro Real",
    LUCRO_PRESUMIDO: "Lucro Presumido",
    SIMPLES_DAS: "Simples Nacional",
    SIMPLES_HIBRIDO: "Simples Híbrido",
  };

  for (const ex of CENARIOS_EXEMPLO_RECOMPOSICAO) {
    const row = wsContratos.addRow({
      numeroContrato: ex.numeroContrato ?? "",
      fornecedor: ex.fornecedor ?? "",
      descricao: ex.descricao ?? "",
      tipoObjeto: ex.tipoObjeto === "MERCADORIA" ? "Mercadoria" : "Serviço",
      codigoNcmNbs: ex.codigoNcmNbs ?? "",
      regime2026: regimeLabelModelo[ex.regime2026],
      assinatura: ex.assinatura === "ATE_2026" ? "Sim" : "Não",
      precoAtual2026: Number(ex.precoAtual2026),
      saldoRestante2027: Number(ex.saldoRestante2027),
      precoPedidoEmpresa: ex.precoPedidoEmpresa
        ? Number(ex.precoPedidoEmpresa)
        : "",
      aliqIcmsIssPct: ex.aliqIcmsIssPct ? Number(ex.aliqIcmsIssPct) : "",
    });
    row.getCell("precoAtual2026").numFmt = "#,##0.00";
    row.getCell("precoPedidoEmpresa").numFmt = "#,##0.00";
    row.getCell("aliqIcmsIssPct").numFmt = "0.00";
  }

  // Aba 2: Como preencher
  const wsGuia = workbook.addWorksheet("Como preencher");
  wsGuia.columns = [
    { header: "Seção / Coluna", key: "secao", width: 34 },
    { header: "Como preencher (em português simples)", key: "explicacao", width: 72 },
    { header: "Onde encontrar essa informação", key: "onde", width: 42 },
  ];

  const guiaHeader = wsGuia.getRow(1);
  guiaHeader.height = 28;
  guiaHeader.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
  });

  const linhasGuia: Array<[string, string, string]> = [
    [
      "REGRA DE OURO (Atas com vários itens)",
      "Cada linha representa 1 contrato ou 1 item de Ata. Se você tiver uma Ata de Registro de Preços com vários itens, basta repetir o mesmo número na coluna 'Nº Contrato ou ARP' que o sistema mostrará tanto o resultado item a item quanto o total agrupado da Ata.",
      "Ata de Registro de Preços (ARP) ou Contrato vigente.",
    ],
    [
      "1. Nº Contrato ou ARP",
      "Número identificador do processo/contrato (ex.: CT 014/2026 ou ARP 05/2026).",
      "Capa do contrato ou sistema de gestão/SEI.",
    ],
    [
      "2. Fornecedor",
      "Nome ou Razão Social da empresa contratada.",
      "Contrato, Nota de Empenho ou Nota Fiscal.",
    ],
    [
      "3. Descrição do Item / Objeto",
      "Nome curto do produto ou serviço (ex.: Arroz tipo 1, Notebooks, Manutenção de impressoras).",
      "Termo de Referência ou planilha de itens da Ata.",
    ],
    [
      "4. Tipo (Mercadoria ou Serviço)",
      "Escreva 'Mercadoria' (ou Produto/Bem) para compras e 'Serviço' para serviços gerais sem mão de obra exclusiva.",
      "Objeto do contrato. (Para limpeza/vigilância com postos, use o módulo IN 05/2017).",
    ],
    [
      "5. Código NCM ou NBS (opcional)",
      "Informe o NCM (8 dígitos) ou NBS se tiver. O sistema consulta a base oficial da Receita Federal automaticamente para aplicar isenção (Cesta Básica), redução de 60% (Saúde/Educação) ou trava de Monofásico (Combustíveis).",
      "Nota Fiscal (DANFE/NFS-e) ou catálogo do item.",
    ],
    [
      "6. Regime 2026",
      "Escreva: 'Lucro Real', 'Lucro Presumido', 'Simples' (ou MEI) ou 'Híbrido'.",
      "Consulta de CNPJ dentro do próprio Auditor 2027 ou declaração da empresa.",
    ],
    [
      "7. Assinado até 2026?",
      "Deixe 'Sim' para contratos assinados até 31/12/2026. Coloque 'Não' para contratos assinados já em 2027 (o sistema indefere automaticamente).",
      "Data de assinatura do Contrato ou Ata.",
    ],
    [
      "8. Preço Atual 2026 (R$)",
      "Valor unitário do item ou valor mensal vigente em 2026.",
      "Último aditivo ou ata vigente.",
    ],
    [
      "9. Saldo Restante em 2027",
      "Quantidade de unidades ou número de meses que ainda serão pagos em 2027 (define o impacto financeiro total).",
      "Saldo de empenho / controle do fiscal do contrato.",
    ],
    [
      "10. Preço Pedido pela Empresa",
      "Preencha APENAS se a empresa protocolou pedido de aumento. Deixe VAZIO para revisão preventiva — o sistema dirá onde você deve Agir de Ofício para reduzir o preço!",
      "Requerimento / ofício da empresa no SEI.",
    ],
    [
      "11. ICMS ou ISS % (opcional)",
      "Se deixar vazio, o sistema usa automaticamente o ICMS da UF configurada na sessão (ex.: 18%) para Mercadorias e 5% de ISS para Serviços.",
      "Nota Fiscal do fornecedor ou legislação municipal/estadual.",
    ],
    ["", "", ""],
    ["O QUE SIGNIFICA CADA RESULTADO", "Ação recomendada para o gestor do contrato", "Base legal"],
    [
      "AGIR DE OFÍCIO (Redução)",
      "A empresa não pediu nada, mas o imposto caiu em 2027. Notifique a empresa para baixar o preço e gerar economia ao cofre público.",
      "Art. 375 e Art. 472, LC 214/2025",
    ],
    [
      "INDEFERIR + AGIR DE OFÍCIO",
      "A empresa pediu aumento, mas a lei reduziu o imposto! Indefira o pedido e abra revisão de ofício para reduzir o valor.",
      "Art. 375, LC 214/2025",
    ],
    [
      "DEFERIMENTO INTEGRAL",
      "Pedido dentro do teto legal 2027. Aprova exatamente o valor pedido (regra anti-ultra petita).",
      "Art. 374, LC 214/2025",
    ],
    [
      "DEFERIMENTO PARCIAL (Glosa)",
      "O imposto realmente subiu, mas a empresa pediu acima do teto legal. Aprova só até o teto e corta o excesso.",
      "Art. 374 e Art. 472, LC 214/2025",
    ],
    [
      "INDEFERIMENTO",
      "Contrato inelegível (assinado em 2027, Simples Nacional, Simples Híbrido ou Monofásico) ou sem impacto tributário.",
      "Art. 41, § 3º / Art. 472, II / Acórdão 3.290/2026-TCU",
    ],
    [
      "AGUARDAR REQUERIMENTO",
      "A carga tende a subir, mas a empresa não pediu. NÃO reajuste por conta própria; aguarde requerimento formal.",
      "Art. 374, LC 214/2025",
    ],
  ];

  for (const [secao, explicacao, onde] of linhasGuia) {
    const r = wsGuia.addRow({ secao, explicacao, onde });
    r.alignment = { vertical: "top", wrapText: true };
    if (secao === "O QUE SIGNIFICA CADA RESULTADO" || secao === "REGRA DE OURO (Atas com vários itens)") {
      r.font = { bold: true };
      r.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFE2E8F0" },
        };
      });
    }
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

function parseCsvLinhas(texto: string): string[][] {
  const limpo = texto.replace(/^\uFEFF/, "");
  const primeiraLinha = limpo.split(/\r?\n/)[0] ?? "";
  const separador =
    (primeiraLinha.match(/;/g)?.length ?? 0) >=
    (primeiraLinha.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";

  const linhas: string[][] = [];
  let linhaAtual: string[] = [];
  let campo = "";
  let emAspas = false;

  for (let i = 0; i < limpo.length; i++) {
    const ch = limpo[i];
    if (emAspas) {
      if (ch === '"' && limpo[i + 1] === '"') {
        campo += '"';
        i++;
      } else if (ch === '"') {
        emAspas = false;
      } else {
        campo += ch;
      }
    } else if (ch === '"') {
      emAspas = true;
    } else if (ch === separador) {
      linhaAtual.push(campo.trim());
      campo = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && limpo[i + 1] === "\n") i++;
      linhaAtual.push(campo.trim());
      if (linhaAtual.some((c) => c.length > 0)) {
        linhas.push(linhaAtual);
      }
      linhaAtual = [];
      campo = "";
    } else {
      campo += ch;
    }
  }
  linhaAtual.push(campo.trim());
  if (linhaAtual.some((c) => c.length > 0)) {
    linhas.push(linhaAtual);
  }
  return linhas;
}

interface MapaColunas {
  numeroContrato: number;
  fornecedor: number;
  descricao: number;
  tipoObjeto: number;
  codigoNcmNbs: number;
  regime2026: number;
  assinatura: number;
  precoAtual2026: number;
  saldoRestante2027: number;
  precoPedidoEmpresa: number;
  aliqIcmsIssPct: number;
}

function mapearCabecalhos(cabecalhos: string[]): MapaColunas {
  const mapa: MapaColunas = {
    numeroContrato: 0,
    fornecedor: 1,
    descricao: 2,
    tipoObjeto: 3,
    codigoNcmNbs: 4,
    regime2026: 5,
    assinatura: 6,
    precoAtual2026: 7,
    saldoRestante2027: 8,
    precoPedidoEmpresa: 9,
    aliqIcmsIssPct: 10,
  };

  cabecalhos.forEach((col, idx) => {
    const norm = normalizarTexto(col);
    if (!norm) return;
    if (norm.includes("contrato") || norm.includes("arp") || norm.includes("ata")) {
      mapa.numeroContrato = idx;
    } else if (norm.includes("pedido") || norm.includes("pleit") || norm.includes("solicit")) {
      mapa.precoPedidoEmpresa = idx;
    } else if (norm.includes("fornecedor") || norm.includes("empresa")) {
      mapa.fornecedor = idx;
    } else if (norm.includes("descri") || norm.includes("objeto") || norm.includes("item")) {
      mapa.descricao = idx;
    } else if (norm.includes("tipo")) {
      mapa.tipoObjeto = idx;
    } else if (norm.includes("ncm") || norm.includes("nbs") || norm.includes("codigo")) {
      mapa.codigoNcmNbs = idx;
    } else if (norm.includes("regime")) {
      mapa.regime2026 = idx;
    } else if (norm.includes("assinad") || norm.includes("vigencia") || norm.includes("ate 2026")) {
      mapa.assinatura = idx;
    } else if (norm.includes("preco") || norm.includes("valor") || norm.includes("atual")) {
      mapa.precoAtual2026 = idx;
    } else if (norm.includes("saldo") || norm.includes("qtd") || norm.includes("quant") || norm.includes("meses")) {
      mapa.saldoRestante2027 = idx;
    } else if (norm.includes("icms") || norm.includes("iss") || norm.includes("aliq")) {
      mapa.aliqIcmsIssPct = idx;
    }
  });

  return mapa;
}

export async function lerPlanilhaRecomposicao(
  buffer: Buffer,
  nomeArquivo: string
): Promise<LinhaPlanilhaRecomposicao[]> {
  const lower = nomeArquivo.toLowerCase();
  let matriz: string[][] = [];

  if (lower.endsWith(".csv") || lower.endsWith(".txt")) {
    matriz = parseCsvLinhas(buffer.toString("utf-8"));
  } else {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as Parameters<ExcelJS.Xlsx["load"]>[0]);
    const ws =
      workbook.worksheets.find(
        (s) => !normalizarTexto(s.name).includes("como preencher")
      ) ?? workbook.worksheets[0];

    if (!ws) {
      throw new Error("A planilha não possui nenhuma aba legível.");
    }

    ws.eachRow({ includeEmpty: false }, (row) => {
      const vals: string[] = [];
      const maxCol = Math.max(row.cellCount, 11);
      for (let c = 1; c <= maxCol; c++) {
        vals.push(extrairTextoCelula(row.getCell(c).value));
      }
      if (vals.some((v) => v.length > 0)) {
        matriz.push(vals);
      }
    });
  }

  if (matriz.length < 2) {
    throw new Error(
      "A planilha precisa ter ao menos o cabeçalho na linha 1 e 1 linha de contrato preenchida."
    );
  }

  const mapa = mapearCabecalhos(matriz[0]);
  const linhas: LinhaPlanilhaRecomposicao[] = [];

  for (let i = 1; i < matriz.length; i++) {
    const cols = matriz[i];
    const precoStr = parseNumeroOpcional(cols[mapa.precoAtual2026] ?? "");
    const descricao = (cols[mapa.descricao] ?? "").trim();
    const numeroContrato = (cols[mapa.numeroContrato] ?? "").trim();

    if (!precoStr && !descricao && !numeroContrato) continue;
    if (!precoStr) continue;

    const saldoStr = parseNumeroOpcional(cols[mapa.saldoRestante2027] ?? "") ?? "1";
    const pedidoStr = parseNumeroOpcional(cols[mapa.precoPedidoEmpresa] ?? "");
    const aliqStr = parseNumeroOpcional(cols[mapa.aliqIcmsIssPct] ?? "");

    linhas.push({
      linhaPlanilha: i + 1,
      input: {
        id: `linha-${i + 1}`,
        numeroContrato: numeroContrato || `Linha ${i + 1}`,
        fornecedor: (cols[mapa.fornecedor] ?? "").trim() || "Fornecedor não informado",
        descricao: descricao || "Item sem descrição",
        tipoObjeto: parseTipoObjeto(cols[mapa.tipoObjeto] ?? ""),
        codigoNcmNbs: (cols[mapa.codigoNcmNbs] ?? "").replace(/[^\d.]/g, "").trim(),
        regime2026: parseRegime2026(cols[mapa.regime2026] ?? ""),
        assinatura: parseAssinatura(cols[mapa.assinatura] ?? ""),
        precoAtual2026: precoStr,
        saldoRestante2027: saldoStr,
        precoPedidoEmpresa: pedidoStr,
        aliqIcmsIssPct: aliqStr,
      },
    });
  }

  if (linhas.length === 0) {
    throw new Error(
      "Nenhuma linha válida com 'Preço Atual 2026' encontrado. Confira o preenchimento usando a aba 'Como preencher' do modelo."
    );
  }

  return linhas;
}

export async function exportarRelatorioRecomposicaoXlsx(
  resultados: ResultadoRecomposicaoContrato[],
  agrupados: ResumoContratoAgrupado[]
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Auditor 2027";
  workbook.created = new Date();

  // Aba 1: Itens Auditados
  const wsItens = workbook.addWorksheet("Itens Auditados", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  wsItens.columns = [
    { header: "Nº Contrato / ARP", key: "numeroContrato", width: 20 },
    { header: "Fornecedor", key: "fornecedor", width: 28 },
    { header: "Descrição do Item", key: "descricao", width: 32 },
    { header: "Tipo", key: "tipo", width: 14 },
    { header: "NCM / NBS", key: "codigo", width: 14 },
    { header: "Regime 2026", key: "regime", width: 28 },
    { header: "Veredito", key: "veredito", width: 26 },
    { header: "Preço 2026 (R$)", key: "p26", width: 16 },
    { header: "Teto Legal 2027 (R$)", key: "p27", width: 18 },
    { header: "Preço Pedido (R$)", key: "pedido", width: 16 },
    { header: "Preço Aprovado 2027 (R$)", key: "aprovado", width: 20 },
    { header: "Variação (%)", key: "varPct", width: 14 },
    { header: "Saldo 2027", key: "saldo", width: 14 },
    { header: "Impacto Saldo 2027 (R$)", key: "impacto", width: 22 },
    { header: "Excesso Barrado / Glosa (R$)", key: "excesso", width: 24 },
    { header: "Materialidade", key: "materialidade", width: 20 },
    { header: "Orientação Prática", key: "orientacao", width: 48 },
    { header: "Fundamento Legal", key: "fundamento", width: 48 },
  ];

  const h1 = wsItens.getRow(1);
  h1.height = 28;
  h1.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF1E3A8A" },
    };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });

  for (const r of resultados) {
    const row = wsItens.addRow({
      numeroContrato: r.numeroContrato,
      fornecedor: r.fornecedor,
      descricao: r.descricao,
      tipo: r.tipoObjeto === "MERCADORIA" ? "Mercadoria" : "Serviço",
      codigo: r.codigoNcmNbs || "-",
      regime: rotuloRegime2026(r.regime2026),
      veredito: rotuloVereditoCurto(r.veredito),
      p26: Number(r.precoAtual2026),
      p27: Number(r.precoTeto2027),
      pedido: r.precoPedidoEmpresa ? Number(r.precoPedidoEmpresa) : "",
      aprovado: Number(r.precoAprovado2027),
      varPct: Number(r.variacaoPct),
      saldo: Number(r.saldoRestante2027),
      impacto: Number(r.impactoSaldo2027),
      excesso: Number(r.excessoSaldoTotal),
      materialidade:
        r.materialidade === "PRIORITARIO"
          ? "Prioritário (Vale aditivo)"
          : "Baixa materialidade",
      orientacao: r.orientacaoPratica,
      fundamento: r.fundamentoLegal,
    });

    ["p26", "p27", "pedido", "aprovado", "impacto", "excesso"].forEach((k) => {
      row.getCell(k).numFmt = "#,##0.00";
    });
    row.getCell("varPct").numFmt = "0.00";
  }

  // Aba 2: Resumo por Contrato ou ARP
  const wsResumo = workbook.addWorksheet("Resumo por Contrato ou ARP", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  wsResumo.columns = [
    { header: "Nº Contrato / ARP", key: "numeroContrato", width: 22 },
    { header: "Fornecedor", key: "fornecedor", width: 30 },
    { header: "Qtd. Itens", key: "qtdItens", width: 12 },
    { header: "Status Prioritário", key: "piorVeredito", width: 28 },
    { header: "Economia de Ofício (R$)", key: "economiaOficioTotal", width: 22 },
    { header: "Excesso Barrado / Glosa (R$)", key: "excessoBarradoTotal", width: 24 },
    { header: "Acréscimo Aprovado (R$)", key: "acrescimoAprovadoTotal", width: 22 },
    { header: "Impacto Líquido 2027 (R$)", key: "saldoImpactoLiquido", width: 24 },
  ];

  const h2 = wsResumo.getRow(1);
  h2.height = 28;
  h2.eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF0F172A" },
    };
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });

  for (const g of agrupados) {
    const row = wsResumo.addRow({
      numeroContrato: g.numeroContrato,
      fornecedor: g.fornecedor,
      qtdItens: g.qtdItens,
      piorVeredito: rotuloVereditoCurto(g.piorVeredito),
      economiaOficioTotal: Number(g.economiaOficioTotal),
      excessoBarradoTotal: Number(g.excessoBarradoTotal),
      acrescimoAprovadoTotal: Number(g.acrescimoAprovadoTotal),
      saldoImpactoLiquido: Number(g.saldoImpactoLiquido),
    });
    [
      "economiaOficioTotal",
      "excessoBarradoTotal",
      "acrescimoAprovadoTotal",
      "saldoImpactoLiquido",
    ].forEach((k) => {
      row.getCell(k).numFmt = "#,##0.00";
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
