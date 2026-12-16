# Graph Report - auditoria-tributos  (2026-12-16)

## Corpus Check
- 100 files · ~81,327 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .bat 1)

## Summary
- 795 nodes · 1788 edges · 58 communities (45 shown, 13 thin omitted)
- Extraction: 89% EXTRACTED · 11% INFERRED · 0% AMBIGUOUS · INFERRED: 196 edges (avg confidence: 0.95)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `5271142d`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- painel-consulta-rapida.tsx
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
- painel-equalizador.tsx
- Task Bugfix 05 — Correção de Overflow no Drawer e Altura do Cockpit Home
- Task Bugfix 06 — Pré-Visualização Editável Inline no Modal De-Para
- Task Bugfix 07 — Edição Completa de Item via Drawer e Restaurar Original
- CHECKPOINT — Correções Críticas e QoL (/ponytail full)
- useAuditor
- auditoria.ts
- Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)
- Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios
- Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas
- Componentes UI & Contexto (`src/components`)
- base-calculo.ts
- Task 10 — Refino Fino de Interface, Contraste Dark-Blue & Animações Fluidas
- INDEX.md
- exportar/route.ts
- page.tsx
- next
- fmt2
- parametros.ts
- queries.ts
- ArquiteturaSubagentes.md
- simular/route.ts
- tela-inicial.tsx
- PainelEqualizador
- guia-tela.tsx
- Task 09 — UI Funcional Parte 2: Simulador Rápido, Parâmetros, `page.tsx` e Validação Build/Testes

## God Nodes (most connected - your core abstractions)
1. `Componentes UI & Contexto (`src/components`)` - 64 edges
2. `Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)` - 36 edges
3. `useAuditor()` - 33 edges
4. `d()` - 32 edges
5. `fmt2()` - 26 edges
6. `ResultadoAuditoriaItem` - 24 edges
7. `auditarItem()` - 24 edges
8. `PainelConsultaRapida()` - 22 edges
9. `Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)` - 22 edges
10. `TipoOperacao` - 22 edges

## Surprising Connections (you probably didn't know these)
- `Componentes UI & Contexto (`src/components`)` --references--> `handleAdicionarFornecedor()`  [INFERRED]
  CODEBASE_INDEX.md → src/components/modulos/painel-equalizador.tsx
- `Telas & App Router (`src/app`)` --references--> `RootLayout()`  [INFERRED]
  CODEBASE_INDEX.md → src/app/layout.tsx
- `Componentes UI & Contexto (`src/components`)` --references--> `KpiCardsProps`  [INFERRED]
  CODEBASE_INDEX.md → src/components/auditoria/kpi-cards.tsx
- `Componentes UI & Contexto (`src/components`)` --references--> `salvarOperador()`  [INFERRED]
  CODEBASE_INDEX.md → src/components/cockpit/tela-entrada.tsx
- `Componentes UI & Contexto (`src/components`)` --references--> `handleToggleIvaNaBase()`  [INFERRED]
  CODEBASE_INDEX.md → src/components/cockpit/tela-inicial.tsx

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Fluxo End-to-End de Auditoria em Lote (Upload -> Motor -> API -> PainelLote)** — relatorios_tasks_relatorio_task6_excel_ingestor, relatorios_tasks_relatorio_task5_calculadora_fiscal, relatorios_tasks_relatorio_task7_api_auditoria_lote_parse, relatorios_tasks_relatorio_task8_painel_lote [EXTRACTED 1.00]
- **Pipeline de Compilação e Consulta Read-Only da Base da Receita** — relatorios_tasks_relatorio_task3_build_receita_db, relatorios_tasks_relatorio_task3_calculadora_pro_db, relatorios_tasks_relatorio_task4_receita_db_module, relatorios_tasks_relatorio_task7_api_status_catalogo [EXTRACTED 1.00]
- **2027 Legal and Regulatory Tax Basis** — specs_lc_214_2025, specs_lc_227_2026, specs_resolucao_senado_61_2026, specs_cbs_ibs_2027_rates, specs_redutor_compras_governamentais [EXTRACTED 1.00]
- **Offline Receita Federal SQLite Ingestion Pipeline** — specs_calculadora_rtc_repo, specs_flyway_route, specs_nodejs_fallback_route, specs_sqlite_receita_db [EXTRACTED 1.00]
- **2027 Tax Transition Calculation Engine** — specs_decimal_js_arithmetic, specs_cbs_ibs_2027_rates, specs_redutor_compras_governamentais, specs_reducoes_setoriais_ncm_nbs, specs_iva_na_base_icms_iss [EXTRACTED 1.00]
- **Disciplina Numérica ADR003 com decimal.js Ponta a Ponta** — relatorios_tasks_relatorio_task5_adr003_decimal_fiscal, relatorios_tasks_relatorio_task6_excel_exporter, relatorios_tasks_relatorio_task7_resumo_kpis_auditoria, relatorios_tasks_relatorio_task8_auditor_provider, relatorios_tasks_relatorio_task9_painel_simulador [INFERRED 0.95]

