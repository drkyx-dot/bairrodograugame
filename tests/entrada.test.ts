import { describe, expect, it } from 'vitest';
import { TECLAS } from '../src/config/controles';
import { aplicarZonaMorta, inverterMapa } from '../src/core/entrada';
import { diferencaAngulo, misturarAngulo } from '../src/core/matematica';

describe('entrada', () => {
  it('nenhuma tecla serve a duas ações', () => {
    const todas = Object.values(TECLAS).flat();
    expect(new Set(todas).size).toBe(todas.length);
    expect(inverterMapa(TECLAS).get('Space')).toBe('puxar');
  });

  it('zona morta ignora a folga e preserva o máximo', () => {
    expect(aplicarZonaMorta(0.1, 0.05)).toEqual({ x: 0, y: 0 });
    expect(aplicarZonaMorta(0, -1).y).toBeCloseTo(-1);
    expect(Math.hypot(...Object.values(aplicarZonaMorta(1, 1)))).toBeCloseTo(1);
  });
});

describe('ângulos', () => {
  it('giram pelo caminho mais curto', () => {
    expect(diferencaAngulo(3, -3)).toBeCloseTo(Math.PI * 2 - 6);
    expect(Math.cos(misturarAngulo(Math.PI - 0.1, -Math.PI + 0.1, 0.5))).toBeCloseTo(-1);
  });
});
