import { describe, expect, it } from 'vitest';
import { MOTOS } from '../src/config/economia';
import { notaDoMotor } from '../src/core/voz-motor';
import { Cambio } from '../src/vehicles/cambio';

const DT = 1 / 60;

describe('câmbio', () => {
  it.each(MOTOS.map((m) => [m.nome, m] as const))('%s passa todas as marchas, uma vez cada, e reduz ao parar', (_, m) => {
    const c = new Cambio();
    const vistas = [c.marcha];
    const mudar = (v: number, gas: number): void => {
      c.passo(v, m.velMaxima, m.motor, gas, DT);
      if (vistas.at(-1) !== c.marcha) vistas.push(c.marcha);
      expect(c.giro).toBeLessThanOrEqual(1);
    };
    for (let k = 0; k <= 600; k++) mudar((k / 600) * m.velMaxima, 1);
    expect(vistas).toEqual(Array.from({ length: m.motor.marchas }, (_x, i) => i + 1));
    for (let k = 600; k >= 0; k--) mudar((k / 600) * m.velMaxima, 0);
    expect(c.marcha).toBe(1);
  });

  it('não fica trocando sem parar em velocidade constante', () => {
    for (const m of MOTOS) {
      for (let v = 1; v < m.velMaxima; v += 1.5) {
        for (const gas of [0, 0.5, 1]) {
          const c = new Cambio();
          for (let k = 0; k < 200; k++) c.passo(v, m.velMaxima, m.motor, gas, DT);
          const { marcha } = c;
          for (let k = 0; k < 60; k++) c.passo(v, m.velMaxima, m.motor, gas, DT);
          expect(c.marcha).toBe(marcha);
        }
      }
    }
  });
});

describe('nota do motor', () => {
  it('desce com a cilindrada e com a marcha, e sobe com o giro', () => {
    const porTamanho = [...MOTOS].sort((a, b) => a.motor.cc - b.motor.cc).map((m) => notaDoMotor(m.motor, 0.5, 1));
    porTamanho.slice(1).forEach((n, i) => expect(n).toBeLessThanOrEqual(porTamanho[i]!));
    expect(porTamanho[0]! / porTamanho.at(-1)!).toBeGreaterThan(2);
    const { motor } = MOTOS[0];
    expect(notaDoMotor(motor, 0.5, 4)).toBeLessThan(notaDoMotor(motor, 0.5, 2));
    expect(notaDoMotor(motor, 0.9, 2)).toBeGreaterThan(notaDoMotor(motor, 0.3, 2));
  });
});
