# Task Bugfix 03 — Auto-Map Tipado e 4 Campos Faltantes no De-Para

## Objetivo
Impedir que colunas de texto (`Recolhe_CBS_IBS_Por_Fora` com `SIM`/`NAO`) sejam auto-mapeadas para campos numéricos (`Alíquota CBS/IBS Declarada (%)`) e expor os 4 campos faltantes no Modal De-Para.

## Decisões Aprovadas (/ponytail full)
- **Guarda tipada no auto-map (`sugerirMapeamento`):** Campos marcados como `numerico: true` só aceitam colunas cuja amostra não-vazia contenha maioria de números válidos (`Decimal` finito), preservando colunas 100% vazias da Planilha Modelo.
- **4 novos campos no `MapeamentoColunasExcel` e De-Para:**
  1. `recolheCbsIbsPorFora` (`Recolhe CBS/IBS por Fora (SIM/NAO)`)
  2. `reducaoSetorialPct` (`Redução Setorial (%)`)
  3. `dispensaPresencial` (`Dispensa Presencial (SIM/NAO)`)
  4. `monofasico` (`Monofásico / Alíquota Uniforme (SIM/NAO)`)

## Arquivos-Alvo
- `src/types/auditoria.ts`
- `src/lib/excel/ingestor.ts`
- `src/app/api/auditoria/lote/route.ts`
- `src/components/auditoria/upload-mapper.tsx`
- `src/lib/excel/__tests__/excel.test.ts`
