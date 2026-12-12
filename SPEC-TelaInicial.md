# SPEC DE DIREÇÃO DE ARTE & UI/UX — OBSIDIAN DARK
**Projeto:** Auditor Tributário de Licitações 2027 (Next.js Fullstack Local)  
**Objetivo:** Elevar a interface para o padrão "Cockpit de Precisão" (estética *Obsidian Fintech*: Linear / Raycast / Vercel), com foco absoluto em uma **Tela Inicial de alto impacto** (100% visível sem scroll em desktop) seguida por navegação limpa em guias intuitivas.

---

## 0. REGRAS DE SEGURANÇA E ESCOPO PARA O AGENTE

1. **NÃO mexer na lógica que já funciona:** Preserve integralmente o motor fiscal (`decimal.js`), as consultas ao SQLite da Receita (`better-sqlite3`), o importador/exportador Excel (`exceljs`), `config/parametros_fiscais.json` e a suíte de testes. Esta tarefa é **estritamente de Direção de Arte, Arquitetura de Navegação e Camada de UI**.
2. **Inspeção antes de editar:** Antes de alterar arquivos, leia a estrutura atual de `src/app/`, `src/components/` e `tailwind.config.*` / `globals.css`. Se algum componente ou endpoint (como o carregamento do lote de teste ou o autocomplete de NCM) ainda não existir, faça um **mini Grill-Me de no máximo 4 perguntas objetivas com Default recomendado** antes de codar.
3. **Critério de conclusão:** `npm run build` e todos os testes unitários existentes devem continuar passando sem regressões.

---

## 1. SISTEMA VISUAL — TOKENS "OBSIDIAN DARK"

O **Dark Mode (Obsidian)** é a identidade primária (default na abertura do app). O Light Mode pode continuar disponível via toggle discreto na topbar, mas toda a calibração de contraste, bordas e brilho deve ser construída primeiro para o Obsidian Dark.

### 1.1. Paleta de Superfícies e Bordas
Profundidade criada por **contraste de camadas + bordas de 1px** (nunca por sombras pesadas).

| Token | Hex / Classe Tailwind | Uso |
|---|---|---|
| **Canvas (Fundo Base)** | `#09090B` (`bg-[#09090B]`) | Fundo global da aplicação |
| **Superfície 1 (Cards / Dropzone)** | `#111113` (`bg-[#111113]`) | Containers principais, widgets Bento, Drawer |
| **Superfície 2 (Elevado / Inputs)** | `#18181B` (`bg-[#18181B]`) | Inputs, pills ativas, hover de linhas, popovers |
| **Borda Estrutural** | `border-white/[0.08]` | Contorno padrão de todos os cards e divisores |
| **Borda Hover / Foco** | `border-white/[0.16]` | Estado interativo neutro |
| **Hairline Top Highlight** | `shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]` | Acabamento superior sutil nos cards principais |
| **Texto Primário** | `#FAFAFA` (`text-zinc-50`) | Títulos, valores principais |
| **Texto Secundário** | `#A1A1AA` (`text-zinc-400`) | Descrições, subtítulos, labels |
| **Texto Terciário** | `#71717A` (`text-zinc-500`) | Metadados, eyebrows, placeholders |

### 1.2. Cor de Destaque e Paleta Semântica Fiscal
**Regra rígida:** Fora a base neutra Obsidian e o acento Esmeralda de ação primária, **cor viva só entra onde existe significado fiscal**.

* **CTA / Acento Principal (Esmeralda Cirúrgico):** `#10B981` (`bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-medium`). Glow ambiental máximo: `rgba(16, 185, 129, 0.10)`.
* **Badges Fiscais (sempre estilo pill translúcida com borda 1px e texto em mono `11px`):**
  * `OK` / Economia: `bg-emerald-500/10 text-emerald-400 border border-emerald-500/25`
  * `REDUTOR_ESQUECIDO`: `bg-rose-500/10 text-rose-400 border border-rose-500/25`
  * `DIVERGENCIA_BASE`: `bg-amber-500/10 text-amber-400 border border-amber-500/25`
  * `SIMPLES_REDUTOR_INDEVIDO`: `bg-orange-500/10 text-orange-400 border border-orange-500/25`
  * `REVISAO_MANUAL_NCM`: `bg-sky-500/10 text-sky-400 border border-sky-500/25`
  * `DIVERGENCIA_VALOR`: `bg-red-500/10 text-red-400 border border-red-500/25`

