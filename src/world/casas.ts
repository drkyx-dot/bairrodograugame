import {
  BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial,
  SRGBColorSpace, Vector3, type Material,
} from 'three';
import { CASAS as K, LETREIROS } from '../config/casas';
import { CIDADE as C } from '../config/cidade';
import { alturaCasa, criarSorteio, LARGURA_LOTES, sortearItem, type Casa, type Quadra } from './cidade-dados';
import { LUZES } from '../config/clima';
import { marcaDaSuperficie, MaterialJanela, SUPERFICIE as P, uvDaJanela } from './fachada-material';
import { acendeDeNoite } from './luzes';
import { fracaoDaTextura } from './leveza';
import { compartilhar, type Nivel } from './nivel';

type V = readonly [number, number, number];

// Faces de uma caixa. As que ninguém vê não são criadas.
const FRENTE = 1;
const TRAS = 2;
const DIREITA = 4;
const ESQUERDA = 8;
const TOPO = 16;
const BASE = 32;
const TODAS = 63;
/** Encostada em uma parede. */
const COLADA = TODAS & ~TRAS;
/** Barra fina na vertical, encostada: só frente e lados. */
const BARRA = FRENTE | DIREITA | ESQUERDA;
/** Apoiada no chão ou na laje. */
const APOIADA = TODAS & ~BASE;

const COR = {
  tijolo: '#c98563', concreto: '#a8a297', rodape: '#7d7168', laje: '#b9b2a4', branco: '#f5f0e4',
  aco: '#87939a', ferrugem: '#7b4a33', caixaDagua: '#2b7fd0', tampa: '#1f64ad', escuro: '#22292e', metal: '#c9ced0',
} as const;

const cores = new Map<string, Color>();
function cor(hex: string): Color {
  let c = cores.get(hex);
  if (!c) cores.set(hex, (c = new Color(hex)));
  return c;
}
const escurecer = (c: Color, k: number): Color => c.clone().multiplyScalar(k);

const CANTOS = [new Vector3(), new Vector3(), new Vector3(), new Vector3()] as const;
const NORMAL = new Vector3();
const DIAGONAL = new Vector3();

/** Junta faces em uma geometria só, com a cor guardada em cada vértice. */
class Malha {
  readonly posicoes: number[] = [];
  private readonly normais: number[] = [];
  private readonly tintas: number[] = [];
  private readonly uvs: number[] = [];
  private readonly indices: number[] = [];
  private readonly superficies: number[] = [];
  /** Superfície das próximas faces (veja `SUPERFICIE`) e o que diferencia esta casa das outras. */
  tipo: number = P.liso;
  sorte = 0;
  /** Cantos da textura das próximas faces. */
  cantos: readonly number[] = [0, 0, 1, 0, 1, 1, 0, 1];

  constructor(private readonly base: { matriz: Matrix4 }) {}

  /** Quatro cantos em sentido anti-horário, vistos de fora: dois de baixo e dois de cima. */
  face(a: V, b: V, c: V, d: V, baixo: Color, cima: Color = baixo, uv: readonly number[] = this.cantos): void {
    // Roda milhares de vezes por casa, durante o jogo: usa sempre os mesmos vetores.
    const [pa, pb, pc, pd] = CANTOS;
    const m = this.base.matriz;
    pa.set(a[0], a[1], a[2]).applyMatrix4(m);
    pb.set(b[0], b[1], b[2]).applyMatrix4(m);
    pc.set(c[0], c[1], c[2]).applyMatrix4(m);
    pd.set(d[0], d[1], d[2]).applyMatrix4(m);
    // As diagonais dão a normal certa mesmo quando dois cantos coincidem (triângulo).
    const n = NORMAL.subVectors(pc, pa).cross(DIAGONAL.subVectors(pd, pb)).normalize();
    const inicio = this.posicoes.length / 3;
    this.posicoes.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z, pc.x, pc.y, pc.z, pd.x, pd.y, pd.z);
    this.normais.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    this.tintas.push(baixo.r, baixo.g, baixo.b, baixo.r, baixo.g, baixo.b, cima.r, cima.g, cima.b, cima.r, cima.g, cima.b);
    this.uvs.push(uv[0]!, uv[1]!, uv[2]!, uv[3]!, uv[4]!, uv[5]!, uv[6]!, uv[7]!);
    const marca = marcaDaSuperficie(this.tipo, this.sorte);
    this.superficies.push(marca, marca, marca, marca);
    this.indices.push(inicio, inicio + 1, inicio + 2, inicio, inicio + 2, inicio + 3);
  }

  /** Caixa com base em `y`, centrada em x e z. */
  caixa(x: number, y: number, z: number, l: number, a: number, p: number, baixo: Color, faces = TODAS, cima = baixo): void {
    const [x0, x1, y1, z0, z1] = [x - l / 2, x + l / 2, y + a, z - p / 2, z + p / 2];
    if (faces & FRENTE) this.face([x0, y, z1], [x1, y, z1], [x1, y1, z1], [x0, y1, z1], baixo, cima);
    if (faces & TRAS) this.face([x1, y, z0], [x0, y, z0], [x0, y1, z0], [x1, y1, z0], baixo, cima);
    if (faces & DIREITA) this.face([x1, y, z1], [x1, y, z0], [x1, y1, z0], [x1, y1, z1], baixo, cima);
    if (faces & ESQUERDA) this.face([x0, y, z0], [x0, y, z1], [x0, y1, z1], [x0, y1, z0], baixo, cima);
    if (faces & TOPO) this.face([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], cima);
    if (faces & BASE) this.face([x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1], baixo);
  }

  /** Cilindro em pé, com tampa. */
  cilindro(x: number, y: number, z: number, raio: number, raioCima: number, a: number, lados: number, c: Color): void {
    const pt = (i: number, r: number, h: number): V => {
      const t = (i / lados) * Math.PI * 2;
      return [x + Math.sin(t) * r, y + h, z + Math.cos(t) * r];
    };
    for (let i = 0; i < lados; i++) {
      this.face(pt(i, raio, 0), pt(i + 1, raio, 0), pt(i + 1, raioCima, a), pt(i, raioCima, a), c);
      this.face(pt(i, raioCima, a), pt(i + 1, raioCima, a), [x, y + a, z], [x, y + a, z], c);
    }
  }

  geometria(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.posicoes, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.normais, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.tintas, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uvs, 2));
    // Só as peças foscas usam; nas outras seria peso à toa.
    if (this.superficies.some((v) => v >= 1)) g.setAttribute('superficie', new Float32BufferAttribute(this.superficies, 1));
    g.setIndex(this.indices);
    return g;
  }
}

