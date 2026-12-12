export type AnoFiscal = 2027 | 2028 | 2029 | 2030 | 2031 | 2032 | 2033;

export type TipoOperacao = "BEM" | "SERVICO";

export type CodigoAlerta =
  | "OK"
  | "REDUTOR_ESQUECIDO"
  | "SIMPLES_REDUTOR_INDEVIDO"
  | "REVISAO_MANUAL_NCM"
  | "DIVERGENCIA_BASE"
  | "DIVERGENCIA_VALOR"
  | "INCONSISTENCIA_ENTRADA";

export type EstadoRegraReceita =
  | "UNIVOCA"
  | "MULTIPLAS_REGRAS"
  | "PADRAO_SEM_EXCECAO";

export interface OpcaoClassificacaoFiscal {
  cltrId: number;
  cClassTrib: string;
  cst: string;
  descricao: string;
  tipoAliquota: string;
  reducaoCbsPct: string;
  reducaoIbsPct: string;
  aliquotaUniformeMonofasica: boolean;
  aliquotaFixaCbsPct?: string | null;
  aliquotaFixaIbsUfPct?: string | null;
  aliquotaFixaIbsMunPct?: string | null;
  fundamentoLegal: string;
  anexo?: string | null;
  memoriaReceita?: string | null;
}

export interface ResultadoConsultaReceita {
  codigoConsultado: string;
  codigoNormalizado: string;
  tipo: TipoOperacao;
  descricaoCatalogo: string | null;
  lc116?: string | null;
  estado: EstadoRegraReceita;
  opcoes: OpcaoClassificacaoFiscal[];
}

export interface ParametrosAnoFiscal {
  ano: AnoFiscal;
  cbsReferenciaPct: string;
  ibsUfReferenciaPct: string;
  ibsMunReferenciaPct: string;
  redutorComprasGovPct: string;
  fatorTransicaoIcmsIss: string;
  pisCofinsExtinto: boolean;
}

export interface UfAliquota {
  uf: string;
  nome: string;
  icmsInternoPct: string;
}

export interface ConfiguracaoFiscalSistema {
  anoPadrao: AnoFiscal;
  ufPadrao: string;
  icmsPadraoPct: string;
  issPadraoPct: string;
  toleranciaPadraoReais: string;
  toleranciaMaxCompraGovReais: string;
  ivaNaBaseIcmsIssPadrao: boolean;
  ufs: UfAliquota[];
  cronograma: Record<string, ParametrosAnoFiscal>;
}

export interface ConfigSessaoAuditoria {
  anoFiscal: AnoFiscal;
  uf: string;
  icmsPct: string;
  issPct: string;
  toleranciaReais: string;
  ivaNaBaseIcmsIss: boolean;
  overrideCronograma?: Partial<ParametrosAnoFiscal>;
}

export interface ReceitaDbMetadata {
  compiladoEm: string;
  repositorioOrigem: string;
  commitSha1: string;
  versaoBanco: string;
  totalNcm: number;
  totalNbs: number;
  totalClassificacoes: number;
}

export interface InputCalculoItem {
  id: string;
  numeroItem: string;
  descricao: string;
  codigoNcmNbs?: string;
  tipoOperacao: TipoOperacao;
  quantidade: string;
  recolheCbsIbsPorFora: boolean;
  dispensaPresencial: boolean;
  monofasico?: boolean;
  reducaoSetorialPct?: string;
  precoFinalProposto?: string;
  valorLiquidoBase?: string;
  freteEncargos?: string;
  descontoIncondicional?: string;
  ipi?: string;
  impostoSeletivo?: string;
  aliquotaIcmsIssPct?: string;
  aliquotaDeclaradaCbsIbsPct?: string;
  aliquotaDasSimplesPct?: string;
  precoReferencia2026?: string;
  pisCofins2026Pct?: string;
  opcaoClassificacao?: OpcaoClassificacaoFiscal | null;
  estadoRegraNcm?: EstadoRegraReceita;
  opcoesDisponiveisNcm?: OpcaoClassificacaoFiscal[];
}

export interface DemonstrativoCompraGov {
  aliqCbsSemRedutorPct: string;
  aliqIbsUfSemRedutorPct: string;
  aliqIbsMunSemRedutorPct: string;
  vCbsSemRedutor: string;
  vIbsUfSemRedutor: string;
  vIbsMunSemRedutor: string;
  aliqCbsEfetivaPct: string;
  aliqIbsUfEfetivaPct: string;
  aliqIbsMunEfetivaPct: string;
  vCbsEfetivo: string;
  vIbsUfEfetivo: string;
  vIbsMunEfetivo: string;
  vIbsTotalEfetivo: string;
  economiaRedutorGov: string;
}

export interface ResultadoCenarioCalculo {
  ivaNaBaseIcmsIss: boolean;
  modoEngenhariaReversa: boolean;
  valorLiquidoAuditado: string;
  baseCalculoIcmsIss: string;
  aliquotaIcmsIssAplicadaPct: string;
  valorIcmsIss: string;
  baseCalculoCbsIbs: string;
  demonstrativoGov: DemonstrativoCompraGov;
  precoUnitarioAuditado: string;
  precoTotalAuditado: string;
  precoUnitarioProposto: string;
  precoTotalProposto: string;
  diferencaUnitariaReais: string;
  diferencaTotalReais: string;
  diferencaPercentual: string;
}

export interface Projecao2026Para2027 {
  preco2026Informado: string;
  valorLiquido2026Expurgado: string;
  preco2027ProjetadoComRedutor: string;
  variacaoPct: string;
  avisoNaoCumulatividade: string;
}

export interface ResultadoAuditoriaItem {
  input: InputCalculoItem;
  aplicaRedutorGov: boolean;
  motivoBloqueioRedutor?: string | null;
  cenarioAtivo: ResultadoCenarioCalculo;
  cenarioAlternativo: ResultadoCenarioCalculo;
  alerta: CodigoAlerta;
  mensagemDiagnostico: string;
  acaoSugerida: string;
  memoriaCalculoTextoFormal: string;
  equacoesPassoAPasso: string[];
  projecao2026_2027?: Projecao2026Para2027 | null;
}

export interface MapeamentoColunasExcel {
  numeroItem?: string;
  descricao?: string;
  codigoNcmNbs?: string;
  tipoOperacao?: string;
  regimeTributario?: string;
  recolheCbsIbsPorFora?: string;
  dispensaPresencial?: string;
  monofasico?: string;
  reducaoSetorialPct?: string;
  quantidade?: string;
  precoFinalProposto?: string;
  valorLiquidoBase?: string;
  aliquotaIcmsIssPct?: string;
  aliquotaDeclaradaCbsIbsPct?: string;
  precoReferencia2026?: string;
}

export interface ResumoKpisAuditoria {
  totalItens: number;
  totalProposto: string;
  totalAuditado: string;
  economiaPotencialReais: string;
  economiaPotencialPct: string;
  contagemPorAlerta: Record<CodigoAlerta, number>;
}
