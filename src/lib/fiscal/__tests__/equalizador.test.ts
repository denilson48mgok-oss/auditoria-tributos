import { describe, expect, it } from "vitest";
import { auditarItem } from "@/lib/fiscal";
import { equalizarPropostas } from "@/lib/fiscal/equalizador";
import type { ConfigSessaoAuditoria, InputCalculoItem } from "@/types/auditoria";

const CONFIG_PADRAO_2027: ConfigSessaoAuditoria = {
  anoFiscal: 2027,
  uf: "SP",
  icmsPct: "18.00",
  issPct: "5.00",
  toleranciaReais: "0.01",
  ivaNaBaseIcmsIss: false,
};

function criarInput(parcial: Partial<InputCalculoItem>): InputCalculoItem {
  return {
    id: parcial.id ?? "item-1",
    numeroItem: parcial.numeroItem ?? "1",
    descricao: parcial.descricao ?? "Notebook Corporativo",
    codigoNcmNbs: parcial.codigoNcmNbs ?? "84713019",
    tipoOperacao: parcial.tipoOperacao ?? "BEM",
    quantidade: parcial.quantidade ?? "1",
    recolheCbsIbsPorFora: parcial.recolheCbsIbsPorFora ?? true,
    dispensaPresencial: parcial.dispensaPresencial ?? false,
    ...parcial,
  };
}

