import { describe, expect, it } from 'vitest';
import { PassoFixo } from '../src/core/loop';

const contar = (fps: number, segundos: number): number => {
  const loop = new PassoFixo();
  let passos = 0;
  for (let i = 0; i < fps * segundos; i++) loop.avancar(1 / fps, () => passos++);
  return passos;
};

describe('passo fixo', () => {
  it.each([30, 60, 75, 144, 240])('a %i FPS roda 60 passos por segundo', (fps) => {
    expect(Math.abs(contar(fps, 10) - 600)).toBeLessThanOrEqual(1);
  });

  it('descarta o excesso de um quadro muito longo', () => {
    let passos = 0;
    new PassoFixo().avancar(5, () => passos++);
    expect(passos).toBe(6);
  });

  it('devolve a fração do passo que sobrou', () => {
    expect(new PassoFixo(0.1, 1).avancar(0.25, () => undefined)).toBeCloseTo(0.5);
  });
});
