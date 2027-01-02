import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, Matrix4,
  MeshStandardMaterial, Quaternion, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIDADE } from '../config/cidade';
import { ARVORES as A, FOLHAGEM as F } from '../config/natureza';
import { criarSorteio, LARGURA_QUADRA, sortearItem, type Arvore, type Especie, type Quadra } from './cidade-dados';
import { marcarDonos } from './esconder';
import { MATERIAL_FOLHAS } from './folhagem';
import { noQuadro, type Quadro } from './folhas-textura';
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
/** Árvores de longe: sem recorte nem textura, entram na malha única da quadra (ver juntar.ts). */
export const MATERIAL_FOLHAS_LONGE = compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: DoubleSide }));
/** As pétalas têm cor por instância, que é outro shader. */
const MATERIAL_PETALAS = compartilhar(MATERIAL_FOLHAS_LONGE.clone());

/** Junta peças coloridas em uma geometria só. */
export class Montagem {
  private readonly pecas: BufferGeometry[] = [];
  /** Que pedaço da folha de desenhos cobre as próximas peças. Só vale com textura. */
  quadro: Quadro = 'casca';
  /** Quantos vértices do fim ficam fora da sombra. */
  semSombra = 0;

  /** `comTextura`: para `MATERIAL_FOLHAS`, que precisa de UV. As outras peças só têm cor. */
  constructor(private readonly comTextura = false) {}

  /** Adiciona uma peça de uma cor. A geometria passa a ser da montagem. */
  por(geometria: BufferGeometry, cor: string, x = 0, y = 0, z = 0): this {
    const g = geometria.index ? geometria.toNonIndexed() : geometria;
    const uv = g.getAttribute('uv');
    if (this.comTextura) for (let i = 0; i < uv.count; i++) uv.setXY(i, ...noQuadro(this.quadro, uv.getX(i), uv.getY(i)));
    else g.deleteAttribute('uv');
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

  /** Triângulos já calculados, com a textura no lugar. */
  pronta(posicoes: number[], normais: number[], cores: number[], uv: number[]): this {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(posicoes, 3));
    g.setAttribute('normal', new Float32BufferAttribute(normais, 3));
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new Float32BufferAttribute(cores, 3));
    this.pecas.push(g);
    return this;
  }

  montar(): BufferGeometry {
    const g = mergeGeometries(this.pecas);
    if (this.semSombra) g.userData['sombra'] = g.getAttribute('position').count - this.semSombra;
    g.computeBoundingSphere();
    return g;
  }
}

/** Tons de uma copa, do mais escuro (0) ao mais claro (1). */
function misturador(cores: readonly string[]): (t: number, saida: Color) => Color {
  const tons = cores.map((c) => new Color(c));
  return (t, saida) => {
    const k = Math.min(0.999, Math.max(0, t)) * (tons.length - 1);
    const i = Math.floor(k);
    return saida.copy(tons[i]!).lerp(tons[i + 1] ?? tons[i]!, k - i);
  };
}

/** Massa fechada da copa: uma bola amassada. De perto é só o fundo escuro atrás dos ramos; de longe, a copa inteira. */
function massa(m: Montagem, centro: V, raio: V, cores: readonly string[], claridade: number, amassado: number, faces: 0 | 1 = 1): void {
  const tom = misturador(cores);
  const g = new IcosahedronGeometry(1, faces);
  const pos = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const cor = new Float32Array(pos.count * 3);
  const v = new Vector3();
  const c = new Color();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    normal.setXYZ(i, v.x, v.y * 0.9 + 0.1, v.z);
    // A conta só depende do ponto: cantos vizinhos continuam grudados.
    const onda = 1 + amassado * (Math.sin(v.x * 9 + centro[0] * 5 + v.z * 4) * Math.sin(v.y * 8 + centro[1]) + 0.7 * Math.sin(v.z * 13 + v.x * 5));
    const face = Math.floor(i / 3);
    tom(v.y * 0.4 + 0.42 + ((face * 7919) % 13) / 40, c).multiplyScalar(claridade * (0.78 + 0.22 * v.y));
    cor.set([c.r, c.g, c.b], i * 3);
    pos.setXYZ(i, v.x * raio[0] * onda, v.y * raio[1] * onda, v.z * raio[2] * onda);
  }
  g.setAttribute('color', new BufferAttribute(cor, 3));
  m.por(g, '', ...centro);
}