interface Materiais {
  opaco: Material;
  vidro: Material;
  aceso: Material;
  letreiro: Material;
}
let materiais: Materiais | null = null;

/** Todos os letreiros em uma textura só: 2 colunas de 8. Sem página (nos testes), devolve null. */
function criarAtlas(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const tela = document.createElement('canvas');
  const fracao = fracaoDaTextura();
  tela.width = 2048 * fracao;
  tela.height = 1024 * fracao;
  const c = tela.getContext('2d');
  if (!c) return null;
  c.scale(fracao, fracao);
  LETREIROS.forEach(([texto, fundo, letra], i) => {
    const x = (i % 2) * 1024;
    const y = Math.floor(i / 2) * 128;
    c.fillStyle = fundo;
    c.fillRect(x, y, 1024, 128);
    c.strokeStyle = letra;
    c.lineWidth = 6;
    c.strokeRect(x + 12, y + 12, 1000, 104);
    c.fillStyle = letra;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '76px "Lilita One", sans-serif';
    c.fillText(texto, x + 512, y + 68, 940);
  });
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 8;
  return compartilhar(textura);
}

function pegarMateriais(): Materiais {
  if (materiais) return materiais;
  const atlas = criarAtlas();
  const novo = (roughness: number, extra: ConstructorParameters<typeof MeshStandardMaterial>[0] = {}): MeshStandardMaterial =>
    compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness, ...extra }));
  materiais = {
    opaco: novo(0.88),
    vidro: compartilhar(new MaterialJanela({ vertexColors: true, roughness: 0.12, metalness: 0.2 })),
    aceso: acendeDeNoite(compartilhar(new MaterialJanela({ vertexColors: true, roughness: 0.5, emissive: '#ffb14a' })), K.brilhoJanela, LUZES.janela),
    letreiro: acendeDeNoite(
      novo(0.55, { map: atlas, emissive: '#ffffff', emissiveMap: atlas }), atlas ? K.brilhoLetreiro : 0, atlas ? LUZES.letreiro : 0,
    ),
  };
  return materiais;
}

type TipoAbertura = 'janela' | 'porta' | 'garagem' | 'varanda' | 'enrolar';
interface Abertura {
  tipo: TipoAbertura;
  /** Centro na parede e altura do piso do andar. */
  x: number;
  y: number;
  larg: number;
  alt: number;
  /** Distância do piso até a base da abertura. */
  peitoril: number;
  acesa: boolean;
  grade: boolean;
  ar: boolean;
}
type NomeParede = 'frente' | 'direita' | 'esquerda' | 'fundos';
interface Projeto {
  paredes: Record<NomeParede, Abertura[]>;
  varandas: number[];
  /** Cor das laterais e fundos. */
  lateral: Color;
  letreiro: number;
}

