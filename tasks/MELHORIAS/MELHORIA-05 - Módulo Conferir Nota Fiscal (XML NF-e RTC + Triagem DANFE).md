# **SPEC TASK 05 — Módulo Conferir Nota Fiscal (XML NF-e RTC \+ Triagem Rápida de DANFE)**

**Projeto:** `auditor-tributos-licitacoes` (Next.js App Router · TypeScript · `decimal.js` · SQLite RFB · Vitest)  
**Ordem no Roadmap:** 2 de 2 (executar APÓS a Task 04 — Plug-in Universal de CNPJ)  
**Diretriz Muquirana (Economia Máxima de Tokens & UX em 1º Lugar):**

* **ZERO novas dependências npm:** Sem `fast-xml-parser`, sem `pdfjs-dist` e sem complexidade de worker/canvas no Turbopack. Parser de NF-e XML puro em TypeScript (\~140 linhas) \+ extrator nativo de texto PDF via `zlib.inflateSync` do Node.js (\~65 linhas) com fallback instantâneo `Ctrl+V` do DANFE.  
* **ZERO alterações nos motores fiscais e tipos existentes:** Os arquivos `src/types/auditoria.ts`, `calculadora.ts`, `base-calculo.ts`, `equalizador.ts`, `reequilibrio-tcu.ts`, `pesquisa-precos.ts`, `src/lib/excel/*` e `src/lib/receita-db/*` permanecem intactos, sendo apenas importados e reutilizados.  
* **UX de balcão de liquidação:** O servidor público arrasta o arquivo `.xml` (ou `.pdf`) e recebe, em menos de 1 segundo, um semáforo de decisão direta respondendo se pode pagar ou se deve reter e devolver a nota, acompanhado de texto pronto para o fornecedor e despacho estruturado para o SEI.

# **1\. Mapa Cirúrgico (6 Criados \+ 5 Edições Mínimas)**

**Escopo de Leitura (via subagente `scout`):** `CODEBASE_INDEX.md`, `src/lib/fiscal/calculadora.ts` (apenas assinatura de `auditarItem`), `src/lib/receita-db/queries.ts` (apenas assinatura de `consultarRegraFiscalPorCodigo`), `src/lib/fiscal/arredondamento.ts`, `src/components/ui/guia-tela.tsx`, `src/components/ui/fiscal-badge.tsx`, `src/components/ui/campo-cnpj.tsx`, `src/components/providers/auditor-context.tsx`, `src/components/layout/header-global.tsx`, `src/components/layout/command-menu.tsx`, `src/app/page.tsx` e `src/lib/fiscal/guias-ajuda.ts`.

