import { describe, expect, it } from "vitest";
import {
  CBS_IBS_REF_PADRAO,
  PRESETS_CATEGORIA,
  REDUTOR_GOV_PADRAO,
  calcularPesquisaPrecos,
  gerarNotaTecnicaEtp,
  gerarTabelaTsvPlanilha,
  parseCotacoesClipboard,
  type InputPesquisaPrecos,
} from "@/lib/fiscal/pesquisa-precos";

function criarBaseInput(
  overrides: Partial<InputPesquisaPrecos> = {}
): InputPesquisaPrecos {
  return {
    descricaoItem: "Item de teste",
    quantidade: "10",
    categoria: "MERCADORIA",
    aliqIcmsIssPct: "18.00",
    cbsIbsRefPct: CBS_IBS_REF_PADRAO,
    redutorGovPct: REDUTOR_GOV_PADRAO,
    reducaoSetorialPct: "0.00",
    monofasico: false,
    dispensaPresencial: false,
    ivaNaBaseIcmsIss: false,
    metodoEscolhido: "AUTO",
    cotacoes: [],
    ...overrides,
  };
}

describe("pesquisa-precos — Vetores-Ouro 2026 -> 2027", () => {
  it("Vetor 1: Mercadoria Lucro Real (P26=1000.00, ICMS 18%) -> Cenário A 954.62 (-4.54%) e Cenário B 964.96 (-3.50%)", () => {
    const resA = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "MERCADORIA",
        aliqIcmsIssPct: "18.00",
        ivaNaBaseIcmsIss: false,
        cotacoes: [
          {
            id: "1",
            fonte: "PNCP",
            precoInformado: "1000.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
        ],
      })
    );

    expect(resA.tGovPct).toBe("6.3315");
    expect(resA.cotacoes[0].preco2027CenarioA).toBe("954.62");
    expect(resA.cotacoes[0].preco2027CenarioB).toBe("964.96");
    expect(resA.cotacoes[0].preco2027Final).toBe("954.62");
    expect(resA.cotacoes[0].variacaoPct).toBe("-4.54");

    const resB = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "MERCADORIA",
        aliqIcmsIssPct: "18.00",
        ivaNaBaseIcmsIss: true,
        cotacoes: [
          {
            id: "1",
            fonte: "PNCP",
            precoInformado: "1000.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
        ],
      })
    );

    expect(resB.cotacoes[0].preco2027Final).toBe("964.96");
    expect(resB.cotacoes[0].variacaoPct).toBe("-3.50");
  });

  it("Vetor 2: Serviço Lucro Presumido (P26=1000.00, ISS 5%) -> Cenário A 1021.45 (+2.15%) e Cenário B 1024.50 (+2.45%)", () => {
    const resA = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "SERVICO",
        aliqIcmsIssPct: "5.00",
        ivaNaBaseIcmsIss: false,
        cotacoes: [
          {
            id: "1",
            fonte: "Contrato Anterior",
            precoInformado: "1000.00",
            origem: "LUCRO_PRESUMIDO",
            ativa: true,
          },
        ],
      })
    );

    expect(resA.cotacoes[0].preco2027CenarioA).toBe("1021.45");
    expect(resA.cotacoes[0].preco2027CenarioB).toBe("1024.50");
    expect(resA.cotacoes[0].preco2027Final).toBe("1021.45");
    expect(resA.cotacoes[0].variacaoPct).toBe("2.15");

    const resB = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "SERVICO",
        aliqIcmsIssPct: "5.00",
        ivaNaBaseIcmsIss: true,
        cotacoes: [
          {
            id: "1",
            fonte: "Contrato Anterior",
            precoInformado: "1000.00",
            origem: "LUCRO_PRESUMIDO",
            ativa: true,
          },
        ],
      })
    );

    expect(resB.cotacoes[0].preco2027Final).toBe("1024.50");
    expect(resB.cotacoes[0].variacaoPct).toBe("2.45");
  });

  it("Vetor 3: Cesta Básica Lucro Real (P26=1000.00, ICMS 18%, Redução 100%) -> Cenários A e B 907.50 (-9.25%)", () => {
    const preset = PRESETS_CATEGORIA.CESTA_BASICA;
    const resA = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "CESTA_BASICA",
        aliqIcmsIssPct: preset.aliqIcmsIssPct,
        reducaoSetorialPct: preset.reducaoSetorialPct,
        ivaNaBaseIcmsIss: false,
        cotacoes: [
          {
            id: "1",
            fonte: "Ata Alimentos",
            precoInformado: "1000.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
        ],
      })
    );

    expect(resA.tGovPct).toBe("0.0000");
    expect(resA.cotacoes[0].preco2027CenarioA).toBe("907.50");
    expect(resA.cotacoes[0].preco2027CenarioB).toBe("907.50");
    expect(resA.cotacoes[0].variacaoPct).toBe("-9.25");
  });

  it("Vetor 4: Regras Neutras (P26=1000.00) mantêm 1000.00 e variação 0.00%", () => {
    const res = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "COMBUSTIVEL",
        monofasico: true,
        cotacoes: [
          {
            id: "comb",
            fonte: "ANP Posto",
            precoInformado: "1000.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
          {
            id: "simples",
            fonte: "MEI Local",
            precoInformado: "1000.00",
            origem: "SIMPLES_MEI",
            ativa: true,
          },
          {
            id: "ja27",
            fonte: "Proposta 2027",
            precoInformado: "1000.00",
            origem: "JA_2027",
            ativa: true,
          },
        ],
      })
    );

    for (const c of res.cotacoes) {
      expect(c.neutra).toBe(true);
      expect(c.preco2027Final).toBe("1000.00");
      expect(c.variacaoPct).toBe("0.00");
    }

    // Também testa SIMPLES_MEI e JA_2027 fora de monofásico
    const resNaoMonofasico = calcularPesquisaPrecos(
      criarBaseInput({
        monofasico: false,
        cotacoes: [
          {
            id: "simples",
            fonte: "Simples",
            precoInformado: "1000.00",
            origem: "SIMPLES_MEI",
            ativa: true,
          },
          {
            id: "ja27",
            fonte: "Base 2027",
            precoInformado: "1000.00",
            origem: "JA_2027",
            ativa: true,
          },
        ],
      })
    );

    expect(resNaoMonofasico.cotacoes[0].preco2027Final).toBe("1000.00");
    expect(resNaoMonofasico.cotacoes[0].variacaoPct).toBe("0.00");
    expect(resNaoMonofasico.cotacoes[1].preco2027Final).toBe("1000.00");
    expect(resNaoMonofasico.cotacoes[1].variacaoPct).toBe("0.00");
  });

  it("Vetor 5: Cesta mista com outlier (4 itens) -> Média 116.38, Mediana 99.12, DP 37.02, CV 31.81%, HETEROGENEA, EXCESSIVA", () => {
    const res = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "MERCADORIA",
        aliqIcmsIssPct: "18.00",
        ivaNaBaseIcmsIss: false,
        cotacoes: [
          {
            id: "c1",
            fonte: "Ata PNCP",
            precoInformado: "100.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
          {
            id: "c2",
            fonte: "Empresa Beta",
            precoInformado: "105.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
          {
            id: "c3",
            fonte: "Simples Nacional",
            precoInformado: "98.00",
            origem: "SIMPLES_MEI",
            ativa: true,
          },
          {
            id: "c4",
            fonte: "Proposta Desproporcional",
            precoInformado: "180.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
        ],
      })
    );

    expect(res.cotacoes.map((c) => c.preco2027Final)).toEqual([
      "95.46",
      "100.23",
      "98.00",
      "171.83",
    ]);
    expect(res.media2027).toBe("116.38");
    expect(res.mediana2027).toBe("99.12");
    expect(res.desvioPadrao).toBe("37.02");
    expect(res.cvPct).toBe("31.81");
    expect(res.classificacaoAmostra).toBe("HETEROGENEA");
    expect(res.metodoRecomendado).toBe("MEDIANA");
    expect(res.metodoAplicado).toBe("MEDIANA");
    expect(res.cotacoes[3].statusOutlier).toBe("EXCESSIVA");
    expect(res.qtdOutliers).toBe(1);
  });

  it("Vetor 6: Cesta saneada (3 itens) -> Média 97.90, Mediana 98.00, DP 2.39, CV 2.44%, HOMOGENEA, economia unitária 9.49", () => {
    const res = calcularPesquisaPrecos(
      criarBaseInput({
        categoria: "MERCADORIA",
        quantidade: "100",
        aliqIcmsIssPct: "18.00",
        ivaNaBaseIcmsIss: false,
        cotacoes: [
          {
            id: "c1",
            fonte: "Ata PNCP",
            precoInformado: "100.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
          {
            id: "c2",
            fonte: "Empresa Beta",
            precoInformado: "105.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
          {
            id: "c3",
            fonte: "Simples Nacional",
            precoInformado: "98.00",
            origem: "SIMPLES_MEI",
            ativa: true,
          },
          {
            id: "c4",
            fonte: "Proposta Desproporcional",
            precoInformado: "180.00",
            origem: "LUCRO_REAL",
            ativa: false,
            motivoExpurgo: "Acima de 130% da mediana (IN 65/2021).",
          },
        ],
      })
    );

    expect(res.qtdAtivasValidas).toBe(3);
    expect(res.qtdExpurgadas).toBe(1);
    expect(res.media2027).toBe("97.90");
    expect(res.mediana2027).toBe("98.00");
    expect(res.desvioPadrao).toBe("2.39");
    expect(res.cvPct).toBe("2.44");
    expect(res.classificacaoAmostra).toBe("HOMOGENEA");
    expect(res.metodoRecomendado).toBe("MEDIA");
    expect(res.precoReferenciaUnitario).toBe("97.90");
    expect(res.valorGlobalEstimado).toBe("9790.00");
    expect(res.economiaUnitariaAntiSobrepreco).toBe("9.49");
    expect(res.economiaGlobalAntiSobrepreco).toBe("949.00");
    expect(res.cotacoes[3].statusOutlier).toBe("EXPURGADA");
  });
});

