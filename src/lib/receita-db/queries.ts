import Decimal from 'decimal.js';
import type { DatabaseSync } from 'node:sqlite';
import type {
  EstadoRegraReceita,
  OpcaoClassificacaoFiscal,
  ResultadoConsultaReceita,
  TipoOperacao,
} from '../../types/auditoria';
import { getReceitaDb } from './connection';

export interface ItemCatalogoReceita {
  codigo: string;
  descricao: string;
  tipo: TipoOperacao;
  lc116?: string | null;
}

interface RawRegraRow {
  CLTR_ID: number;
  CLTR_CD: string;
  SITR_CD: string;
  CLTR_DESCRICAO: string;
  CLTR_TIPO_ALIQUOTA: string | null;
  CLTR_IND_GMONOPADRAO: number | null;
  CLTR_MEMORIA_CALCULO: string | null;
  ANXO_NUMERO: string | null;
  ANXO_DESCRICAO: string | null;
  ANXO_NUMERO_ITEM: string | null;
  possui_monofasia: number;
}

interface RawReducaoRow {
  PERE_TBTO_ID: number;
  PERE_VALOR: number;
}

interface RawFundamentacaoRow {
  FDLG_TEXTO_CURTO: string | null;
  FDLG_REFERENCIA_NORMATIVA: string | null;
}

const OPCAO_PADRAO_SINTETICA: OpcaoClassificacaoFiscal = {
  cltrId: 0,
  cClassTrib: '000001',
  cst: '000',
  descricao: 'Tributação integral (sem redução setorial)',
  tipoAliquota: 'Padrão',
  reducaoCbsPct: '0.00',
  reducaoIbsPct: '0.00',
  aliquotaUniformeMonofasica: false,
  aliquotaFixaCbsPct: null,
  aliquotaFixaIbsUfPct: null,
  aliquotaFixaIbsMunPct: null,
  fundamentoLegal: 'LC 214/2025 — Regra Geral',
  anexo: null,
  memoriaReceita: null,
};

/**
 * Remove qualquer caractere não numérico de um código NCM/NBS/LC 116.
 */
export function normalizarCodigo(codigo: string): string {
  return codigo.replace(/\D/g, '');
}

function normalizarLc116Candidatos(raw: string): string[] {
  const trimmed = raw.trim();
  if (!trimmed) {
    return [];
  }

  const candidatos = new Set<string>();
  candidatos.add(trimmed);

  if (trimmed.includes('.')) {
    const semZeroEsquerda = trimmed.replace(/^0+(\d)/, '$1');
    candidatos.add(semZeroEsquerda);
    const comZeroEsquerda = semZeroEsquerda.replace(/^(\d)\./, '0$1.');
    candidatos.add(comZeroEsquerda);
  } else {
    const digits = normalizarCodigo(trimmed);
    if (digits.length === 4) {
      const semZero = `${digits.slice(0, 2).replace(/^0+/, '') || '0'}.${digits.slice(2)}`;
      candidatos.add(`${digits.slice(0, 2)}.${digits.slice(2)}`);
      candidatos.add(semZero);
    } else if (digits.length === 3) {
      candidatos.add(`${digits.slice(0, 1)}.${digits.slice(1)}`);
      candidatos.add(`0${digits.slice(0, 1)}.${digits.slice(1)}`);
    }
  }

  return Array.from(candidatos);
}

function verificarEscalaUnitariaReducao(db: DatabaseSync): boolean {
  const row = db
    .prepare('SELECT MAX(PERE_VALOR) AS maxValor FROM PERCENTUAL_REDUCAO')
    .get() as { maxValor: number | null } | undefined;

  if (!row || row.maxValor === null || row.maxValor === undefined) {
    return false;
  }

  return new Decimal(String(row.maxValor)).lte(1);
}

function formatarPercentualReducao(
  valor: Decimal | null,
  escalaUnitaria: boolean
): string {
  if (!valor) {
    return '0.00';
  }
  const emPorcentagem = escalaUnitaria ? valor.mul(100) : valor;
  return emPorcentagem.toFixed(2);
}

