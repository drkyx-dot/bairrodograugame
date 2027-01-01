import {
  BufferAttribute, Color, CylinderGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Matrix4,
  MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIDADE } from '../config/cidade';
import { ARVORES as A } from '../config/natureza';
import { criarSorteio, LARGURA_QUADRA, sortearItem, type Arvore, type Especie, type Quadra } from './cidade-dados';
import { marcarDonos } from './esconder';
import { comModeloLeve, leve } from './leveza';
import { compartilhar, type Nivel } from './nivel';
import { chaveDe } from './soltos-dados';

type V = readonly [number, number, number];
const CIMA = new Vector3(0, 1, 0);

/** Material único das peças coloridas por vértice: tudo que o usa pode virar um desenho só. */
export const MATERIAL_CORES = compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
/**
 * O mesmo, para malhas instanciadas. Um material dividido entre malhas comuns e instanciadas obriga o Three.js a
 * trocar de shader e refazer as contas do material a cada troca, várias vezes por quadro.
 */
export const MATERIAL_CORES_INSTANCIADO = compartilhar(MATERIAL_CORES.clone());
export const MATERIAL_FOLHAS = compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide }));
/** As pétalas têm cor por instância, que é outro shader. */
const MATERIAL_PETALAS = compartilhar(MATERIAL_FOLHAS.clone());

/** Junta peças coloridas em uma geometria só. */
export class Montagem {
  private readonly pecas: BufferGeometry[] = [];

  /** Adiciona uma peça de uma cor. A geometria passa a ser da montagem. */
  por(geometria: BufferGeometry, cor: string, x = 0, y = 0, z = 0): this {
    const g = geometria.index ? geometria.toNonIndexed() : geometria;
    g.deleteAttribute('uv');
    if (!g.hasAttribute('color')) {
      const c = new Color(cor);
      const n = g.getAttribute('position').count;
      const cores = new Float32Array(n * 3);
      for (let i = 0; i < cores.length; i += 3) {
        cores[i] = c.r;
        cores[i + 1] = c.g;
        cores[i + 2] = c.b;
      }
      g.setAttribute('color', new BufferAttribute(cores, 3));
    }
    this.pecas.push(g.translate(x, y, z));
    return this;
  }

  /** Cano de `a` até `b`. */
  cano(cor: string, a: V, b: V, raio: number, raioFim = raio, lados = 6): this {
    const de = new Vector3(...a);
    const direcao = new Vector3(...b).sub(de);
    const g = new CylinderGeometry(raioFim, raio, direcao.length(), lados, 1);
    const meio = de.addScaledVector(direcao, 0.5);
    g.applyMatrix4(
      new Matrix4().compose(meio, new Quaternion().setFromUnitVectors(CIMA, direcao.normalize()), new Vector3(1, 1, 1)),
    );
    return this.por(g, cor);
  }

  montar(): BufferGeometry {
    const g = mergeGeometries(this.pecas);
    g.computeBoundingSphere();
    return g;
  }
}

