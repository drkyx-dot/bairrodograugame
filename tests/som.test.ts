import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { RONCO_GRAVADO, RONCOS, type Ronco } from '../src/config/ajustes';
import { MOTOS } from '../src/config/economia';
import { fogoDoMotor, misturaDoRonco } from '../src/core/ronco-gravado';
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

describe.each(Object.keys(RONCOS) as Ronco[])('ronco gravado: %s', (qual) => {
  const banco = RONCOS[qual];
  it('vai da marcha lenta ao corte, sempre subindo', () => {
    const rpm = (giro: number): number => fogoDoMotor(qual, giro) * 60 * banco.voltas;
    expect(rpm(RONCO_GRAVADO.giroLento)).toBeCloseTo(banco.rpmLento);
    expect(rpm(1)).toBeCloseTo(banco.rpmMaximo);
    for (let g = 0.1; g < 0.99; g += 0.01) expect(rpm(g + 0.01)).toBeGreaterThan(rpm(g));
  });

  it('nunca fica mudo nem muda de volume entre uma gravação e outra, e não distorce demais o tom', () => {
    for (let g = 0; g <= 1; g += 0.005) {
      const fogo = fogoDoMotor(qual, g);
      const partes = misturaDoRonco(qual, fogo);
      expect(partes.reduce((s, p) => s + p * p, 0)).toBeCloseTo(1);
      partes.forEach((p, i) => {
        const ritmo = fogo / banco.gravacoes[i]!.fogo;
        if (p > 0.71) expect(Math.max(ritmo, 1 / ritmo)).toBeLessThan(1.4);
      });
    }
  });

  it('os arquivos existem', () => {
    for (const g of banco.gravacoes) expect(existsSync(`public/assets/sons/${g.arquivo}`)).toBe(true);
  });
});

it('cada moto usa a gravação do seu tipo de motor; as de dois cilindros em linha seguem com o som por código', () => {
  const esperado = (m: (typeof MOTOS)[number]): Ronco | undefined => (m.id === 'ges' ? 'boxer' : m.motor.cilindros === 1 ? 'mono' : m.motor.cilindros === 4 ? 'quatro' : undefined);
  for (const m of MOTOS) expect(m.motor.ronco, m.id).toBe(esperado(m));
});
