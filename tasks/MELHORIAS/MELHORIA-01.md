# **MELHORIA 01 — Consulta Rápida \+ Módulo Equalizador de Propostas**

**Projeto:** `auditor-tributos-licitacoes` (Next.js App Router, TypeScript, Decimal.js, SQLite RFB)  
**Diretriz Central:** Zero novas dependências, zero rotas adicionais de API, sem modificações em `calculadora.ts` ou módulo Excel. Reutilização de `GET /api/catalogo` e `POST /api/simular`.

# **1\. Mapa Cirúrgico de Arquivos**

Arquivos de leitura obrigatória:

* `src/types/auditoria.ts`  
* `src/app/api/simular/route.ts` e `src/app/api/catalogo/route.ts`  
* `src/components/simulador/painel-simulador.tsx`  
* `src/components/providers/auditor-context.tsx`  
* `src/components/layout/header-global.tsx`  
* `src/app/page.tsx`  
* `src/lib/fiscal/arredondamento.ts`

| Operação | Caminho do Arquivo | Escopo da Alteração |
| :---- | :---- | :---- |
| **Criar** | `src/lib/fiscal/equalizador.ts` | Lógica de ranqueamento (2 a 4 propostas), delta R\$/% e gerador de texto para ata. Exclusivo `decimal.js`. |
| **Criar** | `src/lib/fiscal/__tests__/equalizador.test.ts` | Testes Vitest: desempate, Regular vs. Simples e virada de ranking por redutor esquecido. |
| **Criar** | `src/components/consulta/painel-consulta-rapida.tsx` | UI para conferência em sessão de pregão em tela única. |
| **Criar** | `src/components/modulos/painel-equalizador.tsx` | UI comparativa de múltiplos fornecedores. |
| **Editar** | `src/components/providers/auditor-context.tsx` | Inserção de `'consulta'` e `'equalizador'` no tipo `AbaNavegacao`. |
| **Editar** | `src/components/layout/header-global.tsx` | Adição da aba `Consulta Rápida` e menu dropdown `Módulos`. |
| **Editar** | `src/app/page.tsx` | Chaveamento dos novos componentes em `ConteudoAbas`. |

# **2\. Navegação (Topbar)**

Padrão visual: Obsidian Dark \+ Cobalt Blue (`#09090B`, `#111113`, `border-white/[0.08]`, `bg-blue-600`, `font-mono tabular-nums`).

Atualizações em `header-global.tsx`:

* Barra direta: `Início` · `Auditoria` · `Consulta Rápida` · `Simulador` · `Módulos ▾` · `Parâmetros`  
* Submenu `Módulos ▾`:  
  * `Equalizador de Propostas` (Ativo: redireciona para `'equalizador'`)  
  * `Reequilíbrio IN 05/2017 · TCU` (Inativo: tag `Em breve`)  
  * `Pesquisa 2026 → 2027` (Inativo: tag `Em breve`)  
  * `BDI Obras` (Inativo: tag `Em breve`)

# **3\. Feature A — Consulta Rápida (`painel-consulta-rapida.tsx`)**

Tela única para conferência em pregão (desktop sem scroll excessivo).

# **Entradas (Coluna Esquerda)**

* **Item / NCM / NBS:** Input com debounce (150ms) via `GET /api/catalogo` \+ seletor `Mercadoria` \| `Serviço`. Resolução de `REVISAO_MANUAL_NCM` via seleção de `cClassTrib`.  
* **Modo de Conferência:**  
  * `Conferir Proposta`: Requer Valor Líquido Base (R\$) e Valor Proposto pelo Fornecedor (R\$).  
  * `Descobrir Preço Teto`: Requer apenas Valor Líquido Base (R\$).  
* **Regime e Travas:**  
  * Regime: `Regime Regular / Simples Híbrido` vs. `Simples DAS / MEI`.  
  * ICMS/ISS (%): Preenchimento padrão editável (zera ao marcar Simples DAS).  
  * Flags: `Dispensa Presencial (Art. 472, I)` e `Monofásico / Combustível (Art. 472, II)`.

# **Saídas (Coluna Direita)**

Disparo via `POST /api/simular` (debounce 200ms ou tecla Enter). Reage ao switch global `IVA na base`.

* **Veredito:**  
  * `Conferir Proposta`: Badge (`OK`, `REDUTOR_ESQUECIDO`, `DIVERGENCIA_BASE`, `SIMPLES_REDUTOR_INDEVIDO`, `DIVERGENCIA_VALOR`) \+ diferença em R\$ e %.  
  * `Descobrir Preço Teto`: Preço Final Auditado ativo, Preço Alternativo e Preço Sem Redutor.  
* **Resumo:** Base líquida, ICMS/ISS por dentro, CBS/IBS efetivo (%), economia redutor 39,7% (`emerald-400`).  
* **Ações:**  
  * Copiar justificativa: Parágrafo com referências legais (LC 214/2025, Res. Senado 61/2026).  
  * Botões `Limpar` e `Enviar para Equalizador →`.

# **4\. Feature B — Equalizador de Propostas (`painel-equalizador.tsx`)**

Comparação concorrencial de 2 a 4 propostas para o mesmo lote/item.

# **Contexto do Item**

* Descrição (opcional), toggle `Mercadoria` \| `Serviço`, busca NCM/NBS (`GET /api/catalogo`), Alíquota ICMS/ISS base, Quantidade (default 1), flags normativas.

# **Estrutura de Licitantes**

* Inicialização com 2 fornecedores (máximo 4 via `+ Adicionar fornecedor`).  
* Campos: Nome/Identificação, Regime (`Regular/Híbrido` vs. `Simples DAS/MEI`), Valor em R\$.  
* Tipo de entrada:  
  * `Valor Líquido`: Calcula preço final auditado via `POST /api/simular` (execução via `Promise.all`).  
  * `Valor Proposto Final`: Valida divergências fiscais confrontando com a base.

# **Ranking e Processamento (`equalizador.ts`)**

* **Regras de Cálculo:** Exclusividade `decimal.js` (`arredondarValorFiscal`, `d`, `fmt2`).  
* **Critério de Ordenação:** Menor para maior Custo Efetivo para a Administração (unitário e total).  
* **Badges:** `1º Menor Custo`, `2º (+R$ X | +Y%)`, etc., indexados ao 1º colocado.  
* **Alerta de Virada:** Indicação explícita caso fornecedor com `REDUTOR_ESQUECIDO` assuma a 1ª posição após readequação (39,7%).  
* **Exportação:** Copiar quadro comparativo consolidado em Markdown/texto plano para ata.

# **5\. Critérios de Aceite**

* **Testes:** Execução sem falhas de `npm run test` (novos testes em `src/lib/fiscal/__tests__/equalizador.test.ts`).  
* **Tipagem:** Ausência de erros em `npm run build`.  
* **Precisão Numérica:** Inexistência de tipos primitivos `number` flutuantes em cálculos de ranking e deltas.  
* **Mapeamento:** Execução do comando `npm run map` para atualização do `CODEBASE_INDEX.md`.