## Communities (58 total, 13 thin omitted)

### Community 0 - "painel-consulta-rapida.tsx"
Cohesion: 0.16
Nodes (14): gerarJustificativaChatPregao(), ModoConsulta, normalizarDecimalPositivo(), PainelConsultaRapida(), handleCopiarChat(), formatarMoedaBRL(), formatarPct(), calcularTotaisCbsIbs() (+6 more)

### Community 1 - "calculadora.ts"
Cohesion: 0.16
Nodes (26): Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`), POST(), arredondarAliquotaPublicada(), d(), DecimalFiscal, AVISO_NAO_CUMULATIVIDADE_2026_2027, calcularBaseUnificada(), calcularProjecao2026Para2027() (+18 more)

### Community 2 - "consultarRegraFiscalPorCodigo"
Cohesion: 0.24
Nodes (13): GET(), QueryCatalogoSchema, runtime, TipoOperacaoSchema, POST(), getReceitaDb(), buscarCatalogoNcmNbs(), buscarRegrasNbs() (+5 more)

### Community 3 - "Package Dependencies & Test Config"
Cohesion: 0.06
Nodes (41): dependencies, clsx@latest, decimal.js@latest, exceljs@latest, lucide-react@latest, react@latest, react-dom@latest, tailwind-merge@latest (+33 more)

### Community 4 - "Task Implementation Reports"
Cohesion: 0.07
Nodes (34): src/types/auditoria.ts (Contratos Globais TypeScript), next.config.ts, package.json (auditor-tributos-licitacoes), Task 01: Scaffolding Next.js e Contratos Globais, iniciar-auditor.bat, config/parametros_fiscais.json, src/lib/config/parametros.ts, Cronograma da Reforma Tributária 2027-2033 (+26 more)

### Community 5 - "reequilibrio-tcu.ts"
Cohesion: 0.08
Nodes (39): BADGE_PEDIDO, BADGE_VEREDITO, clampSliderMateriais(), obterBadgePrincipal(), PainelReequilibrioTcu(), handleAplicarTotaisManuais(), handleColarPlanilha(), handleCopiar() (+31 more)

### Community 6 - "upload-mapper.tsx"
Cohesion: 0.12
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
Nodes (54): Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`), exceljs, ArquivoUploadSchema, POST(), runtime, GET(), runtime, aplicarLargurasColunas() (+46 more)

### Community 11 - "build-index.mjs"
Cohesion: 0.09
Nodes (30): CODEBASE_INDEX — auditor-tributos-licitacoes, Hubs Críticos, Scripts & Config, DEP_RELATIONS, detectStack(), EXCLUDED_DIRS, GRAPH_PATH, INTERNAL_ROOT_FILES (+22 more)

### Community 12 - "Project Stack & Agent Rules"
Cohesion: 0.25
Nodes (7): Next.js experimental.agentUpgrade Workflow, generate-agent-files.js, Next.js Agent Rules, Next.js Local Docs (node_modules/next/dist/docs), Auditor Tributário de Licitações (MVP 2027), Backlog Fase 2+ (Fora do Escopo MVP), Next.js App Router Fullstack Stack

### Community 13 - "Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)"
Cohesion: 0.18
Nodes (13): FiscalDecimal, ZERO, AliquotasEfetivasCalculadas, ParamsCalculoCenario, ValidacaoEntradaResultado, AlertaViradaRedutor, ContextoAtaEqualizador, formatarMoedaBrDec() (+5 more)

### Community 24 - "lote/route.ts"
Cohesion: 0.13
Nodes (14): Rotas de API (`src/app/api`), AnoFiscalSchema, ArquivoUploadSchema, ConfigSessaoAuditoriaSchema, EstadoRegraReceitaSchema, InputCalculoItemSchema, LinhasOverrideSchema, LoteJsonPayloadSchema (+6 more)

