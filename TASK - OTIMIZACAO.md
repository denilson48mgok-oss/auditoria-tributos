# TASK: CRIAR ÍNDICE COMPACTO DE ARQUITETURA (`CODEBASE_INDEX.md`) + PROTOCOLO DE ECONOMIA DE CONTEXTO


## Objetivo

Transformar o grafo gerado pelo Graphify (`graphify-out/graph.json`) em um único arquivo ultracompacto na raiz do projeto (`CODEBASE_INDEX.md`) para orientar brainstormings e planejamento de tasks com consumo mínimo de tokens, evitando buscas amplas (`grep`) e estouro de contexto.

---
## PASSO 1 — INSPEÇÃO SEGURA (SEM ESTOURAR CONTEXTO)
1. **NÃO abra nem leia o arquivo `graphify-out/graph.json` inteiro** nem `graphify-out/graph.html`.
2. Use um comando curto de terminal (`node -e` ou `python -c`) para inspecionar apenas as chaves de topo, 3 nós de exemplo e 3 arestas de exemplo de `graphify-out/graph.json` (para mapear os nomes exatos dos campos: `nodes`, `links`/`edges`, `source_file`/`file`, `label`/`name`, `relation`, etc.).
3. Identifique a stack do projeto (`package.json` → usar Node `.mjs`; apenas Python → usar `.py`) e verifique quais arquivos de regras de agente existem na raiz (`AGENTS.md`, `CLAUDE.md`, `.antigravity/`, etc.).
4. Se `graphify-out/graph.json` ainda não existir no projeto, rode `graphify update .` (ou `graphify .`) se o CLI estiver disponível; caso não esteja instalado, construa o script lendo imports/exports diretamente dos arquivos fonte do projeto como fallback.
---
## PASSO 2 — CRIAR SCRIPT COMPILADOR DETERMINÍSTICO (ZERO LLM)
Crie `scripts/build-index.mjs` (em projetos Node) ou `scripts/build_index.py` (em projetos Python) que leia `graphify-out/graph.json` e gere `CODEBASE_INDEX.md` na raiz seguindo regras rígidas de poda:
### Regras de Filtragem (Crítico para manter o arquivo curto)
* **Incluir apenas arquivos internos do projeto** (ex.: `src/`, `app/`, `components/`, `lib/`, `scripts/`, `config/`, páginas e módulos reais).
* **Excluir completamente:** `node_modules`, `.next`, `dist`, `build`, `.venv`, `__pycache__`, `graphify-out`, arquivos estáticos/imagens, lockfiles e bibliotecas externas (`react`, `next`, `lucide-react`, `tailwindcss`, `zod`, stdlib, etc.).
* **Relações em 1 salto (somente internas):** para cada arquivo, liste apenas:
  * `Usa:` arquivos internos que ele importa/chama.
  * `Usado por:` arquivos internos que dependem dele (excluir arquivos `*.test.*` / `*.spec.*` desta lista para não poluir).
* **Símbolos enxutos:** no máximo os **6 principais símbolos** (funções, componentes, classes, rotas ou hooks) por arquivo. Se houver mais, resumir com `+N`.
* **Caminhos curtos:** remover prefixos redundantes quando óbvios dentro da seção, mas manter caminho identificável para abertura direta.
### Formato Obrigatório do `CODEBASE_INDEX.md`
1. **Cabeçalho (3 linhas):** nome do projeto, stack detectada, data de geração e total de arquivos mapeados.
2. **Seção `## Hubs Críticos`:** os **5 a 8 arquivos mais conectados** (maior soma de dependentes internos — *God Nodes* que exigem cuidado ao editar), com 1 frase curta de responsabilidade.
3. **Seções por Camada Arquitetural** (agrupadas automaticamente pelas pastas reais do repo, ex.: `Telas & Rotas`, `Componentes UI`, `Motor / Regras de Negócio`, `Dados / API / DB`, `Scripts & Config`).
4. **Bloco compacto por arquivo (máx. 3 linhas por arquivo):**
   ```markdown
   - `caminho/do/arquivo.ts` — resumo curto do papel (se houver no grafo/doc)
     - **Contém:** `SimboloA`, `SimboloB`, `SimboloC`
     - **Usa:** `ArquivoX`, `ArquivoY` | **Usado por:** `ArquivoZ`
(Omitir Usa: ou Usado por: quando vazios; não gerar linhas em branco desnecessárias.)
5. Meta de tamanho: manter o arquivo final enxuto (idealmente entre 100 e 350 linhas). Se o repo for muito grande (>120 arquivos), agrupar arquivos triviais (ex.: componentes base ui/) em uma única linha de lista.
PASSO 3 — COMANDO ÚNICO DE ATUALIZAÇÃO
•	Em projetos Node (package.json), adicione o script: "map": "graphify update . && node scripts/build-index.mjs" (e "map:index": "node scripts/build-index.mjs" para recompilar só o Markdown sem rodar o Graphify).
•	Em projetos Python, adicione o comando equivalente no Makefile ou instruções de 1 linha no topo do script (graphify update . && python scripts/build_index.py).
## PASSO 4 — GRAVAR PROTOCOLO DE ECONOMIA DE CONTEXTO NAS REGRAS DO AGENTE
Adicione (ou atualize sem apagar regras existentes) o bloco abaixo no AGENTS.md da raiz. Se existir CLAUDE.md separado, adicione lá também (ou aponte para o AGENTS.md para não duplicar manutenção):
## Protocolo de Economia de Contexto (Obrigatório)
- Antes de planejar features, sugerir melhorias ou rodar buscas (`grep`/`find`) no repositório, leia **primeiro** `CODEBASE_INDEX.md`.
- A partir do índice e das relações `Usa / Usado por`, selecione **apenas os arquivos mínimos necessários** para a task e abra somente eles.
- **PROIBIDO** ler `graphify-out/graph.json` ou `graphify-out/graph.html` diretamente no contexto.
- Após criar, renomear ou refatorar módulos relevantes, lembre de rodar `npm run map` (ou o script `build-index`) para manter `CODEBASE_INDEX.md` atualizado.


## PASSO 5 — EXECUTAR E VALIDAR

1.	Rode o script gerador agora e produza o CODEBASE_INDEX.md.
2.	Verifique e informe no final:
	- Total de linhas e tamanho em KB do CODEBASE_INDEX.md gerado.
	- Confirmação de que nenhuma biblioteca externa (react, node_modules, etc.) vazou para as relações.
	- Os 5 principais Hubs Críticos identificados.
3.	Não altere nenhum arquivo de lógica de negócio nem quebre testes ou build existentes.
‘