interface Bola {
  centro: Vector3;
  raio: Vector3;
}

/** Ramos recortados em volta de cada bola, com a luz de uma copa só: claros em cima e por fora, escuros no miolo. */
function ramos(m: Montagem, bolas: readonly Bola[], porBola: number, cores: readonly string[], quadro: Quadro, tamanho: number, sorteio: () => number): void {
  const tom = misturador(cores);
  const meio = bolas.reduce((s, b) => s.add(b.centro), new Vector3()).divideScalar(bolas.length);
  const [base, topo] = [Math.min(...bolas.map((b) => b.centro.y - b.raio.y)), Math.max(...bolas.map((b) => b.centro.y + b.raio.y))];
  const largo = Math.max(...bolas.map((b) => Math.hypot(b.centro.x - meio.x, b.centro.z - meio.z) + b.raio.x));
  const pos: number[] = [];
  const nor: number[] = [];
  const cor: number[] = [];
  const uv: number[] = [];
  const [dir, p, de, a, b, luz] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const c = new Color();
  // Um terço dos ramos vem primeiro: junto com o miolo, basta para a sombra (ver `instanciarArvores`).
  let daSombra = 0;
  const ordem = bolas.flatMap((b) => Array.from({ length: porBola }, (_, k) => ({ bola: b, k }))).sort((x, y) => Number(x.k % 3 > 0) - Number(y.k % 3 > 0));
  for (const { bola, k } of ordem) {
    // Espiral: espalha os ramos por igual na bola.
    const h = 1 - ((k + 0.5) / porBola) * 1.86;
    const giro = k * 2.39996 + sorteio() * 0.5;
    const r = Math.sqrt(Math.max(0, 1 - h * h));
    dir.set(r * Math.cos(giro), h, r * Math.sin(giro));
    p.copy(dir).multiply(bola.raio).multiplyScalar(0.72 + sorteio() * 0.3).add(bola.centro);
    // Ramo enterrado em outra bola não se vê.
    if (bolas.some((o) => o !== bola && de.copy(p).sub(o.centro).divide(o.raio).length() < 0.62)) continue;
    de.set(sorteio() - 0.5, sorteio() - 0.5, sorteio() - 0.5).multiplyScalar(1.5).add(dir).normalize();
    a.set(sorteio() - 0.5, sorteio() - 0.5, sorteio() - 0.5).cross(de).normalize();
    b.crossVectors(de, a);
    const lado = bola.raio.x * tamanho * (0.78 + sorteio() * 0.44) * 0.5;
    const fora = Math.min(1, Math.hypot(p.x - meio.x, p.z - meio.z) / largo);
    const alto = (p.y - base) / (topo - base);
    tom(alto * 0.72 + sorteio() * 0.34, c).multiplyScalar(0.78 + 0.34 * Math.max(fora, alto) + sorteio() * 0.14);
    luz.copy(p).sub(meio).normalize().multiplyScalar(0.7).addScaledVector(dir, 0.5);
    luz.y += 0.2;
    luz.normalize();
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      const [s, t] = [(u * 2 - 1) * lado, (v * 2 - 1) * lado];
      pos.push(p.x + a.x * s + b.x * t, p.y + a.y * s + b.y * t, p.z + a.z * s + b.z * t);
      nor.push(luz.x, luz.y, luz.z);
      cor.push(c.r, c.g, c.b);
      uv.push(...noQuadro(quadro, u, v));
    }
    if (k % 3 === 0) daSombra = pos.length / 3;
  }
  m.pronta(pos, nor, cor, uv);
  m.semSombra = pos.length / 3 - daSombra;
}

/** Quanto detalhe tem o modelo. `medio`: a serra e as árvores de fora, vistas de perto e de longe, mas muitas de uma vez. */
export type DetalheArvore = Nivel | 'medio';

const bola = (x: number, y: number, z: number, r: number, achatada = 0.8): Bola => ({ centro: new Vector3(x, y, z), raio: new Vector3(r, r * achatada, r) });