| Ação | Caminho do Arquivo | Escopo Exato |
| :---- | :---- | :---- |
| **Criar** | `src/lib/fiscal/nfe-xml-parser.ts` | Parser puro TypeScript (zero dependências) para XML NF-e 4.00 \+ NT 2025.002-RTC (cabeçalho, `gCompraGov`, emitente/CRT, itens `<det>` com ICMS, IPI, IS, IBSCBS, `gIBSCBSMono`, totais `ICMSTot` e `IBSCBSTot`) \+ gerador de 2 XMLs de exemplo para teste em 1 clique. |
| **Criar** | `src/lib/fiscal/nfe-auditoria.ts` | Motor baseado em `decimal.js` que cruza cada item do XML com `consultarRegraFiscalPorCodigo` e `auditarItem`, aplica as 7 regras de liquidação da RTC, define o veredito geral (`APROVADA`, `ATENCAO` ou `DEVOLVER`) e gera minutas (Aviso ao Fornecedor e Despacho SEI). |
| **Criar** | `src/lib/fiscal/danfe-pdf-triagem.ts` | Extrator nativo Node (`zlib.inflateSync` em streams PDF `FlateDecode` \+ parser de texto colado `Ctrl+V`) que obtém Chave de 44 dígitos, CNPJ (reusando `validarCnpj`/`formatarCnpj` da Task 04), número/série e totais do DANFE \+ gerador de mensagem pedindo o XML ao fornecedor. |
| **Criar** | `src/lib/fiscal/__tests__/nfe-auditoria.test.ts` | Bateria Vitest validando parser NT 2025.002-RTC, 6 cenários reais de NF-e (aprovada, redutor 39,7% esquecido, `gCompraGov` ausente, `cClassTrib` divergente em Cesta Básica, Simples CRT=1 destacando CBS/IBS, divergência de total acima de R\$ 0,04) e triagem de texto DANFE. |
| **Criar** | `src/app/api/nota-fiscal/auditar/route.ts` | Endpoint `POST /api/nota-fiscal/auditar` (runtime nodejs) aceitando multipart/JSON com arquivo `.xml`, `.pdf` ou texto colado do DANFE \+ `configSessao`. Limite de 5 MB. |
| **Criar** | `src/components/modulos/painel-nota-fiscal.tsx` | UI Obsidian Dark \+ Cobalt Blue: dropzone `.xml`/`.pdf` \+ 2 botões de XML exemplo 1-clique, semáforo "Pode pagar ou segurar?", resumo do emitente \+ checagem CNPJ \+ `gCompraGov`, tabela item a item expansível, modo Triagem DANFE e cópia 1-clique (Fornecedor / SEI). |
| **Editar** | `src/components/providers/auditor-context.tsx` | Adicionar `'nota-fiscal'` em `AbaNavegacao` e `parseAbaFromLocation`. |
| **Editar** | `src/components/layout/header-global.tsx` | Promover "Conferir Nota Fiscal (XML)" de `MODULOS_EM_BREVE` (criado na Task 04\) para item ativo no dropdown Módulos. |
| **Editar** | `src/components/layout/command-menu.tsx` | Adicionar atalho Ctrl+K para `'nota-fiscal'`. |
| **Editar** | `src/app/page.tsx` | Renderizar `PainelNotaFiscal` em `ConteudoAbas`. |
| **Editar** | `src/lib/fiscal/guias-ajuda.ts` | Adicionar guia `'nota-fiscal'` em português de corredor para `BotaoComoUsar`. |

# **2\. Parser Oficial NF-e 4.00 \+ NT 2025.002-RTC (`src/lib/fiscal/nfe-xml-parser.ts`)**

**Base Normativa:** Padrão de leiaute da NF-e 4.00 com as alterações da Nota Técnica 2025.002-RTC (versões 1.50 e 1.61 — Grupos B/gCompraGov, UB/IBSCBS e W03/IBSCBSTot) e disposições da Lei Complementar nº 214/2025 (artigos 10, § 2º, e 472).

## **Estratégia de Implementação Sem Dependências Externas**

O processamento do XML apoia-se em funções determinísticas de escopo delimitado (`extrairBloco`, `extrairTodosBlocos` e `extrairTag`), executando saneamento de namespaces (ex.: conversão de `nfe:vProd` para `vProd`), tratamento de blocos CDATA e substituição de entidades XML padronizadas (`&amp;`, `&lt;`, `&gt;`, `&quot;`, `&#39;`).

* **Isolamento de Escopo:** Tags como `<gRed><pRedAliq>` e `<gRed><pAliqEfet>` coexistem de forma independente sob `<gIBSUF>`, `<gIBSMun>` e `<gCBS>`. A leitura deve ocorrer estritamente dentro do nó pai para prevenir sobreposição de dados entre IBS e CBS.  
* **Validação de Documento:** Na ausência da tag raiz `<infNFe` (como em XMLs de NFS-e municipal, CT-e ou registros de eventos), o processador encerra a leitura retornando mensagem amigável: *"Este XML não é uma NF-e de produto (modelo 55). Por enquanto a conferência automática lê NF-e (modelo 55); para notas de serviço use o Simulador ou a Consulta Rápida."*

## **Especificação de Campos Mapeados**

