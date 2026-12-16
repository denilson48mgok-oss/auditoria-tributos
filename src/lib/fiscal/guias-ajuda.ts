export type TelaAjudaId =
  | "reequilibrio"
  | "lote"
  | "consulta"
  | "equalizador"
  | "simulador"
  | "pesquisa";

export interface TermoDicionario {
  termo: string;
  traducao: string;
}

export interface GuiaTelaConteudo {
  titulo: string;
  paraQueServe: string;
  oQueTerEmMaos: readonly [string, string, string];
  passoAPasso: readonly [string, string, string];
  dicionario: readonly TermoDicionario[];
}

export const GUIAS_AJUDA: Record<TelaAjudaId, GuiaTelaConteudo> = {
  reequilibrio: {
    titulo: "Reequilíbrio de Contratos Terceirizados",
    paraQueServe:
      "Mostra na hora se um contrato contínuo com mão de obra (limpeza, vigilância, apoio ou manutenção) deve baratear, subir ou ficar igual em 2027, gerando o texto pronto do despacho.",
    oQueTerEmMaos: [
      "Valor mensal atual do contrato e quantos meses ainda rodam em 2027.",
      "Regime tributário da empresa (aba Tributos da planilha: 3,65% Presumido ou 9,25% Real, ou nota fiscal/CNPJ).",
      "Planilha de custos (Módulos 1 a 6) ou apenas o tipo de serviço mais parecido.",
    ],
    passoAPasso: [
      "Escolha o regime tributário atual da empresa contratada (Passo 1).",
      "Informe o valor mensal pago hoje e os meses restantes em 2027 (Passo 2).",
      "Selecione o perfil de materiais ou cole a planilha do Excel e copie a Nota Técnica pronta.",
    ],
    dicionario: [
      {
        termo: "Lucro Presumido (3,65%) vs. Lucro Real (9,25%)",
        traducao:
          "Define quanto a empresa paga de PIS/Cofins hoje; só quem está no Lucro Real abate créditos nas compras.",
      },
      {
        termo: "Simples Nacional (DAS) vs. Simples Híbrido",
        traducao:
          "No DAS a empresa paga guia única (sem direito a reajuste em 2027); no Híbrido ela escolheu pagar o imposto novo por fora.",
      },
      {
        termo: "Ponto de virada de materiais",
        traducao:
          "Percentual de produtos/insumos onde o desconto de imposto nas compras empata com o aumento sobre os salários.",
      },
      {
        termo: "Cenário A vs. Cenário B (ISS)",
        traducao:
          "Cenário A deixa o novo imposto fora da base do ISS (mais seguro ao órgão); Cenário B inclui na base.",
      },
    ],
  },
  lote: {
    titulo: "Auditoria de Planilhas em Lote",
    paraQueServe:
      "Confere de uma vez todos os itens de uma planilha Excel de licitação para 2027, apontando divergências de preço, redutor esquecido ou código fiscal incorreto.",
    oQueTerEmMaos: [
      "Planilha .xlsx com código NCM/NBS e preços propostos ou de referência.",
      "Estado (UF) de entrega/execução e ano fiscal selecionado no topo da tela.",
      "Regime tributário dos fornecedores (Regime Regular ou Simples Nacional).",
    ],
    passoAPasso: [
      "Arraste ou selecione a planilha Excel na área de envio (ou baixe o modelo padrão).",
      "Confirme o mapeamento das colunas (De/Para) caso o sistema peça algum ajuste.",
      "Filtre os itens com alerta nos cards de resumo, ajuste detalhes no painel lateral e exporte o relatório.",
    ],
    dicionario: [
      {
        termo: "NCM / NBS",
        traducao:
          "Código oficial que identifica se o item é mercadoria (NCM) ou serviço (NBS) e define alíquotas e reduções.",
      },
      {
        termo: "Redutor de compras públicas",
        traducao:
          "Desconto legal aplicado nas vendas para órgãos públicos, reduzindo a alíquota de CBS e IBS.",
      },
      {
        termo: "Expurgo dos impostos antigos",
        traducao:
          "Retirada de PIS, Cofins, ICMS ou ISS antigos do preço de 2026 antes de calcular o preço de 2027.",
      },
      {
        termo: "IVA na base",
        traducao:
          "Alterna se CBS e IBS entram ou não na conta do ICMS/ISS durante a transição tributária.",
      },
    ],
  },
  consulta: {
    titulo: "Consulta Rápida de Pregão",
    paraQueServe:
      "Serve para o pregoeiro conferir um lance ao vivo durante a sessão ou descobrir o preço máximo aceitável, já gerando uma justificativa pronta para colar no chat.",
    oQueTerEmMaos: [
      "Código NCM/NBS ou o nome do produto/serviço licitado.",
      "Valor do lance enviado pelo fornecedor (ou valor de referência do edital).",
      "Regime tributário declarado pela empresa na proposta.",
    ],
    passoAPasso: [
      "Escolha entre Conferir Proposta (validar um lance) ou Descobrir Teto (calcular o limite).",
      "Busque o item no catálogo, digite o valor e marque o regime do licitante.",
      "Leia o veredito imediato ao lado e clique para copiar o texto pronto para o chat do pregão.",
    ],
    dicionario: [
      {
        termo: "Conferir Proposta vs. Descobrir Teto",
        traducao:
          "Conferir avalia se o lance está dentro da regra; Descobrir Teto calcula o maior preço aceito a partir do valor líquido.",
      },
      {
        termo: "CBS e IBS",
        traducao:
          "Os dois impostos novos sobre consumo (federal e estadual/municipal) que substituem PIS, Cofins, ICMS e ISS.",
      },
      {
        termo: "Simples por dentro (DAS)",
        traducao:
          "Empresa do Simples paga guia única embutida no preço e não recebe destaque separado de CBS/IBS.",
      },
      {
        termo: "Monofásico",
        traducao:
          "Item cuja tributação foi concentrada na fábrica ou importador (como combustíveis), com tratamento próprio no pregão.",
      },
    ],
  },
  equalizador: {
    titulo: "Comparador de Propostas — Regular vs. Simples",
    paraQueServe:
      "Coloca lado a lado de 2 a 4 licitantes de regimes diferentes (Regime Regular e Simples Nacional) para mostrar qual proposta custa menos de verdade para o órgão.",
    oQueTerEmMaos: [
      "Código NCM/NBS ou descrição do item disputado.",
      "Preço final ofertado por cada empresa participante.",
      "Regime tributário de cada licitante (Regular, Simples DAS ou Simples Híbrido).",
    ],
    passoAPasso: [
      "Selecione o item e o tipo (mercadoria ou serviço) no topo da tela.",
      "Preencha os dados e preços de 2 a 4 propostas concorrentes.",
      "Clique em Comparar para ver o ranking pelo custo efetivo real e copie o texto para a ata.",
    ],
    dicionario: [
      {
        termo: "Custo efetivo real",
        traducao:
          "Quanto o órgão realmente desembolsa ou compara após equalizar tributos que incidem de forma distinta entre regimes.",
      },
      {
        termo: "Desempate fiscal",
        traducao:
          "Comparação justa entre quem cobra CBS/IBS com redutor público e quem recolhe imposto unificado no Simples.",
      },
      {
        termo: "Simples DAS vs. Regime Regular",
        traducao:
          "DAS recolhe imposto único sem crédito padrão; Regime Regular apura CBS e IBS com alíquota reduzida para governo.",
      },
    ],
  },
  simulador: {
    titulo: "Simulador Completo de Preço (2027)",
    paraQueServe:
      "Monta o preço justo de um produto ou serviço já com o desconto de 39,7% para compras públicas — ou abre o valor de uma proposta para mostrar os impostos por dentro na hora.",
    oQueTerEmMaos: [
      "Código NCM/NBS ou nome do produto ou serviço.",
      "Preço base (sem impostos) ou preço final (com impostos) da proposta.",
      "Regime da empresa fornecedora (Regime Regular/Simples Híbrido ou Simples DAS/MEI).",
    ],
    passoAPasso: [
      "Escolha Produto ou Serviço e busque pelo código ou nome para carregar o enquadramento fiscal.",
      "Diga se tem o preço base ou o preço final, digite o valor e marque o regime da empresa.",
      "Se necessário, abra as gavetas opcionais para frete, desconto, IPI, alíquota diferente ou confronto — depois copie o parecer pronto para o SEI.",
    ],
    dicionario: [
      {
        termo: "Imposto por dentro",
        traducao:
          "Imposto que entra na própria base de cálculo (ex.: 18% por dentro equivale a 21,95% sobre o preço líquido, ou Base ÷ 0,82).",
      },
      {
        termo: "Preço base vs. Preço final",
        traducao:
          "Preço base é o valor sem impostos; Preço final é o total da nota ou proposta já com todos os tributos.",
      },
      {
        termo: "Redução Setorial",
        traducao:
          "Desconto extra na alíquota previsto em lei para setores específicos (ex.: saúde, educação, alimentos).",
      },
      {
        termo: "Memória de Cálculo",
        traducao:
          "Passo a passo auditável de cada conta, pronto para colar no SEI, ETP ou parecer técnico.",
      },
    ],
  },
  pesquisa: {
    titulo: "Pesquisa de Preços 2026 → 2027 (ETP/TR)",
    paraQueServe:
      "Atualiza preços colhidos em 2026 (PNCP, atas e orçamentos) para a regra tributária de 2027, retira valores muito altos ou muito baixos e gera o texto pronto do ETP/TR.",
    oQueTerEmMaos: [
      "Descrição do item ou serviço e quantidade estimada para a licitação.",
      "Cotações encontradas (atas do PNCP, painel de preços ou orçamentos de fornecedores).",
      "Regime aproximado de cada fonte (empresa comum, Simples Nacional/MEI ou já cotado em 2027).",
    ],
    passoAPasso: [
      "Escolha o tipo de compra (Mercadoria, Serviço, Cesta Básica ou Combustível) e informe a quantidade.",
      "Digite ou cole as cotações na tabela e clique em Limpar fora da curva se houver preço muito distante.",
      "Copie o texto pronto da justificativa para o ETP/TR ou a tabela pronta para o Excel.",
    ],
    dicionario: [
      {
        termo: "Expurgo de PIS/Cofins antes da conta",
        traducao:
          "Retira os impostos antigos embutidos no preço de 2026 antes de calcular o imposto novo de 2027, evitando pagar imposto sobre imposto.",
      },
      {
        termo: "Variação (CV%) — Homogênea vs. Heterogênea",
        traducao:
          "Mede se os preços são parecidos. Até 25% usa-se a Média; acima de 25% os preços estão espalhados e recomenda-se a Mediana.",
      },
      {
        termo: "Valores fora da curva (Outliers)",
        traducao:
          "Preços acima de 130% da mediana (muito altos) ou abaixo de 70% (muito baixos), que podem ser descartados com justificativa.",
      },
      {
        termo: "Simples Nacional / MEI neutro",
        traducao:
          "Empresas do Simples recolhem guia única (DAS), então seus preços de referência não recebem o ajuste do Regime Regular.",
      },
    ],
  },
};
