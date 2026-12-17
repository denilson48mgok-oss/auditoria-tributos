# **SPEC TASK 06 — Módulo Recomposição de Contratos e Atas (Bens e Serviços Gerais · Art. 374/375 LC 214/2025)**

**Projeto:** auditor-tributos-licitacoes (Next.js App Router · TypeScript · decimal.js · ExcelJS · SQLite RFB · Vitest)

**Propósito:** Permitir ao setor de compras e gestão contratual analisar pedidos de recomposição econômico-financeira de contratos avulsos e Atas de Registro de Preços (ARP) de fornecimento de bens e serviços comuns (fora da IN 05/2017), emitindo veredito objetivo (Deferimento Integral, Deferimento Parcial/Glosa, Indeferimento ou Recomenda Agir de Ofício para redução), cascata visual mostrando de onde sai cada centavo, memorial pronto para decisão no SEI e análise em lote via planilha modelo própria.

**Diretriz Muquirana (Economia Máxima de Tokens e UX em 1º Lugar):**

* **ZERO** novas dependências npm (decimal.js, ExcelJS, Zod e SQLite RFB já estão instalados).  
* **ZERO** alterações em src/types/auditoria.ts, calculadora.ts, base-calculo.ts, equalizador.ts, reequilibrio-tcu.ts, pesquisa-precos.ts, src/lib/excel/\* e src/lib/receita-db/\* (apenas reutilizados via importação).  
* **Modo Individual 100% client-side (0ms):** recalcula instantaneamente via useMemo em decimal.js, usando GET /api/catalogo apenas na busca opcional de NCM/NBS e o componente existente CampoCnpj para puxar o regime tributário.  
* **Modo Lote em 1 única rota unificada** (/api/recomposicao/lote): GET baixa a planilha modelo (.xlsx) com aba "Como preencher" \+ 5 exemplos; POST recebe upload (.xlsx/.csv) para auditar a carteira com a base RFB ou gera o relatório auditado (.xlsx) para a controladoria.

# **1\. Mapa Cirúrgico (5 Criados \+ 6 Edições Mínimas)**

**Escopo de Leitura (via subagente scout):** CODEBASE\_INDEX.md, src/lib/fiscal/arredondamento.ts, src/lib/receita-db/queries.ts (apenas consultarRegraFiscalPorCodigo), src/components/ui/campo-cnpj.tsx, src/components/ui/guia-tela.tsx, src/components/ui/fiscal-badge.tsx, src/components/simulador/painel-simulador.tsx (apenas extrairSugestoesCatalogo), src/components/providers/auditor-context.tsx (AbaNavegacao e useAuditor), src/components/layout/seletor-tarefa.tsx (ou header-global.tsx se a navegação nova ainda não estiver mesclada), src/components/layout/command-menu.tsx, src/app/page.tsx e src/lib/fiscal/guias-ajuda.ts.

