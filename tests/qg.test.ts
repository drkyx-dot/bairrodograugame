import { describe, expect, it } from 'vitest';
import { HISTORIAS, QG } from '../src/config/golpes';
import { interpretar, VERSAO_SAVE } from '../src/core/save';
import { maestria, premioDaHistoria, Qg, relogio } from '../src/gameplay/qg';

describe('maestria', () => {
  it('vai de R$ 1 mil a R$ 20 mil, sempre subindo', () => {
    const ultimo = QG.maestria.at(-1)!.golpes;
    expect(premioDaHistoria(1, 0)[0]).toBe(1000);
    expect(premioDaHistoria(3, ultimo)[1]).toBe(20_000);
    for (let g = 1; g <= ultimo; g++) expect(maestria(g).premio[1]).toBeGreaterThanOrEqual(maestria(g - 1).premio[1]);
    expect(maestria(ultimo).faltam).toBeNull();
    for (const h of HISTORIAS) {
      const [min, max] = premioDaHistoria(h.dificuldade, 0);
      expect(min).toBeGreaterThanOrEqual(1000);
      expect(max).toBeGreaterThan(min);
    }
  });
});

describe('telefone quente', () => {
  it('avisa antes, e só insistindo é que arrisca a invasão', () => {
    const q = new Qg(() => 0);
    expect(q.tentar()).toBe('ligar');
    q.ligou();
    expect(q.tentar()).toBe('avisar');
    q.passo(QG.tempoInsistir + 0.1);
    expect(q.tentar()).toBe('avisar');
    expect(q.tentar()).toBe('invadido');
    expect(q.tentar()).toBe('fechado');
    q.passo(QG.fechado);
    expect(q.tentar()).toBe('ligar');
  });

  it('esfria sozinho, sem risco para quem espera', () => {
    const q = new Qg(() => 0);
    q.ligou();
    q.passo(QG.esfriar);
    expect(q.tentar()).toBe('ligar');
    expect(relogio(90)).toBe('1:30');
    expect(relogio(59.4)).toBe('1:00');
  });
});

it('save da versão 1 continua valendo: ganha a CNH como "não tem" e mantém o dinheiro', () => {
  const lido = interpretar(JSON.stringify({ versao: 1, dinheiro: 777, moto: 'cabrita', garagem: {}, desafios: [], estatisticas: {} }));
  expect(lido).toMatchObject({ versao: VERSAO_SAVE, dinheiro: 777, cnh: false });
});
