import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export type Regime2027Inferido = 'REGULAR' | 'SIMPLES_DAS' | 'INDETERMINADO';
export type Regime2026Inferido =
  | 'LUCRO_REAL'
  | 'LUCRO_PRESUMIDO'
  | 'SIMPLES_DAS'
  | 'ISENTA_IMUNE'
  | 'INDETERMINADO';

export interface ConsultaCnpjResultado {
  cnpj: string;
  cnpjFormatado: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  uf: string;
  municipio: string;
  situacaoCadastral: string;
  empresaAtiva: boolean;
  optanteSimples: boolean | null;
  optanteMei: boolean | null;
  regime2027: Regime2027Inferido;
  regime2026: Regime2026Inferido;
  anoBaseEcf: number | null;
  cnaePrincipal: string | null;
  avisoRegime: string;
  origemDados: 'CACHE_LOCAL' | 'BRASIL_API' | 'RECEITA_WS';
  consultadoEm: string;
}

export interface ConsultarCnpjOpcoes {
  db?: DatabaseSync;
  fetchFn?: typeof fetch;
  agoraMs?: number;
  ttlMs?: number;
}

export class CnpjErro extends Error {
  readonly status: number;

  constructor(mensagem: string, status: number) {
    super(mensagem);
    this.name = 'CnpjErro';
    this.status = status;
  }
}

const TTL_PADRAO_MS = 7 * 24 * 60 * 60 * 1000;
const TIMEOUT_REDE_MS = 4500;
const SUFIXO_CACHE_OFFLINE = '(dados em cache local — sem conexão agora)';
const DB_RELATIVE_PATH = path.join('data', 'cnpj-cache.sqlite');

const globalForCnpjCache = globalThis as typeof globalThis & {
  __cnpjCacheDb?: DatabaseSync;
};

const PESOS_DV1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const PESOS_DV2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] as const;

export function limparCnpj(raw: string): string {
  return raw.replace(/\D/g, '');
}

export function formatarCnpj(cnpj: string): string {
  const digitos = limparCnpj(cnpj).slice(0, 14);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 5) return `${digitos.slice(0, 2)}.${digitos.slice(2)}`;
  if (digitos.length <= 8) {
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5)}`;
  }
  if (digitos.length <= 12) {
    return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8)}`;
  }
  return `${digitos.slice(0, 2)}.${digitos.slice(2, 5)}.${digitos.slice(5, 8)}/${digitos.slice(8, 12)}-${digitos.slice(12, 14)}`;
}

function calcularDigitoVerificador(
  base: string,
  pesos: readonly number[]
): number {
  let soma = 0;
  for (let i = 0; i < pesos.length; i += 1) {
    soma += Number(base[i]) * pesos[i];
  }
  const resto = soma % 11;
  return resto < 2 ? 0 : 11 - resto;
}

export function validarCnpj(cnpj: string): boolean {
  const limpo = limparCnpj(cnpj);
  if (limpo.length !== 14) return false;
  if (/^(\d)\1{13}$/.test(limpo)) return false;

  const dv1 = calcularDigitoVerificador(limpo, PESOS_DV1);
  if (dv1 !== Number(limpo[12])) return false;

  const dv2 = calcularDigitoVerificador(limpo, PESOS_DV2);
  return dv2 === Number(limpo[13]);
}

function garantirTabelaCache(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS cnpj_cache (
      cnpj TEXT PRIMARY KEY,
      payload_json TEXT NOT NULL,
      fonte TEXT NOT NULL,
      updated_at INTEGER NOT NULL
    )
  `);
}

function getCnpjCacheDb(): DatabaseSync {
  if (!globalForCnpjCache.__cnpjCacheDb) {
    const dbPath = path.resolve(process.cwd(), DB_RELATIVE_PATH);
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    const db = new DatabaseSync(dbPath);
    garantirTabelaCache(db);
    globalForCnpjCache.__cnpjCacheDb = db;
  }
  return globalForCnpjCache.__cnpjCacheDb;
}

interface CacheRow {
  payload_json: string;
  fonte: string;
  updated_at: number;
}

function lerCache(
  db: DatabaseSync,
  cnpj: string
): { dados: ConsultaCnpjResultado; updatedAt: number } | null {
  try {
    const stmt = db.prepare(
      'SELECT payload_json, fonte, updated_at FROM cnpj_cache WHERE cnpj = ?'
    );
    const row = stmt.get(cnpj) as CacheRow | undefined;
    if (!row) return null;
    const dados = JSON.parse(row.payload_json) as ConsultaCnpjResultado;
    return { dados, updatedAt: Number(row.updated_at) };
  } catch {
    return null;
  }
}

function gravarCache(
  db: DatabaseSync,
  dados: ConsultaCnpjResultado,
  agoraMs: number
): void {
  try {
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO cnpj_cache (cnpj, payload_json, fonte, updated_at)
      VALUES (?, ?, ?, ?)
    `);
    stmt.run(dados.cnpj, JSON.stringify(dados), dados.origemDados, agoraMs);
  } catch {
    // Falha de escrita no cache não deve interromper a consulta ao usuário
  }
}

