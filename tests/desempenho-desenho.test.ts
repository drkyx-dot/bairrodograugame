import {
  BoxGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3, type BufferGeometry, type Object3D,
} from 'three';
import { describe, expect, it } from 'vitest';
import { ModeloPersonagem } from '../src/player/modelo';
import { criarCasas } from '../src/world/casas';
import { criarPlanta } from '../src/world/cidade-dados';
import { CarregadorQuadras } from '../src/world/carregador';
import { juntarQuadra } from '../src/world/juntar';
import { criarPostes } from '../src/world/mobiliario';
import { criarArvores } from '../src/world/natureza';
import { compartilhar, congelar, descartar } from '../src/world/nivel';
import { MaterialPaleta } from '../src/world/paleta';
import { guardarVista, podeAparecer } from '../src/world/visao';

const planta = criarPlanta();
const quadra = planta.quadras.find((q) => q.tipo === 'casas' && q.postes.length > 1)!;
const malhas = (o: Object3D): Mesh[] => {
  const lista: Mesh[] = [];
  o.traverse((m) => m instanceof Mesh && lista.push(m));
  return lista;
};
/** Tudo o que decide a cor de cada vértice, já no lugar final, em ordem que não depende de como foi juntado. */
function pontos(o: Object3D, tipos: (m: Mesh) => boolean): string[] {
  o.updateMatrixWorld(true);
  const saida: string[] = [];
  const v = new Vector3();
  for (const m of malhas(o).filter(tipos)) {
    const g = m.geometry as BufferGeometry;
    const pos = g.getAttribute('position');
    const normal = g.getAttribute('normal');
    const cor = g.getAttribute('color');
    const aspereza = g.getAttribute('aspereza');
    const n = g.index?.count ?? pos.count;
    const copias = m instanceof InstancedMesh ? m.count : 1;
    for (let k = 0; k < copias; k++) {
      const lugar = m.matrixWorld.clone();
      if (m instanceof InstancedMesh) {
        const i = new Matrix4();
        m.getMatrixAt(k, i);
        lugar.multiply(i);
      }
      for (let i = 0; i < n; i++) {
        const j = g.index ? g.index.getX(i) : i;
        const p = v.fromBufferAttribute(pos, j).applyMatrix4(lugar).toArray();
        const d = v.fromBufferAttribute(normal, j).transformDirection(lugar).toArray();
        const material = m.material as MeshStandardMaterial;
        const a = aspereza ? aspereza.getX(j) : material.roughness;
        const cores = [cor.getX(j), cor.getY(j), cor.getZ(j)];
        saida.push([...p, ...d, ...cores, a].map((x) => (Math.round(x * 500) / 500 + 0).toFixed(3)).join());
      }
    }
  }
  return saida.sort();
}

describe('juntar a quadra', () => {
  it.each(['perto', 'longe'] as const)('de %s, dá menos desenhos com os mesmos triângulos, cores e asperezas', (nivel) => {
    const montar = (): Group => new Group().add(criarCasas(quadra, nivel), criarPostes(quadra, nivel), criarArvores(quadra, nivel));
    const antes = montar();
    const depois = montar();
    juntarQuadra(depois);
    expect(malhas(depois).length).toBeLessThan(malhas(antes).length);
    const [a, b] = [pontos(antes, () => true), pontos(depois, () => true)];
    expect(b.length).toBe(a.length);
    // Um ou outro vértice pode cair do outro lado do arredondamento.
    const iguais = new Set(a);
    expect(b.filter((p) => !iguais.has(p)).length).toBeLessThan(b.length * 0.02);
  });

  it('não mistura quem faz sombra com quem não faz e apaga só o que não é compartilhado', () => {
    const material = new MeshStandardMaterial({ vertexColors: true });
    const caixa = (sombra: boolean): Mesh => {
      const g = new BoxGeometry();
      g.setAttribute('color', g.getAttribute('normal').clone());
      const m = new Mesh(g, material);
      m.castShadow = sombra;
      return m;
    };
    const [a, b, c, d] = [caixa(true), caixa(true), caixa(false), caixa(false)];
    compartilhar(a.geometry);
    const apagadas: Mesh[] = [];
    for (const m of [a, b, c, d]) m.geometry.addEventListener('dispose', () => apagadas.push(m));
    const grupo = new Group().add(a, b, c, d);
    juntarQuadra(grupo);
    expect(malhas(grupo).map((m) => m.castShadow).sort()).toEqual([false, true]);
    expect(apagadas).toEqual([b, c, d]);
  });
});