function buscarReducoesClassificacao(
  db: DatabaseSync,
  cltrId: number,
  dataReferencia: string,
  escalaUnitaria: boolean
): { reducaoCbsPct: string; reducaoIbsPct: string } {
  const rows = db
    .prepare(
      `SELECT PERE_TBTO_ID, PERE_VALOR
       FROM PERCENTUAL_REDUCAO
       WHERE PERE_CLTR_ID = ?
         AND PERE_INICIO_VIGENCIA <= ?
         AND (PERE_FIM_VIGENCIA IS NULL OR PERE_FIM_VIGENCIA >= ?)`
    )
    .all(cltrId, dataReferencia, dataReferencia) as unknown as RawReducaoRow[];

  let cbsMax: Decimal | null = null;
  let ibsMax: Decimal | null = null;

  for (const row of rows) {
    const val = new Decimal(String(row.PERE_VALOR));
    if (row.PERE_TBTO_ID === 2) {
      cbsMax = cbsMax ? Decimal.max(cbsMax, val) : val;
    } else if (row.PERE_TBTO_ID === 3 || row.PERE_TBTO_ID === 4) {
      ibsMax = ibsMax ? Decimal.max(ibsMax, val) : val;
    }
  }

  return {
    reducaoCbsPct: formatarPercentualReducao(cbsMax, escalaUnitaria),
    reducaoIbsPct: formatarPercentualReducao(ibsMax, escalaUnitaria),
  };
}

function buscarFundamentacaoClassificacao(
  db: DatabaseSync,
  cltrId: number,
  dataReferencia: string
): string {
  const rows = db
    .prepare(
      `SELECT fl.FDLG_TEXTO_CURTO, fl.FDLG_REFERENCIA_NORMATIVA
       FROM FUNDAMENTACAO_CLASSIFICACAO fc
       JOIN FUNDAMENTACAO_LEGAL fl ON fl.FDLG_ID = fc.FDCL_FDLG_ID
       WHERE fc.FDCL_CLTR_ID = ?
         AND fc.FDCL_INICIO_VIGENCIA <= ?
         AND (fc.FDCL_FIM_VIGENCIA IS NULL OR fc.FDCL_FIM_VIGENCIA >= ?)
         AND fl.FDLG_INICIO_VIGENCIA <= ?
         AND (fl.FDLG_FIM_VIGENCIA IS NULL OR fl.FDLG_FIM_VIGENCIA >= ?)`
    )
    .all(
      cltrId,
      dataReferencia,
      dataReferencia,
      dataReferencia,
      dataReferencia
    ) as unknown as RawFundamentacaoRow[];

  const textos = new Set<string>();
  for (const row of rows) {
    const curto = row.FDLG_TEXTO_CURTO?.trim();
    const ref = row.FDLG_REFERENCIA_NORMATIVA?.trim();
    if (curto) {
      textos.add(curto);
    } else if (ref) {
      textos.add(ref);
    }
  }

  return textos.size > 0 ? Array.from(textos).join('; ') : 'LC 214/2025';
}

function formatarAnexo(rows: RawRegraRow[]): string | null {
  const partes = new Set<string>();
  for (const row of rows) {
    const num = row.ANXO_NUMERO?.trim();
    if (!num) {
      continue;
    }
    const item = row.ANXO_NUMERO_ITEM?.trim();
    partes.add(item ? `Anexo ${num}, item ${item}` : `Anexo ${num}`);
  }
  return partes.size > 0 ? Array.from(partes).join('; ') : null;
}