/** Decide portas e janelas. Os dois níveis de detalhe usam o mesmo projeto, para a troca não saltar aos olhos. */
export function projetar(casa: Casa, quadra: Quadra): Projeto {
  const s = criarSorteio(casa.semente);
  const paredes: Projeto['paredes'] = { frente: [], direita: [], esquerda: [], fundos: [] };
  const varandas: number[] = [];
  const janela = (x: number, y: number, larg = 1.5): Abertura => ({
    tipo: 'janela', x, y, larg, alt: 1.2, peitoril: 1, acesa: s() < K.chanceJanelaAcesa,
    grade: y === 0, ar: y > 0 && s() < K.chanceArCondicionado,
  });
  const outra = (tipo: TipoAbertura, x: number, y: number, larg: number, alt: number, acesa = false): Abertura => ({
    tipo, x, y, larg, alt, peitoril: 0.05, acesa, grade: false, ar: false,
  });
  const vao = casa.larg * 0.31;

  if (casa.toldo) {
    for (const lado of [-1, 1]) {
      paredes.frente.push(outra('enrolar', (lado * casa.larg) / 4.4, 0, casa.larg * 0.36, 2.3, s() < K.chanceAberto));
    }
  } else {
    const lado = s() < 0.5 ? -1 : 1;
    paredes.frente.push(outra('porta', 0, 0, 1, 2.15), janela(vao * lado, 0));
    if (s() < K.chanceGaragem) paredes.frente.push(outra('garagem', -vao * lado, 0, 2.7, 2.25));
    else paredes.frente.push(janela(-vao * lado, 0));
  }
  for (let f = 1; f < casa.andares; f++) {
    const y = f * C.andar;
    if (s() < K.chanceVaranda) {
      varandas.push(y);
      paredes.frente.push(outra('varanda', 0, y, 2, 2.15, s() < K.chanceJanelaAcesa));
      paredes.frente.push({ ...janela(-vao, y), ar: false }, { ...janela(vao, y), ar: false });
    } else {
      for (const x of s() < 0.5 ? [-vao, 0, vao] : [-casa.larg / 4, casa.larg / 4]) paredes.frente.push(janela(x, y));
    }
  }
  for (const [nome, sinal] of [['direita', 1], ['esquerda', -1]] as const) {
    // Só as casas de esquina mostram a lateral: as outras têm um vizinho colado.
    const x = casa.x - quadra.x + Math.cos(casa.giro) * sinal * (casa.larg / 2 + 2);
    const z = casa.z - quadra.z - Math.sin(casa.giro) * sinal * (casa.larg / 2 + 2);
    if (Math.max(Math.abs(x), Math.abs(z)) < LARGURA_LOTES / 2) continue;
    for (let f = 0; f < casa.andares; f++) {
      for (const lx of [-casa.prof / 4, casa.prof / 4]) paredes[nome].push(janela(lx, f * C.andar, 1.3));
    }
  }
  for (let f = 0; f < casa.andares; f++) paredes.fundos.push(janela(s() < 0.5 ? -2 : 2, f * C.andar, 1.2));

  const tijolo = !casa.telha && s() < K.chanceTijolo;
  return { paredes, varandas, lateral: cor(tijolo ? COR.tijolo : casa.parede), letreiro: Math.floor(s() * LETREIROS.length) };
}

/** Desenha uma casa. No espaço dela, a frente é +Z e o piso é y = 0. */
class Pedreiro {
  private readonly base = { matriz: new Matrix4() };
  readonly opaco = new Malha(this.base);
  readonly vidro = new Malha(this.base);
  readonly aceso = new Malha(this.base);
  readonly letreiro = new Malha(this.base);

  constructor(private readonly quadra: Quadra) {}

  casa(casa: Casa, perto: boolean): void {
    const projeto = projetar(casa, this.quadra);
    const naCasa = new Matrix4()
      .makeTranslation(casa.x - this.quadra.x, C.calcada, casa.z - this.quadra.z)
      .multiply(new Matrix4().makeRotationY(casa.giro));
    const naParede = (nome: NomeParede): void => {
      const [angulo, distancia] = {
        frente: [0, casa.prof / 2], direita: [Math.PI / 2, casa.larg / 2],
        esquerda: [-Math.PI / 2, casa.larg / 2], fundos: [Math.PI, casa.prof / 2],
      }[nome] as [number, number];
      this.base.matriz = naCasa.clone()
        .multiply(new Matrix4().makeRotationY(angulo))
        .multiply(new Matrix4().makeTranslation(0, 0, distancia));
    };

    this.opaco.sorte = ((casa.semente * 0.6180339) % 1 + 1) % 1;
    this.base.matriz = naCasa;
    this.volume(casa, projeto);
    if (casa.telha) this.telhado(casa, casa.telha, perto);
    else this.laje(casa, perto);

    for (const nome of ['frente', 'direita', 'esquerda', 'fundos'] as const) {
      naParede(nome);
      for (const a of projeto.paredes[nome]) {
        if (perto) this.abertura(a, casa);
        else {
          const y = a.y + a.peitoril;
          const c = a.acesa ? '#e8bd78' : a.tipo === 'garagem' || a.tipo === 'enrolar' ? COR.aco : '#3d5561';
          this.opaco.caixa(a.x, y, 0.02, a.larg, a.alt, 0.08, cor(c), FRENTE);
        }
      }
    }
    naParede('frente');
    if (perto) this.fachada(casa, projeto);
    else if (casa.toldo) this.toldo(casa, casa.toldo, false);
    if (!perto) for (const y of projeto.varandas) this.opaco.caixa(0, y - 0.08, K.varanda / 2, casa.larg * 0.8, 1, K.varanda, cor('#cfc6b6'), COLADA);
  }

