# Task 02 — Parâmetros Fiscais 2027–2033, 27 UFs e Script `iniciar-auditor.bat`

- **Tier de Modelo Designado:** `flash_lite` (tarefa determinística de configuração JSON, schema Zod e script batch Windows).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-02.md`
  - `src/types/auditoria.ts`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `config/parametros_fiscais.json`
  - `src/lib/config/parametros.ts`
  - `iniciar-auditor.bat`
  - `relatorios-tasks/relatorio-task2.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task2.md`

## Especificação Técnica

1. Criar `config/parametros_fiscais.json` aderente a `ConfiguracaoFiscalSistema`:
   - `anoPadrao: 2027`, `ufPadrao: "SP"`, `icmsPadraoPct: "18.00"`, `issPadraoPct: "5.00"`, `toleranciaPadraoReais: "0.01"`, `toleranciaMaxCompraGovReais: "0.04"`, `ivaNaBaseIcmsIssPadrao: false`.
   - `ufs`: todas as 27 UFs (`AC` 19.00, `AL` 19.00, `AM` 20.00, `AP` 18.00, `BA` 20.50, `CE` 20.00, `DF` 20.00, `ES` 17.00, `GO` 19.00, `MA` 22.00, `MG` 18.00, `MS` 17.00, `MT` 17.00, `PA` 19.00, `PB` 20.00, `PE` 20.50, `PI` 21.00, `PR` 19.50, `RJ` 20.00, `RN` 18.00, `RO` 19.50, `RR` 20.00, `RS` 17.00, `SC` 17.00, `SE` 19.00, `SP` 18.00, `TO` 20.00).
   - `cronograma` de `"2027"` a `"2033"`:
     - `2027` e `2028`: `cbsReferenciaPct: "10.4000"`, `ibsUfReferenciaPct: "0.0500"`, `ibsMunReferenciaPct: "0.0500"`, `redutorComprasGovPct: "39.7000"`, `fatorTransicaoIcmsIss: "1.0000"`, `pisCofinsExtinto: true`.
     - `2029`: `cbsReferenciaPct: "10.4000"`, `ibsUfReferenciaPct: "1.0500"`, `ibsMunReferenciaPct: "0.6500"`, `redutorComprasGovPct: "39.7000"`, `fatorTransicaoIcmsIss: "0.9000"`, `pisCofinsExtinto: true`.
     - `2030`: `cbsReferenciaPct: "10.4000"`, `ibsUfReferenciaPct: "2.1000"`, `ibsMunReferenciaPct: "1.3000"`, `redutorComprasGovPct: "39.7000"`, `fatorTransicaoIcmsIss: "0.8000"`, `pisCofinsExtinto: true`.
     - `2031`: `cbsReferenciaPct: "10.4000"`, `ibsUfReferenciaPct: "3.1500"`, `ibsMunReferenciaPct: "1.9500"`, `redutorComprasGovPct: "39.7000"`, `fatorTransicaoIcmsIss: "0.7000"`, `pisCofinsExtinto: true`.
     - `2032`: `cbsReferenciaPct: "10.4000"`, `ibsUfReferenciaPct: "4.2000"`, `ibsMunReferenciaPct: "2.6000"`, `redutorComprasGovPct: "39.7000"`, `fatorTransicaoIcmsIss: "0.6000"`, `pisCofinsExtinto: true`.
     - `2033`: `cbsReferenciaPct: "10.4000"`, `ibsUfReferenciaPct: "10.5000"`, `ibsMunReferenciaPct: "6.5000"`, `redutorComprasGovPct: "39.7000"`, `fatorTransicaoIcmsIss: "0.0000"`, `pisCofinsExtinto: true`.
2. Criar `src/lib/config/parametros.ts`:
   - Ler `path.join(process.cwd(), 'config', 'parametros_fiscais.json')` com `fs.readFileSync`, validar com `zod`, cachear em memória e exportar `getParametrosFiscais(): ConfiguracaoFiscalSistema` e `getParametrosAno(ano: AnoFiscal, config?: ConfiguracaoFiscalSistema): ParametrosAnoFiscal`.
3. Criar `iniciar-auditor.bat` na raiz com encoding UTF-8 (`chcp 65001 >nul`):
   - Verifica `node -v` (exibe erro amigável e `pause` se não encontrado).
   - Se `node_modules` não existir, executa `call npm install`.
   - Se `data\receita\calculadora-pro.db` não existir, executa `node scripts\build-receita-db.mjs`.
   - Abre navegador em `http://localhost:3000` (após breve `timeout /t 2 >nul` ou `start "" "http://localhost:3000"`).
   - Se `.next\BUILD_ID` existir, executa `call npm run start`; senão executa `call npm run dev`.

## Critérios de Aceite
- JSON válido e validado pelo schema Zod em `src/lib/config/parametros.ts`.
- `npx tsc --noEmit` sem erros nos arquivos criados.
- `relatorios-tasks/relatorio-task2.md` gravado.
