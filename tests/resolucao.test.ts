import { describe, expect, it } from 'vitest';
import { RESOLUCAO as R } from '../src/config/qualidade';
import { ResolucaoAdaptavel } from '../src/world/resolucao';

/** Roda alguns segundos em um computador cujo quadro dura `quadro(escala)` segundos. Devolve quantas vezes mudou. */
function rodar(r: ResolucaoAdaptavel, segundos: number, quadro: (escala: number) => number): number {
  let mudou = 0;
  for (let t = 0; t < segundos; ) {
    const dt = quadro(r.escala);
    t += dt;
    if (r.passo(dt)) mudou++;
  }
  return mudou;
}
/** Placa de vídeo que leva `ms` na resolução cheia, presa aos 60 Hz da tela. */
const placa = (ms: number) => (e: number): number => Math.max(1 / 60, (ms / 1000) * e * e);

/** Menor escala de fábrica. */
const MINIMA = 0.7;

describe('resolução adaptável', () => {
  it('com o jogo a 60 FPS, nunca mexe', () => {
    const r = new ResolucaoAdaptavel();
    expect(rodar(r, 300, placa(12))).toBe(0);
    expect(r.escala).toBe(1);
  });

  it('baixa aos poucos até ficar bom, e não passa do necessário', () => {
    const r = new ResolucaoAdaptavel();
    rodar(r, R.esperaParaBaixar + 0.6, placa(24));
    expect(r.escala).toBeCloseTo(1 - R.passo);
    rodar(r, 5, placa(24));
    expect(placa(24)(r.escala)).toBeLessThanOrEqual(R.quadroLento);
    expect(r.escala).toBeGreaterThan(MINIMA);
  });

  it('nunca sai dos limites', () => {
    const r = new ResolucaoAdaptavel();
    for (let i = 0; i < 40; i++) {
      rodar(r, 3, placa(i % 2 ? 90 : 5));
      expect(r.escala).toBeGreaterThanOrEqual(MINIMA);
      expect(r.escala).toBeLessThanOrEqual(1);
    }
  });

  it('devolve a nitidez quando volta a sobrar tempo', () => {
    const r = new ResolucaoAdaptavel();
    rodar(r, 10, placa(40));
    expect(r.escala).toBe(MINIMA);
    rodar(r, 60, placa(8));
    expect(r.escala).toBe(1);
  });

  it('não fica oscilando: cada tentativa errada de subir espera o dobro', () => {
    const r = new ResolucaoAdaptavel();
    // Bom em 0,8 e lento em 0,9: a dúvida nunca acaba.
    const lento = placa(25.5);
    rodar(r, 10, lento);
    expect(rodar(r, 60, lento)).toBeGreaterThan(0);
    rodar(r, 300, lento);
    expect(rodar(r, 600, lento)).toBeLessThanOrEqual(12);
  });

  it('se o processador é o gargalo, volta à nitidez cheia em vez de borrar à toa', () => {
    const r = new ResolucaoAdaptavel();
    let abaixo = 0;
    rodar(r, 600, (e) => {
      if (e < 1) abaixo += 0.04;
      return 0.04;
    });
    expect(abaixo).toBeLessThan(600 * 0.1);
  });

  it('travadas isoladas não contam', () => {
    const r = new ResolucaoAdaptavel();
    let k = 0;
    expect(rodar(r, 120, () => (++k % 120 === 0 ? 0.6 : 1 / 60))).toBe(0);
  });
});
