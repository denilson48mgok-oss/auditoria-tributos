# Task Bugfix 07 — Edição Completa de Item via Drawer e Restaurar Original

## Objetivo
Permitir editar todos os 11 campos do item diretamente na Auditoria, recalculando imediatamente item, KPIs e exportação Excel, com tag `Editado` e botão `Restaurar original`.

## Decisões Aprovadas (/grill-me + /ponytail full)
- **Botão lápis na linha da tabela (`TabelaAuditoria`) e no cabeçalho do `DrawerDetalhe`** abre o **próprio Drawer em modo de edição** (1 único formulário compartilhado, sem modal extra e sem edição inline na tabela principal).
- Campos editáveis: `Descrição`, `Tipo (Mercadoria/Serviço)`, `NCM/NBS`, `Quantidade`, `Valor Líquido Unit.`, `Valor Proposto Unit.`, `Alíquota ICMS/ISS (%)`, `Redução Setorial (%)`, `Recolhe CBS/IBS por fora`, `Dispensa Presencial` e `Monofásico / Alíquota Uniforme`.
- Snapshot `originaisPorId` sob demanda no `AuditorContext`: exibe tag `Editado` na tabela e no Drawer, além do botão `Restaurar original`. Ao alterar NCM/NBS ou Tipo, limpar cache de regra NCM para reconsulta automática no SQLite.

## Arquivos-Alvo
- `src/components/providers/auditor-context.tsx`
- `src/components/auditoria/painel-lote.tsx`
- `src/components/auditoria/tabela-auditoria.tsx`
- `src/components/auditoria/drawer-detalhe.tsx`
