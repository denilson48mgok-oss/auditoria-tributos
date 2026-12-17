# CODEBASE_INDEX — auditor-tributos-licitacoes
> **Stack:** Next.js, React, TypeScript, Tailwind, Decimal.js, ExcelJS, Zod, Vitest
> **Gerado em:** 2026-12-17 | **Arquivos mapeados:** 63

## Hubs Críticos
- `src/types/auditoria.ts` (**Usado por:** 25 | **Usa:** 0) — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
- `src/components/providers/auditor-context.tsx` (**Usado por:** 17 | **Usa:** 2) — auditoria.ts
- `src/lib/fiscal/arredondamento.ts` (**Usado por:** 12 | **Usa:** 0) — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
- `src/components/ui/fiscal-badge.tsx` (**Usado por:** 10 | **Usa:** 1) — tela-inicial.tsx
- `src/components/ui/guia-tela.tsx` (**Usado por:** 9 | **Usa:** 1) — Package Dependencies & Test Config
- `src/lib/receita-db/index.ts` (**Usado por:** 5 | **Usa:** 2) — Barrel de exportações públicas do módulo
- `src/components/simulador/painel-simulador.tsx` (**Usado por:** 4 | **Usa:** 7) — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)

## Telas & App Router (`src/app`)
- `src/app/layout.tsx` — Layout raiz App Router
  - **Contém:** `RootLayout`, `geistSans`, `geistMono`, `metadata`
- `src/app/page.tsx` — Página principal App Router
  - **Contém:** `ConteudoAbas`, `ShellAplicacao`, `HomePage`
  - **Usa:** `components/auditoria/painel-lote.tsx`, `components/cockpit/tela-entrada.tsx`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/layout/command-menu.tsx`, `components/layout/header-global.tsx`, `components/layout/seletor-tarefa.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-pesquisa-precos.tsx`, `components/modulos/painel-reequilibrio-tcu.tsx`, `components/parametros/painel-parametros.tsx`, `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`

## Rotas de API (`src/app/api`)
- `src/app/api/auditoria/exportar/route.ts` — Endpoint API `/api/auditoria/exportar`
  - **Contém:** `POST`, `runtime`, `AnoFiscalSchema`, `TipoOperacaoSchema`, `EstadoRegraReceitaSchema`, `CodigoAlertaSchema` (+9)
  - **Usa:** `lib/excel/exporter.ts`, `lib/excel/index.ts`, `lib/receita-db/connection.ts`, `lib/receita-db/index.ts`, `types/auditoria.ts`
- `src/app/api/auditoria/lote/route.ts` — Endpoint API `/api/auditoria/lote`
  - **Contém:** `resolverRegraItem`, `POST`, `runtime`, `AnoFiscalSchema`, `TipoOperacaoSchema`, `EstadoRegraReceitaSchema` (+8)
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
- `src/app/api/cnpj/[cnpj]/route.ts` — Endpoint API `/api/cnpj/[cnpj]`
  - **Contém:** `GET`, `runtime`, `dynamic`, `ParamCnpjSchema`
  - **Usa:** `lib/cnpj/consulta-cnpj.ts`
- `src/app/api/simular/route.ts` — Endpoint API `/api/simular`
  - **Contém:** `POST`, `runtime`, `AnoFiscalSchema`, `TipoOperacaoSchema`, `EstadoRegraReceitaSchema`, `OpcaoClassificacaoFiscalSchema` (+4)
  - **Usa:** `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`, `types/auditoria.ts`
- `src/app/api/status/route.ts` — Endpoint API `/api/status`
  - **Contém:** `GET`, `runtime`
  - **Usa:** `lib/config/parametros.ts`, `lib/receita-db/connection.ts`, `lib/receita-db/index.ts`

## Componentes UI & Contexto (`src/components`)
- `src/components/auditoria/drawer-detalhe.tsx` — tela-inicial.tsx
  - **Contém:** `DrawerDetalhe`, `limparNumeroInput`, `handleSelecionarClassificacao`, `handleBuscarCatalogo`, `handleAplicarCodigoCatalogo`, `handleTogglePorFora` (+6)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/ui/fiscal-badge.tsx`, `lib/fiscal/campos-fiscais-meta.ts`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`
- `src/components/auditoria/kpi-cards.tsx` — tela-inicial.tsx
  - **Contém:** `FiltroAlerta`, `KpiCards`, `KpiCardsProps`, `FILTROS_BADGE`
  - **Usa:** `components/providers/auditor-context.tsx`, `components/ui/fiscal-badge.tsx`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`, `components/auditoria/tabela-auditoria.tsx`
