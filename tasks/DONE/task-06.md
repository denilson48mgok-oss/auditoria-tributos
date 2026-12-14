# Task 06 — Processamento Excel/CSV: Ingestão De-Para, Planilha Modelo e Exportação Analítica 3 Abas

- **Tier de Modelo Designado:** `flash` (parsing ExcelJS/CSV com sanitização PT-BR sem float + geração de workbook 3 abas).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-06.md`
  - `src/types/auditoria.ts`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `src/lib/excel/ingestor.ts`
  - `src/lib/excel/template.ts`
  - `src/lib/excel/exporter.ts`
  - `src/lib/excel/index.ts`
  - `src/lib/excel/__tests__/excel.test.ts`
  - `relatorios-tasks/relatorio-task6.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task6.md`

## Especificação Técnica

1. `ingestor.ts`:
   - `inspecionarPlanilha(buffer: Buffer, nomeArquivo: string)`: lê `.xlsx` (primeira aba via `exceljs`) ou `.csv` (remove BOM UTF-8, auto-detecta delimitador `;` ou `,`, respeita aspas). Retorna `{ colunas: string[], preview: Record<string, string>[], mapeamentoSugerido: MapeamentoColunasExcel, totalLinhas: number }`.
   - Heurística de auto-mapeamento cobrindo cabeçalhos de Compras.gov.br, BLL, PCP e planilhas próprias (`Item`/`Lote`, `Descrição`/`Objeto`, `NCM`/`NBS`, `Tipo`/`Natureza`, `Regime`/`Enquadramento`, `Qtd`/`Quantidade`, `Preço Proposto`/`Valor Unitário`, `Valor Líquido`, `ICMS`/`ISS`, `Alíquota CBS/IBS`, `Estimado 2026`/`Referência 2026`).
   - `converterLinhasParaInputs(buffer: Buffer, nomeArquivo: string, mapeamento: MapeamentoColunasExcel): InputCalculoItem[]`:
     - Sanitizador numérico **100% em string/Decimal** (sem `parseFloat`): `"R$ 1.234,56"` -> `"1234.56"`, `"1234.56"` -> `"1234.56"`, `"18,00%"` -> `"18.00"`.
     - Detecta `recolheCbsIbsPorFora` pelo texto da coluna `Regime` (ex.: `"Simples Nacional"`, `"DAS"`, `"MEI"` -> `false`; `"Simples Híbrido"`, `"Lucro Real"`, `"Presumido"`, `"Regular"` -> `true`, default `true` se ausente).
     - Detecta `tipoOperacao` (`"SERVICO"` se texto contiver serviço/ISS ou código parecer NBS/LC116; senão `"BEM"`).
     - Nunca aborta o lote se uma linha estiver malformada (preserva linha com valor inválido para que o motor sinalize `INCONSISTENCIA_ENTRADA`).
2. `template.ts`:
   - `gerarPlanilhaModeloBuffer(): Promise<Buffer>`: gera `.xlsx` com cabeçalhos claros estilizados em azul-marinho, largura automática e 4 linhas de exemplo realistas (Mercadoria Regime Regular, Serviço ISS, Medicamento Redução 60%, Simples Nacional DAS).
3. `exporter.ts`:
   - `gerarRelatorioAuditoriaBuffer(itens: ResultadoAuditoriaItem[], config: ConfigSessaoAuditoria, metadata: ReceitaDbMetadata): Promise<Buffer>`:
     - **Aba 1 (`Auditoria`)**: Cabeçalho institucional + KPIs consolidados + tabela de itens com valores numéricos cravados pelo motor ADR003 (usando `Number(new Decimal(...).toFixed(2))` apenas na escrita final da célula formatada `R$ #,##0.00` após somas exatas em `Decimal`), cores de badge por alerta e linha de Totais.
     - **Aba 2 (`Cenario_Alternativo`)**: Recálculo completo sob a tese tributária inversa (`iva_na_base_icms_iss` invertido) + coluna de impacto financeiro comparativo entre teses.
     - **Aba 3 (`Memoria_de_Calculo`)**: Metadados da base oficial (`versaoBanco`, `commitSha1`, `compiladoEm`, `anoFiscal`, `uf`, `toleranciaReais`, base normativa LC 214/2025 art. 472 & Res. Senado 61/2026) + tabela detalhada por item (`cClassTrib`, `Fundamento Legal`, `Equações Passo a Passo`, `Texto Formal SEI/ETP`).
4. `src/lib/excel/__tests__/excel.test.ts`: testar round-trip gerar template -> inspecionar -> converter para `InputCalculoItem[]`, parsing CSV PT-BR com `;` e `"R$ 1.250,50"`, e geração de workbook 3 abas verificando nomes das abas e presença do SHA-1 na Aba 3.

## Critérios de Aceite
- `npx vitest run src/lib/excel/__tests__/excel.test.ts` passa 100%.
- `npx tsc --noEmit` sem erros.
- `relatorios-tasks/relatorio-task6.md` gravado.
