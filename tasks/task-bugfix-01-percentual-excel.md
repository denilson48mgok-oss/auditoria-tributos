# Task Bugfix 01 — Normalização de Alíquotas Percentuais do Excel

## Objetivo
Corrigir a leitura de percentuais em planilhas `.xlsx`/`.csv` para que valores fracionários de porcentagem do Excel (ex.: `0.18` -> `18%`, `0.05` -> `5%`, `0.01` -> `1%`) não sejam tratados como `0,18%`, preservando `1` inteiro sem máscara `%` como `1%` (idêntico a `0,01`).

## Decisões Aprovadas (/grill-me + Ajuste do Usuário + /ponytail full)
- **Regra exata:**
  - Quando a célula `.xlsx` tiver `numFmt` percentual real não-escapado (ex.: `0%`, `0.00%`; **não** `'0.00"%"'` do template) e `0 < val <= 1`: multiplicar por `100` (`0.18 -> 18`, `0.05 -> 5`, `0.01 -> 1`, `1.0` com `%` -> `100` cesta básica).
  - Sem máscara `%` real: `0 < val < 1` multiplica por `100`; **`1` inteiro puro permanece `1` (`1%`)**, nunca normalizar `1` sem `%` para `100`.
- **Escopo:** Colunas percentuais (`Aliq_ICMS_ISS`, `Reducao_Setorial`, `Aliq_CBS_IBS_Declarada`).
- **Feedback visual:** Exibir badge discreto no Modal De-Para: `Percentuais Excel normalizados (ex: 0,18 → 18%)`.

## Arquivos-Alvo
- `src/lib/excel/ingestor.ts`
- `src/lib/excel/index.ts`
- `src/lib/excel/__tests__/excel.test.ts`
- `src/components/auditoria/upload-mapper.tsx`