- `src/components/auditoria/lote-teste-12.ts` — auditor-context.tsx
  - **Contém:** `LOTE_TESTE_12_CENARIOS`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `components/providers/auditor-context.tsx`
- `src/components/auditoria/painel-lote.tsx` — useAuditor
  - **Contém:** `PainelLote`
  - **Usa:** `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/tabela-auditoria.tsx`, `components/auditoria/upload-mapper.tsx`, `components/providers/auditor-context.tsx`, `components/ui/guia-tela.tsx` | **Usado por:** `app/page.tsx`
- `src/components/auditoria/tabela-auditoria.tsx` — useAuditor
  - **Contém:** `TabelaAuditoria`, `compararDecimalStrings`, `ordenarPorDivergencia`, `TabelaAuditoriaProps`
  - **Usa:** `components/auditoria/kpi-cards.tsx`, `components/providers/auditor-context.tsx`, `components/ui/fiscal-badge.tsx`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`
- `src/components/auditoria/upload-mapper.tsx` — lote/route.ts
  - **Contém:** `DeParaModal`, `usePlanilhaUpload`, `UploadMapper`, `parseDecimalClient`, `normalizarTextoSimNao`, `validarCelulaDePara` (+18)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/campos-fiscais-meta.ts`, `types/auditoria.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`, `components/cockpit/tela-inicial.tsx`
- `src/components/cockpit/tela-entrada.tsx` — useAuditor
  - **Contém:** `TelaEntrada`, `salvarOperador`
  - **Usa:** `components/providers/auditor-context.tsx` | **Usado por:** `app/page.tsx`
- `src/components/cockpit/tela-inicial.tsx` — tela-inicial.tsx
  - **Contém:** `TelaInicial`, `traduzirBadgeRadar`, `handleToggleIvaNaBase`, `handleDrop`, `handleFileChange`, `CatalogoRadarResultado` (+1)
  - **Usa:** `components/auditoria/upload-mapper.tsx`, `components/layout/seletor-tarefa.tsx`, `components/providers/auditor-context.tsx`, `components/ui/fiscal-badge.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/arredondamento.ts`, `lib/fiscal/index.ts`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/consulta/painel-consulta-rapida.tsx` — painel-consulta-rapida.tsx
  - **Contém:** `PainelConsultaRapida`, `fmtPctLimpo`, `normalizarDecimalPositivo`, `extrairSugestoesComRegra`, `obterVereditoHumano`, `gerarOrientacaoPratica` (+13)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`, `components/ui/campo-cnpj.tsx`, `components/ui/fiscal-badge.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/arredondamento.ts`, `lib/fiscal/index.ts`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/layout/command-menu.tsx` — tela-inicial.tsx
  - **Contém:** `CommandMenu`, `isEditableElement`, `handleInputKeyDown`, `CatalogoComRegra`, `CommandItem`, `ANOS_COMANDO`
  - **Usa:** `components/providers/auditor-context.tsx`, `components/ui/fiscal-badge.tsx`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/layout/header-global.tsx` — useAuditor
  - **Contém:** `HeaderGlobal`, `formatarDataCurta`, `HeaderGlobalProps`
  - **Usa:** `components/layout/seletor-tarefa.tsx`, `components/providers/auditor-context.tsx` | **Usado por:** `app/page.tsx`
- `src/components/layout/seletor-tarefa.tsx` — seletor-tarefa.tsx
  - **Contém:** `SeletorTarefa`, `BotaoFlutuanteTarefa`, `NOMES_HUMANOS_ABA`, `lerTarefasRecentes`, `registrarTarefaRecente`, `obterObjetoPorAba` (+8)
  - **Usa:** `components/providers/auditor-context.tsx` | **Usado por:** `app/page.tsx`, `components/cockpit/tela-inicial.tsx`, `components/layout/header-global.tsx`
