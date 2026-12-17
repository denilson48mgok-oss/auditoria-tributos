import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import {
  CnpjErro,
  consultarCnpj,
  formatarCnpj,
  limparCnpj,
  validarCnpj,
} from '../consulta-cnpj';

const CNPJ_VALIDO_BB = '00000000000191';
const CNPJ_VALIDO_PETROBRAS = '33000167000101';

function criarRespostaJson(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('consulta-cnpj — validação local', () => {
  it('limpa pontuação e formata CNPJ de 14 dígitos corretamente', () => {
    expect(limparCnpj('00.000.000/0001-91')).toBe(CNPJ_VALIDO_BB);
    expect(formatarCnpj(CNPJ_VALIDO_BB)).toBe('00.000.000/0001-91');
  });

  it('valida dígitos verificadores (módulo 11) e rejeita inválidos sem rede', () => {
    expect(validarCnpj(CNPJ_VALIDO_BB)).toBe(true);
    expect(validarCnpj('33.000.167/0001-01')).toBe(true);
    expect(validarCnpj('00000000000192')).toBe(false);
    expect(validarCnpj('11111111111111')).toBe(false);
    expect(validarCnpj('12345')).toBe(false);
  });

  it('rejeita CNPJ inválido em consultarCnpj antes de chamar fetch', async () => {
    const db = new DatabaseSync(':memory:');
    const fetchMock = vi.fn();

    await expect(
      consultarCnpj('00.000.000/0001-99', {
        db,
        fetchFn: fetchMock as unknown as typeof fetch,
      })
    ).rejects.toMatchObject({ status: 400 });

    expect(fetchMock).not.toHaveBeenCalled();
    db.close();
  });
});

describe('consulta-cnpj — classificação de regimes e fallback (offline)', () => {
  it('identifica optante pelo Simples Nacional / MEI', async () => {
    const db = new DatabaseSync(':memory:');
    const fetchMock = vi.fn().mockResolvedValueOnce(
      criarRespostaJson({
        razao_social: 'PADARIA MODELO ME',
        nome_fantasia: 'PADARIA MODELO',
        uf: 'MG',
        municipio: 'BELO HORIZONTE',
        descricao_situacao_cadastral: 'ATIVA',
        opcao_pelo_simples: true,
        opcao_pelo_mei: false,
        cnae_fiscal_descricao: 'Comércio varejista',
        regime_tributario: [],
      })
    );

    const res = await consultarCnpj(CNPJ_VALIDO_BB, {
      db,
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    expect(res.regime2027).toBe('SIMPLES_DAS');
    expect(res.regime2026).toBe('SIMPLES_DAS');
    expect(res.empresaAtiva).toBe(true);
    expect(res.origemDados).toBe('BRASIL_API');
    expect(res.avisoRegime).toContain('Simples Nacional / MEI');
    db.close();
  });

  it('classifica Lucro Real e Lucro Presumido pelo maior ano na ECF', async () => {
    const db = new DatabaseSync(':memory:');
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        criarRespostaJson({
          razao_social: 'EMPRESA REAL S/A',
          nome_fantasia: 'EMPRESA REAL',
          uf: 'SP',
          municipio: 'SAO PAULO',
          descricao_situacao_cadastral: 'ATIVA',
          opcao_pelo_simples: false,
          opcao_pelo_mei: false,
          regime_tributario: [
            { ano: 2022, forma_de_tributacao: 'LUCRO PRESUMIDO' },
            { ano: 2024, forma_de_tributacao: 'LUCRO REAL' },
          ],
        })
      )
      .mockResolvedValueOnce(
        criarRespostaJson({
          razao_social: 'SERVICOS PRESUMIDO LTDA',
          nome_fantasia: '',
          uf: 'RJ',
          municipio: 'RIO DE JANEIRO',
          descricao_situacao_cadastral: 'ATIVA',
          opcao_pelo_simples: false,
          opcao_pelo_mei: false,
          regime_tributario: [
            { ano: 2023, forma_de_tributacao: 'LUCRO PRESUMIDO' },
          ],
        })
      );

    const resReal = await consultarCnpj(CNPJ_VALIDO_BB, {
      db,
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    expect(resReal.regime2027).toBe('REGULAR');
    expect(resReal.regime2026).toBe('LUCRO_REAL');
    expect(resReal.anoBaseEcf).toBe(2024);
    expect(resReal.avisoRegime).toContain('2024');
    expect(resReal.avisoRegime).toContain('Lucro Real');

    const resPresumido = await consultarCnpj(CNPJ_VALIDO_PETROBRAS, {
      db,
      fetchFn: fetchMock as unknown as typeof fetch,
    });
    expect(resPresumido.regime2027).toBe('REGULAR');
    expect(resPresumido.regime2026).toBe('LUCRO_PRESUMIDO');
    expect(resPresumido.nomeFantasia).toBeNull();
    expect(resPresumido.anoBaseEcf).toBe(2023);
    db.close();
  });

  it('aciona fallback ReceitaWS quando BrasilAPI falha com 500 e não aciona em 404', async () => {
    const db = new DatabaseSync(':memory:');
    const fetchFallback = vi
      .fn()
      .mockResolvedValueOnce(criarRespostaJson({ message: 'erro' }, 500))
      .mockResolvedValueOnce(
        criarRespostaJson({
          status: 'OK',
          nome: 'FORNECEDOR FALLBACK LTDA',
          fantasia: 'FALLBACK',
          uf: 'PR',
          municipio: 'CURITIBA',
          situacao: 'INAPTA',
          simples: { optante: false },
          simei: { optante: false },
          atividade_principal: [{ text: 'Serviços de TI' }],
        })
      );

    const res = await consultarCnpj(CNPJ_VALIDO_BB, {
      db,
      fetchFn: fetchFallback as unknown as typeof fetch,
    });

    expect(fetchFallback).toHaveBeenCalledTimes(2);
    expect(res.origemDados).toBe('RECEITA_WS');
    expect(res.empresaAtiva).toBe(false);
    expect(res.situacaoCadastral).toBe('INAPTA');
    expect(res.regime2027).toBe('REGULAR');
    expect(res.regime2026).toBe('INDETERMINADO');

    const fetch404 = vi
      .fn()
      .mockResolvedValueOnce(criarRespostaJson({ message: 'not found' }, 404));

    await expect(
      consultarCnpj(CNPJ_VALIDO_PETROBRAS, {
        db,
        fetchFn: fetch404 as unknown as typeof fetch,
      })
    ).rejects.toBeInstanceOf(CnpjErro);

    expect(fetch404).toHaveBeenCalledTimes(1);
    db.close();
  });

  it('usa cache SQLite dentro do TTL de 7 dias e devolve cache vencido se rede falhar', async () => {
    const db = new DatabaseSync(':memory:');
    const t0 = Date.UTC(2026, 5, 1, 12, 0, 0);
    const oitoDiasDepois = t0 + 8 * 24 * 60 * 60 * 1000;

    const fetchInicial = vi.fn().mockResolvedValueOnce(
      criarRespostaJson({
        razao_social: 'EMPRESA CACHE LTDA',
        nome_fantasia: 'CACHE',
        uf: 'MG',
        municipio: 'UBERLANDIA',
        descricao_situacao_cadastral: 'ATIVA',
        opcao_pelo_simples: false,
        opcao_pelo_mei: false,
        regime_tributario: [{ ano: 2024, forma_de_tributacao: 'LUCRO REAL' }],
      })
    );

    const primeira = await consultarCnpj(CNPJ_VALIDO_BB, {
      db,
      fetchFn: fetchInicial as unknown as typeof fetch,
      agoraMs: t0,
    });
    expect(primeira.origemDados).toBe('BRASIL_API');
    expect(fetchInicial).toHaveBeenCalledTimes(1);

    // Cache hit dentro do TTL (sem chamar fetch)
    const fetchNaoUsado = vi.fn();
    const segunda = await consultarCnpj(CNPJ_VALIDO_BB, {
      db,
      fetchFn: fetchNaoUsado as unknown as typeof fetch,
      agoraMs: t0 + 2 * 24 * 60 * 60 * 1000,
    });
    expect(segunda.origemDados).toBe('CACHE_LOCAL');
    expect(segunda.razaoSocial).toBe('EMPRESA CACHE LTDA');
    expect(fetchNaoUsado).not.toHaveBeenCalled();

    // Cache expirado + falha total de rede -> resiliência offline devolve cache vencido
    const fetchOffline = vi
      .fn()
      .mockRejectedValue(new Error('network unreachable'));

    const terceira = await consultarCnpj(CNPJ_VALIDO_BB, {
      db,
      fetchFn: fetchOffline as unknown as typeof fetch,
      agoraMs: oitoDiasDepois,
    });
    expect(terceira.origemDados).toBe('CACHE_LOCAL');
    expect(terceira.avisoRegime).toContain(
      '(dados em cache local — sem conexão agora)'
    );
    db.close();
  });
});