function consolidarOpcoes(
  db: DatabaseSync,
  rows: RawRegraRow[],
  dataReferencia: string
): OpcaoClassificacaoFiscal[] {
  if (rows.length === 0) {
    return [];
  }

  const escalaUnitaria = verificarEscalaUnitariaReducao(db);
  const porCltrId = new Map<number, RawRegraRow[]>();

  for (const row of rows) {
    const grupo = porCltrId.get(row.CLTR_ID);
    if (grupo) {
      grupo.push(row);
    } else {
      porCltrId.set(row.CLTR_ID, [row]);
    }
  }

  const opcoes: OpcaoClassificacaoFiscal[] = [];
  for (const [cltrId, grupo] of porCltrId.entries()) {
    const base = grupo[0];
    const { reducaoCbsPct, reducaoIbsPct } = buscarReducoesClassificacao(
      db,
      cltrId,
      dataReferencia,
      escalaUnitaria
    );
    const fundamentoLegal = buscarFundamentacaoClassificacao(
      db,
      cltrId,
      dataReferencia
    );
    const aliquotaUniformeMonofasica = Boolean(
      base.CLTR_IND_GMONOPADRAO === 1 ||
        grupo.some((r) => r.possui_monofasia === 1) ||
        base.SITR_CD === '620'
    );

    opcoes.push({
      cltrId,
      cClassTrib: base.CLTR_CD,
      cst: base.SITR_CD,
      descricao: base.CLTR_DESCRICAO,
      tipoAliquota: base.CLTR_TIPO_ALIQUOTA ?? 'Padrão',
      reducaoCbsPct,
      reducaoIbsPct,
      aliquotaUniformeMonofasica,
      aliquotaFixaCbsPct: null,
      aliquotaFixaIbsUfPct: null,
      aliquotaFixaIbsMunPct: null,
      fundamentoLegal,
      anexo: formatarAnexo(grupo),
      memoriaReceita: base.CLTR_MEMORIA_CALCULO ?? null,
    });
  }

  return opcoes;
}

function buscarRegrasNcm(
  db: DatabaseSync,
  codigoNcm: string,
  dataReferencia: string
): RawRegraRow[] {
  return db
    .prepare(
      `SELECT
         cltr.CLTR_ID,
         cltr.CLTR_CD,
         sitr.SITR_CD,
         cltr.CLTR_DESCRICAO,
         cltr.CLTR_TIPO_ALIQUOTA,
         cltr.CLTR_IND_GMONOPADRAO,
         cltr.CLTR_MEMORIA_CALCULO,
         anxo.ANXO_NUMERO,
         anxo.ANXO_DESCRICAO,
         anxo.ANXO_NUMERO_ITEM,
         COALESCE(MAX(CASE WHEN trtr.TRTR_IN_POSSUI_MONOFASIA = 1 THEN 1 ELSE 0 END), 0) AS possui_monofasia
       FROM NCM_APLICAVEL ncma
       JOIN CLASSIFICACAO_TRIBUTARIA cltr ON cltr.CLTR_ID = ncma.NCMA_CLTR_ID
       JOIN SITUACAO_TRIBUTARIA sitr ON sitr.SITR_ID = cltr.CLTR_SITR_ID
       LEFT JOIN ANEXO anxo ON anxo.ANXO_ID = ncma.NCMA_ANXO_ID
       LEFT JOIN TRATAMENTO_CLASSIFICACAO trcl
         ON trcl.TRCL_CLTR_ID = cltr.CLTR_ID
         AND trcl.TRCL_INICIO_VIGENCIA <= :dataReferencia
         AND (trcl.TRCL_FIM_VIGENCIA IS NULL OR trcl.TRCL_FIM_VIGENCIA >= :dataReferencia)
       LEFT JOIN TRATAMENTO_TRIBUTARIO trtr
         ON trtr.TRTR_ID = trcl.TRCL_TRTR_ID
         AND trtr.TRTR_INICIO_VIGENCIA <= :dataReferencia
         AND (trtr.TRTR_FIM_VIGENCIA IS NULL OR trtr.TRTR_FIM_VIGENCIA >= :dataReferencia)
       WHERE ncma.NCMA_NCM_CD = SUBSTR(:codigo, 1, LENGTH(ncma.NCMA_NCM_CD))
         AND ncma.NCMA_INICIO_VIGENCIA <= :dataReferencia
         AND (ncma.NCMA_FIM_VIGENCIA IS NULL OR ncma.NCMA_FIM_VIGENCIA >= :dataReferencia)
         AND cltr.CLTR_INICIO_VIGENCIA <= :dataReferencia
         AND (cltr.CLTR_FIM_VIGENCIA IS NULL OR cltr.CLTR_FIM_VIGENCIA >= :dataReferencia)
         AND EXISTS (
           SELECT 1 FROM TRIBUTO_SITUACAO_TRIBUTARIA tst
           WHERE tst.TRST_SITR_ID = sitr.SITR_ID
             AND tst.TRST_TBTO_ID IN (2, 3, 4)
         )
         AND NOT EXISTS (
           SELECT 1 FROM EXCECAO_NCM_APLICAVEL encm
           WHERE encm.ENCM_NCMA_ID = ncma.NCMA_ID
             AND encm.ENCM_NCM_CD = SUBSTR(:codigo, 1, LENGTH(encm.ENCM_NCM_CD))
             AND encm.ENCM_INICIO_VIGENCIA <= :dataReferencia
             AND (encm.ENCM_FIM_VIGENCIA IS NULL OR encm.ENCM_FIM_VIGENCIA >= :dataReferencia)
         )
       GROUP BY cltr.CLTR_ID, ncma.NCMA_ID
       ORDER BY cltr.CLTR_CD ASC`
    )
    .all({ codigo: codigoNcm, dataReferencia }) as unknown as RawRegraRow[];
}