* **Identificação (`<ide>` e `<infNFe>`):**  
  * Chave de acesso (extração de 44 dígitos em `Id="NFe..."` ou `<chNFe>`), número da nota (`nNF`), série, data/hora de emissão (`dhEmi`), modelo (`mod`) e indicador de presença (`indPres`).  
  * Grupo de Compras Públicas (`<gCompraGov>`): indicador booleano de presença, tipo de ente governamental (`tpEnteGov` com valores 1 para União, 2 para Estado, 3 para DF e 4 para Município), percentual redutor aplicado (`pRedutor`, ex.: 39.70) e tipo de operação governamental (`tpOperGov` com valores 1 para fornecimento com pagamento postergado ou 2 para liquidação imediata).  
* **Emitente (`<emit>`) e Destinatário (`<dest>`):**  
  * Inscrição no CNPJ, razão social (`xNome`), unidade federativa (`enderEmit/UF` e `enderDest/UF`) e Código de Regime Tributário (`CRT`, onde 1 representa Simples Nacional, 2 Simples com excesso de sublimite, 3 Regime Normal e 4 MEI).  
* **Itens de Mercadoria (`<det nItem="...">`):**  
  * Dados do produto (`<prod>`): sequencial do item (`nItem`), código interno (`cProd`), descrição (`xProd`), NCM, CFOP, quantidade comercializada (`qCom`), valor unitário (`vUnCom`), total bruto (`vProd`), frete rateado (`vFrete`), outras despesas (`vOutro`) e desconto concedido (`vDesc`).  
  * Tributos incidentes (`<imposto>`):  
    * ICMS: leitura do primeiro subgrupo `<ICMS*>` obtendo alíquota nominal (`pICMS`), valor apurado (`vICMS`) e código de tributação (`CST` ou `CSOSN`).  
    * IPI e IS: valor apurado de IPI (`vIPI`) e valor de Imposto Seletivo (`vIS`).  
    * Reforma Tributária (`<IBSCBS>` \- Grupo UB): presença do grupo, CST, código de classificação tributária (`cClassTrib`), base de cálculo (`vBC`), alíquotas nominais e efetivas de IBS Estadual (`pIBSUF`, `pAliqEfetIBSUF`, `vIBSUF`), IBS Municipal (`pIBSMun`, `pAliqEfetIBSMun`, `vIBSMun`) e CBS Federal (`pCBS`, `pAliqEfetCBS`, `vCBS`), além da marcação de monofasia fiscal caso exista `<gIBSCBSMono>`.  
* **Totais da Operação (`<total>`):**  
  * Subtotal de ICMS (`<ICMSTot>`): somatórios de produtos, frete, descontos, outras despesas, IPI, ICMS e valor total da NF-e (`vNF`).  
  * Subtotal da Reforma (`<IBSCBSTot>`): base de cálculo consolidada, total de IBS apurado, total de CBS apurado e montante financeiro total do documento fiscal eletrônico (`vNFTot` ou `vTotDFe`).

# **3\. Motor de Auditoria de Liquidação (`src/lib/fiscal/nfe-auditoria.ts`)**

Todas as rotinas numéricas são executadas via `decimal.js` com o critério de arredondamento bancário `ROUND_HALF_EVEN`, sem conversões para tipos de ponto flutuante nativos.

## **Etapas da Auditoria Automatizada**

Para cada item constante no documento fiscal:

1. **Verificação Cadastral:** Executa a consulta de referência à tabela da Receita Federal chamando `consultarRegraFiscalPorCodigo(item.ncm, 'MERCADORIA')`.  
2. **Construção de Parâmetros para `auditarItem`:**  
   * Configuração de recolhimento por fora: ativo se o emitente estiver enquadrado no Regime Normal (`CRT 3`) ou Simples com excesso (`CRT 2`), ou caso empresa optante pelo Simples Nacional registre valores positivos destacados nos campos de IBS/CBS (situação indicativa de regime híbrido).  
   * Determinação da base líquida unitária: calculada deduzindo a carga originária de ICMS e integrando despesas acessórias, acréscimos e abatimentos conforme a sistemática unificada do motor fiscal.  
   * Validação do valor cobrado: confronta o montante total informado pelo fornecedor contra o custo calculado ideal, aplicando dupla conferência entre os valores de CBS e IBS destacados em nota e os valores recalculados com base na legislação (adotando a margem de tolerância de R\$ 0,04 por item estabelecida na NT 2025.002).