describe("equalizarPropostas", () => {
  it("ordena Regular vs. Simples DAS no modo Valor Líquido e calcula deltas em R$ e % para quantidade > 1", () => {
    const resRegular = auditarItem(
      criarInput({
        id: "f-reg",
        recolheCbsIbsPorFora: true,
        valorLiquidoBase: "1000.00",
        aliquotaIcmsIssPct: "18.00",
      }),
      CONFIG_PADRAO_2027
    );
    const resSimples = auditarItem(
      criarInput({
        id: "f-simp",
        recolheCbsIbsPorFora: false,
        valorLiquidoBase: "1200.00",
        aliquotaIcmsIssPct: "0",
      }),
      CONFIG_PADRAO_2027
    );

    const eq = equalizarPropostas(
      [
        { id: "f-reg", nome: "Fornecedor Regular", resultado: resRegular },
        { id: "f-simp", nome: "Fornecedor Simples", resultado: resSimples },
      ],
      "10",
      {
        descricaoItem: "Notebook Corporativo",
        codigoNcmNbs: "84713019",
        anoFiscal: 2027,
        uf: "SP",
      }
    );

    expect(eq.houveEmpateNoPrimeiro).toBe(false);
    expect(eq.viradaRedutor).toBeNull();
    expect(eq.ranking).toHaveLength(2);
    expect(eq.ranking[0].id).toBe("f-simp");
    expect(eq.ranking[0].posicao).toBe(1);
    expect(eq.ranking[0].custoUnitarioEfetivo).toBe("1200.00");
    expect(eq.ranking[0].custoTotalEfetivo).toBe("12000.00");
    expect(eq.ranking[0].deltaTotalReais).toBe("0.00");
    expect(eq.ranking[0].deltaPercentual).toBe("0.00");

    // 1000 / 0.82 = 1219.51; CBS/IBS c/ redutor 39.7% = 63.31 -> 1282.82 * 10 = 12828.20
    expect(eq.ranking[1].id).toBe("f-reg");
    expect(eq.ranking[1].posicao).toBe(2);
    expect(eq.ranking[1].custoUnitarioEfetivo).toBe("1282.82");
    expect(eq.ranking[1].custoTotalEfetivo).toBe("12828.20");
    expect(eq.ranking[1].deltaUnitarioReais).toBe("82.82");
    expect(eq.ranking[1].deltaTotalReais).toBe("828.20");
    expect(eq.ranking[1].deltaPercentual).toBe("6.90");
    expect(eq.textoAtaMarkdown).toContain("Notebook Corporativo");
    expect(eq.textoAtaMarkdown).toContain("LC 214/2025");
  });

  it("identifica empate no 1º lugar e prioriza proposta OK sobre proposta divergente", () => {
    const resDivergente = auditarItem(
      criarInput({
        id: "f-div",
        recolheCbsIbsPorFora: false,
        valorLiquidoBase: "1000.00",
        precoFinalProposto: "1200.00",
        aliquotaIcmsIssPct: "0",
      }),
      CONFIG_PADRAO_2027
    );
    const resOk = auditarItem(
      criarInput({
        id: "f-ok",
        recolheCbsIbsPorFora: false,
        valorLiquidoBase: "1200.00",
        precoFinalProposto: "1200.00",
        aliquotaIcmsIssPct: "0",
      }),
      CONFIG_PADRAO_2027
    );

    expect(resDivergente.alerta).not.toBe("OK");
    expect(resOk.alerta).toBe("OK");

    const eq = equalizarPropostas(
      [
        { id: "f-div", nome: "Empresa Divergente", resultado: resDivergente },
        { id: "f-ok", nome: "Empresa Regularizada", resultado: resOk },
      ],
      "2"
    );

    expect(eq.houveEmpateNoPrimeiro).toBe(true);
    expect(eq.ranking[0].id).toBe("f-ok");
    expect(eq.ranking[1].id).toBe("f-div");
    expect(eq.ranking[0].empatadoComPrimeiro).toBe(true);
    expect(eq.ranking[1].empatadoComPrimeiro).toBe(true);
    expect(eq.ranking[1].deltaTotalReais).toBe("0.00");
    expect(eq.textoAtaMarkdown).toContain("Lei nº 14.133/2021");
  });

  it("detecta virada de ranking quando fornecedor regular esquece o redutor de 39,7%", () => {
    // Sem redutor: 1000 / 0.82 + 1000 * 10.5% = 1219.51 + 105.00 = 1324.51
    // Com redutor: 1219.51 + 63.32 = 1282.83
    // Simples DAS ofertado a 1300.00 lidera nominalmente, mas perde após readequação.
    const resRegularSemRedutor = auditarItem(
      criarInput({
        id: "f-reg-sem-red",
        recolheCbsIbsPorFora: true,
        valorLiquidoBase: "1000.00",
        precoFinalProposto: "1324.51",
        aliquotaIcmsIssPct: "18.00",
      }),
      CONFIG_PADRAO_2027
    );
    const resSimples = auditarItem(
      criarInput({
        id: "f-simp",
        recolheCbsIbsPorFora: false,
        precoFinalProposto: "1300.00",
        aliquotaIcmsIssPct: "0",
      }),
      CONFIG_PADRAO_2027
    );

    expect(resRegularSemRedutor.alerta).toBe("REDUTOR_ESQUECIDO");

    const eq = equalizarPropostas(
      [
        { id: "f-simp", nome: "Simples Ltda", resultado: resSimples },
        {
          id: "f-reg-sem-red",
          nome: "Regular Sem Redutor SA",
          resultado: resRegularSemRedutor,
        },
      ],
      "5"
    );

    expect(eq.ranking[0].id).toBe("f-simp");
    expect(eq.ranking[1].id).toBe("f-reg-sem-red");
    expect(eq.ranking[1].passariaAPrimeiroComRedutor).toBe(true);
    expect(eq.viradaRedutor).not.toBeNull();
    expect(eq.viradaRedutor?.fornecedorId).toBe("f-reg-sem-red");
    expect(eq.viradaRedutor?.custoUnitarioReadequado).toBe("1282.82");
    expect(eq.viradaRedutor?.custoTotalReadequado).toBe("6414.10");
    expect(eq.viradaRedutor?.economiaAdicionalUnitariaReais).toBe("17.18");
    expect(eq.viradaRedutor?.economiaAdicionalTotalReais).toBe("85.90");
    expect(eq.textoAtaMarkdown).toContain("Alerta de Virada");
  });

  it("rejeita quantidade de propostas fora do intervalo de 2 a 4 ou quantidade inválida", () => {
    const res = auditarItem(
      criarInput({ valorLiquidoBase: "100.00", aliquotaIcmsIssPct: "18.00" }),
      CONFIG_PADRAO_2027
    );

    expect(() =>
      equalizarPropostas([{ id: "1", nome: "Único", resultado: res }], "1")
    ).toThrow();

    expect(() =>
      equalizarPropostas(
        [
          { id: "1", nome: "A", resultado: res },
          { id: "2", nome: "B", resultado: res },
          { id: "3", nome: "C", resultado: res },
          { id: "4", nome: "D", resultado: res },
          { id: "5", nome: "E", resultado: res },
        ],
        "1"
      )
    ).toThrow();

    expect(() =>
      equalizarPropostas(
        [
          { id: "1", nome: "A", resultado: res },
          { id: "2", nome: "B", resultado: res },
        ],
        "0"
      )
    ).toThrow();
  });
});
