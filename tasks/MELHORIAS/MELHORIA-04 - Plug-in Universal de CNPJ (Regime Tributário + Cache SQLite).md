# **SPEC TASK 04 — Plug-in Universal de CNPJ (Regime Tributário \+ Cache SQLite \+ Slot NF-e no Menu)**

**Projeto:** `auditor-tributos-licitacoes` (Next.js App Router · TypeScript · `better-sqlite3` · Zod · Vitest)  
**Ordem no Roadmap:** 1 de 2 (executar ANTES da Task 05 — Módulo Conferir Nota Fiscal XML)

## **Diretriz Muquirana (Economia Máxima de Tokens & UX em 1º Lugar)**

* **ZERO** novas dependências npm (`better-sqlite3`, `zod` e `fetch` nativo já estão instalados).  
* **ZERO** alterações nos motores fiscais e tipos globais (`src/types/auditoria.ts`, `calculadora.ts`, `base-calculo.ts`, `equalizador.ts`, `reequilibrio-tcu.ts`, `pesquisa-precos.ts`, `src/lib/excel/*` e `src/lib/receita-db/*` são intocáveis).  
* Cache salvo em banco SQLite separado (`data/cnpj-cache.sqlite`), criado automaticamente sob demanda — nunca interfere na base oficial `data/receita.sqlite` nem se perde quando o script de migração RFB roda.  
* UX 100% à prova de leigo: o servidor só cola o CNPJ (com ou sem pontuação) e o sistema preenche o regime automaticamente, exibe Razão Social/UF/Situação e alerta se a empresa estiver irregular ou no Simples.

# **1\. Mapa Cirúrgico (4 Criados \+ 6 Edições Mínimas)**

Leia apenas (via subagente `scout`): `CODEBASE_INDEX.md`, `src/lib/receita-db/connection.ts` (apenas padrão de caminho `data/` e singleton `better-sqlite3`), `src/components/layout/header-global.tsx` (apenas `MODULOS_EM_BREVE`), e apenas o bloco de seleção de regime de `painel-consulta-rapida.tsx`, `painel-simulador.tsx`, `painel-reequilibrio-tcu.tsx` e `painel-equalizador.tsx`.

| Ação | Caminho do Arquivo | Escopo Exato |
| :---- | :---- | :---- |
| **Criar** | `src/lib/cnpj/consulta-cnpj.ts` | Validador de DV (`limparCnpj`, `formatarCnpj`, `validarCnpj`), classificador de regime (2026 ECF \+ 2027 RTC), cliente BrasilAPI com fallback ReceitaWS (timeout 4,5s) e cache SQLite isolado em `data/cnpj-cache.sqlite` (TTL 7 dias). |
| **Criar** | `src/lib/cnpj/__tests__/consulta-cnpj.test.ts` | Testes Vitest 100% offline (fetch mockado \+ SQLite temporário/memória): DV válido/inválido, Simples/MEI, Real/Presumido via ECF, fallback ReceitaWS, situação irregular e cache hit/expiração. |
| **Criar** | `src/app/api/cnpj/[cnpj]/route.ts` | Endpoint `GET /api/cnpj/[cnpj]` (runtime nodejs), valida CNPJ via Zod/DV, consulta cache e APIs abertas e retorna JSON enxuto com mensagens amigáveis. |
| **Criar** | `src/components/ui/campo-cnpj.tsx` | Mini-componente plug-and-play Obsidian/Cobalt: máscara automática, busca instantânea ao completar 14 dígitos válidos, micro-card com Razão Social, UF, Situação, Regime e aviso honesto. |
| **Editar** | `src/components/layout/header-global.tsx` | Adicionar "Conferir Nota Fiscal (XML)" na lista `MODULOS_EM_BREVE` do dropdown Módulos (preparando o slot para a Task 05). |
| **Editar** | `src/components/consulta/painel-consulta-rapida.tsx` | Plugar `<CampoCnpj />` opcional no Passo 2 para preencher automaticamente Regime Regular vs. Simples DAS. |
| **Editar** | `src/components/simulador/painel-simulador.tsx` | Plugar `<CampoCnpj />` opcional no Passo 2 para preencher automaticamente o regime da empresa fornecedora. |
| **Editar** | `src/components/modulos/painel-reequilibrio-tcu.tsx` | Plugar `<CampoCnpj />` opcional no Passo 1 para pré-selecionar Cumulativo (3,65%), Não Cumulativo (9,25%) ou Simples DAS conforme ECF/Simples. |
| **Editar** | `src/components/modulos/painel-equalizador.tsx` | Plugar `<CampoCnpj modo="compacto" />` opcional em cada card de fornecedor para preencher Nome (Fantasia ou Razão Social) e Regime automaticamente. |
| **Editar** | `.gitignore` | Adicionar `data/cnpj-cache.sqlite*` para nunca versionar o cache local de consultas no Git. |