function buscarRegrasNbs(
  db: DatabaseSync,
  codigoNbs: string,
  dataReferencia: string
): RawRegraRow[] {
  return db
    .prepare(
      `SELECT
         cltr.CLTR_ID,
         cltr.CLTR_CD,
         sitr.SITR_CD,
         cltr.CLTR_DESCRICAO,
         cltr.CLTR_TIPO_ALIQUOTA,
         cltr.CLTR_IND_GMONOPADRAO,
         cltr.CLTR_MEMORIA_CALCULO,
         anxo.ANXO_NUMERO,
         anxo.ANXO_DESCRICAO,
         anxo.ANXO_NUMERO_ITEM,
         COALESCE(MAX(CASE WHEN trtr.TRTR_IN_POSSUI_MONOFASIA = 1 THEN 1 ELSE 0 END), 0) AS possui_monofasia
       FROM NBS_APLICAVEL nbsa
       JOIN CLASSIFICACAO_TRIBUTARIA cltr ON cltr.CLTR_ID = nbsa.NBSA_CLTR_ID
       JOIN SITUACAO_TRIBUTARIA sitr ON sitr.SITR_ID = cltr.CLTR_SITR_ID
       LEFT JOIN ANEXO anxo ON anxo.ANXO_ID = nbsa.NBSA_ANXO_ID
       LEFT JOIN TRATAMENTO_CLASSIFICACAO trcl
         ON trcl.TRCL_CLTR_ID = cltr.CLTR_ID
         AND trcl.TRCL_INICIO_VIGENCIA <= :dataReferencia
         AND (trcl.TRCL_FIM_VIGENCIA IS NULL OR trcl.TRCL_FIM_VIGENCIA >= :dataReferencia)
       LEFT JOIN TRATAMENTO_TRIBUTARIO trtr
         ON trtr.TRTR_ID = trcl.TRCL_TRTR_ID
         AND trtr.TRTR_INICIO_VIGENCIA <= :dataReferencia
         AND (trtr.TRTR_FIM_VIGENCIA IS NULL OR trtr.TRTR_FIM_VIGENCIA >= :dataReferencia)
       WHERE nbsa.NBSA_NBS_CD = SUBSTR(:codigo, 1, LENGTH(nbsa.NBSA_NBS_CD))
         AND nbsa.NBSA_INICIO_VIGENCIA <= :dataReferencia
         AND (nbsa.NBSA_FIM_VIGENCIA IS NULL OR nbsa.NBSA_FIM_VIGENCIA >= :dataReferencia)
         AND cltr.CLTR_INICIO_VIGENCIA <= :dataReferencia
         AND (cltr.CLTR_FIM_VIGENCIA IS NULL OR cltr.CLTR_FIM_VIGENCIA >= :dataReferencia)
         AND EXISTS (
           SELECT 1 FROM TRIBUTO_SITUACAO_TRIBUTARIA tst
           WHERE tst.TRST_SITR_ID = sitr.SITR_ID
             AND tst.TRST_TBTO_ID IN (2, 3, 4)
         )
         AND NOT EXISTS (
           SELECT 1 FROM EXCECAO_NBS_APLICAVEL enbs
           WHERE enbs.ENBS_NBSA_ID = nbsa.NBSA_ID
             AND enbs.ENBS_NBS_CD = SUBSTR(:codigo, 1, LENGTH(enbs.ENBS_NBS_CD))
             AND enbs.ENBS_INICIO_VIGENCIA <= :dataReferencia
             AND (enbs.ENBS_FIM_VIGENCIA IS NULL OR enbs.ENBS_FIM_VIGENCIA >= :dataReferencia)
         )
       GROUP BY cltr.CLTR_ID, nbsa.NBSA_ID
       ORDER BY cltr.CLTR_CD ASC`
    )
    .all({ codigo: codigoNbs, dataReferencia }) as unknown as RawRegraRow[];
}

