# Task 09 — UI Funcional Parte 2: Simulador Rápido, Parâmetros, `page.tsx` e Validação Build/Testes

- **Tier de Modelo Designado:** `flash` (componentes finais + integração e validação completa `npm test` + `npm run build`).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-09.md`
  - `src/types/auditoria.ts`
  - `src/components/providers/auditor-context.tsx`
  - `src/components/layout/header-global.tsx`
  - `src/components/auditoria/painel-lote.tsx`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `src/components/simulador/painel-simulador.tsx`
  - `src/components/parametros/painel-parametros.tsx`
  - `src/app/page.tsx`
  - `relatorios-tasks/relatorio-task9.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task9.md`

## Especificação Técnica

1. `painel-simulador.tsx` (Painel 2):
   - Grid 2 colunas: parâmetros do item à esquerda, projeção financeira em tempo real à direita (atualizando via `POST /api/simular` com debounce curto ou submit instantâneo).
   - Esquerda:
     - Tipo (`BEM` / `SERVICO`), autocomplete NCM/NBS consultando `GET /api/catalogo?q=...&tipo=...`, seletor de `cClassTrib` se múltiplas regras.
     - Modo entrada: Valor Líquido Sem Tributos ou Preço Final Proposto (com campos opcionais frete/encargos, desconto, IPI, alíquota ICMS/ISS).
     - Switches `recolhe_cbs_ibs_por_fora` e `dispensa_presencial`.
     - Seção **Parâmetro de Pesquisa de Preços (2026 -> 2027)**: campo `Preço Referência 2026` + `PIS/COFINS 2026 (%)` exibindo aviso explícito sobre não-equivalência a reajuste direto pela não cumulatividade da CBS/IBS.
   - Direita:
     - Comparativo direto Com Redutor (`39,7%`) vs. Sem Redutor (`10,5%`), evidenciando sobra/economia orçamentária em R$ e %.
     - Comparativo Cenário Base vs. IVA na Base ICMS/ISS.
     - Equações passo a passo + botão `Copiar Fundamentação SEI/ETP`.
2. `painel-parametros.tsx` (Painel 3):
   - Tabela do cronograma `2027`–`2033` e tabela das `27 UFs` carregadas de `config/parametros_fiscais.json`.
   - Formulário de ajuste temporário de sessão: `toleranciaReais` (`0.01` a `0.04`), `icmsPct`, `issPct`, overrides de `cbsReferenciaPct`, `ibsUfReferenciaPct`, `ibsMunReferenciaPct`, `redutorComprasGovPct` e botão `Restaurar Padrões Oficiais`.
3. `src/app/page.tsx`:
   - Monta `AuditorProvider` envolvendo `HeaderGlobal` e renderização condicional de `PainelLote`, `PainelSimulador` e `PainelParametros`.
4. **Validação Obrigatória:**
   - Executar `npm test` (Vitest) — todas as suítes devem passar.
   - Executar `npm run build` (`next build`) — deve concluir com exit code `0` (gerando `.next/BUILD_ID` para o `.bat`).

## Critérios de Aceite
- `npm test` passa 100%.
- `npm run build` conclui com exit code `0`.
- `relatorios-tasks/relatorio-task9.md` gravado com logs exatos de testes e build.
