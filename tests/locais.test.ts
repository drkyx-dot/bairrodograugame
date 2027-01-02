import { Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CIDADE } from '../src/config/cidade';
import { medidasDoLocal } from '../src/config/locais';
import { criarPlanta, MOVEIS, type Local } from '../src/world/cidade-dados';
import { criarLocais, MarcadorLocal } from '../src/world/locais';
import type { Nivel } from '../src/world/nivel';

const { quadras } = criarPlanta();
const comLocal = quadras.filter((q) => q.locais.length > 0);

/** Malhas de um local e os vértices no espaço dele (y a partir da calçada). */
function abrir(tipo: string, nivel: Nivel): { malhas: Mesh[]; vertices: Map<string, Vector3[]>; local: Local } {
  const quadra = comLocal.find((q) => q.locais[0]?.tipo === tipo)!;
  const grupo = criarLocais(quadra, nivel).children[0]!;
  const malhas = grupo.children as Mesh[];
  const vertices = new Map(malhas.map((m) => {
    const pos = m.geometry.getAttribute('position');
    const i = m.geometry.index;
    const n = i ? i.count : pos.count;
    return [m.name, Array.from({ length: n }, (_, k) => new Vector3().fromBufferAttribute(pos, i ? i.getX(k) : k))];
  }));
  return { malhas, vertices, local: quadra.locais[0]! };
}

describe.each(['qg', 'desmanche', 'oficina', 'delegacia', 'autoescola', 'casa'] as const)('local: %s', (tipo) => {
  const LOCAIS = medidasDoLocal(tipo);

  it('respeita os limites de desenhos e triângulos', () => {
    const perto = abrir(tipo, 'perto');
    // De dia; a luz da noite repete os triângulos do salão.
    const triangulos = [...perto.vertices].reduce((s, [nome, v]) => s + (nome === 'noite' ? 0 : v.length / 3), 0);
    // De noite entram mais dois desenhos: a luz das lâmpadas sobre o salão e sobre o piso.
    const noite = perto.malhas.filter((m) => m.name === 'noite');
    expect(noite).toHaveLength(2);
    expect(perto.malhas.length - noite.length).toBeLessThanOrEqual(5);
    expect(triangulos).toBeLessThan(14000);
    expect(triangulos).toBeGreaterThan(2000);
    const longe = abrir(tipo, 'longe');
    expect(longe.malhas).toHaveLength(1);
    expect(longe.vertices.get('longe')!.length / 3).toBeLessThan(300);
  });

  it('não tem números inválidos e cabe no lote', () => {
    for (const nivel of ['perto', 'longe'] as const) {
      for (const v of [...abrir(tipo, nivel).vertices.values()].flat()) {
        expect(Number.isFinite(v.x + v.y + v.z)).toBe(true);
        // A vaga da moto da casa vai pela calçada até a rua, rente ao chão.
        const frente = tipo === 'casa' && v.y < 0.05 ? 3.6 : 0.5;
        if (Math.abs(v.x) > LOCAIS.larg / 2 + 0.3 || v.z < -LOCAIS.prof / 2 - 0.5 || v.z > LOCAIS.prof / 2 + frente) throw new Error(`fora: ${v.toArray()}`);
      }
    }
  });

  it('deixa livre o caminho da entrada até o ponto de uso', () => {
    const { vertices, local } = abrir(tipo, 'perto');
    const ate = tipo === 'qg' || tipo === 'delegacia' || tipo === 'autoescola' ? -1.6 : 0;
    for (const [nome, v] of vertices) {
      for (let i = 0; i < v.length; i += 3) {
        const t = [v[i]!, v[i + 1]!, v[i + 2]!];
        const min = (k: 'x' | 'y' | 'z'): number => Math.min(...t.map((p) => p[k]));
        const max = (k: 'x' | 'y' | 'z'): number => Math.max(...t.map((p) => p[k]));
        const dentro = max('x') > -local.entrada / 2 + 0.1 && min('x') < local.entrada / 2 - 0.1 && max('z') > ate && max('y') > 0.12 && min('y') < 2.7;
        if (dentro) throw new Error(`${nome} no caminho: ${t.map((p) => p.toArray().map((n) => n.toFixed(2))).join(' | ')}`);
      }
    }
  });

  it('tem quina visível em cada quina de parede, entrada, teto e móvel sólido', () => {
    const { vertices, local } = abrir(tipo, 'perto');
    const todos = [...vertices.values()].flat();
    const quinas: [number, number, number][] = [];
    for (const s of [-1, 1]) {
      for (const x of [LOCAIS.larg / 2, local.entrada / 2]) quinas.push([s * x, 0, LOCAIS.prof / 2], [s * x, LOCAIS.alt, LOCAIS.prof / 2]);
      quinas.push([(s * LOCAIS.larg) / 2, 0, -LOCAIS.prof / 2], [(s * LOCAIS.larg) / 2, LOCAIS.alt + 0.25, -LOCAIS.prof / 2]);
      for (const m of MOVEIS[local.tipo]) for (const z of [-1, 1]) quinas.push([m.x + (s * m.larg) / 2, m.y + m.alt, m.z + (z * m.prof) / 2]);
    }
    for (const [x, y, z] of quinas) {
      const perto = todos.some((v) => Math.hypot(v.x - x, v.y - y, v.z - z) < 0.02);
      if (!perto) throw new Error(`sem quina em ${x}, ${y}, ${z}`);
    }
  });

  it('fora dos móveis sólidos, nada alto longe das paredes', () => {
    const { vertices, local } = abrir(tipo, 'perto');
    const folga = 2.1;
    for (const v of [...vertices.values()].flat()) {
      if (v.y < 0.12 || v.y > 2.7) continue;
      const parede = Math.min(LOCAIS.larg / 2 - Math.abs(v.x), LOCAIS.prof / 2 - Math.abs(v.z)) < folga + LOCAIS.parede;
      const movel = MOVEIS[local.tipo].some((m) =>
        Math.abs(v.x - m.x) <= m.larg / 2 + 0.01 && Math.abs(v.z - m.z) <= m.prof / 2 + 0.01);
      if (!parede && !movel) throw new Error(`solto: ${v.toArray()}`);
    }
  });

  it('fica no lugar da planta', () => {
    const quadra = comLocal.find((q) => q.locais[0]?.tipo === tipo)!;
    const g = criarLocais(quadra, 'perto').children[0]!;
    expect(g.position.x + quadra.x).toBeCloseTo(quadra.locais[0]!.x);
    expect(g.position.y).toBe(CIDADE.calcada);
  });
});

describe('marcador e quadras comuns', () => {
  it('quadra sem local devolve grupo vazio', () => {
    expect(criarLocais(quadras.find((q) => q.locais.length === 0)!, 'perto').children).toHaveLength(0);
  });

  it('o marcador aparece no ponto e some com null', () => {
    const m = new MarcadorLocal('#17a7a0');
    expect(m.grupo.visible).toBe(false);
    m.atualizar({ x: 3, y: 0.15, z: 4 }, 0.1);
    expect(m.grupo.visible).toBe(true);
    expect(m.grupo.position.x).toBe(3);
    m.atualizar(null, 0.1);
    expect(m.grupo.visible).toBe(false);
  });
});
