# **SPECS — Auditor Tributário de Licitações (Reforma Tributária 2027\)**

* **Versão:** 1.0 (MVP Local)  
* **Público-alvo:** Servidor público / equipe de licitações e contratos (Lei nº 14.133/2021)  
* **Execução:** 100% local (Windows / localhost), sem nuvem e sem envio de dados de pregões para servidores externos.

# **0\. Condição Obrigatória para o Agente: Protocolo "Grill-Me" Antes de Codar**

**ATENÇÃO — REGRA BLOQUEANTE:**  
O agente implementador **NÃO deve criar arquivos de código, rodar scaffolding (`create-next-app`) nem instalar dependências antes de concluir a etapa de "Grill-Me" com o usuário.**

Ao receber este documento, o fluxo obrigatório de inicialização é:

* **Passo 1:** Ler integralmente esta especificação técnica.  
* **Passo 2:** Inspecionar o ambiente local (se houver acesso ao terminal: verificar versão do Node.js, presença de Git e Java 25 para Flyway oficial) e, se aplicável, consultar o repositório oficial da Receita Federal.  
* **Passo 3:** Executar um **Grill-Me objetivo e direto** em português, agrupando perguntas numeradas por tema sobre pontos em aberto para eliminar retrabalho.  
* **Passo 4:** **Propor um padrão recomendado (Default)** para cada pergunta, permitindo aprovação célere do usuário ou customização pontual.  
* **Passo 5:** **Aguardar retorno do usuário**, consolidar o Plano de Implementação definitivo e apenas então iniciar o desenvolvimento de código.

## **Tópicos Mandatórios do Grill-Me**

