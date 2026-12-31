import { describe, expect, it } from 'vitest';
import { GRAU as G, MOTO_INICIAL } from '../src/config/ajustes';
import { combo, grauInicial, manobras, moverGrau, type ComandoGrau, type EstadoGrau } from '../src/gameplay/grau';

const DT = 1 / 60;
const base: ComandoGrau = {
  gas: 0, puxar: 0, freioTraseiro: 0, freioDianteiro: 0, guidao: 0, umaMao: false, alternarEmPe: false,
  velocidade: 12, noChao: true,
};
const andar = (e: EstadoGrau, c: Partial<ComandoGrau>, segundos: number) => {
  for (let i = 0; i < segundos / DT; i++) {
    const evento = moverGrau(e, { ...base, ...c }, MOTO_INICIAL, DT);
    if (evento) return evento;
  }
  return null;
};
/** Jogador de mentira: aperta gás abaixo do alvo e freio traseiro acima. Só usa teclas inteiras. */
const equilibrar = (e: EstadoGrau, segundos: number, alvo: number = G.equilibrio, extra: Partial<ComandoGrau> = {}) => {
  for (let i = 0; i < segundos / DT; i++) {
    const erro = alvo - (e.th + e.giro * 0.35);
    const c = { ...base, ...extra, gas: erro > 0 ? 1 : 0, puxar: erro > 0.3 ? 1 : 0, freioTraseiro: erro < -0.05 ? 1 : 0 };
    const evento = moverGrau(e, c, MOTO_INICIAL, DT);
    if (evento) return evento;
  }
  return null;
};

describe('física do grau', () => {
  it('segue a fórmula combinada', () => {
    const conferir = (th: number, fator: number): void => {
      const e = { ...grauInicial(), th };
      moverGrau(e, { ...base, gas: 1, puxar: 1 }, MOTO_INICIAL, DT);
      const esperado = 4 * fator * Math.sin(th - 0.96) + 1.7 + 3.2;
      expect(e.giro).toBeCloseTo(esperado * DT * Math.exp(-2 * DT), 8);
    };
    conferir(0.4, 1);
    conferir(0.9, 0.4); // dentro da folga, só 40%
  });

  it('não sobe parado nem abaixo de 2 m/s', () => {
    const e = grauInicial();
    andar(e, { gas: 1, puxar: 1, velocidade: 1.9 }, 2);
    expect(e.th).toBe(0);
  });

  it('gás sozinho não levanta; gás com puxão levanta', () => {
    const e = grauInicial();
    andar(e, { gas: 1 }, 2);
    expect(e.th).toBe(0);
    andar(e, { gas: 1, puxar: 1 }, 0.8);
    expect(e.th).toBeGreaterThan(0.2);
  });

  it('segurar tudo vira para trás e perde os pontos', () => {
    const e = grauInicial();
    const evento = andar(e, { gas: 1, puxar: 1 }, 5);
    expect(evento?.tipo).toBe('virou');
    expect(evento?.tipo === 'virou' && evento.perdidos).toBeGreaterThan(0);
    expect(e.pontos).toBe(0);
  });

  it('é instável: solto abaixo do equilíbrio desce, acima vira', () => {
    expect(andar({ ...grauInicial(), th: 0.8 }, {}, 8)?.tipo).toBe('pousou');
    expect(andar({ ...grauInicial(), th: 1.1 }, {}, 8)?.tipo).toBe('virou');
  });

  it('dá para segurar 20 s só com gás e freio traseiro', () => {
    const e = grauInicial();
    expect(equilibrar(e, 20)).toBeNull();
    expect(e.tempo).toBeGreaterThan(17);
    expect(Math.abs(e.th - G.equilibrio)).toBeLessThan(0.25);
  });

  it('dá para segurar RL, e em pé também', () => {
    const e = grauInicial();
    equilibrar(e, 3);
    expect(equilibrar(e, 4, 1.3)).toBeNull();
    expect(e.th).toBeGreaterThan(G.anguloRL);
    const f = grauInicial();
    equilibrar(f, 3);
    f.emPe = true;
    expect(equilibrar(f, 10)).toBeNull();
  });

  it('freio traseiro salva quem está quase virando', () => {
    expect(andar({ ...grauInicial(), th: 1.35, giro: 0.5 }, { freioTraseiro: 1 }, 3)?.tipo).toBe('pousou');
  });
});

describe('pontos do grau', () => {
  it('só são entregues ao pousar', () => {
    const e = grauInicial();
    equilibrar(e, 6);
    const acumulado = e.pontos;
    expect(acumulado).toBeGreaterThan(50);
    const evento = andar(e, { freioTraseiro: 1 }, 3);
    expect(evento?.tipo === 'pousou' && evento.pontos).toBeGreaterThanOrEqual(acumulado);
    expect(e).toEqual(grauInicial());
  });

  it('combo cresce com o tempo até o máximo', () => {
    expect([0, 2.9, 3, 9, 999].map(combo)).toEqual([1, 1, 2, 4, 8]);
  });

  it('manobras multiplicam entre si e exigem a frente alta', () => {
    const e = { ...grauInicial(), th: 1.3, emPe: true };
    const m = manobras(e, { guidao: -0.9, umaMao: true });
    expect(m.nomes).toEqual(['RL', 'Em pé', 'Uma mão', 'Curva']);
    expect(m.bonus).toBeCloseTo(2 * 1.5 * 1.3 * 1.25);
    expect(manobras({ ...e, th: 0.1 }, { guidao: 1, umaMao: true }).bonus).toBe(1);
  });

  it('voando não conta tempo nem pontos', () => {
    const e = { ...grauInicial(), th: 0.9 };
    andar(e, { noChao: false }, 0.5);
    expect(e.tempo).toBe(0);
  });

  it('só fica em pé durante o grau', () => {
    const e = grauInicial();
    moverGrau(e, { ...base, alternarEmPe: true }, MOTO_INICIAL, DT);
    expect(e.emPe).toBe(false);
    e.th = 0.9;
    moverGrau(e, { ...base, alternarEmPe: true }, MOTO_INICIAL, DT);
    expect(e.emPe).toBe(true);
  });
});
