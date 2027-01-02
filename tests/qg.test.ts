import { describe, expect, it } from 'vitest';
import { HISTORIAS, QG } from '../src/config/golpes';
import { interpretar, VERSAO_SAVE } from '../src/core/save';
import { faltamPara, maestria, Qg, relogio } from '../src/gameplay/qg';

describe('maestria', () => {
  it('a grade vai de mil reais a milhões, sempre subindo', () => {
    expect(HISTORIAS[0]!.premio[0]).toBe(1000);
    expect(HISTORIAS.at(-1)!.premio[1]).toBeGreaterThanOrEqual(2_000_000);
    HISTORIAS.forEach((h, i) => {
      expect(h.premio[1]).toBeGreaterThan(h.premio[0]);
      const antes = HISTORIAS[i - 1];
      if (!antes) return;
      expect(h.premio[1]).toBeGreaterThan(antes.premio[1]);
      expect(h.nivel).toBeGreaterThanOrEqual(antes.nivel);
    });
  });

  it('começa com dois golpes liberados, e a prática libera todos', () => {
    const ultimo = QG.maestria.at(-1)!.golpes;
    expect(HISTORIAS.filter((h) => faltamPara(h, 0) === 0)).toHaveLength(2);
    expect(HISTORIAS.every((h) => faltamPara(h, ultimo) === 0)).toBe(true);
    expect(maestria(ultimo).faltam).toBeNull();
    expect(maestria(0).faltam).toBe(1);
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