* **Formato real das planilhas de entrada:** Origem dos dados (portais de compras), colunas existentes, presença prévia de códigos NCM/NBS e nível de preenchimento manual exigido.  
* **Geração da base SQLite da Receita:** Presença de Java 25 na máquina hospedeira para execução direta do Flyway vs. geração via script Node.js processando as migrações `.sql`.  
* **Política de arredondamento e tolerância:** Definição entre `HALF_EVEN` (Banker's rounding, padrão Receita Federal ADR003 com 8 casas internas) ou `HALF_UP` tradicional, além do limiar numérico de tolerância para status `OK` (ex.: R\$ 0,01 ou R\$ 0,02).  
* **Parâmetros regionais padrão:** UF de referência para alíquota interna de ICMS e percentual base de ISS do município contratante.  
* **Composição de preço nas propostas:** Avaliação se as planilhas trazem apenas o Preço Final Proposto (engenharia reversa necessária) ou discriminam Valor Líquido, BDI e alíquotas parceladas.  
* **Layout da Memória de Cálculo exportada:** Estrutura tabular no Excel e texto formatado para instruir ETP, pareceres técnicos e respostas a auditorias de Tribunais de Contas.  
* **Identidade visual e automação operacional:** Tema preferencial da interface (claro/escuro), diretrizes estéticas e necessidade de script `.bat` para inicialização em 1 clique no Windows.  
* **Fórmulas do repositório oficial:** Seleção conjunta das rotinas matemáticas e estruturas identificadas no código da Receita Federal para inclusão imediata no MVP.

# **1\. Objetivo e Escopo do MVP**

Construir uma aplicação web local com interface moderna e ágil para **auditar propostas comerciais, composições de custos e planilhas de preços em contratações públicas a partir de 2027**. O sistema soluciona o cálculo de transição tributária, coordenando tributos calculados "por dentro" (ICMS e ISS) com as novas contribuições "por fora" (CBS e IBS), aplicando o redutor de compras governamentais e realizando consultas offline à base NCM/NBS da Receita Federal.

## **Escopo Principal (Prioridade 1 — MVP)**

* **Auditoria em lote (planilha de pregão):** Recepção de arquivos `.xlsx` e `.csv`, auditoria linha a linha, comparação em tempo real com o valor ofertado, sinalização por badges diagnósticas e exportação de relatório analítico `.xlsx`.  
* **Simulador rápido (item avulso):** Interface focada para diligências e sessões ativas de pregão, permitindo simulação imediata com visualização comparativa dos regimes de cálculo.  
* **Base tributária offline oficial:** Consulta relacional local via SQLite extraído estritamente do repositório público da Receita Federal.  
* **Parâmetro de pesquisa de preços (2026 para 2027):** Projeção analítica do impacto tributário sobre bases históricas de 2026, com avisos expressos sobre a não-equivalência com reajuste direto decorrente da não cumulatividade da CBS.

## **Limites e Exclusões do MVP**

* Sem infraestrutura em nuvem, sem rotinas de autenticação/login e sem dependência de APIs remotas para o núcleo da auditoria.  
* Não implementação das funcionalidades listadas na Seção 7 ("Fase 2+"), mantendo acoplamento baixo na camada de software para futura expansão modular.

# **2\. Arquitetura e Stack Tecnológica (Next.js Fullstack)**

A estrutura opera em repositório mono-processo (`npm run dev`), eliminando serviços externos auxiliares no fluxo produtivo local.

| Camada Técnica | Tecnologia | Finalidade e Diretriz de Engenharia |
| :---- | :---- | :---- |
| **Framework Fullstack** | Next.js (App Router) \+ TypeScript | Arquitetura unificada de UI, API Routes e Server Actions estritamente tipadas. |
| **Interface & Design** | Tailwind CSS \+ shadcn/ui \+ Lucide Icons | Densidade de informação corporativa, modo escuro/claro e componentes acessíveis. |
| **Tabela de Auditoria** | TanStack Table (v8) | Ordenação instantânea por divergência financeira, busca e paginação de alto desempenho. |
| **Aritmética Fiscal** | `decimal.js` | **Uso restrito:** proibida a utilização de primitivos `number`/`float` do JavaScript em cálculos monetários. |
| **Banco de Dados** | `better-sqlite3` (Read-Only) | Acesso síncrono e de baixa latência ao banco local `calculadora-pro.db`. |
| **Processamento Excel** | `exceljs` \+ parser CSV | Ingestão resiliente e geração de planilhas formatadas multi-abas com fórmulas e estilos. |
| **Esquemas e Validação** | `zod` | Tipagem e sanitização dos payloads de entrada, planilhas e arquivos JSON de configuração. |
| **Execução Windows** | Script de inicialização (`iniciar-auditor.bat`) | Script batch para subir o servidor local e disparar o navegador em `http://localhost:3000`. |

## **Organização Estrutural de Pastas**

* `config/parametros_fiscais.json`: Alíquotas, tetos e índices redutores indexados por ano-fiscal (`2027` a `2033`).  
* `data/receita/calculadora-pro.db`: Base local SQLite construída a partir do repositório da Receita Federal (acompanhada de `metadata.json` com hash de versão).  
* `scripts/build-receita-db.*`: Ferramentas automatizadas para compilação e migração da base SQLite oficial.  
* `src/lib/fiscal/`: Motor de cálculo aritmético desacoplado via `decimal.js`, gerador textual de memória de cálculo e testes unitários.  
* `src/lib/receita-db/`: Módulo de consulta e abstração via `better-sqlite3` (NCM, NBS, alíquotas uniformes e `cClassTrib`).  
* `src/lib/excel/`: Mecanismos de de-para para importação flexível e gerador de relatórios analíticos `.xlsx`.  
* `src/app/`: Telas funcionais (Auditoria em Lote, Simulador Unitário, Configurações) e rotas HTTP locais.

# **3\. Regras Fiscais e Motor de Cálculo (Parametrização 2027\)**

## **3.1. Base Normativa e Alíquotas Oficiais**

Os parâmetros derivam da [Lei Complementar nº 214/2025](https://normas.leg.br/?urn=urn:lex:br:federal:lei.complementar:2025-01-16;214!art472), ajustada pela LC nº 227/2026, e da [Resolução do Senado nº 61/2026](https://www.poder360.com.br/poder-congresso/senado-fixa-cbs-em-105-e-redutor-de-397-para-compras-publicas/):

* **CBS de Referência (2027):** `10,5%`, deduzida em `0,1 p.p.` por mandamento legal transitório para neutralizar o IBS inicial:  
  `CBS_Padrao = 10,4% (0.104)`  
* **IBS Inicial de Transição (2027–2028):** Alíquota de `0,1% (0.001)`, distribuída simetricamente:  
  `IBS_Estadual = 0,05% (0.0005)`  
  `IBS_Municipal = 0,05% (0.0005)`  
* **Redutor de Compras Governamentais (Art. 472, LC 214/2025):** Percentual fixado em `39,7% (0.397)` para a administração direta, autárquica e fundacional. Incidindo sobre a alíquota de referência combinada (`10,5%`), resulta na carga efetiva:  
  `Carga_CBS_IBS_Liquida = 10,5% * (1 - 0,397) = 6,3315%`  
  `CBS_Efetiva = 10,4% * (1 - 0,397) = 6,2712%`  
  `IBS_Efetivo = 0,1% * (1 - 0,397) = 0,0603%`  
* **Regime de Tributos Remanescentes em 2027:**  
  * PIS e COFINS: Alíquotas zeradas/revogadas integralmente.  
  * ICMS e ISS: Permanecem operando pelo método de cálculo **"por dentro"** até dezembro de 2028, iniciando decrescimento gradual em 2029\.

## **3.2. Regras de Negócio e Validações Críticas**

* **Identificação de Regime (`recolhe_cbs_ibs_por_fora`):**  
  A chave do fornecedor **não deve** ser restrita à checagem tradicional de enquadramento Simples. Empresas enquadradas no Simples Nacional possuem a faculdade legal de operar sob o **Simples Híbrido**, recolhendo CBS e IBS no regime regular (fora do DAS), habilitando-se à aplicação do redutor governamental.  
  * `recolhe_cbs_ibs_por_fora = true`: Lucro Real, Lucro Presumido e Simples Híbrido (recolhimento padrão "por fora" \+ incidência de redutor público).  
  * `recolhe_cbs_ibs_por_fora = false`: Simples Nacional padrão (tributos inclusos na guia única) e MEI. Não se aplica o redutor público.  
* **Exceções Legais ao Redutor Governamental (Art. 472, LC 214/2025):**  
  * **Inciso I:** Compras ocorridas sob forma **presencial E por dispensa de licitação** (requisito cumulativo: `dispensa_presencial = true`).  
  * **Inciso II:** Fornecimento sujeito a **alíquotas uniformes nacionais** (ex.: regime monofásico de combustíveis).  
  * **Inciso III:** Contratadas optantes pelo regime DAS do Simples Nacional ou MEI (`recolhe_cbs_ibs_por_fora = false`).  
* **Tratamento de Reduções Setoriais:**  
  Alíquotas reduzidas setorialmente (30%, 60% ou isenções integrais associadas a saúde, educação e insumos agropecuários) combinam-se com as regras de compras públicas. O motor aplica a redução conforme mapeado via NCM/NBS e parametrizado pelo repositório da Receita.  
* **Flag de Zona Cinzenta Tributária (`iva_na_base_icms_iss`):**  
  A LC 214/2025 veda a presença de ICMS e ISS na base de cálculo de CBS e IBS. Contudo, a inclusão de CBS e IBS na base de cálculo "por dentro" do ICMS e ISS enseja controvérsia jurisprudencial. O sistema adota a chave booleana:  
  * `false` (Padrão): Abordagem conservadora, sem bitributação cruzada nas bases.  
  * `true`: Incorporação do IBS/CBS na formação da base de cálculo do ICMS/ISS.  
    O software deve calcular e expor simultaneamente ambos os cenários para avaliação da equipe de contratação.

## **3.3. Tabela de Alertas e Badges de Diagnóstico**

| Código do Alerta | Descrição e Causa Raiz | Condição de Disparo | Ação Sugerida ao Auditor |
| :---- | :---- | :---- | :---- |
| `OK` | Proposta válida e aderente à regra fiscal | Desvio numérico contido na margem de tolerância (ex.: `<= R$ 0,01`). | Liberar item para classificação técnica. |
| `REDUTOR_ESQUECIDO` | Fornecedor do regime regular cotou sem o desconto público | `recolhe_cbs_ibs_por_fora = true` e o preço reflete alíquota cheia (`10,5%`) em vez de `6,3315%`. | Abrir diligência para repactuação do preço final. |
| `SIMPLES_REDUTOR_INDEVIDO` | Empresa em regime tradicional aplicando desconto governamental | `recolhe_cbs_ibs_por_fora = false`, mas a planilha deduz o redutor de `39,7%`. | Notificar para readequação da composição do DAS. |
| `REVISAO_MANUAL_NCM` | NCM/NBS com multiplicidade de tratamentos tributários | Consulta ao banco SQLite retorna mais de um enquadramento possível. | Selecionar a hipótese correta no Drawer lateral. |
| `DIVERGENCIA_BASE` | Divergência resolvida pela tese de base de cálculo | Valor diverge do cenário base, mas confere com o cálculo com a flag `iva_na_base_icms_iss` invertida. | Registrar em ata qual interpretação jurídica foi utilizada. |
| `DIVERGENCIA_VALOR` | Inconsistência de cálculo generalizada | Discrepância financeira fora dos limiares sem correspondência de teses conhecidas. | Exigir abertura detalhada de planilha de custos. |

# **4\. Integração com a Base Oficial da Receita Federal**

## **4.1. Repositório de Origem e Diretrizes de Acoplamento**

A base analítica do motor apoia-se no repositório mantido pela Receita Federal: [ReceitaFederal/calculadora-rtc-regime-regular](https://github.com/ReceitaFederal/calculadora-rtc-regime-regular) (Licença MIT).

O projeto adota o repositório **exclusivamente como gerador de dados tabulares locais** (`calculadora-pro.db`) e documentação normativa. A aplicação em tempo de execução permanece desacoplada do ecossistema Java/Spring Boot da Receita Federal.

As estruturas aproveitadas no arquivo SQLite incluem: NCM, NBS, CST, `cClassTrib`, dispositivos de fundamentação legal e correlações com os anexos de alíquotas reduzidas da LC 214/2025.

## **4.2. Estratégias de Geração da Base SQLite**

* **Rota 1 (Compilação Oficial via Flyway):** Requer Java 25 instalado no ambiente. Clona o repositório da Receita e executa:  
  `mvnw.cmd flyway:migrate -Dflyway.configFiles=flyway\flyway-pro.conf --batch-mode --errors`  
  O arquivo gerado é posicionado em `./data/receita/calculadora-pro.db`.  
* **Rota 2 (Fallback via Script Node.js):** Execução do utilitário `scripts/build-receita-db.ts`, que lê sequencialmente os scripts DDL/DML `.sql` do diretório de migrações da Receita e os aplica via `better-sqlite3`.  
* **Rastreabilidade de Dados:** Manutenção do arquivo `data/receita/metadata.json` registrando a data de consolidação, identificador de release e hash SHA-1 do commit de origem da Receita.

## **4.3. Classificação em Três Estados Operacionais**

A verificação de regras fiscais por NCM/NBS no SQLite segue tripla tipificação:

* **1\. Regra Unívoca:** Associação direta identificada. Aplicação automática da alíquota e redução setorial cabível, registrando `cClassTrib` e fundamento legal.  
* **2\. Múltiplas Regras:** O código admite destinações distintas com impactos tributários variáveis. A linha é marcada com o badge `REVISAO_MANUAL_NCM`, apresentando no Drawer lateral o rol de opções para seleção pontual do pregoeiro.  
* **3\. Registro Não Localizado em Exceções:** Ausência nas hipóteses específicas. O motor aplica a tributação padrão (`0%` de redução setorial), anotando a condição na memória de cálculo.

## **4.4. Padrões Numéricos Oficiais e Boas Práticas da Receita Federal**

* **Precisão Aritmética (ADR003):** Manutenção interna de cálculos operando com **8 casas decimais** e método de arredondamento bancário **`HALF_EVEN`** via `decimal.js`, mitigando dispersões de arredondamento em relação aos sistemas emissores de documentos fiscais (NF-e/NFS-e).  
* **Fórmula da Carga Combinada:** Execução multiplicativa das camadas de redução:  
  `Aliq_Efetiva = Aliq_Referencia * (1 - Reducao_Setorial) * (1 - Redutor_Compras_Publicas)`  
* **Resiliência de Processamento em Lote:** O processamento de arquivos não é interrompido por inconformidades isoladas. Linhas inconsistentes recebem status de erro específico (`INCONSISTENCIA_ENTRADA` ou `REVISAO_MANUAL`), permitindo o processamento dos demais itens da planilha.

# **5\. Especificação de Interface e Experiência do Usuário (UI/UX)**

A interface prioriza eficiência operacional, densidade visual limpa e renderização estrita de dados numéricos (`font-variant-numeric: tabular-nums`).

## **Componentes Globais Fixos**

* **Seletor de Exercício Fiscal:** Alternador de ano (`2027` padrão, expansível até `2033`), carregado de `config/parametros_fiscais.json`.  
* **Controle de Tese Tributária:** Switch `IVA na base do ICMS/ISS` com atualização imediata da tela e visualização dividida ("Comparar Lado a Lado").  
* **Indicador de Base Oficial:** Tag de status indicando versão, commit e data de compilação da base SQLite local.  
* **Seletor de Luminosidade:** Alternância dinâmica de tema (Modo Claro / Modo Escuro).

## **Painel 1 — Auditoria em Lote (Fluxo Principal)**

* **Módulo de Entrada de Arquivos:** Área de arrastar e soltar (Drag & Drop) para `.xlsx` e `.csv`, contendo atalho para descarregar a planilha padrão e assistente de mapeamento de colunas.  
* **Métricas Principais (KPIs):** Indicadores do Valor Total Proposto versus Valor Total Auditado, cálculo de potencial de economia pública (R\$ e %) e filtros imediatos por badges de status.  
* **Tabela Principal (TanStack Table):**  
  * Colunas visíveis: `Item`, `Descrição`, `NCM/NBS`, `Regime`, `Preço Proposto`, `Preço Auditado`, `Variação (R$ / %)`, `Diagnóstico (Badge)`.  
  * Filtros por categoria, ordenação por valor financeiro discrepante e paginação local de baixa latência.  
* **Drawer Lateral de Detalhamento:**  
  * Dropdown dinâmico de enquadramento legal para linhas em estado `REVISAO_MANUAL_NCM`.  
  * Controles manuais para verificação de exceções (`recolhe_cbs_ibs_por_fora`, `dispensa_presencial`, alterações pontuais de alíquotas).  
  * Painel estruturado da Memória de Cálculo passo a passo (preço líquido, base de ICMS/ISS por dentro, base CBS/IBS, alíquotas e deduções) com utilitário de cópia para a área de transferência.  
  * Comparativo direto: Cenário Base versus Cenário com Bitributação.  
* **Relatório Consolidado (`.xlsx`):**  
  * Aba 1 (`Auditoria`): Relação dos itens com realce condicional e fechamento dos totais.  
  * Aba 2 (`Cenario_Alternativo`): Recomputação dos dados sob a tese fiscal alternativa.  
  * Aba 3 (`Memoria_de_Calculo`): Rastreamento detalhado dos passos matemáticos, parâmetros aplicados e metadados da base oficial.

## **Painel 2 — Simulador Rápido (Item Avulso)**

* Estrutura de dois blocos: parâmetros e dados do item à esquerda, projeção financeira em tempo real à direita.  
* Sistema de preenchimento automático para NCM/NBS alimentado pelo SQLite, com busca fonética ou por dígitos.  
* Exibição das diferenças com e sem aplicação do redutor de 39,7%, evidenciando eventuais sobras orçamentárias na proposta, acompanhado de botão para cópia imediata da fundamentação textual.

## **Painel 3 — Parâmetros do Sistema**

* Interface para consulta dos parâmetros de `config/parametros_fiscais.json`.  
* Permite ajuste temporário de simulação (tolerância de cálculo, alíquotas de referência e percentual municipal padrão) sem demandar edição de arquivos locais.

# **6\. Critérios de Qualidade e Suíte de Testes do MVP**

A conclusão da versão preliminar exige a aprovação nos seguintes testes unitários automatizados (via Vitest ou equivalente):

* **Teste 1 — Mercadoria Padrão:** Cálculo de item padrão (ICMS por dentro \+ CBS/IBS por fora com dedução de 39,7%) em ambas as posições da flag `iva_na_base_icms_iss`.  
* **Teste 2 — Prestação de Serviços:** Serviço municipal sujeito a ISS com incidência de CBS/IBS e aplicação de redutor público.  
* **Teste 3 — Simples Nacional Geral:** Verificação de que contratos vinculados ao Simples tradicional (`recolhe_cbs_ibs_por_fora = false`) e MEI **não** absorvem a dedução governamental.  
* **Teste 4 — Simples Híbrido:** Confirmação da aplicação integral do redutor governamental quando `recolhe_cbs_ibs_por_fora = true`.  
* **Teste 5 — Bloqueio Legal do Redutor:** Itens configurados com `dispensa_presencial = true` ou sujeitos a alíquotas uniformes de combustíveis sem concessão do redutor de 39,7%.  
* **Teste 6 — Cumulatividade de Incentivos Setoriais:** Itens com redução setorial prévia (ex.: saúde, educação, cesta básica) combinados ao redutor governamental.  
* **Teste 7 — Rastreamento de Erro de Cotação:** Sinalização correta do alerta `REDUTOR_ESQUECIDO` para itens do regime geral que mantenham a carga de `10,5%` sem o fator de `39,7%`.  
* **Teste 8 — Estabilidade Numérica:** Ausência de anomalias decorrentes de ponto flutuante em execuções de grandes matrizes de dados.

# **7\. Backlog: Não Essenciais (Fase 2+)**

**NOTA TÉCNICA AO IMPLEMENTADOR:**  
Os itens desta seção **NÃO compõem o escopo do MVP**. Devem apenas nortear escolhas arquiteturais desacopladas, servindo como planejamento de evolução posterior.

## **7.1. Consulta Cadastral de Fornecedores por CNPJ**

* Consulta automatizada via APIs públicas (BrasilAPI, Minha Receita ou ReceitaWS) ao digitar o CNPJ na proposta.  
* Preenchimento prévio da situação cadastral, CNAE, município da sede (sugerindo ISS local) e regime tributário oficial.  
* Sistema de cache local no SQLite da aplicação para garantir disponibilidade de dados de fornecedores recorrentes sem depender de internet.

## **7.2. Registro Local de Licitações e Séries Históricas**

* Base SQLite complementar (`data/app/auditorias.db`) para guarda dos pregões realizados, números de processo administrativo e servidores responsáveis.  
* Módulo comparativo automático entre as propostas iniciais e as readequadas pós-negociação.

## **7.3. Módulos Avançados de Entrada e Parsing**

* Perfis pré-definidos de importação estruturados para sistemas externos (Compras.gov.br, BLL Compras, Portal de Compras Públicas).  
* Leitor e validador de arquivos XML de NF-e e NFS-e para conferência cruzada entre as notas fiscais emitidas na liquidação da despesa e as propostas homologadas no certame.

## **7.4. Automação de Documentos Administrativos**

* Geração de despachos de diligência fundamentados em formato `.docx` ou `.pdf` para saneamento de divergências nas propostas de fornecedores.  
* Emissão de anexos de justificativa técnica de preços com memória de cálculo para inclusão nos autos de Estudos Técnicos Preliminares (ETP).

## **7.5. Módulos Adicionais de Análise**

* **Modo Estimador de Preços (Transição 2026/2027):** Painel focado na conversão de preços de mercado históricos para a nova estrutura tributária, anexando notas explicativas de metodologia.  
* **Equalizador Técnico de Propostas:** Matriz de desempate e aferição de vantajosa real para a administração, equilibrando custos líquidos entre fornecedores do Simples tradicional e do Regime Regular.  
* **Painel de Atualização da Base:** Ferramenta na própria interface para verificar e atualizar os scripts da base da Receita Federal mantida no GitHub.  
* **Biblioteca de Itens Críticos do Órgão:** Catálogo de NCMs/NBS de compras frequentes do município ou ente público com atalhos de seleção rápida.