  private volume(casa: Casa, projeto: Projeto): void {
    const h = alturaCasa(casa);
    const { larg: l, prof: p } = casa;
    // Mais escuro embaixo: imita a sujeira e a sombra perto do chão.
    const parede = cor(casa.parede);
    const lateral = projeto.lateral;
    this.opaco.tipo = P.reboco;
    this.opaco.caixa(0, 0, 0, l, h, p, escurecer(parede, 0.8), FRENTE, parede);
    this.opaco.tipo = lateral === cor(COR.tijolo) ? P.tijolo : P.reboco;
    this.opaco.caixa(0, 0, 0, l, h, p, escurecer(lateral, 0.72), TRAS | DIREITA | ESQUERDA, lateral);
    this.opaco.tipo = P.laje;
    this.opaco.caixa(0, 0, 0, l, h, p, cor(COR.laje), TOPO);
    this.opaco.tipo = P.liso;
  }

  private telhado(casa: Casa, telha: string, perto: boolean): void {
    const m = this.opaco;
    const h = alturaCasa(casa);
    const x1 = casa.larg / 2 + K.beiralLado;
    const meia = casa.prof / 2;
    const zb = meia + K.beiral;
    // A água do telhado desce em linha reta da cumeeira até o beiral.
    const topo = h + K.cumeeira;
    const descida = K.cumeeira / meia;
    const altura = (z: number): number => topo - Math.abs(z) * descida + 0.06;
    const c = cor(telha);
    const parede = cor(casa.parede);
    for (const s of [-1, 1]) {
      const x = (s * casa.larg) / 2;
      // Oitão: o triângulo de parede embaixo do telhado.
      m.tipo = P.reboco;
      m.face([x, h, s * meia], [x, h, -s * meia], [x, topo, 0], [x, topo, 0], parede);
      m.tipo = P.liso;
      // Forro do beiral e testeira.
      const forro = cor(casa.detalhe);
      const y = altura(zb) - 0.12;
      m.face([-x1 * s, y, 0 + s * zb], [-x1 * s, altura(meia) - 0.12, s * meia], [x1 * s, altura(meia) - 0.12, s * meia], [x1 * s, y, s * zb], escurecer(forro, 0.75));
      m.face([-x1 * s, y, s * zb], [x1 * s, y, s * zb], [x1 * s, y + 0.12, s * zb], [-x1 * s, y + 0.12, s * zb], forro);
      // Borda lateral do telhado.
      for (const t of [-1, 1]) {
        const a: V = [s * x1, altura(zb) - 0.12, t * zb];
        const b: V = [s * x1, altura(0) - 0.12, 0];
        const b2: V = [s * x1, altura(0), 0];
        const a2: V = [s * x1, altura(zb), t * zb];
        if (s * t > 0) m.face(a, b, b2, a2, forro);
        else m.face(b, a, a2, b2, forro);
      }
      m.tipo = P.telha;
      if (!perto) {
        m.face([-x1 * s, altura(zb), s * zb], [x1 * s, altura(zb), s * zb], [x1 * s, topo + 0.06, 0], [-x1 * s, topo + 0.06, 0], c);
        m.tipo = P.liso;
        continue;
      }
      // Fileiras de telha: cada uma é um lombo, em duas faixas de tom variado.
      // Fundo escuro, para não vazar luz nos degraus entre as faixas.
      m.face([-x1 * s, altura(zb) - 0.03, s * zb], [x1 * s, altura(zb) - 0.03, s * zb], [x1 * s, altura(0) - 0.03, 0], [-x1 * s, altura(0) - 0.03, 0], escurecer(c, 0.6));
      const n = Math.round((2 * x1) / K.fileiraTelha);
      const passo = (2 * x1) / n;
      for (let i = 0; i < n; i++) {
        for (let f = 0; f < 2; f++) {
          const tom = escurecer(c, 0.86 + ((i * 7 + f * 5 + (casa.semente % 11)) % 6) * 0.045);
          const za = zb * (1 - f / 2);
          const zc = zb * (1 - (f + 1) / 2);
          // A faixa de cima cobre a de baixo com um degrau pequeno.
          const pt = (k: number, z: number, sobe: number): V => [(-x1 + (i + k) * passo) * s, altura(z) + sobe, z * s];
          m.face(pt(0, za, 0.03), pt(0.5, za, 0.13), pt(0.5, zc, 0.09), pt(0, zc, -0.01), escurecer(tom, 0.9));
          m.face(pt(0.5, za, 0.13), pt(1, za, 0.03), pt(1, zc, -0.01), pt(0.5, zc, 0.09), tom);
        }
      }
      m.tipo = P.liso;
    }
    if (perto) {
      m.face([-x1, topo + 0.06, 0.2], [x1, topo + 0.06, 0.2], [x1, topo + 0.24, 0], [-x1, topo + 0.24, 0], escurecer(c, 0.9));
      m.face([x1, topo + 0.06, -0.2], [-x1, topo + 0.06, -0.2], [-x1, topo + 0.24, 0], [x1, topo + 0.24, 0], escurecer(c, 0.9));
    }
  }