# **2\. Engenharia do Serviço de CNPJ (`src/lib/cnpj/consulta-cnpj.ts`)**

## **2.1. Contrato de Saída (`ConsultaCnpjResultado`)**

```
export type Regime2027Inferido = 'REGULAR' | 'SIMPLES_DAS' | 'INDETERMINADO';
export type Regime2026Inferido =
  | 'LUCRO_REAL'
  | 'LUCRO_PRESUMIDO'
  | 'SIMPLES_DAS'
  | 'ISENTA_IMUNE'
  | 'INDETERMINADO';

export interface ConsultaCnpjResultado {
  cnpj: string;                 // 14 dígitos limpos
  cnpjFormatado: string;        // 00.000.000/0001-91
  razaoSocial: string;
  nomeFantasia: string | null;
  uf: string;                   // ex.: 'MG'
  municipio: string;
  situacaoCadastral: string;    // ex.: 'ATIVA', 'BAIXADA', 'INAPTA', 'SUSPENSA'
  empresaAtiva: boolean;        // true somente se ATIVA
  optanteSimples: boolean | null;
  optanteMei: boolean | null;
  regime2027: Regime2027Inferido;
  regime2026: Regime2026Inferido;
  anoBaseEcf: number | null;    // último ano declarado na ECF (ex.: 2024 ou 2025)
  cnaePrincipal: string | null;
  avisoRegime: string;          // 1 frase clara em português de balcão
  origemDados: 'CACHE_LOCAL' | 'BRASIL_API' | 'RECEITA_WS';
  consultadoEm: string;         // ISO timestamp
}
```

## **2.2. Validação Local Obrigatória (Antes de qualquer rede)**

* `limparCnpj(raw: string): string`: remove tudo que não for dígito.  
* `formatarCnpj(cnpj: string): string`: formata 14 dígitos como 00.000.000/0001-91.  
* `validarCnpj(cnpj: string): boolean`: exige 14 dígitos, rejeita sequências repetidas (`^(\d)\1{13}$`) e valida rigorosamente os 2 dígitos verificadores (módulo 11, pesos `5..2, 9..2` e `6..2, 9..2`). Falha em 0ms sem rede. (Será reutilizada pela Task 05 na triagem de DANFE.)  
* `consultarCnpj(cnpj: string): Promise<ConsultaCnpjResultado>`: orquestra validação, cache SQLite e fallback BrasilAPI → ReceitaWS.

## **2.3. Cache SQLite Isolado (`data/cnpj-cache.sqlite`)**

* Singleton em `globalThis` (mesmo padrão seguro de `src/lib/receita-db/connection.ts`, mas em arquivo separado `data/cnpj-cache.sqlite` para nunca colidir com `scripts/build-receita-db.mjs`).  
* Garante `fs.mkdirSync(path.dirname(dbPath), { recursive: true })` e cria tabela se não existir:

```
CREATE TABLE IF NOT EXISTS cnpj_cache (
  cnpj TEXT PRIMARY KEY,
  payload_json TEXT NOT NULL,
  fonte TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
```

* **TTL:** 7 dias (`7 * 24 * 60 * 60 * 1000` ms).  
* **Resiliência Offline:** se o registro existir no cache mas estiver expirado (\> 7 dias) e a consulta online falhar (rede sem internet / firewall), devolver o cache vencido com `avisoRegime` anexando `"(dados em cache local — sem conexão agora)"` em vez de quebrar a tela.

## **2.4. Cadeia de Consulta Externa (Zero Chave de API)**

* **Primária — BrasilAPI:** `GET https://brasilapi.com.br/api/cnpj/v1/${cnpj}` (`AbortSignal.timeout(4500)`, header `Accept: application/json`).  
  * Lê `razao_social`, `nome_fantasia`, `uf`, `municipio`, `descricao_situacao_cadastral`, `opcao_pelo_simples`, `opcao_pelo_mei`, `cnae_fiscal_descricao` e `regime_tributario[]` (array de `{ ano, forma_de_tributacao }`).  
  * Para `regime2026`, pega o registro de **maior `ano`** em `regime_tributario[]` e normaliza `forma_de_tributacao`:  
    * Contém `REAL` → `'LUCRO_REAL'`  
    * Contém `PRESUMIDO` → `'LUCRO_PRESUMIDO'`  
    * Contém `ISENT` ou `IMUN` → `'ISENTA_IMUNE'`  
* **Fallback — ReceitaWS:** acionado se BrasilAPI retornar `5xx`, `429`, erro de rede ou timeout (`404` de CNPJ inexistente não precisa de fallback, devolve `404` amigável).  
  * `GET https://receitaws.com.br/v1/cnpj/${cnpj}` (`AbortSignal.timeout(4500)`).  
  * Mapeia `nome`, `fantasia`, `uf`, `municipio`, `situacao`, `simples?.optante`, `simei?.optante`, `atividade_principal?.[0]?.text`. (ReceitaWS não traz ECF → `regime2026 = 'INDETERMINADO'` se não for Simples).  
* **Falha total de rede:** retorna HTTP `503` com JSON `{ erro: "Não foi possível consultar o CNPJ online agora (rede indisponível ou bloqueada). Selecione o regime manualmente abaixo." }`.

## **2.5. Regras de Classificação e Mensagens Honestas (À Prova de Leigo)**

* **Se `optanteMei === true` ou `optanteSimples === true`:**  
  * `regime2027 = 'SIMPLES_DAS'`, `regime2026 = 'SIMPLES_DAS'`.  
  * `avisoRegime`: *"Optante pelo Simples Nacional / MEI. Não tem desconto de 39,7% — a menos que a empresa comprove na nota que escolheu o Simples Híbrido."*  
* **Se `optanteSimples === false` (fora do Simples):**  
  * `regime2027 = 'REGULAR'` (em 2027, tanto Real quanto Presumido estão no Regime Regular com desconto público de 39,7%).  
  * Se ECF indicou `LUCRO_REAL` (ano `X`): *"Regime Regular em 2027 (tem desconto gov. de 39,7%). Último histórico RFB ({X}): Lucro Real — confirme se não mudou em 2026."*  
  * Se ECF indicou `LUCRO_PRESUMIDO` (ano `X`): *"Regime Regular em 2027 (tem desconto gov. de 39,7%). Último histórico RFB ({X}): Lucro Presumido — confirme se não mudou em 2026."*  
  * Se sem ECF (empresa nova ou fallback ReceitaWS): *"Fora do Simples → Regime Regular em 2027 (tem desconto gov. de 39,7%). Para cálculos de 2026, confirme se é Lucro Real ou Presumido."*  
