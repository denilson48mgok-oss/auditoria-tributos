import ExcelJS from "exceljs";
import Decimal from "decimal.js";
import type {
  InputCalculoItem,
  MapeamentoColunasExcel,
  TipoOperacao,
} from "@/types/auditoria";

export interface ResultadoInspecaoPlanilha {
  colunas: string[];
  preview: Record<string, string>[];
  linhas: Record<string, string>[];
  mapeamentoSugerido: MapeamentoColunasExcel;
  totalLinhas: number;
  percentuaisNormalizados: boolean;
}

type CampoMapeamento = keyof MapeamentoColunasExcel;

const REGRAS_AUTO_MAPEAMENTO: Array<{
  campo: CampoMapeamento;
  numerico?: boolean;
  termos: string[];
}> = [
  {
    campo: "precoReferencia2026",
    numerico: true,
    termos: [
      "estimado 2026",
      "referencia 2026",
      "preco 2026",
      "valor 2026",
      "ref 2026",
      "2026",
      "estimado",
    ],
  },
  {
    campo: "recolheCbsIbsPorFora",
    termos: [
      "recolhe cbs ibs por fora",
      "recolhe por fora",
      "cbs ibs por fora",
      "destaca cbs ibs",
      "por fora",
    ],
  },
  {
    campo: "reducaoSetorialPct",
    numerico: true,
    termos: [
      "reducao setorial",
      "red setorial",
      "percentual reducao",
      "reducao cbs ibs",
      "reducao",
    ],
  },
  {
    campo: "dispensaPresencial",
    termos: [
      "dispensa presencial",
      "compra presencial",
      "art 472 i",
      "presencial",
    ],
  },
  {
    campo: "monofasico",
    termos: [
      "monofasico",
      "aliquota uniforme",
      "monofasica",
      "uniforme monofasica",
      "art 472 ii",
    ],
  },
  {
    campo: "aliquotaDeclaradaCbsIbsPct",
    numerico: true,
    termos: [
      "aliquota cbs ibs",
      "aliq cbs ibs",
      "cbs ibs",
      "ibs cbs",
      "aliquota cbs",
      "aliquota declarada",
      "aliquota iva",
      "cbs",
      "ibs",
    ],
  },
  {
    campo: "aliquotaIcmsIssPct",
    numerico: true,
    termos: [
      "icms iss",
      "aliquota icms",
      "aliquota iss",
      "aliq icms",
      "aliq iss",
      "icms",
      "iss",
    ],
  },
  {
    campo: "valorLiquidoBase",
    numerico: true,
    termos: [
      "valor liquido",
      "vl liquido",
      "vlr liquido",
      "preco liquido",
      "base liquida",
      "valor base",
      "liquido",
    ],
  },
  {
    campo: "precoFinalProposto",
    numerico: true,
    termos: [
      "preco proposto",
      "valor unitario",
      "vl unitario",
      "vlr unitario",
      "preco unitario",
      "valor proposto",
      "preco final",
      "valor final",
      "valor lance",
      "lance",
      "proposta",
      "preco",
      "unitario",
    ],
  },
  {
    campo: "codigoNcmNbs",
    termos: [
      "ncm nbs",
      "codigo ncm",
      "codigo nbs",
      "ncm",
      "nbs",
      "lc 116",
      "lc116",
      "catmat",
      "catser",
      "classificacao fiscal",
    ],
  },
  {
    campo: "regimeTributario",
    termos: [
      "regime tributario",
      "enquadramento",
      "regime",
      "tributacao",
      "simples",
    ],
  },
  {
    campo: "tipoOperacao",
    termos: ["tipo operacao", "natureza", "tipo", "operacao"],
  },
  {
    campo: "quantidade",
    numerico: true,
    termos: ["quantidade", "qtde", "quant", "qtd", "qde"],
  },
  {
    campo: "numeroItem",
    termos: [
      "numero item",
      "num item",
      "nr item",
      "n item",
      "item",
      "lote",
      "ordem",
    ],
  },
  {
    campo: "descricao",
    termos: [
      "descricao",
      "objeto",
      "especificacao",
      "denominacao",
      "produto",
      "material",
      "servico",
      "nome",
    ],
  },
];

