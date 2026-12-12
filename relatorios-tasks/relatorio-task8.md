# Relatório — Task 08: UI Funcional Parte 1 (Header Global + Painel 1)

## Resumo Executivo
- Implementado o `AuditorProvider` (`src/components/providers/auditor-context.tsx`) carregando `/api/status` na montagem, gerenciando `abaAtiva`, `configSessao`, `compararLadoALado`, `tema` (`dark`/`light` em `document.documentElement`), `itensAuditados`, `resumoKpis`, recálculo via `POST /api/auditoria/lote` e formatação monetária/percentual via `decimal.js`.
- Criado o `HeaderGlobal` (`src/components/layout/header-global.tsx`) com seletor de Ano Fiscal (2027–2033), seletor de UF com atualização automática de `icmsPct`, switch `IVA na base ICMS/ISS`, botão `Comparar Lado a Lado`, tag de status da base SQLite (`versaoBanco` + `commitSha1.slice(0,7)` + data), toggle Claro/Escuro e abas de navegação.
- Criado o `UploadMapper` (`src/components/auditoria/upload-mapper.tsx`) com Drag & Drop `.xlsx`/`.csv`, download do template (`/api/auditoria/template`), carregamento de lote exemplo (4 itens via `POST /api/auditoria/lote`) e modal De-Para alimentado por `POST /api/auditoria/parse`.
- Criados `KpiCards` (`src/components/auditoria/kpi-cards.tsx`) com totalizadores e chips clicáveis por `CodigoAlerta`, e `TabelaAuditoria` (`src/components/auditoria/tabela-auditoria.tsx`) com busca, ordenação por divergência via `Decimal.comparedTo`, coluna condicional `Cenário Alt.`, badges semafóricas e paginação local usando `@tanstack/react-table` (`9.3.1` compatível via `@tanstack/react-table/legacy`).
- Criados `DrawerDetalhe` (`src/components/auditoria/drawer-detalhe.tsx`) com dropdown de `cClassTrib` + fundamento legal, busca ao catálogo `/api/catalogo`, switches `recolheCbsIbsPorFora` e `dispensaPresencial`, alíquota pontual, comparativo lado a lado, demonstrativo `gTribCompraGov`, projeção 2026→2027, memória passo a passo e cópia do parecer SEI/ETP, integrados em `PainelLote` (`src/components/auditoria/painel-lote.tsx`) com exportação `.xlsx` (`/api/auditoria/exportar`).

## Arquivos Lidos
- `tasks/task-08.md`
- `src/types/auditoria.ts`
- `src/app/layout.tsx`
- `src/app/globals.css`

## Arquivos Criados/Editados
- `src/components/providers/auditor-context.tsx` (criado)
- `src/components/layout/header-global.tsx` (criado)
- `src/components/auditoria/upload-mapper.tsx` (criado)
- `src/components/auditoria/kpi-cards.tsx` (criado)
- `src/components/auditoria/tabela-auditoria.tsx` (criado)
- `src/components/auditoria/drawer-detalhe.tsx` (criado)
- `src/components/auditoria/painel-lote.tsx` (criado)
- `relatorios-tasks/relatorio-task8.md` (criado)

## Comandos/Testes Executados e Resultado
- `npx tsc --noEmit`: inicial acusou incompatibilidade de exports do `@tanstack/react-table` v9 (`9.3.1` instalada no projeto); ajustado `tabela-auditoria.tsx` para `@tanstack/react-table/legacy` (`useLegacyTable`, `sortFn`, `pageIndex: 0`).
- `npx tsc --noEmit` (após ajuste final): **exit code 0** (`TypeScript: No errors found`).

## Pendências/Observações
- A montagem da página principal (`src/app/page.tsx`) integrando `AuditorProvider`, `HeaderGlobal`, `PainelLote` e os painéis das abas `simulador` e `parametros` será concluída nas tasks seguintes conforme escopo da Task 08.
- `@tanstack/react-table` instalado no projeto é a versão `9.3.1`, cujo pacote disponibiliza a camada compatível v8 em `@tanstack/react-table/legacy`.