* **Alerta Crítico de Situação Cadastral:**  
  * `empresaAtiva = situacaoCadastral.toUpperCase() === 'ATIVA'`.  
  * Quando `empresaAtiva === false`, o componente exibe destaque vermelho vivo: **"Atenção: CNPJ com situação {situacaoCadastral} na Receita Federal — confira antes de contratar."**

# **3\. UX do Mini-Componente `<CampoCnpj />` (`src/components/ui/campo-cnpj.tsx`)**

Seguir 100% **Obsidian Dark \+ Cobalt Blue** (`#09090B`, `#111113`, `border-white/[0.08]`, `font-mono tabular-nums`, reutilizar `<DicaCampo />` de `src/components/ui/guia-tela.tsx`).

## **Props Enxutas**

```
interface CampoCnpjProps {
  onResultado: (dados: ConsultaCnpjResultado) => void;
  modo?: 'padrao' | 'compacto';   // 'compacto' para caber dentro de cada card do Equalizador
  rotulo?: string;                // default: "Não sabe o regime? Cole o CNPJ da empresa (opcional)"
  ufSessao?: string;              // se informado e diferente da UF da empresa, mostra micro-nota informativa
}
```

## **Comportamento "Bateu o Olho, Funcionou"**

* **Zero atrito:** o servidor cola qualquer formato (`12.345.678/0001-90` ou `12345678000190`). O input aplica máscara automática, valida os dígitos verificadores na hora e dispara a consulta automaticamente ao atingir 14 dígitos válidos (sem obrigar a achar botão, mantendo um botão discreto `Consultar` para reenvio).  
* **Se dígito verificador for inválido:** mostra mensagem instantânea em âmbar *"CNPJ com número inválido — confira os 14 dígitos"* sem fazer chamada de rede.  
* **Estado Carregando:** spinner discreto inline dentro do campo (`Buscando na Receita...`), nunca bloqueia o restante da tela.  
* **Resultado em 1 Micro-Card Limpo (logo abaixo do input):**  
  * Linha 1: **Razão Social** (truncada com `title`) \+ pill `UF` \+ selo de situação (`● Ativa` verde ou `⚠ {Situação}` vermelho) \+ botão `× Limpar`.  
  * Linha 2: Badge do regime detectado (`Regime Regular · 39,7%` azul, `Simples / MEI` âmbar, `Lucro Real` / `Lucro Presumido`) \+ micro-tag discreta de fonte (`Cache local` / `Receita`) \+ texto `avisoRegime` em 1 linha.  
  * Se `ufSessao && dados.uf !== ufSessao`: micro-aviso informativo discreto *"Empresa de {dados.uf} (sessão atual está em {ufSessao}) — ajuste a alíquota se for operação interestadual."* (nunca altera silenciosamente a UF global da sessão).  
* **Botão de Teste 1-Clique? Não poluir\!** Apenas placeholder claro `00.000.000/0001-91` \+ `<DicaCampo texto="Consulta a base aberta da Receita Federal e preenche automaticamente se a empresa é do Simples, MEI, Lucro Real ou Presumido. Fica salvo no seu computador por 7 dias." />`.

# **4\. Integração Cirúrgica nas 4 Telas \+ Dropdown `Módulos ▾`**

* **`header-global.tsx` (OBRIGATÓRIO):** Adicionar em `MODULOS_EM_BREVE` o novo módulo futuro:  
  * Título: **Conferir Nota Fiscal (XML)**  
  * Subtítulo curto: *"Audite NF-e 2027 item a item e faça triagem de DANFE"*  
  * Mantém exatamente o visual/comportamento dos itens futuros existentes (`Em breve`).  
* **`painel-consulta-rapida.tsx`:** Colocar `<CampoCnpj />` logo acima dos pills `Regime da empresa` no Passo 2\. Ao receber resultado:  
  * `SIMPLES_DAS` → marca `Simples Nacional (DAS) / MEI`  
  * `REGULAR` → marca `Regime Regular / Híbrido`  
