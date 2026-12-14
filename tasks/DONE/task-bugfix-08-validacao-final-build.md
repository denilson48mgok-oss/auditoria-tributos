# Task Bugfix 08 — Validação Final, Testes Unitários e Build

## Objetivo
Garantir integridade total do motor `decimal.js`, suíte Vitest (existentes + novos testes de regressão) e build de produção Next.js.

## Decisões Aprovadas (/ponytail full)
- Cobrir em `excel.test.ts`: `0.18`, `0.05`, `1.0` com `numFmt = "0%"` (`100%`), `1` puro sem `%` (`1%`, idêntico a `0,01`), `18` inteiro (`18%`), auto-map tipado (`Recolhe_CBS_IBS_Por_Fora` + 4 novos campos) e `converterRegistrosParaInputs`.
- Cobrir em `motor-fiscal.test.ts`: `monofasico: true` (Óleo Diesel S-10 `27101921` = `OK`) e `reducaoSetorialPct` (`60` / `100`).
- Executar `npm test` e `npm run build` sem erros.
- Nota: caso `Licitacao_Teste_Reforma_2027_12_Itens.xlsx` não exista no workspace, registrar exatamente o que foi validado via fixture `.xlsx` equivalente em teste.

## Arquivos-Alvo
- `src/lib/excel/__tests__/excel.test.ts`
- `src/lib/fiscal/__tests__/motor-fiscal.test.ts`