## **Catálogo de Inconsistências Monitoradas**

| Código | Gravidade | Critério Técnico de Disparo | Mensagem Direta ao Usuário |
| :---- | :---- | :---- | :---- |
| `COMPRA_GOV_AUSENTE` | ERRO | Emitente em Regime Normal (`CRT 3`), item elegível ao Art. 472, mas grupo `gCompraGov` ausente ou `pRedutor` divergente de 39,7%. | *Falta a marcação de Compra Governamental (`gCompraGov`) com desconto de 39,7% na nota.* |
| `REDUTOR_ESQUECIDO_ITEM` | ERRO | Valor de CBS+IBS do XML superior ao auditado acima da tolerância de R\$ 0,04, com alíquota próxima da cheia (\~10,5%). | *Item cobrou imposto cheio em vez do desconto público de 39,7% (cobrou R\$ X a mais).* |
| `CCLASS_DIVERGENTE` | ALERTA / ERRO | Campo `cClassTrib` do XML diverge da regra única da base RFB para o NCM (ex.: NCM de Cesta Básica isenta faturado como regra geral 000001). | *Classificação fiscal errada para este NCM: a nota usou regra geral, mas este item tem redução ou isenção na Receita Federal.* |
| `SIMPLES_COM_DESTAQUE` | ALERTA | Emitente do Simples Nacional (`CRT 1`) ou MEI (`CRT 4`) com destaque financeiro de CBS ou IBS acima de zero. | *Empresa do Simples destacou CBS/IBS: confirme se ela comprovou opção pelo Simples Híbrido (art. 41, § 3º).* |
| `IVA_NA_BASE_ICMS` | ALERTA | Cenário A ativo na sessão, mas a base do ICMS no XML coincide com o Cenário B (inclui CBS/IBS na base do ICMS). | *Nota incluiu o novo imposto na base do ICMS (Cenário B), encarecendo o item em R\$ X.* |
| `TOTAL_DIVERGENTE` | ERRO | Diferença entre soma dos itens e valor total `vNF`/`vNFTot` superior a R\$ 0,04. | *A soma dos itens não fecha com o valor total da nota (diferença de R\$ X).* |
| `OPERACAO_GOV_INFO` | INFO | Campo `tpOperGov` preenchido em `gCompraGov` (1 \= Fornecimento ou 2 \= Pagamento). | *Nota marcada como etapa governamental (Art. 10, § 2º — fato gerador do IBS ocorre no pagamento).* |

## **Lógica do Semáforo Conclusivo**

* **DEVOLVER (Status Crítico):** Identificação de ao menos uma irregularidade classificada como `ERRO`. Recomendação operacional: reter o processo de pagamento e devolver o documento para retificação ou emissão substitutiva.  
* **ATENCAO (Status de Alerta):** Ausência de erros impeditivos, porém com um ou mais apontamentos classificados como `ALERTA`. Recomendação operacional: realizar verificações documentais antes de prosseguir com a autorização de despesa.  
* **APROVADA (Status Regular):** Ausência total de inconsistências cadastrais ou matemáticas. Recomendação operacional: documento em conformidade, apto para liquidação e pagamento.

# **4\. Modo de Triagem Rápida de DANFE em PDF (`src/lib/fiscal/danfe-pdf-triagem.ts`)**

Execução isolada no ambiente de execução do Node.js, dispensando bibliotecas compiladas em C++ ou emuladores de DOM:

* **Fluxo de Leitura Binária:** O arquivo `.pdf` recebido é processado varrendo os blocos delimitadores `stream` e `endstream`. Os fluxos identificados sob o filtro `/FlateDecode` são descompactados por meio de chamadas isoladas a `zlib.inflateSync`, extraindo cadeias de texto posicionadas entre parênteses nos operadores de impressão `Tj` e `TJ`.  
* **Tratamento de Documentos Escaneados:** Caso o documento contenha apenas imagens ou apresente texto criptografado/ofuscado (identificado por volume textual inferior a 40 caracteres estruturados ou ausência de padrões chave), a rotina retorna o status `PDF_NAO_LEGIVEL`, orientando o servidor a colar o conteúdo textual do arquivo ou solicitar formalmente o arquivo `.xml` ao fornecedor.  
* **Extração de Metadados Críticos:** Sobre a massa de texto obtida (via leitura interna ou colagem direta via formulário), aplicam-se filtros de expressão regular para recuperar a chave de acesso numérica com 44 posições, o número de inscrição no CNPJ do emitente (validado e formatado reusando `validarCnpj` e `formatarCnpj` de `src/lib/cnpj/consulta-cnpj.ts` da Task 04), série, número da nota e os campos consolidados de valores (total da nota, produtos, ICMS, CBS e IBS).  
* **Integração Operacional:** Disponibiliza mecanismo de validação cadastral do CNPJ junto ao endpoint `GET /api/cnpj/[cnpj]` (criado na Task 04\) tanto na triagem DANFE quanto no cabeçalho da nota auditada, além de botão para geração imediata de mensagem padrão de cobrança do arquivo XML ao fornecedor.

# **5\. Interface "À Prova de Idiotas" (`src/components/modulos/painel-nota-fiscal.tsx`)**

