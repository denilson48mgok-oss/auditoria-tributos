# Task 04 — Módulo de Consulta SQLite Read-Only (`src/lib/receita-db/`)

- **Tier de Modelo Designado:** `flash` (queries SQL relacionais tipadas em `node:sqlite` + testes unitários contra banco real).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-04.md`
  - `src/types/auditoria.ts`
  - `data/receita/metadata.json`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `src/lib/receita-db/connection.ts`
  - `src/lib/receita-db/queries.ts`
  - `src/lib/receita-db/index.ts`
  - `src/lib/receita-db/__tests__/receita-db.test.ts`
  - `relatorios-tasks/relatorio-task4.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task4.md`

## Especificação Técnica

1. `connection.ts`:
   - Abrir `data/receita/calculadora-pro.db` com `DatabaseSync` de `'node:sqlite'` usando `{ open: true, readOnly: true }` (singleton cached em `globalThis` para dev hot-reload).
   - Exportar `getReceitaDb(): DatabaseSync` e `getReceitaDbMetadata(): ReceitaDbMetadata` (lendo `data/receita/metadata.json`).
2. `queries.ts`:
   - Implementar normalização de códigos (`replace(/\D/g, '')`).
   - Implementar `buscarCatalogoNcmNbs(termo: string, tipo?: TipoOperacao, limite = 20)`: busca por prefixo numérico ou termo na descrição (`LIKE`) nas tabelas `NCM` (`NCM_CD`, `NCM_DESCRICAO`) e `NBS` (`NBS_CD`, `NBS_DESCRICAO`, `NBS_LC_116`).
   - Implementar `consultarRegraFiscalPorCodigo(codigo: string, tipo: TipoOperacao, dataReferencia = '2027-01-01'): ResultadoConsultaReceita`:
     - **Atenção crítica ao schema oficial verificado (`V0053`):**
       - Consultar descrição em `NCM` ou `NBS` (inclusive fallback se usuário passou código LC 116 como `"01.07"` ou `"1.07"` -> buscar em `NBS.NBS_LC_116`).
       - Para `tipo === 'BEM'`: buscar vínculos em `NCM_APLICAVEL` com prefix matching oficial (`NCMA_NCM_CD = SUBSTR(:codigo, 1, LENGTH(NCMA_NCM_CD))`) filtrando fora exceções em `EXCECAO_NCM_APLICAVEL` (`ENCM_NCMA_ID = NCMA_ID AND ENCM_NCM_CD = SUBSTR(:codigo, 1, LENGTH(ENCM_NCM_CD))`).
       - Para `tipo === 'SERVICO'`: buscar vínculos em `NBS_APLICAVEL` com prefix matching (`NBSA_NBS_CD = SUBSTR(:codigo, 1, LENGTH(NBSA_NBS_CD))`) filtrando fora exceções em `EXCECAO_NBS_APLICAVEL` (`ENBS_NBSA_ID = NBSA_ID AND ENBS_NBS_CD = SUBSTR(:codigo, 1, LENGTH(ENBS_NBS_CD))`).
       - Fazer join com `CLASSIFICACAO_TRIBUTARIA` (`CLTR_ID`, `CLTR_CD`, `CLTR_DESCRICAO`, `CLTR_MEMORIA_CALCULO`, `CLTR_TIPO_ALIQUOTA`, `CLTR_IND_GMONOPADRAO`), `SITUACAO_TRIBUTARIA` (`SITR_CD`, `SITR_DESCRICAO`), `ANEXO` (`ANXO_NUMERO`, `ANXO_DESCRICAO`, `ANXO_NUMERO_ITEM`), `FUNDAMENTACAO_CLASSIFICACAO` -> `FUNDAMENTACAO_LEGAL` (`FDLG_TEXTO_CURTO`, `FDLG_REFERENCIA_NORMATIVA`), `TRATAMENTO_CLASSIFICACAO` -> `TRATAMENTO_TRIBUTARIO` (`TRTR_IN_POSSUI_MONOFASIA`, `TRTR_IN_POSSUI_AJUSTE`), e `PERCENTUAL_REDUCAO` (`PERE_CLTR_ID`, `PERE_TBTO_ID`, `PERE_VALOR`).
       - **Vigência:** Para tabelas estruturais (`NCM_APLICAVEL`, `NBS_APLICAVEL`, `CLASSIFICACAO_TRIBUTARIA`, `PERCENTUAL_REDUCAO`), filtrar `INICIO_VIGENCIA <= :data AND (FIM_VIGENCIA IS NULL OR FIM_VIGENCIA >= :data)`. Não exigir vigência 2027 de `ALIQUOTA_REFERENCIA`/`ALIQUOTA_AD_VALOREM` (pois `V0053` encerrou essas tabelas auxiliares em `2026-12-31`).
       - **Escala `PERCENTUAL_REDUCAO`:** Verificar `MAX(PERE_VALOR)` em `PERCENTUAL_REDUCAO`; se `<= 1`, multiplicar por `100` (ex.: `0.6` -> `"60.00"`); se `> 1`, manter em `0..100` formatado com 2 casas. `PERE_TBTO_ID = 2` corresponde a CBS e `3`/`4` a IBS.
       - **Monofasia / Alíquota Uniforme:** `aliquotaUniformeMonofasica = Boolean(CLTR_IND_GMONOPADRAO === 1 || TRTR_IN_POSSUI_MONOFASIA === 1 || SITR_CD === '620')`.
       - **Tripla tipificação (`SPECS §4.3`):**
         - 0 opções encontradas -> `estado: 'PADRAO_SEM_EXCECAO'`, retornando 1 opção padrão sintética (`cClassTrib: '000001'`, `cst: '000'`, `descricao: 'Tributação integral (sem redução setorial)'`, `reducaoCbsPct: '0.00'`, `reducaoIbsPct: '0.00'`, `aliquotaUniformeMonofasica: false`, `fundamentoLegal: 'LC 214/2025 — Regra Geral'`).
         - 1 opção distinta -> `estado: 'UNIVOCA'`.
         - >1 opções distintas -> `estado: 'MULTIPLAS_REGRAS'`.
3. `src/lib/receita-db/index.ts`: re-exportar funções públicas.
4. `src/lib/receita-db/__tests__/receita-db.test.ts`: testar conexão real com `calculadora-pro.db`, busca autocomplete NCM/NBS, consulta de NCM comum sem exceção (`PADRAO_SEM_EXCECAO`), consulta de NCM com redução/múltiplas regras (ex. medicamento `30049099` ou combustível `27101921` verificando retorno real do banco) e metadata.

## Critérios de Aceite
- `npx vitest run src/lib/receita-db/__tests__/receita-db.test.ts` passa 100%.
- `npx tsc --noEmit` sem erros.
- `relatorios-tasks/relatorio-task4.md` gravado.
