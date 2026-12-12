# Relatório Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)

## Resumo Executivo
- Implementado singleton `node:sqlite` (`DatabaseSync`) em modo estritamente read-only com cache em `globalThis` e leitura de metadados de `data/receita/metadata.json`.
- Implementadas funções de normalização de códigos (`normalizarCodigo`), autocomplete (`buscarCatalogoNcmNbs`) e consulta fiscal oficial (`consultarRegraFiscalPorCodigo`) para `BEM` (NCM) e `SERVICO` (NBS + fallback LC 116 via `NBS.NBS_LC_116` e `CLASSIF_NBS_INDOP_LC`/`LISTA_SERVICOS_LC_116`).
- Aplicado filtro de prefix matching com exclusão de exceções (`EXCECAO_NCM_APLICAVEL` / `EXCECAO_NBS_APLICAVEL`), vigência em `2027-01-01` para tabelas estruturais, filtro para tributos IBS/CBS (`TRIBUTO_SITUACAO_TRIBUTARIA.TRST_TBTO_ID IN (2, 3, 4)`) evitando mistura com Imposto Seletivo (`TBTO_ID = 1`), cálculo/formatação de `PERCENTUAL_REDUCAO` com `decimal.js`, flag de monofasia e tripla tipificação (`PADRAO_SEM_EXCECAO`, `UNIVOCA`, `MULTIPLAS_REGRAS`).
- Validado contra o banco real `data/receita/calculadora-pro.db` (`V0074`): 9/9 testes passando e `tsc --noEmit` sem erros.

## Arquivos Lidos
- `tasks/task-04.md`
- `src/types/auditoria.ts`
- `data/receita/metadata.json`
- Introspecção de schema/dados via `sqlite_master`/`PRAGMA table_info` em `data/receita/calculadora-pro.db`

## Arquivos Criados/Editados
- `src/lib/receita-db/connection.ts` (criado)
- `src/lib/receita-db/queries.ts` (criado)
- `src/lib/receita-db/index.ts` (criado)
- `src/lib/receita-db/__tests__/receita-db.test.ts` (criado)
- `relatorios-tasks/relatorio-task4.md` (criado)

## Comandos/Testes Executados e Resultado
- `npx vitest run src/lib/receita-db/__tests__/receita-db.test.ts`: **PASSOU** (1 arquivo, 9/9 testes aprovados em 36ms contra `data/receita/calculadora-pro.db` real).
- `npx tsc --noEmit`: **PASSOU** (código de saída 0, sem erros de tipagem).

## Pendências/Observações
- Na versão `V0074` do banco oficial, a coluna `NBS.NBS_LC_116` encontra-se nula (`0` registros preenchidos) e o mapeamento LC 116 <-> NBS reside em `CLASSIF_NBS_INDOP_LC` (`CNIL_LSLC_CD` / `CNIL_NBS_CD`) + `LISTA_SERVICOS_LC_116`; ambos os caminhos foram suportados na query de serviços e autocomplete.
- Na tabela `NCM_APLICAVEL` de `V0074`, coexistem regras de IBS/CBS (`TRST_TBTO_ID IN (2, 3, 4)`) e de Imposto Seletivo (`TRST_TBTO_ID = 1`); foi aplicado filtro explícito por `TRIBUTO_SITUACAO_TRIBUTARIA` para evitar colisão de CSTs (ex. CST `200`/`000` de IS).
- Nenhuma pendência bloqueante.