function resolverCatalogoServico(
  db: DatabaseSync,
  codigoOriginal: string,
  codigoNormalizado: string,
  dataReferencia: string
): {
  descricaoCatalogo: string | null;
  lc116: string | null;
  codigosNbsParaRegras: string[];
} {
  if (codigoNormalizado) {
    const nbsRow = db
      .prepare(
        `SELECT NBS_CD, NBS_DESCRICAO, NBS_LC_116
         FROM NBS
         WHERE NBS_CD = ?
         LIMIT 1`
      )
      .get(codigoNormalizado) as
      | { NBS_CD: string; NBS_DESCRICAO: string; NBS_LC_116: string | null }
      | undefined;

    if (nbsRow) {
      let lc116 = nbsRow.NBS_LC_116?.trim() || null;
      if (!lc116) {
        const cnilRow = db
          .prepare(
            `SELECT CNIL_LSLC_CD
             FROM CLASSIF_NBS_INDOP_LC
             WHERE CNIL_NBS_CD = ?
               AND CNIL_INICIO_VIGENCIA <= ?
               AND (CNIL_FIM_VIGENCIA IS NULL OR CNIL_FIM_VIGENCIA >= ?)
             LIMIT 1`
          )
          .get(nbsRow.NBS_CD, dataReferencia, dataReferencia) as
          | { CNIL_LSLC_CD: string }
          | undefined;
        lc116 = cnilRow?.CNIL_LSLC_CD ?? null;
      }
      return {
        descricaoCatalogo: nbsRow.NBS_DESCRICAO,
        lc116,
        codigosNbsParaRegras: [nbsRow.NBS_CD],
      };
    }
  }

  const candidatosLc = normalizarLc116Candidatos(codigoOriginal);
  if (candidatosLc.length > 0) {
    const placeholders = candidatosLc.map(() => '?').join(', ');
    const nbsPorLc = db
      .prepare(
        `SELECT NBS_CD, NBS_DESCRICAO, NBS_LC_116
         FROM NBS
         WHERE NBS_LC_116 IN (${placeholders})
         ORDER BY NBS_CD ASC`
      )
      .all(...candidatosLc) as Array<{
      NBS_CD: string;
      NBS_DESCRICAO: string;
      NBS_LC_116: string | null;
    }>;

    if (nbsPorLc.length > 0) {
      return {
        descricaoCatalogo: nbsPorLc[0].NBS_DESCRICAO,
        lc116: nbsPorLc[0].NBS_LC_116,
        codigosNbsParaRegras: nbsPorLc.map((r) => r.NBS_CD),
      };
    }

    const cnilRows = db
      .prepare(
        `SELECT DISTINCT c.CNIL_NBS_CD, c.CNIL_LSLC_CD, n.NBS_DESCRICAO
         FROM CLASSIF_NBS_INDOP_LC c
         LEFT JOIN NBS n ON n.NBS_CD = c.CNIL_NBS_CD
         WHERE c.CNIL_LSLC_CD IN (${placeholders})
           AND c.CNIL_INICIO_VIGENCIA <= ?
           AND (c.CNIL_FIM_VIGENCIA IS NULL OR c.CNIL_FIM_VIGENCIA >= ?)
         ORDER BY c.CNIL_NBS_CD ASC`
      )
      .all(...candidatosLc, dataReferencia, dataReferencia) as Array<{
      CNIL_NBS_CD: string;
      CNIL_LSLC_CD: string;
      NBS_DESCRICAO: string | null;
    }>;

    const lslcRow = db
      .prepare(
        `SELECT LSLC_CD, LSLC_DESCRICAO
         FROM LISTA_SERVICOS_LC_116
         WHERE LSLC_CD IN (${placeholders})
         LIMIT 1`
      )
      .get(...candidatosLc) as
      | { LSLC_CD: string; LSLC_DESCRICAO: string }
      | undefined;

    if (cnilRows.length > 0 || lslcRow) {
      return {
        descricaoCatalogo:
          lslcRow?.LSLC_DESCRICAO ?? cnilRows[0]?.NBS_DESCRICAO ?? null,
        lc116: lslcRow?.LSLC_CD ?? cnilRows[0]?.CNIL_LSLC_CD ?? null,
        codigosNbsParaRegras:
          cnilRows.length > 0
            ? cnilRows.map((r) => r.CNIL_NBS_CD)
            : codigoNormalizado
              ? [codigoNormalizado]
              : [],
      };
    }
  }

  return {
    descricaoCatalogo: null,
    lc116: null,
    codigosNbsParaRegras: codigoNormalizado ? [codigoNormalizado] : [],
  };
}

