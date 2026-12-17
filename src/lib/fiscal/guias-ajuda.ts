export type TelaAjudaId =
  | "inicio"
  | "reequilibrio"
  | "recomposicao"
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
  inicio: {
    titulo: "Por onde começar no Auditor 2027",
    paraQueServe:
      "Escolha em 2 cliques o que está na sua mesa (um preço ou lance, uma planilha Excel, orçamentos de 2026 ou um contrato) para ir direto à ferramenta certa, sem precisar decorar nomes técnicos.",
    oQueTerEmMaos: [
      "Um preço ou lance do pregão, ou a planilha Excel/CSV do fornecedor.",
      "Cotações de 2026 (para ETP/TR) ou o contrato terceirizado se for avaliar reequilíbrio.",
      "O estado (UF) e o ano-base ativos no canto superior direito (clique em 2027 · UF para ajustar).",
    ],
    passoAPasso: [
      "Na coluna da esquerda, escolha o que está na sua mesa agora (ex.: Um preço ou lance ou Uma planilha Excel).",
      "Na coluna da direita, clique no que deseja fazer — o sistema abre a ferramenta na hora.",
      "Dentro de qualquer tela, clique no botão flutuante 'O que quer fazer?' (ou em 'Trocar tarefa' no topo / Alt+M) para mudar de tarefa ou voltar às 3 recentes em 1 clique.",
    ],
    dicionario: [
      {
        termo: "Desconto público de 39,7%",
        traducao:
          "Nas vendas para órgãos públicos (Art. 472, LC 214/2025), a alíquota de 10,50% de CBS+IBS cai 39,7% e vira 6,33% efetivos.",
      },
      {
        termo: "Cenário A (Mais seguro) vs. Cenário B (IVA na base)",
        traducao:
          "Cenário A deixa o novo imposto fora da base do ICMS/ISS (mais seguro para o órgão); Cenário B inclui CBS/IBS na base. Na dúvida, mantenha o Cenário A.",
      },
      {
        termo: "NCM / NBS",
        traducao:
          "Código oficial do produto (NCM) ou serviço (NBS) usado para saber se o item tem isenção, redução ou é combustível.",
      },
    ],
  },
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
      "Envie a planilha Excel ou CSV de proposta (ou baixe o modelo padrão para preencher).",
      "Confira a prévia dos itens reconhecidos automaticamente e clique em Auditar.",
      "Filtre os itens com alerta nos cards de resumo, ajuste detalhes no painel lateral e baixe o relatório auditado.",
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
      "Conferência instantânea durante a sessão de pregão: mostra na hora se o lance do fornecedor está justo para 2027 ou qual é o preço máximo aceitável, já gerando a mensagem pronta para o chat.",
    oQueTerEmMaos: [
      "Preço base sem impostos e, no modo Conferir lance, o valor ofertado pelo fornecedor.",
      "Regime da empresa (Regime Regular/Híbrido ou Simples Nacional DAS/MEI).",
      "Opcional: nome ou código NCM/NBS se o item puder ter isenção, redução ou for combustível.",
    ],
    passoAPasso: [
      "Escolha Conferir lance do fornecedor ou Descobrir preço justo e marque Produto ou Serviço.",
      "Digite os valores e escolha o regime da empresa — o veredito e a cascata de cálculo atualizam na hora.",
      "Leia o quadro O que fazer agora no pregão e clique em Copiar mensagem p/ chat do pregão (ou compare no Equalizador).",
    ],
    dicionario: [
      {
        termo: "Conferir lance vs. Descobrir preço justo",
        traducao:
          "Conferir compara o valor pedido pelo fornecedor com o teto legal; Descobrir preço justo calcula o máximo aceitável a partir do preço base.",
      },
      {
        termo: "Desconto governamental (39,7%)",
        traducao:
          "Redução obrigatória na alíquota de CBS e IBS em compras públicas para empresas do Regime Regular ou Simples Híbrido.",
      },
      {
        termo: "Simples Nacional (DAS) / MEI",
        traducao:
          "Empresa paga guia única embutida no preço, sem destaque separado de CBS/IBS e sem desconto de 39,7%.",
      },
      {
        termo: "Combustível / Monofásico",
        traducao:
          "Item com tributação concentrada na fábrica ou distribuidora, que não recebe o desconto de 39,7% nas compras públicas.",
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
  recomposicao: {
    titulo: "Recomposição de Contratos e Atas (Bens e Serviços Gerais)",
    paraQueServe:
      "Analisa pedidos de reequilíbrio ou revisa contratos vigentes de fornecimento de mercadorias e serviços comuns assinados até 2026, dizendo na hora se o órgão deve Deferir, Cortar (Glosa), Indeferir ou Agir de Ofício para baixar o preço. Para terceirização com mão de obra exclusiva (limpeza, vigilância, apoio com postos), use o módulo IN 05/2017.",
    oQueTerEmMaos: [
      "O contrato ou Ata de Registro de Preços (ARP) vigente assinado até 2026 e o saldo restante para 2027.",
      "O CNPJ ou regime tributário da empresa em 2026 (Lucro Real, Lucro Presumido ou Simples Nacional).",
      "O valor pedido pela empresa (se houve requerimento) ou a planilha modelo preenchida para revisar vários contratos de uma vez.",
    ],
    passoAPasso: [
      "Informe se o contrato foi assinado até 2026, cole o CNPJ da empresa e escolha se é Produto (NCM) ou Serviço comum (NBS).",
      "Digite o preço atual de 2026, o saldo restante em 2027 e diga se é revisão preventiva ou se a empresa protocolou pedido.",
      "Confira o veredito, a cascata 'De onde saiu cada número?' e copie o Parecer p/ SEI ou a Notificação p/ Empresa em 1 clique.",
    ],
    dicionario: [
      {
        termo: "Agir de Ofício (Art. 375, LC 214/2025)",
        traducao:
          "Quando o imposto cai em 2027 (muito comum em mercadorias de Lucro Real e Cesta Básica), a Administração deve notificar a empresa por iniciativa própria para baixar o preço e gerar economia.",
      },
      {
        termo: "Diferença para o módulo IN 05/2017",
        traducao:
          "Use IN 05/2017 apenas para terceirização com mão de obra exclusiva (planilha de postos, salários e encargos). Use esta tela para compras de mercadorias, Atas (ARP) e serviços gerais sem postos dedicados.",
      },
      {
        termo: "Proteção Anti-Ultra Petita",
        traducao:
          "Se a empresa pediu um aumento menor do que o teto calculado pela lei, o órgão aprova exatamente o que ela pediu — nunca concede a mais.",
      },
      {
        termo: "Trava de 2027 / Simples / Monofásico",
        traducao:
          "Contratos assinados já em 2027, empresas do Simples Nacional/MEI, optantes do Simples Híbrido e combustíveis monofásicos não têm direito a recomposição pela Reforma.",
      },
    ],
  },
};
