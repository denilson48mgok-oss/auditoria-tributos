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
