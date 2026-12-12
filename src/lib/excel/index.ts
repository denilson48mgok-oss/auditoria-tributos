export {
  inspecionarPlanilha,
  converterLinhasParaInputs,
  sanitizarNumeroDecimalString,
  detectarRecolheCbsIbsPorFora,
  detectarTipoOperacao,
  type ResultadoInspecaoPlanilha,
} from "./ingestor";
export { gerarPlanilhaModeloBuffer } from "./template";
export { gerarRelatorioAuditoriaBuffer } from "./exporter";
