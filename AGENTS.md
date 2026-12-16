<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Protocolo de Economia de Contexto (Obrigatório)

- Antes de planejar features, sugerir melhorias ou rodar buscas (`grep`/`find`) no repositório, leia **primeiro** `CODEBASE_INDEX.md`.
- A partir do índice e das relações `Usa / Usado por`, selecione **apenas os arquivos mínimos necessários** para a task e abra somente eles.
- **PROIBIDO** ler `graphify-out/graph.json` ou `graphify-out/graph.html` diretamente no contexto.
- Após criar, renomear ou refatorar módulos relevantes, lembre de rodar `npm run map` (ou o script `build-index`) para manter `CODEBASE_INDEX.md` atualizado.


## Protocolo de Subagentes e Economia de Contexto (Obrigatório)
- **Regra de ouro:** NUNCA leia `graphify-out/graph.json` ou `graphify-out/graph.html`. Sempre comece por `CODEBASE_INDEX.md`.
- **Subagentes do workspace:** Definidos em `.agents/agents/` (`scout`, `qa-runner`, `fiscal-reviewer`). Invoque-os via `invoke_subagent`.
- **Tasks com 3+ arquivos ou novos módulos:** siga esta ordem fixa:
  1. **Explorar (`scout`):** delegue a leitura de `CODEBASE_INDEX.md` e dos arquivos-alvo ao subagente `scout` para receber um briefing enxuto (<= 40 linhas).
  2. **Implementar (Agente Principal):** edite somente os arquivos indicados no briefing, em modo Ponytail (simples, zero novas deps, 100% `decimal.js`, reaproveitando `fiscal-badge.tsx` e `campos-fiscais-meta.ts`).
  3. **Validar (`qa-runner`):** delegue `npm run test`, `npm run build` e `npm run map` ao subagente `qa-runner` para manter logs fora da janela principal.
  4. **Revisar (`fiscal-reviewer`):** delegue a auditoria do `git diff` ao subagente `fiscal-reviewer` antes de encerrar a task.
- **Micro-tasks (< 20 linhas em 1 arquivo já conhecido):** pule `scout` e `fiscal-reviewer`; edite direto e valide teste/build.
- **Linguagem à Prova de Leigo (Obrigatório em UI):** Escrever títulos, subtítulos, badges e ações em português prático de balcão (responder *"o que é isso?"* e *"o que faço agora?"*). Termos jurídicos/técnicos (acórdãos, artigos, `%MAT`, `cClassTrib`, `Tabela B.1`) ficam em badges secundários, notas técnicas copiáveis ou dentro de `<DicaCampo />` / `<BotaoComoUsar />`. Toda nova tela deve incluir `<BotaoComoUsar />` no topo.