### 1.3. Tipografia (`next/font/google`)
* **UI & Display:** `Geist` (fallback: `Inter`). Títulos principais com `font-semibold tracking-[-0.025em]` (evitar `font-extrabold`).
* **Dados, Dinheiro & Códigos:** `Geist_Mono` (fallback: `JetBrains_Mono`).
* **Regra Obrigatória:** Aplicar `font-mono tabular-nums` em **100% dos valores em R$, alíquotas %, diferenças, códigos NCM/NBS e equações tributárias** para alinhamento vertical perfeito e zero "tremor" ao recalcular.

---

## 2. ARQUITETURA DE NAVEGAÇÃO (TOPBAR MINIMALISTA)

**Sem sidebar lateral fixa.** Toda a navegação vive em uma **Topbar fixa de 56px (`h-14`)** com `sticky top-0 z-40 bg-[#09090B]/80 backdrop-blur-md border-b border-white/[0.08]`.

* **Esquerda — Identidade & Exercício:**
  * Monograma minimalista (`28x28`, `rounded-lg bg-white/[0.05] border border-white/[0.10]` com ícone geométrico em esmeralda) + nome curto em `text-sm font-semibold tracking-tight text-zinc-100`.
  * Pill clicável de ano-base (`2027`) em `font-mono text-xs` que abre popover compacto para alternar ano (`2027`, `2028`, `2029`...) lido de `parametros_fiscais.json`.
* **Centro — Navegação por Guias Segmentadas (Segmented Pill Nav):**
  * Container: `flex items-center gap-1 p-1 rounded-full bg-white/[0.04] border border-white/[0.06]`.
  * 4 guias intuitivas:
    1. `Início` (Tela Inicial / Cockpit)
    2. `Auditoria` (exibe contador sutil em mono quando há planilha carregada, ex.: `Auditoria · 12`)
    3. `Simulador` (Item avulso completo)
    4. `Parâmetros` (Configurações fiscais)
  * Guia ativa: `bg-white/[0.10] text-zinc-50 rounded-full` com transição suave (`transition-all duration-150`).
* **Direita — Status Vivo & Utilitários:**
  * **Indicador da Base Oficial:** Pill discreta `● Base RFB` com ponto esmeralda pulsante (`h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse`) e tooltip mostrando data, release e commit de `data/receita/metadata.json`.
  * **Atalho `Ctrl K`:** Botão compacto (`kbd`) que abre um Command Menu (`cmdk` / shadcn `CommandDialog`) para saltar entre guias, buscar NCM rápido ou alternar a flag `IVA na base`.
  * **Toggle de Tema:** Ícone discreto (sol/lua) no extremo direito.

---

## 3. TELA INICIAL — "COCKPIT DE PRECISÃO" (FOCO PRINCIPAL)

### 3.1. Enquadramento & Atmosfera
* **Regra Above-the-Fold:** A tela inicial inteira deve caber confortavelmente em **100% da viewport desktop (`1440×900` / `1920×1080`) sem scroll obrigatório**: `min-h-[calc(100vh-56px)] max-w-5xl mx-auto px-6 py-6 flex flex-col justify-center gap-5`.
* **Textura de Fundo do Canvas (sutil, quase tátil):**
  * Glow radial superior muito discreto: `radial-gradient(ellipse 65% 40% at 50% -15%, rgba(16, 185, 129, 0.11), transparent 70%)`.
  * Dot-grid sutil no fundo (`radial-gradient(rgba(255,255,255,0.045) 1px, transparent 1px)`, `background-size: 24px 24px`) com `mask-image` esmaecendo nas bordas.