  private laje(casa: Casa, perto: boolean): void {
    const m = this.opaco;
    const s = criarSorteio(casa.semente + 1);
    const h = alturaCasa(casa);
    const { larg: l, prof: p } = casa;
    const parede = cor(casa.parede);
    const grossura = 0.15;
    m.tipo = P.reboco;
    for (const t of [-1, 1]) {
      m.caixa(0, h, t * (p / 2 - grossura / 2), l, C.mureta, grossura, parede, APOIADA);
      m.caixa(t * (l / 2 - grossura / 2), h, 0, grossura, C.mureta, p - 2 * grossura, parede, DIREITA | ESQUERDA | TOPO);
    }
    // Caixa d'água azul sobre uma base de tijolo.
    const lado = s() < 0.5 ? -1 : 1;
    const cx = lado * l * 0.28;
    const cz = -p * 0.22;
    m.tipo = P.tijolo;
    m.caixa(cx, h, cz, 1.7, 0.9, 1.7, cor(COR.tijolo), APOIADA);
    m.tipo = P.liso;
    const lados = perto ? 14 : 6;
    m.cilindro(cx, h + 0.9, cz, 0.7, 0.84, 1.15, lados, cor(COR.caixaDagua));
    m.cilindro(cx, h + 2.05, cz, 0.9, 0.35, 0.2, lados, cor(COR.tampa));
    if (!perto) return;

    // Pingadeira no topo da mureta da frente.
    m.caixa(0, h + C.mureta, p / 2 - grossura / 2, l, 0.06, grossura + 0.1, cor(casa.detalhe));
    if (s() < K.chanceVergalhao) {
      // Colunas com ferro de espera: a casa ainda vai subir mais um andar.
      for (const x of [-l / 2 + 0.2, l / 2 - 0.2]) {
        for (const z of [-p / 2 + 0.2, p / 2 - 0.2]) {
          m.caixa(x, h + C.mureta, z, 0.24, 0.35, 0.24, cor(COR.concreto), APOIADA);
          for (const [a, b] of [[-0.07, -0.07], [0.07, -0.07], [0.07, 0.07], [-0.07, 0.07]] as const) {
            m.caixa(x + a, h + C.mureta + 0.35, z + b, 0.022, 0.5 + s() * 0.2, 0.022, cor(COR.ferrugem), APOIADA);
          }
        }
      }
    }
    if (s() < K.chanceCobertura) this.cobertura(-lado * l * 0.22, h, -p * 0.12, l * 0.42, p * 0.6);
    else if (s() < K.chanceVaral) this.varal(-lado * l * 0.2, h, l * 0.4, s);
    if (s() < K.chanceAntena) this.antena(-lado * l * 0.42, h, p * 0.3);
  }

  /** Puxadinho: telha ondulada de metal sobre quatro pilares. */
  private cobertura(x: number, h: number, z: number, l: number, p: number): void {
    const m = this.opaco;
    for (const a of [-1, 1]) {
      m.caixa(x + (a * l) / 2, h, z + p / 2, 0.12, 2.3, 0.12, cor(COR.concreto), APOIADA);
      m.caixa(x + (a * l) / 2, h, z - p / 2, 0.12, 2.65, 0.12, cor(COR.concreto), APOIADA);
    }
    const n = 14;
    const largura = l + 0.6;
    const zf = z + p / 2 + 0.3;
    const zt = z - p / 2 - 0.3;
    for (let i = 0; i < n; i++) {
      const xa = x - largura / 2 + (i / n) * largura;
      const xb = xa + largura / n;
      const [ya, yb] = i % 2 ? [0.07, 0] : [0, 0.07];
      const c = cor(i % 5 === 0 ? '#9a7f6c' : '#a9b1b3');
      m.face([xa, h + 2.3 + ya, zf], [xb, h + 2.3 + yb, zf], [xb, h + 2.68 + yb, zt], [xa, h + 2.68 + ya, zt], c);
      m.face([xb, h + 2.27 + yb, zf], [xa, h + 2.27 + ya, zf], [xa, h + 2.65 + ya, zt], [xb, h + 2.65 + yb, zt], escurecer(c, 0.7));
    }
  }

  private varal(x: number, h: number, l: number, s: () => number): void {
    const m = this.opaco;
    const z = 0.6;
    for (const a of [-1, 1]) m.caixa(x + (a * l) / 2, h, z, 0.06, 1.9, 0.06, cor(COR.aco), APOIADA);
    m.caixa(x, h + 1.82, z, l, 0.015, 0.015, cor(COR.branco));
    const roupas = ['#e5322d', '#ffffff', '#2f7fc4', '#f2b705', '#e8a3b8', '#3b5b66', '#8fd0a0'];
    for (let px = -l / 2 + 0.45; px < l / 2 - 0.35; px += 0.72) {
      const largura = 0.42 + s() * 0.2;
      m.caixa(x + px, h + 1.82 - (0.55 + s() * 0.4), z, largura, 0.55, 0.02, cor(sortearItem(s, roupas)), FRENTE | TRAS);
    }
  }