/**
 * Busca itens de catálogo NCM e/ou NBS por prefixo numérico, código LC 116 ou termo na descrição.
 */
export function buscarCatalogoNcmNbs(
  termo: string,
  tipo?: TipoOperacao,
  limite = 20
): ItemCatalogoReceita[] {
  const termoTrimmed = termo.trim();
  if (!termoTrimmed) {
    return [];
  }

  const db = getReceitaDb();
  const safeLimit = Math.max(1, Math.min(100, Math.trunc(limite)));
  const termoNumerico = normalizarCodigo(termoTrimmed);
  const buscaNumerica =
    termoNumerico.length > 0 && /^[\d.\-\s]+$/.test(termoTrimmed);
  const resultados: ItemCatalogoReceita[] = [];

  if (!tipo || tipo === 'BEM') {
    const rows = buscaNumerica
      ? (db
          .prepare(
            `SELECT NCM_CD AS codigo, NCM_DESCRICAO AS descricao
             FROM NCM
             WHERE NCM_CD LIKE ?
             ORDER BY LENGTH(NCM_CD) ASC, NCM_CD ASC
             LIMIT ?`
          )
          .all(`${termoNumerico}%`, safeLimit) as Array<{
          codigo: string;
          descricao: string;
        }>)
      : (db
          .prepare(
            `SELECT NCM_CD AS codigo, NCM_DESCRICAO AS descricao
             FROM NCM
             WHERE UPPER(NCM_DESCRICAO) LIKE UPPER(?)
             ORDER BY LENGTH(NCM_CD) ASC, NCM_CD ASC
             LIMIT ?`
          )
          .all(`%${termoTrimmed}%`, safeLimit) as Array<{
          codigo: string;
          descricao: string;
        }>);

    for (const row of rows) {
      resultados.push({
        codigo: row.codigo,
        descricao: row.descricao,
        tipo: 'BEM',
      });
    }
  }

  if (!tipo || tipo === 'SERVICO') {
    const candidatosLc = buscaNumerica
      ? normalizarLc116Candidatos(termoTrimmed)
      : [];
    const lcFilter =
      candidatosLc.length > 0
        ? `OR n.NBS_LC_116 IN (${candidatosLc.map(() => '?').join(', ')})
           OR EXISTS (
             SELECT 1 FROM CLASSIF_NBS_INDOP_LC c
             WHERE c.CNIL_NBS_CD = n.NBS_CD
               AND c.CNIL_LSLC_CD IN (${candidatosLc.map(() => '?').join(', ')})
           )`
        : '';

    const rows = buscaNumerica
      ? (db
          .prepare(
            `SELECT
               n.NBS_CD AS codigo,
               n.NBS_DESCRICAO AS descricao,
               COALESCE(
                 NULLIF(n.NBS_LC_116, ''),
                 (SELECT c.CNIL_LSLC_CD FROM CLASSIF_NBS_INDOP_LC c WHERE c.CNIL_NBS_CD = n.NBS_CD LIMIT 1)
               ) AS lc116
             FROM NBS n
             WHERE n.NBS_CD LIKE ?
                OR n.NBS_LC_116 LIKE ?
                ${lcFilter}
             ORDER BY LENGTH(n.NBS_CD) ASC, n.NBS_CD ASC
             LIMIT ?`
          )
          .all(
            `${termoNumerico}%`,
            `${termoTrimmed}%`,
            ...candidatosLc,
            ...candidatosLc,
            safeLimit
          ) as Array<{
          codigo: string;
          descricao: string;
          lc116: string | null;
        }>)
      : (db
          .prepare(
            `SELECT
               n.NBS_CD AS codigo,
               n.NBS_DESCRICAO AS descricao,
               COALESCE(
                 NULLIF(n.NBS_LC_116, ''),
                 (SELECT c.CNIL_LSLC_CD FROM CLASSIF_NBS_INDOP_LC c WHERE c.CNIL_NBS_CD = n.NBS_CD LIMIT 1)
               ) AS lc116
             FROM NBS n
             WHERE UPPER(n.NBS_DESCRICAO) LIKE UPPER(?)
             ORDER BY LENGTH(n.NBS_CD) ASC, n.NBS_CD ASC
             LIMIT ?`
          )
          .all(`%${termoTrimmed}%`, safeLimit) as Array<{
          codigo: string;
          descricao: string;
          lc116: string | null;
        }>);

    for (const row of rows) {
      resultados.push({
        codigo: row.codigo,
        descricao: row.descricao,
        tipo: 'SERVICO',
        lc116: row.lc116 ?? null,
      });
    }
  }

  return resultados.slice(0, safeLimit);
}