- `src/components/modulos/painel-equalizador.tsx` — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
  - **Contém:** `PainelEqualizador`, `normalizarDecimalPositivo`, `criarFornecedoresIniciais`, `handleTrocarTipo`, `handleSelecionarSugestao`, `handleAdicionarFornecedor` (+5)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`, `components/ui/campo-cnpj.tsx`, `components/ui/fiscal-badge.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/arredondamento.ts`, `lib/fiscal/equalizador.ts`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/modulos/painel-pesquisa-precos.tsx` — Componentes UI & Contexto (`src/components`)
  - **Contém:** `PainelPesquisaPrecos`, `badgeOutlier`, `selecionarCategoria`, `carregarExemploOutlier`, `adicionarCotacao`, `atualizarCotacao` (+8)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`, `components/ui/fiscal-badge.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/pesquisa-precos.ts` | **Usado por:** `app/page.tsx`
- `src/components/modulos/painel-reequilibrio-tcu.tsx` — Componentes UI & Contexto (`src/components`)
  - **Contém:** `PainelReequilibrioTcu`, `obterBadgePrincipal`, `clampSliderMateriais`, `marcarAjusteManualPosColagem`, `handleColarPlanilha`, `handleLimparPlanilha` (+6)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/ui/campo-cnpj.tsx`, `components/ui/fiscal-badge.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/arredondamento.ts`, `lib/fiscal/reequilibrio-tcu.ts` | **Usado por:** `app/page.tsx`
- `src/components/parametros/painel-parametros.tsx` — useAuditor
  - **Contém:** `PainelParametros`, `parseDecimalSeguro`, `handleAplicarSessao`, `handleRestaurar`, `ANOS_ORDENADOS`
  - **Usa:** `components/providers/auditor-context.tsx`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`
- `src/components/providers/auditor-context.tsx` — auditoria.ts
  - **Contém:** `useAuditor`, `formatarMoedaBRL`, `formatarPct`, `AuditorProvider`, `AbaNavegacao`, `NOME_OPERADOR_PADRAO` (+11)
  - **Usa:** `components/auditoria/lote-teste-12.ts`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`, `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/painel-lote.tsx`, `components/auditoria/tabela-auditoria.tsx`, `components/auditoria/upload-mapper.tsx`, `components/cockpit/tela-entrada.tsx`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/layout/command-menu.tsx`, `components/layout/header-global.tsx`, `components/layout/seletor-tarefa.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-pesquisa-precos.tsx`, `components/modulos/painel-reequilibrio-tcu.tsx`, `components/parametros/painel-parametros.tsx`, `components/simulador/painel-simulador.tsx`
- `src/components/simulador/painel-simulador.tsx` — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
  - **Contém:** `extrairSugestoesCatalogo`, `calcularTotaisCbsIbs`, `CatalogoItemSugestao`, `PainelSimulador`, `SimularApiResponse`, `normalizarDecimalOpcional` (+12)
  - **Usa:** `components/providers/auditor-context.tsx`, `components/ui/campo-cnpj.tsx`, `components/ui/fiscal-badge.tsx`, `components/ui/guia-tela.tsx`, `lib/fiscal/arredondamento.ts`, `lib/fiscal/calculadora.ts`, `types/auditoria.ts` | **Usado por:** `app/page.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-pesquisa-precos.tsx`
- `src/components/ui/campo-cnpj.tsx` — campo-cnpj.tsx
  - **Contém:** `CampoCnpj`, `limparDigitosCnpj`, `mascararCnpj`, `validarCnpjLocal`, `obterBadgeRegime`, `handleChange` (+5)
  - **Usa:** `components/ui/guia-tela.tsx`, `lib/cnpj/consulta-cnpj.ts` | **Usado por:** `components/consulta/painel-consulta-rapida.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-reequilibrio-tcu.tsx`, `components/simulador/painel-simulador.tsx`
- `src/components/ui/fiscal-badge.tsx` — tela-inicial.tsx
  - **Contém:** `formatarCodigoCatalogo`, `obterBadgeAlerta`, `BADGES_FISCAIS`, `classificarRegraReceita`, `BadgeConfig`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/tabela-auditoria.tsx`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/layout/command-menu.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-pesquisa-precos.tsx`, `components/modulos/painel-reequilibrio-tcu.tsx`, `components/simulador/painel-simulador.tsx`
- `src/components/ui/guia-tela.tsx` — Package Dependencies & Test Config
  - **Contém:** `DicaCampo`, `BotaoComoUsar`, `PosicaoPopover`
  - **Usa:** `lib/fiscal/guias-ajuda.ts` | **Usado por:** `components/auditoria/painel-lote.tsx`, `components/auditoria/upload-mapper.tsx`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-pesquisa-precos.tsx`, `components/modulos/painel-reequilibrio-tcu.tsx`, `components/simulador/painel-simulador.tsx`, `components/ui/campo-cnpj.tsx`

## Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
- `src/lib/config/parametros.ts` — parametros.ts
  - **Contém:** `getParametrosFiscais`, `getParametrosAno`, `ParametrosAnoFiscalSchema`, `UfAliquotaSchema`, `ConfiguracaoFiscalSistemaSchema`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/status/route.ts`
- `src/lib/fiscal/__tests__/equalizador.test.ts` — Suíte de testes automatizados
  - **Contém:** `criarInput`, `CONFIG_PADRAO_2027`
  - **Usa:** `lib/fiscal/calculadora.ts`, `lib/fiscal/equalizador.ts`, `lib/fiscal/index.ts`, `types/auditoria.ts`
- `src/lib/fiscal/__tests__/motor-fiscal.test.ts` — Suíte de testes automatizados
  - **Contém:** `configSp2027`
  - **Usa:** `lib/fiscal/arredondamento.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`, `types/auditoria.ts`
- `src/lib/fiscal/__tests__/pesquisa-precos.test.ts` — Suíte de testes automatizados
  - **Contém:** `criarBaseInput`
  - **Usa:** `lib/fiscal/pesquisa-precos.ts`
- `src/lib/fiscal/__tests__/reequilibrio-tcu.test.ts` — Suíte de testes automatizados
  - **Contém:** `BASE_SENADO_2026`
  - **Usa:** `lib/fiscal/reequilibrio-tcu.ts`
- `src/lib/fiscal/arredondamento.ts` — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
  - **Contém:** `d`, `fmt2`, `tentarConverterDecimal`, `arredondarValorFiscal`, `ZERO`, `FiscalDecimal` (+7)
  - **Usado por:** `app/api/auditoria/lote/route.ts`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/modulos/painel-equalizador.tsx`, `components/modulos/painel-reequilibrio-tcu.tsx`, `components/simulador/painel-simulador.tsx`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/equalizador.ts`, `lib/fiscal/index.ts`, `lib/fiscal/pesquisa-precos.ts`, `lib/fiscal/reequilibrio-tcu.ts`
- `src/lib/fiscal/base-calculo.ts` — base-calculo.ts
  - **Contém:** `calcularBaseUnificada`, `expurgarPrecoReferencia2026`, `calcularProjecao2026Para2027`, `ComponentesBaseUnificada`, `ParametrosProjecao2026Para2027`, `PIS_COFINS_2026_BENS_PCT` (+6)
  - **Usa:** `lib/fiscal/arredondamento.ts`, `types/auditoria.ts` | **Usado por:** `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`
- `src/lib/fiscal/calculadora.ts` — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
  - **Contém:** `auditarItem`, `auditarLote`, `obterAliquotaIcmsUf`, `criarConfigSessaoPadrao`, `resolverParametrosAno`, `avaliarElegibilidadeRedutorGov` (+12)
  - **Usa:** `lib/fiscal/arredondamento.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/memoria-calculo.ts`, `types/auditoria.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/simular/route.ts`, `components/simulador/painel-simulador.tsx`, `lib/fiscal/index.ts`
- `src/lib/fiscal/campos-fiscais-meta.ts` — lote/route.ts
  - **Contém:** `FIELD_META`, `CampoFiscalKey`
  - **Usado por:** `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/upload-mapper.tsx`, `lib/fiscal/index.ts`
- `src/lib/fiscal/equalizador.ts` — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
  - **Contém:** `equalizarPropostas`, `ResultadoEqualizacao`, `formatarMoedaBrDec`, `formatarPctBrDec`, `gerarTextoAtaMarkdown`, `PropostaFornecedorInput` (+4)
  - **Usa:** `lib/fiscal/arredondamento.ts`, `types/auditoria.ts` | **Usado por:** `components/modulos/painel-equalizador.tsx`
- `src/lib/fiscal/guias-ajuda.ts` — Package Dependencies & Test Config
  - **Contém:** `GUIAS_AJUDA`, `TermoDicionario`, `GuiaTelaConteudo`
  - **Usado por:** `components/ui/guia-tela.tsx`
- `src/lib/fiscal/index.ts` — Barrel de exportações públicas do módulo
  - **Usa:** `lib/fiscal/arredondamento.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/campos-fiscais-meta.ts`, `lib/fiscal/memoria-calculo.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/simular/route.ts`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`
