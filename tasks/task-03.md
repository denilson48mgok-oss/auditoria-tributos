# Task 03 — Compilador da Base SQLite Oficial da Receita Federal

- **Tier de Modelo Designado:** `flash` (script Node.js usando `node:sqlite` + sparse clone Git).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-03.md`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `scripts/build-receita-db.mjs`
  - `data/receita/calculadora-pro.db`
  - `data/receita/metadata.json`
  - `relatorios-tasks/relatorio-task3.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task3.md`

## Especificação Técnica

1. Criar `scripts/build-receita-db.mjs` (ESM `.mjs`) usando exclusivamente APIs nativas do Node.js v26 (`node:sqlite`, `node:fs`, `node:path`, `node:child_process`).
2. O script deve:
   - Definir caminhos: `data/receita`, `data/receita/.tmp-repo`, `data/receita/calculadora-pro.db`, `data/receita/metadata.json`.
   - Limpar `data/receita/.tmp-repo` caso exista de execução anterior e fazer sparse clone raso do repositório oficial `https://github.com/ReceitaFederal/calculadora-rtc-regime-regular.git`:
     - `git clone --depth 1 --filter=blob:none --sparse https://github.com/ReceitaFederal/calculadora-rtc-regime-regular.git data/receita/.tmp-repo`
     - `git -C data/receita/.tmp-repo sparse-checkout set flyway/sql`
   - Capturar `commitSha1` (`git -C data/receita/.tmp-repo rev-parse HEAD`) e data do commit (`git -C data/receita/.tmp-repo log -1 --format=%cI`).
   - Remover `data/receita/calculadora-pro.db` (e `-wal`/`-shm`/`-journal`) caso já exista.
   - Abrir `new DatabaseSync(dbPath)` e executar os scripts na ordem exata do Flyway:
     1. `flyway/sql/criacao/beforeMigrate.sql`
     2. `flyway/sql/criacao/B0001__sistema_tributario_completo.sql`
     3. Todos os arquivos `V*.sql` em `flyway/sql/manutencao/` ordenados numericamente pelo inteiro após `V` (ex.: `V0002`..`V0060+`).
     4. `flyway/sql/criacao/afterMigrate.sql`
   - Nota: caso `beforeMigrate.sql` contenha `PRAGMA`s incompatíveis com bloco ou transação, executar statement a statement ou `db.exec(sql)` tratando corretamente `afterMigrate.sql` (que possui `SELECT`s de verificação ao final).
   - Fechar o banco (`db.close()`), reabrir em `{ readOnly: true }`, consultar:
     - `SELECT COUNT(*) AS c FROM NCM`
     - `SELECT COUNT(*) AS c FROM NBS`
     - `SELECT COUNT(*) AS c FROM CLASSIFICACAO_TRIBUTARIA`
     - `SELECT VRBD_VERSAO_BASE_DADO AS v FROM VERSAO_BASE_DADO ORDER BY VRBD_ID DESC LIMIT 1`
   - Remover `data/receita/.tmp-repo` ao final (inclusive no bloco `finally`).
   - Gravar `data/receita/metadata.json` conforme `ReceitaDbMetadata`:
     `{ compiladoEm, repositorioOrigem, commitSha1, versaoBanco, totalNcm, totalNbs, totalClassificacoes }`.
3. Executar `node scripts/build-receita-db.mjs` e confirmar a geração real de `data/receita/calculadora-pro.db` e `data/receita/metadata.json`.

## Critérios de Aceite
- Execução de `node scripts/build-receita-db.mjs` com exit code `0`.
- `data/receita/calculadora-pro.db` > 0 bytes e `data/receita/metadata.json` preenchido com SHA-1 real e contagens > 0.
- Pasta temporária `data/receita/.tmp-repo` removida após build.
- `relatorios-tasks/relatorio-task3.md` gravado.
