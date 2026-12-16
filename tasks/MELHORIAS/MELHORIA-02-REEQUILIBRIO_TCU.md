# SPEC TASK 02 — Módulo Reequilíbrio IN 05/2017 (Acórdão 3.290/2026-TCU)

**Projeto:** `auditor-tributos-licitacoes` (Next.js App Router · TypeScript · `decimal.js` · Vitest)
**Diretriz Muquirana (80% menos tokens):** ZERO novas dependências, ZERO novas rotas `/api/*`, ZERO edição em `src/types/auditoria.ts`, `calculadora.ts`, `equalizador.ts`, `excel/*` ou `receita-db/*`. Motor 100% client-side em `decimal.js` (< 1ms).

---

## 1. Mapa Cirúrgico (Apenas 3 Criados + 4 Edições Mínimas)

| Ação | Arquivo | Escopo Exato |
|---|---|---|
| **Criar** | `src/lib/fiscal/reequilibrio-tcu.ts` | Motor puro `decimal.js` (Apêndice B TCU + Res. Senado 61/2026), tipos locais, parser TSV de `Ctrl+V` da IN 05/2017, curva dinâmica Tabela B.1 e gerador de Nota Técnica/Despacho. |
| **Criar** | `src/lib/fiscal/__tests__/reequilibrio-tcu.test.ts` | Testes unitários Vitest validando os 6 vetores-ouro, travas jurídicas (Simples DAS / Híbrido), detector de pedido inflado e parser `Ctrl+V`. |
| **Criar** | `src/components/modulos/painel-reequilibrio-tcu.tsx` | UI Obsidian Dark + Cobalt Blue: Raio-X instantâneo (<1ms), presets de serviço, Scanner `Ctrl+V` IN 05/2017, auditor de pedido da contratada, filtro de materialidade e cópia de despacho. |
| **Editar** | `src/components/providers/auditor-context.tsx` | Adicionar `'reequilibrio'` em `AbaNavegacao`. |
| **Editar** | `src/components/layout/header-global.tsx` | Promover `Reequilíbrio IN 05/2017 · TCU` de `MODULOS_EM_BREVE` para item ativo no dropdown `Módulos ▾`. |
| **Editar** | `src/components/layout/command-menu.tsx` | Adicionar atalho de navegação para `'reequilibrio'` no `Ctrl K`. |
| **Editar** | `src/app/page.tsx` | Renderizar `<PainelReequilibrioTcu />` em `ConteudoAbas`. |

---

## 2. Regras Jurídicas e Motor Matemático (`src/lib/fiscal/reequilibrio-tcu.ts`)

Base normativa: **Acórdão nº 3.290/2026-TCU-Plenário** (TC 021.739/2026-9, Apêndice B), **LC nº 214/2025** (arts. 41 § 3º, 374, 375, 381 e 472), **Decreto nº 12.955/2026** e **Resolução do Senado nº 61/2026**.

**Aritmética obrigatória:** 100% via `src/lib/fiscal/arredondamento.ts` (`d`, `fmt2`, `arredondarValorFiscal`, 8 casas internas, `HALF_EVEN`). Proibido `number`/`float` em cálculos fiscais.

### 2.1. Entradas do Motor (`InputReequilibrioTcu`)
- `valorMensal2026: string` (R$ atual do contrato em 2026)
- `mesesSaldo2027: number` (default `12`; meses remanescentes sujeitos a 2027)
- `regime2026: 'CUMULATIVO' | 'NAO_CUMULATIVO' | 'SIMPLES_DAS' | 'SIMPLES_HIBRIDO'`
- `pctMat: string` (`0` a `100`, % do Custo Direto gasto com materiais/insumos creditáveis — Módulo 5 / (Módulos 1–4 + Módulo 5))
- `aliqIssPct: string` (default vindo da sessão / `5`)
- `cilPct: string` (Custos Indiretos + Lucro %, default TCU `15`)
- `icmsInsumosPct: string` (ICMS médio embutido nos insumos, default TCU `18`)
- `cbsIbsRefPct: string` (default sessão: `10.5` = `10.4 + 0.1`; toggle opcional para premissa original do TCU: `11.3`)
- `redutorGovPct: string` (default sessão: `39.7`; toggle original TCU: `44.2`)
- `reducaoSetorialPct: string` (default `0`; ex.: `60` se serviço com redução setorial)
- `ivaNaBaseIss: boolean` (sincronizado com o switch global da sessão; motor calcula ambos A e B para comparativo)
- `pedidoEmpresaPct?: string` ou `pedidoEmpresaMensal?: string` (opcional — audita requerimento da contratada)
- `estoqueElegivel3112?: string` (opcional — R$ de estoque elegível em 31/12/2026 p/ crédito presumido de `9,25%` do art. 381 no Cumulativo)
- `custoInstrucaoOrgao?: string` (opcional, default `2500` — filtro de materialidade configurável pelo órgão)

