# CODEBASE_INDEX — auditor-tributos-licitacoes
> **Stack:** Next.js, React, TypeScript, Tailwind, Decimal.js, ExcelJS, Zod, Vitest
> **Gerado em:** 2026-12-14 | **Arquivos mapeados:** 39

## Hubs Críticos
- `src/types/auditoria.ts` (**Usado por:** 19 | **Usa:** 0) — Frontend Audit UI & Context
- `src/components/providers/auditor-context.tsx` (**Usado por:** 9 | **Usa:** 1) — Frontend Audit UI & Context
- `src/lib/receita-db/index.ts` (**Usado por:** 5 | **Usa:** 2) — Barrel de exportações públicas do módulo
- `src/lib/excel/index.ts` (**Usado por:** 4 | **Usa:** 3) — Barrel de exportações públicas do módulo
- `src/lib/receita-db/queries.ts` (**Usado por:** 4 | **Usa:** 2) — Receita SQLite & Export API
- `src/lib/receita-db/connection.ts` (**Usado por:** 4 | **Usa:** 1) — Receita SQLite & Export API
- `src/lib/fiscal/arredondamento.ts` (**Usado por:** 4 | **Usa:** 0) — Fiscal Engine & Batch API

## Telas & App Router (`src/app`)
- `src/app/layout.tsx` — Layout raiz App Router
  - **Contém:** `RootLayout`, `metadata`
- `src/app/page.tsx` — Página principal App Router
  - **Contém:** `ConteudoAbas`, `HomePage`
  - **Usa:** `components/auditoria/painel-lote.tsx`, `components/layout/header-global.tsx`, `components/parametros/painel-parametros.tsx`, `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`

## Rotas de API (`src/app/api`)
- `src/app/api/auditoria/exportar/route.ts` — Endpoint API `/api/auditoria/exportar`
  - **Contém:** `POST`, `runtime`, `AnoFiscalSchema`, `TipoOperacaoSchema`, `EstadoRegraReceitaSchema`, `CodigoAlertaSchema` (+9)
  - **Usa:** `lib/excel/exporter.ts`, `lib/excel/index.ts`, `lib/receita-db/connection.ts`, `lib/receita-db/index.ts`, `types/auditoria.ts`
- `src/app/api/auditoria/lote/route.ts` — Endpoint API `/api/auditoria/lote`
  - **Contém:** `resolverRegraItem`, `POST`, `runtime`, `AnoFiscalSchema`, `TipoOperacaoSchema`, `EstadoRegraReceitaSchema` (+7)
  - **Usa:** `lib/excel/index.ts`, `lib/excel/ingestor.ts`, `lib/fiscal/arredondamento.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`, `types/auditoria.ts`
- `src/app/api/auditoria/parse/route.ts` — Endpoint API `/api/auditoria/parse`
  - **Contém:** `POST`, `runtime`, `ArquivoUploadSchema`
  - **Usa:** `lib/excel/index.ts`, `lib/excel/ingestor.ts`
- `src/app/api/auditoria/template/route.ts` — Endpoint API `/api/auditoria/template`
  - **Contém:** `GET`, `runtime`
  - **Usa:** `lib/excel/index.ts`, `lib/excel/template.ts`
- `src/app/api/catalogo/route.ts` — Endpoint API `/api/catalogo`
  - **Contém:** `GET`, `runtime`, `TipoOperacaoSchema`, `QueryCatalogoSchema`
  - **Usa:** `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`
- `src/app/api/simular/route.ts` — Endpoint API `/api/simular`
  - **Contém:** `POST`, `runtime`, `AnoFiscalSchema`, `TipoOperacaoSchema`, `EstadoRegraReceitaSchema`, `OpcaoClassificacaoFiscalSchema` (+4)
  - **Usa:** `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`, `types/auditoria.ts`
- `src/app/api/status/route.ts` — Endpoint API `/api/status`
  - **Contém:** `GET`, `runtime`
  - **Usa:** `lib/config/parametros.ts`, `lib/receita-db/connection.ts`, `lib/receita-db/index.ts`

## Componentes UI & Contexto (`src/components`)
- `src/components/auditoria/drawer-detalhe.tsx` — Frontend Audit UI & Context
  - **Contém:** `DrawerDetalhe`, `handleSelecionarClassificacao`, `handleBuscarCatalogo`, `handleAplicarCodigoCatalogo`, `handleTogglePorFora`, `handleToggleDispensa` (+4)
  - **Usa:** `components/auditoria/tabela-auditoria.tsx`, `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`
- `src/components/auditoria/kpi-cards.tsx` — Frontend Audit UI & Context
  - **Contém:** `FiltroAlerta`, `KpiCards`, `KpiCardsProps`, `METADADOS_ALERTA`
  - **Usa:** `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`, `components/auditoria/tabela-auditoria.tsx`
