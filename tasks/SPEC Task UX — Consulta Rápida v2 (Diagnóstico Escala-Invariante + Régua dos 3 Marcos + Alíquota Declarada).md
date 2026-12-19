# 

# **SPEC TASK UX — Consulta Rápida v2 (Diagnóstico Escala-Invariante \+ Régua dos 3 Marcos \+ Alíquota Declarada)**

Projeto: auditor-tributos-licitacoes (Next.js · TypeScript · decimal.js · Vitest)  
Meta de Economia: 2 arquivos criados e 1 editado (3 arquivos no total). Zero novas dependências npm. Zero edição em motores centrais ou tipos globais.

Arquivos Intocáveis: `src/types/auditoria.ts`, `src/lib/fiscal/calculadora.ts`, `base-calculo.ts`, `memoria-calculo.ts`, `painel-simulador.tsx`, `src/app/api/*`, `src/app/page.tsx`, `seletor-tarefa.tsx`, `globals.css`.

# **1\. Mapa Cirúrgico (3 Arquivos Totais)**

Escopo de Leitura: `CODEBASE_INDEX.md` (apenas linhas de consulta) e `src/components/consulta/painel-consulta-rapida.tsx`.

| Ação | Caminho do Arquivo | Escopo Exato |
| :---- | :---- | :---- |
| Criar | src/lib/fiscal/**tests**/consulta-diagnostico.test.ts | 9 testes Vitest cobrindo: R\$ 1,00 micro, R\$ 1,00 com alíquota declarada 10,5%, R\$ 50,00, R\$ 1.000,00 (+4c e arredondado), R\$ 1.000.000,00, ISS 5% Cenário B vs. Cheio, lance abaixo do teto e Simples DAS. |
| Editar | src/components/consulta/painel-consulta-rapida.tsx | Integrar diagnosticarLanceConsulta, exibir Régua Visual dos 3 Marcos e prova de Imposto Implícito vs. Legal, incluir campo opcional de alíquota CBS/IBS na gaveta, ajustar rótulo do card e corrigir sobreposição da pílula Alt+M. |

# **2\. Motor de Diagnóstico Escala-Invariante (src/lib/fiscal/consulta-diagnostico.ts)**

Regra de Ouro: Não recalcular preço justo do zero. Consumir valores apurados pelo `auditarItem` em `painel-consulta-rapida.tsx` como strings decimais, sem acoplamento a `src/types/auditoria.ts`.

# **2.1. Contratos Enxutos**

```
export type StatusDiagnosticoLance =
  | 'LANCE_ACEITAVEL'             // Lance <= Teto + tolJusto (verde; destaca desconto se abaixo do teto)
  | 'REDUTOR_ESQUECIDO_DECLARADO' // Alíquota declarada na proposta bate com a cheia (~10,5%) -> certeza 100%
  | 'ALIQUOTA_ACIMA_LEGAL'        // Alíquota declarada acima da legal (outro percentual) -> certeza 100%
  | 'PROVAVEL_CENARIO_B'          // Lance colado no Cenário B (IVA na base de ICMS/ISS)
  | 'INDICIO_REDUTOR_ESQUECIDO'   // Lance colado no preço sem desconto 39,7% (pega +R$ 0,04 e arredondamentos)
  | 'ACIMA_DO_IMPOSTO_CHEIO'      // Lance maior até do que o preço sem desconto de 39,7%
  | 'DIVERGENCIA_INTERMEDIARIA'   // Lance acima do teto, fora dos marcos conhecidos
  | 'VALOR_MICRO_INCONCLUSIVO';   // gap (cheio - justo) < R$ 0,10 e sem alíquota declarada

export interface InputDiagnosticoLance {
  valorLiquidoBase: string;
  subtotalBaseLocal: string;      // valorBaseIcmsIss do auditarItem (ex.: "1219.51")
  precoJusto: string;             // Cenário A (ex.: "1282.82")
  precoCenarioB: string;          // Cenário B (ex.: "1296.73")
  precoSemRedutor: string;        // precoJusto + economiaRedutorGov (ex.: "1324.51")
  ivaJusto: string;               // vCbs + vIbsUf + vIbsMun (ex.: "63.31")
  ivaCheio: string;               // ivaJusto + economiaRedutorGov (ex.: "105.00")
  aliquotaEfetivaPct: string;     // ex.: "6.3315"
  aliquotaCheiaPct: string;       // ex.: "10.50"
  lanceProposto: string;
  aliquotaDeclaradaPct?: string | null;
  elegivelRedutorGov: boolean;
  recolheCbsIbsPorFora: boolean;
  ivaNaBaseAtivo: boolean;
}
```