| Ação | Caminho do Arquivo | Escopo Exato |
| :---- | :---- | :---- |
| Criar | src/lib/fiscal/recomposicao-contratos.ts | Motor puro 100% decimal.js (trava de vigência até 2026 vs. 2027, travas Simples/Híbrido/Monofásico, cascata transparente passo a passo com fonte de cada dado, regra anti-ultra petita, 7 vereditos objetivos, agrupador por Nº Contrato/ARP, 5 cenários exemplo e geradores de Decisão SEI \+ Notificação à Empresa). |
| Criar | src/lib/fiscal/recomposicao-excel.ts | Gerador da planilha modelo .xlsx via ExcelJS (aba Contratos com 9 colunas simples \+ 5 exemplos prontos \+ aba Como preencher super descritiva), leitor de .xlsx/.csv da carteira e exportador do Relatório Gerencial Auditado (.xlsx). |
| Criar | src/lib/fiscal/\_\_tests\_\_/recomposicao-contratos.test.ts | Testes Vitest cobrindo os 8 vetores-ouro exatos, proteção ultra petita, trava de contrato assinado em 2027, agrupamento por Nº de Contrato/ARP e round-trip de leitura/geração da planilha modelo ExcelJS. |
| Criar | src/app/api/recomposicao/lote/route.ts | Rota única (runtime nodejs): GET retorna a planilha modelo .xlsx pronta para download; POST aceita upload .xlsx/.csv (auditando cada item contra consultarRegraFiscalPorCodigo no SQLite RFB) ou JSON com modo exportar gerando o relatório .xlsx da carteira. |
| Criar | src/components/modulos/painel-recomposicao-contratos.tsx | UI Obsidian Dark \+ Cobalt Blue com 2 abas internas limpas ("Contrato Individual" e "Carteira em Lote (.xlsx)"), cascata "De onde saiu cada número?" com etiqueta de fonte, selo de destaque "Recomenda Agir de Ofício", agrupamento opcional por Contrato/ARP e cópia 1-clique para SEI e Fornecedor. |
| Editar | src/components/providers/auditor-context.tsx | Adicionar 'recomposicao' em AbaNavegacao e parseAbaFromLocation. |
| Editar | src/components/layout/seletor-tarefa.tsx | Evoluir o objeto físico "Um contrato de serviço" para "Um contrato vigente ou Ata (ARP)" exibindo 2 cards nítidos na direita: (1) Terceirização com mão de obra (IN 05/2017) → reequilibrio; (2) Fornecimento de bens ou serviços gerais → recomposicao. |
| Editar | src/components/layout/header-global.tsx | Mapear o nome humano "Recomposição: Bens e Serviços" no breadcrumb da nova barra superior (e, caso o menu antigo ainda exista na branch, listar também no dropdown Módulos sem quebrar o build). |
| Editar | src/components/layout/command-menu.tsx | Adicionar atalho Ctrl+K para 'recomposicao'. |
| Editar | src/app/page.tsx | Renderizar PainelRecomposicaoContratos em ConteudoAbas. |
| Editar | src/lib/fiscal/guias-ajuda.ts | Adicionar chave 'recomposicao' em português de corredor (explicando claramente a diferença entre IN 05/2017 e Contratos Gerais de Bens/Serviços, além de Agir de Ofício). |

# **2\. Regras Jurídicas e Motor Matemático (src/lib/fiscal/recomposicao-contratos.ts)**

**Base Normativa:** Lei Complementar nº 214/2025 (Art. 374 — recomposição por requerimento comprovado; Art. 375 — revisão de ofício pela Administração quando houver redução de carga tributária; Art. 41, § 3º — Simples Híbrido; Art. 472 — redutor de compras governamentais de 39,7% e exceções), Resolução do Senado nº 61/2026 (CBS 10,4% \+ IBS 0,1% \= 10,5% → alíquota pública efetiva de 6,3315%), STF Tema 69 (ICMS/ISS fora da base de PIS/Cofins em 2026\) e Acórdão nº 3.290/2026-TCU-Plenário.

**Precisão obrigatória:** 100% decimal.js via src/lib/fiscal/arredondamento.ts (ROUND\_HALF\_EVEN, 8 casas internas, 2 casas nos resultados finais). Proibido number/float nativo em qualquer cálculo monetário ou percentual.

# **2.1. Tipos Locais (Autocontidos — NÃO tocar em src/types/auditoria.ts)**

```
export type AssinaturaContrato = 'ATE_2026' | 'EM_2027';
export type TipoObjetoContrato = 'MERCADORIA' | 'SERVICO';
export type RegimeContrato2026 =
  | 'LUCRO_REAL'
  | 'LUCRO_PRESUMIDO'
  | 'SIMPLES_DAS'
  | 'SIMPLES_HIBRIDO';

export type TravaInelegibilidade =
  | 'CONTRATO_POS_2027'
  | 'SIMPLES_DAS'
  | 'SIMPLES_HIBRIDO'
  | 'MONOFASICO';

export type VereditoRecomposicao =
  | 'AGIR_DE_OFICIO'            // Sem pedido da empresa, mas o preço caiu -> notificar redução (Art. 375)
  | 'AGUARDAR_REQUERIMENTO'     // Sem pedido da empresa e tende a subir -> NÃO reajustar sozinho (Art. 374)
  | 'SEM_ALTERACAO'             // Sem pedido e impacto neutro (0,00%)
  | 'DEFERIMENTO_INTEGRAL'      // Com pedido dentro do teto legal (<= P27 + R$ 0,02)
  | 'DEFERIMENTO_PARCIAL'       // Com pedido acima do teto em item que sobe -> aprovar só até P27 (Glosa)
  | 'INDEFERIMENTO'             // Com pedido em item inelegível ou impacto 0,00%
  | 'INDEFERIMENTO_COM_OFICIO'; // Empresa pediu aumento, mas a lei reduziu o imposto -> indeferir e abrir redução de ofício!

export interface EtapaCascataRecomposicao {
  ordem: number;
  rotulo: string;      // Português claro: "Retira ICMS (18%) e PIS/Cofins (9,25%) de 2026"
  sinal: '' | '-' | '+' | '=';
  valor: string;       // Formatado 2 casas (ex.: "744.15")
  fonte: string;       // Origem explícita: "Contrato informado", "STF Tema 69 · Lucro Real", "NCM 1006.30.21 · RFB"
  explicacao: string;  // 1 frase simples explicando a conta
}
```