- `src/lib/fiscal/memoria-calculo.ts` — auditoria.ts
  - **Contém:** `gerarMemoriaCalculo`, `ContextoMemoriaCalculo`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `lib/fiscal/calculadora.ts`, `lib/fiscal/index.ts`
- `src/lib/fiscal/pesquisa-precos.ts` — pesquisa-precos.ts
  - **Contém:** `calcularPesquisaPrecos`, `parseCotacoesClipboard`, `gerarNotaTecnicaEtp`, `gerarTabelaTsvPlanilha`, `CategoriaPesquisa`, `OrigemCotacao` (+27)
  - **Usa:** `lib/fiscal/arredondamento.ts` | **Usado por:** `components/modulos/painel-pesquisa-precos.tsx`
- `src/lib/fiscal/reequilibrio-tcu.ts` — reequilibrio-tcu.ts
  - **Contém:** `calcularReequilibrioTcu`, `gerarCurvaTabelaB1`, `parseResumoIn05Clipboard`, `gerarNotaTecnicaReequilibrioTcu`, `gerarQuadroResumoMarkdown`, `RegimeReequilibrio2026` (+21)
  - **Usa:** `lib/fiscal/arredondamento.ts` | **Usado por:** `components/modulos/painel-reequilibrio-tcu.tsx`

## Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)
- `src/lib/excel/__tests__/excel.test.ts` — Suíte de testes automatizados
  - **Usa:** `lib/excel/exporter.ts`, `lib/excel/index.ts`, `lib/excel/ingestor.ts`, `lib/excel/template.ts`, `types/auditoria.ts`
- `src/lib/excel/exporter.ts` — Dados, SQLite & Excel (`src/lib/receita-db`, `src/lib/excel`)
  - **Contém:** `gerarRelatorioAuditoriaBuffer`, `parseDecimalSeguro`, `celulaDecimalFormatada`, `celulaPercentualFormatada`, `estilizarCabecalhoTabela`, `estilizarLinhaDados` (+6)
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `lib/excel/index.ts`
- `src/lib/excel/index.ts` — Barrel de exportações públicas do módulo
  - **Usa:** `lib/excel/exporter.ts`, `lib/excel/ingestor.ts`, `lib/excel/template.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/auditoria/lote/route.ts`, `app/api/auditoria/parse/route.ts`, `app/api/auditoria/template/route.ts`
- `src/lib/excel/ingestor.ts` — ingestor.ts
  - **Contém:** `inspecionarPlanilha`, `converterRegistrosParaInputs`, `converterLinhasParaInputs`, `temFormatoPercentualExcelReal`, `sanitizarNumeroDecimalString`, `detectarRecolheCbsIbsPorFora` (+17)
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/auditoria/parse/route.ts`, `lib/excel/index.ts`
- `src/lib/excel/template.ts` — ingestor.ts
  - **Contém:** `gerarPlanilhaModeloBuffer`, `valorCelulaDecimal`, `LinhaExemploModelo`, `CABECALHOS_MODELO`, `LINHAS_EXEMPLO`
  - **Usado por:** `app/api/auditoria/template/route.ts`, `lib/excel/index.ts`
- `src/lib/receita-db/__tests__/receita-db.test.ts` — Suíte de testes automatizados
  - **Usa:** `lib/receita-db/connection.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`
- `src/lib/receita-db/connection.ts` — consultarRegraFiscalPorCodigo
  - **Contém:** `getReceitaDbMetadata`, `getReceitaDb`, `globalForReceitaDb`, `DB_RELATIVE_PATH`, `METADATA_RELATIVE_PATH`
  - **Usa:** `types/auditoria.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/status/route.ts`, `lib/receita-db/index.ts`, `lib/receita-db/queries.ts`
- `src/lib/receita-db/index.ts` — Barrel de exportações públicas do módulo
  - **Usa:** `lib/receita-db/connection.ts`, `lib/receita-db/queries.ts` | **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/auditoria/lote/route.ts`, `app/api/catalogo/route.ts`, `app/api/simular/route.ts`, `app/api/status/route.ts`
