# Graph Report - auditoria-tributos  (2026-12-16)

## Corpus Check
- 98 files · ~77,945 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .bat 1)

## Summary
- 784 nodes · 1743 edges · 59 communities (44 shown, 15 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 184 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `3858cc95`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- auditoria.ts
- calculadora.ts
- consultarRegraFiscalPorCodigo
- Package Dependencies & Test Config
- Task Implementation Reports
- reequilibrio-tcu.ts
- upload-mapper.tsx
- Tax Reform Domain & Rules
- SPEC DE DIREÇÃO DE ARTE & UI/UX — OBSIDIAN DARK
- TypeScript Compiler Configuration
- ingestor.ts
- build-index.mjs
- Project Stack & Agent Rules
- Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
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
- lote/route.ts
- 1. CORREÇÕES CRÍTICAS (PRIORIDADE MÁXIMA)
- MELHORIA-01.md
- AJUSTE DE UI/UX — PALETA COBALT BLUE + TELA DE ENTRADA ("INICIAR OPERAÇÃO")
- TASK - OTIMIZACAO.md
- Relatório Task 10 — Cockpit Obsidian Dark & Refino UI/UX
- Task Bugfix 01 — Normalização de Alíquotas Percentuais do Excel
- Task Bugfix 02 — Dicionário Único FIELD_META e Rótulos Humanos na UI
- Task Bugfix 04 — Toggle Monofásico (Art. 472, II) e Redução Setorial no Motor
- Task Bugfix 05 — Correção de Overflow no Drawer e Altura do Cockpit Home
- Task Bugfix 06 — Pré-Visualização Editável Inline no Modal De-Para
- Task Bugfix 07 — Edição Completa de Item via Drawer e Restaurar Original
- CHECKPOINT — Correções Críticas e QoL (/ponytail full)
- Task 02 — Parâmetros Fiscais 2027–2033, 27 UFs e Script `iniciar-auditor.bat`
- ReceitaDbMetadata
- Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)
- Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios
- Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas
- Task 01 — Scaffolding Next.js, Pacotes e Contratos Globais TypeScript
- base-calculo.ts
- Task 10 — Refino Fino de Interface, Contraste Dark-Blue & Animações Fluidas
- INDEX.md
- exportar/route.ts
- painel-parametros.tsx
- next
- fmt2
- parametros.ts
- queries.ts
- ArquiteturaSubagentes.md
- simular/route.ts
- Especificação Técnica
- CODEBASE_INDEX — auditor-tributos-licitacoes
- SPEC TASK 02 — Módulo Reequilíbrio IN 05/2017 (Acórdão 3.290/2026-TCU)
- vitest
- Task 09 — UI Funcional Parte 2: Simulador Rápido, Parâmetros, `page.tsx` e Validação Build/Testes

