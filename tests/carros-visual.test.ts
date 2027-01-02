import { InstancedMesh, type BufferGeometry, type Mesh } from 'three';
import { describe, expect, it } from 'vitest';
import { CARROS } from '../src/config/carros';
import { CARRO_VISUAL as V, FEITIO, VIDRO_ATE } from '../src/config/carros-visual';
import { chapasDe, type Carroceria } from '../src/vehicles/carros-amassados';
import { DesenhoCarros } from '../src/vehicles/desenho-carros';
import { moldar } from '../src/vehicles/molde-carro';

const desenho = new DesenhoCarros(1);
const malha = (nome: string): InstancedMesh => desenho.grupo.children.find((o): o is InstancedMesh => o instanceof InstancedMesh && o.name === nome)!;

describe('molde da lataria', () => {
  const f = CARROS[0]!;
  const c = { cintura: 0.9, capoDe: 0.8 };
  it('é igual dos dois lados e mais largo na altura da barriga', () => {
    for (const [y, z] of [[0.3, 1.5], [0.7, -1.7], [0.88, 0]] as const) {
      const [a, b] = [moldar([0.8, y, z], f, c), moldar([-0.8, y, z], f, c)];
      expect(a[0]).toBeCloseTo(-b[0]);
      expect(a[1]).toBeCloseTo(b[1]);
      expect(a[2]).toBeCloseTo(b[2]);
      expect(a[0]).toBeLessThanOrEqual(moldar([0.8, V.barriga, 0], f, c)[0]);
    }
  });

  it('o meio do bico fica no lugar, e os cantos recuam', () => {
    const ponta = f.comp / 2;
    expect(moldar([0, 0.5, ponta], f, c)[2]).toBeCloseTo(ponta);
    expect(moldar([f.larg / 2, 0.5, ponta], f, c)[2]).toBeLessThan(ponta - 0.08);
  });
});

describe('peças do carro', () => {
  it.each(CARROS.map((c) => c.forma))('%s: normais inteiras, e cada peça diz do que é feita', (forma) => {
    for (const nome of [`lataria-${forma}`, `detalhes-${forma}`]) {
      const n = malha(nome).geometry.getAttribute('normal');
      for (let i = 0; i < n.count; i++) expect(Math.hypot(n.getX(i), n.getY(i), n.getZ(i))).toBeCloseTo(1, 1);
    }
    const cor = malha(`detalhes-${forma}`).geometry.getAttribute('color');
    const vistos = new Set<number>();
    for (let i = 0; i < cor.count; i++) vistos.add(Math.round(cor.getW(i) * 100) / 100);
    const feitios = Object.values(FEITIO) as number[];
    expect([...vistos].filter((v) => !feitios.includes(v))).toEqual([]);
    for (const essencial of ['vidro', 'farol', 'lente', 'placa'] as const) expect(vistos.has(FEITIO[essencial])).toBe(true);
  });

  it('o vidro vem depois do que é opaco, para deixar ver os bancos', () => {
    const cor = malha('detalhes-hatch').geometry.getAttribute('color');
    let vidro = false;
    for (let i = 0; i < cor.count; i++) {
      if (cor.getW(i) < VIDRO_ATE) vidro = true;
      else expect(vidro).toBe(false);
    }
    expect(vidro).toBe(true);
  });

  it('na qualidade de celular a lataria tem menos da metade das faces', () => {
    for (const { forma } of CARROS) {
      const m: Mesh = malha(`lataria-${forma}`);
      const modelo = m.userData['modelo'] as (leve: boolean) => BufferGeometry;
      expect(modelo(true).getAttribute('position').count).toBeLessThan(modelo(false).getAttribute('position').count / 2);
    }
  });

  it('dividir a chapa para amassar não muda a curva de quem ainda está inteiro', () => {
    const g = malha('lataria-seda').geometry;
    const tipo = { lataria: g, detalhes: malha('detalhes-seda').geometry, naLataria: [], nosDetalhes: [], capo: { y: 0, z: 0 } } satisfies Carroceria;
    const { pos, normais } = chapasDe(tipo).lataria;
    // O primeiro canto do primeiro triângulo é o mesmo nas duas.
    expect(Array.from(pos.slice(0, 3))).toEqual(Array.from(g.getAttribute('position').array.slice(0, 3)));
    for (let k = 0; k < 3; k++) expect(normais[k]).toBeCloseTo(g.getAttribute('normal').array[k]!, 4);
    for (let i = 0; i < normais.length; i += 3) expect(Math.hypot(normais[i]!, normais[i + 1]!, normais[i + 2]!)).toBeCloseTo(1, 2);
  });
});