# **2.2. Travas Bloqueantes (Avaliadas ANTES de qualquer conta)**

* **assinatura \=== 'EM\_2027' (CONTRATO\_POS\_2027):** Contrato ou Ata firmado já sob a vigência da Reforma Tributária em 2027\. Os novos tributos já eram conhecidos na proposta — não cabe recomposição tributária. Se houve pedido → INDEFERIMENTO; se revisão preventiva → SEM\_ALTERACAO.  
* **regime2026 \=== 'SIMPLES\_DAS' (SIMPLES\_DAS):** Simples Nacional / MEI recolhe via guia única (DAS), sem alteração tributária que justifique recomposição automática e sem redutor do Art. 472\.  
* **regime2026 \=== 'SIMPLES\_HIBRIDO' (SIMPLES\_HIBRIDO):** Opção voluntária da contratada pelo recolhimento por fora (Art. 41, § 3º, LC 214/2025). Pelo Acórdão 3.290/2026-TCU, escolha empresarial não gera direito a reequilíbrio.  
* **monofasico \=== true (MONOFASICO):** Combustíveis, gás e itens de alíquota uniforme (Art. 472, II) não têm redutor de 39,7% nem repasse automático de acréscimo.

# **2.3. Equações Exatas e Cascata Transparente (Consistência Total com o App)**

Para contratos elegíveis (assinatura \=== 'ATE\_2026', LUCRO\_REAL ou LUCRO\_PRESUMIDO, monofasico \=== false):

* tLocal \= aliqIcmsIssPct / 100 (default: ICMS da UF da sessão para MERCADORIA; 5% para SERVICO).  
* pis26 \= (LUCRO\_REAL ? 0.0925 : 0.0365).  
* redGov \= dispensaPresencial ? 0 : redutorGovPct / 100 (default 0.397).  
* tGov \= round8((cbsIbsRefPct / 100\) \* (1 \- reducaoSetorialPct / 100\) \* (1 \- redGov)).

**Etapa 1 — Preço Atual 2026:**

* P26 \= round2(precoAtual2026).

**Etapa 2 — Expurgo de Tributos de 2026 (STF Tema 69):**

* icmsIss2026 \= round8(P26 \* tLocal)  
* pisCofins2026 \= round8(P26 \* (1 \- tLocal) \* pis26)  
* baseLimpa \= round8(P26 \* (1 \- tLocal) \* (1 \- pis26)) *(preço puro sem ICMS/ISS e sem PIS/Cofins)*.

**Etapa 3 — Recomposição 2027 (Cenários A e B):**

* **Cenário A (Conservador — SEM IVA na base de ICMS/ISS):**  
  * subLocalA \= round8(baseLimpa / (1 \- tLocal))  
  * icmsIss2027A \= round8(subLocalA \- baseLimpa)  
  * cbsIbs2027A \= round8(baseLimpa \* tGov)  
  * P27\_A\_raw \= round8(subLocalA \+ cbsIbs2027A)  
* **Cenário B (COM IVA na base de ICMS/ISS):**  
  * cbsIbs2027B \= round8(baseLimpa \* tGov)  
  * P27\_B\_raw \= round8((baseLimpa \+ cbsIbs2027B) / (1 \- tLocal))  
  * icmsIss2027B \= round8(P27\_B\_raw \- baseLimpa \- cbsIbs2027B)

**Fechamento e Proteção Anti-Ultra Petita:**