# **2.2. Hierarquia de Decisão (100% decimal.js · ROUND\_HALF\_EVEN)**

Variáveis Iniciais:

* `pTeto = ivaNaBaseAtivo ? precoCenarioB : precoJusto`  
* `diferenca = r2(lance - pTeto)` e `diferencaPct = r2((diferenca / pTeto) * 100)`  
* `ivaImplicito = r2(lance - subtotalBaseLocal)` e `aliqImplicitaPct = r2((ivaImplicito / valorLiquidoBase) * 100)` (quando `recolheCbsIbsPorFora === true` e `base > 0`)  
* `excessoAlemCheio = max(0, r2(lance - precoSemRedutor))`

Ordem Estrita de Avaliação:

1. Alíquota Declarada: Se `recolheCbsIbsPorFora` e `aliquotaDeclaradaPct > 0`:  
   * Se `elegivelRedutorGov` e `|dec - aliqCheia| <= 0.15` \-\> `REDUTOR_ESQUECIDO_DECLARADO`.  
   * Se `dec > aliqEfetiva + 0.05` \-\> `ALIQUOTA_ACIMA_LEGAL`.  
   * Se `dec <= aliqEfetiva + 0.05`, segue para validação de preço.  
2. Simples Nacional / MEI (`recolheCbsIbsPorFora === false`):  
   * `tol = max(0.02, r2(pTeto * 0.0015))`.  
   * Se `lance <= pTeto + tol` \-\> `LANCE_ACEITAVEL`; senão \-\> `DIVERGENCIA_INTERMEDIARIA`.  
3. Trava Micro-Valor:  
   * `gapCheio = precoSemRedutor - precoJusto`.  
   * Se `elegivelRedutorGov` e `gapCheio < 0.10`:  
     * Se `lance <= pTeto + 0.02` \-\> `LANCE_ACEITAVEL`.  
     * Senão \-\> `VALOR_MICRO_INCONCLUSIVO`.  
4. Tolerância Adaptativa Escala-Invariante:  
   * `gapAB = |precoCenarioB - precoJusto|`; `gapBC = |precoSemRedutor - precoCenarioB|`.  
   * `tol(marco, dist) = max(0.02, min(r2(marco * 0.0015), r2(dist * 0.30)))` (dist \<= 0 usa `r2(marco * 0.0015)`).  
   * Classificação por proximidade:  
     * `lance <= pTeto + tolJusto` \-\> `LANCE_ACEITAVEL` (`abaixoDoTeto = lance < pTeto - 0.02`).  
     * `!ivaNaBaseAtivo` e `gapAB >= 0.04` e `|lance - precoCenarioB| <= tolB` \-\> `PROVAVEL_CENARIO_B`.  
     * `elegivelRedutorGov` e `|lance - precoSemRedutor| <= tolCheio` \-\> `INDICIO_REDUTOR_ESQUECIDO`.  
     * `elegivelRedutorGov` e `lance > precoSemRedutor + tolCheio` \-\> `ACIMA_DO_IMPOSTO_CHEIO`.  
     * Casos restantes \-\> `DIVERGENCIA_INTERMEDIARIA`.

# **2.3. Coordenadas da Régua Visual por Zonas**

* `posJusto = 20`  
* `posCheio = 78`  
* `posCenarioB = 20 + ((precoCenarioB - precoJusto) / (precoSemRedutor - precoJusto)) * 58` (clamped 26..72; oculto se `gapAB < 0.04`)  
* `posLance`:  
  * Lance abaixo do justo: mapeado linearmente em 4..18.  
  * Entre justo e cheio: interpolação linear em 20..78.  
  * Acima do cheio: mapeado em 80..96 (clamp máximo de 96%).

# **2.4. Vetores-Ouro Vitest**

