import type { Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { criarCasas } from '../src/world/casas';
import { criarPlanta } from '../src/world/cidade-dados';
import { marcaDaSuperficie, SUPERFICIE, uvDaJanela } from '../src/world/fachada-material';
import { juntarQuadra } from '../src/world/juntar';
import { criarPostes } from '../src/world/mobiliario';

const planta = criarPlanta();
const quadra = planta.quadras.find((q) => q.tipo === 'casas' && q.casas.some((c) => c.telha) && q.casas.some((c) => !c.telha))!;

describe('superfície das casas', () => {
  it('a sorte da casa nunca muda o tipo da superfície', () => {
    for (const tipo of Object.values(SUPERFICIE)) for (const sorte of [0, 0.5, 0.999, 1]) expect(Math.floor(marcaDaSuperficie(tipo, sorte) + 0.02)).toBe(tipo);
  });

  it.each(['perto', 'longe'] as const)('de %s, a quadra unida guarda reboco, telha e laje, e o poste fica liso', (nivel) => {
    const grupo = criarCasas(quadra, nivel);
    grupo.add(criarPostes(quadra, nivel));
    juntarQuadra(grupo);
    const tipos = new Set<number>();
    grupo.traverse((o) => {
      const g = (o as Mesh).geometry;
      const s = g?.getAttribute('superficie');
      if (!s) return;
      expect(s.count).toBe(g.getAttribute('position').count);
      for (let i = 0; i < s.count; i++) tipos.add(Math.floor(s.getX(i) + 0.02));
    });
    for (const t of [SUPERFICIE.liso, SUPERFICIE.reboco, SUPERFICIE.telha, SUPERFICIE.laje]) expect(tipos.has(t)).toBe(true);
  });

  it('cada janela tem o seu número, e o vão continua indo de 0 a 1', () => {
    for (const qual of [1, 7, 400]) {
      const uv = uvDaJanela(qual);
      expect(uv.filter((_, i) => i % 2 === 0).map((u) => u - qual * 2)).toEqual([0, 1, 1, 0]);
    }
  });
});