Seguir 100% Obsidian Dark \+ Cobalt Blue (fundo \#09090B, cards \#111113, bordas `border-white/[0.08]`, CTA `bg-blue-600`, valores em `font-mono tabular-nums`, reutilizando `BotaoComoUsar tela="nota-fiscal"`, `DicaCampo` e `fiscal-badge.tsx`; zero nome de variável técnica crua na UI).

## **5.1. Estado Inicial (Sem arquivo carregado — Limpo e Convidativo)**

* **Cabeçalho:** tag "Liquidação · NT 2025.002-RTC", título "Conferir Nota Fiscal (2027)", subtítulo em português claro ("Arraste o arquivo .xml da nota do fornecedor para conferir em segundos se o desconto do governo de 39,7% e os impostos estão corretos antes de pagar.") e botão `BotaoComoUsar` no topo direito.  
* **Dropzone Única Inteligente:** aceita `.xml` (conferência completa item a item) e `.pdf` (triagem rápida do DANFE), sem texto técnico de servidor.  
* **2 Botões de Teste em 1 Clique** (geram XML real NT 2025.002-RTC em memória e auditam na hora):  
  * "Testar XML com erro (esqueceu 39,7% \+ cesta básica errada)"  
  * "Testar XML 100% aprovado"  
* **Gaveta discreta recolhida:** "Só tem o PDF escaneado? Colar texto do DANFE (Ctrl+V)".

## **5.2. Estado Auditado (XML Carregado — Bateu o Olho, Decidiu)**

3. **Banner Semáforo Gigante no Topo:**  
   * Verde (APROVADA: "Pode seguir para liquidação"), Âmbar (ATENCAO: "Conferir antes de pagar") ou Vermelho (DEVOLVER: "Segurar pagamento e devolver nota"), exibindo Valor Total da Nota, Valor Auditado Justo, Diferença / Economia Retida (R\$) e botão "Analisar outra nota".  
   * Box "O que fazer agora na liquidação" (1 frase prática): ex. "Segure o pagamento e clique abaixo para pedir ao fornecedor a correção ou reemissão da NF nº 1.482 aplicando o desconto público de 39,7% (economia de R\$ 416,84)."  
4. **Faixa de Dados da Nota (4 micro-cards):**  
   * Fornecedor: Razão Social, CNPJ formatado, badge humano do CRT ("Regime Normal", "Simples Nacional" ou "MEI") e botão discreto "Checar CNPJ na Receita" (chama `GET /api/cnpj/[cnpj]` da Task 04 para confirmar situação ativa).  
   * Documento: NF nº / Série, Data de emissão e Chave de 44 dígitos com botão de cópia rápida.  
   * Marcação Compra Pública (`gCompraGov`): badge verde "Marcada (39,7%)" ou vermelho "Ausente na nota" \+ `DicaCampo` explicando em 1 linha o que é.  
   * Impostos da Reforma na Nota: CBS \+ IBS destacados na nota vs. CBS \+ IBS justo em `font-mono tabular-nums`.  
5. **Tabela Item a Item (Limpa e Expansível):**  
   * Colunas: \#, Produto \+ NCM, Qtd x Unit., CBS+IBS na Nota, CBS+IBS Justo, Diferença, Situação (badge humano).  
   * Clicar na linha expande detalhe limpo com `cClassTrib` da nota vs. base da Receita, ICMS aplicado e explicação em português simples do que corrigir naquele item.  
6. **Modo Triagem DANFE (quando enviado PDF ou texto colado):**  
   * Exibe Chave 44 dígitos, CNPJ (com botão 1-clique para consultar na Receita via Task 04), número/série e totais extraídos \+ CTA Cobalt Blue "Copiar pedido de XML p/ fornecedor".  
7. **Barra de Ações 1-Clique no Rodapé:**  
   * Se DEVOLVER ou ATENCAO: CTA Cobalt Blue "Copiar aviso de devolução p/ fornecedor" \+ botão secundário "Copiar despacho de liquidação p/ SEI".  
   * Se APROVADA: CTA Cobalt Blue "Copiar despacho de conformidade p/ SEI" \+ botão secundário "Copiar resumo da conferência".

# **6\. Prompt Pronto de Execução (1 Tiro — Pipeline de Subagentes)**

Cole o bloco abaixo no Google Antigravity na raiz do repositório auditor-tributos-licitacoes (após concluir e mesclar a Task 04):

```
Implemente a Task 05 (Módulo Conferir Nota Fiscal — XML NF-e RTC + Triagem DANFE) conforme o SPEC Task 05 usando estritamente os subagentes de .agents/agents/:

1. Invoque o subagente scout (somente leitura) para mapear apenas calculadora.ts (auditarItem), receita-db/queries.ts (consultarRegraFiscalPorCodigo), arredondamento.ts, guia-tela.tsx, fiscal-badge.tsx, consulta-cnpj.ts, auditor-context.tsx, header-global.tsx, command-menu.tsx, page.tsx e guias-ajuda.ts.
2. Implemente os 6 arquivos novos e as 5 edições mínimas em modo Ponytail: zero nova dependência npm, parser NF-e NT 2025.002-RTC puro em TypeScript, triagem PDF via zlib nativo + Ctrl+V reutilizando validarCnpj/formatarCnpj da Task 04, zero alteração em src/types/auditoria.ts e nos motores fiscais existentes, 100% decimal.js, 2 XMLs de teste em 1 clique na UI e linguagem 100% à prova de leigo.
3. Rode npm run test -- --reporter=dot, npm run build e npm run map.
4. Invoque o subagente fiscal-reviewer para auditar o git diff e corrija qualquer bloqueante antes de concluir.
```

# **7\. Critérios de Aceite e Smoke Test de Liquidação (60 Segundos)**

8. Navegação: confirmar que "Conferir Nota Fiscal (XML)" foi promovido para item ativo em Módulos e abre também via Ctrl+K.  
9. XML com erro (1 clique): clicar em "Testar XML com erro" → semáforo vermelho DEVOLVER, apontando ausência/erro de gCompraGov ou redutor de 39,7% e classificação errada na Cesta Básica, com botão de aviso de devolução copiando texto limpo em PT-BR (vírgulas decimais).  
10. XML aprovado (1 clique): clicar em "Testar XML 100% aprovado" → semáforo verde APROVADA, diferença R\$ 0,00 e botão de despacho de conformidade p/ SEI.  
11. Triagem DANFE \+ Integração CNPJ: colar texto de DANFE (com chave 44 dígitos e CNPJ) na gaveta Ctrl+V → extração imediata dos dados, botão de consulta CNPJ funcionando via Task 04 e cópia da mensagem pedindo o .xml ao fornecedor.  
12. Zero regressão:npm run test 100% verde, npm run build limpo e git diff \--stat confirmando que os motores antigos em src/lib/fiscal/ e src/types/auditoria.ts não foram alterados.