## God Nodes (most connected - your core abstractions)
1. `Componentes UI & Contexto (`src/components`)` - 58 edges
2. `useAuditor()` - 33 edges
3. `d()` - 32 edges
4. `Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)` - 30 edges
5. `fmt2()` - 26 edges
6. `ResultadoAuditoriaItem` - 24 edges
7. `auditarItem()` - 24 edges
8. `Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)` - 22 edges
9. `TipoOperacao` - 22 edges
10. `PainelConsultaRapida()` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Telas & App Router (`src/app`)` --references--> `RootLayout()`  [INFERRED]
  CODEBASE_INDEX.md → src/app/layout.tsx
- `Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)` --references--> `CampoFiscalKey`  [INFERRED]
  CODEBASE_INDEX.md → src/lib/fiscal/campos-fiscais-meta.ts
- `Especificação Técnica` --references--> `ConfiguracaoFiscalSistema`  [INFERRED]
  tasks/DONE/task-02.md → src/types/auditoria.ts
- `Decisões Aprovadas (/ponytail full)` --references--> `InputCalculoItem`  [INFERRED]
  tasks/DONE/task-bugfix-04-monofasico-reducao-motor.md → src/types/auditoria.ts
- `2. Principais Implementações` --references--> `auditarItem()`  [INFERRED]
  relatorios-tasks/relatorio-task10.md → src/lib/fiscal/calculadora.ts

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Fluxo End-to-End de Auditoria em Lote (Upload -> Motor -> API -> PainelLote)** — relatorios_tasks_relatorio_task6_excel_ingestor, relatorios_tasks_relatorio_task5_calculadora_fiscal, relatorios_tasks_relatorio_task7_api_auditoria_lote_parse, relatorios_tasks_relatorio_task8_painel_lote [EXTRACTED 1.00]
- **Pipeline de Compilação e Consulta Read-Only da Base da Receita** — relatorios_tasks_relatorio_task3_build_receita_db, relatorios_tasks_relatorio_task3_calculadora_pro_db, relatorios_tasks_relatorio_task4_receita_db_module, relatorios_tasks_relatorio_task7_api_status_catalogo [EXTRACTED 1.00]
- **2027 Legal and Regulatory Tax Basis** — specs_lc_214_2025, specs_lc_227_2026, specs_resolucao_senado_61_2026, specs_cbs_ibs_2027_rates, specs_redutor_compras_governamentais [EXTRACTED 1.00]
- **Offline Receita Federal SQLite Ingestion Pipeline** — specs_calculadora_rtc_repo, specs_flyway_route, specs_nodejs_fallback_route, specs_sqlite_receita_db [EXTRACTED 1.00]
- **2027 Tax Transition Calculation Engine** — specs_decimal_js_arithmetic, specs_cbs_ibs_2027_rates, specs_redutor_compras_governamentais, specs_reducoes_setoriais_ncm_nbs, specs_iva_na_base_icms_iss [EXTRACTED 1.00]
- **Disciplina Numérica ADR003 com decimal.js Ponta a Ponta** — relatorios_tasks_relatorio_task5_adr003_decimal_fiscal, relatorios_tasks_relatorio_task6_excel_exporter, relatorios_tasks_relatorio_task7_resumo_kpis_auditoria, relatorios_tasks_relatorio_task8_auditor_provider, relatorios_tasks_relatorio_task9_painel_simulador [INFERRED 0.95]

## Communities (59 total, 15 thin omitted)

### Community 0 - "auditoria.ts"
Cohesion: 0.05
Nodes (96): Componentes UI & Contexto (`src/components`), Telas & App Router (`src/app`), Tipos & Contratos (`src/types`), lucide-react, react, ConteudoAbas(), HomePage(), ShellAplicacao() (+88 more)

### Community 1 - "calculadora.ts"
Cohesion: 0.17
Nodes (22): POST(), arredondarAliquotaPublicada(), d(), DecimalFiscal, calcularBaseUnificada(), calcularProjecao2026Para2027(), expurgarPrecoReferencia2026(), auditarItem() (+14 more)

### Community 2 - "consultarRegraFiscalPorCodigo"
Cohesion: 0.22
Nodes (14): GET(), QueryCatalogoSchema, runtime, TipoOperacaoSchema, POST(), getReceitaDb(), buscarCatalogoNcmNbs(), buscarRegrasNbs() (+6 more)

### Community 3 - "Package Dependencies & Test Config"
Cohesion: 0.06
Nodes (40): dependencies, clsx@latest, decimal.js@latest, exceljs@latest, lucide-react@latest, react@latest, react-dom@latest, tailwind-merge@latest (+32 more)

### Community 4 - "Task Implementation Reports"
Cohesion: 0.07
Nodes (34): src/types/auditoria.ts (Contratos Globais TypeScript), next.config.ts, package.json (auditor-tributos-licitacoes), Task 01: Scaffolding Next.js e Contratos Globais, iniciar-auditor.bat, config/parametros_fiscais.json, src/lib/config/parametros.ts, Cronograma da Reforma Tributária 2027-2033 (+26 more)

### Community 5 - "reequilibrio-tcu.ts"
Cohesion: 0.09
Nodes (35): BADGE_PEDIDO, BADGE_VEREDITO, clampSliderMateriais(), obterBadgePrincipal(), PainelReequilibrioTcu(), handleColarPlanilha(), handleCopiar(), PRESETS_SERVICO (+27 more)

### Community 6 - "upload-mapper.tsx"
Cohesion: 0.10
Nodes (18): CampoMapeamentoKey, CAMPOS_BOOLEANOS, CAMPOS_MAPEAMENTO, CAMPOS_MONETARIOS, CAMPOS_PERCENTUAIS, DeParaModal(), DeParaModalProps, normalizarTextoSimNao() (+10 more)

### Community 7 - "Tax Reform Domain & Rules"
Cohesion: 0.13
Nodes (16): Painel 1: Auditoria em Lote, ReceitaFederal/calculadora-rtc-regime-regular, Alíquotas CBS/IBS e Tributos Remanescentes 2027, Tabela de Badges e Alertas de Diagnóstico, Exceções Legais ao Redutor Governamental, Rota 1: Compilação Flyway (Java 25), Lei Complementar nº 214/2025, Lei Complementar nº 227/2026 (+8 more)

### Community 8 - "SPEC DE DIREÇÃO DE ARTE & UI/UX — OBSIDIAN DARK"
Cohesion: 0.11
Nodes (18): 0. REGRAS DE SEGURANÇA E ESCOPO PARA O AGENTE, 1.1. Paleta de Superfícies e Bordas, 1.2. Cor de Destaque e Paleta Semântica Fiscal, 1.3. Tipografia (`next/font/google`), 1. SISTEMA VISUAL — TOKENS "OBSIDIAN DARK", 2. ARQUITETURA DE NAVEGAÇÃO (TOPBAR MINIMALISTA), 3.1. Enquadramento & Atmosfera, 3.2. Bloco 1 — Cabeçalho Compacto + Faixa Tributária Viva (+10 more)

### Community 9 - "TypeScript Compiler Configuration"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 10 - "ingestor.ts"
Cohesion: 0.08
Nodes (55): Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`), decimal.js, exceljs, ArquivoUploadSchema, POST(), runtime, GET(), runtime (+47 more)

