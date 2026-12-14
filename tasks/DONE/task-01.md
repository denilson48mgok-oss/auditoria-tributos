# Task 01 — Scaffolding Next.js, Pacotes e Contratos Globais TypeScript

- **Tier de Modelo Designado:** `flash` (configuração inicial Next.js + tipagem TypeScript compartilhada).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-01.md`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `package.json`
  - `package-lock.json`
  - `tsconfig.json`
  - `next.config.ts`
  - `postcss.config.mjs`
  - `vitest.config.ts`
  - `src/app/globals.css`
  - `src/app/layout.tsx`
  - `src/app/page.tsx`
  - `src/types/auditoria.ts`
  - `relatorios-tasks/relatorio-task1.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task1.md`

## Especificação Técnica

1. Criar `package.json` (`name: "auditor-tributos-licitacoes"`, `private: true`) com scripts:
   - `"dev": "next dev"`
   - `"build": "next build"`
   - `"start": "next start"`
   - `"test": "vitest run"`
   - `"db:build": "node scripts/build-receita-db.mjs"`
2. Instalar via `npm install`:
   - Dependencies: `next`, `react`, `react-dom`, `@tanstack/react-table`, `decimal.js`, `exceljs`, `zod`, `lucide-react`, `clsx`, `tailwind-merge`
   - DevDependencies: `typescript`, `@types/node`, `@types/react`, `@types/react-dom`, `tailwindcss`, `@tailwindcss/postcss`, `postcss`, `vitest`
   - **Proibido** instalar `better-sqlite3` (evita falha `node-gyp` no Windows/Node v26; usaremos `node:sqlite` nativo).
3. Criar `tsconfig.json` com `@/* -> ./src/*`, `strict: true`, `moduleResolution: "bundler"`, `jsx: "react-jsx"` (compatível com Next App Router + Vitest).
4. Criar `next.config.ts`: configurar `serverExternalPackages: ["node:sqlite"]` e `webpack` externalizando `node:sqlite` se necessário para evitar erro de bundling no Next.js server runtime.
5. Criar `postcss.config.mjs` com `@tailwindcss/postcss` e `vitest.config.ts` com alias `@` -> `./src` e `environment: "node"`.
6. Criar `src/app/globals.css` (Tailwind v4 `@import "tailwindcss";` + `@custom-variant dark (&:where(.dark, .dark *));` se Tailwind v4, e utilitário `.tabular-nums { font-variant-numeric: tabular-nums; }`) e `src/app/layout.tsx` com `<html lang="pt-BR" className="dark">` e estilo base `bg-slate-950 text-slate-100 antialiased`.
7. Criar `src/app/page.tsx` placeholder funcional mínimo para `tsc --noEmit` validar.
8. Criar `src/types/auditoria.ts` exportando exatamente os contratos:
   - `AnoFiscal`: `2027 | 2028 | 2029 | 2030 | 2031 | 2032 | 2033`
   - `TipoOperacao`: `'BEM' | 'SERVICO'`
   - `CodigoAlerta`: `'OK' | 'REDUTOR_ESQUECIDO' | 'SIMPLES_REDUTOR_INDEVIDO' | 'REVISAO_MANUAL_NCM' | 'DIVERGENCIA_BASE' | 'DIVERGENCIA_VALOR' | 'INCONSISTENCIA_ENTRADA'`
   - `EstadoRegraReceita`: `'UNIVOCA' | 'MULTIPLAS_REGRAS' | 'PADRAO_SEM_EXCECAO'`
   - `OpcaoClassificacaoFiscal`: `{ cltrId: number; cClassTrib: string; cst: string; descricao: string; tipoAliquota: string; reducaoCbsPct: string; reducaoIbsPct: string; aliquotaUniformeMonofasica: boolean; aliquotaFixaCbsPct?: string | null; aliquotaFixaIbsUfPct?: string | null; aliquotaFixaIbsMunPct?: string | null; fundamentoLegal: string; anexo?: string | null; memoriaReceita?: string | null }`
   - `ResultadoConsultaReceita`: `{ codigoConsultado: string; codigoNormalizado: string; tipo: TipoOperacao; descricaoCatalogo: string | null; lc116?: string | null; estado: EstadoRegraReceita; opcoes: OpcaoClassificacaoFiscal[] }`
   - `ParametrosAnoFiscal`: `{ ano: AnoFiscal; cbsReferenciaPct: string; ibsUfReferenciaPct: string; ibsMunReferenciaPct: string; redutorComprasGovPct: string; fatorTransicaoIcmsIss: string; pisCofinsExtinto: boolean }`
   - `UfAliquota`: `{ uf: string; nome: string; icmsInternoPct: string }`
   - `ConfiguracaoFiscalSistema`: `{ anoPadrao: AnoFiscal; ufPadrao: string; icmsPadraoPct: string; issPadraoPct: string; toleranciaPadraoReais: string; toleranciaMaxCompraGovReais: string; ivaNaBaseIcmsIssPadrao: boolean; ufs: UfAliquota[]; cronograma: Record<string, ParametrosAnoFiscal> }`
   - `ConfigSessaoAuditoria`: `{ anoFiscal: AnoFiscal; uf: string; icmsPct: string; issPct: string; toleranciaReais: string; ivaNaBaseIcmsIss: boolean; overrideCronograma?: Partial<ParametrosAnoFiscal> }`
   - `ReceitaDbMetadata`: `{ compiladoEm: string; repositorioOrigem: string; commitSha1: string; versaoBanco: string; totalNcm: number; totalNbs: number; totalClassificacoes: number }`
   - `InputCalculoItem`: `{ id: string; numeroItem: string; descricao: string; codigoNcmNbs?: string; tipoOperacao: TipoOperacao; quantidade: string; recolheCbsIbsPorFora: boolean; dispensaPresencial: boolean; precoFinalProposto?: string; valorLiquidoBase?: string; freteEncargos?: string; descontoIncondicional?: string; ipi?: string; impostoSeletivo?: string; aliquotaIcmsIssPct?: string; aliquotaDeclaradaCbsIbsPct?: string; aliquotaDasSimplesPct?: string; precoReferencia2026?: string; pisCofins2026Pct?: string; opcaoClassificacao?: OpcaoClassificacaoFiscal | null; estadoRegraNcm?: EstadoRegraReceita; opcoesDisponiveisNcm?: OpcaoClassificacaoFiscal[] }`
   - `DemonstrativoCompraGov`: `{ aliqCbsSemRedutorPct: string; aliqIbsUfSemRedutorPct: string; aliqIbsMunSemRedutorPct: string; vCbsSemRedutor: string; vIbsUfSemRedutor: string; vIbsMunSemRedutor: string; aliqCbsEfetivaPct: string; aliqIbsUfEfetivaPct: string; aliqIbsMunEfetivaPct: string; vCbsEfetivo: string; vIbsUfEfetivo: string; vIbsMunEfetivo: string; vIbsTotalEfetivo: string; economiaRedutorGov: string }`
   - `ResultadoCenarioCalculo`: `{ ivaNaBaseIcmsIss: boolean; modoEngenhariaReversa: boolean; valorLiquidoAuditado: string; baseCalculoIcmsIss: string; aliquotaIcmsIssAplicadaPct: string; valorIcmsIss: string; baseCalculoCbsIbs: string; demonstrativoGov: DemonstrativoCompraGov; precoUnitarioAuditado: string; precoTotalAuditado: string; precoUnitarioProposto: string; precoTotalProposto: string; diferencaUnitariaReais: string; diferencaTotalReais: string; diferencaPercentual: string }`
   - `Projecao2026Para2027`: `{ preco2026Informado: string; valorLiquido2026Expurgado: string; preco2027ProjetadoComRedutor: string; variacaoPct: string; avisoNaoCumulatividade: string }`
   - `ResultadoAuditoriaItem`: `{ input: InputCalculoItem; aplicaRedutorGov: boolean; motivoBloqueioRedutor?: string | null; cenarioAtivo: ResultadoCenarioCalculo; cenarioAlternativo: ResultadoCenarioCalculo; alerta: CodigoAlerta; mensagemDiagnostico: string; acaoSugerida: string; memoriaCalculoTextoFormal: string; equacoesPassoAPasso: string[]; projecao2026_2027?: Projecao2026Para2027 | null }`
   - `MapeamentoColunasExcel`: `{ numeroItem?: string; descricao?: string; codigoNcmNbs?: string; tipoOperacao?: string; regimeTributario?: string; quantidade?: string; precoFinalProposto?: string; valorLiquidoBase?: string; aliquotaIcmsIssPct?: string; aliquotaDeclaradaCbsIbsPct?: string; precoReferencia2026?: string }`
   - `ResumoKpisAuditoria`: `{ totalItens: number; totalProposto: string; totalAuditado: string; economiaPotencialReais: string; economiaPotencialPct: string; contagemPorAlerta: Record<CodigoAlerta, number> }`

## Critérios de Aceite
- `npm install` concluído sem erros.
- `npx tsc --noEmit` passando sem erros.
- `relatorios-tasks/relatorio-task1.md` gravado.