- `src/components/auditoria/painel-lote.tsx` — Frontend Audit UI & Context
  - **Contém:** `PainelLote`, `handleExportarXlsx`
  - **Usa:** `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/tabela-auditoria.tsx`, `components/auditoria/upload-mapper.tsx`, `components/providers/auditor-context.tsx` | **Usado por:** `app/page.tsx`
- `src/components/auditoria/tabela-auditoria.tsx` — Frontend Audit UI & Context
  - **Contém:** `obterBadgeAlerta`, `TabelaAuditoria`, `compararDecimalStrings`, `ordenarPorDivergencia`, `TabelaAuditoriaProps`
  - **Usa:** `components/auditoria/kpi-cards.tsx`, `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/painel-lote.tsx`
- `src/components/auditoria/upload-mapper.tsx` — Excel Ingestor & Parse API
  - **Contém:** `UploadMapper`, `processarArquivo`, `handleDrop`, `handleFileChange`, `handleBaixarTemplate`, `handleCarregarExemplo` (+6)
  - **Usa:** `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`
- `src/components/layout/header-global.tsx` — Frontend Audit UI & Context
  - **Contém:** `HeaderGlobal`, `formatarDataCurta`, `handleAnoChange`, `handleUfChange`, `ANOS_FISCAIS`, `ABAS`
  - **Usa:** `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/parametros/painel-parametros.tsx` — Frontend Audit UI & Context
  - **Contém:** `PainelParametros`, `parseDecimalSeguro`, `handleAplicarSessao`, `handleRestaurarPadroes`, `ANOS_ORDENADOS`
  - **Usa:** `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/providers/auditor-context.tsx` — Frontend Audit UI & Context
  - **Contém:** `useAuditor`, `formatarMoedaBRL`, `formatarPct`, `AuditorProvider`, `AbaNavegacao`, `carregarStatus` (+6)
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/page.tsx`, `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/painel-lote.tsx`, `components/auditoria/tabela-auditoria.tsx`, `components/auditoria/upload-mapper.tsx`, `components/layout/header-global.tsx`, `components/parametros/painel-parametros.tsx`, `components/simulador/painel-simulador.tsx`
- `src/components/simulador/painel-simulador.tsx` — Frontend Audit UI & Context
  - **Contém:** `PainelSimulador`, `normalizarDecimalOpcional`, `normalizarDecimalObrigatorio`, `extrairSugestoesCatalogo`, `calcularTotaisCbsIbs`, `handleSelecionarSugestao` (+6)
  - **Usa:** `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`

## Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
- `src/lib/config/parametros.ts` — Receita SQLite & Export API
  - **Contém:** `getParametrosFiscais`, `getParametrosAno`, `ParametrosAnoFiscalSchema`, `UfAliquotaSchema`, `ConfiguracaoFiscalSistemaSchema`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/status/route.ts`
- `src/lib/fiscal/__tests__/motor-fiscal.test.ts` — Suíte de testes automatizados
  - **Contém:** `configSp2027`
  - **Usa:** `lib/fiscal/arredondamento.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`, `types/auditoria.ts`
- `src/lib/fiscal/arredondamento.ts` — Fiscal Engine & Batch API
  - **Contém:** `d`, `fmt2`, `arredondarValorFiscal`, `FiscalDecimal`, `arredondarAliquotaPublicada`, `fmt4` (+7)
  - **Usado por:** `app/api/auditoria/lote/route.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`
- `src/lib/fiscal/base-calculo.ts` — Fiscal Engine & Batch API
  - **Contém:** `calcularBaseUnificada`, `expurgarPrecoReferencia2026`, `calcularProjecao2026Para2027`, `ComponentesBaseUnificada`, `ParametrosProjecao2026Para2027`, `PIS_COFINS_2026_BENS_PCT` (+6)
  - **Usa:** `lib/fiscal/arredondamento.ts`, `types/auditoria.ts` | **Usado por:** `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`
- `src/lib/fiscal/calculadora.ts` — Fiscal Engine & Batch API
  - **Contém:** `auditarItem`, `auditarLote`, `obterAliquotaIcmsUf`, `criarConfigSessaoPadrao`, `resolverParametrosAno`, `avaliarElegibilidadeRedutorGov` (+12)
  - **Usa:** `lib/fiscal/arredondamento.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/memoria-calculo.ts`, `types/auditoria.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/simular/route.ts`, `lib/fiscal/index.ts`
- `src/lib/fiscal/index.ts` — Barrel de exportações públicas do módulo
  - **Usa:** `lib/fiscal/arredondamento.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/memoria-calculo.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/simular/route.ts`
