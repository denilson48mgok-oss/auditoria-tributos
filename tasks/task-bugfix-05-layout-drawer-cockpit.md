# Task Bugfix 05 — Correção de Overflow no Drawer e Altura do Cockpit Home

## Objetivo
Eliminar corte horizontal na borda direita do Drawer (`1366px`–`1920px` inclusive com escala 125% no Windows) e reduzir altura vertical da Tela Inicial para os 2 cards Bento inferiores caberem 100% visíveis sem corte na dobra em desktop.

## Decisões Aprovadas (/ponytail full)
- **Drawer (`drawer-detalhe.tsx`):**
  - `<aside>` com `w-full sm:max-w-2xl overflow-y-auto overflow-x-hidden` (e `min-w-0` nos containers internos, botões `Alterar / Buscar NCM-NBS`, `Aplicar Alíquota`, cards `Cenário A / B` e tabela `Demonstrativo gTribCompraGov`).
- **Home (`tela-inicial.tsx`):**
  - Ajustar espaçamento do wrapper (`gap-3.5 py-4 lg:gap-4`), `h1` (`text-2xl sm:text-3xl`), Dropzone (`py-5 sm:py-6`) e Bento cards (`p-4 gap-2.5`).

## Arquivos-Alvo
- `src/components/auditoria/drawer-detalhe.tsx`
- `src/components/cockpit/tela-inicial.tsx`