  private antena(x: number, h: number, z: number): void {
    const m = this.opaco;
    m.caixa(x, h, z, 0.05, 1.5, 0.05, cor(COR.aco), APOIADA);
    // Parabólica: um cone raso virado para o alto, com as duas faces.
    const centro: V = [x, h + 1.45, z];
    const pt = (i: number): V => {
      const t = (i / 10) * Math.PI * 2;
      return [x + Math.cos(t) * 0.42, h + 1.72 + Math.sin(t) * 0.3, z + 0.2 - Math.sin(t) * 0.28];
    };
    for (let i = 0; i < 10; i++) {
      m.face(pt(i), pt(i + 1), centro, centro, cor('#b9c0c2'));
      m.face(pt(i + 1), pt(i), centro, centro, cor('#dfe3e4'));
    }
  }

  /** Porta, janela, garagem... no espaço da parede: z = 0 é o reboco, +Z é para fora. */
  private abertura(a: Abertura, casa: Casa): void {
    const m = this.opaco;
    const y = a.y + a.peitoril;
    const moldura = cor(casa.detalhe);
    const vidro = a.acesa ? this.aceso : this.vidro;
    const corVidro = cor(a.acesa ? '#ffdca0' : '#33525f');

    if (a.tipo === 'janela') {
      this.moldura(a.x, y, a.larg + 0.2, a.alt + 0.2, 0.1, moldura);
      vidro.cantos = uvDaJanela(1 + ((casa.semente + Math.round(a.x * 7 + a.y * 13 + 200)) % 400));
      vidro.caixa(a.x, y, 0.03, a.larg, a.alt, 0.02, corVidro, FRENTE);
      vidro.cantos = [0, 0, 1, 0, 1, 1, 0, 1];
      m.caixa(a.x, y, 0.05, 0.06, a.alt, 0.05, cor(COR.branco), BARRA);
      m.caixa(a.x, y - 0.16, 0.1, a.larg + 0.36, 0.08, 0.2, cor(COR.concreto), COLADA);
      if (a.grade) {
        const n = Math.round(a.larg / 0.2);
        for (let i = 0; i <= n; i++) m.caixa(a.x - a.larg / 2 + (i / n) * a.larg, y - 0.02, 0.13, 0.025, a.alt + 0.04, 0.025, cor(COR.escuro), BARRA);
        for (const k of [0.15, 0.85]) m.caixa(a.x, y + a.alt * k, 0.13, a.larg + 0.08, 0.03, 0.03, cor(COR.escuro), COLADA);
      }
      if (a.ar) {
        m.caixa(a.x + 0.2, y - 0.75, 0.2, 0.8, 0.5, 0.36, cor('#e4e6e3'), COLADA);
        m.caixa(a.x + 0.1, y - 0.7, 0.385, 0.42, 0.4, 0.02, cor('#5c666b'), FRENTE);
        m.caixa(a.x + 0.62, y - 0.75 - a.peitoril, 0.03, 0.04, a.peitoril + 0.4, 0.04, cor(COR.branco), BARRA);
      }
      return;
    }
    if (a.tipo === 'porta') {
      const madeira = cor(['#7a4630', '#2d6a6a', '#8c3b2a', '#4d5f3a'][casa.semente % 4] ?? COR.escuro);
      this.moldura(a.x, y, a.larg + 0.2, a.alt + 0.1, 0.14, moldura);
      m.caixa(a.x, y, 0.04, a.larg, a.alt, 0.06, madeira, FRENTE);
      for (const [px, py] of [[-0.22, 0.2], [0.22, 0.2], [-0.22, 1.15], [0.22, 1.15]] as const) {
        m.caixa(a.x + px, y + py, 0.08, 0.32, 0.8, 0.03, escurecer(madeira, 1.25), COLADA);
      }
      m.caixa(a.x + 0.4, y + 0.98, 0.12, 0.05, 0.14, 0.08, cor(COR.metal), COLADA);
      m.caixa(a.x, 0, 0.3, a.larg + 0.5, 0.06, 0.6, cor(COR.concreto), COLADA & ~BASE);
      // Marquise, número e luminária.
      m.caixa(a.x, y + a.alt + 0.18, 0.35, a.larg + 0.8, 0.1, 0.7, moldura, COLADA);
      m.caixa(a.x + 0.85, y + 1.55, 0.02, 0.32, 0.2, 0.04, cor('#1f4f8f'), COLADA);
      this.aceso.caixa(a.x - 0.8, y + 1.75, 0.07, 0.14, 0.2, 0.12, cor('#fff0c8'), COLADA);
      return;
    }
    if (a.tipo === 'garagem') {
      const ferro = cor(['#3b4a52', '#f5f0e4', '#6b3a2a'][casa.semente % 3] ?? COR.escuro);
      this.moldura(a.x, y, a.larg + 0.24, a.alt + 0.12, 0.12, moldura);
      m.tipo = P.ferro;
      m.caixa(a.x, y, 0.02, a.larg, a.alt, 0.04, escurecer(ferro, 0.55), FRENTE);
      const n = 12;
      for (let i = 0; i < n; i++) m.caixa(a.x - a.larg / 2 + ((i + 0.5) / n) * a.larg, y + 0.05, 0.07, 0.13, a.alt - 0.1, 0.05, ferro, BARRA);
      for (const k of [0.04, 0.5, 0.94]) m.caixa(a.x, y + (a.alt - 0.09) * k, 0.1, a.larg, 0.09, 0.05, ferro, COLADA);
      m.caixa(a.x, y, 0.13, 0.05, a.alt, 0.03, cor(COR.escuro), BARRA);
      m.tipo = P.liso;
      return;
    }
    if (a.tipo === 'varanda') {
      this.moldura(a.x, y, a.larg + 0.2, a.alt + 0.1, 0.1, moldura);
      vidro.cantos = uvDaJanela(1 + ((casa.semente + Math.round(a.x * 7 + a.y * 13 + 200)) % 400));
      vidro.caixa(a.x, y, 0.03, a.larg, a.alt, 0.02, corVidro, FRENTE);
      vidro.cantos = [0, 0, 1, 0, 1, 1, 0, 1];
      for (const k of [-0.5, 0, 0.5]) m.caixa(a.x + k * (a.larg - 0.07), y, 0.05, 0.07, a.alt, 0.05, cor(COR.branco), BARRA);
      return;
    }
    // Porta de enrolar.
    const [x0, l] = [a.x, a.larg];
    this.moldura(x0, y, l + 0.2, a.alt + 0.1, 0.12, cor(COR.aco));
    const aberta = a.acesa;
    const baixoPorta = aberta ? a.alt * 0.78 : 0;
    if (aberta) {
      // Loja acesa por dentro: fundo claro, prateleiras com produtos e balcão.
      this.aceso.caixa(x0, y, 0.02, l, a.alt, 0.02, cor('#c98f4e'), FRENTE, cor('#ffe6b0'));
      const produtos = ['#e5322d', '#2f7fc4', '#f2b705', '#3c9a4a', '#ffffff', '#e0568f'];
      for (let k = 0; k < 3; k++) {
        const py = y + 0.75 + k * 0.36;
        m.caixa(x0, py, 0.05, l * 0.9, 0.035, 0.05, cor('#7a5a3c'), COLADA);
        for (let i = 0; i < 9; i++) {
          const alto = 0.13 + ((i * 5 + k * 3 + casa.semente) % 4) * 0.03;
          m.caixa(x0 - l * 0.4 + i * l * 0.1, py + 0.035, 0.05, l * 0.07, alto, 0.04, cor(produtos[(i * 3 + k + casa.semente) % 6] ?? COR.branco), BARRA | TOPO);
        }
      }
      m.caixa(x0 - l * 0.12, y - 0.05, 0.13, l * 0.6, 0.62, 0.2, cor(casa.toldo ?? COR.aco), COLADA & ~BASE);
      m.caixa(x0 - l * 0.12, y + 0.57, 0.14, l * 0.64, 0.05, 0.26, cor(COR.branco), COLADA);
    }
    m.tipo = P.ferro;
    const laminas = Math.max(2, Math.round((a.alt - baixoPorta) / 0.17));
    const alturaLamina = (a.alt - baixoPorta) / laminas;
    for (let i = 0; i < laminas; i++) {
      const yl = y + baixoPorta + i * alturaLamina;
      const c = cor(COR.aco);
      // Cada lâmina é inclinada, para pegar luz como metal ondulado.
      m.face([x0 - l / 2, yl, 0.05], [x0 + l / 2, yl, 0.05], [x0 + l / 2, yl + alturaLamina, 0.1], [x0 - l / 2, yl + alturaLamina, 0.1], escurecer(c, 0.75), c);
    }
    m.tipo = P.liso;
  }