function limparTexto(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  const limpo = valor.trim();
  return limpo.length > 0 ? limpo : null;
}

function normalizarFormaEcf(forma: string): Regime2026Inferido {
  const upper = forma.toUpperCase();
  if (upper.includes('REAL')) return 'LUCRO_REAL';
  if (upper.includes('PRESUMIDO')) return 'LUCRO_PRESUMIDO';
  if (upper.includes('ISENT') || upper.includes('IMUN')) return 'ISENTA_IMUNE';
  return 'INDETERMINADO';
}

interface RegimeTributarioBrasilApi {
  ano?: number;
  forma_de_tributacao?: string;
}

function extrairUltimoEcf(
  regimes: unknown
): { regime2026: Regime2026Inferido; anoBaseEcf: number | null } {
  if (!Array.isArray(regimes) || regimes.length === 0) {
    return { regime2026: 'INDETERMINADO', anoBaseEcf: null };
  }

  let melhorAno = -Infinity;
  let melhorForma: string | null = null;

  for (const item of regimes as RegimeTributarioBrasilApi[]) {
    const ano = typeof item?.ano === 'number' ? item.ano : Number(item?.ano);
    const forma = limparTexto(item?.forma_de_tributacao);
    if (Number.isFinite(ano) && forma && ano > melhorAno) {
      melhorAno = ano;
      melhorForma = forma;
    }
  }

  if (!melhorForma || !Number.isFinite(melhorAno)) {
    return { regime2026: 'INDETERMINADO', anoBaseEcf: null };
  }

  return {
    regime2026: normalizarFormaEcf(melhorForma),
    anoBaseEcf: melhorAno,
  };
}

function classificarRegime(params: {
  optanteSimples: boolean | null;
  optanteMei: boolean | null;
  regimeEcf: Regime2026Inferido;
  anoBaseEcf: number | null;
}): {
  regime2027: Regime2027Inferido;
  regime2026: Regime2026Inferido;
  avisoRegime: string;
} {
  const { optanteSimples, optanteMei, regimeEcf, anoBaseEcf } = params;

  if (optanteMei === true || optanteSimples === true) {
    return {
      regime2027: 'SIMPLES_DAS',
      regime2026: 'SIMPLES_DAS',
      avisoRegime:
        'Optante pelo Simples Nacional / MEI. Não tem desconto de 39,7% — a menos que a empresa comprove na nota que escolheu o Simples Híbrido.',
    };
  }

  if (optanteSimples === false) {
    if (regimeEcf === 'LUCRO_REAL' && anoBaseEcf !== null) {
      return {
        regime2027: 'REGULAR',
        regime2026: 'LUCRO_REAL',
        avisoRegime: `Regime Regular em 2027 (tem desconto gov. de 39,7%). Último histórico RFB (${anoBaseEcf}): Lucro Real — confirme se não mudou em 2026.`,
      };
    }

    if (regimeEcf === 'LUCRO_PRESUMIDO' && anoBaseEcf !== null) {
      return {
        regime2027: 'REGULAR',
        regime2026: 'LUCRO_PRESUMIDO',
        avisoRegime: `Regime Regular em 2027 (tem desconto gov. de 39,7%). Último histórico RFB (${anoBaseEcf}): Lucro Presumido — confirme se não mudou em 2026.`,
      };
    }

    if (regimeEcf === 'ISENTA_IMUNE' && anoBaseEcf !== null) {
      return {
        regime2027: 'REGULAR',
        regime2026: 'ISENTA_IMUNE',
        avisoRegime: `Fora do Simples (histórico RFB ${anoBaseEcf}: Isenta/Imune). Confirme o enquadramento tributário da empresa antes de contratar.`,
      };
    }

    return {
      regime2027: 'REGULAR',
      regime2026: 'INDETERMINADO',
      avisoRegime:
        'Fora do Simples → Regime Regular em 2027 (tem desconto gov. de 39,7%). Para cálculos de 2026, confirme se é Lucro Real ou Presumido.',
    };
  }

  return {
    regime2027: 'INDETERMINADO',
    regime2026: regimeEcf,
    avisoRegime:
      'Não foi possível confirmar se a empresa é do Simples Nacional. Selecione o regime manualmente abaixo.',
  };
}