describe("pesquisa-precos — Parser de Clipboard e Casos Limites", () => {
  it("parseCotacoesClipboard lê tabs, ponto e vírgula, traços, R$ e deduz origem fiscal", () => {
    const texto = [
      "Fonte\tValor",
      "Ata PNCP 01/2026\tR$ 1.250,40",
      "Fornecedor Alfa (Simples Nacional); 980,00",
      "Empresa Servicos Presumido - 450.50",
      "Cotacao ja 2027 | 1100",
      "Loja Centro    320,00",
    ].join("\n");

    const itens = parseCotacoesClipboard(texto, "LUCRO_REAL");

    expect(itens).toHaveLength(5);
    expect(itens[0]).toMatchObject({
      fonte: "Ata PNCP 01/2026",
      precoInformado: "1250.40",
      origem: "LUCRO_REAL",
    });
    expect(itens[1]).toMatchObject({
      fonte: "Fornecedor Alfa (Simples Nacional)",
      precoInformado: "980.00",
      origem: "SIMPLES_MEI",
    });
    expect(itens[2]).toMatchObject({
      fonte: "Empresa Servicos Presumido",
      precoInformado: "450.50",
      origem: "LUCRO_PRESUMIDO",
    });
    expect(itens[3]).toMatchObject({
      fonte: "Cotacao ja 2027",
      precoInformado: "1100.00",
      origem: "JA_2027",
    });
    expect(itens[4]).toMatchObject({
      fonte: "Loja Centro",
      precoInformado: "320.00",
      origem: "LUCRO_REAL",
    });
  });

  it("Detecta amostra reduzida (<3), cotação inexequível (<70% mediana) e dispensa presencial", () => {
    const poucas = calcularPesquisaPrecos(
      criarBaseInput({
        cotacoes: [
          {
            id: "1",
            fonte: "F1",
            precoInformado: "100.00",
            origem: "JA_2027",
            ativa: true,
          },
          {
            id: "2",
            fonte: "F2",
            precoInformado: "110.00",
            origem: "JA_2027",
            ativa: true,
          },
        ],
      })
    );
    expect(poucas.classificacaoAmostra).toBe("POUCAS_COTACOES");

    const inexequivel = calcularPesquisaPrecos(
      criarBaseInput({
        cotacoes: [
          {
            id: "1",
            fonte: "F1",
            precoInformado: "100.00",
            origem: "JA_2027",
            ativa: true,
          },
          {
            id: "2",
            fonte: "F2",
            precoInformado: "102.00",
            origem: "JA_2027",
            ativa: true,
          },
          {
            id: "3",
            fonte: "F3",
            precoInformado: "50.00",
            origem: "JA_2027",
            ativa: true,
          },
        ],
      })
    );
    expect(inexequivel.cotacoes[2].statusOutlier).toBe("INEXEQUIVEL");

    const dispensa = calcularPesquisaPrecos(
      criarBaseInput({
        dispensaPresencial: true,
        cotacoes: [
          {
            id: "1",
            fonte: "F1",
            precoInformado: "1000.00",
            origem: "LUCRO_REAL",
            ativa: true,
          },
        ],
      })
    );
    expect(dispensa.tGovPct).toBe("10.5000");

    const vazia = calcularPesquisaPrecos(criarBaseInput());
    expect(vazia.classificacaoAmostra).toBe("SEM_COTACOES");
    expect(vazia.precoReferenciaUnitario).toBe("0.00");
  });

  it("Gera Nota Técnica para ETP e tabela TSV para planilha sem erros", () => {
    const input = criarBaseInput({
      descricaoItem: "Notebook Corporativo",
      quantidade: "10",
      cotacoes: [
        {
          id: "1",
          fonte: "PNCP",
          precoInformado: "100.00",
          origem: "LUCRO_REAL",
          ativa: true,
        },
        {
          id: "2",
          fonte: "Fornecedor B",
          precoInformado: "105.00",
          origem: "LUCRO_REAL",
          ativa: true,
        },
        {
          id: "3",
          fonte: "Fornecedor C",
          precoInformado: "180.00",
          origem: "LUCRO_REAL",
          ativa: false,
          motivoExpurgo: "Valor acima do teto estatístico.",
        },
      ],
    });
    const res = calcularPesquisaPrecos(input);
    const nota = gerarNotaTecnicaEtp(input, res);
    const tsv = gerarTabelaTsvPlanilha(input, res);

    expect(nota).toContain("Notebook Corporativo");
    expect(nota).toContain("IN SEGES/ME nº 65/2021");
    expect(nota).toContain("Valor acima do teto estatístico.");
    expect(tsv).toContain("Fonte\tOrigem Fiscal");
    expect(tsv).toContain("RESUMO");
  });
});
