# CHECKPOINT — Correções Críticas e QoL (/ponytail full)

**Última atualização:** 2026-12-12
**Status geral:** `CONCLUIDO`

## Decisões Vigentes
- Regra percentual: `0 < val < 1` multiplica por `100`; `val === 1` SÓ multiplica por `100` quando `cell.numFmt` tiver `%` real não-escapado (ignora `'0.00"%"'` do template); `1` puro sem `%` permanece `1` (`1%`, igual a `0,01`).
- Dicionário único `FIELD_META` (`src/lib/fiscal/campos-fiscais-meta.ts`) com `<p>` discreto no Simulador/Drawer e tooltip `?` no De-Para.
- Edição de item via botão lápis abre o próprio `DrawerDetalhe` em modo edição (1 único form).
- Edição inline no De-Para ordena linhas com erro no topo + amostra com `<input>` nativo e envia `linhasOverride`.

## Progresso das Tasks Atômicas
- [x] **Etapa 0:** Arquivos `tasks/task-bugfix-01..08.md` + checkpoint criados
- [x] **T1 / T3 (Excel):** Normalização percentual + auto-map tipado + 4 novos campos (`ingestor.ts`, `index.ts`)
- [x] **T2 (Dicionário):** `FIELD_META` em `src/lib/fiscal/campos-fiscais-meta.ts`
- [x] **T4 (Motor + API):** `monofasico` + `reducaoSetorialPct` em `auditoria.ts`, `calculadora.ts` e rotas `/api/*`
- [x] **T6 (De-Para UI):** 15 campos + `?` + badge normalização + preview editável inline (`upload-mapper.tsx`)
- [x] **T5 / T7 (Layout + Edição UI):** `auditor-context.tsx`, `painel-lote.tsx`, `tabela-auditoria.tsx`, `drawer-detalhe.tsx`, `painel-simulador.tsx`, `tela-inicial.tsx`
- [x] **T8 (Validação):** Novos testes unitários, `npm test` (25/25) e `npm run build` sem erros (arquivo físico `Licitacao_Teste_Reforma_2027_12_Itens.xlsx` não presente no workspace; regras equivalentes validadas em `.xlsx` via ExcelJS)