interface BrasilApiPayload {
  razao_social?: string;
  nome_fantasia?: string;
  uf?: string;
  municipio?: string;
  descricao_situacao_cadastral?: string;
  opcao_pelo_simples?: boolean | null;
  opcao_pelo_mei?: boolean | null;
  cnae_fiscal_descricao?: string;
  regime_tributario?: RegimeTributarioBrasilApi[];
}

interface ReceitaWsPayload {
  status?: string;
  message?: string;
  nome?: string;
  fantasia?: string;
  uf?: string;
  municipio?: string;
  situacao?: string;
  simples?: { optante?: boolean | null };
  simei?: { optante?: boolean | null };
  atividade_principal?: Array<{ text?: string }>;
}

async function consultarBrasilApi(
  cnpj: string,
  fetchFn: typeof fetch,
  agoraIso: string
): Promise<ConsultaCnpjResultado> {
  const res = await fetchFn(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_REDE_MS),
  });

  if (res.status === 404) {
    throw new CnpjErro(
      'CNPJ não encontrado na base da Receita Federal. Confira os números digitados.',
      404
    );
  }

  if (!res.ok) {
    throw new CnpjErro(`BrasilAPI indisponível (HTTP ${res.status}).`, 503);
  }

  const data = (await res.json()) as BrasilApiPayload;
  const situacao =
    limparTexto(data.descricao_situacao_cadastral)?.toUpperCase() ??
    'DESCONHECIDA';
  const optanteSimples =
    typeof data.opcao_pelo_simples === 'boolean'
      ? data.opcao_pelo_simples
      : null;
  const optanteMei =
    typeof data.opcao_pelo_mei === 'boolean' ? data.opcao_pelo_mei : null;

  const { regime2026: regimeEcf, anoBaseEcf } = extrairUltimoEcf(
    data.regime_tributario
  );
  const classificacao = classificarRegime({
    optanteSimples,
    optanteMei,
    regimeEcf,
    anoBaseEcf,
  });

  return {
    cnpj,
    cnpjFormatado: formatarCnpj(cnpj),
    razaoSocial: limparTexto(data.razao_social) ?? 'Razão social não informada',
    nomeFantasia: limparTexto(data.nome_fantasia),
    uf: limparTexto(data.uf)?.toUpperCase() ?? '',
    municipio: limparTexto(data.municipio) ?? '',
    situacaoCadastral: situacao,
    empresaAtiva: situacao === 'ATIVA',
    optanteSimples,
    optanteMei,
    regime2027: classificacao.regime2027,
    regime2026: classificacao.regime2026,
    anoBaseEcf:
      classificacao.regime2026 === 'SIMPLES_DAS' ? null : anoBaseEcf,
    cnaePrincipal: limparTexto(data.cnae_fiscal_descricao),
    avisoRegime: classificacao.avisoRegime,
    origemDados: 'BRASIL_API',
    consultadoEm: agoraIso,
  };
}

