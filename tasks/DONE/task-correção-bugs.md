# CORREÇÃO DE BUGS CRÍTICOS + MELHORIAS DE QoL & UX

O sistema está funcionando muito bem visualmente (Cobalt Blue ficou ótimo), mas nos testes em vídeo encontramos **3 bugs críticos** na importação/layout e **2 melhorias essenciais de QoL**. Corrija os pontos abaixo mantendo intactas as regras do motor fiscal (`decimal.js`) e os testes unitários (adicionando novos testes para os bugs corrigidos).

---

## 1. CORREÇÕES CRÍTICAS (PRIORIDADE MÁXIMA)

### 1.1. Bug da Alíquota em Decimal vinda do Excel (`0.18` sendo lida como `0,18%`)
- **Causa:** Planilhas `.xlsx` formatadas como porcentagem armazenam `18%` como `0.18` e `5%` como `0.05`. O importador está passando `0.18` direto para o campo que espera `18` (pontos percentuais), gerando ICMS de `0,18%` em vez de `18%`.
- **Correção obrigatória no parser/importador:**
  - Normalizar colunas percentuais (`Aliq_ICMS_ISS`, `Reducao_Setorial`, `Aliq_CBS_IBS_Declarada`): se o valor numérico vindo do Excel estiver entre `0` (exclusivo) e `1` (inclusive), **ou** se o `numFmt` da célula contiver `%`, converter automaticamente multiplicando por `100` (ex.: `0.18` → `18`, `0.05` → `5`, `1` com formato `%` → `100`).
  - Exibir um badge discreto na pré-visualização do Modal De-Para quando essa conversão automática ocorrer: `Percentuais Excel normalizados (ex: 0,18 → 18%)`.
  - Criar teste unitário específico cobrindo importação de `0.18`, `0.05`, `1.0` (100% cesta básica) e `18` (já em percentual).

### 1.2. Modal "Mapeamento de Colunas (De-Para)" Incompleto + Auto-Map Incorreto
- **Corrigir auto-map:** Impedir que a coluna `Recolhe_CBS_IBS_Por_Fora` (texto `SIM`/`NAO`) seja auto-mapeada para `Alíquota CBS/IBS Declarada (%)`. Só auto-mapear campos numéricos para colunas cujos valores de amostra sejam numéricos.
- **Adicionar os 4 campos faltantes no De-Para (com auto-map inteligente):**
  1. `Recolhe CBS/IBS por Fora (SIM/NAO)`
  2. `Redução Setorial (%)`
  3. `Dispensa Presencial (SIM/NAO)`
  4. `Monofásico / Alíquota Uniforme (SIM/NAO)`
- **Adicionar toggle `Monofásico / Alíquota Uniforme (Art. 472, II)`** tanto no **Drawer da Auditoria** quanto no **Simulador**, travando o redutor de 39,7% quando ativo (corrigindo o falso alerta de `REDUTOR_ESQUECIDO` em combustíveis como Óleo Diesel S-10).

### 1.3. Correção de Overflow no Drawer Lateral e Altura da Home
- **Drawer (`Sheet`):** Corrigir o corte horizontal na borda direita em telas `1366px`–`1920px` (inclusive com escala de 125% no Windows). Usar `w-full sm:max-w-2xl overflow-y-auto overflow-x-hidden`, aplicar `min-w-0` nos filhos de grids/flex e garantir que nenhum botão (`Alterar / Buscar NCM-NBS`, `Aplicar Alíquota`) nem os cards `Cenário A / B` ou a tabela `Demonstrativo Tributário` vazem para fora do Drawer.
- **Tela Inicial (Cockpit):** Reduzir levemente o padding vertical da Dropzone e o espaçamento vertical (`gap-4`, `py-6`) para que os 2 cards Bento inferiores caibam 100% visíveis sem corte na dobra em desktop.

---

## 2. MELHORIAS DE QUALIDADE DE VIDA (QoL)

### 2.1. Edição Completa de Item (na Tabela/Drawer e na Importação)
- **Na Auditoria (Tabela + Drawer):**
  - Adicionar botão discreto de **Editar (ícone lápis)** em cada linha da tabela e no cabeçalho do Drawer.
  - Permitir editar todos os dados do item sem precisar mexer na planilha externa: `Descrição`, `Tipo (Mercadoria/Serviço)`, `NCM/NBS`, `Quantidade`, `Valor Líquido Unit.`, `Valor Proposto Unit.`, `Alíquota ICMS/ISS (%)`, `Redução Setorial (%)`, `Recolhe CBS/IBS por fora`, `Dispensa Presencial` e `Monofásico/Uniforme`.
  - Ao salvar, recalcular imediatamente o item, os KPIs do topo e a exportação Excel. Incluir botão discreto `Restaurar original` quando o item tiver sido editado manualmente (com tag sutil `Editado`).
- **Na Importação (Modal De-Para):**
  - Tornar as células da tabela de **Pré-Visualização** editáveis com clique (inline) antes de clicar em *"Confirmar e Auditar Planilha"*, com destaque visual em células com erro ou valor inválido para o usuário corrigir ali mesmo na hora.

### 2.2. Rótulos Humanos + Micro-Descrições Diretas em Todos os Campos
- **Eliminar 100% dos nomes de variáveis na UI:** Nunca exibir `recolhe_cbs_ibs_por_fora` ou `dispensa_presencial` na tela.
- **Adicionar explicação curta e direta (micro-legenda de 1 linha ou tooltip `?` no hover)** em cada campo do **Simulador**, do **Drawer** e do **Modal De-Para**, usando linguagem prática de licitação:
  - **Recolhe CBS/IBS por fora:** *"Ative para Lucro Real, Lucro Presumido ou Simples Híbrido. Desative para Simples tradicional (DAS) ou MEI — sem redutor de 39,7%."*
  - **Dispensa Presencial:** *"Ative apenas se a compra for presencial E por dispensa de licitação (art. 472, I — bloqueia o redutor)."*
  - **Monofásico / Alíquota Uniforme:** *"Ative para combustíveis e itens de alíquota nacional uniforme (art. 472, II — bloqueia o redutor)."*
  - **Valor Líquido Base:** *"Preço unitário do item antes de ICMS/ISS e antes de CBS/IBS."*
  - **Valor Proposto (Fornecedor):** *"Preço unitário final informado pelo licitante na proposta para conferência."*
  - **Alíquota ICMS / ISS (%):** *"Digite em percentual inteiro (ex.: 18 para 18% de ICMS ou 5 para 5% de ISS). Deixe 0 para Simples DAS."*
  - **Redução Setorial (%):** *"Desconto legal do produto/serviço (ex.: 60% saúde/educação, 100% cesta básica). Preenchido via NCM/NBS ou manual."*
  - **Frete / Desconto / Imp. Seletivo (Simulador):** Micro-dica de 1 linha explicando como entra ou sai da base de cálculo unificada.
  - **Pesquisa de Preços 2026 → 2027:** Micro-dica lembrando que serve apenas como parâmetro técnico (não é reajuste automático devido aos créditos da CBS).

---

## 3. VALIDAÇÃO OBRIGATÓRIA AO FINAL
1. Testar a importação da planilha `Licitacao_Teste_Reforma_2027_12_Itens.xlsx` e confirmar que os 12 itens agora batem com o gabarito esperado (Total Proposto `R$ 281.498,81`, Total Auditado Cenário A `R$ 277.903,36`, Divergência `R$ 3.595,45`, e Óleo Diesel S-10 validado como `OK`).
2. Rodar toda a suíte de testes unitários e `npm run build` sem erros.