/** Massa de folhas: uma bola irregular, mais clara em cima, com folhas soltas quebrando o contorno. */
function copa(
  m: Montagem, centro: V, raio: V, cores: readonly string[], detalhe: number, folhas: number, sorteio: () => number,
): void {
  const tons = cores.map((c) => new Color(c));
  const tom = (altura: number, saida: Color): Color => {
    const t = Math.min(0.999, Math.max(0, altura)) * (tons.length - 1);
    const i = Math.floor(t);
    return saida.copy(tons[i] ?? tons[0]!).lerp(tons[i + 1] ?? tons[i]!, t - i);
  };
  const g = new IcosahedronGeometry(1, detalhe);
  const pos = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const cor = new Float32Array(pos.count * 3);
  const v = new Vector3();
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    normal.setXYZ(i, v.x, v.y, v.z);
    const onda = 1 + 0.13 * Math.sin(v.x * 7 + centro[0] * 5) * Math.sin(v.y * 8 + centro[1]) + 0.08 * Math.sin(v.z * 11);
    // A cor varia por face, para sugerir tufos.
    const face = Math.floor(i / 3);
    tom(v.y * 0.45 + 0.42 + ((face * 7919) % 13) / 60, c);
    cor.set([c.r, c.g, c.b], i * 3);
    pos.setXYZ(i, v.x * raio[0] * onda, v.y * raio[1] * onda, v.z * raio[2] * onda);
  }
  g.setAttribute('color', new BufferAttribute(cor, 3));
  m.por(g, '', ...centro);

  if (!folhas) return;
  // Cada folha é um triângulo solto na superfície, voltado para fora.
  const p = new Float32Array(folhas * 9);
  const n = new Float32Array(folhas * 9);
  const cf = new Float32Array(folhas * 9);
  const a = new Vector3();
  const b = new Vector3();
  for (let i = 0; i < folhas; i++) {
    const h = sorteio() * 1.9 - 0.9;
    const giro = sorteio() * Math.PI * 2;
    const r = Math.sqrt(1 - h * h);
    v.set(r * Math.cos(giro), h, r * Math.sin(giro));
    a.set(sorteio() - 0.5, sorteio() - 0.5, sorteio() - 0.5).normalize();
    b.crossVectors(v, a).normalize();
    tom(h * 0.45 + 0.5 + sorteio() * 0.3, c);
    const tamanho = 0.1 + sorteio() * 0.09;
    const base = 1 + sorteio() * 0.16;
    for (let k = 0; k < 3; k++) {
      const f = (k / 3) * Math.PI * 2;
      const o = (i * 3 + k) * 3;
      p.set([0, 1, 2].map((e) =>
        v.getComponent(e) * raio[e]! * base + (a.getComponent(e) * Math.cos(f) + b.getComponent(e) * Math.sin(f)) * tamanho,
      ), o);
      n.set([v.x, v.y, v.z], o);
      cf.set([c.r, c.g, c.b], o);
    }
  }
  // Um triângulo qualquer serve de base: só os atributos importam.
  const soltas = new IcosahedronGeometry(1, 0);
  soltas.setAttribute('position', new BufferAttribute(p, 3));
  soltas.setAttribute('normal', new BufferAttribute(n, 3));
  soltas.setAttribute('color', new BufferAttribute(cf, 3));
  m.por(soltas, '', ...centro);
}

/** Árvore de copa, com a base em y = 0 e o tronco no eixo. `simples`: a de perto com menos faces, para celular. */
function geometriaArvore(especie: Exclude<Especie, 'palmeira'>, perto: boolean, simples: boolean): BufferGeometry {
  const m = new Montagem();
  const sorteio = criarSorteio(especie.length * 97);
  const h = A.troncoPadrao;
  const cores = A.cores[especie];
  const tronco = A.cores.tronco;
  if (!perto) {
    m.cano(tronco, [0, 0, 0], [0.05, h, 0], 0.17, 0.1, 5);
    copa(m, [0, h + 0.65, 0], [1.75, 1.35, 1.75], cores, 1, 0, sorteio);
    return m.montar();
  }
  m.cano(tronco, [0, 0, 0], [0, 0.35, 0], 0.2, 0.15, 8).cano(tronco, [0, 0.3, 0], [0.06, h * 0.68, 0.02], 0.15, 0.11, 8);
  const bolas: [number, number, number, number][] = [
    [0, 1.15, 0, 1.15], [0.95, 0.55, 0.35, 0.85], [-0.8, 0.6, -0.55, 0.9], [-0.35, 0.45, 0.95, 0.8], [0.45, 0.65, -0.9, 0.8],
  ];
  for (const [x, y, z, r] of bolas) {
    m.cano(tronco, [0.06, h * 0.66, 0.02], [x * 0.8, h + y - r * 0.35, z * 0.8], 0.075, 0.03, 5);
    const folhas = especie === 'comum' ? 90 : 190;
    copa(m, [x, h + y, z], [r, r * 0.8, r], cores, simples ? 1 : 2, simples ? Math.round(folhas * 0.4) : folhas, sorteio);
  }
  return m.montar();
}

