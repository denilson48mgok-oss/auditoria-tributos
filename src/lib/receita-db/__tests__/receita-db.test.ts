import { describe, expect, it } from 'vitest';
import {
  buscarCatalogoNcmNbs,
  consultarRegraFiscalPorCodigo,
  getReceitaDb,
  getReceitaDbMetadata,
  normalizarCodigo,
} from '../index';

describe('Módulo receita-db (SQLite Read-Only)', () => {
  it('carrega os metadados oficiais compilados do banco V0074', () => {
    const metadata = getReceitaDbMetadata();
    expect(metadata.versaoBanco).toBe('V0074');
    expect(metadata.totalNcm).toBe(15162);
    expect(metadata.totalNbs).toBe(1237);
    expect(metadata.totalClassificacoes).toBe(202);
  });

  it('abre conexão singleton em modo estritamente read-only', () => {
    const db1 = getReceitaDb();
    const db2 = getReceitaDb();
    expect(db1).toBe(db2);

    expect(() => {
      db1.exec('CREATE TABLE IF NOT EXISTS _teste_escrita (id INTEGER)');
    }).toThrow();
  });

  it('normaliza códigos NCM, NBS e LC 116 removendo pontuação', () => {
    expect(normalizarCodigo('3004.90.99')).toBe('30049099');
    expect(normalizarCodigo('01.07')).toBe('0107');
    expect(normalizarCodigo(' 12201-11.00 ')).toBe('122011100');
  });

  it('realiza busca autocomplete por prefixo numérico e termo na descrição', () => {
    const porPrefixoNcm = buscarCatalogoNcmNbs('3004', 'BEM', 10);
    expect(porPrefixoNcm.length).toBeGreaterThan(0);
    expect(porPrefixoNcm.every((item) => item.tipo === 'BEM')).toBe(true);
    expect(porPrefixoNcm.some((item) => item.codigo.startsWith('3004'))).toBe(true);

    const porDescricaoNcm = buscarCatalogoNcmNbs('óleo diesel', 'BEM', 10);
    expect(porDescricaoNcm.length).toBeGreaterThan(0);
    expect(porDescricaoNcm.some((item) => item.codigo === '27101921')).toBe(true);

    const porLc116 = buscarCatalogoNcmNbs('01.07', 'SERVICO', 10);
    expect(porLc116.length).toBeGreaterThan(0);
    expect(porLc116.every((item) => item.tipo === 'SERVICO')).toBe(true);
    expect(porLc116.some((item) => item.lc116 === '1.07')).toBe(true);

    const porDescricaoNbs = buscarCatalogoNcmNbs('construção', 'SERVICO', 5);
    expect(porDescricaoNbs.length).toBe(5);
    expect(porDescricaoNbs.every((item) => item.tipo === 'SERVICO')).toBe(true);
  });

  it('retorna PADRAO_SEM_EXCECAO com opção sintética 000001 para NCM comum sem redução', () => {
    const resultado = consultarRegraFiscalPorCodigo('8471.30.19', 'BEM');
    expect(resultado.codigoConsultado).toBe('8471.30.19');
    expect(resultado.codigoNormalizado).toBe('84713019');
    expect(resultado.tipo).toBe('BEM');
    expect(resultado.descricaoCatalogo).toBeTruthy();
    expect(resultado.estado).toBe('PADRAO_SEM_EXCECAO');
    expect(resultado.opcoes).toHaveLength(1);
    expect(resultado.opcoes[0]).toMatchObject({
      cClassTrib: '000001',
      cst: '000',
      descricao: 'Tributação integral (sem redução setorial)',
      reducaoCbsPct: '0.00',
      reducaoIbsPct: '0.00',
      aliquotaUniformeMonofasica: false,
      fundamentoLegal: 'LC 214/2025 — Regra Geral',
    });
  });

  it('não mistura CST de Imposto Seletivo na consulta IBS/CBS (ex. veículo 87032310)', () => {
    const resultado = consultarRegraFiscalPorCodigo('87032310', 'BEM');
    expect(resultado.estado).toBe('PADRAO_SEM_EXCECAO');
    expect(resultado.opcoes).toHaveLength(1);
    expect(resultado.opcoes[0].cClassTrib).toBe('000001');
  });

  it('retorna UNIVOCA para NCM de cesta básica com alíquota zero (0201.10.00)', () => {
    const resultado = consultarRegraFiscalPorCodigo('0201.10.00', 'BEM');
    expect(resultado.estado).toBe('UNIVOCA');
    expect(resultado.opcoes).toHaveLength(1);
    expect(resultado.opcoes[0].cst).toBe('200');
    expect(resultado.opcoes[0].cClassTrib).toBe('200003');
    expect(resultado.opcoes[0].reducaoCbsPct).toBe('100.00');
    expect(resultado.opcoes[0].reducaoIbsPct).toBe('100.00');
    expect(resultado.opcoes[0].aliquotaUniformeMonofasica).toBe(false);
    expect(resultado.opcoes[0].anexo).toContain('Anexo I');
    expect(resultado.opcoes[0].fundamentoLegal).toContain('Art.');
  });

  it('retorna MULTIPLAS_REGRAS para NCM 3004.90.99 com percentuais em escala 0..100', () => {
    const resultado = consultarRegraFiscalPorCodigo('30049099', 'BEM');
    expect(resultado.codigoNormalizado).toBe('30049099');
    expect(resultado.descricaoCatalogo).toBe('Outros');
    expect(resultado.estado).toBe('MULTIPLAS_REGRAS');
    expect(resultado.opcoes.length).toBeGreaterThan(1);

    const codigos = resultado.opcoes.map((o) => o.cClassTrib);
    expect(codigos).toContain('200030');
    expect(codigos).toContain('200005');

    const dispMed60 = resultado.opcoes.find((o) => o.cClassTrib === '200030');
    expect(dispMed60).toBeDefined();
    expect(dispMed60?.cst).toBe('200');
    expect(dispMed60?.reducaoCbsPct).toBe('60.00');
    expect(dispMed60?.reducaoIbsPct).toBe('60.00');
    expect(dispMed60?.fundamentoLegal).toContain('Art. 131');

    const dispMed100 = resultado.opcoes.find((o) => o.cClassTrib === '200005');
    expect(dispMed100?.reducaoCbsPct).toBe('100.00');
    expect(dispMed100?.reducaoIbsPct).toBe('100.00');
  });

  it('consulta NBS por código direto e por fallback LC 116', () => {
    const servicoEducacao = consultarRegraFiscalPorCodigo('122011100', 'SERVICO');
    expect(servicoEducacao.estado).toBe('UNIVOCA');
    expect(servicoEducacao.opcoes[0].cClassTrib).toBe('200028');
    expect(servicoEducacao.opcoes[0].reducaoCbsPct).toBe('60.00');
    expect(servicoEducacao.opcoes[0].reducaoIbsPct).toBe('60.00');
    expect(servicoEducacao.lc116).toBeTruthy();

    const lc0107 = consultarRegraFiscalPorCodigo('01.07', 'SERVICO');
    expect(lc0107.lc116).toBe('1.07');
    expect(lc0107.descricaoCatalogo).toContain('Suporte técnico');
    expect(lc0107.estado).toBe('PADRAO_SEM_EXCECAO');

    const lc0801 = consultarRegraFiscalPorCodigo('08.01', 'SERVICO');
    expect(lc0801.lc116).toBe('8.01');
    expect(lc0801.estado).toBe('UNIVOCA');
    expect(lc0801.opcoes[0].cClassTrib).toBe('200028');
  });
});