- `src/lib/receita-db/queries.ts` — tela-inicial.tsx
  - **Contém:** `consultarRegraFiscalPorCodigo`, `buscarCatalogoNcmNbs`, `normalizarCodigo`, `ItemCatalogoReceita`, `normalizarLc116Candidatos`, `verificarEscalaUnitariaReducao` (+12)
  - **Usa:** `lib/receita-db/connection.ts`, `types/auditoria.ts` | **Usado por:** `app/api/auditoria/lote/route.ts`, `app/api/catalogo/route.ts`, `app/api/simular/route.ts`, `lib/receita-db/index.ts`

## Tipos & Contratos (`src/types`)
- `src/types/auditoria.ts` — Motor Fiscal & Configuração (`src/lib/fiscal`, `src/lib/config`)
  - **Contém:** `ResultadoAuditoriaItem`, `TipoOperacao`, `ResultadoConsultaReceita`, `InputCalculoItem`, `ConfigSessaoAuditoria`, `CodigoAlerta` (+11)
  - **Usado por:** `app/api/auditoria/exportar/route.ts`, `app/api/auditoria/lote/route.ts`, `app/api/simular/route.ts`, `components/auditoria/drawer-detalhe.tsx`, `components/auditoria/kpi-cards.tsx`, `components/auditoria/lote-teste-12.ts`, `components/auditoria/tabela-auditoria.tsx`, `components/auditoria/upload-mapper.tsx`, `components/cockpit/tela-inicial.tsx`, `components/consulta/painel-consulta-rapida.tsx`, `components/layout/command-menu.tsx`, `components/modulos/painel-equalizador.tsx`, `components/parametros/painel-parametros.tsx`, `components/providers/auditor-context.tsx`, `components/simulador/painel-simulador.tsx`, `components/ui/fiscal-badge.tsx`, `lib/config/parametros.ts`, `lib/excel/exporter.ts`, `lib/excel/ingestor.ts`, `lib/fiscal/base-calculo.ts`, `lib/fiscal/calculadora.ts`, `lib/fiscal/equalizador.ts`, `lib/fiscal/memoria-calculo.ts`, `lib/receita-db/connection.ts`, `lib/receita-db/queries.ts`

## Scripts & Config
- `next.config.ts` — ingestor.ts
  - **Contém:** `nextConfig`
- `postcss.config.mjs` — PostCSS Configuration
- `scripts/build-index.mjs` — build-index.mjs
  - **Contém:** `normalize`, `isTestFile`, `isInternalFile`, `shortRef`, `lineNum`, `detectStack` (+11)
- `scripts/build-receita-db.mjs` — build-index.mjs
  - **Contém:** `runGit`, `parseMigrationVersion`, `executeSqlFile`, `cleanDbFiles`, `main`, `rootDir` (+4)
- `vitest.config.ts` — fiscal/index.ts

## Outros Módulos
- `src/lib/cnpj/__tests__/consulta-cnpj.test.ts` — Suíte de testes automatizados
  - **Contém:** `criarRespostaJson`
  - **Usa:** `lib/cnpj/consulta-cnpj.ts`
- `src/lib/cnpj/consulta-cnpj.ts` — consulta-cnpj.ts
  - **Contém:** `limparCnpj`, `validarCnpj`, `consultarCnpj`, `ConsultaCnpjResultado`, `CnpjErro`, `.constructor` (+23)
  - **Usado por:** `app/api/cnpj/[cnpj]/route.ts`, `components/ui/campo-cnpj.tsx`
