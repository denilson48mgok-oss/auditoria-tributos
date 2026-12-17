# **SPEC TASK 03 — Módulo Pesquisa de Preços 2026 → 2027**

Conversor e Saneador de Cesta ETP/TR · auditor-tributos-licitacoes (Next.js App Router · TypeScript · decimal.js · Vitest)

## **Diretrizes de Execução**

* **Arquitetura estrita:** Zero novas dependências, zero rotas `/api/*` e zero alterações nos arquivos de tipos ou motores preexistentes (`auditoria.ts`, `calculadora.ts`, `base-calculo.ts`, `equalizador.ts`, `reequilibrio-tcu.ts`, `excel/*`, `receita-db/*`).  
* **Motor client-side:** Processamento instantâneo via `decimal.js` utilizando exclusivamente `src/lib/fiscal/arredondamento.ts`. Consulta de NCM/NBS puramente opcional via `GET /api/catalogo`.  
* **Usabilidade:** Interface guiada passo a passo, sem jargões sem tradução, utilizando `<BotaoComoUsar tela="pesquisa" />` e `<DicaCampo />`.

# **1\. Mapa de Alterações**

Arquivos de leitura prévia via subagente: `CODEBASE_INDEX.md`, `arredondamento.ts`, `guia-tela.tsx`, `guias-ajuda.ts`, `fiscal-badge.tsx`, `auditor-context.tsx`, `header-global.tsx`, `command-menu.tsx`, `page.tsx` e `extrairSugestoesCatalogo` em `painel-simulador.tsx`.

| Ação | Caminho do Arquivo | Escopo |
| :---- | :---- | :---- |
| **Criar** | `src/lib/fiscal/pesquisa-precos.ts` | Motor fiscal puro em `decimal.js` (conversão 2026→2027, estatísticas IN 65/2021, saneamento de outliers, comparativo anti-sobrepreço, parser de colagem e geradores de texto/tabela para ETP). |
| **Criar** | `src/lib/fiscal/__tests__/pesquisa-precos.test.ts` | Testes em Vitest com os 6 vetores-ouro, cenários de cesta mista, detecção de outliers, teste de erro comum e casos limites. |
| **Criar** | `src/components/modulos/painel-pesquisa-precos.tsx` | Interface gráfica: Seleção de categoria, importador via clipboard, cesta editável, semáforo estatístico e exportação para ETP. |
| **Editar** | `src/components/providers/auditor-context.tsx` | Registro de `'pesquisa'` em `AbaNavegacao` e no analisador de rota. |
| **Editar** | `src/components/layout/header-global.tsx` | Promoção do módulo de `MODULOS_EM_BREVE` para rota ativa no dropdown. |
| **Editar** | `src/components/layout/command-menu.tsx` | Atalho `Ctrl+K` direcionado para `'pesquisa'`. |
| **Editar** | `src/app/page.tsx` | Inclusão de `<PainelPesquisaPrecos />` no componente de abas. |
| **Editar** | `src/lib/fiscal/guias-ajuda.ts` | Adição das orientações contextuais para a chave `'pesquisa'`. |

# **2\. Motor Matemático e Regras**

Fundamentação: Art. 23 da Lei nº 14.133/2021, IN SEGES/ME nº 65/2021, LC nº 214/2025 (art. 472), Resolução do Senado nº 61/2026 e Acórdão nº 3.290/2026-TCU-Plenário.

Precisão: Todo o cálculo deve operar com `decimal.js` (`ROUND_HALF_EVEN`, 8 casas internas e 2 casas para exibição). Operações nativas com `number` ou `Math` são proibidas nos cálculos fiscais.

# **2.1. Tipos Locais**