/** Árvore de copa, com a base em y = 0 e o tronco no eixo. `simples`: a de perto com menos faces, para celular. */
function geometriaArvore(especie: Exclude<Especie, 'palmeira'>, detalhe: DetalheArvore, simples: boolean): BufferGeometry {
  const m = new Montagem(true);
  const sorteio = criarSorteio(especie.length * 97);
  const h = A.troncoPadrao;
  const cores = A.cores[especie];
  const tronco = A.cores.tronco;
  const quadro = especie === 'comum' ? 'folhas' : 'flores';
  if (detalhe !== 'perto') {
    m.quadro = 'casca';
    m.cano(tronco, [0, 0, 0], [0.05, h, 0], 0.17, 0.1, 5);
    m.quadro = 'miolo';
    if (detalhe === 'longe') {
      massa(m, [0.05, h + 0.55, 0], [1.7, 1.15, 1.65], cores, 0.84, 0.13);
      massa(m, [-0.15, h + 1.35, 0.2], [1.15, 0.85, 1.1], cores, 0.94, 0.13);
      return m.montar();
    }
    massa(m, [0, h + 0.75, 0], [1.3, 0.95, 1.3], cores, 1.15, 0.12);
    ramos(m, [bola(0, h + 0.75, 0, 1.72, 0.78)], F.ramosMedio, cores, quadro, 0.78, sorteio);
    return m.montar();
  }
  m.quadro = 'casca';
  // Raízes aparentes, tronco torto e galhos até cada bola.
  const lados = simples ? 6 : 9;
  const forca: V = [0.07, h * 0.66, 0.03];
  m.cano(tronco, [0, 0, 0], [0.01, 0.3, 0], 0.24, 0.16, lados).cano(tronco, [0.01, 0.28, 0], [-0.03, h * 0.36, 0.03], 0.16, 0.135, lados)
    .cano(tronco, [-0.03, h * 0.35, 0.03], forca, 0.135, 0.115, lados);
  if (!simples) for (let k = 0; k < 4; k++) m.cano(tronco, [Math.cos(k * 1.7) * 0.34, -0.03, Math.sin(k * 1.7) * 0.34], [0, 0.32, 0], 0.045, 0.07, 5);
  const bolas = ([
    [0, 1.25, 0.05, 1.1], [0.98, 0.5, 0.35, 0.86], [-0.85, 0.62, -0.5, 0.92], [-0.4, 0.4, 0.95, 0.82], [0.42, 0.7, -0.95, 0.82],
  ] as const).map(([x, y, z, r]) => bola(x, h + y, z, r));
  for (const { centro: { x, y, z }, raio } of bolas) {
    const meio: V = [forca[0] + (x - forca[0]) * 0.45, forca[1] + (y - forca[1]) * 0.58, forca[2] + (z - forca[2]) * 0.45];
    m.quadro = 'casca';
    m.cano(tronco, forca, meio, 0.08, 0.055, 5).cano(tronco, meio, [x * 0.9, y - raio.y * 0.15, z * 0.9], 0.055, 0.025, simples ? 3 : 5);
    m.quadro = 'miolo';
    // Com poucos ramos o miolo aparece: fica menor e mais claro.
    const k = simples ? 0.62 : 0.76;
    massa(m, [x, y, z], [raio.x * k, raio.y * k, raio.z * k], cores, simples ? 1.5 : 1.05, 0.1, simples ? 1 : 0);
  }
  ramos(m, bolas, simples ? F.ramosLeve : F.ramos, cores, quadro, F.tamanhoRamo * (simples ? 1.35 : 1), sorteio);
  return m.montar();
}

