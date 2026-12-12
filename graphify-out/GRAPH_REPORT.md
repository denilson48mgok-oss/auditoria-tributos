# Graph Report - auditoria-tributos  (2026-12-12)

## Corpus Check
- Corpus is ~41,484 words - fits in a single context window. You may not need a graph.

## Summary
- 486 nodes · 992 edges · 24 communities (14 shown, 10 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 8 edges (avg confidence: 0.9)
- Token cost: 0 input · 0 output

## Community Hubs (Navigation)
- Frontend Audit UI & Context
- Fiscal Engine & Batch API
- Receita SQLite & Export API
- Package Dependencies & Test Config
- Task Implementation Reports
- Excel Ingestor & Parse API
- Task Roadmap & Specifications
- Tax Reform Domain & Rules
- Simulator API & Next Config
- TypeScript Compiler Configuration
- Excel Report Exporter
- Receita DB Build Script
- Project Stack & Agent Rules
- Upload & Column Mapper UI
- PostCSS Configuration
- System Fiscal Parameters
- Task 2 Report Summary
- Task 3 Report Summary
- Task 4 Report Summary
- Task 5 Report Summary
- Task 6 Report Summary
- Task 7 Report Summary
- Task 8 Report Summary
- Task 9 Report Summary

## God Nodes (most connected - your core abstractions)
1. `auditarItem()` - 20 edges
2. `useAuditor()` - 19 edges
3. `d()` - 17 edges
4. `ResultadoAuditoriaItem` - 16 edges
5. `compilerOptions` - 16 edges
6. `consultarRegraFiscalPorCodigo()` - 15 edges
7. `DrawerDetalhe()` - 14 edges
8. `PainelSimulador()` - 14 edges
9. `decimal.js` - 13 edges
10. `react` - 13 edges

## Surprising Connections (you probably didn't know these)
- `iniciar-auditor.bat` --calls--> `scripts/build-receita-db.mjs`  [INFERRED]
  relatorios-tasks/relatorio-task2.md → relatorios-tasks/relatorio-task3.md
- `src/lib/excel/ingestor.ts (inspecionarPlanilha, converterLinhasParaInputs)` --semantically_similar_to--> `ADR003 / DecimalFiscal (decimal.js, precision 34, ROUND_HALF_EVEN)`  [INFERRED] [semantically similar]
  relatorios-tasks/relatorio-task6.md → relatorios-tasks/relatorio-task5.md
- `Política de Arredondamento ADR003 (Decimal 34 dígitos, ROUND_HALF_EVEN)` --semantically_similar_to--> `Sanitização Numérica PT-BR em String/Decimal sem parseFloat`  [INFERRED] [semantically similar]
  tasks/task-05.md → tasks/task-06.md
- `Engenharia Reversa de Preço Proposto` --semantically_similar_to--> `Parâmetro de Pesquisa de Preços (2026 -> 2027)`  [INFERRED] [semantically similar]
  tasks/task-05.md → tasks/task-09.md
- `POST()` --calls--> `gerarRelatorioAuditoriaBuffer()`  [EXTRACTED]
  src/app/api/auditoria/exportar/route.ts → src/lib/excel/exporter.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **2027 Tax Transition Calculation Engine** — specs_decimal_js_arithmetic, specs_cbs_ibs_2027_rates, specs_redutor_compras_governamentais, specs_reducoes_setoriais_ncm_nbs, specs_iva_na_base_icms_iss [EXTRACTED 1.00]
- **2027 Legal and Regulatory Tax Basis** — specs_lc_214_2025, specs_lc_227_2026, specs_resolucao_senado_61_2026, specs_cbs_ibs_2027_rates, specs_redutor_compras_governamentais [EXTRACTED 1.00]
- **Offline Receita Federal SQLite Ingestion Pipeline** — specs_calculadora_rtc_repo, specs_flyway_route, specs_nodejs_fallback_route, specs_sqlite_receita_db [EXTRACTED 1.00]
- **Pipeline de Compilação e Consulta Read-Only da Base da Receita** — relatorios_tasks_relatorio_task3_build_receita_db, relatorios_tasks_relatorio_task3_calculadora_pro_db, relatorios_tasks_relatorio_task4_receita_db_module, relatorios_tasks_relatorio_task7_api_status_catalogo [EXTRACTED 1.00]
- **Fluxo End-to-End de Auditoria em Lote (Upload -> Motor -> API -> PainelLote)** — relatorios_tasks_relatorio_task6_excel_ingestor, relatorios_tasks_relatorio_task5_calculadora_fiscal, relatorios_tasks_relatorio_task7_api_auditoria_lote_parse, relatorios_tasks_relatorio_task8_painel_lote [EXTRACTED 1.00]
- **Disciplina Numérica ADR003 com decimal.js Ponta a Ponta** — relatorios_tasks_relatorio_task5_adr003_decimal_fiscal, relatorios_tasks_relatorio_task6_excel_exporter, relatorios_tasks_relatorio_task7_resumo_kpis_auditoria, relatorios_tasks_relatorio_task8_auditor_provider, relatorios_tasks_relatorio_task9_painel_simulador [INFERRED 0.95]
- **Pipeline de Dados Oficiais da Receita Federal** — tasks_task_03_compilador_sqlite_receita, tasks_task_03_calculadora_pro_db, tasks_task_04_modulo_consulta_receita_db, tasks_task_07_rotas_api_nextjs [EXTRACTED 1.00]
- **Núcleo de Cálculo Fiscal ADR003 e Planilhas** — tasks_task_01_contratos_auditoria_ts, tasks_task_02_parametros_fiscais_2027_2033, tasks_task_05_motor_fiscal_adr003, tasks_task_06_processamento_excel_csv [EXTRACTED 1.00]
- **Camada de Interface do Auditor Tributário** — tasks_task_08_ui_header_painel_lote, tasks_task_09_ui_simulador_parametros, tasks_task_10_refino_ui_dark_blue [EXTRACTED 1.00]

## Communities (24 total, 10 thin omitted)

### Community 0 - "Frontend Audit UI & Context"
Cohesion: 0.06
Nodes (64): decimal.js, react, ConteudoAbas(), HomePage(), DrawerDetalhe(), DrawerDetalheProps, ItemCatalogoReceita, FiltroAlerta (+56 more)

### Community 1 - "Fiscal Engine & Batch API"
Cohesion: 0.07
Nodes (62): AnoFiscalSchema, ArquivoUploadSchema, ConfigSessaoAuditoriaSchema, EstadoRegraReceitaSchema, InputCalculoItemSchema, LoteJsonPayloadSchema, MapeamentoColunasExcelSchema, OpcaoClassificacaoFiscalSchema (+54 more)

### Community 2 - "Receita SQLite & Export API"
Cohesion: 0.06
Nodes (51): zod@latest, zod, AnoFiscalSchema, CodigoAlertaSchema, ConfigSessaoAuditoriaSchema, DemonstrativoCompraGovSchema, EstadoRegraReceitaSchema, ExportarPayloadSchema (+43 more)

### Community 3 - "Package Dependencies & Test Config"
Cohesion: 0.06
Nodes (39): dependencies, clsx@latest, decimal.js@latest, lucide-react@latest, react@latest, react-dom@latest, tailwind-merge@latest, @tanstack/react-table@latest (+31 more)

### Community 4 - "Task Implementation Reports"
Cohesion: 0.07
Nodes (34): src/types/auditoria.ts (Contratos Globais TypeScript), next.config.ts, package.json (auditor-tributos-licitacoes), Task 01: Scaffolding Next.js e Contratos Globais, iniciar-auditor.bat, config/parametros_fiscais.json, src/lib/config/parametros.ts, Cronograma da Reforma Tributária 2027-2033 (+26 more)

### Community 5 - "Excel Ingestor & Parse API"
Cohesion: 0.11
Nodes (31): exceljs@latest, exceljs, ArquivoUploadSchema, POST(), runtime, GET(), runtime, ParseResponse (+23 more)

### Community 6 - "Task Roadmap & Specifications"
Cohesion: 0.11
Nodes (24): Auditor Tributário de Licitações (MVP 2027), Índice de Tasks (01 a 10), Contratos Globais TypeScript (src/types/auditoria.ts), Task 01: Scaffolding Next.js e Contratos TypeScript, Cronograma de Transição CBS/IBS e ICMS/ISS (2027-2033), Script de Inicialização Windows (iniciar-auditor.bat), Task 02: Parâmetros Fiscais 2027-2033 e 27 UFs, Banco SQLite calculadora-pro.db e metadata.json (+16 more)

### Community 7 - "Tax Reform Domain & Rules"
Cohesion: 0.13
Nodes (16): Painel 1: Auditoria em Lote, ReceitaFederal/calculadora-rtc-regime-regular, Alíquotas CBS/IBS e Tributos Remanescentes 2027, Tabela de Badges e Alertas de Diagnóstico, Exceções Legais ao Redutor Governamental, Rota 1: Compilação Flyway (Java 25), Lei Complementar nº 214/2025, Lei Complementar nº 227/2026 (+8 more)

### Community 8 - "Simulator API & Next Config"
Cohesion: 0.11
Nodes (14): nextConfig, next@latest, next, AnoFiscalSchema, ConfigSessaoAuditoriaSchema, EstadoRegraReceitaSchema, InputCalculoItemSchema, OpcaoClassificacaoFiscalSchema (+6 more)

### Community 9 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 10 - "Excel Report Exporter"
Cohesion: 0.44
Nodes (12): aplicarLargurasColunas(), celulaDecimalFormatada(), celulaPercentualFormatada(), construirAbaAuditoria(), construirAbaCenarioAlternativo(), construirAbaMemoriaCalculo(), estilizarCabecalhoTabela(), estilizarLinhaDados() (+4 more)

### Community 11 - "Receita DB Build Script"
Cohesion: 0.23
Nodes (10): cleanDbFiles(), dataDir, dbPath, executeSqlFile(), main(), metadataPath, parseMigrationVersion(), rootDir (+2 more)

### Community 12 - "Project Stack & Agent Rules"
Cohesion: 0.25
Nodes (7): Next.js experimental.agentUpgrade Workflow, generate-agent-files.js, Next.js Agent Rules, Next.js Local Docs (node_modules/next/dist/docs), Auditor Tributário de Licitações (MVP 2027), Backlog Fase 2+ (Fora do Escopo MVP), Next.js App Router Fullstack Stack

### Community 13 - "Upload & Column Mapper UI"
Cohesion: 0.32
Nodes (4): UploadMapper(), handleDrop(), handleFileChange(), processarArquivo()

## Knowledge Gaps
- **39 isolated node(s):** `ADR-0003`, `ADR-0003`, `ADR-0003`, `ADR-0003`, `Next.js Local Docs (node_modules/next/dist/docs)` (+34 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 190 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `decimal.js` connect `Frontend Audit UI & Context` to `Fiscal Engine & Batch API`, `Receita SQLite & Export API`, `Package Dependencies & Test Config`, `Excel Ingestor & Parse API`, `Excel Report Exporter`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **What connects `ADR-0003`, `ADR-0003`, `ADR-0003` to the rest of the system?**
  _39 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Frontend Audit UI & Context` be split into smaller, more focused modules?**
  _Cohesion score 0.05750350631136045 - nodes in this community are weakly interconnected._
- **Why does `next` connect `Simulator API & Next Config` to `Fiscal Engine & Batch API`, `Receita SQLite & Export API`, `Package Dependencies & Test Config`, `Excel Ingestor & Parse API`?**
  _High betweenness centrality (0.037) - this node is a cross-community bridge._
- **Should `Fiscal Engine & Batch API` be split into smaller, more focused modules?**
  _Cohesion score 0.06777493606138107 - nodes in this community are weakly interconnected._
- **Why does `react` connect `Frontend Audit UI & Context` to `Simulator API & Next Config`, `Package Dependencies & Test Config`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `Receita SQLite & Export API` be split into smaller, more focused modules?**
  _Cohesion score 0.05605499735589635 - nodes in this community are weakly interconnected._