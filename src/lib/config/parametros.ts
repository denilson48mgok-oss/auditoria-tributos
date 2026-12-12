import fs from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { ConfiguracaoFiscalSistema, ParametrosAnoFiscal, AnoFiscal } from '@/types/auditoria';

export const ParametrosAnoFiscalSchema = z.object({
  ano: z.union([
    z.literal(2027),
    z.literal(2028),
    z.literal(2029),
    z.literal(2030),
    z.literal(2031),
    z.literal(2032),
    z.literal(2033),
  ]),
  cbsReferenciaPct: z.string(),
  ibsUfReferenciaPct: z.string(),
  ibsMunReferenciaPct: z.string(),
  redutorComprasGovPct: z.string(),
  fatorTransicaoIcmsIss: z.string(),
  pisCofinsExtinto: z.boolean(),
});

export const UfAliquotaSchema = z.object({
  uf: z.string(),
  nome: z.string(),
  icmsInternoPct: z.string(),
});

export const ConfiguracaoFiscalSistemaSchema = z.object({
  anoPadrao: z.union([
    z.literal(2027),
    z.literal(2028),
    z.literal(2029),
    z.literal(2030),
    z.literal(2031),
    z.literal(2032),
    z.literal(2033),
  ]),
  ufPadrao: z.string(),
  icmsPadraoPct: z.string(),
  issPadraoPct: z.string(),
  toleranciaPadraoReais: z.string(),
  toleranciaMaxCompraGovReais: z.string(),
  ivaNaBaseIcmsIssPadrao: z.boolean(),
  ufs: z.array(UfAliquotaSchema),
  cronograma: z.record(z.string(), ParametrosAnoFiscalSchema),
});

let cacheConfig: ConfiguracaoFiscalSistema | null = null;

export function getParametrosFiscais(): ConfiguracaoFiscalSistema {
  if (cacheConfig) {
    return cacheConfig;
  }
  const filePath = path.join(process.cwd(), 'config', 'parametros_fiscais.json');
  const rawContent = fs.readFileSync(filePath, 'utf-8');
  const parsedJson = JSON.parse(rawContent);
  const validated = ConfiguracaoFiscalSistemaSchema.parse(parsedJson);
  cacheConfig = validated as ConfiguracaoFiscalSistema;
  return cacheConfig;
}

export function getParametrosAno(
  ano: AnoFiscal,
  config?: ConfiguracaoFiscalSistema
): ParametrosAnoFiscal {
  const cfg = config || getParametrosFiscais();
  const param = cfg.cronograma[String(ano)];
  if (!param) {
    throw new Error(`Parâmetros fiscais não encontrados para o ano ${ano}`);
  }
  return param;
}
