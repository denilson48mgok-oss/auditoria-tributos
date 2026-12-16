import { describe, expect, it } from "vitest";
import {
  calcularReequilibrioTcu,
  gerarCurvaTabelaB1,
  gerarNotaTecnicaReequilibrioTcu,
  parseResumoIn05Clipboard,
  type InputReequilibrioTcu,
} from "@/lib/fiscal/reequilibrio-tcu";

const BASE_SENADO_2026: InputReequilibrioTcu = {
  valorMensal2026: "100000",
  mesesSaldo2027: 12,
  regime2026: "CUMULATIVO",
  pctMat: "0",
  aliqIssPct: "5",
  cilPct: "15",
  icmsInsumosPct: "18",
  cbsIbsRefPct: "10.5",
  redutorGovPct: "39.7",
  reducaoSetorialPct: "0",
  ivaNaBaseIss: false,
};

describe("Motor Fiscal Reequilíbrio IN 05/2017 (Acórdão 3.290/2026-TCU)", () => {
  it("valida os 6 vetores-ouro exatos (Senado 10,5% / -39,7%)", () => {
    // Vetor 1: Cumulativo 0% MAT (Cen. A)
    const v1 = calcularReequilibrioTcu({ ...BASE_SENADO_2026, pctMat: "0", ivaNaBaseIss: false });
    expect(v1.valorMensal2027).toBe("102145.38");
    expect(v1.variacaoPct).toBe("2.15");
    expect(v1.pontoInversaoMatPct).toBe("27.69");

    // Vetor 2: Cumulativo 0% MAT (Cen. B)
    const v2 = calcularReequilibrioTcu({ ...BASE_SENADO_2026, pctMat: "0", ivaNaBaseIss: true });
    expect(v2.valorMensal2027).toBe("102450.40");
    expect(v2.variacaoPct).toBe("2.45");
    expect(v2.pontoInversaoMatPct).toBe("31.53");

    // Vetor 3: Cumulativo 40% MAT (Cen. B)
    const v3 = calcularReequilibrioTcu({ ...BASE_SENADO_2026, pctMat: "40", ivaNaBaseIss: true });
    expect(v3.valorMensal2027).toBe("99342.06");
    expect(v3.variacaoPct).toBe("-0.66");
    expect(v3.veredito).toBe("REVISAO_OFICIO_REDUCAO");

    // Vetor 4: Não Cumulativo 10% MAT (Cen. B)
    const v4 = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      regime2026: "NAO_CUMULATIVO",
      pctMat: "10",
      ivaNaBaseIss: true,
    });
    expect(v4.valorMensal2027).toBe("96399.73");
    expect(v4.variacaoPct).toBe("-3.60");
    expect(v4.deltaSaldoLiquido).toBe("-43203.24");

    // Vetor 5: Não Cumulativo 10% MAT (Cen. A)
    const v5 = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      regime2026: "NAO_CUMULATIVO",
      pctMat: "10",
      ivaNaBaseIss: false,
    });
    expect(v5.valorMensal2027).toBe("96112.73");
    expect(v5.variacaoPct).toBe("-3.89");
    expect(v5.deltaSaldoLiquido).toBe("-46647.24");

    // Vetor 6: Cumulativo 10% MAT + Estoque 10000 (Cen. A)
    const v6 = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      regime2026: "CUMULATIVO",
      pctMat: "10",
      ivaNaBaseIss: false,
      estoqueElegivel3112: "10000",
    });
    expect(v6.valorMensal2027).toBe("101370.61");
    expect(v6.creditoEstoque).toBe("925.00");
    expect(v6.deltaSaldoLiquido).toBe("15522.32");
  });

  it("aplica travas jurídicas bloqueantes para Simples DAS e Simples Híbrido", () => {
    const das = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      regime2026: "SIMPLES_DAS",
      pctMat: "25",
      estoqueElegivel3112: "10000",
    });
    expect(das.elegivel).toBe(false);
    expect(das.veredito).toBe("SEM_FUNDAMENTO_SIMPLES");
    expect(das.variacaoPct).toBe("0.00");
    expect(das.valorMensal2027).toBe("100000.00");
    expect(das.creditoEstoque).toBe("0.00");

    const hibrido = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      regime2026: "SIMPLES_HIBRIDO",
      pctMat: "25",
    });
    expect(hibrido.elegivel).toBe(false);
    expect(hibrido.veredito).toBe("ESCOLHA_EMPRESARIAL");
    expect(hibrido.variacaoPct).toBe("0.00");
    expect(hibrido.deltaSaldoLiquido).toBe("0.00");
  });

  it("audita pedido da contratada (compatível, inflado e inverso)", () => {
    const compativel = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      pctMat: "0",
      pedidoEmpresaMensal: "102145.39",
    });
    expect(compativel.auditoriaPedido?.status).toBe("PEDIDO_COMPATIVEL");
    expect(compativel.auditoriaPedido?.excessoMensal).toBe("0.00");

    const inflado = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      pctMat: "0",
      pedidoEmpresaPct: "5.00",
    });
    expect(inflado.auditoriaPedido?.status).toBe("PEDIDO_INFLADO");
    expect(inflado.auditoriaPedido?.excessoMensal).toBe("2854.62");
    expect(inflado.auditoriaPedido?.excessoSaldo).toBe("34255.44");

    const inverso = calcularReequilibrioTcu({
      ...BASE_SENADO_2026,
      regime2026: "NAO_CUMULATIVO",
      pctMat: "10",
      pedidoEmpresaPct: "2.00",
    });
    expect(inverso.auditoriaPedido?.status).toBe("PEDIDO_INVERSO_CABE_REDUCAO");
    expect(inverso.auditoriaPedido?.excessoMensal).toBe("5887.27");
  });

  it("extrai blocos de planilha IN 05/2017 via Ctrl+V e gera Curva B.1 + Nota Técnica", () => {
    const tsv = [
      "Módulo 1 - Composição da Remuneração\tR$ 45.000,00",
      "Módulo 2 - Encargos e Benefícios\tR$ 25.000,00",
      "Módulo 3 - Provisão para Rescisão\tR$ 5.000,00",
      "Módulo 4 - Custo de Reposição do Profissional Ausente\tR$ 5.000,00",
      "Subtotal Mão de Obra\tR$ 80.000,00",
      "Módulo 5 - Cabeçalho sem valor",
      "Módulo 5 - Insumos Diversos (Uniformes e Materiais)\tR$ 20.000,00",
      "Módulo 6 - Custos Indiretos e Lucro\tR$ 15.000,00",
      "Valor Mensal Total\tR$ 125.000,00",
    ].join("\n");

    const parsed = parseResumoIn05Clipboard(tsv);
    expect(parsed.maoDeObra).toBe("80000.00");
    expect(parsed.materiais).toBe("20000.00");
    expect(parsed.pctMatCalculado).toBe("20.00");
    expect(parsed.cilPctEstimado).toBe("15.00");
    expect(parsed.valorMensal2026).toBe("125000.00");
    expect(parsed.linhasReconhecidas).toBe(7);

    const curva = gerarCurvaTabelaB1({ ...BASE_SENADO_2026, pctMat: "12" });
    expect(curva).toHaveLength(6);
    expect(curva.find((l) => l.maisProxima)?.pctMat).toBe("10");

    const res = calcularReequilibrioTcu({ ...BASE_SENADO_2026, pctMat: "10" });
    const nota = gerarNotaTecnicaReequilibrioTcu(
      { ...BASE_SENADO_2026, pctMat: "10" },
      res
    );
    expect(nota).toContain("Acórdão nº 3.290/2026-TCU-Plenário");
    expect(nota).toContain("Resolução do Senado nº 61/2026");
  });
});