### 2.2. Travas Jurídicas Bloqueantes (Antes da Fórmula)
1. **`SIMPLES_DAS`:** `elegivel = false`, variação = `0,00%`, veredito `SEM_FUNDAMENTO_SIMPLES` — *"Simples Nacional (DAS): sem fundamento automático para reequilíbrio em 2027; CBS substitui PIS/Cofins sem alterar a tabela do DAS e não há redutor do art. 472."*
2. **`SIMPLES_HIBRIDO`:** `elegivel = false`, variação = `0,00%`, veredito `ESCOLHA_EMPRESARIAL` — *"Simples Híbrido (art. 41, § 3º, LC 214/2025): opção voluntária da contratada. Conforme Acórdão 3.290/2026-TCU, escolhas empresariais não geram direito a aumento nem revisão de ofício."*

### 2.3. Equações Exatas (`CUMULATIVO` e `NAO_CUMULATIVO`)
Sejam `m = pctMat / 100`, `iss = aliqIssPct / 100`, `cil = cilPct / 100`, `icms = icmsInsumosPct / 100`, `pisNC = 0.0925`, `pis26 = (CUMULATIVO ? 0.0365 : 0.0925)`:
1. **Alíquota efetiva 2027 (por fora):**
   `tGov = (cbsIbsRefPct / 100) * (1 - reducaoSetorialPct / 100) * (1 - redutorGovPct / 100)`
   *(Padrão Senado 61/2026: `0.105 * (1 - 0.397) = 0.063315` → `6,3315%`)*
2. **PIS/Cofins efetivo nos insumos (STF Tema 69 — ICMS fora da base):**
   `pisInsumos = (1 - icms) * 0.0925` *(padrão ICMS 18% → `0.07585`)*
3. **Reconstituição unitária do preço 2026 (`CD = 1`):**
   `cred26 = (NAO_CUMULATIVO ? m * pisInsumos : 0)`
   `den26 = (1 - iss) * (1 - pis26)` *(ISS fora da base de PIS/Cofins)*
   `p26Unit = ((1 + cil) - cred26) / den26`
4. **Custo Direto e Base 2027 (expurgo PIS/Cofins dos insumos + crédito pleno de CBS/IBS):**
   `cd27Unit = 1 - m * pisInsumos`
   `base27Unit = cd27Unit * (1 + cil)`
   - **Cenário A (Conservador — sem IVA na base do ISS):** `p27UnitA = base27Unit / (1 - iss) + base27Unit * tGov`
   - **Cenário B (IVA na base do ISS):** `p27UnitB = base27Unit * (1 + tGov) / (1 - iss)`
5. **Fator e Reequilíbrio:**
   `fator = p27UnitAtivo / p26Unit` | `variacaoPct = (fator - 1) * 100`
   `valorMensal2027 = round2(valorMensal2026 * fator)`
   `deltaMensal = round2(valorMensal2027 - valorMensal2026)`
   `creditoEstoque = (CUMULATIVO ? round2(estoqueElegivel3112 * 0.0925) : 0)`
   `deltaSaldoBruto = round2(deltaMensal * mesesSaldo2027)`
   `deltaSaldoLiquido = round2(deltaSaldoBruto - creditoEstoque)`
6. **Ponto de Inversão (`%MAT` onde variação zera no Cumulativo):**
   `fatorM0 = (ivaNaBaseIss ? (1 + tGov)/(1 - iss) : 1/(1 - iss) + tGov) * den26`
   Se `CUMULATIVO` e `fatorM0 > 1` e `pisInsumos > 0`:
   `pontoInversaoMatPct = ((1 - 1 / fatorM0) / pisInsumos) * 100`
7. **Vereditos Automáticos:**
   - `deltaMensal < 0` → `REVISAO_OFICIO_REDUCAO` (Art. 375 LC 214/2025 — economia a favor do erário)
   - `deltaMensal > 0` → `TENDENCIA_AUMENTO_REQUER_PROVA` (depende de requerimento + comprovação da contratada)
   - Se `pedidoEmpresa` informado: comparar contra `valorMensal2027` (tolerância `R$ 0,02`) → `PEDIDO_COMPATIVEL`, `PEDIDO_INFLADO` (excesso mensal e no saldo) ou `PEDIDO_INVERSO_CABE_REDUCAO`.
   - **Filtro de Materialidade:** `|deltaSaldoLiquido| >= custoInstrucaoOrgao` → `PRIORITARIO` vs. `BAIXA_MATERIALIDADE`.