function geometriaPalmeira(perto: boolean, simples: boolean): BufferGeometry {
  const m = new Montagem();
  const h = A.palmeiraPadrao;
  const curva = (t: number): V => [0.35 * t * t, h * t, 0.1 * t * t];
  const partes = perto ? (simples ? 4 : 9) : 3;
  for (let i = 0; i < partes; i++) {
    const r = 0.19 - (i / partes) * 0.07;
    m.cano(i % 2 ? '#9a8264' : '#87704f', curva(i / partes), curva((i + 1) / partes), r, perto ? r * 0.88 : r, perto && !simples ? 8 : 5);
  }
  const topo = curva(1);
  const folhas = perto ? 11 : 7;
  for (let i = 0; i < folhas; i++) {
    const giro = (i / folhas) * Math.PI * 2 + (i % 2) * 0.15;
    const c = Math.cos(giro);
    const s = Math.sin(giro);
    const queda = i % 2 ? 1.5 : 0.75;
    const cor = A.cores.palmeira[i % 3] ?? A.cores.palmeira[0];
    // Pontos ao longo da folha: sobe um pouco e cai na ponta.
    const espinha = (t: number, lado: number): V => {
      const largura = Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) * 0.42 * lado;
      const alcance = 2.9 * t;
      const y = topo[1] + 1.5 * t - (1.5 + queda) * t * t - Math.abs(largura) * 0.45;
      return [topo[0] + c * alcance - s * largura, y, topo[2] + s * alcance + c * largura];
    };
    const pontos: number[] = [];
    const trechos = perto ? (simples ? 5 : 9) : 3;
    for (let k = 0; k < trechos; k++) {
      const a = k / trechos;
      // De perto, um vão entre os folíolos dá o recorte de folha de palmeira.
      const b = (k + (perto ? 0.78 : 1)) / trechos;
      const ponta = Math.min(1, b + (perto ? 0.09 : 0));
      for (const lado of [-1, 1]) {
        const tri = [espinha(a, 0), espinha(b, 0), espinha(ponta, lado), espinha(a, 0), espinha(ponta, lado), espinha(a, lado)];
        for (const p of lado > 0 ? tri : [...tri].reverse()) pontos.push(...p);
      }
    }
    const g = new IcosahedronGeometry(1, 0);
    g.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
    // Normal para cima: a folha recebe luz por igual, dos dois lados.
    const normais = new Float32Array(pontos.length);
    for (let k = 0; k < normais.length; k += 3) normais.set([c * 0.35, 0.94, s * 0.35], k);
    g.setAttribute('normal', new BufferAttribute(normais, 3));
    m.por(g, cor);
  }
  if (perto && !simples) {
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26;
      m.por(new IcosahedronGeometry(0.13, 1), '#8a6a35', topo[0] + Math.cos(a) * 0.2, topo[1] - 0.12, topo[2] + Math.sin(a) * 0.2);
    }
  }
  return m.montar();
}

const prontas = new Map<string, BufferGeometry>();

/** Geometria de uma espécie, criada só na primeira vez. De longe, a simples é a mesma. */
export function geometriaDaEspecie(especie: Especie, nivel: Nivel, simples = false): BufferGeometry {
  const chave = `${especie}-${nivel}${simples && nivel === 'perto' ? '-simples' : ''}`;
  let g = prontas.get(chave);
  if (!g) {
    const perto = nivel === 'perto';
    g = compartilhar(especie === 'palmeira' ? geometriaPalmeira(perto, simples) : geometriaArvore(especie, perto, simples));
    prontas.set(chave, g);
  }
  return g;
}

/** Reparte uma lista comprida em blocos, para a câmera e a sombra só desenharem os que alcançam. */
export function repartir<T>(lista: readonly T[], ao: (item: T) => number, tamanho: number): T[][] {
  const blocos = new Map<number, T[]>();
  for (const item of lista) {
    const k = Math.floor(ao(item) / tamanho);
    blocos.set(k, [...(blocos.get(k) ?? []), item]);
  }
  return [...blocos.values()];
}