  /** Moldura em volta de um vão que começa em `y`. */
  private moldura(x: number, y: number, l: number, a: number, fundo: number, c: Color): void {
    const g = 0.1;
    for (const s of [-1, 1]) this.opaco.caixa(x + (s * (l - g)) / 2, y - 0.02, fundo / 2, g, a - 0.08, fundo, c, BARRA);
    this.opaco.caixa(x, y + a - g, fundo / 2, l, g, fundo, c, COLADA);
  }

  private fachada(casa: Casa, projeto: Projeto): void {
    const m = this.opaco;
    const l = casa.larg;
    const detalhe = cor(casa.detalhe);
    // Rodapé interrompido na porta, na garagem e nas portas da loja.
    const vaos = projeto.paredes.frente
      .filter((a) => a.y === 0 && a.tipo !== 'janela')
      .map((a) => [a.x - a.larg / 2 - 0.12, a.x + a.larg / 2 + 0.12] as const)
      .sort((a, b) => a[0] - b[0]);
    let x = -l / 2;
    for (const [de, ate] of [...vaos, [l / 2, l / 2] as const]) {
      if (de - x > 0.05) m.caixa((x + de) / 2, 0, 0.03, de - x, 0.55, 0.06, cor(COR.rodape), COLADA & ~BASE);
      x = ate;
    }
    for (let f = 1; f < casa.andares; f++) m.caixa(0, f * C.andar - 0.09, 0.04, l, 0.18, 0.08, detalhe, COLADA);
    // Pilastras nas pontas, em algumas casas.
    if (casa.semente % 3 === 0) {
      const h = alturaCasa(casa);
      for (const s of [-1, 1]) m.caixa((s * (l - 0.3)) / 2, 0, 0.05, 0.3, h, 0.1, detalhe, BARRA);
    }
    for (const y of projeto.varandas) this.varanda(y, l * 0.8, casa);
    if (casa.toldo) {
      this.toldo(casa, casa.toldo, true);
      const i = projeto.letreiro;
      const u = (i % 2) / 2;
      const v = 1 - (Math.floor(i / 2) + 1) / 8;
      const larg = 4.4;
      m.caixa(0, 2.47, 0.06, larg + 0.1, 0.6, 0.12, cor(COR.escuro), COLADA);
      const [x0, x1, y0, y1] = [-larg / 2, larg / 2, 2.5, 3.04];
      this.letreiro.face([x0, y0, 0.13], [x1, y0, 0.13], [x1, y1, 0.13], [x0, y1, 0.13], cor('#ffffff'), undefined,
        [u, v, u + 0.5, v, u + 0.5, v + 0.125, u, v + 0.125]);
    }
  }