- `src/lib/fiscal/memoria-calculo.ts` — Frontend Audit UI & Context
  - **Contém:** `gerarMemoriaCalculo`, `ContextoMemoriaCalculo`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`

## Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)
- `src/lib/excel/__tests__/excel.test.ts` — Suíte de testes automatizados
  - **Usa:** `lib/excel/exporter.ts`, `lib/excel/index.ts`, `lib/excel/ingestor.ts`, `lib/excel/template.ts`, `types/auditoria.ts`
- `src/lib/excel/exporter.ts` — Excel Report Exporter
  - **Contém:** `gerarRelatorioAuditoriaBuffer`, `parseDecimalSeguro`, `celulaDecimalFormatada`, `celulaPercentualFormatada`, `estilizarCabecalhoTabela`, `estilizarLinhaDados` (+6)
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `lib/excel/index.ts`
- `src/lib/excel/index.ts` — Barrel de exportações públicas do módulo
  - **Usa:** `lib/excel/exporter.ts`, `lib/excel/ingestor.ts`, `lib/excel/template.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/auditoria/lote/route.ts`, `app/api/auditoria/parse/route.ts`, `app/api/auditoria/template/route.ts`
- `src/lib/excel/ingestor.ts` — Excel Ingestor & Parse API
  - **Contém:** `inspecionarPlanilha`, `converterLinhasParaInputs`, `sanitizarNumeroDecimalString`, `detectarRecolheCbsIbsPorFora`, `detectarTipoOperacao`, `ResultadoInspecaoPlanilha` (+11)
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/auditoria/parse/route.ts`, `lib/excel/index.ts`
- `src/lib/excel/template.ts` — Excel Ingestor & Parse API
  - **Contém:** `gerarPlanilhaModeloBuffer`, `valorCelulaDecimal`, `LinhaExemploModelo`, `CABECALHOS_MODELO`, `LINHAS_EXEMPLO`
  - **Usado por:** `app/api/auditoria/template/route.ts`, `lib/excel/index.ts`
- `src/lib/receita-db/__tests__/receita-db.test.ts` — Suíte de testes automatizados
  - **Usa:** `lib/receita-db/connection.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`
- `src/lib/receita-db/connection.ts` — Receita SQLite & Export API
  - **Contém:** `getReceitaDbMetadata`, `getReceitaDb`, `globalForReceitaDb`, `DB_RELATIVE_PATH`, `METADATA_RELATIVE_PATH`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/status/route.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`
- `src/lib/receita-db/index.ts` — Barrel de exportações públicas do módulo
  - **Usa:** `lib/receita-db/connection.ts`, `lib/receita-db/queries.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/auditoria/lote/route.ts`, `app/api/catalogo/route.ts`, `app/api/simular/route.ts`, `app/api/status/route.ts`
- `src/lib/receita-db/queries.ts` — Receita SQLite & Export API
  - **Contém:** `consultarRegraFiscalPorCodigo`, `buscarCatalogoNcmNbs`, `normalizarCodigo`, `ItemCatalogoReceita`, `normalizarLc116Candidatos`, `verificarEscalaUnitariaReducao` (+12)
  - **Usa:** `lib/receita-db/connection.ts`, `types/auditoria.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/catalogo/route.ts`, `app/api/simular/route.ts`, `lib/receita-db/index.ts`

## Tipos & Contratos (`src/types`)
- `src/types/auditoria.ts` — Frontend Audit UI & Context
  - **Contém:** `ResultadoAuditoriaItem`, `InputCalculoItem`, `TipoOperacao`, `ConfigSessaoAuditoria`, `CodigoAlerta`, `ResumoKpisAuditoria` (+11)
  - **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/auditoria/lote/route.ts`, `app/api/simular/route.ts`, `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/tabela-auditoria.tsx`, `components/auditoria/upload-mapper.tsx`, `components/layout/header-global.tsx`, `components/parametros/painel-parametros.tsx`, `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`, `lib/config/parametros.ts`, `lib/excel/exporter.ts`, `lib/excel/ingestor.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/memoria-calculo.ts`, `lib/receita-db/connection.ts`, `lib/receita-db/queries.ts`

## Scripts & Config
- `next.config.ts` — Simulator API & Next Config
  - **Contém:** `nextConfig`
- `postcss.config.mjs` — PostCSS Configuration
- `scripts/build-receita-db.mjs` — Receita DB Build Script
  - **Contém:** `runGit`, `parseMigrationVersion`, `executeSqlFile`, `cleanDbFiles`, `main`, `rootDir` (+4)
- `vitest.config.ts` — Package Dependencies & Test Config
