import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

// shortcut: lê apenas graphify-out/graph.json; se rodar em ambiente sem Graphify, adicionar fallback AST em src/
const ROOT = process.cwd();
const GRAPH_PATH = path.join(ROOT, 'graphify-out', 'graph.json');
const PKG_PATH = path.join(ROOT, 'package.json');
const OUT_PATH = path.join(ROOT, 'CODEBASE_INDEX.md');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  'build',
  '.venv',
  '__pycache__',
  'graphify-out',
  '.git',
  'coverage',
]);
const INTERNAL_ROOT_FILES = new Set(['next.config.ts', 'postcss.config.mjs', 'vitest.config.ts']);
const CODE_EXT_RE = /\.(ts|tsx|js|jsx|mjs|cjs|py)$/;
const INTERNAL_PREFIX_RE = /^(src|app|components|lib|scripts|config)\//;
const TEST_FILE_RE = /\.(test|spec)\.[^/]+$|(^|\/)__tests__\//;
const DEP_RELATIONS = new Set([
  'imports',
  'imports_from',
  'calls',
  'references',
  're_exports',
  'implements',
  'shares_data_with',
]);

const normalize = (p) => String(p || '').replace(/\\/g, '/').replace(/^\.\//, '');
const isTestFile = (p) => TEST_FILE_RE.test(p);

function isInternalFile(rawPath) {
  const p = normalize(rawPath);
  if (!p || !CODE_EXT_RE.test(p)) return false;
  if (p.split('/').some((seg) => EXCLUDED_DIRS.has(seg))) return false;
  return INTERNAL_PREFIX_RE.test(p) || INTERNAL_ROOT_FILES.has(p);
}

const shortRef = (p) => (p.startsWith('src/') ? p.slice(4) : p);
const lineNum = (loc) => {
  const m = /^L(\d+)/.exec(String(loc || ''));
  return m ? Number(m[1]) : 999999;
};

function detectStack(pkg) {
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const tags = [];
  if (deps.next) tags.push('Next.js');
  if (deps.react) tags.push('React');
  if (deps.typescript) tags.push('TypeScript');
  if (deps.tailwindcss || deps['@tailwindcss/postcss']) tags.push('Tailwind');
  if (deps['decimal.js']) tags.push('Decimal.js');
  if (deps.exceljs) tags.push('ExcelJS');
  if (deps.zod) tags.push('Zod');
  if (deps.vitest) tags.push('Vitest');
  return tags.join(', ') || 'Node.js';
}

function roleOf(file, fileNodes) {
  if (file.startsWith('src/app/api/') && file.endsWith('/route.ts')) {
    return `Endpoint API \`/${file.slice(8, -9)}\``;
  }
  if (file === 'src/app/page.tsx') return 'Página principal App Router';
  if (file === 'src/app/layout.tsx') return 'Layout raiz App Router';
  if (/\/index\.[jt]sx?$/.test(file)) return 'Barrel de exportações públicas do módulo';
  if (isTestFile(file)) return 'Suíte de testes automatizados';
  const community = fileNodes.find((n) => n.community_name)?.community_name;
  return community || '';
}

function layerFor(file) {
  if (file.startsWith('src/app/api/')) return 'Rotas de API (`src/app/api`)';
  if (file.startsWith('src/app/')) return 'Telas & App Router (`src/app`)';
  if (file.startsWith('src/components/')) return 'Componentes UI & Contexto (`src/components`)';
  if (file.startsWith('src/lib/fiscal/') || file.startsWith('src/lib/config/')) {
    return 'Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)';
  }
  if (file.startsWith('src/lib/receita-db/') || file.startsWith('src/lib/excel/')) {
    return 'Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)';
  }
  if (file.startsWith('src/types/')) return 'Tipos & Contratos (`src/types`)';
  if (file.startsWith('scripts/') || INTERNAL_ROOT_FILES.has(file)) return 'Scripts & Config';
  return 'Outros Módulos';
}

const LAYER_ORDER = [
  'Telas & App Router (`src/app`)',
  'Rotas de API (`src/app/api`)',
  'Componentes UI & Contexto (`src/components`)',
  'Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)',
  'Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)',
  'Tipos & Contratos (`src/types`)',
  'Scripts & Config',
  'Outros Módulos',
];

function main() {
  assert.ok(fs.existsSync(GRAPH_PATH), `Arquivo ausente: ${GRAPH_PATH}`);
  const graph = JSON.parse(fs.readFileSync(GRAPH_PATH, 'utf8'));
  const pkg = fs.existsSync(PKG_PATH) ? JSON.parse(fs.readFileSync(PKG_PATH, 'utf8')) : { name: 'projeto' };

  const rawNodes = graph.nodes || [];
  const rawEdges = graph.links || graph.edges || [];

  const nodeById = new Map();
  const nodesByFile = new Map();

  for (const n of rawNodes) {
    if (n.file_type !== 'code' || String(n.id).startsWith('ref_')) continue;
    const file = normalize(n.source_file);
    if (!isInternalFile(file)) continue;
    const entry = { ...n, _file: file };
    nodeById.set(n.id, entry);
    if (!nodesByFile.has(file)) nodesByFile.set(file, []);
    nodesByFile.get(file).push(entry);
  }

  const usa = new Map();
  const usadoPor = new Map();
  const symbolInDegree = new Map();

  for (const file of nodesByFile.keys()) {
    usa.set(file, new Set());
    usadoPor.set(file, new Set());
  }

  for (const e of rawEdges) {
    if (!DEP_RELATIONS.has(e.relation)) continue;
    const src = nodeById.get(e.source);
    const dst = nodeById.get(e.target);
    if (!src || !dst || src._file === dst._file) continue;

    usa.get(src._file).add(dst._file);
    if (!isTestFile(src._file)) {
      usadoPor.get(dst._file).add(src._file);
      symbolInDegree.set(dst.id, (symbolInDegree.get(dst.id) || 0) + 1);
    }
  }

  const allFiles = [...nodesByFile.keys()].sort();
  const nonTestFiles = allFiles.filter((f) => !isTestFile(f));

  const hubs = nonTestFiles
    .filter((f) => usadoPor.get(f).size > 0)
    .sort((a, b) => {
      const diffIn = usadoPor.get(b).size - usadoPor.get(a).size;
      if (diffIn !== 0) return diffIn;
      const diffTot = usadoPor.get(b).size + usa.get(b).size - (usadoPor.get(a).size + usa.get(a).size);
      return diffTot !== 0 ? diffTot : a.localeCompare(b);
    })
    .slice(0, 7);

  const lines = [
    `# CODEBASE_INDEX — ${pkg.name || 'projeto'}`,
    `> **Stack:** ${detectStack(pkg)}`,
    `> **Gerado em:** ${new Date().toISOString().slice(0, 10)} | **Arquivos mapeados:** ${allFiles.length}`,
    '',
    '## Hubs Críticos',
  ];

  for (const file of hubs) {
    const role = roleOf(file, nodesByFile.get(file));
    const desc = role ? ` — ${role}` : '';
    lines.push(`- \`${file}\` (**Usado por:** ${usadoPor.get(file).size} | **Usa:** ${usa.get(file).size})${desc}`);
  }

  const grouped = new Map(LAYER_ORDER.map((l) => [l, []]));
  for (const file of allFiles) {
    const layer = layerFor(file);
    grouped.get(layer).push(file);
  }

  const collapseLeafUi = allFiles.length > 120;

  for (const layer of LAYER_ORDER) {
    const files = grouped.get(layer);
    if (!files || files.length === 0) continue;
    lines.push('', `## ${layer}`);

    const trivial = [];
    for (const file of files) {
      if (collapseLeafUi && file.startsWith('src/components/ui/') && usadoPor.get(file).size <= 1 && usa.get(file).size <= 1) {
        trivial.push(file);
        continue;
      }

      const fileNodes = nodesByFile.get(file);
      const role = roleOf(file, fileNodes);
      lines.push(role ? `- \`${file}\` — ${role}` : `- \`${file}\``);

      const seen = new Set();
      const ranked = fileNodes
        .filter((n) => {
          const lbl = String(n.label || '').trim();
          if (!lbl || n.source_location === 'L1' || file.endsWith('/' + lbl) || file === lbl) return false;
          return true;
        })
        .sort((a, b) => {
          const degDiff = (symbolInDegree.get(b.id) || 0) - (symbolInDegree.get(a.id) || 0);
          if (degDiff !== 0) return degDiff;
          const rank = (n) => (n._callable && !n._callable_class ? 0 : n._callable_class ? 1 : 2);
          const rDiff = rank(a) - rank(b);
          return rDiff !== 0 ? rDiff : lineNum(a.source_location) - lineNum(b.source_location);
        });

      const symbols = [];
      for (const n of ranked) {
        const clean = n.label.replace(/\(\)$/, '');
        if (!seen.has(clean)) {
          seen.add(clean);
          symbols.push(clean);
        }
      }
      if (symbols.length > 0) {
        const top = symbols.slice(0, 6).map((s) => `\`${s}\``).join(', ');
        const extra = symbols.length > 6 ? ` (+${symbols.length - 6})` : '';
        lines.push(`  - **Contém:** ${top}${extra}`);
      }

      const usaList = [...usa.get(file)].sort().map((f) => `\`${shortRef(f)}\``);
      const usadoList = [...usadoPor.get(file)].sort().map((f) => `\`${shortRef(f)}\``);
      const relParts = [];
      if (usaList.length > 0) relParts.push(`**Usa:** ${usaList.join(', ')}`);
      if (usadoList.length > 0) relParts.push(`**Usado por:** ${usadoList.join(', ')}`);
      if (relParts.length > 0) lines.push(`  - ${relParts.join(' | ')}`);
    }

    if (trivial.length > 0) {
      lines.push(`- **Componentes base triviais:** ${trivial.map((f) => `\`${shortRef(f)}\``).join(', ')}`);
    }
  }

  const content = lines.join('\n') + '\n';

  // Auto-verificação: nenhuma lib externa ou arquivo de teste pode vazar para as relações
  const relLines = lines.filter((l) => l.startsWith('  - **Usa:**') || l.startsWith('  - **Usado por:**'));
  const extLeakRe = /node_modules|ref_|lucide-react|tailwindcss|@tanstack|react-dom|exceljs|decimal\.js|\bzod\b|\bclsx\b/;
  for (const rl of relLines) {
    assert.ok(!extLeakRe.test(rl), `Vazamento externo em relação: ${rl}`);
    const usadoPart = rl.split('**Usado por:**')[1] || '';
    assert.ok(!/\.test\.|\.spec\.|__tests__/.test(usadoPart), `Arquivo de teste vazou em Usado por: ${rl}`);
  }
  assert.ok(allFiles.length > 0, 'Nenhum arquivo interno mapeado');

  fs.writeFileSync(OUT_PATH, content, 'utf8');
  const kb = (Buffer.byteLength(content, 'utf8') / 1024).toFixed(2);
  console.log(`CODEBASE_INDEX.md: ${lines.length} linhas, ${kb} KB, ${allFiles.length} arquivos, ${hubs.length} hubs.`);
}

main();
