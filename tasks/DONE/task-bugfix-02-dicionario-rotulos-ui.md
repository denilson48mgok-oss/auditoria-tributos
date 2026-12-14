# Task Bugfix 02 — Dicionário Único FIELD_META e Rótulos Humanos na UI

## Objetivo
Eliminar 100% dos nomes técnicos em `snake_case` na interface (`recolhe_cbs_ibs_por_fora`, `dispensa_presencial`, `BEM`/`SERVICO` cru) e adicionar micro-descrições práticas de licitação em todos os campos.

## Decisões Aprovadas (/grill-me + /ponytail full)
- **Dicionário estático único:** `FIELD_META` em `src/lib/fiscal/campos-fiscais-meta.ts` com `label` humano e `hint` de 1 linha.
- **Padrão visual:**
  - Micro-legenda `<p>` discreta abaixo dos campos/toggles no **Simulador** e no **Drawer**.
  - Ícone `?` discreto com `title={hint}` nas colunas/campos compactos do **Modal De-Para** para não inflar altura vertical.
- **Zero wrapper/componente extra** por campo.

## Arquivos-Alvo
- `src/lib/fiscal/campos-fiscais-meta.ts`
- `src/components/auditoria/upload-mapper.tsx`
- `src/components/auditoria/drawer-detalhe.tsx`
- `src/components/auditoria/tabela-auditoria.tsx`
- `src/components/simulador/painel-simulador.tsx`
