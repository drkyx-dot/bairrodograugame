import { InstancedMesh, Mesh, Vector3, type BufferGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { DESENHO } from '../src/config/motos-visual';
import { FORMAS, FORMAS_DA_RUA } from '../src/config/motos';
import { apoiosDaForma } from '../src/vehicles/garfo';
import { DesenhoMotos } from '../src/vehicles/desenho-motos';
import { MaterialMoto } from '../src/vehicles/material-moto';
import { ModeloMoto } from '../src/vehicles/modelo-moto';

const malhas = (m: ModeloMoto): Mesh[] => {
  const lista: Mesh[] = [];
  m.raiz.traverse((o) => o instanceof Mesh && o.name === 'moto' && lista.push(o));
  return lista;
};
const desenhos = (g: BufferGeometry): Set<number> => {
  const d = g.getAttribute('desenho');
  return new Set(Array.from({ length: d.count }, (_, i) => d.getZ(i)));
};

describe('superfície das motos', () => {
  it('toda moto tem pneu, farol, lanterna, painel, placa e pintura marcados', () => {
    for (const estilo of Object.keys(FORMAS) as (keyof typeof FORMAS)[]) {
      const m = new ModeloMoto({ cor: '#c8102e', roda: '#d4d9db', escape: 'original', estilo }, null);
      const todos = new Set(malhas(m).flatMap((x) => [...desenhos(x.geometry)]));
      for (const nome of ['farol', 'lanterna', 'painel', 'placa', 'pintura'] as const) expect(todos.has(DESENHO[nome]), `${estilo} ${nome}`).toBe(true);
      expect(todos.has(DESENHO.pneu) || todos.has(DESENHO.trilha), estilo).toBe(true);
      for (const x of malhas(m)) expect(Array.from(x.geometry.getAttribute('desenho').array).every(Number.isFinite), estilo).toBe(true);
    }
  });

  it('o mostrador olha para o piloto, e não para a rua', () => {
    const m = new ModeloMoto({ cor: '#c8102e', roda: '#d4d9db', escape: 'original', estilo: 'cege' }, null);
    const n = new Vector3();
    for (const { geometry: g } of malhas(m)) {
      const [d, normal] = [g.getAttribute('desenho'), g.getAttribute('normal')];
      for (let i = 0; i < d.count; i++) if (d.getZ(i) === DESENHO.painel && normal.getY(i) > 0.7) n.add(new Vector3().fromBufferAttribute(normal, i));
    }
    expect(n.normalize().z).toBeLessThan(-0.3);
  });

  it('amassar e soltar peça não perde o desenho', () => {
    const m = new ModeloMoto({ cor: '#c8102e', roda: '#d4d9db', escape: 'original', estilo: 'cege' }, null);
    m.aplicarDano({ regioes: { frente: 1, tras: 1, esquerda: 1, direita: 1 }, caidas: ['placa'] });
    for (const x of malhas(m)) expect(x.geometry.getAttribute('desenho').count).toBe(x.geometry.getAttribute('position').count);
    expect(desenhos(m.soltarPeca('placa')!.malha.geometry)).toEqual(new Set([DESENHO.placa]));
  });

  it('o painel e a luz de freio seguem a moto', () => {
    const material = new MaterialMoto([{ cor: '#fff', aspereza: 1 }]);
    const shader = { uniforms: {} as Record<string, { value: { toArray(): number[] } }>, vertexShader: '', fragmentShader: '' };
    material.onBeforeCompile(shader as never);
    material.mostrar({ velocidade: 0, giro: 0.1, freando: false });
    expect(shader.uniforms['vivo']!.value.toArray()).toEqual([0, 0.1, 0, 0]);
    material.mostrar({ velocidade: 200, giro: 2, freando: true });
    expect(shader.uniforms['vivo']!.value.toArray()).toEqual([1, 1, 1, 1]);
  });
});

describe('pilotos do trânsito', () => {
  const d = new DesenhoMotos(1);
  const achar = (nome: string): InstancedMesh => (d.grupo.children as InstancedMesh[]).find((m) => m.name === nome)!;

  it('as mãos ficam nas manoplas e acompanham o guidão', () => {
    for (const id of FORMAS_DA_RUA) {
      const g = achar(`piloto-${id}`).geometry;
      const pos = g.getAttribute('position');
      const desvio = g.morphAttributes['position']![0]!;
      for (const lado of [-1, 1]) {
        const mao = new Vector3(...apoiosDaForma(FORMAS[id]).mao(lado));
        let [perto, qual] = [Infinity, 0];
        for (let i = 0; i < pos.count; i++) {
          const longe = mao.distanceTo(new Vector3().fromBufferAttribute(pos, i));
          if (longe < perto) [perto, qual] = [longe, i];
        }
        expect(perto, `${id} ${lado}`).toBeLessThan(0.05);
        // Guidão para a direita: a mão esquerda vai para a frente, e a direita vem para trás.
        expect(Math.sign(desvio.getZ(qual)), `${id} ${lado}`).toBe(lado);
      }
    }
  });

  it('pés e quadril não se mexem com o guidão', () => {
    const g = achar('piloto-cege').geometry;
    const [pos, desvio] = [g.getAttribute('position'), g.morphAttributes['position']![0]!];
    for (let i = 0; i < pos.count; i++) if (pos.getY(i) < 0.7) expect(Math.abs(desvio.getZ(i))).toBeLessThan(1e-4);
  });
});
