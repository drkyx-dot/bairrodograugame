import { describe, expect, it } from 'vitest';
import { conviteAntesDeJogar, situacaoDaTela } from '../src/core/tela-cheia';
import { guardarInstalarVisto, instalarVisto } from '../src/core/preferencias';
import { beliscar, paraMundo, vistaInteira } from '../src/ui/mapa-vista';
import { desvioDaVitrine } from '../src/ui/vitrine';

describe('convite de tela cheia', () => {
  it('reconhece cada situação', () => {
    expect(situacaoDaTela({ instalado: false, cheia: false, temFuncao: true })).toBe('pode');
    expect(situacaoDaTela({ instalado: false, cheia: true, temFuncao: true })).toBe('cheia');
    expect(situacaoDaTela({ instalado: true, cheia: false, temFuncao: true })).toBe('instalado');
    expect(situacaoDaTela({ instalado: false, cheia: false, temFuncao: false })).toBe('nao-tem');
  });

  it('convida só no toque, e explica a instalação uma vez só', () => {
    expect(conviteAntesDeJogar('pode', true, true)).toBe('tela-cheia');
    expect(conviteAntesDeJogar('nao-tem', true, false)).toBe('instalar');
    expect(conviteAntesDeJogar('nao-tem', true, true)).toBeNull();
    for (const s of ['cheia', 'instalado'] as const) expect(conviteAntesDeJogar(s, true, false)).toBeNull();
    for (const s of ['pode', 'nao-tem'] as const) expect(conviteAntesDeJogar(s, false, false)).toBeNull();
  });

  it('lembra que já explicou', () => {
    const guardado = new Map<string, string>();
    const armario = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) };
    expect(instalarVisto(armario)).toBe(false);
    guardarInstalarVisto(armario);
    expect(instalarVisto(armario)).toBe(true);
  });
});

describe('pinça no mapa', () => {
  const j = { larg: 800, alt: 360 };

  it('aproxima e mantém embaixo dos dedos o mesmo ponto do mundo', () => {
    const v = vistaInteira(j);
    v.escala *= 3;
    const escala = v.escala;
    const antes = paraMundo(v, j, 400, 180);
    beliscar(v, j, [{ x: 350, y: 180 }, { x: 450, y: 180 }], [{ x: 300, y: 180 }, { x: 500, y: 180 }]);
    expect(v.escala).toBeCloseTo(escala * 2);
    const depois = paraMundo(v, j, 400, 180);
    expect(depois.x).toBeCloseTo(antes.x);
    expect(depois.z).toBeCloseTo(antes.z);
  });

  it('os dois dedos andando juntos só arrastam', () => {
    const v = vistaInteira(j);
    v.escala *= 3;
    const { escala, x } = v;
    beliscar(v, j, [{ x: 350, y: 100 }, { x: 450, y: 200 }], [{ x: 380, y: 100 }, { x: 480, y: 200 }]);
    expect(v.escala).toBeCloseTo(escala);
    expect(v.x).toBeCloseTo(x - 30 / escala);
  });

  it('dedos no mesmo lugar não dão salto infinito', () => {
    const v = vistaInteira(j);
    beliscar(v, j, [{ x: 400, y: 180 }, { x: 400, y: 180 }], [{ x: 390, y: 180 }, { x: 410, y: 180 }]);
    expect(Number.isFinite(v.escala) && Number.isFinite(v.x)).toBe(true);
  });
});

describe('vitrine', () => {
  it('põe a moto no meio do que sobra da tela', () => {
    // Visão de 90 graus, a 1 m: metade da altura vale 1 m. Painel cobrindo metade, à esquerda: o meio livre fica a meia largura.
    expect(desvioDaVitrine(1, 90, 2, 0.5, false).lado).toBeCloseTo(1);
    expect(desvioDaVitrine(1, 90, 0.5, 0.6, true)).toEqual({ lado: 0, cima: expect.closeTo(0.6) });
  });
});