function normalizarCabecalho(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function colunaCompativelComNumerico(
  coluna: string,
  linhas: Record<string, string>[]
): boolean {
  const amostras = linhas
    .map((r) => (r[coluna] ?? "").trim())
    .filter((v) => v !== "")
    .slice(0, 10);

  if (amostras.length === 0) return true;

  let validos = 0;
  for (const amostra of amostras) {
    const san = sanitizarNumeroDecimalString(amostra);
    if (!san) continue;
    try {
      if (new Decimal(san).isFinite()) validos++;
    } catch {
      // texto nao numerico (ex.: SIM/NAO)
    }
  }

  return validos > 0 && validos >= Math.ceil(amostras.length / 2);
}

function sugerirMapeamento(
  colunas: string[],
  linhas: Record<string, string>[]
): MapeamentoColunasExcel {
  const mapeamento: MapeamentoColunasExcel = {};
  const colunasNormalizadas = colunas.map((col) => ({
    original: col,
    norm: normalizarCabecalho(col),
  }));
  const usadas = new Set<string>();

  for (const regra of REGRAS_AUTO_MAPEAMENTO) {
    let melhorColuna: string | undefined;
    let melhorPontuacao = 0;

    for (const col of colunasNormalizadas) {
      if (usadas.has(col.original) || !col.norm) continue;
      if (regra.numerico && !colunaCompativelComNumerico(col.original, linhas)) {
        continue;
      }

      for (let i = 0; i < regra.termos.length; i++) {
        const termo = regra.termos[i];
        let pontuacao = 0;

        if (col.norm === termo) {
          pontuacao = 1000 - i;
        } else if (
          ` ${col.norm} `.includes(` ${termo} `) ||
          col.norm.startsWith(`${termo} `) ||
          col.norm.endsWith(` ${termo}`)
        ) {
          pontuacao = 500 - i;
        } else if (col.norm.includes(termo)) {
          pontuacao = 200 - i;
        }

        if (pontuacao > melhorPontuacao) {
          melhorPontuacao = pontuacao;
          melhorColuna = col.original;
        }
      }
    }

    if (melhorColuna) {
      mapeamento[regra.campo] = melhorColuna;
      usadas.add(melhorColuna);
    }
  }

  return mapeamento;
}

function detectarDelimitadorCsv(conteudo: string): ";" | "," {
  const primeiraLinha =
    conteudo.split(/\r\n|\n|\r/).find((linha) => linha.trim().length > 0) ??
    "";

  let emAspas = false;
  let pontoVirgula = 0;
  let virgula = 0;

  for (let i = 0; i < primeiraLinha.length; i++) {
    const ch = primeiraLinha[i];
    if (ch === '"') {
      if (emAspas && primeiraLinha[i + 1] === '"') {
        i++;
      } else {
        emAspas = !emAspas;
      }
    } else if (!emAspas) {
      if (ch === ";") pontoVirgula++;
      else if (ch === ",") virgula++;
    }
  }

  return pontoVirgula >= virgula ? ";" : ",";
}

function parseCsvParaMatriz(buffer: Buffer): string[][] {
  let texto = buffer.toString("utf8");
  if (texto.charCodeAt(0) === 0xfeff) {
    texto = texto.slice(1);
  }

  if (!texto.trim()) {
    return [];
  }

  const delimitador = detectarDelimitadorCsv(texto);
  const linhas: string[][] = [];
  let linhaAtual: string[] = [];
  let campoAtual = "";
  let emAspas = false;

  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];

    if (emAspas) {
      if (ch === '"') {
        if (texto[i + 1] === '"') {
          campoAtual += '"';
          i++;
        } else {
          emAspas = false;
        }
      } else {
        campoAtual += ch;
      }
      continue;
    }

    if (ch === '"') {
      emAspas = true;
    } else if (ch === delimitador) {
      linhaAtual.push(campoAtual.trim());
      campoAtual = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && texto[i + 1] === "\n") {
        i++;
      }
      linhaAtual.push(campoAtual.trim());
      if (linhaAtual.some((c) => c !== "")) {
        linhas.push(linhaAtual);
      }
      linhaAtual = [];
      campoAtual = "";
    } else {
      campoAtual += ch;
    }
  }

  linhaAtual.push(campoAtual.trim());
  if (linhaAtual.some((c) => c !== "")) {
    linhas.push(linhaAtual);
  }

  return linhas;
}

