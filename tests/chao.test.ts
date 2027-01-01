import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { DETALHES_CHAO as D } from '../src/config/chao';
import { DESENHOS, listarDetalhes } from '../src/world/chao-dados';
import { normalDeAlturas, superficieDaCalcada, superficieDoAsfalto } from '../src/world/chao-texturas';
import { criarPlanta, LARGURA_LOTES, LARGURA_QUADRA } from '../src/world/cidade-dados';

const planta = criarPlanta();
const lista = listarDetalhes(planta);

describe('detalhes do chão', () => {
  it('saem sempre iguais, e todos os desenhos são usados', () => {
    expect(listarDetalhes(planta)).toEqual(lista);
    expect(new Set(lista.map((d) => d.desenho)).size).toBe(DESENHOS.length);
    expect(lista.length).toBeGreaterThan(600);
    expect(lista.length).toBeLessThan(4000);
  });

  it('os da rua ficam no asfalto e os da calçada ficam na faixa livre', () => {
    for (const d of lista) {
      const quadra = planta.quadras.find((q) => Math.max(Math.abs(q.x - d.x), Math.abs(q.z - d.z)) < LARGURA_QUADRA / 2);
      if (d.y < C.calcada) expect(quadra, JSON.stringify(d)).toBeUndefined();
      else {
        const fora = Math.max(Math.abs(quadra!.x - d.x), Math.abs(quadra!.z - d.z));
        expect(fora).toBeGreaterThan(LARGURA_LOTES / 2 - 0.1);
      }
    }
  });

  it('não sujam a entrada dos lugares especiais', () => {
    for (const { ponto } of planta.quadras.flatMap((q) => q.locais)) {
      for (const d of lista) expect(Math.hypot(d.x - ponto.x, d.z - ponto.z)).toBeGreaterThanOrEqual(D.longeDosLocais);
    }
  });
});

describe('texturas do chão', () => {
  it('chão plano aponta para cima', () => {
    expect([...normalDeAlturas(new Float32Array(16), 4, 1).slice(0, 4)]).toEqual([127, 127, 255, 255]);
  });

  it('uma subida inclina a direção para o lado de baixo', () => {
    const rampa = Float32Array.from({ length: 64 }, (_, i) => i % 8);
    expect(normalDeAlturas(rampa, 8, 1)[(3 * 8 + 3) * 4]!).toBeLessThan(127);
  });

  it.each([['asfalto', superficieDoAsfalto], ['calçada', superficieDaCalcada]] as const)('%s tem relevo, não estoura e repete sem emenda', (_, criar) => {
    const n = 128;
    const { cor, normal } = criar(n);
    expect(cor).toHaveLength(n * n * 4);
    const media = cor.reduce((s, v, i) => (i % 4 < 3 ? s + v : s), 0) / (n * n * 3);
    expect(media).toBeGreaterThan(60);
    expect(media).toBeLessThan(215);
    expect(normal.some((v, i) => i % 4 === 0 && Math.abs(v - 127) > 15)).toBe(true);
    const salto = (a: number, b: number): number => Array.from({ length: n }, (_, y) => Math.abs(cor[(y * n + a) * 4]! - cor[(y * n + b) * 4]!)).reduce((x, y) => x + y) / n;
    const maior = Math.max(...Array.from({ length: n - 1 }, (_, x) => salto(x, x + 1)));
    expect(salto(n - 1, 0)).toBeLessThanOrEqual(maior * 1.2);
  });
});
