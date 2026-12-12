# Task 07 — Rotas de API Next.js (`src/app/api/`)

- **Tier de Modelo Designado:** `flash` (API Routes App Router com Zod + `runtime = 'nodejs'`).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-07.md`
  - `src/types/auditoria.ts`
  - `src/lib/config/parametros.ts`
  - `src/lib/receita-db/index.ts`
  - `src/lib/fiscal/index.ts`
  - `src/lib/excel/index.ts`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `src/app/api/status/route.ts`
  - `src/app/api/catalogo/route.ts`
  - `src/app/api/simular/route.ts`
  - `src/app/api/auditoria/parse/route.ts`
  - `src/app/api/auditoria/lote/route.ts`
  - `src/app/api/auditoria/exportar/route.ts`
  - `src/app/api/auditoria/template/route.ts`
  - `relatorios-tasks/relatorio-task7.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task7.md`

## Especificação Técnica

Todas as rotas devem exportar `export const runtime = 'nodejs';`, validar entrada com `zod` e retornar erros estruturados HTTP 400/500 em JSON sem vazar stacktraces.

1. `GET /api/status`: retorna `{ metadata: getReceitaDbMetadata(), config: getParametrosFiscais() }`.
2. `GET /api/catalogo`:
   - Se `?codigo=...&tipo=BEM|SERVICO`: retorna `consultarRegraFiscalPorCodigo(...)`.
   - Se `?q=...&tipo=BEM|SERVICO`: retorna `buscarCatalogoNcmNbs(...)`.
3. `POST /api/simular`:
   - Recebe `{ input: InputCalculoItem, configSessao: ConfigSessaoAuditoria }`.
   - Se `input.codigoNcmNbs` informado e `input.opcaoClassificacao` não fixada manualmente, consulta `consultarRegraFiscalPorCodigo` e preenche `estadoRegraNcm`, `opcoesDisponiveisNcm` e `opcaoClassificacao` (se unívoca ou 1ª opção como preview).
   - Executa motor fiscal e retorna `{ resultado: ResultadoAuditoriaItem, consultaReceita?: ResultadoConsultaReceita | null }`.
4. `POST /api/auditoria/parse`:
   - Recebe `FormData` com campo `file` (`.xlsx` ou `.csv`), retorna resultado de `inspecionarPlanilha(...)`.
5. `POST /api/auditoria/lote`:
   - Aceita `multipart/form-data` (`file`, `mapeamento` JSON, `configSessao` JSON) OU `application/json` (`{ itens: InputCalculoItem[], configSessao: ConfigSessaoAuditoria }`) para recálculo imediato em memória quando o usuário edita algo no Drawer ou muda Ano/UF/Tese no Header.
   - Resolve regras NCM/NBS no SQLite para itens com código ainda não resolvido, roda o motor fiscal item a item, calcula `ResumoKpisAuditoria` usando `Decimal` (sem float!) e retorna `{ itens: ResultadoAuditoriaItem[], resumoKpis: ResumoKpisAuditoria }`.
6. `POST /api/auditoria/exportar`:
   - Recebe `{ itens: ResultadoAuditoriaItem[], configSessao: ConfigSessaoAuditoria }`, chama `gerarRelatorioAuditoriaBuffer` e retorna `NextResponse` binário `.xlsx` com `Content-Disposition: attachment; filename="relatorio-auditoria-tributaria.xlsx"`.
7. `GET /api/auditoria/template`:
   - Chama `gerarPlanilhaModeloBuffer()` e retorna `NextResponse` binário `.xlsx` com `Content-Disposition: attachment; filename="modelo-auditoria-licitacoes.xlsx"`.

## Critérios de Aceite
- `npx tsc --noEmit` passa sem erros.
- Todas as 7 rotas exportam `runtime = 'nodejs'`.
- `relatorios-tasks/relatorio-task7.md` gravado.