async function consultarReceitaWs(
  cnpj: string,
  fetchFn: typeof fetch,
  agoraIso: string
): Promise<ConsultaCnpjResultado> {
  const res = await fetchFn(`https://receitaws.com.br/v1/cnpj/${cnpj}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(TIMEOUT_REDE_MS),
  });

  if (res.status === 404) {
    throw new CnpjErro(
      'CNPJ não encontrado na base da Receita Federal. Confira os números digitados.',
      404
    );
  }

  if (!res.ok) {
    throw new CnpjErro(`ReceitaWS indisponível (HTTP ${res.status}).`, 503);
  }

  const data = (await res.json()) as ReceitaWsPayload;
  if (data.status === 'ERROR') {
    const msg = (data.message ?? '').toLowerCase();
    if (msg.includes('não encontrado') || msg.includes('not found')) {
      throw new CnpjErro(
        'CNPJ não encontrado na base da Receita Federal. Confira os números digitados.',
        404
      );
    }
    throw new CnpjErro(data.message ?? 'Erro ao consultar ReceitaWS.', 503);
  }

  const situacao =
    limparTexto(data.situacao)?.toUpperCase() ?? 'DESCONHECIDA';
  const optanteSimples =
    typeof data.simples?.optante === 'boolean' ? data.simples.optante : null;
  const optanteMei =
    typeof data.simei?.optante === 'boolean' ? data.simei.optante : null;

  const classificacao = classificarRegime({
    optanteSimples,
    optanteMei,
    regimeEcf: 'INDETERMINADO',
    anoBaseEcf: null,
  });

  return {
    cnpj,
    cnpjFormatado: formatarCnpj(cnpj),
    razaoSocial: limparTexto(data.nome) ?? 'Razão social não informada',
    nomeFantasia: limparTexto(data.fantasia),
    uf: limparTexto(data.uf)?.toUpperCase() ?? '',
    municipio: limparTexto(data.municipio) ?? '',
    situacaoCadastral: situacao,
    empresaAtiva: situacao === 'ATIVA',
    optanteSimples,
    optanteMei,
    regime2027: classificacao.regime2027,
    regime2026: classificacao.regime2026,
    anoBaseEcf: null,
    cnaePrincipal: limparTexto(data.atividade_principal?.[0]?.text),
    avisoRegime: classificacao.avisoRegime,
    origemDados: 'RECEITA_WS',
    consultadoEm: agoraIso,
  };
}

export async function consultarCnpj(
  cnpj: string,
  opcoes?: ConsultarCnpjOpcoes
): Promise<ConsultaCnpjResultado> {
  const cnpjLimpo = limparCnpj(cnpj);
  if (!validarCnpj(cnpjLimpo)) {
    throw new CnpjErro(
      'CNPJ com número inválido — confira os 14 dígitos.',
      400
    );
  }

  const db = opcoes?.db ?? getCnpjCacheDb();
  if (opcoes?.db) {
    garantirTabelaCache(db);
  }
  const fetchFn = opcoes?.fetchFn ?? fetch;
  const agoraMs = opcoes?.agoraMs ?? Date.now();
  const ttlMs = opcoes?.ttlMs ?? TTL_PADRAO_MS;
  const agoraIso = new Date(agoraMs).toISOString();

  const registroCache = lerCache(db, cnpjLimpo);
  if (registroCache && agoraMs - registroCache.updatedAt <= ttlMs) {
    return {
      ...registroCache.dados,
      origemDados: 'CACHE_LOCAL',
    };
  }

  try {
    const resultado = await consultarBrasilApi(cnpjLimpo, fetchFn, agoraIso);
    gravarCache(db, resultado, agoraMs);
    return resultado;
  } catch (errBrasil) {
    if (errBrasil instanceof CnpjErro && errBrasil.status === 404) {
      throw errBrasil;
    }

    try {
      const resultadoFallback = await consultarReceitaWs(
        cnpjLimpo,
        fetchFn,
        agoraIso
      );
      gravarCache(db, resultadoFallback, agoraMs);
      return resultadoFallback;
    } catch (errReceita) {
      if (errReceita instanceof CnpjErro && errReceita.status === 404) {
        throw errReceita;
      }

      if (registroCache) {
        const avisoBase = registroCache.dados.avisoRegime;
        const avisoComNota = avisoBase.includes(SUFIXO_CACHE_OFFLINE)
          ? avisoBase
          : `${avisoBase} ${SUFIXO_CACHE_OFFLINE}`;

        return {
          ...registroCache.dados,
          avisoRegime: avisoComNota,
          origemDados: 'CACHE_LOCAL',
        };
      }

      throw new CnpjErro(
        'Não foi possível consultar o CNPJ online agora (rede indisponível ou bloqueada). Selecione o regime manualmente abaixo.',
        503
      );
    }
  }
}