* P27 \= round2(ivaNaBaseIcmsIss ? P27\_B\_raw : P27\_A\_raw) (Teto Legal 2027\)  
* deltaUnitario \= round2(P27 \- P26)  
* variacaoPct \= round2(((P27\_raw / P26) \- 1\) \* 100\)  
* impactoSaldo2027 \= round2(deltaUnitario \* saldoRestante2027)  
* **Regra Anti-Ultra Petita (Decisão Administrativa):** Se houve pedido da empresa e pedido \<= P27 \+ 0.02, o veredito é DEFERIMENTO\_INTEGRAL, mas o **valor aprovado** é min(pedido, P27) — a Administração nunca concede valor maior do que a própria empresa pediu.  
* **Excesso Barrado (Glosa):** Quando pedido \> P27 \+ 0.02, excessoUnitario \= round2(pedido \- P27) e excessoSaldoTotal \= round2(excessoUnitario \* saldoRestante2027).  
* **Filtro de Materialidade:** abs(impactoSaldo2027) \>= custoAdministrativoAditivo (default R\$ 2.500,00) → 'PRIORITARIO' vs. 'BAIXA\_MATERIALIDADE'.

# **2.4. Vetores-Ouro Obrigatórios (Vitest — Padrão Senado 10,5% / \-39,7%, Cenário A, Custo Aditivo R\$ 2.500,00)**

* **1\. Mercadoria LR 18% sem pedido (P26=1000, saldo=100):** baseLimpa=744.15, icms27=163.35, cbsIbs27=47.12, P27=954.62 (Cen.B=964.96), var=-4.54%, impactoSaldo=-4538.00, veredito AGIR\_DE\_OFICIO, materialidade PRIORITARIO.  
* **2\. Mercadoria LR 18% \+ pedido inflado 1063.32 (saldo=100):** P27=954.62, veredito INDEFERIMENTO\_COM\_OFICIO, excessoSaldo=10870.00, impactoSaldo=-4538.00.  
* **3\. Cesta Básica LR 18% (reducaoSetorial=100%, P26=100, saldo=500):** P27=90.75 (Cen.A=Cen.B), var=-9.25%, impactoSaldo=-4625.00, veredito AGIR\_DE\_OFICIO, materialidade PRIORITARIO.  
* **4\. Serviço LP 5% \+ pedido inflado 1063.32 (P26=1000, saldo=12):** baseLimpa=915.32, iss27=48.18, cbsIbs27=57.95, P27=1021.45 (Cen.B=1024.50), var=+2.15%, veredito DEFERIMENTO\_PARCIAL, excessoSaldo=502.44, materialidade BAIXA\_MATERIALIDADE.  
* **5\. Serviço LP 5% \+ pedido justo 1020.00 (P26=1000, saldo=12):** P27=1021.45, veredito DEFERIMENTO\_INTEGRAL, **precoAprovado=1020.00** (respeita trava anti-ultra petita).  
* **6\. Serviço Saúde LP 5% (reducaoSetorial=60%, P26=1000, saldo=12, sem pedido):** cbsIbs27=23.18, P27=986.68 (Cen.B=987.90), var=-1.33%, impactoSaldo=-159.84, veredito AGIR\_DE\_OFICIO.  
* **7\. Simples DAS \+ pedido 1050.00 (P26=1000, saldo=12):** trava SIMPLES\_DAS, veredito INDEFERIMENTO, P27=1000.00, excessoSaldo=600.00.  
* **8\. Contrato assinado em 2027 \+ pedido 1050.00 (P26=1000, saldo=12):** trava CONTRATO\_POS\_2027, veredito INDEFERIMENTO, P27=1000.00, excessoSaldo=600.00.

# **3\. Planilha Modelo Ultra-Descritiva e Modo Carteira (src/lib/fiscal/recomposicao-excel.ts)**

**Objetivo:** Qualquer servidor que nunca lidou com reforma tributária consegue baixar o Excel, preencher apenas as colunas simples com os dados dos contratos do seu município e subir no sistema sem precisar mapear nada.

# **3.1. Estrutura da Planilha Modelo (.xlsx) — 2 Abas (ExcelJS)**

## **Aba 1: Contratos**

Cabeçalho estilizado em azul escuro, largura ajustada, congelamento da linha 1, comentários e exemplos claros:

* Nº Contrato ou ARP (ex.: CT 014/2026 ou ARP 05/2026 — repita o mesmo número se a Ata tiver vários itens; o sistema agrupa automaticamente)  
* Fornecedor (Nome ou Razão Social)  
* Descrição do Item / Objeto (ex.: Arroz tipo 1, Notebooks, Manutenção de impressoras)  
* Tipo (Mercadoria ou Serviço) (Aceita: Mercadoria, Produto, Bem, Serviço)  
* Código NCM ou NBS (opcional) (8 dígitos NCM ou código NBS — o sistema busca isenção/redução na Receita automaticamente)  
* Regime 2026 (Real / Presumido / Simples) (Aceita: Lucro Real, Real, Lucro Presumido, Presumido, Simples, MEI, Híbrido)  
* Assinado até 2026? (Sim / Não) (Default: Sim. Se colocar Não / 2027, o sistema indefere automaticamente)  
* Preço Atual 2026 (R\$) (Unitário ou mensal vigente no contrato)  
* Saldo Restante em 2027 (Qtd ou Meses) (Quantas unidades ou meses ainda vão ser pagos em 2027\)  
* Preço Pedido pela Empresa (R\$ — deixe vazio se não pediu) (Preencha só se houve requerimento; se vazio, o sistema avalia se cabe Agir de Ofício)  
* ICMS ou ISS % (opcional) (Se vazio, usa a alíquota padrão da UF da sessão para Mercadoria ou 5% para Serviço)

*5 linhas de exemplo reais pré-preenchidas na planilha:* uma de cada cenário (Mercadoria Lucro Real que gera Redução de Ofício, Cesta Básica Arroz NCM 1006.30.21 que cai −9,25%, Serviço Lucro Presumido com pedido inflado que gera Deferimento Parcial, Simples Nacional que gera Indeferimento e Combustível Diesel NCM 2710.19.21 monofásico).

## **Aba 2: Como preencher**

Guia humano completo dentro do próprio Excel:

* Explica coluna por coluna o que preencher e onde encontrar cada informação (no contrato, na nota fiscal ou consultando o CNPJ no sistema).  
* Explica claramente: "Cada linha representa 1 contrato ou 1 item de Ata. Se você tiver uma Ata de Registro de Preços com vários itens, basta repetir o mesmo número na coluna 'Nº Contrato ou ARP' que o sistema mostrará tanto o resultado item a item quanto o total agrupado da Ata."  
* Traz mini-tabela de "O que significa cada resultado" (Agir de Ofício, Deferir, Deferir Parcial / Glosa, Indeferir).

# **3.2. Agrupamento Inteligente por Contrato/ARP (agruparPorContrato)**

* Função pura em recomposicao-contratos.ts que recebe o array de linhas auditadas e devolve também resumoPorContrato\[\] agrupando por numeroContrato normalizado (case-insensitive/trim):  
  * numeroContrato, fornecedor, qtdItens, economiaOficioTotal, acrescimoAprovadoTotal, excessoBarradoTotal, saldoImpactoLiquido, piorVeredito (prioridade: INDEFERIMENTO\_COM\_OFICIO \> AGIR\_DE\_OFICIO \> DEFERIMENTO\_PARCIAL \> INDEFERIMENTO \> DEFERIMENTO\_INTEGRAL \> AGUARDAR\_REQUERIMENTO \> SEM\_ALTERACAO).  
* No relatório .xlsx exportado para a controladoria/gabinete, gerar **2 abas**: Itens Auditados (todas as linhas com veredito, teto 2027, excesso cortado e fundamento legal) e Resumo por Contrato ou ARP (totais consolidados por processo).

# **4\. Interface "Direta ao Ponto e Transparente" (src/components/modulos/painel-recomposicao-contratos.tsx)**

