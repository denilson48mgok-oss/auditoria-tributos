# Task 05 — Motor Fiscal ADR003 (`decimal.js`), Engenharia Reversa, Memória SEI/TCE e 8 Testes Obrigatórios

- **Tier de Modelo Designado:** `pro` (núcleo matemático-jurídico crítico de alta precisão).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-05.md`
  - `src/types/auditoria.ts`
  - `config/parametros_fiscais.json`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `src/lib/fiscal/arredondamento.ts`
  - `src/lib/fiscal/base-calculo.ts`
  - `src/lib/fiscal/calculadora.ts`
  - `src/lib/fiscal/memoria-calculo.ts`
  - `src/lib/fiscal/index.ts`
  - `src/lib/fiscal/__tests__/motor-fiscal.test.ts`
  - `relatorios-tasks/relatorio-task5.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task5.md`

## Especificação Técnica

1. `arredondamento.ts`:
   - Configurar `const DecimalFiscal = Decimal.clone({ precision: 34, rounding: Decimal.ROUND_HALF_EVEN });`
   - **Proibido `number`/`float`** em qualquer cálculo monetário/alíquota. Entradas strings convertidas com `new DecimalFiscal(str)` (sanitizando vírgula PT-BR se necessário).
   - `arredondarValorFiscal(val)` -> 2 casas (`ROUND_HALF_EVEN`)
   - `arredondarAliquotaPublicada(val)` -> 4 casas (`ROUND_HALF_EVEN`)
   - `ZERO`, `CEM`, `UM`, helpers `d(v)`, `fmt2(d)`, `fmt4(d)`.
2. `base-calculo.ts` (`BaseCalculoUnificada` conforme Receita Federal):
   - `calcularBaseUnificada(valorLiquido, freteEncargos, impostoSeletivo, descontoIncondicional, ipi)`:
     `V_liq = valorLiquido + freteEncargos + impostoSeletivo - descontoIncondicional - ipi` (garantindo mínimo `0`, sem arredondamento intermediário antes da publicação conforme ADR003).
   - `calcularProjecao2026Para2027(...)`: quando `precoReferencia2026` é informado, expurga PIS/COFINS 2026 (`9.25%` bens ou `3.65%` serviços se `pisCofins2026Pct` omitido) e ICMS/ISS vigentes para achar `valorLiquido2026Expurgado`, projeta 2027 com redutor governamental (`39,7%`) e anexa aviso expresso de não-equivalência a reajuste direto em razão da não cumulatividade plena da CBS/IBS (`SPECS §1`).
3. `calculadora.ts`:
   - **Elegibilidade ao Redutor de Compras Governamentais (Art. 472, LC 214/2025):**
     - `aplicaRedutorGov = input.recolheCbsIbsPorFora === true && input.dispensaPresencial === false && !Boolean(input.opcaoClassificacao?.aliquotaUniformeMonofasica)`.
     - Registrar `motivoBloqueioRedutor` quando bloqueado (ex.: `"Art. 472, I — Dispensa presencial"`, `"Art. 472, II — Alíquota uniforme/monofásica"`, `"Art. 472, III — Simples Nacional (DAS) / MEI"`).
   - **Alíquotas Efetivas (`TRATAMENTO_TRIBUTARIO` + `gTribCompraGov`):**
     - `redutorSetorialCbs` e `redutorSetorialIbs` vindos de `opcaoClassificacao` (ou `0`).
     - Se `opcaoClassificacao?.aliquotaFixaCbsPct` existir, usar alíquota fixa como base.
     - Sem redutor gov (`fatorGov = 1`): `aliqCbsSemRed = arred4(pCbs * (1 - rSetCbs/100))`, idem IBS UF e IBS Mun.
     - Com redutor gov (`fatorGov = aplicaRedutorGov ? (1 - redutorGovPct/100) : 1`):
       - Se `recolheCbsIbsPorFora === false`: alíquotas efetivas CBS/IBS por fora = `0.0000`.
       - Se `recolheCbsIbsPorFora === true`: `aliqCbsEfet = arred4(pCbs * (1 - rSetCbs/100) * fatorGov)`, idem `aliqIbsUfEfet` e `aliqIbsMunEfet`.
   - **Cálculo Direto de um Cenário (`ivaNaBaseIcmsIss: false | true`):**
     - `t_in = (aliqIcmsIssAplicadaPct / 100) * fatorTransicaoIcmsIss` (ICMS para `BEM`, ISS para `SERVICO`, respeitando override `input.aliquotaIcmsIssPct`).
     - `vBC_CbsIbs = arred2(V_liq)`.
     - `vCBS = arred2(vBC_CbsIbs * aliqCbsEfet / 100)`, `vIBSUF = arred2(vBC_CbsIbs * aliqIbsUfEfet / 100)`, `vIBSMun = arred2(vBC_CbsIbs * aliqIbsMunEfet / 100)`, `vIBS = vIBSUF + vIBSMun`.
     - Também calcular `vCbsSemRedutor`, `vIbsUfSemRedutor`, `vIbsMunSemRedutor` e `economiaRedutorGov = (vCbsSemRedutor + vIbsUfSemRedutor + vIbsMunSemRedutor) - (vCBS + vIBS)` (quando `recolheCbsIbsPorFora === true`).
     - Se `recolheCbsIbsPorFora === false` (Simples Nacional DAS / MEI): preço auditado usa apenas `V_liq / (1 - t_das)` quando `aliquotaDasSimplesPct` informada, ou `V_liq / (1 - t_in)` sem adicionar CBS/IBS por fora e sem aplicar redutor de `39,7%`.
     - Para `ivaNaBaseIcmsIss = false`:
       - `baseCalculoIcmsIss = arred2(V_liq / (1 - t_in))`
       - `valorIcmsIss = arred2(baseCalculoIcmsIss - arred2(V_liq))`
       - `precoUnitarioAuditado = baseCalculoIcmsIss + vCBS + vIBS`
     - Para `ivaNaBaseIcmsIss = true`:
       - `precoUnitarioAuditado = arred2((arred2(V_liq) + vCBS + vIBS) / (1 - t_in))`
       - `baseCalculoIcmsIss = precoUnitarioAuditado`
       - `valorIcmsIss = arred2(precoUnitarioAuditado - arred2(V_liq) - vCBS - vIBS)`
     - `precoTotalAuditado = arred2(precoUnitarioAuditado * quantidade)`.
   - **Engenharia Reversa (quando `valorLiquidoBase` está ausente e há `precoFinalProposto`):**
     - `modoEngenhariaReversa = true`.
     - Prioridade 1: Se `precoReferencia2026` presente -> derivar `V_liq` expurgando PIS/COFINS 2026 e ICMS/ISS.
     - Prioridade 2: Se `aliquotaDeclaradaCbsIbsPct` presente -> inverter `precoFinalProposto` usando `t_in` e `aliquotaDeclaradaCbsIbsPct` (`V_liq = P_prop / (1/(1 - t_in) + t_decl)` no cenário conservador, ou `P_prop * (1 - t_in) / (1 + t_decl)` no alternativo) para achar `V_liq` implícito e calcular `precoUnitarioAuditado` com a regra legal correta.
     - Prioridade 3: Apenas `precoFinalProposto` -> inverter o cenário ativo assumindo a carga legal para decompor `V_liq`, ICMS/ISS, CBS e IBS.
   - **Diagnóstico e Alertas (`SPECS §3.3`):**
     - Validar entradas -> `INCONSISTENCIA_ENTRADA`.
     - Se `estadoRegraNcm === 'MULTIPLAS_REGRAS'` e sem escolha explícita do auditor -> `REVISAO_MANUAL_NCM`.
     - Comparar `precoUnitarioProposto` contra `cenarioAtivo.precoUnitarioAuditado`, `cenarioAlternativo.precoUnitarioAuditado`, e cenário simulado com `redutorGov = 0` (para detectar `REDUTOR_ESQUECIDO`) e cenário simulado com `redutorGov = 39.7%` no Simples Nacional (para detectar `SIMPLES_REDUTOR_INDEVIDO`).
     - Também detectar `REDUTOR_ESQUECIDO` / `SIMPLES_REDUTOR_INDEVIDO` via `aliquotaDeclaradaCbsIbsPct` dentro de `±0.05 p.p.` da alíquota cheia vs. reduzida.
     - Respeitar `toleranciaReais` (default `"0.01"`).
4. `memoria-calculo.ts`: Gerar `equacoesPassoAPasso: string[]` e `memoriaCalculoTextoFormal: string` pronto para colar em ETP / Ata / Diligência (citando Lei 14.133/2021, LC 214/2025 art. 472, Res. Senado 61/2026, `cClassTrib`, valores e ação sugerida).
5. `src/lib/fiscal/__tests__/motor-fiscal.test.ts`: Implementar todos os **8 testes obrigatórios da Seção 6 do `SPECS.md`** + validações de arredondamento ADR003.

## Critérios de Aceite
- `npx vitest run src/lib/fiscal/__tests__/motor-fiscal.test.ts` passa 100% (todos os 8 cenários).
- Zero ocorrências de cálculo monetário com `number` nativo.
- `npx tsc --noEmit` sem erros.
- `relatorios-tasks/relatorio-task5.md` gravado.