### 2.4. Vetores-Ouro Obrigatórios (Vitest — `valorMensal2026 = 100000`, `12 meses`, `ISS 5%`, `CI+L 15%`, `ICMS 18%`, Senado `10.5% / -39.7%`)
1. **Cumulativo `0%` MAT (Cen. A):** `P27 = 102145.38`, `var = +2.15%`, `pontoInversao ≈ 27.69%`
2. **Cumulativo `0%` MAT (Cen. B):** `P27 = 102450.40`, `var = +2.45%`, `pontoInversao ≈ 31.53%`
3. **Cumulativo `40%` MAT (Cen. B):** `P27 = 99342.06`, `var = -0.66%` (`REVISAO_OFICIO_REDUCAO`)
4. **Não Cumulativo `10%` MAT (Cen. B):** `P27 = 96399.73`, `var = -3.60%`, `deltaSaldo = -43203.24`
5. **Não Cumulativo `10%` MAT (Cen. A):** `P27 = 96112.73`, `var = -3.89%`, `deltaSaldo = -46647.24`
6. **Cumulativo `10%` MAT + Estoque `10000` (Cen. A):** `P27 = 101370.61`, `creditoEstoque = 925.00`, `deltaSaldoLiquido = 15522.32`

### 2.5. Parser Inteligente `Ctrl+V` IN 05/2017 (`parseResumoIn05Clipboard(texto)`)
Função pura (~30 linhas) que recebe texto colado do Excel/Calc (TSV ou linhas com `R$`), identifica por regex insensível a acento/caixa:
- `Módulo 1..4` / `Remuneração` / `Encargos` / `Rescisão` / `Reposição` → soma em `maoDeObra`
- `Módulo 5` / `Insumos` / `Materiais` / `Uniformes` / `Equipamentos` → soma em `materiais`
- `Módulo 6` / `Custos Indiretos` / `Lucro` → opcionalmente estima `cilPct`
- `Total` / `Valor Mensal` → preenche `valorMensal2026`
Retorna `{ maoDeObra, materiais, pctMatCalculado, valorMensal2026, linhasReconhecidas }`.

---

## 3. Interface (`src/components/modulos/painel-reequilibrio-tcu.tsx`)

Seguir 100% **Obsidian Dark + Cobalt Blue** (`#09090B`, `#111113`, `border-white/[0.08]`, `bg-blue-600`, `font-mono tabular-nums`, reutilizar `fiscal-badge.tsx`, zero nome de variável técnica na UI).

- **Layout Split 2 Colunas (`lg:grid-cols-12`: 5 esquerda, 7 direita sticky):**
  - **Esquerda (Entradas Ultra-Rápidas):**
    1. **4 Presets de 1 clique:** `Vigilância (2%)` · `Apoio Admin (5%)` · `Limpeza (12%)` · `Manutenção (30%)`.
    2. **Regime 2026 (4 pills):** `Cumulativo (3,65%)` · `Não Cumulativo (9,25%)` · `Simples DAS` · `Simples Híbrido`.
    3. **Valor Mensal 2026 (R$)** + **Meses de Saldo em 2027** + **Slider interativo `%MAT` (0%–60%)** com input numérico sincronizado.
    4. **Gaveta recolhível `"Importar Planilha IN 05/2017"` (2 abas curtas):**
       - `Colar do Excel (Ctrl+V)`: textarea compacta que extrai Módulos 1–4 e Módulo 5 instantaneamente e mostra feedback *"X blocos reconhecidos → %MAT atualizado"*.
       - `Digitar Totais`: 2 campos (`Soma Módulos 1–4` e `Módulo 5 Insumos`) calculando `%MAT` ao vivo.
    5. **Gaveta recolhível `"Auditar Pedido / Premissas Avançadas"`:**
       - Pedido da Contratada (`%` ou `R$ mensal`), Estoque 31/12/2026 (art. 381 — só visível no Cumulativo), Custo de Instrução do Órgão (materialidade), ISS (%), CI+L (%), ICMS Insumos (%) e toggle de referência `"Comparar com parâmetros originais TCU (11,3% / -44,2%)"`.
  - **Direita (Veredito Instantâneo <1ms):**
    1. **Card Hero de Veredito:** Badge grande colorido (`emerald` para Revisão de Ofício/Economia, `amber` para Tendência de Aumento, `rose` para Pedido Inflado, `zinc`/`violet` para Inelegível) + **Novo Valor Mensal 2027**, **Variação (%)** e **Impacto Líquido no Saldo 2027 (R$)** + pill de **Materialidade** (`Prioritário` / `Baixa Materialidade`).
    2. **Comparativo Cenário A vs. Cenário B (`IVA na base do ISS`)** lado a lado + linha do **Ponto de Inversão `%MAT`** (no Cumulativo) e alerta de **Auditoria do Pedido da Contratada** (se preenchido).
    3. **Mini Tabela Dinâmica B.1 (0%, 10%, 20%, 30%, 40%, 50% `%MAT`):** gerada dinamicamente pela própria função do motor (zero hardcoded), destacando a faixa mais próxima do contrato atual.
    4. **Barra de Ações (1 clique):**
       - `Copiar Nota Técnica / Despacho` (texto pronto p/ SEI/processo citando Acórdão 3.290/2026-TCU, arts. 374/375/381/472 LC 214/2025, Res. Senado 61/2026, `%MAT`, premissas e saldo).
       - `Copiar Quadro Resumo (Markdown)` (tabela limpa Antes/Depois).