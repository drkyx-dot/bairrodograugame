import {
  BufferAttribute, BufferGeometry, DoubleSide, InstancedMesh, Matrix3, Matrix4, Mesh, MeshStandardMaterial, Vector3,
  type Material, type Object3D, type WebGLProgramParametersWithUniforms,
} from 'three';
import { donosDe, marcarPedacos, type PedacoDeMalha } from './esconder';
import { MATERIAL_CORES_INSTANCIADO, MATERIAL_FOLHAS } from './natureza';
import { compartilhar } from './nivel';

interface Pedaco {
  malha: Mesh;
  /** Um lugar por cópia: malhas instanciadas viram cópias de verdade. */
  lugares: Matrix4[];
}

/**
 * Para peças foscas que só diferem na aspereza: ela vem de cada vértice (atributo `aspereza`), e assim casas,
 * postes e folhas cabem no mesmo desenho.
 */
class MaterialFosco extends MeshStandardMaterial {
  override onBeforeCompile(shader: WebGLProgramParametersWithUniforms): void {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aspereza;\nvarying float vAspereza;')
      .replace('#include <color_vertex>', '#include <color_vertex>\nvAspereza = aspereza;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAspereza;')
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vAspereza;');
  }

  override customProgramCacheKey(): string {
    return 'fosco';
  }
}
const FOSCO = compartilhar(new MaterialFosco({ vertexColors: true, roughness: 1 }));
const FOSCO_DOIS_LADOS = compartilhar(new MaterialFosco({ vertexColors: true, roughness: 1, side: DoubleSide }));

/** Só tem cor por vértice e aspereza? Então cabe no material fosco. */
const ehFosco = (m: MeshStandardMaterial): boolean =>
  m.isMeshStandardMaterial && m.vertexColors && !m.map && !m.transparent && !m.polygonOffset && m.metalness === 0 &&
  m.emissive.getHex() === 0 && m.color.getHex() === 0xffffff;

/** Malhas instanciadas que vale a pena copiar. Árvores de perto (as que fazem sombra) têm faces demais. */
const daParaCopiar = (malha: InstancedMesh): boolean =>
  malha.material === MATERIAL_CORES_INSTANCIADO || (malha.material === MATERIAL_FOLHAS && !malha.castShadow);

const v = new Vector3();
const giro = new Matrix3();

/** Copia um atributo de todos os pedaços para uma lista só, já no lugar final. */
function copiarAtributo(pedacos: readonly Pedaco[], nome: string, vertices: number): BufferAttribute {
  const itens = pedacos[0]!.malha.geometry.getAttribute(nome).itemSize;
  const saida = new Float32Array(vertices * itens);
  let onde = 0;
  for (const { malha, lugares } of pedacos) {
    const origem = malha.geometry.getAttribute(nome).array;
    for (const lugar of lugares) {
      saida.set(origem, onde);
      const e = lugar.elements;
      const parado = e[0] === 1 && e[5] === 1 && e[10] === 1 && !e[1] && !e[2] && !e[6];
      if (nome === 'position' && !(parado && !e[12] && !e[13] && !e[14])) {
        for (let i = onde; i < onde + origem.length; i += 3) v.fromArray(saida, i).applyMatrix4(lugar).toArray(saida, i);
      } else if (nome === 'normal' && !parado) {
        giro.getNormalMatrix(lugar);
        for (let i = onde; i < onde + origem.length; i += 3) v.fromArray(saida, i).applyMatrix3(giro).normalize().toArray(saida, i);
      }
      onde += origem.length;
    }
  }
  return new BufferAttribute(saida, itens);
}