### Community 25 - "1. CORREÇÕES CRÍTICAS (PRIORIDADE MÁXIMA)"
Cohesion: 0.20
Nodes (9): 1.1. Bug da Alíquota em Decimal vinda do Excel (`0.18` sendo lida como `0,18%`), 1.2. Modal "Mapeamento de Colunas (De-Para)" Incompleto + Auto-Map Incorreto, 1.3. Correção de Overflow no Drawer Lateral e Altura da Home, 1. CORREÇÕES CRÍTICAS (PRIORIDADE MÁXIMA), 2.1. Edição Completa de Item (na Tabela/Drawer e na Importação), 2.2. Rótulos Humanos + Micro-Descrições Diretas em Todos os Campos, 2. MELHORIAS DE QUALIDADE DE VIDA (QoL), 3. VALIDAÇÃO OBRIGATÓRIA AO FINAL (+1 more)

### Community 26 - "MELHORIA-01.md"
Cohesion: 0.12
Nodes (14): AbaNavegacao, **1\. Mapa Cirúrgico de Arquivos**, **2\. Navegação (Topbar)**, **3\. Feature A — Consulta Rápida (`painel-consulta-rapida.tsx`)**, **4\. Feature B — Equalizador de Propostas (`painel-equalizador.tsx`)**, **5\. Critérios de Aceite**, **Contexto do Item**, **Entradas (Coluna Esquerda)** (+6 more)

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

### Community 32 - "painel-equalizador.tsx"
Cohesion: 0.20
Nodes (14): ItemCatalogoReceita, CatalogoRadarResultado, ANOS_COMANDO, CatalogoComRegra, CommandItem, FornecedorCardState, ModoValorFornecedor, CatalogoItemSugestao (+6 more)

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

### Community 37 - "useAuditor"
Cohesion: 0.25
Nodes (12): react, FiltroAlerta, FILTROS_BADGE, KpiCards(), KpiCardsProps, PainelLote(), compararDecimalStrings(), TabelaAuditoria() (+4 more)

### Community 38 - "auditoria.ts"
Cohesion: 0.06
Nodes (50): Tipos & Contratos (`src/types`), DrawerDetalheProps, LOTE_TESTE_12_CENARIOS, LoteResponse, AuditorContext, AuditorContextValue, AuditorProvider(), CONFIG_SESSAO_INICIAL (+42 more)

### Community 39 - "Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)

### Community 40 - "Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios

### Community 41 - "Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas"
Cohesion: 0.50
Nodes (3): Critérios de Aceite, Especificação Técnica, Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas

### Community 42 - "Componentes UI & Contexto (`src/components`)"
Cohesion: 0.18
Nodes (13): Componentes UI & Contexto (`src/components`), DrawerDetalhe(), handleAplicarCodigoCatalogo(), handleBuscarCatalogo(), handleSalvarEdicaoCompleta(), handleSelecionarClassificacao(), handleTogglePorFora(), limparNumeroInput() (+5 more)

### Community 43 - "base-calculo.ts"
Cohesion: 0.17
Nodes (14): CEM, EntradaDecimal, sanitizarStringNumerica(), ADR-0003, UM, CBS_REF_2027_PCT, ComponentesBaseUnificada, IBS_MUN_REF_2027_PCT (+6 more)

### Community 46 - "exportar/route.ts"
Cohesion: 0.12
Nodes (16): zod@latest, zod, AnoFiscalSchema, CodigoAlertaSchema, ConfigSessaoAuditoriaSchema, DemonstrativoCompraGovSchema, EstadoRegraReceitaSchema, ExportarPayloadSchema (+8 more)

### Community 47 - "page.tsx"
Cohesion: 0.14
Nodes (20): Telas & App Router (`src/app`), decimal.js, lucide-react, ConteudoAbas(), HomePage(), ShellAplicacao(), TelaEntrada(), salvarOperador() (+12 more)

### Community 48 - "next"
Cohesion: 0.33
Nodes (4): geistMono, geistSans, metadata, RootLayout()

### Community 49 - "fmt2"
Cohesion: 0.25
Nodes (14): arredondarValorFiscal(), fmt2(), fmt4(), calcularCenario(), equalizarPropostas(), auditarPedido(), calcularReequilibrioTcu(), montarCenario() (+6 more)

### Community 50 - "parametros.ts"
Cohesion: 0.15
Nodes (12): POST(), GET(), runtime, ConfiguracaoFiscalSistemaSchema, getParametrosAno(), getParametrosFiscais(), ParametrosAnoFiscalSchema, UfAliquotaSchema (+4 more)