### 3.2. Bloco 1 — Cabeçalho Compacto + Faixa Tributária Viva
* **Eyebrow:** `font-mono text-[11px] uppercase tracking-[0.16em] text-zinc-500` → `LC 214/2025 · RES. SENADO 61/2026 · EXERCÍCIO 2027`
* **Título (H1):** `text-3xl sm:text-4xl font-semibold tracking-[-0.03em] text-zinc-50` → `Auditoria Tributária de Licitações` (sem texto de marketing genérico abaixo).
* **Faixa Tributária Viva (Live Fiscal Ticker):**
  * Barra horizontal: `rounded-xl bg-[#111113] border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3`.
  * **Lado Esquerdo (Equação Viva em `font-mono text-xs tabular-nums`):**
    `CBS 10,40%` `+` `IBS 0,10%` `→` `Redutor Gov. -39,70%` `=` pill destacada em esmeralda **`6,3315% efetivo`** *(valores lidos dinamicamente de `parametros_fiscais.json`)*.
  * **Lado Direito (Switch Global Interativo):**
    Switch `IVA na base ICMS/ISS` com rótulo de estado claro (`Cenário A: Conservador` vs. `Cenário B: IVA na base`). Ao alternar o switch, a barra dá um feedback visual curto e **recalcula imediatamente** o Mini-Simulador do Bloco 3 e a guia `Auditoria`.

### 3.3. Bloco 2 — Palco Central: Dropzone Tátil (Protagonista)
* Container principal: `relative rounded-2xl bg-[#111113] border border-dashed border-white/[0.15] hover:border-emerald-500/45 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)] px-8 py-9 transition-all duration-150`.
* **Estado Idle:**
  * Ícone fino de planilha/upload dentro de container `h-12 w-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto`.
  * Chamada principal (`text-lg font-medium text-zinc-100`): `Arraste a planilha da proposta para auditar`
  * Linha técnica (`text-xs text-zinc-400`): `Aceita .xlsx e .csv · Processamento 100% local via motor decimal.js + base SQLite RFB`
  * **Barra de Ações (centralizada, 3 níveis claros):**
    1. Botão Primário (`bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-medium rounded-lg px-4 h-9`): `Selecionar arquivo`
    2. Botão Secundário (`bg-white/[0.05] hover:bg-white/[0.09] text-zinc-200 border border-white/[0.10] rounded-lg px-4 h-9`): `Carregar lote de teste (12 cenários)` *(carrega os 12 casos armadilha em 1 clique e transiciona direto para a guia `Auditoria`)*
    3. Link Terciário discreto (`text-xs text-zinc-500 hover:text-zinc-300 underline-offset-4 hover:underline`): `Baixar planilha modelo (.xlsx)`
* **Estado Drag-Over:**
  * Borda vira `border-solid border-emerald-400`, fundo recebe `bg-emerald-500/[0.06]`, leve `scale-[1.005]` e texto muda para `Solte o arquivo para iniciar a auditoria imediata`.
* **Comportamento pós-upload:** Ao processar o arquivo com sucesso, navega automaticamente para a guia `Auditoria` mantendo os dados em estado global para o usuário ir e voltar entre guias sem perder a planilha carregada.

### 3.4. Bloco 3 — Linha Bento Inferior (2 Micro-Widgets Vivos)
Grid responsivo `grid-cols-1 md:grid-cols-2 gap-4`. Cada card segue: `rounded-xl bg-[#111113] border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] p-5 flex flex-col justify-between gap-3`.

#### Card Esquerdo — Teste Relâmpago (Mini-Simulador Inline)
* **Header:** Ícone raio (`Zap`, 14px, emerald) + `Teste Relâmpago` (`text-xs font-medium text-zinc-300`) + botão link à direita `Simulador completo →` (navega para `Simulador` levando o valor digitado).
* **Controle Compacto:**
  * Input monetário grande em `font-mono text-lg tabular-nums bg-[#18181B] border border-white/[0.08] rounded-lg px-3 py-2` (default inicial: `10.000,00`, editável em tempo real).
  * Segmented toggle mini ao lado: `Mercadoria 18%` | `Serviço 5%`.
* **Saída Instantânea (calculada pelo motor real `decimal.js`, reagindo ao Switch do topo):**
  * Dois blocos numéricos lado a lado em `font-mono tabular-nums`:
    * `Com redutor (6,33%)` → valor auditado em `text-zinc-100`
    * `Sem redutor (10,50%)` → valor cheio em `text-zinc-400`
  * Rodapé destacado em esmeralda (`text-xs font-mono text-emerald-400 bg-emerald-500/[0.08] border border-emerald-500/20 rounded-lg px-3 py-1.5 flex justify-between`):
    `Economia do redutor (39,7%)` | **`- R$ 416,85`** (recalculado ao vivo conforme o valor e a flag).

