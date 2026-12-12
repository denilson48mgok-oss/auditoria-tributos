# AJUSTE DE UI/UX — PALETA COBALT BLUE + TELA DE ENTRADA ("INICIAR OPERAÇÃO")

A tela atual do app (Cockpit com Topbar, Faixa Tributária, Dropzone e cards Bento) está ótima e deve ser preservada. Quero apenas **duas evoluções visuais/de fluxo**, sem alterar nenhuma regra do motor fiscal (`decimal.js`), consultas SQLite da Receita, importação/exportação Excel ou testes unitários.

---

## 1. TROCA DA COR DE ACENTO: DE ESMERALDA PARA AZUL COBALTO / ELÉTRICO

Substitua o verde-esmeralda (`emerald-*`) usado como cor de identidade/marca em toda a aplicação por **Azul Cobalto / Elétrico** calibrado para fundo Obsidian (`#09090B`):

### Tokens de Cor Atualizados
* **CTA Primário (Botões principais como "Selecionar arquivo" e "Exportar Excel"):**
  `bg-blue-600 hover:bg-blue-500 text-white font-medium shadow-[0_0_20px_-4px_rgba(37,99,235,0.55)]`
* **Acento Interativo (Ícones de destaque, logo, hover da dropzone, anéis de foco, switches ativos, links de ação):**
  `text-blue-400`, `border-blue-500/40`, `bg-blue-500/10`, `focus-visible:ring-blue-500/60`
* **Pill da Alíquota Efetiva no Ticker (`6,3315% efetivo`):**
  `bg-blue-500/10 text-blue-300 border border-blue-500/30`
* **Glow Ambiental do Canvas (topo do Cockpit):**
  Trocar o radial esmeralda por azul sutil: `radial-gradient(ellipse 65% 40% at 50% -15%, rgba(37, 99, 235, 0.14), transparent 70%)`

### Preservação Semântica (O que NÃO vira azul)
* **Manter verde (`emerald-400`) estritamente para significado semântico:**
  * Ponto online da base (`● Base RFB`)
  * Badge fiscal `OK`
  * Indicadores de economia financeira positiva (ex.: `- R$ 416,85` no Teste Relâmpago e KPI de economia)
* **Ajuste anti-conflito de badge:** Alterar o badge `REVISAO_MANUAL_NCM` (antes azul/sky) para **violeta** (`bg-violet-500/10 text-violet-300 border border-violet-500/25`) para não se confundir com a nova cor primária da interface.

---

## 2. NOVA TELA DE ENTRADA (LAUNCH SCREEN / PORTAL ANTES DO COCKPIT)

Crie uma **Tela de Entrada em tela cheia (`100vh`, zero scroll)** exibida ao abrir a aplicação, **antes** de revelar o Cockpit atual. O layout segue uma composição centralizada minimalista e futurista:

### Estrutura Visual
1. **Atmosfera do Canvas (`#09090B`):**
   * Fundo escuro profundo com o mesmo dot-grid sutil (esmaecendo nas bordas) e um glow radial azul centrado atrás do botão principal (`rgba(37, 99, 235, 0.18)` + núcleo interno mais nítido `rgba(59, 130, 246, 0.12)`).
   * Opcional: moldura interna muito discreta (`inset-4 sm:inset-6 rounded-3xl border border-white/[0.06] pointer-events-none`) com pequenas marcações técnicas de canto (`corner ticks` em `white/15`), reforçando a estética de painel de precisão sem poluir.
   * **Sem Topbar nesta tela** — foco total na entrada.

2. **Topo Central — Identificação do Sistema / Operador:**
   * Eyebrow discreto em `font-mono text-[11px] uppercase tracking-[0.22em] text-zinc-500`:
     `REFORMA TRIBUTÁRIA · LC 214/2025 · EXERCÍCIO 2027`
   * Título principal (`text-2xl sm:text-3xl font-semibold tracking-[-0.02em] text-zinc-100`):
     `AUDITOR 2027`
   * Subtítulo leve (`text-sm text-zinc-400`): nome do operador ou unidade (configurável em `Parâmetros` / `localStorage`, com default limpo como `Setor de Licitações e Contratos` — editável discretamente sem quebrar o minimalismo).

3. **Centro Absoluto — Botão Circular Futurista "INICIAR OPERAÇÃO":**
   * Construir um botão circular protagonista (`w-56 h-56 sm:w-64 sm:h-64 rounded-full`) com estética *tech/orbital* contida e elegante (referência: interface de cockpit de precisão, não neon exagerado):
     * **Camada externa (Aura):** Glow difuso azul cobalto atrás do círculo (`blur-3xl`, pulso bem lento de 4s–6s em CSS).
     * **Anel orbital externo:** Círculo concêntrico ligeiramente maior (`-inset-4`) com borda tracejada ou arco parcial bem fino (`border border-blue-500/25`) girando muito devagar (`animate-[spin_28s_linear_infinite]`).
     * **Anel de precisão interno:** Borda de 1px nítida (`border-blue-400/35`) com `shadow-[inset_0_1px_1px_rgba(147,197,253,0.25),0_0_40px_-10px_rgba(37,99,235,0.45)]` e fundo radial escuro (`radial-gradient(circle at 50% 35%, #172554 0%, #0B1120 55%, #09090B 100%)`).
     * **Conteúdo interno centralizado:**
       * Ícone minimalista de energia / escudo / play técnico (`w-6 h-6 text-blue-400 mb-3`).
       * Texto principal em `font-mono text-xs sm:text-sm font-semibold uppercase tracking-[0.2em] text-zinc-50`: `INICIAR OPERAÇÃO`
       * Micro-legenda abaixo (`font-mono text-[10px] text-blue-300/70 mt-1.5`): `ENTER ↵`
     * **Estado Hover:** O glow externo intensifica suavemente, o anel orbital acelera sutilmente ou ilumina (`border-blue-400/60`), escala discreta (`scale-[1.03]`), e o texto ganha leve brilho azul.
     * **Estado Active (Clique):** `scale-[0.98]` seco.

4. **Rodapé Discreto (Opcional, 1 linha fina):**
   * Apenas o status real da base local carregada em `font-mono text-[11px] text-zinc-500`:
     `● Base RFB Offline pronta · 16.399 regras carregadas` (puxando a contagem real do SQLite).

### Comportamento e Transição
* **Ativação:** Clicar no botão `"INICIAR OPERAÇÃO"` ou pressionar `Enter` dispara uma transição suave (`opacity 0` + leve `scale(1.04)` em `300ms ease-out`) revelando imediatamente o Cockpit principal (na guia `Início`).
* **Persistência na sessão:** Usar estado de sessão (`sessionStorage`) para que recarregar a página ou navegar entre guias (`Início`, `Auditoria`, `Simulador`, `Parâmetros`) não jogue o usuário de volta para a tela de entrada sem querer; ao abrir o app em uma nova aba/execução, a Tela de Entrada aparece primeiro.
* **Retorno opcional:** Clicar no logo `Auditor 2027` na esquerda da Topbar (ou um ícone discreto) pode retornar à Tela de Entrada se o usuário quiser apresentar o sistema do zero.

---

## 3. VALIDAÇÃO FINAL
* Garantir que `npm run build` e todos os testes unitários do motor fiscal passem sem erros.
* Garantir que tanto a Tela de Entrada quanto o Cockpit fiquem 100% visíveis sem scroll vertical desnecessário em telas `1440×900` e `1920×1080`.