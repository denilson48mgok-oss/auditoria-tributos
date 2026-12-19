import { describe, expect, it } from "vitest";
import {
  diagnosticarLanceConsulta,
  gerarMensagemChatConsulta,
  type InputDiagnosticoLance,
} from "../consulta-diagnostico";

const BASE_1000_ICMS18: Omit<InputDiagnosticoLance, "lanceProposto"> = {
  valorLiquidoBase: "1000.00",
  subtotalBaseLocal: "1219.51",
  precoJusto: "1282.82",
  precoCenarioB: "1296.73",
  precoSemRedutor: "1324.51",
  ivaJusto: "63.31",
  ivaCheio: "105.00",
  aliquotaEfetivaPct: "6.3315",
  aliquotaCheiaPct: "10.50",
  elegivelRedutorGov: true,
  recolheCbsIbsPorFora: true,
  ivaNaBaseAtivo: false,
};

describe("diagnosticarLanceConsulta — Vetores-Ouro v2", () => {
  it("Vetor 1: Base 1000 ICMS 18%, lance 1324.55 (+4c) -> INDICIO_REDUTOR_ESQUECIDO com prova implícita", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      lanceProposto: "1324.55",
    });

    expect(res.status).toBe("INDICIO_REDUTOR_ESQUECIDO");
    expect(res.ivaImplicito).toBe("105.04");
    expect(res.aliquotaImplicitaPct).toBe("10.50");
    expect(res.regua.mostrarRegua).toBe(true);
    expect(res.regua.posJusto).toBe(20);
    expect(res.regua.posCheio).toBe(78);
    expect(res.regua.posCenarioB).toBeGreaterThanOrEqual(26);
    expect(res.regua.posCenarioB).toBeLessThanOrEqual(72);
  });

  it("Vetor 2: Base 1000 ICMS 18%, lance 1325.00 (arredondado) -> INDICIO_REDUTOR_ESQUECIDO", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      lanceProposto: "1325.00",
    });

    expect(res.status).toBe("INDICIO_REDUTOR_ESQUECIDO");
  });

  it("Vetor 3: Base 1000 ICMS 18%, lance 1296.73 -> PROVAVEL_CENARIO_B", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      lanceProposto: "1296.73",
    });

    expect(res.status).toBe("PROVAVEL_CENARIO_B");
  });

  it("Vetor 4: Base 1000 ICMS 18%, lance 1250.00 -> LANCE_ACEITAVEL (abaixoDoTeto = true)", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      lanceProposto: "1250.00",
    });

    expect(res.status).toBe("LANCE_ACEITAVEL");
    expect(res.abaixoDoTeto).toBe(true);
    expect(res.regua.posLance).toBeGreaterThanOrEqual(4);
    expect(res.regua.posLance).toBeLessThanOrEqual(18);
  });

  it("Vetor 5: Base 1000 ICMS 18%, lance 1380.00 -> ACIMA_DO_IMPOSTO_CHEIO (excessoAlemCheio = 55.49)", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      lanceProposto: "1380.00",
    });

    expect(res.status).toBe("ACIMA_DO_IMPOSTO_CHEIO");
    expect(res.excessoAlemCheio).toBe("55.49");
    expect(res.regua.posLance).toBeGreaterThanOrEqual(80);
    expect(res.regua.posLance).toBeLessThanOrEqual(96);
  });

  it("Vetor 6: Base 1.00 micro, lance 1.32 sem alíquota -> VALOR_MICRO_INCONCLUSIVO", () => {
    const res = diagnosticarLanceConsulta({
      valorLiquidoBase: "1.00",
      subtotalBaseLocal: "1.22",
      precoJusto: "1.28",
      precoCenarioB: "1.30",
      precoSemRedutor: "1.32",
      ivaJusto: "0.06",
      ivaCheio: "0.10",
      aliquotaEfetivaPct: "6.3315",
      aliquotaCheiaPct: "10.50",
      lanceProposto: "1.32",
      elegivelRedutorGov: true,
      recolheCbsIbsPorFora: true,
      ivaNaBaseAtivo: false,
    });

    expect(res.status).toBe("VALOR_MICRO_INCONCLUSIVO");
    expect(res.regua.mostrarRegua).toBe(false);
  });

  it("Vetor 7: Base 1.00 micro, lance 1.32 com aliquotaDeclaradaPct '10.5' -> REDUTOR_ESQUECIDO_DECLARADO", () => {
    const res = diagnosticarLanceConsulta({
      valorLiquidoBase: "1.00",
      subtotalBaseLocal: "1.22",
      precoJusto: "1.28",
      precoCenarioB: "1.30",
      precoSemRedutor: "1.32",
      ivaJusto: "0.06",
      ivaCheio: "0.10",
      aliquotaEfetivaPct: "6.3315",
      aliquotaCheiaPct: "10.50",
      lanceProposto: "1.32",
      aliquotaDeclaradaPct: "10.5",
      elegivelRedutorGov: true,
      recolheCbsIbsPorFora: true,
      ivaNaBaseAtivo: false,
    });

    expect(res.status).toBe("REDUTOR_ESQUECIDO_DECLARADO");
    expect(res.certezaPorDeclaracao).toBe(true);
    expect(res.aliquotaDeclaradaPct).toBe("10.50");
  });

  it("Vetor 8: Base 1.000.000, lance 1324500.00 -> INDICIO_REDUTOR_ESQUECIDO (escala-invariante)", () => {
    const res = diagnosticarLanceConsulta({
      valorLiquidoBase: "1000000.00",
      subtotalBaseLocal: "1219512.20",
      precoJusto: "1282827.20",
      precoCenarioB: "1296725.61",
      precoSemRedutor: "1324512.20",
      ivaJusto: "63315.00",
      ivaCheio: "105000.00",
      aliquotaEfetivaPct: "6.3315",
      aliquotaCheiaPct: "10.50",
      lanceProposto: "1324500.00",
      elegivelRedutorGov: true,
      recolheCbsIbsPorFora: true,
      ivaNaBaseAtivo: false,
    });

    expect(res.status).toBe("INDICIO_REDUTOR_ESQUECIDO");
  });

  it("Vetor 9: Base 1000, ISS 5% (justo 1115.95, cenB 1119.28, cheio 1157.63), lance 1119.28 -> PROVAVEL_CENARIO_B", () => {
    const res = diagnosticarLanceConsulta({
      valorLiquidoBase: "1000.00",
      subtotalBaseLocal: "1052.63",
      precoJusto: "1115.95",
      precoCenarioB: "1119.28",
      precoSemRedutor: "1157.63",
      ivaJusto: "63.32",
      ivaCheio: "105.00",
      aliquotaEfetivaPct: "6.3315",
      aliquotaCheiaPct: "10.50",
      lanceProposto: "1119.28",
      elegivelRedutorGov: true,
      recolheCbsIbsPorFora: true,
      ivaNaBaseAtivo: false,
    });

    expect(res.status).toBe("PROVAVEL_CENARIO_B");
  });

  it("Extra: Base R$ 50,00 ICMS 18%, lance colado no cheio -> INDICIO_REDUTOR_ESQUECIDO", () => {
    const res = diagnosticarLanceConsulta({
      valorLiquidoBase: "50.00",
      subtotalBaseLocal: "60.98",
      precoJusto: "64.14",
      precoCenarioB: "64.84",
      precoSemRedutor: "66.23",
      ivaJusto: "3.16",
      ivaCheio: "5.25",
      aliquotaEfetivaPct: "6.3315",
      aliquotaCheiaPct: "10.50",
      lanceProposto: "66.23",
      elegivelRedutorGov: true,
      recolheCbsIbsPorFora: true,
      ivaNaBaseAtivo: false,
    });

    expect(res.status).toBe("INDICIO_REDUTOR_ESQUECIDO");
  });

  it("Extra: Simples Nacional (DAS) respeita tolerância sem imputar CBS/IBS", () => {
    const ok = diagnosticarLanceConsulta({
      valorLiquidoBase: "1000.00",
      subtotalBaseLocal: "1000.00",
      precoJusto: "1000.00",
      precoCenarioB: "1000.00",
      precoSemRedutor: "1000.00",
      ivaJusto: "0.00",
      ivaCheio: "0.00",
      aliquotaEfetivaPct: "0.00",
      aliquotaCheiaPct: "0.00",
      lanceProposto: "1001.00",
      elegivelRedutorGov: false,
      recolheCbsIbsPorFora: false,
      ivaNaBaseAtivo: false,
    });
    expect(ok.status).toBe("LANCE_ACEITAVEL");
    expect(ok.ivaImplicito).toBeNull();
    expect(ok.regua.mostrarRegua).toBe(false);

    const acima = diagnosticarLanceConsulta({
      valorLiquidoBase: "1000.00",
      subtotalBaseLocal: "1000.00",
      precoJusto: "1000.00",
      precoCenarioB: "1000.00",
      precoSemRedutor: "1000.00",
      ivaJusto: "0.00",
      ivaCheio: "0.00",
      aliquotaEfetivaPct: "0.00",
      aliquotaCheiaPct: "0.00",
      lanceProposto: "1050.00",
      elegivelRedutorGov: false,
      recolheCbsIbsPorFora: false,
      ivaNaBaseAtivo: false,
    });
    expect(acima.status).toBe("DIVERGENCIA_INTERMEDIARIA");
  });

  it("Extra: Alíquota declarada acima da legal (não cheia) -> ALIQUOTA_ACIMA_LEGAL e mensagem de chat", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      lanceProposto: "1305.00",
      aliquotaDeclaradaPct: "8,50",
    });

    expect(res.status).toBe("ALIQUOTA_ACIMA_LEGAL");
    expect(res.certezaPorDeclaracao).toBe(true);

    const msg = gerarMensagemChatConsulta({
      diagnostico: res,
      anoFiscal: 2027,
      uf: "SP",
      refCodigo: "NCM 8471.30.19",
      regimeTxt: "Regime Regular",
      elegivelRedutorGov: true,
      valorBaseFmt: "R$ 1.000,00",
      icmsAliqFmt: "18%",
      aliqEfetivaFmt: "6,33%",
      aliqCheiaFmt: "10,5%",
      lanceFmt: "R$ 1.305,00",
      precoTetoFmt: "R$ 1.282,82",
      precoCheioFmt: "R$ 1.324,51",
      ivaJustoFmt: "R$ 63,31",
      ivaImplicitoFmt: "R$ 85,49",
      excessoAlemCheioFmt: "R$ 0,00",
      diferencaAbsFmt: "R$ 22,18",
      diferencaPctFmt: "1,73%",
      ivaNaBaseAtivo: false,
    });
    expect(msg).toContain("8,50%");
    expect(msg).toContain("R$ 1.282,82");
  });

  it("Borda: Item 100% isento (Cesta Básica aliqCheia = 0) não cai em VALOR_MICRO_INCONCLUSIVO", () => {
    const res = diagnosticarLanceConsulta({
      valorLiquidoBase: "1000.00",
      subtotalBaseLocal: "1000.00",
      precoJusto: "1000.00",
      precoCenarioB: "1000.00",
      precoSemRedutor: "1000.00",
      ivaJusto: "0.00",
      ivaCheio: "0.00",
      aliquotaEfetivaPct: "0.00",
      aliquotaCheiaPct: "0.00",
      lanceProposto: "1050.00",
      elegivelRedutorGov: true,
      recolheCbsIbsPorFora: true,
      ivaNaBaseAtivo: false,
    });

    expect(res.status).toBe("DIVERGENCIA_INTERMEDIARIA");
    expect(res.regua.mostrarRegua).toBe(false);
  });

  it("Borda: ivaNaBaseAtivo = true aceita lance no Cenário B como LANCE_ACEITAVEL", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      ivaNaBaseAtivo: true,
      lanceProposto: "1296.73",
    });

    expect(res.status).toBe("LANCE_ACEITAVEL");
    expect(res.precoTeto).toBe("1296.73");
  });

  it("Borda: Exceção Art. 472 (elegivelRedutorGov = false) não acusa redutor nem exibe régua 39,7%", () => {
    const res = diagnosticarLanceConsulta({
      ...BASE_1000_ICMS18,
      precoJusto: "1324.51",
      precoCenarioB: "1347.57",
      precoSemRedutor: "1324.51",
      aliquotaEfetivaPct: "10.50",
      aliquotaCheiaPct: "10.50",
      elegivelRedutorGov: false,
      lanceProposto: "1400.00",
    });

    expect(res.status).toBe("DIVERGENCIA_INTERMEDIARIA");
    expect(res.regua.mostrarRegua).toBe(false);
  });
});