function geometriaPalmeira(detalhe: DetalheArvore, simples: boolean): BufferGeometry {
  const m = new Montagem(true);
  const h = A.palmeiraPadrao;
  const perto = detalhe === 'perto';
  const recortada = detalhe !== 'longe';
  const inteira = perto && !simples;
  const curva = (t: number): V => [0.35 * t * t, h * t, 0.1 * t * t];
  const partes = inteira ? 12 : perto ? 5 : 3;
  m.quadro = 'casca';
  for (let i = 0; i < partes; i++) {
    const r = 0.2 - (i / partes) * 0.08 + (i ? 0 : 0.05);
    // Cada anel do tronco é a marca de uma folha que caiu.
    m.cano(A.cores.troncoPalmeira[i % 2]!, curva(i / partes), curva((i + 1) / partes), r * (inteira ? 0.9 : 1), r, inteira ? 9 : 5);
  }
  const topo = curva(1);
  const secas = inteira ? 3 : 0;
  const folhas = (perto ? 14 : recortada ? 11 : 7) + secas;
  const c = new Color();
  for (let i = 0; i < folhas; i++) {
    const seca = i >= folhas - secas;
    const giro = seca ? i * 1.7 : i * 2.39996;
    const [cx, cz] = [Math.cos(giro), Math.sin(giro)];
    // As de dentro apontam para cima; as de fora caem. As secas ficam penduradas no tronco.
    const idade = seca ? 1.5 : i / (folhas - secas);
    const sobe = seca ? -0.7 : 2.3 - idade * 1.5;
    const queda = seca ? 1.5 : 1.5 + idade * 1.5;
    const comprimento = seca ? 1.1 : 2.5 + 0.7 * idade;
    c.set(seca ? A.cores.palhaSeca : A.cores.palmeira[i % 3]!);
    if (!recortada) c.multiplyScalar(0.8);
    const ponto = (t: number, lado: number): V => {
      const meia = (recortada ? (seca ? 0.4 : 0.72) : Math.sin(Math.min(1, t * 1.05 + 0.08) * Math.PI) * 0.45) * lado;
      const alcance = comprimento * t;
      const y = topo[1] + sobe * t - queda * t * t - Math.abs(meia) * (0.35 + 0.5 * t);
      return [topo[0] + cx * alcance - cz * meia, y, topo[2] + cz * alcance + cx * meia];
    };
    const pos: number[] = [];
    const nor: number[] = [];
    const cor: number[] = [];
    const uv: number[] = [];
    const trechos = inteira ? 6 : recortada ? 4 : 3;
    for (let k = 0; k < trechos; k++) {
      const [a, b] = [k / trechos, (k + 1) / trechos];
      for (const lado of [-1, 1]) {
        for (const [t, l] of [[a, 0], [b, 0], [b, lado], [a, 0], [b, lado], [a, lado]] as const) {
          pos.push(...ponto(t, l));
          nor.push(cx * 0.35 - cz * l * 0.3, 0.88, cz * 0.35 + cx * l * 0.3);
          const claro = 0.72 + 0.4 * t;
          cor.push(c.r * claro, c.g * claro, c.b * claro);
          uv.push(...noQuadro(recortada ? 'palma' : 'miolo', recortada ? t : 0.5, recortada ? 0.5 + l * 0.5 : 0.5));
        }
      }
    }
    m.pronta(pos, nor, cor, uv);
  }
  if (inteira) {
    m.quadro = 'casca';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05;
      m.por(new IcosahedronGeometry(0.15, 0).scale(1, 1.15, 1), i % 3 ? '#7f9a45' : '#8a6a35', topo[0] + Math.cos(a) * 0.22, topo[1] - 0.16 - (i % 2) * 0.1, topo[2] + Math.sin(a) * 0.22);
    }
  }
  return m.montar();
}

const prontas = new Map<string, BufferGeometry>();

/** Geometria de uma espécie, criada só na primeira vez. `simples` só muda a de perto. */
export function geometriaDaEspecie(especie: Especie, detalhe: DetalheArvore, simples = false): BufferGeometry {
  const chave = `${especie}-${detalhe}${simples && detalhe === 'perto' ? '-simples' : ''}`;
  let g = prontas.get(chave);
  if (!g) {
    g = compartilhar(especie === 'palmeira' ? geometriaPalmeira(detalhe, simples) : geometriaArvore(especie, detalhe, simples));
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
  especie: Especie, lista: readonly Arvore[], nivel: DetalheArvore, origem: { x: number; z: number }, base: number,
): InstancedMesh {
  const modelo = (simples: boolean): BufferGeometry => geometriaDaEspecie(especie, nivel, simples);
  const malha = comModeloLeve(new InstancedMesh(modelo(leve()), nivel === 'longe' ? MATERIAL_FOLHAS_LONGE : MATERIAL_FOLHAS, lista.length), modelo);
  const m = new Matrix4();
  const q = new Quaternion();
  lista.forEach((a, i) => {
    const escala = a.altura / (especie === 'palmeira' ? A.palmeiraPadrao : A.troncoPadrao);
    q.setFromAxisAngle(CIMA, a.giro);
    malha.setMatrixAt(i, m.compose(new Vector3(a.x - origem.x, base, a.z - origem.z), q, new Vector3(escala, escala, escala)));
  });
  malha.onBeforeShadow = () => malha.geometry.setDrawRange(0, (malha.geometry.userData['sombra'] as number | undefined) ?? Infinity);
  malha.onAfterShadow = () => malha.geometry.setDrawRange(0, Infinity);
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