function juntarPedacos(pedacos: readonly Pedaco[], nomes: readonly string[], fosco: boolean): BufferGeometry {
  let vertices = 0;
  let cantos = 0;
  for (const { malha: { geometry: g }, lugares } of pedacos) {
    const n = g.getAttribute('position').count;
    vertices += n * lugares.length;
    cantos += (g.index?.count ?? n) * lugares.length;
  }
  const saida = new BufferGeometry();
  for (const nome of nomes) saida.setAttribute(nome, copiarAtributo(pedacos, nome, vertices));
  const asperezas = new Float32Array(fosco ? vertices : 0);
  const indices = vertices > 65535 ? new Uint32Array(cantos) : new Uint16Array(cantos);
  let i = 0;
  let base = 0;
  for (const { malha: { geometry: g, material }, lugares } of pedacos) {
    const n = g.getAttribute('position').count;
    const origem = g.index?.array;
    if (fosco) asperezas.fill((material as MeshStandardMaterial).roughness, base, base + n * lugares.length);
    for (let k = 0; k < lugares.length; k++) {
      if (origem) for (let j = 0; j < origem.length; j++) indices[i++] = origem[j]! + base;
      else for (let j = 0; j < n; j++) indices[i++] = j + base;
      base += n;
    }
  }
  if (fosco) saida.setAttribute('aspereza', new BufferAttribute(asperezas, 1));
  saida.setIndex(new BufferAttribute(indices, 1));
  saida.computeBoundingSphere();
  return saida;
}

/** Que vértices da malha unida são de cada árvore, poste ou objeto, para poder escondê-los depois. */
function listarPedacos(pedacos: readonly Pedaco[]): PedacoDeMalha[] {
  const saida: PedacoDeMalha[] = [];
  let inicio = 0;
  for (const { malha, lugares } of pedacos) {
    const quantos = malha.geometry.getAttribute('position').count;
    const donos = donosDe(malha);
    lugares.forEach((_, k) => {
      if (donos?.[k]?.length) saida.push({ chaves: donos[k], inicio: inicio + k * quantos, quantos });
    });
    inicio += quantos * lugares.length;
  }
  return saida;
}

/**
 * Une as malhas paradas de mesmo material (casas, prédios, postes, fios e árvores distantes) para a quadra
 * toda custar poucos desenhos. O resultado na tela é o mesmo.
 */
export function juntarQuadra(grupo: Object3D): void {
  grupo.updateMatrixWorld(true);
  const paraGrupo = grupo.matrixWorld.clone().invert();
  const montes = new Map<string, { nomes: string[]; fosco: boolean; pedacos: Pedaco[] }>();
  grupo.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const malha = o as Mesh;
    const material = malha.material;
    const instancias = malha instanceof InstancedMesh ? (malha as InstancedMesh) : null;
    if (Array.isArray(material) || (instancias && !daParaCopiar(instancias))) return;
    const fosco = ehFosco(material as MeshStandardMaterial);
    const nomes = fosco ? ['position', 'normal', 'color'] : Object.keys(malha.geometry.attributes).sort();
    const chave = [fosco || material.id, malha.castShadow, malha.receiveShadow, ...nomes].join();
    const noGrupo = paraGrupo.clone().multiply(malha.matrixWorld);
    const lugares = instancias
      ? Array.from({ length: instancias.count }, (_, i) => {
          const m = new Matrix4();
          instancias.getMatrixAt(i, m);
          return m.premultiply(noGrupo);
        })
      : [noGrupo];
    let monte = montes.get(chave);
    if (!monte) montes.set(chave, (monte = { nomes, fosco, pedacos: [] }));
    monte.pedacos.push({ malha, lugares });
  });
  for (const { nomes, fosco, pedacos } of montes.values()) {
    if (pedacos.length < 2) continue;
    const primeira = pedacos[0]!.malha;
    const doisLados = pedacos.some(({ malha }) => (malha.material as Material).side === DoubleSide);
    const material = fosco ? (doisLados ? FOSCO_DOIS_LADOS : FOSCO) : primeira.material;
    const unida = new Mesh(juntarPedacos(pedacos, nomes, fosco), material);
    unida.castShadow = primeira.castShadow;
    unida.receiveShadow = primeira.receiveShadow;
    unida.name = 'quadra';
    marcarPedacos(unida, listarPedacos(pedacos));
    for (const { malha } of pedacos) {
      malha.removeFromParent();
      if (!malha.geometry.userData['compartilhado']) malha.geometry.dispose();
      if (malha instanceof InstancedMesh) malha.dispose();
    }
    grupo.add(unida);
  }
  // Grupos que ficaram sem nada só dariam trabalho.
  const vazios: Object3D[] = [];
  grupo.traverse((o) => {
    if (o !== grupo && o.type === 'Group' && !o.getObjectByProperty('isMesh', true)) vazios.push(o);
  });
  for (const o of vazios) o.removeFromParent();
}