/**
 * Consulta a regra fiscal oficial (IBS/CBS) vigente na data de referência para um código NCM, NBS ou LC 116.
 */
export function consultarRegraFiscalPorCodigo(
  codigo: string,
  tipo: TipoOperacao,
  dataReferencia = '2027-01-01'
): ResultadoConsultaReceita {
  const db = getReceitaDb();
  const codigoNormalizado = normalizarCodigo(codigo);

  let descricaoCatalogo: string | null = null;
  let lc116: string | null = null;
  let rawRows: RawRegraRow[] = [];

  if (tipo === 'BEM') {
    if (codigoNormalizado) {
      const ncmRow = db
        .prepare(
          `SELECT NCM_DESCRICAO
           FROM NCM
           WHERE NCM_CD = ?
           LIMIT 1`
        )
        .get(codigoNormalizado) as { NCM_DESCRICAO: string } | undefined;

      descricaoCatalogo = ncmRow?.NCM_DESCRICAO ?? null;
      rawRows = buscarRegrasNcm(db, codigoNormalizado, dataReferencia);
    }
  } else {
    const servicoInfo = resolverCatalogoServico(
      db,
      codigo,
      codigoNormalizado,
      dataReferencia
    );
    descricaoCatalogo = servicoInfo.descricaoCatalogo;
    lc116 = servicoInfo.lc116;

    const acumulador: RawRegraRow[] = [];
    for (const nbsCode of servicoInfo.codigosNbsParaRegras) {
      acumulador.push(...buscarRegrasNbs(db, nbsCode, dataReferencia));
    }
    rawRows = acumulador;
  }

  const opcoesDistintas = consolidarOpcoes(db, rawRows, dataReferencia);

  let estado: EstadoRegraReceita;
  let opcoes: OpcaoClassificacaoFiscal[];

  if (opcoesDistintas.length === 0) {
    estado = 'PADRAO_SEM_EXCECAO';
    opcoes = [{ ...OPCAO_PADRAO_SINTETICA }];
  } else if (opcoesDistintas.length === 1) {
    estado = 'UNIVOCA';
    opcoes = opcoesDistintas;
  } else {
    estado = 'MULTIPLAS_REGRAS';
    opcoes = opcoesDistintas;
  }

  return {
    codigoConsultado: codigo,
    codigoNormalizado,
    tipo,
    descricaoCatalogo,
    lc116,
    estado,
    opcoes,
  };
}