describe('bonecos', () => {
  it('dividem as geometrias, cada um com a sua paleta, e o corpo é uma malha só', () => {
    const [a, b] = [new ModeloPersonagem({ camisa: '#ff0000' }), new ModeloPersonagem({ camisa: '#0000ff', perna: '#111111' })];
    const [ma, mb] = [malhas(a.raiz), malhas(b.raiz)];
    expect(ma.length).toBeLessThanOrEqual(3);
    expect(ma.map((m) => m.geometry)).toEqual(mb.map((m) => m.geometry));
    // Um material para o corpo, que dobra, e outro para o chapéu e o capacete, que são duros.
    expect(new Set(ma.map((m) => m.material)).size).toBe(2);
    expect(ma[0]!.material).toBeInstanceOf(MaterialPaleta);
    expect(ma[0]!.material).not.toBe(mb[0]!.material);
    const apagou = new Set<string>();
    for (const m of ma) m.geometry.addEventListener('dispose', () => apagou.add('geometria'));
    for (const m of ma) (m.material as MeshStandardMaterial).addEventListener('dispose', () => apagou.add(`material ${m.name}`));
    a.descartar();
    expect([...apagou].sort()).toEqual(['material corpo', 'material corpo-bone', 'material corpo-capacete']);
    descartar(b.raiz);
  });
});

describe('objetos parados e fora da vista', () => {
  it('o congelado fica no lugar certo e não é mais recalculado', () => {
    const pai = new Group();
    pai.position.x = 5;
    const filho = new Mesh();
    filho.position.y = 2;
    pai.add(new Group().add(filho));
    congelar(pai);
    expect(new Vector3().setFromMatrixPosition(filho.matrixWorld).toArray()).toEqual([5, 2, 0]);
    pai.position.x = 9;
    new Group().add(pai).updateMatrixWorld(true);
    expect(filho.matrixWorld.elements[12]).toBe(5);
  });

  it('veículo atrás da câmera não aparece, na frente e colado nela aparece', () => {
    expect(podeAparecer({ x: 0, y: 0, z: 500 }, 1)).toBe(true);
    const camera = new PerspectiveCamera(60, 1.7, 0.1, 900);
    camera.position.set(0, 2, 0);
    camera.updateMatrixWorld();
    guardarVista(camera);
    expect(podeAparecer({ x: 0, y: 0, z: -50 }, 5)).toBe(true);
    expect(podeAparecer({ x: 0, y: 0, z: 50 }, 5)).toBe(false);
    expect(podeAparecer({ x: 0, y: 0, z: 4 }, 5)).toBe(true);
  });
});

describe('orçamento da obra', () => {
  const lenta = (ms: number) => (): Object3D => {
    const fim = performance.now() + ms;
    while (performance.now() < fim);
    return new Mesh();
  };
  const raios = { raioPerto: 80, raioLonge: 200 };
  it('partes demoradas saem uma por quadro; as rápidas, várias, até o limite', () => {
    let feitas = 0;
    const contar = (ms: number) => () => Array.from({ length: 12 }, () => () => {
      feitas++;
      return lenta(ms)();
    });
    new CarregadorQuadras(planta.quadras, contar(3)).atualizar(32, 32, raios, 6, 1.5);
    expect(feitas).toBe(1);
    feitas = 0;
    new CarregadorQuadras(planta.quadras, contar(0)).atualizar(32, 32, raios, 6, 50);
    expect(feitas).toBe(6);
  });

  it('o acabamento conta como uma parte e vem antes de a quadra aparecer', () => {
    const acabadas: number[] = [];
    const c = new CarregadorQuadras(planta.quadras, () => [() => new Mesh(), () => new Mesh()], function* (g) {
      acabadas.push(g.children.length);
      yield;
    });
    c.atualizar(32, 32, raios, 2);
    expect([acabadas.length, c.contar().perto]).toEqual([0, 0]);
    // O acabamento também é dividido: no meio dele a quadra ainda não aparece.
    c.atualizar(32, 32, raios, 1);
    expect([acabadas, c.contar().perto]).toEqual([[2], 0]);
    c.atualizar(32, 32, raios, 1);
    expect([acabadas, c.contar().perto]).toEqual([[2], 1]);
  });
});
