export interface CampoFiscalMeta {
  label: string;
  hint: string;
}

export const FIELD_META = {
  recolheCbsIbsPorFora: {
    label: "Recolhe CBS/IBS por fora",
    hint: "Ative para Lucro Real, Lucro Presumido ou Simples Híbrido. Desative para Simples tradicional (DAS) ou MEI — sem redutor de 39,7%.",
  },
  dispensaPresencial: {
    label: "Dispensa Presencial",
    hint: "Ative apenas se a compra for presencial E por dispensa de licitação (art. 472, I — bloqueia o redutor).",
  },
  monofasico: {
    label: "Monofásico / Alíquota Uniforme",
    hint: "Ative para combustíveis e itens de alíquota nacional uniforme (art. 472, II — bloqueia o redutor).",
  },
  valorLiquidoBase: {
    label: "Valor Líquido Base (R$)",
    hint: "Preço unitário do item antes de ICMS/ISS e antes de CBS/IBS.",
  },
  precoFinalProposto: {
    label: "Valor Proposto pelo Fornecedor (R$)",
    hint: "Preço unitário final informado pelo licitante na proposta para conferência.",
  },
  aliquotaIcmsIssPct: {
    label: "Alíquota ICMS / ISS (%)",
    hint: "Digite em percentual inteiro (ex.: 18 para 18% de ICMS ou 5 para 5% de ISS). Deixe 0 para Simples DAS.",
  },
  reducaoSetorialPct: {
    label: "Redução Setorial (%)",
    hint: "Desconto legal do produto/serviço (ex.: 60% saúde/educação, 100% cesta básica). Preenchido via NCM/NBS ou manual.",
  },
  aliquotaDeclaradaCbsIbsPct: {
    label: "Alíquota CBS/IBS Declarada (%)",
    hint: "Alíquota total de CBS+IBS destacada pelo licitante na proposta (ex.: 6,33 ou 10,50).",
  },
  freteEncargos: {
    label: "Frete / Encargos (R$)",
    hint: "Soma na base de cálculo unificada da CBS/IBS e do ICMS.",
  },
  descontoIncondicional: {
    label: "Desconto Incondicional (R$)",
    hint: "Deduzido diretamente da base de cálculo unificada do item.",
  },
  ipi: {
    label: "IPI (R$)",
    hint: "Tributo por fora excluído da base de cálculo unificada da CBS/IBS.",
  },
  impostoSeletivo: {
    label: "Imposto Seletivo (R$)",
    hint: "Integra a base de cálculo unificada da CBS/IBS e do ICMS (LC 214/2025).",
  },
  pesquisaPrecos2026: {
    label: "Pesquisa de Preços (2026 → 2027)",
    hint: "Serve apenas como parâmetro técnico — não é reajuste automático devido aos créditos da CBS.",
  },
  precoReferencia2026: {
    label: "Preço Referência 2026 (R$)",
    hint: "Parâmetro técnico de 2026 (não gera reajuste automático devido aos créditos da CBS).",
  },
  numeroItem: {
    label: "Nº do Item",
    hint: "Identificador ou número do item/lote no edital.",
  },
  descricao: {
    label: "Descrição do Item",
    hint: "Especificação do produto ou serviço conforme termo de referência.",
  },
  codigoNcmNbs: {
    label: "Código NCM / NBS",
    hint: "Código NCM (8 dígitos) para mercadorias ou NBS / LC 116 para serviços.",
  },
  tipoOperacao: {
    label: "Tipo (Mercadoria / Serviço)",
    hint: "Mercadoria (NCM · ICMS) ou Serviço (NBS/LC 116 · ISS).",
  },
  regimeTributario: {
    label: "Regime Tributário",
    hint: "Enquadramento tributário do licitante na planilha (Regular, Híbrido ou Simples/MEI).",
  },
  quantidade: {
    label: "Quantidade",
    hint: "Quantidade total contratada do item para cálculo do valor global.",
  },
} as const satisfies Record<string, CampoFiscalMeta>;

export type CampoFiscalKey = keyof typeof FIELD_META;
