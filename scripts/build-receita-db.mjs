import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const REPO_URL = 'https://github.com/ReceitaFederal/calculadora-rtc-regime-regular.git';

const rootDir = path.resolve(import.meta.dirname, '..');
const dataDir = path.join(rootDir, 'data', 'receita');
const tmpRepoDir = path.join(dataDir, '.tmp-repo');
const dbPath = path.join(dataDir, 'calculadora-pro.db');
const metadataPath = path.join(dataDir, 'metadata.json');

function runGit(args) {
  return execFileSync('git', args, { encoding: 'utf8' }).trim();
}

function parseMigrationVersion(filename) {
  const match = /^V(\d+)__/i.exec(filename) ?? /^V(\d+)/i.exec(filename);
  if (!match) {
    throw new Error(`Nome de migration invalido: ${filename}`);
  }
  return Number.parseInt(match[1], 10);
}

function executeSqlFile(db, filePath, { transactional = false } = {}) {
  let sql = fs.readFileSync(filePath, 'utf8');
  if (sql.charCodeAt(0) === 0xfeff) {
    sql = sql.slice(1);
  }
  const hasForeignKeysPragma = /^\s*PRAGMA\s+foreign_keys\b/im.test(sql);
  const hasExplicitTx = /^\s*BEGIN(\s+TRANSACTION|\s+IMMEDIATE|\s+EXCLUSIVE|\s+DEFERRED)?\s*;/im.test(sql);
  const wrapTx = transactional && !hasForeignKeysPragma && !hasExplicitTx;

  if (wrapTx) {
    db.exec('BEGIN;');
    try {
      db.exec(sql);
      db.exec('COMMIT;');
    } catch (err) {
      try {
        db.exec('ROLLBACK;');
      } catch {
        // ignore rollback error
      }
      throw err;
    }
    return;
  }

  db.exec(sql);
}

function cleanDbFiles() {
  for (const suffix of ['', '-wal', '-shm', '-journal']) {
    fs.rmSync(`${dbPath}${suffix}`, { force: true });
  }
}

async function main() {
  fs.mkdirSync(dataDir, { recursive: true });
  fs.rmSync(tmpRepoDir, { recursive: true, force: true });

  let db = null;

  try {
    console.log('Clonando repositorio oficial da Receita Federal (sparse)...');
    execFileSync(
      'git',
      ['clone', '--depth', '1', '--filter=blob:none', '--sparse', REPO_URL, tmpRepoDir],
      { stdio: 'inherit' }
    );
    execFileSync('git', ['-C', tmpRepoDir, 'sparse-checkout', 'set', 'flyway/sql'], {
      stdio: 'inherit'
    });

    const commitSha1 = runGit(['-C', tmpRepoDir, 'rev-parse', 'HEAD']);
    const commitDate = runGit(['-C', tmpRepoDir, 'log', '-1', '--format=%cI']);
    console.log(`Commit: ${commitSha1} (${commitDate})`);

    cleanDbFiles();

    const flywayDir = path.join(tmpRepoDir, 'flyway', 'sql');
    const beforeMigrate = path.join(flywayDir, 'criacao', 'beforeMigrate.sql');
    const baseline = path.join(flywayDir, 'criacao', 'B0001__sistema_tributario_completo.sql');
    const manutencaoDir = path.join(flywayDir, 'manutencao');
    const afterMigrate = path.join(flywayDir, 'criacao', 'afterMigrate.sql');

    const migrations = fs
      .readdirSync(manutencaoDir)
      .filter((name) => /^V\d+.*\.sql$/i.test(name))
      .sort((a, b) => parseMigrationVersion(a) - parseMigrationVersion(b));

    const sqlFiles = [
      { filePath: beforeMigrate, transactional: false },
      { filePath: baseline, transactional: false },
      ...migrations.map((name) => ({ filePath: path.join(manutencaoDir, name), transactional: true })),
      { filePath: afterMigrate, transactional: false }
    ];

    db = new DatabaseSync(dbPath);
    for (const { filePath, transactional } of sqlFiles) {
      if (!fs.existsSync(filePath)) {
        throw new Error(`Arquivo SQL obrigatorio nao encontrado: ${filePath}`);
      }
      console.log(`Executando ${path.relative(tmpRepoDir, filePath)}...`);
      executeSqlFile(db, filePath, { transactional });
    }

    db.close();
    db = null;

    db = new DatabaseSync(dbPath, { readOnly: true });
    const totalNcm = db.prepare('SELECT COUNT(*) AS c FROM NCM').get().c;
    const totalNbs = db.prepare('SELECT COUNT(*) AS c FROM NBS').get().c;
    const totalClassificacoes = db.prepare('SELECT COUNT(*) AS c FROM CLASSIFICACAO_TRIBUTARIA').get().c;
    const versaoRow = db
      .prepare('SELECT VRBD_VERSAO_BASE_DADO AS v FROM VERSAO_BASE_DADO ORDER BY VRBD_ID DESC LIMIT 1')
      .get();
    const versaoBanco = versaoRow?.v ?? 'desconhecida';

    db.close();
    db = null;

    const metadata = {
      compiladoEm: new Date().toISOString(),
      repositorioOrigem: REPO_URL,
      commitSha1,
      versaoBanco,
      totalNcm,
      totalNbs,
      totalClassificacoes
    };

    fs.writeFileSync(metadataPath, `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
    console.log('Metadata gerada:', metadata);
  } finally {
    if (db) {
      try {
        db.close();
      } catch {
        // ignore close error on cleanup
      }
    }
    fs.rmSync(tmpRepoDir, { recursive: true, force: true });
  }
}

await main();