```
type CategoriaPesquisa = 'MERCADORIA' | 'SERVICO' | 'CESTA_BASICA' | 'COMBUSTIVEL';

type OrigemCotacao = 
  | 'LUCRO_REAL'       // Mercado / PNCP (Lucro Real · 9,25%)
  | 'LUCRO_PRESUMIDO'  // Serviço / Lucro Presumido (3,65%)
  | 'SIMPLES_MEI'      // Simples Nacional / MEI (Sem ajuste)
  | 'JA_2027';         // Já cotado para 2027 (Manter valor)

type MetodoReferencia = 'AUTO' | 'MEDIA' | 'MEDIANA' | 'MENOR';

interface CotacaoInput {
  id: string;
  fonte: string;
  precoInformado: string;
  origem: OrigemCotacao;
  ativa: boolean;
  motivoExpurgo?: string;
}

interface InputPesquisaPrecos {
  descricaoItem?: string;
  quantidade: string;
  categoria: CategoriaPesquisa;
  aliqIcmsIssPct: string;
  cbsIbsRefPct: string;
  redutorGovPct: string;
  reducaoSetorialPct: string;
  monofasico: boolean;
  dispensaPresencial: boolean;
  ivaNaBaseIcmsIss: boolean;
  metodoEscolhido: MetodoReferencia;
  cotacoes: CotacaoInput[];
}
```

# **2.2. Equação de Conversão Individual (2026 → 2027\)**

Para cotações com `precoInformado > 0`:

## **Casos Neutros**

Se `origem === 'SIMPLES_MEI'`, `origem === 'JA_2027'` ou `monofasico === true`:

* `preco2027 = round2(P26)`  
* `variacaoPct = 0.00%`

## **Alíquota Efetiva 2027 (por fora)**

* `redGov = (monofasico || dispensaPresencial) ? 0 : redutorGovPct / 100`  
* `tGov = round8((cbsIbsRefPct / 100) * (1 - reducaoSetorialPct / 100) * (1 - redGov))`  
* Referência padrão: `0.105 * (1 - 0.397) = 0.063315`

## **Expurgo de PIS/Cofins (STF Tema 69\)**

* `tLocal = aliqIcmsIssPct / 100`  
* `pis26 = origem === 'LUCRO_REAL' ? 0.0925 : 0.0365`  
* `baseLiq = round8(P26 * (1 - tLocal) * (1 - pis26))`

## **Recomposição 2027**

* **Cenário A (Sem inclusão de IVA na base local):** `P27_A = round8(baseLiq / (1 - tLocal) + baseLiq * tGov)`  
* **Cenário B (Com inclusão de IVA na base local):** `P27_B = round8(baseLiq * (1 + tGov) / (1 - tLocal))`  
* `P27 = ivaNaBaseIcmsIss ? P27_B : P27_A`  
* `variacaoPct = round2(((P27 / P26) - 1) * 100)`

# **2.3. Estatísticas e Saneamento (IN 65/2021)**

Processamento aplicado sobre o valor final de cada cotação ativa:

* **Média:** `media = round2(soma / n)`  
* **Mediana:** Elemento central da amostra ordenada (ou média aritmética dos dois centrais, arredondada a duas casas decimais).  
* **Desvio Padrão Amostral (`n >= 2`):** Raiz quadrada da variância amostral via `.sqrt()` do `Decimal`.  
* **Coeficiente de Variação (CV%):** `round2((desvioPadrao / media) * 100)`.

## **Semáforo de Validação**

* `n < 3`: Classificação `POUCAS_COTACOES`. Exibe aviso de amostra reduzida.  
* `cvPct <= 25%`: Classificação `HOMOGENEA`. Recomendação automática: `MEDIA`.  
* `cvPct > 25%`: Classificação `HETEROGENEA`. Recomendação automática: `MEDIANA`.

## **Tratamento de Outliers (`n >= 3`)**

* `limiteInf = round2(mediana * 0.70)`  
* `limiteSup = round2(mediana * 1.30)`  
* Cotações acima do teto recebem o status `EXCESSIVA`. Cotações abaixo do piso recebem o status `INEXEQUIVEL`.

## **Análise Anti-Sobrepreço (Erro Metodológico de Repasse Integral)**

* Preço com erro: Média nominal de 2026 acrescida diretamente de `tGov` sem desoneração de PIS/Cofins.  
* Economia obtida: Diferença unitária e global entre o cálculo por acréscimo simples e a recomposição técnica correta.

# **2.4. Vetores de Validação Obrigatórios**