1. Base 1000, ICMS 18% (justo 1282.82, cenB 1296.73, cheio 1324.51), lance 1324.55 (+4c) \-\> `INDICIO_REDUTOR_ESQUECIDO`, ivaImplicito 105.04 (10.50%).  
2. Mesmo cenário, lance 1325.00 (arredondado) \-\> `INDICIO_REDUTOR_ESQUECIDO`.  
3. Mesmo cenário, lance 1296.73 \-\> `PROVAVEL_CENARIO_B`.  
4. Mesmo cenário, lance 1250.00 \-\> `LANCE_ACEITAVEL` (abaixoDoTeto \= true).  
5. Mesmo cenário, lance 1380.00 \-\> `ACIMA_DO_IMPOSTO_CHEIO` (excessoAlemCheio \= 55.49).  
6. Base 1.00 (justo 1.28, cheio 1.32), lance 1.32 sem alíquota \-\> `VALOR_MICRO_INCONCLUSIVO`.  
7. Base 1.00, lance 1.32 com aliquotaDeclaradaPct "10.5" \-\> `REDUTOR_ESQUECIDO_DECLARADO`.  
8. Base 1000000 (justo 1282827.20, cenB 1296725.61, cheio 1324512.20), lance 1324500.00 \-\> `INDICIO_REDUTOR_ESQUECIDO`.  
9. Base 1000, ISS 5% (justo 1115.95, cenB 1119.28, cheio 1157.63), lance 1119.28 \-\> `PROVAVEL_CENARIO_B`.

# **3\. Melhorias em src/components/consulta/painel-consulta-rapida.tsx**

1. Ajuste de Rótulo Superior: Substituir "Desconto público de 39,7% ativo" por "Item elegível ao desconto de 39,7%" (ou "Sem desconto 39,7% (Simples / Exceção)" quando inelegível).  
2. Campo de Alíquota na Gaveta: Input "Alíquota CBS/IBS escrita na proposta (%) — opcional" com placeholder "Ex.: 10,50". Repassar valor para `auditarItem` e `diagnosticarLanceConsulta`. Exibir tag resumida no cabeçalho se preenchido.  
3. Prova Visual no Modo Conferir Lance:  
   * Régua Visual: Barra horizontal com marcações fixas (`Justo 39,7%`, `Cenário B`, `Sem desconto`) e marcador visual do lance informado (`posLance`).  
   * Prova de Imposto: Painel duplo comparando imposto legal devido contra imposto implícito calculado no lance (ou alíquota declarada).  
4. Mensagens Prontas para Pregão (`gerarMensagemChatConsulta`): Textos em PT-BR com valores formatados para esclarecimento direto no chat conforme o status diagnosticado.  
5. Layout Inferior: Alinhar botões do rodapé à esquerda via `flex flex-wrap items-center gap-3` e aplicar `pb-16` no container para evitar sobreposição da pílula `Alt+M`.

# **4\. Prompt de Execução**

```
Implemente a Consulta Rápida v2 (Diagnóstico Escala-Invariante + Régua dos 3 Marcos + Alíquota Declarada + Fix Pílula Alt+M) seguindo o SPEC anexo com máxima economia de tokens:

1. Invoque o subagente scout (somente leitura) para ler APENAS src/components/consulta/painel-consulta-rapida.tsx e src/lib/fiscal/arredondamento.ts (não ler outros módulos).
2. Crie APENAS 2 arquivos (src/lib/fiscal/consulta-diagnostico.ts e src/lib/fiscal/__tests__/consulta-diagnostico.test.ts) e edite APENAS 1 arquivo (src/components/consulta/painel-consulta-rapida.tsx) em modo Ponytail: 100% decimal.js, zero alteração em src/types/auditoria.ts ou calculadora.ts, 9 vetores-ouro passando de primeira, régua visual por zonas (sem esmagar), prova CBS+IBS devido vs. implícito, campo opcional de alíquota declarada na gaveta, correção do rótulo "Item elegível ao desconto de 39,7%" e botões de rodapé alinhados à esquerda com folga para nunca encavalar na pílula Alt+M.
3. Rode npm run test -- --reporter=dot, npm run build e npm run map.
4. Invoque o subagente fiscal-reviewer para auditar o git diff e corrija qualquer bloqueante.
```

