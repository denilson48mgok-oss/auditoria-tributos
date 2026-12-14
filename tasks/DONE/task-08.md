# Task 08 — UI Funcional Parte 1: Header Global + Painel 1 (Auditoria em Lote, TanStack Table v8 e Drawer)

- **Tier de Modelo Designado:** `flash` (componentes React/Tailwind funcionais).
- **Status:** `PRONTA`
- **Arquivos Permitidos de Leitura (Read Allowlist):**
  - `tasks/task-08.md`
  - `src/types/auditoria.ts`
  - `src/app/layout.tsx`
  - `src/app/globals.css`
- **Arquivos Permitidos de Escrita (Write Allowlist):**
  - `src/components/providers/auditor-context.tsx`
  - `src/components/layout/header-global.tsx`
  - `src/components/auditoria/upload-mapper.tsx`
  - `src/components/auditoria/kpi-cards.tsx`
  - `src/components/auditoria/tabela-auditoria.tsx`
  - `src/components/auditoria/drawer-detalhe.tsx`
  - `src/components/auditoria/painel-lote.tsx`
  - `relatorios-tasks/relatorio-task8.md`
- **Relatório Obrigatório de Saída:** `relatorios-tasks/relatorio-task8.md`

## Especificação Técnica

Estética inicial funcional: Dashboard escura (`bg-slate-950`, superfícies `bg-slate-900 border-slate-800`, contrastes em azul `blue-500`/`blue-600`/`sky-400`, suporte a alternância Claro/Escuro e `tabular-nums` em todos os valores monetários e percentuais). Sem animações elaboradas nesta etapa (ficarão na Task 10).

1. `auditor-context.tsx`:
   - Busca `GET /api/status` na montagem para carregar `ConfiguracaoFiscalSistema` e `ReceitaDbMetadata`.
   - Gerencia estado global: `abaAtiva` (`'lote' | 'simulador' | 'parametros'`), `configSessao` (`ConfigSessaoAuditoria`), `compararLadoALado` (boolean), `tema` (`'dark' | 'light'`, aplicando/removendo classe `dark` em `document.documentElement`), `itensAuditados` (`ResultadoAuditoriaItem[]`), `resumoKpis` (`ResumoKpisAuditoria | null`), `recalcularLote(novosInputs?)` via `POST /api/auditoria/lote`.
2. `header-global.tsx`:
   - Controles fixos: Seletor Ano Fiscal (`2027`–`2033`), Seletor UF (`27 UFs` atualizando `icmsPct` automático), Switch `IVA na base do ICMS/ISS`, Botão `Comparar Lado a Lado`, Tag de status da base SQLite (`versaoBanco` + `commitSha1.slice(0,7)` + data), Toggle Claro/Escuro, e abas de navegação (`Auditoria em Lote`, `Simulador Rápido`, `Parâmetros`).
3. `upload-mapper.tsx`:
   - Zona Drag & Drop para `.xlsx`/`.csv`, botão `Baixar Planilha Padrão` (`/api/auditoria/template`), botão `Carregar Lote Exemplo` (4 itens ilustrativos enviados para `/api/auditoria/lote`), e modal/etapa De-Para exibindo preview e selects das colunas após `POST /api/auditoria/parse`.
4. `kpi-cards.tsx`:
   - Cards com Total Proposto, Total Auditado, Economia Pública Potencial (`R$` e `%`) e chips clicáveis para filtrar a tabela por `CodigoAlerta` (incluindo contagens).
5. `tabela-auditoria.tsx`:
   - `@tanstack/react-table` v8 com colunas: `Item`, `Descrição`, `NCM/NBS`, `Regime`, `Preço Proposto`, `Preço Auditado`, coluna condicional `Cenário Alt.` (quando `compararLadoALado = true`), `Variação (R$ / %)`, `Diagnóstico` (badge colorida semafórica).
   - Busca textual, ordenação por divergência financeira, filtro por badge e paginação local.
6. `drawer-detalhe.tsx`:
   - Painel lateral ao clicar em qualquer linha:
     - Se `REVISAO_MANUAL_NCM` (`opcoesDisponiveisNcm.length > 1`), dropdown para escolher `cClassTrib` + fundamento legal.
     - Se NCM/NBS ausente ou precisa alteração, input de busca conectada a `GET /api/catalogo`.
     - Switches `recolhe_cbs_ibs_por_fora` (Regime Regular/Simples Híbrido vs. Simples DAS/MEI), `dispensa_presencial` e input pontual de alíquota ICMS/ISS.
     - Comparativo lado a lado (Cenário Conservador vs. IVA na Base ICMS/ISS) + demonstrativo `gTribCompraGov` (CBS, IBS_UF, IBS_Mun com e sem redutor).
     - Memória de Cálculo passo a passo + botão `Copiar Parecer SEI/ETP` (`navigator.clipboard.writeText`).
7. `painel-lote.tsx`: integra upload/mapper, KPIs, botão `Exportar Relatório (.xlsx)` (`/api/auditoria/exportar`), tabela e drawer.

## Critérios de Aceite
- `npx tsc --noEmit` passa sem erros.
- `relatorios-tasks/relatorio-task8.md` gravado.