* **Mercadoria em Lucro Real (`P26 = 1000.00`, ICMS 18%):** Cenário A resulta em `954.62` (-4.54%); Cenário B resulta em `964.96` (-3.50%).  
* **Serviço em Lucro Presumido (`P26 = 1000.00`, ISS 5%):** Cenário A resulta em `1021.45` (+2.15%); Cenário B resulta em `1024.50` (+2.45%).  
* **Cesta Básica em Lucro Real (`P26 = 1000.00`, ICMS 18%, Redução 100%):** Cenários A e B resultam em `907.50` (-9.25%).  
* **Regras Neutras (`P26 = 1000.00`):** Combustível monofásico, empresas do Simples Nacional/MEI ou orçamentos já elaborados para 2027 mantêm o valor original `1000.00` (variação 0.00%).  
* **Cesta com Outlier (Mercadoria, ICMS 18%, Cenário A):**  
  * Entradas: Ata PNCP (`100.00` → `95.46`), Empresa Beta (`105.00` → `100.23`), Simples Nacional (`98.00` → `98.00`), Proposta Desproporcional (`180.00` → `171.83`).  
  * Cesta com 4 itens: Média de `116.38`, Mediana de `99.12`, DP de `37.02`, CV de `31.81%`, método sugerido `MEDIANA`, item de `171.83` rotulado como excessivo.  
  * Cesta saneada (3 itens): Média de `97.90`, Mediana de `98.00`, DP de `2.39`, CV de `2.44%`, método sugerido `MEDIA`. Economia unitária calculada em relação ao repasse simples: `9.49`.

# **2.5. Leitor de Dados em Área de Transferência**

Implementar `parseCotacoesClipboard(texto: string, origemPadrao: OrigemCotacao)`:

* Leitura linha por linha a partir de tabs, traços, pontos e vírgulas ou múltiplos espaços.  
* Identificação do montante monetário final da linha e tratamento da descrição inicial como identificador da fonte.  
* Dedução da origem fiscal por termos encontrados:  
  * Termos `simples`, `mei`, `das` → `SIMPLES_MEI`  
  * Termos `2027`, `novo`, `atual` → `JA_2027`  
  * Termos `presumido`, `cumulativo`, `3,65` → `LUCRO_PRESUMIDO`  
  * Termos `real`, `pncp`, `ata`, `painel`, `9,25` → `LUCRO_REAL`  
  * Na ausência de identificadores, adota a origem padrão da categoria em uso.

# **3\. Especificação da Interface**

Tema visual: Obsidian Dark com acentos Cobalt Blue.

# **Painel Esquerdo (Entrada e Parametrização)**

* **Definição do Objeto:** 4 seletores para categorização direta (`Mercadoria`, `Serviço`, `Cesta Básica` e `Combustível`). Painel retrátil para parâmetros adicionais (alíquota local, NCM/NBS, dispensas e reduções).  
* **Gerenciamento de Preços:**  
  * Inclusão unitária e importação em lote por texto colado.  
  * Botão de saneamento rápido para desativar cotações discrepantes e documentar a justificativa conforme a IN 65/2021.  
  * Tabela de registros contendo chave de ativação, fonte informada, valor original de 2026, classificação tributária, preço ajustado para 2027 e status de consistência estatística.

# **Painel Direito (Resultados e Encaminhamento)**

* **Preço de Referência:** Indicador semafórico da homogeneidade da amostra, valor unitário de referência em destaque visual, custo global estimado para a quantidade indicada e chave seletora de método estatístico.  
* **Demonstrativo de Regularidade:** Painel indicando a contenção de sobrepreço em comparação ao cálculo direto sem exclusão tributária.  
* **Seletor de Enquadramento:** Alternância entre os Cenários A e B de incidência do imposto sobre a base de cálculo.  
* **Exportação Administrativa:** Botões para cópia direta da fundamentação técnica formatada para instrução processual do ETP e tabela consolidada estruturada para planilhas eletrônicas.

# **4\. Sequência de Implementação**

Executar na raiz do repositório conforme a cadeia estabelecida:

```
# 1. Análise inicial de dependências internas
# Realizar inspeção estrita dos arquivos mapeados sem alterações externas

# 2. Execução dos testes unitários
npm run test -- --reporter=dot

# 3. Validação de compilação
npm run build

# 4. Atualização do mapa de codebase
npm run map
```