### Community 11 - "build-index.mjs"
Cohesion: 0.09
Nodes (31): Scripts & Config, DEP_RELATIONS, detectStack(), EXCLUDED_DIRS, GRAPH_PATH, INTERNAL_ROOT_FILES, isInternalFile(), isTestFile() (+23 more)

### Community 12 - "Project Stack & Agent Rules"
Cohesion: 0.25
Nodes (7): Next.js experimental.agentUpgrade Workflow, generate-agent-files.js, Next.js Agent Rules, Next.js Local Docs (node_modules/next/dist/docs), Auditor Tributário de Licitações (MVP 2027), Backlog Fase 2+ (Fora do Escopo MVP), Next.js App Router Fullstack Stack

### Community 13 - "Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)"
Cohesion: 0.13
Nodes (21): Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`), FiscalDecimal, ZERO, AliquotasEfetivasCalculadas, criarConfigSessaoPadrao(), obterAliquotaIcmsUf(), ParamsCalculoCenario, ValidacaoEntradaResultado (+13 more)

### Community 24 - "lote/route.ts"
Cohesion: 0.15
Nodes (12): AnoFiscalSchema, ArquivoUploadSchema, ConfigSessaoAuditoriaSchema, EstadoRegraReceitaSchema, InputCalculoItemSchema, LinhasOverrideSchema, LoteJsonPayloadSchema, MapeamentoColunasExcelSchema (+4 more)

### Community 25 - "1. CORREÇÕES CRÍTICAS (PRIORIDADE MÁXIMA)"
Cohesion: 0.20
Nodes (9): 1.1. Bug da Alíquota em Decimal vinda do Excel (`0.18` sendo lida como `0,18%`), 1.2. Modal "Mapeamento de Colunas (De-Para)" Incompleto + Auto-Map Incorreto, 1.3. Correção de Overflow no Drawer Lateral e Altura da Home, 1. CORREÇÕES CRÍTICAS (PRIORIDADE MÁXIMA), 2.1. Edição Completa de Item (na Tabela/Drawer e na Importação), 2.2. Rótulos Humanos + Micro-Descrições Diretas em Todos os Campos, 2. MELHORIAS DE QUALIDADE DE VIDA (QoL), 3. VALIDAÇÃO OBRIGATÓRIA AO FINAL (+1 more)

### Community 26 - "MELHORIA-01.md"
Cohesion: 0.20
Nodes (9): **2\. Navegação (Topbar)**, **3\. Feature A — Consulta Rápida (`painel-consulta-rapida.tsx`)**, **4\. Feature B — Equalizador de Propostas (`painel-equalizador.tsx`)**, **5\. Critérios de Aceite**, **Contexto do Item**, **Entradas (Coluna Esquerda)**, **Estrutura de Licitantes**, **MELHORIA 01 — Consulta Rápida \+ Módulo Equalizador de Propostas** (+1 more)

### Community 27 - "AJUSTE DE UI/UX — PALETA COBALT BLUE + TELA DE ENTRADA ("INICIAR OPERAÇÃO")"
Cohesion: 0.22
Nodes (8): 1. TROCA DA COR DE ACENTO: DE ESMERALDA PARA AZUL COBALTO / ELÉTRICO, 2. NOVA TELA DE ENTRADA (LAUNCH SCREEN / PORTAL ANTES DO COCKPIT), 3. VALIDAÇÃO FINAL, AJUSTE DE UI/UX — PALETA COBALT BLUE + TELA DE ENTRADA ("INICIAR OPERAÇÃO"), Comportamento e Transição, Estrutura Visual, Preservação Semântica (O que NÃO vira azul), Tokens de Cor Atualizados

### Community 28 - "TASK - OTIMIZACAO.md"
Cohesion: 0.33
Nodes (5): Formato Obrigatório do `CODEBASE_INDEX.md`, Objetivo, PASSO 1 — INSPEÇÃO SEGURA (SEM ESTOURAR CONTEXTO), PASSO 2 — CRIAR SCRIPT COMPILADOR DETERMINÍSTICO (ZERO LLM), Regras de Filtragem (Crítico para manter o arquivo curto)

### Community 29 - "Relatório Task 10 — Cockpit Obsidian Dark & Refino UI/UX"
Cohesion: 0.40
Nodes (4): 1. Decisões Consolidadas no `/grill-me`, 2. Principais Implementações, 3. Verificação, Relatório Task 10 — Cockpit Obsidian Dark & Refino UI/UX

### Community 30 - "Task Bugfix 01 — Normalização de Alíquotas Percentuais do Excel"
Cohesion: 0.40
Nodes (4): Arquivos-Alvo, Decisões Aprovadas (/grill-me + Ajuste do Usuário + /ponytail full), Objetivo, Task Bugfix 01 — Normalização de Alíquotas Percentuais do Excel

### Community 31 - "Task Bugfix 02 — Dicionário Único FIELD_META e Rótulos Humanos na UI"
Cohesion: 0.40
Nodes (4): Arquivos-Alvo, Decisões Aprovadas (/grill-me + /ponytail full), Objetivo, Task Bugfix 02 — Dicionário Único FIELD_META e Rótulos Humanos na UI

### Community 32 - "Task Bugfix 04 — Toggle Monofásico (Art. 472, II) e Redução Setorial no Motor"
Cohesion: 0.40
Nodes (4): Arquivos-Alvo, Decisões Aprovadas (/ponytail full), Objetivo, Task Bugfix 04 — Toggle Monofásico (Art. 472, II) e Redução Setorial no Motor

### Community 33 - "Task Bugfix 05 — Correção de Overflow no Drawer e Altura do Cockpit Home"
Cohesion: 0.40
Nodes (4): Arquivos-Alvo, Decisões Aprovadas (/ponytail full), Objetivo, Task Bugfix 05 — Correção de Overflow no Drawer e Altura do Cockpit Home

### Community 34 - "Task Bugfix 06 — Pré-Visualização Editável Inline no Modal De-Para"
Cohesion: 0.40
Nodes (4): Arquivos-Alvo, Decisões Aprovadas (/grill-me + /ponytail full), Objetivo, Task Bugfix 06 — Pré-Visualização Editável Inline no Modal De-Para

### Community 35 - "Task Bugfix 07 — Edição Completa de Item via Drawer e Restaurar Original"
Cohesion: 0.40
Nodes (4): Arquivos-Alvo, Decisões Aprovadas (/grill-me + /ponytail full), Objetivo, Task Bugfix 07 — Edição Completa de Item via Drawer e Restaurar Original

### Community 36 - "CHECKPOINT — Correções Críticas e QoL (/ponytail full)"
Cohesion: 0.50
Nodes (3): CHECKPOINT — Correções Críticas e QoL (/ponytail full), Decisões Vigentes, Progresso das Tasks Atômicas

### Community 37 - "Task 02 — Parâmetros Fiscais 2027–2033, 27 UFs e Script `iniciar-auditor.bat`"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 02 — Parâmetros Fiscais 2027–2033, 27 UFs e Script `iniciar-auditor.bat`

### Community 38 - "ReceitaDbMetadata"
Cohesion: 0.20
Nodes (9): StatusApiResponse, ConfiguracaoFiscalSistema, ReceitaDbMetadata, Critérios de Aceite, Especificação Técnica, Task 03 — Compilador da Base SQLite Oficial da Receita Federal, Critérios de Aceite, Especificação Técnica (+1 more)

### Community 39 - "Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)

### Community 40 - "Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios

### Community 41 - "Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas

### Community 43 - "base-calculo.ts"
Cohesion: 0.12
Nodes (17): CEM, EntradaDecimal, sanitizarStringNumerica(), ADR-0003, UM, AVISO_NAO_CUMULATIVIDADE_2026_2027, CBS_REF_2027_PCT, ComponentesBaseUnificada (+9 more)

### Community 46 - "exportar/route.ts"
Cohesion: 0.12
Nodes (16): zod@latest, zod, AnoFiscalSchema, CodigoAlertaSchema, ConfigSessaoAuditoriaSchema, DemonstrativoCompraGovSchema, EstadoRegraReceitaSchema, ExportarPayloadSchema (+8 more)

### Community 47 - "painel-parametros.tsx"
Cohesion: 0.33
Nodes (5): ANOS_ORDENADOS, handleAplicarSessao(), parseDecimalSeguro(), NOME_OPERADOR_PADRAO, AnoFiscal

### Community 48 - "next"
Cohesion: 0.20
Nodes (7): nextConfig, next@latest, next, geistMono, geistSans, metadata, RootLayout()

### Community 49 - "fmt2"
Cohesion: 0.24
Nodes (14): arredondarValorFiscal(), fmt2(), fmt4(), calcularCenario(), auditarPedido(), calcularReequilibrioTcu(), montarCenario(), **Ranking e Processamento (`equalizador.ts`)** (+6 more)

### Community 50 - "parametros.ts"
Cohesion: 0.25
Nodes (9): POST(), GET(), runtime, ConfiguracaoFiscalSistemaSchema, getParametrosAno(), getParametrosFiscais(), ParametrosAnoFiscalSchema, UfAliquotaSchema (+1 more)

### Community 51 - "queries.ts"
Cohesion: 0.27
Nodes (10): buscarFundamentacaoClassificacao(), buscarReducoesClassificacao(), consolidarOpcoes(), formatarAnexo(), formatarPercentualReducao(), OPCAO_PADRAO_SINTETICA, RawFundamentacaoRow, RawReducaoRow (+2 more)

### Community 52 - "ArquiteturaSubagentes.md"
Cohesion: 0.18
Nodes (10): **1\. Visão Geral da Arquitetura (Fluxo de 4 Fases)**, **2\. Arquivo 1 — `.agents/agents/scout.md` (Explorador de Contexto)**, **3\. Arquivo 2 — `.agents/agents/qa-runner.md` (Isolador de Logs de Testes, Build e Mapa)**, **4\. Arquivo 3 — `.agents/agents/fiscal-reviewer.md` (Revisor Ponytail & Guardião Fiscal)**, **5\. Bloco Único para o `AGENTS.md` (Fonte Única da Verdade)**, **6\. Prompt Pronto de Instalação no Antigravity (1 Tiro — Zero Risco)**, **7\. Como Acionar na Próxima Melhoria (Reequilíbrio IN 05/2017 · TCU)**, **Decisões de Engenharia Específicas do Antigravity** (+2 more)

### Community 53 - "simular/route.ts"
Cohesion: 0.20
Nodes (9): AnoFiscalSchema, ConfigSessaoAuditoriaSchema, EstadoRegraReceitaSchema, InputCalculoItemSchema, OpcaoClassificacaoFiscalSchema, ParametrosAnoFiscalSchema, runtime, SimularPayloadSchema (+1 more)

### Community 54 - "Especificação Técnica"
Cohesion: 0.40
Nodes (9): ContextoMemoriaCalculo, CodigoAlerta, ConfigSessaoAuditoria, EstadoRegraReceita, ParametrosAnoFiscal, Projecao2026Para2027, ResultadoCenarioCalculo, UfAliquota (+1 more)

### Community 55 - "CODEBASE_INDEX — auditor-tributos-licitacoes"
Cohesion: 0.40
Nodes (4): CODEBASE_INDEX — auditor-tributos-licitacoes, Hubs Críticos, Rotas de API (`src/app/api`), resolverRegraItem()

### Community 56 - "SPEC TASK 02 — Módulo Reequilíbrio IN 05/2017 (Acórdão 3.290/2026-TCU)"
Cohesion: 0.50
Nodes (3): 1. Mapa Cirúrgico (Apenas 3 Criados + 4 Edições Mínimas), 3. Interface (`src/components/modulos/painel-reequilibrio-tcu.tsx`), SPEC TASK 02 — Módulo Reequilíbrio IN 05/2017 (Acórdão 3.290/2026-TCU)

## Knowledge Gaps
- **32 isolated node(s):** `ADR-0003`, `ADR-0003`, `ADR-0003`, `ADR-0003`, `generate-agent-files.js` (+27 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 343 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **15 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Componentes UI & Contexto (`src/components`)` connect `auditoria.ts` to `painel-parametros.tsx`, `upload-mapper.tsx`, `CODEBASE_INDEX — auditor-tributos-licitacoes`?**
  _High betweenness centrality (0.038) - this node is a cross-community bridge._
- **Are the 57 inferred relationships involving `Componentes UI & Contexto (`src/components`)` (e.g. with `DrawerDetalhe()` and `handleAplicarCodigoCatalogo()`) actually correct?**
  _`Componentes UI & Contexto (`src/components`)` has 57 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0003`, `ADR-0003`, `ADR-0003` to the rest of the system?**
  _32 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `auditoria.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05077492482072635 - nodes in this community are weakly interconnected._
- **Why does `decimal.js` connect `ingestor.ts` to `auditoria.ts`, `Package Dependencies & Test Config`, `upload-mapper.tsx`, `base-calculo.ts`, `painel-parametros.tsx`, `queries.ts`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `d()` (e.g. with `Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)` and `**Ranking e Processamento (`equalizador.ts`)**`) actually correct?**
  _`d()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **Should `Package Dependencies & Test Config` be split into smaller, more focused modules?**
  _Cohesion score 0.06219512195121951 - nodes in this community are weakly interconnected._