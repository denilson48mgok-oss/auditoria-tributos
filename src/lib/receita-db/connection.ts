import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { ReceitaDbMetadata } from '../../types/auditoria';

const globalForReceitaDb = globalThis as typeof globalThis & {
  __receitaDb?: DatabaseSync;
  __receitaDbMetadata?: ReceitaDbMetadata;
};

const DB_RELATIVE_PATH = path.join('data', 'receita', 'calculadora-pro.db');
const METADATA_RELATIVE_PATH = path.join('data', 'receita', 'metadata.json');

/**
 * Retorna a instância singleton read-only do banco oficial da Receita Federal.
 */
export function getReceitaDb(): DatabaseSync {
  if (!globalForReceitaDb.__receitaDb) {
    const dbPath = path.resolve(process.cwd(), DB_RELATIVE_PATH);
    globalForReceitaDb.__receitaDb = new DatabaseSync(dbPath, {
      open: true,
      readOnly: true,
    });
  }
  return globalForReceitaDb.__receitaDb;
}

/**
 * Lê e faz cache dos metadados de compilação do banco oficial da Receita Federal.
 */
export function getReceitaDbMetadata(): ReceitaDbMetadata {
  if (!globalForReceitaDb.__receitaDbMetadata) {
    const metadataPath = path.resolve(process.cwd(), METADATA_RELATIVE_PATH);
    const raw = fs.readFileSync(metadataPath, 'utf-8');
    globalForReceitaDb.__receitaDbMetadata = JSON.parse(raw) as ReceitaDbMetadata;
  }
  return globalForReceitaDb.__receitaDbMetadata;
}