  private varanda(y: number, l: number, casa: Casa): void {
    const m = this.opaco;
    const z = K.varanda;
    m.caixa(0, y - 0.12, z / 2, l, 0.16, z, cor('#d8cfc0'), COLADA);
    const corrimao = cor(casa.semente % 2 ? COR.branco : COR.escuro);
    m.caixa(0, y + 0.98, z - 0.04, l, 0.07, 0.08, corrimao);
    for (const s of [-1, 1]) m.caixa((s * (l - 0.08)) / 2, y + 0.98, z / 2, 0.08, 0.07, z, corrimao);
    const n = Math.round(l / 0.42);
    for (let i = 0; i <= n; i++) m.caixa(-l / 2 + 0.03 + (i / n) * (l - 0.06), y + 0.04, z - 0.04, 0.035, 0.94, 0.035, corrimao, BARRA | TRAS);
    for (const s of [-1, 1]) for (const k of [0.25, 0.6]) m.caixa((s * (l - 0.06)) / 2, y + 0.04, z * k, 0.035, 0.94, 0.035, corrimao, BARRA | TRAS);
    // Vasos de planta.
    for (const s of [-1, 1]) {
      if ((casa.semente >> (s + 2)) & 1) continue;
      m.cilindro(s * (l / 2 - 0.35), y + 0.04, z - 0.32, 0.12, 0.17, 0.3, 7, cor('#b0573a'));
      m.cilindro(s * (l / 2 - 0.35), y + 0.34, z - 0.32, 0.27, 0.08, 0.5, 6, cor('#3f8f4a'));
    }
  }

  private toldo(casa: Casa, tinta: string, perto: boolean): void {
    const m = this.opaco;
    const l = casa.larg - 0.7;
    const n = perto ? 12 : 1;
    const [ya, yb, z] = [2.46, 2.14, K.toldo];
    for (let i = 0; i < n; i++) {
      const x0 = -l / 2 + (i / n) * l;
      const x1 = x0 + l / n;
      const c = cor(perto && i % 2 ? '#fff8ec' : tinta);
      m.face([x0, yb, z], [x1, yb, z], [x1, ya, 0.08], [x0, ya, 0.08], c);
      m.face([x1, yb - 0.02, z], [x0, yb - 0.02, z], [x0, ya - 0.02, 0.08], [x1, ya - 0.02, 0.08], escurecer(c, 0.7));
      if (!perto) continue;
      // Babado da frente, um pouco pontudo.
      const meio = (x0 + x1) / 2;
      m.face([x0, yb - 0.16, z], [meio, yb - 0.24, z], [meio, yb, z], [x0, yb, z], c);
      m.face([meio, yb - 0.24, z], [x1, yb - 0.16, z], [x1, yb, z], [meio, yb, z], c);
      m.face([x1, yb - 0.16, z - 0.01], [x0, yb - 0.16, z - 0.01], [x0, yb, z - 0.01], [x1, yb, z - 0.01], escurecer(c, 0.7));
    }
    if (perto) for (const s of [-1, 1]) m.caixa((s * l) / 2, yb - 0.03, z / 2, 0.03, 0.03, z, cor(COR.aco));
  }
}

/**
 * Todas as casas de uma quadra, já juntas em poucas malhas.
 * As posições são relativas ao centro da quadra, com y = 0 no asfalto.
 */
export function criarCasas(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  if (quadra.casas.length === 0) return grupo;
  const pedreiro = new Pedreiro(quadra);
  for (const casa of quadra.casas) pedreiro.casa(casa, nivel === 'perto');
  const m = pegarMateriais();
  for (const [malha, material, sombra] of [
    [pedreiro.opaco, m.opaco, true], [pedreiro.vidro, m.vidro, false],
    [pedreiro.aceso, m.aceso, false], [pedreiro.letreiro, m.letreiro, false],
  ] as const) {
    if (malha.posicoes.length === 0) continue;
    const objeto = new Mesh(malha.geometria(), material);
    objeto.castShadow = sombra;
    objeto.receiveShadow = true;
    grupo.add(objeto);
  }
  return grupo;
}
