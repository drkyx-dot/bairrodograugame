import { describe, expect, it } from 'vitest';
import { BLITZ, FALAS_BLITZ } from '../src/config/blitz';
import { CIDADE } from '../src/config/cidade';
import { DELEGACIA } from '../src/config/policia';
import { interpretar, progressoInicial } from '../src/core/save';
import { Abordagem, NOME_DA_BLITZ, revistar, type QuemPassa, type SituacaoRevista } from '../src/gameplay/revista';
import { Procurado, fazerBoletim } from '../src/gameplay/procurado';
import { lugarDaBlitz } from '../src/gameplay/blitz';

const limpo: SituacaoRevista = { cnh: true, avisado: false, semCapacete: false, roubado: false, itens: [] };
const ver = (s: Partial<SituacaoRevista>) => revistar({ ...limpo, ...s }, () => 0);
const vindo = (p: Partial<QuemPassa>): QuemPassa => ({ ao: -30, lado: -2.6, rumo: 10, velocidade: 10, dirigindo: true, procurado: false, ...p });
const passar = (a: Abordagem, p: Partial<QuemPassa>) => a.passo(vindo(p), CIDADE.meiaRua, 1 / 60);

describe('revista', () => {
  it('tudo certo passa direto, sem multa', () => {
    const r = ver({});
    expect([r.multas, r.preso, r.toma, r.avisou]).toEqual([[], null, false, false]);
    expect(r.falas.at(-1)).toBe(FALAS_BLITZ.livre[0]);
  });
  it('sem CNH: aviso na primeira vez, multa na segunda', () => {
    expect([ver({ cnh: false }).avisou, ver({ cnh: false }).multas]).toEqual([true, []]);
    const r = ver({ cnh: false, avisado: true });
    expect([r.avisou, r.multas[0]?.valor]).toEqual([false, DELEGACIA.multaSemCnh]);
  });
  it('um item ilegal dá multa e fica com a polícia; dois dão prisão', () => {
    const um = ver({ itens: ['mixa'] });
    expect([um.toma, um.preso, um.multas[0]?.valor]).toEqual([true, null, BLITZ.multas.porItem]);
    expect(ver({ itens: ['mixa', 'peca'] })).toMatchObject({ toma: true, preso: 'itemIlegal', multas: [] });
  });
  it('veículo roubado vai direto para a delegacia', () => {
    expect(ver({ roubado: true, cnh: false })).toMatchObject({ preso: 'receptacao', multas: [], avisou: false });
  });
});

describe('abordagem', () => {
  it('manda parar quem vem, e quem para é revistado', () => {
    const a = new Abordagem();
    expect(passar(a, { ao: -60 })).toBeNull();
    expect(passar(a, {})).toBe('mandou');
    expect(passar(a, { ao: -5, rumo: 0, velocidade: 0 })).toBe('parou');
    a.liberar();
    expect(passar(a, { ao: -4, rumo: 2, velocidade: 2 })).toBeNull();
    expect(passar(a, { ao: 20 })).toBeNull();
  });
  it('passar direto é fuga, nos dois sentidos, e vale três estrelas', () => {
    for (const s of [1, -1]) {
      const a = new Abordagem();
      expect(passar(a, { ao: -30 * s, rumo: 10 * s })).toBe('mandou');
      expect(passar(a, { ao: 0, rumo: 10 * s })).toBeNull();
      expect(passar(a, { ao: 14 * s, rumo: 10 * s })).toBe('fugiu');
    }
    const p = new Procurado();
    p.denunciar('furouBlitz');
    expect(p.nivel).toBe(BLITZ.estrelas);
  });
  it('a pé, ou dando a volta antes de chegar, não é fuga', () => {
    const a = new Abordagem();
    expect(passar(a, { dirigindo: false })).toBeNull();
    passar(a, {});
    expect(passar(a, { ao: -62, rumo: -10 })).toBeNull();
    expect(a.fase).toBe('livre');
  });
});

describe('blitz no save, na delegacia e no mapa', () => {
  it('mochila, aviso e multa da blitz voltam do save; lixo não', () => {
    const p = progressoInicial();
    p.mochila = ['peca'];
    p.avisoCnh = true;
    p.multas = [{ onde: NOME_DA_BLITZ, velocidade: 0, limite: 0, valor: 400, hora: '10:00', motivo: 'Chave mixa' }];
    expect(interpretar(JSON.stringify(p))).toMatchObject({ mochila: ['peca'], avisoCnh: true, multas: p.multas });
    const ruim = { ...p, mochila: ['<b>', 3], multas: [{ ...p.multas[0], motivo: '<img>' }] };
    expect(interpretar(JSON.stringify(ruim))).toMatchObject({ mochila: [], multas: [] });
    const { mochila: _m, avisoCnh: _a, ...antigo } = p;
    expect(interpretar(JSON.stringify(antigo))).toMatchObject({ mochila: [], avisoCnh: false });
  });
  it('preso na blitz não paga fuga, mas paga o pátio', () => {
    const b = fazerBoletim(['itemIlegal'], 0, true, 9999, null, 0, BLITZ.patio);
    expect(b.linhas.map((l) => l.nome).join()).not.toContain('Fuga');
    expect(b.linhas.at(-1)?.valor).toBe(BLITZ.patio);
  });
  it('os lugares ficam dentro do bairro e longe um do outro', () => {
    const l = BLITZ.lugares.map((_, i) => lugarDaBlitz(i));
    for (const [i, a] of l.entries()) {
      expect(Math.min(a.x, a.z)).toBeGreaterThan(0);
      expect(Math.max(a.x, a.z)).toBeLessThan(CIDADE.passo * CIDADE.quadras);
      for (const b of l.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(60);
    }
  });
});
