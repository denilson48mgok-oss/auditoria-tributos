# Task Bugfix 06 — Pré-Visualização Editável Inline no Modal De-Para

## Objetivo
Permitir corrigir células inválidas ou valores diretamente na tabela de Pré-Visualização do Modal De-Para antes de clicar em *"Confirmar e Auditar Planilha"*.

## Decisões Aprovadas (/grill-me + /ponytail full)
- Listar **linhas com erro fixadas no topo** + amostra (com botão opcional para expandir todas as linhas em scroll simples).
- Edição inline com `<input>` nativo sob clique em cada célula e destaque visual (borda/fundo rose) para células inválidas conforme o mapeamento ativo.
- Enviar `linhasOverride` em `/api/auditoria/lote` para que as edições inline reflitam na auditoria sem reprocessar o buffer bruto original.

## Arquivos-Alvo
- `src/components/auditoria/upload-mapper.tsx`
- `src/app/api/auditoria/lote/route.ts`
- `src/lib/excel/ingestor.ts`