### Community 51 - "queries.ts"
Cohesion: 0.24
Nodes (11): buscarFundamentacaoClassificacao(), buscarReducoesClassificacao(), consolidarOpcoes(), formatarAnexo(), formatarPercentualReducao(), ItemCatalogoReceita, OPCAO_PADRAO_SINTETICA, RawFundamentacaoRow (+3 more)

### Community 52 - "ArquiteturaSubagentes.md"
Cohesion: 0.18
Nodes (10): **1\. Visão Geral da Arquitetura (Fluxo de 4 Fases)**, **2\. Arquivo 1 — `.agents/agents/scout.md` (Explorador de Contexto)**, **3\. Arquivo 2 — `.agents/agents/qa-runner.md` (Isolador de Logs de Testes, Build e Mapa)**, **4\. Arquivo 3 — `.agents/agents/fiscal-reviewer.md` (Revisor Ponytail & Guardião Fiscal)**, **5\. Bloco Único para o `AGENTS.md` (Fonte Única da Verdade)**, **6\. Prompt Pronto de Instalação no Antigravity (1 Tiro — Zero Risco)**, **7\. Como Acionar na Próxima Melhoria (Reequilíbrio IN 05/2017 · TCU)**, **Decisões de Engenharia Específicas do Antigravity** (+2 more)

### Community 53 - "simular/route.ts"
Cohesion: 0.14
Nodes (12): nextConfig, next@latest, next, AnoFiscalSchema, ConfigSessaoAuditoriaSchema, EstadoRegraReceitaSchema, InputCalculoItemSchema, OpcaoClassificacaoFiscalSchema (+4 more)

### Community 54 - "tela-inicial.tsx"
Cohesion: 0.19
Nodes (7): usePlanilhaUpload(), CHIPS_RADAR, parseValorMonetario(), TelaInicial(), handleToggleIvaNaBase(), classificarRegraReceita(), formatarCodigoCatalogo()

### Community 55 - "PainelEqualizador"
Cohesion: 0.22
Nodes (4): criarFornecedoresIniciais(), normalizarDecimalPositivo(), PainelEqualizador(), handleAdicionarFornecedor()

### Community 56 - "guia-tela.tsx"
Cohesion: 0.38
Nodes (5): PosicaoPopover, GUIAS_AJUDA, GuiaTelaConteudo, TelaAjudaId, TermoDicionario

## Knowledge Gaps
- **32 isolated node(s):** `ADR-0003`, `ADR-0003`, `ADR-0003`, `ADR-0003`, `generate-agent-files.js` (+27 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 346 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Componentes UI & Contexto (`src/components`)` connect `Componentes UI & Contexto (`src/components`)` to `painel-equalizador.tsx`, `painel-consulta-rapida.tsx`, `useAuditor`, `upload-mapper.tsx`, `reequilibrio-tcu.ts`, `auditoria.ts`, `build-index.mjs`, `page.tsx`, `tela-inicial.tsx`, `PainelEqualizador`, `MELHORIA-01.md`?**
  _High betweenness centrality (0.043) - this node is a cross-community bridge._
- **Are the 63 inferred relationships involving `Componentes UI & Contexto (`src/components`)` (e.g. with `DrawerDetalhe()` and `handleAplicarCodigoCatalogo()`) actually correct?**
  _`Componentes UI & Contexto (`src/components`)` has 63 INFERRED edges - model-reasoned connections that need verification._
- **What connects `ADR-0003`, `ADR-0003`, `ADR-0003` to the rest of the system?**
  _32 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Package Dependencies & Test Config` be split into smaller, more focused modules?**
  _Cohesion score 0.05813953488372093 - nodes in this community are weakly interconnected._
- **Why does `CODEBASE_INDEX — auditor-tributos-licitacoes` connect `build-index.mjs` to `calculadora.ts`, `auditoria.ts`, `Componentes UI & Contexto (`src/components`)`, `ingestor.ts`, `page.tsx`, `lote/route.ts`?**
  _High betweenness centrality (0.035) - this node is a cross-community bridge._
- **Are the 35 inferred relationships involving `Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)` (e.g. with `getParametrosAno()` and `getParametrosFiscais()`) actually correct?**
  _`Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)` has 35 INFERRED edges - model-reasoned connections that need verification._
- **Should `Task Implementation Reports` be split into smaller, more focused modules?**
  _Cohesion score 0.07179487179487179 - nodes in this community are weakly interconnected._