export function temFormatoPercentualExcelReal(numFmt?: string): boolean {
  return Boolean(numFmt && numFmt.replace(/"[^"]*"|\\./g, "").includes("%"));
}

function extrairTextoCelulaExcel(
  valor: ExcelJS.CellValue,
  numFmt?: string
): { texto: string; normalizouPct: boolean } {
  if (valor === null || valor === undefined) {
    return { texto: "", normalizouPct: false };
  }

  if (typeof valor === "string") return { texto: valor.trim(), normalizouPct: false };
  if (typeof valor === "boolean") {
    return { texto: valor ? "true" : "false", normalizouPct: false };
  }
  if (typeof valor === "number") {
    const dec = new Decimal(valor);
    if (temFormatoPercentualExcelReal(numFmt) && dec.isFinite()) {
      const emPct = dec.times(100);
      return {
        texto: `${emPct.toString()}%`,
        normalizouPct: dec.gt(0),
      };
    }
    return { texto: dec.toString(), normalizouPct: false };
  }
  if (valor instanceof Date) {
    return { texto: valor.toISOString(), normalizouPct: false };
  }

  if (typeof valor === "object") {
    if ("richText" in valor && Array.isArray(valor.richText)) {
      return {
        texto: valor.richText
          .map((parte) => parte.text ?? "")
          .join("")
          .trim(),
        normalizouPct: false,
      };
    }
    if ("result" in valor && valor.result !== undefined) {
      return extrairTextoCelulaExcel(valor.result as ExcelJS.CellValue, numFmt);
    }
    if ("text" in valor && typeof valor.text === "string") {
      return { texto: valor.text.trim(), normalizouPct: false };
    }
    if ("error" in valor) {
      return { texto: String(valor.error), normalizouPct: false };
    }
  }

  return { texto: String(valor).trim(), normalizouPct: false };
}

async function parseXlsxParaMatriz(
  buffer: Buffer
): Promise<{ matriz: string[][]; normalizouFmtPct: boolean }> {
  const workbook = new ExcelJS.Workbook();
  const arrayBuffer = buffer.buffer.slice(
    buffer.byteOffset,
    buffer.byteOffset + buffer.byteLength
  ) as ArrayBuffer;
  await workbook.xlsx.load(arrayBuffer);

  const planilha = workbook.worksheets[0];
  if (!planilha) return { matriz: [], normalizouFmtPct: false };

  const matriz: string[][] = [];
  let maxColunas = 0;
  let normalizouFmtPct = false;

  planilha.eachRow({ includeEmpty: false }, (row) => {
    const valores: string[] = [];
    const colCount = row.cellCount;
    if (colCount > maxColunas) maxColunas = colCount;

    for (let c = 1; c <= maxColunas; c++) {
      const cell = row.getCell(c);
      const { texto, normalizouPct } = extrairTextoCelulaExcel(
        cell.value,
        cell.numFmt
      );
      if (normalizouPct) normalizouFmtPct = true;
      valores.push(texto);
    }

    if (valores.some((v) => v !== "")) {
      matriz.push(valores);
    }
  });

  if (matriz.length > 0) {
    const larguraCabecalho = matriz[0].length;
    for (let r = 1; r < matriz.length; r++) {
      while (matriz[r].length < larguraCabecalho) {
        matriz[r].push("");
      }
    }
  }

  return { matriz, normalizouFmtPct };
}

async function lerMatrizPlanilha(
  buffer: Buffer,
  nomeArquivo: string
): Promise<{ matriz: string[][]; normalizouFmtPct: boolean }> {
  const nomeLower = nomeArquivo.toLowerCase();
  if (nomeLower.endsWith(".csv") || nomeLower.endsWith(".txt")) {
    return { matriz: parseCsvParaMatriz(buffer), normalizouFmtPct: false };
  }
  return parseXlsxParaMatriz(buffer);
}

function extrairColunasEDados(matriz: string[][]): {
  colunas: string[];
  linhas: Record<string, string>[];
} {
  if (matriz.length === 0) {
    return { colunas: [], linhas: [] };
  }

  const cabecalhosBrutos = matriz[0];
  const indicesValidos: number[] = [];
  const colunas: string[] = [];
  const contagemNomes = new Map<string, number>();

  cabecalhosBrutos.forEach((cab, idx) => {
    const limpo = cab.trim();
    if (!limpo) return;
    indicesValidos.push(idx);
    const ocorrencias = (contagemNomes.get(limpo) ?? 0) + 1;
    contagemNomes.set(limpo, ocorrencias);
    colunas.push(ocorrencias === 1 ? limpo : `${limpo} (${ocorrencias})`);
  });

  const linhas: Record<string, string>[] = [];
  for (let r = 1; r < matriz.length; r++) {
    const row = matriz[r];
    const registro: Record<string, string> = {};
    let temConteudo = false;

    indicesValidos.forEach((colIdx, pos) => {
      const valor = (row[colIdx] ?? "").trim();
      if (valor !== "") temConteudo = true;
      registro[colunas[pos]] = valor;
    });

    if (temConteudo) {
      linhas.push(registro);
    }
  }

  return { colunas, linhas };
}

/**
 * Sanitizador numerico 100% em string/Decimal (sem parseFloat/Number).
 * Converte formatos PT-BR ("R$ 1.234,56", "18,00%") e EN ("1234.56") para string Decimal padrao.
 * Se o valor estiver malformado (ex.: texto arbitrario), preserva a string original
 * para que o motor sinalize INCONSISTENCIA_ENTRADA sem abortar o lote.
 */
export function sanitizarNumeroDecimalString(
  valorBruto: string | undefined
): string | undefined {
  if (valorBruto === undefined) return undefined;
  const trimmed = valorBruto.trim();
  if (!trimmed) return undefined;

  let limpo = trimmed
    .replace(/\u00A0/g, " ")
    .replace(/R\$/gi, "")
    .replace(/BRL/gi, "")
    .replace(/[$%]/g, "")
    .replace(/\s+/g, "");

  if (!limpo) return undefined;

  let negativo = false;
  if (limpo.startsWith("(") && limpo.endsWith(")")) {
    negativo = true;
    limpo = limpo.slice(1, -1);
  } else if (limpo.startsWith("-")) {
    negativo = true;
    limpo = limpo.slice(1);
  } else if (limpo.startsWith("+")) {
    limpo = limpo.slice(1);
  }

  if (!/^[0-9.,]+$/.test(limpo)) {
    return trimmed;
  }

  const temVirgula = limpo.includes(",");
  const temPonto = limpo.includes(".");

  let normalizado = limpo;

  if (temVirgula && temPonto) {
    const ultimaVirgula = limpo.lastIndexOf(",");
    const ultimoPonto = limpo.lastIndexOf(".");
    if (ultimaVirgula > ultimoPonto) {
      // Padrao PT-BR: 1.234,56
      normalizado = limpo.replace(/\./g, "").replace(/,/g, ".");
    } else {
      // Padrao EN: 1,234.56
      normalizado = limpo.replace(/,/g, "");
    }
  } else if (temVirgula) {
    const qtdVirgulas = (limpo.match(/,/g) ?? []).length;
    if (qtdVirgulas === 1) {
      normalizado = limpo.replace(",", ".");
    } else {
      normalizado = limpo.replace(/,/g, "");
    }
  } else if (temPonto) {
    const qtdPontos = (limpo.match(/\./g) ?? []).length;
    if (qtdPontos > 1) {
      normalizado = limpo.replace(/\./g, "");
    }
  }

  if (negativo) {
    normalizado = `-${normalizado}`;
  }

  try {
    const dec = new Decimal(normalizado);
    if (!dec.isFinite()) return trimmed;
    return normalizado;
  } catch {
    return trimmed;
  }
}

export function detectarRecolheCbsIbsPorFora(regimeTexto?: string): boolean {
  if (!regimeTexto || !regimeTexto.trim()) return true;
  const norm = normalizarCabecalho(regimeTexto);

  if (
    norm.includes("hibrido") ||
    norm.includes("lucro real") ||
    norm.includes("presumido") ||
    norm.includes("regular") ||
    norm.includes("normal")
  ) {
    return true;
  }

  if (
    norm.includes("simples") ||
    norm.includes("das") ||
    norm.includes("mei") ||
    norm.includes("optante")
  ) {
    return false;
  }

  return true;
}

function codigoPareceNbsOuLc116(codigo?: string): boolean {
  if (!codigo) return false;
  const limpo = codigo.trim();
  if (!limpo) return false;

  // LC 116 tipicamente XX.XX ou X.XX
  if (/^\d{1,2}\.\d{2}$/.test(limpo)) {
    return true;
  }

  // NBS formatado com pontos: 1.XXXX.XX.XX ou 1.XXXX
  if (/^1\.\d{4}(\.\d{2}){0,2}$/.test(limpo)) {
    return true;
  }

  // NBS 9 digitos comecando com 1 (NCM tem 8 digitos)
  const apenasDigitos = limpo.replace(/\D/g, "");
  if (apenasDigitos.length === 9 && apenasDigitos.startsWith("1")) {
    return true;
  }

  return false;
}

export function detectarTipoOperacao(
  tipoTexto?: string,
  codigoNcmNbs?: string
): TipoOperacao {
  if (tipoTexto && tipoTexto.trim()) {
    const norm = normalizarCabecalho(tipoTexto);
    if (
      norm.includes("servico") ||
      norm.includes("iss") ||
      norm.includes("nbs") ||
      norm.includes("lc116") ||
      norm.includes("lc 116")
    ) {
      return "SERVICO";
    }
    if (
      norm.includes("bem") ||
      norm.includes("mercadoria") ||
      norm.includes("produto") ||
      norm.includes("material") ||
      norm.includes("ncm")
    ) {
      return "BEM";
    }
  }

  if (codigoPareceNbsOuLc116(codigoNcmNbs)) {
    return "SERVICO";
  }

  return "BEM";
}

/**
 * Normaliza colunas percentuais: valores fracionarios (0 < v < 1) sem simbolo '%'
 * sao convertidos para pontos percentuais (ex.: 0.18 -> "18", 0.01 -> "1").
 * O inteiro puro 1 sem mascara '%' permanece "1" (1%), igual a 0.01.
 */
export function normalizarPercentualDecimalString(
  valorBruto: string | undefined
): { valor: string | undefined; normalizou: boolean } {
  if (valorBruto === undefined) return { valor: undefined, normalizou: false };
  const tinhaSimboloPct = valorBruto.includes("%");
  const san = sanitizarNumeroDecimalString(valorBruto);
  if (!san) return { valor: undefined, normalizou: false };

  try {
    const dec = new Decimal(san);
    if (!tinhaSimboloPct && dec.isFinite() && dec.gt(0) && dec.lt(1)) {
      return { valor: dec.times(100).toString(), normalizou: true };
    }
    return { valor: san, normalizou: false };
  } catch {
    return { valor: san, normalizou: false };
  }
}

export function parseSimNaoOpcional(valor?: string): boolean | undefined {
  if (!valor || !valor.trim()) return undefined;
  const norm = normalizarCabecalho(valor);
  if (norm === "sim" || norm === "s" || norm === "true" || norm === "1") {
    return true;
  }
  if (norm === "nao" || norm === "n" || norm === "false" || norm === "0") {
    return false;
  }
  return undefined;
}

const CAMPOS_PERCENTUAIS_MAPEAMENTO: ReadonlyArray<
  keyof MapeamentoColunasExcel
> = [
  "aliquotaIcmsIssPct",
  "reducaoSetorialPct",
  "aliquotaDeclaradaCbsIbsPct",
];

export async function inspecionarPlanilha(
  buffer: Buffer,
  nomeArquivo: string
): Promise<ResultadoInspecaoPlanilha> {
  const { matriz, normalizouFmtPct } = await lerMatrizPlanilha(
    buffer,
    nomeArquivo
  );
  const { colunas, linhas } = extrairColunasEDados(matriz);
  const mapeamentoSugerido = sugerirMapeamento(colunas, linhas);

  let normalizouFracao = false;
  for (const campo of CAMPOS_PERCENTUAIS_MAPEAMENTO) {
    const col = mapeamentoSugerido[campo];
    if (!col) continue;
    if (
      linhas.some(
        (row) => normalizarPercentualDecimalString(row[col]).normalizou
      )
    ) {
      normalizouFracao = true;
      break;
    }
  }

  return {
    colunas,
    preview: linhas.slice(0, 5),
    linhas,
    mapeamentoSugerido,
    totalLinhas: linhas.length,
    percentuaisNormalizados: normalizouFmtPct || normalizouFracao,
  };
}

export function converterRegistrosParaInputs(
  linhas: Record<string, string>[],
  mapeamento: MapeamentoColunasExcel
): InputCalculoItem[] {
  return linhas.map((row, index) => {
    const lerCampo = (coluna?: string): string | undefined => {
      if (!coluna) return undefined;
      return row[coluna];
    };

    const numeroItemRaw = lerCampo(mapeamento.numeroItem);
    const descricaoRaw = lerCampo(mapeamento.descricao);
    const codigoRaw = lerCampo(mapeamento.codigoNcmNbs);
    const tipoRaw = lerCampo(mapeamento.tipoOperacao);
    const regimeRaw = lerCampo(mapeamento.regimeTributario);
    const porForaRaw = lerCampo(mapeamento.recolheCbsIbsPorFora);
    const dispensaRaw = lerCampo(mapeamento.dispensaPresencial);
    const monofasicoRaw = lerCampo(mapeamento.monofasico);
    const reducaoSetorialRaw = lerCampo(mapeamento.reducaoSetorialPct);
    const quantidadeRaw = lerCampo(mapeamento.quantidade);
    const precoPropostoRaw = lerCampo(mapeamento.precoFinalProposto);
    const valorLiquidoRaw = lerCampo(mapeamento.valorLiquidoBase);
    const aliqIcmsIssRaw = lerCampo(mapeamento.aliquotaIcmsIssPct);
    const aliqCbsIbsRaw = lerCampo(mapeamento.aliquotaDeclaradaCbsIbsPct);
    const preco2026Raw = lerCampo(mapeamento.precoReferencia2026);

    const quantidadeSanitizada = mapeamento.quantidade
      ? (sanitizarNumeroDecimalString(quantidadeRaw) ?? "")
      : "1";

    const codigoLimpo = codigoRaw?.trim() ? codigoRaw.trim() : undefined;

    const item: InputCalculoItem = {
      id: `item-${index + 1}`,
      numeroItem: numeroItemRaw?.trim() || String(index + 1),
      descricao: descricaoRaw?.trim() || "",
      codigoNcmNbs: codigoLimpo,
      tipoOperacao: detectarTipoOperacao(tipoRaw, codigoLimpo),
      quantidade: quantidadeSanitizada,
      recolheCbsIbsPorFora:
        parseSimNaoOpcional(porForaRaw) ??
        detectarRecolheCbsIbsPorFora(regimeRaw),
      dispensaPresencial: parseSimNaoOpcional(dispensaRaw) ?? false,
      monofasico: parseSimNaoOpcional(monofasicoRaw),
      reducaoSetorialPct:
        normalizarPercentualDecimalString(reducaoSetorialRaw).valor,
      precoFinalProposto: sanitizarNumeroDecimalString(precoPropostoRaw),
      valorLiquidoBase: sanitizarNumeroDecimalString(valorLiquidoRaw),
      aliquotaIcmsIssPct:
        normalizarPercentualDecimalString(aliqIcmsIssRaw).valor,
      aliquotaDeclaradaCbsIbsPct:
        normalizarPercentualDecimalString(aliqCbsIbsRaw).valor,
      precoReferencia2026: sanitizarNumeroDecimalString(preco2026Raw),
    };

    return item;
  });
}

export async function converterLinhasParaInputs(
  buffer: Buffer,
  nomeArquivo: string,
  mapeamento: MapeamentoColunasExcel
): Promise<InputCalculoItem[]> {
  const { matriz } = await lerMatrizPlanilha(buffer, nomeArquivo);
  const { linhas } = extrairColunasEDados(matriz);
  return converterRegistrosParaInputs(linhas, mapeamento);
}
