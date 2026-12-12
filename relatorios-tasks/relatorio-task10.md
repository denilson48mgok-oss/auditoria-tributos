# Relatório Task 10 — Cockpit Obsidian Dark & Refino UI/UX

- **Branch:** `feat/obsidian-cockpit`
- **Referências:** `SPEC-TelaInicial.md` + `tasks/task-10.md`
- **Escopo:** Direção de arte Obsidian Dark, arquitetura de navegação (4 guias + URL sync), Tela Inicial "Cockpit de Precisão", Command Menu (`Ctrl+K`), atalhos de pregão, skeletons e coesão visual nas guias `Auditoria`, `Simulador` e `Parâmetros`.

## 1. Decisões Consolidadas no `/grill-me`
1. **Sistema Visual:** Obsidian Dark (`#09090B` / `#111113` / `#18181B`) com acento Esmeralda (`#10B981`) e modo claro calibrado (*Zinc Paper* `#FAFAFA` / `#FFFFFF`) alternável via toggle na Topbar.
2. **Regra 0 (Intocáveis):** Nenhuma alteração foi feita no motor fiscal (`src/lib/fiscal/`), SQLite (`src/lib/receita-db/`), Excel (`src/lib/excel/`), `config/parametros_fiscais.json`, `data/receita/` ou arquivos `*.test.ts`.
3. **Navegação & Persistência:** Troca instantânea em memória sincronizada na URL (`/` e `?tab=auditoria|simulador|parametros`, com compatibilidade `?tab=lote`) e overrides de sessão persistidos localmente sem gravar em disco sobre `config/parametros_fiscais.json`.

## 2. Principais Implementações
- **Tipografia e Tokens (`src/app/layout.tsx`, `src/app/globals.css`):** Fontes `Geist` e `Geist_Mono` configuradas via `next/font/google`, tokens CSS semânticos (`--obs-*`), glow radial esmeralda, dot-grid com `mask-image`, `font-mono tabular-nums` aplicado em valores financeiros/alíquotas/NCM e animações curtas (`150ms`–`180ms` `ease-out`) para Drawer, diálogos e pulso do ticker.
- **Topbar Minimalista (`src/components/layout/header-global.tsx`):** Altura fixa `56px` (`h-14`), monograma clicável, popover de ano-base (`2027`–`2033`), Segmented Pill Nav (`Início`, `Auditoria · N`, `Simulador`, `Parâmetros`), pill `● Base RFB` com popover de metadados, botão `Ctrl K` e toggle Sol/Lua.
- **Tela Inicial Cockpit (`src/components/cockpit/tela-inicial.tsx`):**
  - Enquadramento above-the-fold (`min-h-[calc(100vh-56px)] max-w-5xl`).
  - **Live Fiscal Ticker** com equação dinâmica do exercício + switch `IVA na base ICMS/ISS` (Cenário A vs. Cenário B).
  - **Dropzone Tátil** para `.xlsx`/`.csv` com modal De-Para (`src/components/auditoria/upload-mapper.tsx`), botão **Carregar lote de teste (12 cenários)** (`src/components/auditoria/lote-teste-12.ts`) e download da planilha modelo.
  - **Bento Inferior:** **Teste Relâmpago** conectado diretamente ao motor `auditarItem` (`decimal.js`) + **Radar NCM / NBS** conectado a `/api/catalogo?incluirRegra=true` com 3 chips rápidos (`1006.30.21`, `2710.19.21`, `4015.12.00`) e badges de 3 estados (`src/components/ui/fiscal-badge.tsx`).
- **Command Menu & Atalhos de Pregoeiro (`src/components/layout/command-menu.tsx`, `src/components/auditoria/tabela-auditoria.tsx`, `src/components/auditoria/drawer-detalhe.tsx`):**
  - `Ctrl+K` / `Cmd+K`: menu de comandos + busca instantânea NCM/NBS.
  - `Alt+1..4`: troca direta entre as 4 guias; `/`: foca o campo de busca da guia ativa.
  - `↑`/`↓` + `Enter` / `Esc` na tabela de Auditoria; `Ctrl+Shift+C` para copiar a memória de cálculo no Drawer.
- **Coesão Obsidian nas Guias (`Auditoria`, `Simulador`, `Parâmetros`):** 4 KPI cards com skeletons, filtros em pills por badge, Drawer animado com comparativo Cenário A vs. B e bloco monoespaçado de memória de cálculo, Simulador sticky em 2 colunas e Parâmetros em layout Linear (`max-w-3xl`).

## 3. Verificação
- Suíte Vitest (`npm test`) e build de produção (`npm run build`) executados após todas as edições.