/** Um desenho para todas as árvores da mesma espécie. `base` devolve a altura do chão. */
export function instanciarArvores(
  especie: Especie, lista: readonly Arvore[], nivel: Nivel, origem: { x: number; z: number }, base: number,
): InstancedMesh {
  const modelo = (simples: boolean): BufferGeometry => geometriaDaEspecie(especie, nivel, simples);
  const malha = comModeloLeve(new InstancedMesh(modelo(leve()), MATERIAL_FOLHAS, lista.length), modelo);
  const m = new Matrix4();
  const q = new Quaternion();
  lista.forEach((a, i) => {
    const escala = a.altura / (especie === 'palmeira' ? A.palmeiraPadrao : A.troncoPadrao);
    q.setFromAxisAngle(CIMA, a.giro);
    malha.setMatrixAt(i, m.compose(new Vector3(a.x - origem.x, base, a.z - origem.z), q, new Vector3(escala, escala, escala)));
  });
  malha.name = especie;
  marcarDonos(malha, lista.map((a) => [chaveDe(a.x, a.z)]));
  malha.computeBoundingSphere();
  return malha;
}

let petala: BufferGeometry | null = null;

/** Tapete de flores embaixo dos ipês. */
function criarFlores(ipes: readonly Arvore[], quadra: Quadra): InstancedMesh {
  if (!petala) {
    const g = new IcosahedronGeometry(1, 0);
    const p = [-0.07, 0, -0.05, 0, 0.012, 0.07, 0.07, 0, -0.05];
    g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array([0, 1, 0, 0, 1, 0, 0, 1, 0]), 3));
    petala = compartilhar(new Montagem().por(g, '#ffffff').montar());
  }
  const malha = new InstancedMesh(petala, MATERIAL_PETALAS, ipes.length * A.floresNoChao);
  const m = new Matrix4();
  const q = new Quaternion();
  const cor = new Color();
  const meia = LARGURA_QUADRA / 2;
  let i = 0;
  for (const ipe of ipes) {
    const sorteio = criarSorteio(Math.floor(ipe.altura * 1e6));
    for (let k = 0; k < A.floresNoChao; k++) {
      const r = 0.25 + Math.sqrt(sorteio()) * (A.raioFlores - 0.25);
      const giro = sorteio() * Math.PI * 2;
      const x = ipe.x - quadra.x + Math.cos(giro) * r;
      const z = ipe.z - quadra.z + Math.sin(giro) * r;
      // Passou do meio-fio? A flor caiu no asfalto.
      const y = (Math.max(Math.abs(x), Math.abs(z)) > meia ? 0 : CIDADE.calcada) + 0.045 + sorteio() * 0.01;
      const s = 0.9 + sorteio() * 0.9;
      q.setFromAxisAngle(CIMA, sorteio() * Math.PI * 2);
      malha.setMatrixAt(i, m.compose(new Vector3(x, y, z), q, new Vector3(s, s, s)));
      malha.setColorAt(i++, cor.set(sortearItem(sorteio, A.cores[ipe.especie === 'ipe-rosa' ? 'ipe-rosa' : 'ipe-amarelo'])));
    }
  }
  malha.name = 'flores';
  malha.receiveShadow = true;
  malha.computeBoundingSphere();
  return malha;
}

/** Todas as árvores da quadra, relativas ao centro dela. */
export function criarArvores(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  grupo.name = 'arvores';
  const perto = nivel === 'perto';
  for (const especie of ['comum', 'ipe-amarelo', 'ipe-rosa', 'palmeira'] as const) {
    const lista = quadra.arvores.filter((a) => a.especie === especie);
    if (!lista.length) continue;
    const malha = instanciarArvores(especie, lista, nivel, quadra, CIDADE.calcada);
    malha.castShadow = malha.receiveShadow = perto;
    grupo.add(malha);
  }
  const ipes = quadra.arvores.filter((a) => a.especie.startsWith('ipe'));
  if (perto && ipes.length) grupo.add(criarFlores(ipes, quadra));
  return grupo;
}