Seguir 100% **Obsidian Dark \+ Cobalt Blue** (\#09090B, \#111113, border-white/\[0.08\], CTA bg-blue-600, font-mono tabular-nums, reutilizar BotaoComoUsar tela="recomposicao", DicaCampo, CampoCnpj e fiscal-badge.tsx; zero jargão técnico cru).

# **4.1. Cabeçalho \+ Seletor de Modo (2 Abas Limpas no Topo)**

* Tag superior: Art. 374 e 375 · LC 214/2025 \+ Res. Senado 61/2026  
* Título: **Recomposição de Contratos e Atas (Bens e Serviços)**  
* Subtítulo claro: "Analise pedidos de reequilíbrio ou revise contratos vigentes de compras e serviços comuns (para terceirização de mão de obra exclusiva, use o módulo IN 05/2017)."  
* Topo direito: BotaoComoUsar tela="recomposicao"  
* **Seletor de 2 modos:** Analisar 1 Contrato / Pedido (default) \| Revisar Carteira em Lote (.xlsx).

# **4.2. Modo 1 — Contrato Individual (Layout 12 Colunas: 5 Esquerda · 7 Direita Sticky · 0ms)**

## **Coluna Esquerda (3 Passos Numerados)**

* **Passo 1 — Dados do contrato e vigência:**  
  * Toggle destacado de vigência: Assinado até 2026 (elegível) vs. Assinado já em 2027 (não cabe) \+ DicaCampo com "Contratos assinados já em 2027 foram firmados sob a lei nova e não têm direito a recomposição pela Reforma.".  
  * Campos opcionais curtos (para sair pronto no parecer SEI): Nº Contrato / ARP e Nome da empresa / objeto.  
  * CampoCnpj (reaproveitado da Task 04\) — cola o CNPJ e pré-seleciona automaticamente o regime 2026 (Lucro Real, Lucro Presumido, Simples DAS) e preenche o nome da empresa.  
  * 4 pills de Regime 2026: Lucro Real (9,25%) · Lucro Presumido (3,65%) · Simples Nacional / MEI · Simples Híbrido.  
* **Passo 2 — O que o contrato fornece?**  
  * Botões Produto / Mercadoria (NCM) vs. Serviço comum (NBS) \+ busca opcional na base RFB (GET /api/catalogo, reaproveitando extrairSugestoesCatalogo) que preenche automaticamente redução setorial (ex.: Cesta Básica 100%, Saúde 60%) ou flag Monofásico (ex.: Diesel).  
  * Gaveta recolhida "Ajustar ICMS/ISS, redução manual ou exceções" (com badge azul se alterado).  
* **Passo 3 — Preço atual, saldo e pedido da empresa:**  
  * Preço Atual 2026 (R\$) \+ Saldo Restante em 2027 (Qtd ou Meses) DicaCampo.  
  * Seletor claro de cenário de entrada:  
    * Revisão preventiva (a empresa NÃO pediu) — descobre se o órgão deve **Agir de Ofício** para baixar o preço.  
    * A empresa protocolou pedido de aumento — abre o campo Preço pedido pela empresa (R\$) (ou %) para emitir **Deferimento**, **Deferimento Parcial (Glosa)** ou **Indeferimento**.

## **Coluna Direita (Veredito \+ Transparência Radical "De onde saiu cada número?")**

* **Card Hero de Veredito:**  
  * Badge gigante semântico:  
    * AGIR\_DE\_OFICIO → Verde/Cobalt com destaque especial: RECOMENDA AGIR DE OFÍCIO · REDUÇÃO (ART. 375\)  
    * INDEFERIMENTO\_COM\_OFICIO → Vermelho \+ Cobalt: INDEFERIR AUMENTO E AGIR DE OFÍCIO PARA REDUZIR  
    * DEFERIMENTO\_INTEGRAL → Verde: DEFERIMENTO INTEGRAL  
    * DEFERIMENTO\_PARCIAL → Âmbar: DEFERIMENTO PARCIAL (COM GLOSA)  
    * INDEFERIMENTO → Vermelho: INDEFERIMENTO  
    * AGUARDAR\_REQUERIMENTO → Âmbar neutro: NÃO REAJUSTAR DE OFÍCIO · AGUARDAR PEDIDO  
    * SEM\_ALTERACAO → Cinza: MANTER PREÇO ATUAL (0,00%)  
  * Placar de 3 KPIs (font-mono tabular-nums):  
    * Preço Justo / Aprovado 2027 (comparado ao Atual 2026 e Pedido, se houver)  
    * Variação Tributária (% e R\$/unid)  
    * Impacto no Saldo 2027 (R\$ total \+ pill de Materialidade: Vale fazer aditivo vs. Impacto baixo · avaliar custo)  
  * Box "O que fazer agora na prática" (1 frase humana de balcão) orientando a ação exata do gestor.  
* **Card Cascata — "De onde saiu cada número?" (O diferencial da tela):**  
  * Mostra as 4 etapas em ordem com valor em font-mono tabular-nums e uma pill discreta à direita de cada linha dizendo a fonte exata do número:  
    1. Preço atual do contrato (2026) → R\$ 1.000,00 · tag Informado por você  
    2. (-) Retira ICMS (18%) \+ PIS/Cofins (9,25%) → Base limpa: R\$ 744,15 · tag Regra 2026 · STF Tema 69  
    3. (+) Mantém ICMS (18% por dentro) → \+ R\$ 163,35 · tag Alíquota MG da sessão  
    4. (+) Soma CBS \+ IBS Público (6,33%) → \+ R\$ 47,12 · tag Senado 61/2026 · Art. 472 (-39,7%) (ou nome da redução setorial do NCM)  
    * Rodapé da cascata: \= Preço Justo 2027: R\$ 954,62 (com nota de 1 linha caso haja diferença de R\$ 0,01 visual por arredondamento individual das parcelas vs. cálculo em 8 casas).  
* **Comparativo Cenário A vs. Cenário B (IVA na base):** Clicável, mesmo padrão limpo das outras telas.  
* **Barra de Ações 1-Clique:**  
  * CTA Cobalt Blue: Copiar Parecer / Decisão p/ SEI (minuta completa pronta para assinatura, com cabeçalho do contrato, veredito explícito, memorial passo a passo em PT-BR com vírgulas decimais, artigos 374/375/472 da LC 214/2025, Res. Senado 61/2026 e conclusão de Deferimento / Parcial / Indeferimento / Revisão de Ofício).  
  * Botão secundário: Copiar Notificação p/ Empresa (comunicado direto à contratada — solicitando assinatura de aditivo de redução de ofício no Art. 375 ou comunicando o resultado do pedido).

# **4.3. Modo 2 — Carteira em Lote (.xlsx)**

* **Estado Vazio (1 card limpo, sem parede de formulário):**  
  * Dropzone .xlsx / .csv \+ CTA Cobalt Blue Baixar Planilha Modelo (.xlsx) (GET /api/recomposicao/lote) \+ botão secundário Selecionar planilha preenchida \+ botão Testar com 5 contratos exemplo (roda instantaneamente na tela para aprender/demonstrar).  
  * Linha discreta de 3 passos: 1\. Baixe o modelo → 2\. Preencha os contratos (veja a aba "Como preencher") → 3\. Envie e descubra onde agir de ofício.  
* **Estado Carregado (Painel de Decisão da Carteira):**  
  * 4 KPI Cards: Contratos / Itens, Economia de Ofício a Recuperar (R\$) (verde destaque), Excesso Barrado em Pedidos (R\$) (azul/âmbar) e Acréscimos Aprováveis (R\$).  
  * Barra de Filtros \+ Toggle de Visão:  
    * Filtros rápidos: Todos · Agir de Ofício · Indeferir / Cortar · Deferir · Baixa Materialidade.  
    * Se houver contratos repetidos (ex.: ARP com vários itens), exibe toggle Por Item (N) \| Agrupado por Contrato/ARP (M).  
    * Botão Exportar Relatório (.xlsx) (baixa a planilha com as 2 abas prontas para a controladoria).  
  * Tabela Limpa \+ Drawer de Detalhe: Clicar em qualquer linha abre um Drawer lateral exibindo a mesma cascata "De onde saiu cada número?" e os botões Copiar Parecer p/ SEI e Copiar Notificação p/ Empresa daquele contrato específico.

# **5\. Integração na Nova Navegação ("O que está na sua mesa?")**

* **Em src/components/layout/seletor-tarefa.tsx:**  
  * Renomear o 4º objeto físico da Coluna Esquerda de "Um contrato de serviço" para **"Um contrato vigente ou Ata (ARP)"** (subtítulo: "Contratos assinados até 2026 — terceirização, fornecimento ou serviços").  
  * Na Coluna Direita desse objeto, exibir **2 cards claramente diferenciados** (eliminando qualquer confusão):  
    1. **Terceirização com mão de obra exclusiva (IN 05/2017)** — "Limpeza, vigilância, apoio administrativo com planilha de postos (Acórdão TCU)" → aba reequilibrio  
    2. **Fornecimento de bens ou serviços gerais** — "Pedidos de aumento, redução de ofício (Art. 375\) e revisão de carteira em Excel" → aba recomposicao  
* **Em src/components/layout/header-global.tsx:**  
  * Registrar o rótulo humano "Recomposição: Bens e Serviços" no mapa de breadcrumbs da barra superior minimalista (e no dropdown antigo apenas como fallback caso a branch ainda não tenha recebido o merge do menu novo).

# **6\. Prompt Pronto de Execução (1 Tiro — Pipeline de Subagentes)**

Cole o bloco abaixo no Google Antigravity na raiz de auditor-tributos-licitacoes (preferencialmente após concluir o merge do menu novo seletor-tarefa.tsx):

```
Implemente a Task 06 (Módulo Recomposição de Contratos e Atas — Bens e Serviços Gerais · Art. 374/375) conforme o SPEC Task 06 usando estritamente os subagentes de .agents/agents/:

1. Invoque o subagente scout (somente leitura) para mapear apenas arredondamento.ts, receita-db/queries.ts (consultarRegraFiscalPorCodigo), campo-cnpj.tsx, guia-tela.tsx, fiscal-badge.tsx, painel-simulador.tsx (extrairSugestoesCatalogo), auditor-context.tsx, seletor-tarefa.tsx (se existir na branch), header-global.tsx, command-menu.tsx, page.tsx e guias-ajuda.ts.
2. Implemente os 5 arquivos novos e as 6 edições mínimas em modo Ponytail: zero nova dependência npm, zero alteração em src/types/auditoria.ts, motores fiscais antigos, src/lib/excel/* e src/lib/receita-db/*, 100% decimal.js validando os 8 vetores-ouro exatos + proteção anti-ultra petita + trava de contrato assinado em 2027, planilha modelo .xlsx super descritiva (com aba "Como preencher" + 5 exemplos), rota única /api/recomposicao/lote (GET modelo + POST auditoria/exportação), cascata visual "De onde saiu cada número?" com etiqueta de fonte e UX 100% à prova de leigo.
3. Rode npm run test -- --reporter=dot, npm run build e npm run map.
4. Invoque o subagente fiscal-reviewer para auditar o git diff e corrija qualquer bloqueante antes de concluir.
```

# **7\. Critérios de Aceite e Smoke Test (90 Segundos)**

* **1\. Navegação clara (sem confundir com IN 05/2017):** Abrir "O que está na sua mesa?" → clicar em "Um contrato vigente ou Ata (ARP)" e confirmar os 2 cards distintos (IN 05/2017 vs. Bens e Serviços Gerais).  
* **2\. Trava de 2027 \+ Anti-Ultra Petita (Modo Individual):**  
  * Testar Mercadoria Lucro Real R\$ 1.000,00, saldo 100, sem pedido → badge RECOMENDA AGIR DE OFÍCIO com R\$ 954,62 (−4,54%), economia de R\$ 4.538,00 e cascata mostrando as 4 etapas com suas fontes.  
  * Testar Serviço Lucro Presumido R\$ 1.000,00, pedido R\$ 1.020,00 → DEFERIMENTO INTEGRAL aprovando R\$ 1.020,00 (não 1.021,45).  
  * Alternar para Assinado já em 2027 → trava imediata em INDEFERIMENTO.  
* **3\. Integração CNPJ \+ NCM RFB:** Colar um CNPJ válido para pré-selecionar o regime e buscar 1006.30.21 (Arroz) confirmando redução setorial de 100% e queda exata de −9,25%.  
* **4\. Planilha Modelo \+ Lote \+ Agrupamento:** Clicar em Baixar Planilha Modelo (.xlsx), conferir no Excel as 2 abas (Contratos \+ Como preencher), subir a própria planilha modelo de volta no sistema, testar o filtro Agir de Ofício, abrir o Drawer de uma linha, copiar o parecer SEI e exportar o relatório .xlsx.  
* **5\. Zero regressão:** npm run test 100% verde, npm run build limpo e git diff \--stat confirmando que nenhum motor antigo ou src/types/auditoria.ts foi modificado.