#### Card Direito — Radar NCM / NBS (Busca Direta no SQLite da Receita)
* **Header:** Ícone lupa/database (`14px`, zinc-400) + `Radar NCM / NBS` + contador real em mono (`text-[11px] font-mono text-zinc-500`: ex. `X.XXX regras locais`).
* **Input de Busca Instantânea:** `bg-[#18181B] border border-white/[0.08] rounded-lg px-3 py-2 text-sm` com placeholder `Buscar NCM ou produto... (ex: 1006, diesel, luva)` e debounce de `150ms`.
* **Estado Vazio (Chips de Teste Rápido):** Exibe 3 chips clicáveis discretos (`1006.30.21 · Arroz`, `2710.19.21 · Diesel`, `4015.12.00 · Luva`) — clicar preenche a busca e mostra a regra real vinda do SQLite na hora.
* **Estado com Resultados:** Lista enxuta de até 3 itens (`divide-y divide-white/[0.06]`), cada linha mostrando código em `font-mono text-xs text-zinc-200`, descrição truncada em 1 linha (`truncate text-xs text-zinc-400`) e o badge da regra retornada pelo lookup de 3 estados (`Cesta Básica · 0%`, `Saúde · -60%`, `Monofásico`, `Revisão Manual`, `Padrão`). Clicar em um resultado abre ele direto no `Simulador`.

---

## 4. COESÃO VISUAL NAS DEMAIS GUIAS

Todas as demais guias herdam exatamente os mesmos tokens Obsidian (`#09090B` + `#111113` + `border-white/[0.08]` + `font-mono tabular-nums`):

* **Guia `Auditoria`:**
  * Faixa superior com **4 KPI Cards enxutos** (`Total Proposto`, `Total Auditado`, `Economia / Divergência`, `Alertas Críticos`) + botão `Exportar Excel (.xlsx)` em esmeralda.
  * Barra de filtros rápidos em **pills clicáveis por badge** (`Todos`, `OK`, `Redutor Esquecido`, `Divergência Base`, `Revisão NCM`, `Simples Indevido`) + busca por descrição/NCM.
  * Tabela TanStack limpa, linhas com `hover:bg-white/[0.03]`, coluna `Diferença` com cor semântica apenas quando fora da tolerância.
  * **Drawer Lateral (`Sheet`):** `bg-[#111113] border-l border-white/[0.08]`, com seletores de exceção/NCM no topo, comparativo Cenário A vs. B lado a lado e **Memória de Cálculo** estilizada em bloco monoespaçado (`bg-[#09090B] border border-white/[0.08] rounded-xl p-4`) com botão `Copiar memória` com feedback visual (`Copiado ✓`).
* **Guia `Simulador`:**
  * Split layout 2 colunas (`lg:grid-cols-12`: 5 colunas de entrada à esquerda, 7 colunas de resultado sticky à direita) exibindo comparação visual entre Cenário A, Cenário B e custo sem redutor, mais memória de cálculo copiável.
* **Guia `Parâmetros`:**
  * Layout de painel de configurações estilo Linear (`max-w-3xl mx-auto`), seções separadas por divisores finos `border-white/[0.08]`, rótulo à esquerda e controle numérico em `font-mono` alinhado à direita, sem poluição de cards aninhados.

---

## 5. MICRO-INTERAÇÕES E ANTI-PADRÕES PROIBIDOS

### Obrigatório
* Transições curtas e secas: `transition-colors duration-150 ease-out` (nada elástico ou lento).
* Anéis de foco cirúrgicos: `focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-500/60`.
* Hierarquia consistente de raios: `rounded-2xl` (Dropzone), `rounded-xl` (Bento / Ticker / Bloco Memória), `rounded-lg` (Inputs / Botões), `rounded-full` (Pills / Nav / Badges).

### Estritamente Proibido (Zero "AI Slop")
* **PROIBIDO** usar gradientes roxo/azul/rosa neon ou textos com gradiente arco-íris.
* **PROIBIDO** usar sombras difusas pesadas (`shadow-xl`, `shadow-2xl`).
* **PROIBIDO** aninhar card dentro de card dentro de card (máximo 2 níveis de superfície).
* **PROIBIDO** adicionar textos introdutórios longos, cards de "Como funciona em 3 passos" ou copy genérica de landing page.
* **PROIBIDO** renderizar qualquer valor financeiro, percentual ou NCM sem `font-mono tabular-nums`.