* **`painel-simulador.tsx`:** Colocar `<CampoCnpj />` logo acima dos pills `Regime da empresa fornecedora` no Passo 2\. Mesmo mapeamento automático.  
* **`painel-reequilibrio-tcu.tsx`:** Colocar `<CampoCnpj />` no Passo 1 (`Qual o regime tributário da empresa hoje?`). Ao receber resultado:  
  * `regime2026 === 'SIMPLES_DAS'` → marca `Simples DAS`  
  * `regime2026 === 'LUCRO_REAL'` → marca `Não Cumulativo (9,25%)`  
  * `regime2026 === 'LUCRO_PRESUMIDO'` → marca `Cumulativo (3,65%)`  
  * Se `INDETERMINADO`, mantém seleção atual e exibe o `avisoRegime` orientando confirmar na planilha.  
* **`painel-equalizador.tsx`:** Colocar `<CampoCnpj modo="compacto" />` opcional em cada card de fornecedor. Ao receber resultado, preenche o campo `nome` (usando `nomeFantasia || razaoSocial`) e o `regime` (`REGULAR` ou `SIMPLES_DAS`) automaticamente.

# **5\. Prompt Pronto de Execução (1 Tiro — Pipeline de Subagentes)**

Cole o bloco abaixo no Google Antigravity na raiz do repositório `auditor-tributos-licitacoes`:

```
Implemente a Task 04 (Plug-in Universal de CNPJ + Slot "Conferir Nota Fiscal (XML)" no menu) conforme o SPEC Task 04 usando estritamente os subagentes de .agents/agents/:

1. Invoque o subagente scout (somente leitura) para mapear apenas src/lib/receita-db/connection.ts, header-global.tsx (MODULOS_EM_BREVE), guia-tela.tsx e os blocos de seleção de regime de painel-consulta-rapida.tsx, painel-simulador.tsx, painel-reequilibrio-tcu.tsx e painel-equalizador.tsx.
2. Implemente os 4 arquivos novos e as 6 edições mínimas em modo Ponytail: zero nova dependência npm, cache isolado em data/cnpj-cache.sqlite adicionado ao .gitignore, exportar limparCnpj/formatarCnpj/validarCnpj/consultarCnpj, zero alteração em src/types/auditoria.ts e nos motores fiscais, testes Vitest 100% offline com fetch mockado e UX 100% à prova de leigo.
3. Rode npm run test -- --reporter=dot, npm run build e npm run map.
4. Invoque o subagente fiscal-reviewer para auditar o git diff e corrija qualquer bloqueante antes de concluir.
```

# **6\. Critérios de Aceite e Smoke Test (60 Segundos)**

Antes de fazer o merge na main e avançar para a Task 05, valide os 5 pontos abaixo:

* **Dropdown Módulos:** confirmar que "Conferir Nota Fiscal (XML)" aparece listado como Em breve no menu superior.  
* **Validação local (0ms):** digitar um CNPJ com dígito verificador inválido na Consulta Rápida e confirmar o alerta âmbar instantâneo sem disparar requisição de rede.  
* **Preenchimento automático \+ Cache:** colar um CNPJ real ativo na Consulta Rápida e depois repetir o mesmo CNPJ no Simulador — a segunda consulta deve responder quase instantaneamente marcando origem "Cache local" e criar `data/cnpj-cache.sqlite` (ignorado no git status).  
* **Reequilíbrio TCU e Equalizador:** testar que o Reequilíbrio pré-seleciona o regime 2026 (ou orienta confirmar se indeterminado) e que o Equalizador preenche nome e regime do fornecedor sem quebrar o layout do card.  
* **Integridade do núcleo:** confirmar via `git diff --stat` que nenhum arquivo em `src/lib/fiscal/`, `src/lib/receita-db/`, `src/lib/excel/` ou `src/types/auditoria.ts` foi alterado.