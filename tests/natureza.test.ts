import { Box3, InstancedMesh, Matrix4, Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { CIDADE } from '../src/config/cidade';
import { PRACA_MOVEIS } from '../src/config/natureza';
import { criarArredores } from '../src/world/arredores';
import { CAMPO, criarPlanta, LADO, type Quadra } from '../src/world/cidade-dados';
import { criarCampo, criarPostes, criarPraca } from '../src/world/mobiliario';
import { criarArvores } from '../src/world/natureza';
import { descartar } from '../src/world/nivel';

const { quadras } = criarPlanta();
const primeira = (tipo: string): Quadra => quadras.find((q) => q.tipo === tipo)!;
const malhas = (o: Object3D): Mesh[] => {
  const lista: Mesh[] = [];
  o.traverse((m) => m instanceof Mesh && lista.push(m));
  return lista;
};
const triangulos = (o: Object3D): number =>
  malhas(o).reduce((s, m) => {
    const g = m.geometry;
    return s + ((g.index?.count ?? g.getAttribute('position').count) / 3) * (m instanceof InstancedMesh ? m.count : 1);
  }, 0);
const limites = (o: Object3D): Box3 => {
  o.updateMatrixWorld(true);
  return new Box3().setFromObject(o);
};
const conferir = (o: Object3D): void => {
  for (const m of malhas(o)) {
    for (const nome of ['position', 'normal'] as const) {
      expect(m.geometry.getAttribute(nome).array.every(Number.isFinite), `${m.name}.${nome}`).toBe(true);
    }
    if (m instanceof InstancedMesh) expect(m.instanceMatrix.array.every(Number.isFinite), m.name).toBe(true);
  }
};
const instancias = (o: Object3D, nome: string): { x: number; z: number }[] => {
  const im = malhas(o).find((m) => m.name === nome) as InstancedMesh;
  return Array.from({ length: im.count }, (_, i) => {
    const m = new Matrix4();
    im.getMatrixAt(i, m);
    const p = new Vector3().setFromMatrixPosition(m);
    return { x: p.x, z: p.z };
  });
};

describe('árvores e postes', () => {
  it('ficam dentro da quadra, exatamente sobre os colisores', () => {
    for (const q of quadras) {
      const arvores = criarArvores(q, 'perto');
      conferir(arvores);
      const caixa = limites(arvores);
      expect(Math.max(-caixa.min.x, caixa.max.x, -caixa.min.z, caixa.max.z)).toBeLessThan(CIDADE.passo / 2);
      const colisor = (p: { x: number; z: number }): boolean =>
        q.colisores.some((c) => Math.hypot(c.x - q.x - p.x, c.z - q.z - p.z) < 1e-3);
      for (const especie of new Set(q.arvores.map((a) => a.especie))) {
        expect(instancias(arvores, especie).every(colisor)).toBe(true);
      }
      expect(instancias(criarPostes(q, 'perto'), 'poste').every(colisor)).toBe(true);
    }
  });

  it('são leves', () => {
    for (const q of quadras) {
      expect(malhas(criarArvores(q, 'perto')).length).toBeLessThanOrEqual(4);
      expect(malhas(criarPostes(q, 'perto')).length).toBeLessThanOrEqual(3);
      expect(malhas(criarPostes(q, 'longe'))).toHaveLength(1);
      expect(triangulos(criarArvores(q, 'longe'))).toBeLessThan(triangulos(criarArvores(q, 'perto')) / 5);
    }
  });

  it('os fios terminam no próximo poste, com barriga', () => {
    const fios = malhas(criarPostes(quadras[0]!, 'perto')).find((m) => m.name === 'fios')!;
    fios.geometry.computeBoundingBox();
    const { min, max } = fios.geometry.boundingBox!;
    expect(min.z).toBeCloseTo(0, 1);
    expect(max.z).toBeCloseTo(CIDADE.entrePostes, 1);
    // Alto o bastante para ninguém bater a cabeça.
    expect(min.y).toBeGreaterThan(4.5);
  });

  it('as geometrias são reaproveitadas e sobrevivem ao descarte', () => {
    const [a, b] = quadras.filter((q) => q.tipo === 'casas').slice(0, 2).map((q) => criarArvores(q, 'perto'));
    const comum = (o: Object3D) => malhas(o).find((m) => m.name === 'comum')!.geometry;
    expect(comum(a!)).toBe(comum(b!));
    let apagou = false;
    comum(a!).addEventListener('dispose', () => (apagou = true));
    descartar(a!);
    expect(apagou).toBe(false);
  });
});

describe('campinho e praça', () => {
  it.each(['perto', 'longe'] as const)('cabem na quadra e são leves (%s)', (nivel) => {
    for (const grupo of [criarCampo(primeira('campo'), nivel), criarPraca(primeira('praca'), nivel)]) {
      conferir(grupo);
      const c = limites(grupo);
      expect(Math.max(-c.min.x, c.max.x, -c.min.z, c.max.z)).toBeLessThanOrEqual(CIDADE.passo / 2 - CIDADE.meiaRua);
      expect(c.min.y).toBeGreaterThanOrEqual(CIDADE.calcada - 0.01);
      expect(malhas(grupo).length).toBeLessThanOrEqual(3);
      expect(triangulos(grupo)).toBeLessThan(nivel === 'perto' ? 25000 : 1200);
    }
  });

  it('as arquibancadas têm o tamanho dos colisores', () => {
    const c = limites(malhas(criarCampo(primeira('campo'), 'longe')).find((m) => m.name === 'campo')!);
    expect(c.max.z).toBeCloseTo(CAMPO.arquibancada + CAMPO.degraus * CAMPO.degrauProf, 3);
  });

  it('o que não tem colisor é baixo', () => {
    expect(PRACA_MOVEIS.bancoAltura).toBeLessThan(0.5);
  });
});

describe('arredores', () => {
  const arredores = criarArredores();
  it('usa no máximo 9 desenhos (as casinhas em 4 blocos), sem sombra, e nada inválido', () => {
    expect(malhas(arredores).length).toBeLessThanOrEqual(9);
    expect(malhas(arredores).every((m) => !m.castShadow)).toBe(true);
    conferir(arredores);
    expect(triangulos(arredores)).toBeLessThan(120000);
  });

  it('nenhum triângulo do terreno, morro ou árvore entra no bairro', () => {
    for (const nome of ['comum', 'palmeira', 'casinhas']) {
      const invasoras = instancias(arredores, nome).filter((p) => p.x > -8 && p.x < LADO + 8 && p.z > -8 && p.z < LADO + 8);
      expect(invasoras).toEqual([]);
    }
    for (const nome of ['terreno', 'morros']) {
      const g = malhas(arredores).find((m) => m.name === nome)!.geometry;
      const pos = g.getAttribute('position');
      const indice = g.index!;
      let invadiu = 0;
      for (let t = 0; t < indice.count; t += 3) {
        const v = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(pos, indice.getX(t + k)));
        const c = v[0]!.clone().add(v[1]!).add(v[2]!).divideScalar(3);
        if (c.x > -6 && c.x < LADO + 6 && c.z > -6 && c.z < LADO + 6) invadiu++;
      }
      expect(invadiu, nome).toBe(0);
    }
  });
});
