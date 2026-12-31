import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CEU, MOMENTOS } from '../src/config/clima';
import { mapaDeNuvens } from '../src/world/ruido-nuvens';

describe('nuvens', () => {
  const n = 64;
  const mapa = mapaDeNuvens(n);

  it('usa toda a faixa e sai sempre igual', () => {
    expect(Math.min(...mapa)).toBe(0);
    expect(Math.max(...mapa)).toBe(255);
    expect(mapaDeNuvens(n)).toEqual(mapa);
  });

  it('se repete sem emenda: a borda muda tanto quanto o meio', () => {
    const salto = (coluna: number): number => {
      let soma = 0;
      for (let y = 0; y < n; y++) {
        soma += Math.abs(mapa[y * n + coluna]! - mapa[y * n + ((coluna + 1) % n)]!);
        soma += Math.abs(mapa[coluna * n + y]! - mapa[((coluna + 1) % n) * n + y]!);
      }
      return soma;
    };
    const meio = Math.max(...Array.from({ length: n - 1 }, (_, c) => salto(c)));
    expect(salto(n - 1)).toBeLessThanOrEqual(meio);
  });

  it('céu limpo tem nuvem e tem azul; céu fechado quase não tem azul', () => {
    const cobertos = (corte: number): number => mapa.filter((v) => v / 255 > corte).length / mapa.length;
    expect(cobertos(CEU.corteLimpo)).toBeGreaterThan(0.1);
    expect(cobertos(CEU.corteLimpo)).toBeLessThan(0.7);
    expect(cobertos(CEU.corteFechado)).toBeGreaterThan(0.95);
  });
});

it('a imagem nunca fica muito mais clara ou escura de uma hora para outra', () => {
  for (const m of MOMENTOS) {
    expect(m.exposicao).toBeGreaterThan(0.8);
    expect(m.exposicao).toBeLessThan(1.3);
  }
});

it('o Three.js instalado ainda tem a peça que deixa o reflexo leve', () => {
  const fonte = readFileSync('node_modules/three/src/extras/PMREMGenerator.js', 'utf8');
  expect(fonte).toContain('#define GGX_SAMPLES ${ GGX_SAMPLES }u');
  expect(fonte).toContain('this._ggxMaterial = _getGGXMaterial()');
  expect(fonte).toContain('this._cubeMapGenerator.render( pmremTarget, lod, this._ggxMaterial )');
  expect(fonte).toContain('this._cubeMapGenerator.render( pmremTarget, lod, this._integrationMaterial )');
});
