# **SPEC TASK UX — Navegação Guiada "O que está na sua mesa?" (Opção 3\)**

**Projeto:** auditor-tributos-licitacoes (Next.js App Router · React · TypeScript · Tailwind CSS · Vitest)

**Objetivo:** Remover integralmente a barra de abas e o dropdown de módulos do cabeçalho superior, substituindo o menu técnico por uma navegação orientada a objetos físicos ("O que você tem em mãos?" → "O que você quer fazer?"), acessível tanto na tela inicial quanto por uma pílula flutuante discreta e pelo breadcrumb do topo.

**Diretriz Muquirana (Economia Máxima de Tokens & UX em 1º Lugar):**

* **ZERO** novas dependências npm.  
* **ZERO** alterações nos motores fiscais, rotas de API, banco SQLite, Excel ou tipos centrais (src/types/auditoria.ts, src/lib/fiscal/\* exceto guias-ajuda.ts, src/lib/excel/*, src/lib/receita-db/*, src/app/api/\* e todos os painéis internos de auditoria/simulador/consulta/equalizador/reequilibrio/pesquisa/nota-fiscal são INTOCÁVEIS).  
* **100% compatível com o estado atual da branch:** o subagente scout verifica quais abas já existem em AbaNavegacao (ex.: pesquisa, nota-fiscal) e quais ainda estão como futuras, evitando qualquer erro de TypeScript no build.

# **1\. Mapa Cirúrgico (1 Criado \+ 4 Edições Mínimas)**

**Escopo de Leitura (via subagente scout):** CODEBASE\_INDEX.md, src/components/providers/auditor-context.tsx (apenas tipo AbaNavegacao e campos de useAuditor), src/components/layout/header-global.tsx, src/components/cockpit/tela-inicial.tsx, src/app/page.tsx e src/lib/fiscal/guias-ajuda.ts (apenas chave inicio).

| Ação | Caminho do Arquivo | Escopo Exato |
| :---- | :---- | :---- |
| Criar | src/components/layout/seletor-tarefa.tsx | Componente unificado SeletorTarefa (modo inline para a tela Início e modo modal para troca rápida) \+ BotaoFlutuanteTarefa \+ persistência das 3 tarefas recentes em localStorage. |
| Editar | src/components/layout/header-global.tsx | Remover barra central de abas e dropdown Módulos; transformar o topo em faixa fina de contexto com Logo, Breadcrumb \+ botão "Trocar tarefa" à esquerda, e pílula clicável "2027 · UF" (abre Parâmetros) \+ Base RFB \+ Ctrl K à direita. |
| Editar | src/components/cockpit/tela-inicial.tsx | Promover SeletorTarefa em modo inline como destaque principal ("O que está na sua mesa?"), mantendo logo abaixo a dropzone rápida de Excel e a consulta NCM/NBS de forma compacta; remover a barra antiga de 4 chips no rodapé. |
| Editar | src/app/page.tsx | Controlar abertura/fechamento do modal SeletorTarefa (via evento ou estado em ShellAplicacao), renderizar BotaoFlutuanteTarefa fora da tela Início, adicionar pb-20 no container principal para nunca sobrepor botões de rodapé e suportar fechamento no Esc. |
| Editar | src/lib/fiscal/guias-ajuda.ts | Atualizar a chave inicio explicando a navegação em 2 cliques ("Escolha o que está na sua mesa e depois o que deseja fazer") e o botão flutuante "Trocar tarefa". |

# **2\. Arquitetura do Componente src/components/layout/seletor-tarefa.tsx**

Seguir 100% o padrão visual Obsidian Dark \+ Cobalt Blue (fundo \#09090B, cards \#111113, bordas border-white/\[0.08\], destaque ativo em blue-500/blue-600, zero jargão de TI).

# **2.1. Mapa de Objetos Físicos → Ações Concretas (Lei de Hick)**

O seletor divide a escolha em 2 colunas visuais (empilhadas em mobile):

## **Coluna Esquerda — "1. O que você tem em mãos?"**

5 botões grandes com ícone lucide-react, título direto e subtítulo de 1 linha:

* **Um preço ou lance** — "No chat do pregão, proposta ou cotação avulsa"  
* **Uma planilha Excel** — "Lista de itens de um fornecedor (.xlsx ou .csv)"  
* **Orçamentos de 2026** — "Cotações antigas para montar ETP ou Termo de Referência"  
* **Um contrato de serviço** — "Terceirização contínua (limpeza, vigilância, apoio)"  
* **Uma Nota Fiscal** — "Arquivo XML ou DANFE para conferir antes de pagar"

## **Coluna Direita — "2. O que você quer fazer?"**

Atualiza em 0ms ao clicar no item da esquerda; no carregamento inicial já traz "Um preço ou lance" selecionado por padrão para a direita nunca aparecer vazia:

* **Um preço ou lance** (3 cards clicáveis):  
  * **Conferir se o lance está justo** ("Descubra na hora se o fornecedor aplicou o desconto de 39,7% e copie a mensagem pro chat") → aba consulta  
  * **Comparar dois ou mais fornecedores** ("Compare Simples Nacional vs. Lucro Real/Presumido em pé de igualdade") → aba equalizador  
  * **Montar preço justo ou abrir impostos** ("Simule um item completo com frete, IPI ou abra um preço final por dentro") → aba simulador  
* **Uma planilha Excel** (1 card principal em destaque):  
  * **Auditar todos os itens da planilha** ("Envie o Excel/CSV, confira a prévia automática e baixe o relatório auditado") → aba lote (se já houver lote carregado na sessão, mostrar badge discreto "X itens carregados")  
* **Orçamentos de 2026** (1 card principal):  
  * **Converter e limpar preços de 2026 para 2027** ("Expurgue PIS/Cofins, limpe preços fora da curva e copie a justificativa pro ETP") → aba pesquisa (se ainda não existir em AbaNavegacao, exibir tag "Em breve" desabilitada)  
* **Um contrato de serviço** (1 card principal):  
  * **Ver se o contrato sobe ou cai em 2027** ("Calcule o reequilíbrio da IN 05/2017 conforme o Acórdão 3.290/2026-TCU") → aba reequilibrio  
* **Uma Nota Fiscal** (1 card principal):  
  * **Conferir NF-e (XML) ou DANFE antes de pagar** ("Verifique se o desconto público de 39,7% e os impostos da nota estão corretos") → aba nota-fiscal (checar dinamicamente se nota-fiscal já existe em AbaNavegacao; se ainda não existir na branch atual, renderizar com badge "Em breve" e estado desabilitado sem quebrar o build)

# **2.2. Atalho "Voltar rápido" (Zero Burocracia no Uso Diário)**

* Sempre que o usuário abrir uma tarefa, registrar o ID da aba em localStorage na chave auditor\_tarefas\_recentes\_v1 (guardando até 3 tarefas únicas mais recentes, ignorando inicio e parametros, protegido por try/catch para ambiente SSR/privado).  
* No topo do **modo modal**, se houver tarefas recentes, exibir uma faixa fina: **Recentes:** seguida de até 3 chips de 1 clique (ex.: "Conferir lance" · "Auditar planilha" · "Reequilibrar contrato") — dando velocidade de 1 clique para quem já usa o sistema todo dia.  
* No rodapé discreto do modal, incluir 2 links utilitários: **Configurar UF e alíquotas (Parâmetros)** e **Busca rápida (Ctrl K)**.

# **2.3. Pílula Flutuante (BotaoFlutuanteTarefa)**

* Exibida somente quando o usuário está dentro de uma tarefa (ou seja, oculta na tela Início porque lá o seletor já aparece aberto na página).  
* Posicionada fixa no canto inferior direito: fixed bottom-5 right-5 z-40.  
* Visual Obsidian elegante e chamativo na medida certa: bg-\[\#111113\]/95 backdrop-blur-md border border-blue-500/40 shadow-lg shadow-black/50 hover:border-blue-400 text-zinc-100 rounded-full px-4 py-2.5.  
* Conteúdo: ícone Sparkles/Compass em azul Cobalt \+ texto **"O que quer fazer?"** (ou "Trocar tarefa") \+ micro-dica de atalho visual.  
* Em telas pequenas (mobile), manter compacta sem cobrir o conteúdo.

# **2.4. Interação, Acessibilidade e Teclado**

* Fechar modal no Esc ou clicando no backdrop escuro (bg-black/70 backdrop-blur-sm).  
* Atalho global opcional Alt+M (ignorar se o foco estiver em input/textarea/select) para abrir/fechar o seletor em qualquer tela.  
* Navegação instantânea (0ms): ao clicar em uma ação na Coluna Direita, chama setAbaAtiva(aba), registra em recentes e fecha o modal imediatamente.

# **3\. Faixa Superior Minimalista (src/components/layout/header-global.tsx)**

Remover 100% da barra central de abas (GUIAS\_PRINCIPAIS e o dropdown MODULOS\_EM\_BREVE) para liberar espaço visual e eliminar o vocabulário técnico do topo.

# **3.1. Estrutura da Nova Barra Superior (1 linha limpa, altura enxuta)**

## **Esquerda**

* Botão da marca **Auditor 2027** (clicar leva para aba inicio).  
* Quando abaAtiva \!== 'inicio': separador discreto / \+ **nome humano da tarefa atual** (ex.: "Conferir lance no pregão", "Auditar planilha Excel", "Simular preço completo", "Parâmetros do sistema") \+ botão pill discreto **"Trocar tarefa"** (chama onAbrirSeletorTarefa()).

## **Direita (Contexto & Utilidades)**

* **Pílula de Contexto clicável:** combina ano \+ UF ativos (ex.: **2027 · MG**) com tooltip/title "Clique para alterar UF, alíquotas e parâmetros" — clicar leva direto para a aba parametros (substituindo de forma óbvia a antiga aba Parâmetros que saiu do menu; manter também seletor rápido de ano ou permitir alternar ano/UF na tela de Parâmetros sem perder funcionalidade).  
* Indicador **● Base RFB** (status offline/online da base oficial).  
* Botão **Ctrl K** (abre CommandMenu).  
* Botão de alternância de tema (se já existir no header atual — preservar integralmente).

# **4\. Integração na Tela Início e no Shell (tela-inicial.tsx e page.tsx)**

# **4.1. src/components/cockpit/tela-inicial.tsx**

* Manter o cabeçalho acolhedor e a faixa fina de regra 2027 (Imposto Público 6,33% \+ Cenário A/B).  
* Inserir **SeletorTarefa modo="inline"** logo no destaque principal da página ("O que está na sua mesa agora?").  
* Abaixo do seletor, manter uma linha compacta de 2 cards utilitários lado a lado:  
  * Esquerda: **Dropzone rápida de Excel** ("Já está com a planilha pronta? Arraste aqui para ir direto") reutilizando o mesmo fluxo atual de DeParaModal.  
  * Direita: **Consultar Produto ou Serviço (NCM / NBS)** (busca rápida na tabela da Receita com os chips Arroz / Diesel / Luva).  
* Remover a barra antiga de 4 chips no rodapé ("Ou ir direto para...") porque o seletor principal já cumpre esse papel com muito mais clareza.

# **4.2. src/app/page.tsx**

* Adicionar estado seletorAberto (boolean, default false) em ShellAplicacao.  
* Passar onAbrirSeletor={() \=\> setSeletorAberto(true)} para HeaderGlobal.  
* Renderizar SeletorTarefa modo="modal" aberto={seletorAberto} onFechar={() \=\> setSeletorAberto(false)} e BotaoFlutuanteTarefa (quando abaAtiva \!== 'inicio').  
* Garantir padding inferior seguro (pb-20) no container principal das telas para que a pílula flutuante no canto inferior direito nunca fique por cima de botões de ação (como "Copiar Nota Técnica" ou "Copiar parecer").

# **5\. Prompt Pronto de Execução (1 Tiro — Pipeline de Subagentes)**

Cole o bloco abaixo no Google Antigravity na raiz do repositório auditor-tributos-licitacoes (preferencialmente na branch feat/ux-seletor-mesa, após criar o backup da aparência atual):t  
Implemente a Task UX "Navegação Guiada — O que está na sua mesa? (Opção 3)" conforme o SPEC anexo usando estritamente os subagentes de .agents/agents/:

1. Invoque o subagente scout (somente leitura) para mapear apenas auditor-context.tsx (AbaNavegacao e useAuditor), header-global.tsx, tela-inicial.tsx, page.tsx e guias-ajuda.ts (chave inicio). Verifique exatamente quais abas já existem em AbaNavegacao na branch atual.  
2. Implemente o 1 arquivo novo (src/components/layout/seletor-tarefa.tsx) e as 4 edições mínimas (header-global.tsx, tela-inicial.tsx, page.tsx e guias-ajuda.ts) em modo Ponytail: zero nova dependência npm, zero alteração em src/types/auditoria.ts, motores fiscais, rotas /api/\* ou painéis internos, 100% Obsidian Dark \+ Cobalt Blue, linguagem à prova de leigo, atalho de 3 tarefas recentes em localStorage e pílula flutuante com pb-20 para não sobrepor botões de rodapé.  
3. Rode npm run test \-- \--reporter=dot, npm run build e npm run map.  
4. Invoque o subagente fiscal-reviewer para auditar o git diff e corrija qualquer bloqueante antes de concluir.

```

# 6. Critérios de Aceite e Smoke Test (60 Segundos)

* **Topo limpo:** confirmar que todas as abas antigas e o dropdown Módulos sumiram do cabeçalho, restando apenas Marca + Breadcrumb/"Trocar tarefa" na esquerda e Contexto clicável (2027 · UF → Parâmetros) + Base RFB + Ctrl K na direita.
* **Tela Início (2 cliques sem jargão):** abrir o Início, clicar nos 5 objetos físicos da coluna esquerda e confirmar atualização instantânea (0ms) das ações na coluna direita.
* **Pílula flutuante + Recentes:** entrar em "Conferir se o lance está justo", confirmar que a pílula flutuante aparece no canto inferior direito sem cobrir nenhum botão de rodapé, clicar nela (ou em "Trocar tarefa" no topo) e verificar que a tarefa recém-visitada já aparece em "Recentes" para volta em 1 clique.
* **Acesso a Parâmetros e Ctrl K:** clicar na pílula 2027 · MG no canto superior direito para confirmar abertura da tela Parâmetros, e testar Esc fechando o modal e Ctrl K abrindo a busca normalmente.
* **Zero regressão:** npm run test 100% verde, npm run build limpo e git diff --stat confirmando que nenhum motor fiscal, API ou painel interno foi modificado.
```

