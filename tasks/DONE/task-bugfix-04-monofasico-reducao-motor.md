# Task Bugfix 04 — Toggle Monofásico (Art. 472, II) e Redução Setorial no Motor

## Objetivo
Permitir travar o redutor governamental de `39,7%` manualmente (ou via importação) para itens monofásicos / alíquota uniforme (Art. 472, II), corrigindo o falso alerta `REDUTOR_ESQUECIDO` em combustíveis como Óleo Diesel S-10 (NCM `27101921`), e suportar `reducaoSetorialPct` manual.

## Decisões Aprovadas (/ponytail full)
- Adicionar `monofasico?: boolean` e `reducaoSetorialPct?: string` em `InputCalculoItem` e nos schemas Zod das rotas `/api/auditoria/lote`, `/api/simular` e `/api/auditoria/exportar`.
- No motor (`calculadora.ts`): `ehMonofasico = input.monofasico ?? Boolean(input.opcaoClassificacao?.aliquotaUniformeMonofasica)` (usando `??` para manter compatibilidade SQLite e permitir override explícito).
- Priorizar `reducaoSetorialPct` válido sobre a redução do SQLite quando informado manualmente/via planilha.
- Adicionar toggle `Monofásico / Alíquota Uniforme` no **Drawer** e no **Simulador**, mais input `Redução Setorial (%)` no Simulador e edição do Drawer.

## Arquivos-Alvo
- `src/types/auditoria.ts`
- `src/lib/fiscal/calculadora.ts`
- `src/app/api/auditoria/lote/route.ts`
- `src/app/api/simular/route.ts`
- `src/app/api/auditoria/exportar/route.ts`
- `src/components/auditoria/drawer-detalhe.tsx`
- `src/components/simulador/painel-simulador.tsx`
- `src/lib/fiscal/__tests__/motor-fiscal.test.ts`
