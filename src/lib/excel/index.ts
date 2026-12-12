export {
  inspecionarPlanilha,
  converterLinhasParaInputs,
  converterRegistrosParaInputs,
  sanitizarNumeroDecimalString,
  normalizarPercentualDecimalString,
  temFormatoPercentualExcelReal,
  parseSimNaoOpcional,
  detectarRecolheCbsIbsPorFora,
  detectarTipoOperacao,
  type ResultadoInspecaoPlanilha,
} from "./ingestor";
export { gerarPlanilhaModeloBuffer } from "./template";
export { gerarRelatorioAuditoriaBuffer } from "./exporter";
