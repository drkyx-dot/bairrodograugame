import {
  Euler,
  Bone, BoxGeometry, CapsuleGeometry, Color, CylinderGeometry, Group, Matrix4, Mesh, Object3D, Quaternion, Skeleton, SkinnedMesh, Sphere, SphereGeometry, TorusGeometry,
  Vector3, type BufferGeometry,
} from 'three';
import { ANIMACAO as A } from '../config/ajustes';
import { FEMININO, JUNTAS as J, PUNHO_MOTO, TORNOZELO } from '../config/corpo';
import { ROSTO } from '../config/rosto';
import type { NivelQualidade } from '../config/qualidade';
import { limitar, misturar, suavizar } from '../core/matematica';
import { descartar } from '../world/nivel';
import { MATERIAL_CORES } from '../world/natureza';
import { geometriaDaArma, geometriaDoCopo } from './adereco';
import { geometriaDaBag } from './bag';
import { juntarComTinta, MaterialPaleta, type Tinta } from '../world/paleta';
import { cabeloRente, cachos, cachosPresos, mecha, montarCorpo, topoCrespo } from './corpo';
import { ESTAMPAS, MaterialPessoa, type Estampa, type Feitio } from './material-pessoa';

/** Cores e feitio da roupa. O que faltar usa o visual de fábrica. */
export interface Aparencia {
  /** Sem isto, o corpo é o masculino. */
  corpo?: 'masculino' | 'feminino';
  camisa?: string;
  faixa?: string;
  calca?: string;
  /** Canela e antebraço: da cor da roupa, viram calça e manga compridas. */
  perna?: string;
  braco?: string;
  tenis?: string;
  capacete?: string;
  pele?: string;
  bone?: string;
  cabelo?: string;
  sola?: string;
  /** Segunda cor do boné ou da touca, e do capacete. */
  friso?: string;
  frisoCapacete?: string;
  /** Com uma cor, ele usa óculos ou corrente. */
  oculos?: string;
  corrente?: string;
  /** Uma cor: ele usa um brinco em cada orelha. */
  brinco?: string;
  modeloOculos?: 'comum' | 'lupa' | 'redondo';
  modeloCorrente?: 'delicada' | 'fina' | 'grossa';
  modeloBrinco?: 'ponto' | 'argola';
  /** Feitio das peças: muda a forma. Sem isto, vale a roupa de sempre. */
  molde?: 'camiseta' | 'regata' | 'listrada' | 'time' | 'comprida' | 'moletom' | 'jaqueta' | 'corta-vento' | 'vento-aberto' | 'lisa' | 'social';
  barra?: 'bermuda' | 'jeans' | 'skinny' | 'moletom' | 'cargo';
  calcado?: 'tenis' | 'chinelo' | 'cano-alto' | 'slide';
  chapeu?: 'bone' | 'bone-tras' | 'aba-reta' | 'touca' | 'pescador' | 'bandana' | 'nada';
  corte?: 'degrade' | 'curto' | 'raspado' | 'black' | 'trancas' | 'comprido' | 'moicano' | 'topete' | 'nago' | 'dreads' | 'cacheado' | 'coque' | 'rabo' | 'cachos-longos';
  casco?: 'fechado' | 'aberto' | 'trilha';
  /** Só pintura: não mudam a forma. Barba, calça com rasgos e tênis com recortes da cor da sola. */
  barba?: 'nenhuma' | 'cavanhaque' | 'cheia' | 'bigode';
  /** Desenho do pano: na camisa, com a cor da `faixa`; na calça, com um tom mais claro dela mesma. */
  estampa?: Estampa;
  estampaCalca?: Estampa;
  rasgado?: boolean;
  doisTons?: boolean;
  /** Mostra os dentes. Sem isto, a boca fica fechada. */
  sorriso?: boolean;
}

/** O que ele faz durante a ligação do QG. */
export type GestoLigacao = 'espera' | 'ouve' | 'fala' | 'comemora' | 'apavora';

/** Como cada um dança no baile. */
export type PassoDeDanca = 'passinho' | 'gingado' | 'pulo' | 'maos-pro-alto' | 'robo' | 'moonwalk' | 'samba' | 'frevo' | 'ginga' | 'treme';

/** Braços do robô: a cada batida ele trava em uma destas poses. Mãos: [direita (-X), esquerda (+X)]. */
const ROBO: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[] = [
  [[-0.26, 1.12, 0.3], [0.3, 0.92, 0.1]], [[-0.3, 1.62, 0.2], [0.3, 1.12, 0.3]], [[-0.26, 1.12, 0.3], [0.3, 1.62, 0.2]], [[-0.52, 1.36, 0.12], [0.52, 1.36, 0.12]],
];

/** Uma parte do corpo que o ragdoll transforma em corpo físico. */
export interface Parte {
  grupo: Object3D;
  /** Índice da parte a que se prende na física. */
  pai: number | null;
  /** Índice do grupo de cima no modelo (null = raiz). */
  encaixe: number | null;
  /** Cápsula de colisão, ao longo do eixo Y do grupo. */
  raio: number;
  meiaAltura: number;
  centroY: number;
  /** Limites da dobra (rad), para joelhos e cotovelos. */
  dobra: readonly [number, number] | null;
}

export interface PosePiloto {
  mao: (lado: number) => readonly [number, number, number];
  pe: (lado: number) => readonly [number, number, number];
  /** 0 sentado, 1 em pé no banco. */
  emPe: number;
  /** 0 com as duas mãos no guidão, 1 com a esquerda solta. */
  maoSolta: number;
  /** Inclinação extra do tronco para trás durante o grau. */
  grau: number;
  /** Ângulo do guidão (positivo para a direita): os ombros giram com ele. */
  esterco?: number;
  /** Inclinação da moto (positiva para a direita): a cabeça fica mais em pé e olha para a curva. */
  curva?: number;
  /** Corpo jogado para a frente (1, freando) ou para trás (-1, acelerando). */
  corpo?: number;
  /** Quanto o quadril desce para o pé alcançar o chão (m). */
  baixo?: number;
  /** Onde o quadril fica nesta moto e quanto o tronco se debruça (rad). */
  assento?: { y: number; z: number; tronco: number; joelho?: number };
}

const BRACO = [J.braco, J.mao] as const;
const PERNA = [J.coxa, J.sola] as const;
const ALTURA_CINTURA = J.cintura;
/** Altura do pescoço no tronco: a cabeça gira a partir daqui. */
const PESCOCO = J.pescoco;

type P3 = readonly [number, number, number];
/** Um momento da animação de levantar. Posições no espaço do personagem; mãos e pés: [direita (-X), esquerda (+X)]. */
interface Quadro {
  t: number;
  cintura: readonly [number, number];
  tronco: number;
  maos: readonly [P3, P3];
  pes: readonly [P3, P3];
}
const EM_PE: Quadro = {
  t: 1, cintura: [ALTURA_CINTURA, 0], tronco: 0.03,
  maos: [[-0.29, 0.83, 0.05], [0.29, 0.83, 0.05]], pes: [[-0.1, 0.02, 0], [0.1, 0.02, 0]],
};
/** De bruços: empurra o chão, fica de quatro, apoia um joelho e sobe. */
const DE_BRUCOS: readonly Quadro[] = [
  { t: 0.16, cintura: [0.17, 0], tronco: 1.5, maos: [[-0.36, 0.07, 0.5], [0.36, 0.07, 0.5]], pes: [[-0.13, 0.08, -0.85], [0.13, 0.08, -0.85]] },
  { t: 0.42, cintura: [0.46, -0.12], tronco: 1.2, maos: [[-0.27, 0.07, 0.4], [0.27, 0.07, 0.4]], pes: [[-0.13, 0.09, -0.52], [0.13, 0.09, -0.52]] },
  { t: 0.66, cintura: [0.52, -0.1], tronco: 0.6, maos: [[-0.16, 0.52, 0.28], [0.3, 0.25, 0.36]], pes: [[-0.13, 0.03, 0.24], [0.13, 0.09, -0.48]] },
  { t: 0.84, cintura: [0.74, -0.03], tronco: 0.42, maos: [[-0.2, 0.62, 0.24], [0.3, 0.6, 0.18]], pes: [[-0.12, 0.02, 0.1], [0.12, 0.03, -0.18]] },
  EM_PE,
];
/** De costas: senta apoiado nas mãos, junta os pés, agacha e sobe. */
const DE_COSTAS: readonly Quadro[] = [
  { t: 0.16, cintura: [0.17, -0.5], tronco: -1.5, maos: [[-0.42, 0.07, -0.62], [0.42, 0.07, -0.62]], pes: [[-0.13, 0.06, 0.34], [0.13, 0.06, 0.34]] },
  { t: 0.42, cintura: [0.17, -0.5], tronco: -0.25, maos: [[-0.32, 0.07, -0.84], [0.32, 0.07, -0.84]], pes: [[-0.14, 0.03, 0.03], [0.14, 0.03, 0.03]] },
  { t: 0.66, cintura: [0.38, -0.24], tronco: 0.75, maos: [[-0.24, 0.36, 0.28], [0.24, 0.36, 0.28]], pes: [[-0.14, 0.02, 0.02], [0.14, 0.02, 0.02]] },
  { t: 0.84, cintura: [0.7, -0.1], tronco: 0.5, maos: [[-0.24, 0.55, 0.2], [0.24, 0.55, 0.2]], pes: [[-0.12, 0.02, 0.01], [0.12, 0.02, 0.01]] },
  EM_PE,
];
/** Rendição: mãos para cima, um joelho, o outro, e mãos na nuca. */
const RENDIDO: readonly Quadro[] = [
  { ...EM_PE, t: 0 },
  { t: 0.24, cintura: [0.91, 0], tronco: -0.04, maos: [[-0.34, 1.72, 0.12], [0.34, 1.72, 0.12]], pes: [[-0.11, 0.02, 0], [0.11, 0.02, 0]] },
  { t: 0.46, cintura: [0.6, -0.04], tronco: 0.16, maos: [[-0.36, 1.4, 0.16], [0.36, 1.4, 0.16]], pes: [[-0.12, 0.02, 0.3], [0.12, 0.1, -0.42]] },
  { t: 0.68, cintura: [0.47, 0], tronco: 0.05, maos: [[-0.32, 1.24, 0.1], [0.32, 1.24, 0.1]], pes: [[-0.12, 0.07, -0.42], [0.12, 0.07, -0.42]] },
  { t: 0.86, cintura: [0.45, -0.02], tronco: 0.12, maos: [[-0.1, 1.14, -0.1], [0.1, 1.14, -0.1]], pes: [[-0.12, 0.07, -0.43], [0.12, 0.07, -0.43]] },
  { t: 1, cintura: [0.45, -0.02], tronco: 0.16, maos: [[-0.1, 1.13, -0.08], [0.1, 1.13, -0.08]], pes: [[-0.12, 0.07, -0.43], [0.12, 0.07, -0.43]] },
];
const suave = (t: number): number => t * t * (3 - 2 * t);
const misturar3 = (a: P3, b: P3, t: number): Vector3 => new Vector3(...a).lerp(new Vector3(...b), t);

/** Ordem das tintas na paleta do boneco. */
const TINTAS = [
  'pele', 'camisa', 'faixa', 'perna', 'braco', 'casco', 'bermuda', 'tenis', 'bone', 'cabelo', 'olhos', 'sola', 'visor',
  'friso', 'frisoCasco', 'oculos', 'corrente', 'labio', 'branco', 'brinco',
] as const;
export type NomeTinta = (typeof TINTAS)[number];
export const numeroDaTinta = (nome: NomeTinta): number => TINTAS.indexOf(nome);

/** A cor da pele, mais escura e avermelhada. */
const corDoLabio = (pele: string, feminino: boolean): string => `#${new Color(pele).lerp(new Color(feminino ? '#8f2a35' : '#7a2b2b'), feminino ? 0.55 : 0.38).getHexString()}`;

function tintasDe(a: Aparencia): Tinta[] {
  const pele: Tinta = { cor: a.pele ?? '#a8693f', aspereza: 0.7 };
  const pano = (cor: string, aspereza = 0.85): Tinta => ({ cor, aspereza });
  const bone = a.bone ?? '#ff5a3c';
  const todas: Record<NomeTinta, Tinta> = {
    pele, camisa: pano(a.camisa ?? '#17a7a0'), faixa: pano(a.faixa ?? '#fff8ec'),
    perna: a.perna ? pano(a.perna) : pele, braco: a.braco ? pano(a.braco) : pele,
    casco: pano(a.capacete ?? '#fff8ec', 0.5), bermuda: pano(a.calca ?? '#29384f', 0.95), tenis: pano(a.tenis ?? '#f4f4f0', 0.6),
    bone: pano(bone), cabelo: pano(a.cabelo ?? '#2a1c14', 1), olhos: pano('#2a1c14', 1), sola: pano(a.sola ?? '#d9573f', 0.9),
    visor: pano('#16252b', 0.12), friso: pano(a.friso ?? bone), frisoCasco: pano(a.frisoCapacete ?? bone),
    labio: { cor: corDoLabio(pele.cor, a.corpo === 'feminino'), aspereza: 0.55 }, branco: pano('#e9e4da', 0.3),
    oculos: pano(a.oculos ?? '#17191c', 0.12), corrente: { cor: a.corrente ?? '#cfd5d8', aspereza: 0.3, metal: 0.35 },
    brinco: { cor: a.brinco ?? '#cfd5d8', aspereza: 0.25, metal: 0.3 },
  };
  return TINTAS.map((nome) => todas[nome]);
}

/** O que o material da pessoa pinta por cima das cores. */
const feitioDe = (a: Aparencia): Feitio => ({
  feminino: a.corpo === 'feminino', jaqueta: a.molde === 'corta-vento' ? 1 : a.molde === 'vento-aberto' ? 2 : 0, rasgado: !!a.rasgado, doisTons: !!a.doisTons, degrade: a.corte === 'degrade',
  barba: ({ nenhuma: 0, cavanhaque: 1, cheia: 2, bigode: 3 } as const)[a.barba ?? 'nenhuma'], sorriso: a.sorriso ? 1 : 0,
  estampa: a.estampa ? ESTAMPAS.indexOf(a.estampa) + 1 : 0, estampaCalca: a.estampaCalca ? ESTAMPAS.indexOf(a.estampaCalca) + 1 : 0, comprida: !!a.perna, golaAberta: a.molde === 'social',
});

/** O corpo é uma peça só, presa ao esqueleto; chapéu e capacete são peças duras na cabeça. */
type NomeParte = 'corpo' | 'bone' | 'capacete';
type Por = (geometria: BufferGeometry, tinta: NomeTinta, x?: number, y?: number, z?: number) => Object3D;

/** Só o que muda a forma. As cores ficam na paleta. */
export interface Forma {
  molde: NonNullable<Aparencia['molde']> | 'faixa';
  barra: NonNullable<Aparencia['barra']>;
  calcado: NonNullable<Aparencia['calcado']>;
  chapeu: NonNullable<Aparencia['chapeu']>;
  corte: NonNullable<Aparencia['corte']>;
  casco: NonNullable<Aparencia['casco']>;
  oculos: false | NonNullable<Aparencia['modeloOculos']>;
  corrente: false | NonNullable<Aparencia['modeloCorrente']>;
  brinco: false | NonNullable<Aparencia['modeloBrinco']>;
  corpo: NonNullable<Aparencia['corpo']>;
}
const formaDe = (a: Aparencia): Forma => ({
  molde: a.molde ?? (a.faixa ? 'faixa' : 'camiseta'), barra: a.barra ?? 'bermuda', calcado: a.calcado ?? 'tenis',
  chapeu: a.chapeu ?? 'bone', corte: a.corte ?? 'curto', casco: a.casco ?? 'fechado', oculos: a.oculos ? a.modeloOculos ?? 'comum' : false,
  corrente: a.corrente ? a.modeloCorrente ?? 'fina' : false, brinco: a.brinco ? a.modeloBrinco ?? 'ponto' : false, corpo: a.corpo ?? 'masculino',
});

/** De que cada parte depende: duas roupas que não mexem nela usam o mesmo molde. */
const DEPENDE: Readonly<Record<NomeParte, readonly (keyof Forma)[]>> = {
  corpo: ['corpo', 'molde', 'corrente', 'barra', 'calcado', 'corte', 'oculos', 'brinco'], bone: ['chapeu', 'corte'], capacete: ['casco'],
};

/** Geometrias já prontas, que todos os bonecos dividem: montar uma vez demora, reaproveitar é de graça. */
const moldesProntos = new Map<string, BufferGeometry>();

/** Nas qualidades leves as pessoas têm menos triângulos. Vale para quem nasce ou troca de roupa daqui em diante. */
let corpoLeve = false;
export function qualidadeDasPessoas(nivel: NivelQualidade): void {
  corpoLeve = nivel !== 'media' && nivel !== 'alta';
}

function pegarMolde(parte: NomeParte, forma: Forma): BufferGeometry {
  const chave = [parte, parte === 'corpo' && corpoLeve, ...DEPENDE[parte].map((k) => forma[k])].join(' ');
  let pronto = moldesProntos.get(chave);
  if (!pronto) {
    pronto = parte === 'corpo' ? montarCorpo(forma, TINTAS, corpoLeve ? 'leve' : 'completo') : costurar(parte, forma);
    moldesProntos.set(chave, pronto);
  }
  return pronto;
}

function costurar(parte: 'bone' | 'capacete', forma: Forma): BufferGeometry {
  const pecas: { geometria: BufferGeometry; tinta: number; lugar: Object3D }[] = [];
  COSTURA[parte]((geometria, tinta, x = 0, y = 0, z = 0) => {
    const lugar = new Object3D();
    lugar.position.set(x, y, z);
    pecas.push({ geometria, tinta: TINTAS.indexOf(tinta), lugar });
    return lugar;
  }, forma);
  return juntarComTinta(pecas.map(({ geometria, tinta, lugar }) => {
    lugar.updateMatrix();
    return { geometria: geometria.applyMatrix4(lugar.matrix), tinta };
  }));
}

/** Calota de cabelo ou de touca, um pouco caída para trás. */
const calota = (raio: number, ate = Math.PI / 2): SphereGeometry => new SphereGeometry(raio, 16, 8, 0, Math.PI * 2, 0, ate);

/** Aba em meia-lua, com o lado reto encostado na testa. `sentido`: 1 para a frente, -1 para trás. */
const aba = (larg: number, comprida: number, grossa: number, sentido = 1): CylinderGeometry =>
  new CylinderGeometry(1, 1, grossa, 18, 1, false, -Math.PI / 2, Math.PI).scale(larg, 1, comprida).rotateY(sentido > 0 ? 0 : Math.PI) as CylinderGeometry;

/** O que o corte tem por cima da cabeça. Com chapéu, fica embaixo dele. */
function penteado(peca: Por, corte: Forma['corte']): void {
  const por = (g: BufferGeometry): void => void peca(g, 'cabelo', 0, -ALTURA_CINTURA, 0);
  if (corte === 'moicano') por(mecha(0, 0.6, 3.3, 44, 0.027, (t) => 0.056 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.84)) ** 0.6 * (0.86 + 0.14 * Math.abs(Math.sin(t * 34)))));
  else if (corte === 'topete') por(mecha(0, 0.56, 2.5, 30, 0.074, (t) => (0.016 + 0.044 * Math.exp(-(((t - 0.13) / 0.24) ** 2))) * (0.95 + 0.05 * Math.sin(t * 40)) * Math.min(1, (1 - t) * 4)));
  else if (corte === 'nago') for (let k = -3; k <= 3; k++) por(mecha(k * 0.27, 0.64 + Math.abs(k) * 0.05, 3.42, 60, 0.0125, (t) => 0.0095 + 0.007 * Math.abs(Math.sin(t * 62))));
  else if (corte === 'dreads') for (let k = -3; k <= 3; k++) por(mecha(k * 0.3, 0.64 + Math.abs(k) * 0.05, 3.0, 34, 0.017, (t) => 0.021 + 0.004 * Math.sin(t * 40 + k)));
  else if (corte === 'cacheado') por(cachos(120, 0.0215));
  else if (corte === 'cachos-longos') por(cachosPresos());
  else if (corte === 'coque') {
    peca(new SphereGeometry(0.046, 16, 12), 'cabelo', 0, 0.857, -0.05).scale.set(1, 0.86, 1);
    peca(new TorusGeometry(0.03, 0.007, 6, 18).rotateX(Math.PI / 2), 'visor', 0, 0.827, -0.045).rotation.x = -0.35;
  }
}

/** Como o chapéu e o capacete são montados. Medidas a partir da cintura. */
const COSTURA: Readonly<Record<'bone' | 'capacete', (peca: Por, f: Forma) => void>> = {
  /** O que fica por fora da cabeça e some embaixo do capacete: chapéu e volume do cabelo. */
  bone: (peca, { chapeu, corte }) => {
    if (chapeu === 'bone') {
      peca(calota(0.139), 'bone', 0, 0.745, -0.005);
      peca(aba(0.098, 0.15, 0.011), 'bone', 0, 0.757, 0.092).rotation.x = 0.1;
    } else if (chapeu === 'bone-tras') {
      peca(calota(0.139), 'bone', 0, 0.745, -0.005);
      peca(aba(0.098, 0.145, 0.011, -1), 'bone', 0, 0.757, -0.098).rotation.x = -0.2;
      peca(new CylinderGeometry(0.1405, 0.1405, 0.014, 16, 1, true), 'friso', 0, 0.752, -0.005);
    } else if (chapeu === 'aba-reta') {
      peca(calota(0.143), 'bone', 0, 0.75, -0.005).scale.set(1, 1.1, 1);
      peca(aba(0.112, 0.165, 0.009), 'friso', 0, 0.757, 0.088);
      peca(new CylinderGeometry(0.018, 0.018, 0.012, 10), 'friso', 0, 0.907, -0.005);
      peca(new BoxGeometry(0.075, 0.05, 0.012), 'friso', 0, 0.82, 0.128).rotation.x = -0.3;
    } else if (chapeu === 'touca') {
      peca(calota(0.142), 'bone', 0, 0.75, -0.01).scale.set(1, 1.22, 1.02);
      peca(new CylinderGeometry(0.1455, 0.143, 0.055, 18), 'friso', 0, 0.76, -0.01).scale.set(1, 1, 1.02);
    } else if (chapeu === 'pescador') {
      // Copa de lados quase retos e topo chato.
      peca(new CylinderGeometry(0.112, 0.136, 0.092, 30, 1, true), 'bone', 0, 0.806, -0.004);
      peca(calota(0.1125), 'bone', 0, 0.8515, -0.004).scale.set(1, 0.16, 1);
      // Aba caída, com o lado de baixo.
      for (const s of [1, -1]) {
        const g = new CylinderGeometry(0.136, 0.176, 0.052, 30, 1, true).scale(s, 1, 1);
        g.computeVertexNormals();
        peca(g, 'bone', 0, 0.737 - (s < 0 ? 0.004 : 0), -0.004);
      }
      peca(new CylinderGeometry(0.1325, 0.1372, 0.018, 30, 1, true), 'friso', 0, 0.775, -0.004);
    } else if (chapeu === 'bandana') {
      peca(calota(0.139), 'bone', 0, 0.748, 0.002).scale.set(0.87, 0.74, 0.97);
      peca(new CylinderGeometry(0.1355, 0.1345, 0.034, 26, 1, true), 'friso', 0, 0.758, 0.002).scale.set(0.905, 1, 1.01);
      peca(new SphereGeometry(0.019, 8, 6), 'friso', 0, 0.752, -0.138);
      for (const s of [-1, 1]) peca(new BoxGeometry(0.03, 0.1, 0.005), 'friso', s * 0.02, 0.7, -0.147).rotation.set(0.14, 0, s * 0.3);
    } else if (corte === 'degrade') {
      peca(topoCrespo(), 'cabelo', 0, -ALTURA_CINTURA, 0);
    } else {
      const volume = {
        raspado: 0.003, curto: 0.016, black: 0.012, trancas: 0.011, comprido: 0.014, moicano: 0.003, topete: 0.008, nago: 0.003, dreads: 0.009, cacheado: 0.01, coque: 0.009, rabo: 0.011, 'cachos-longos': 0.009,
      }[corte];
      peca(cabeloRente(volume, corte === 'cachos-longos'), 'cabelo', 0, -ALTURA_CINTURA, 0);
    }
    if (chapeu === 'nada') penteado(peca, corte);
    if (corte === 'black') {
      // Com chapéu, o volume aparece só dos lados e atrás.
      const solto = chapeu === 'nada';
      peca(new SphereGeometry(solto ? 0.2 : 0.165, 16, 12), 'cabelo', 0, solto ? 0.795 : 0.69, solto ? -0.052 : -0.06).scale.set(1.02, solto ? 0.92 : 0.72, 0.92);
    }
  },
  capacete: (peca, { casco }) => {
    const curva = (o: Object3D): void => void o.scale.set(0.95, 1.02, 1.1);
    // Viseira: um pedaço da mesma esfera, um pouco maior, com moldura e queixeira.
    const faixaDaEsfera = (raio: number, largo: number, de: number, alt: number): SphereGeometry =>
      new SphereGeometry(raio, 18, 5, Math.PI / 2 - largo, largo * 2, de, alt);
    if (casco === 'aberto') {
      const topo = peca(calota(0.172, Math.PI * 0.56), 'casco', 0, 0.735, -0.008);
      curva(topo);
      topo.rotation.x = -0.16;
      const borda = peca(new TorusGeometry(0.17, 0.01, 6, 26).rotateX(Math.PI / 2), 'frisoCasco', 0, 0.713, -0.012);
      borda.scale.set(0.95, 1, 1.1);
      borda.rotation.x = -0.16;
      peca(new BoxGeometry(0.2, 0.014, 0.09), 'frisoCasco', 0, 0.768, 0.205).rotation.x = 0.12;
      for (const s of [-1, 1]) peca(new CapsuleGeometry(0.009, 0.13, 3, 6), 'visor', s * 0.108, 0.63, 0.02).rotation.z = s * -0.28;
      return;
    }
    curva(peca(new SphereGeometry(0.17, 24, 16), 'casco', 0, 0.72, 0));
    if (casco === 'trilha') {
      // Sem viseira: abertura escura com óculos, queixeira comprida e pala.
      curva(peca(faixaDaEsfera(0.1745, 1.1, 1.1, 0.74), 'visor', 0, 0.72, 0));
      curva(peca(faixaDaEsfera(0.18, 0.86, 1.26, 0.38), 'frisoCasco', 0, 0.72, 0));
      peca(new SphereGeometry(0.08, 14, 10), 'casco', 0, 0.625, 0.165).scale.set(1.15, 0.62, 1.05);
      for (const s of [-1, 1]) peca(new BoxGeometry(0.02, 0.028, 0.05), 'visor', s * 0.045, 0.63, 0.235).rotation.y = s * 0.45;
      peca(new BoxGeometry(0.2, 0.016, 0.2), 'frisoCasco', 0, 0.892, 0.165).rotation.x = -0.2;
      for (const s of [-1, 1]) peca(new BoxGeometry(0.014, 0.05, 0.17), 'casco', s * 0.1, 0.87, 0.12).rotation.x = -0.2;
      return;
    }
    curva(peca(faixaDaEsfera(0.1735, 1.24, 1.14, 0.7), 'frisoCasco', 0, 0.72, 0));
    curva(peca(faixaDaEsfera(0.177, 1.16, 1.19, 0.6), 'visor', 0, 0.72, 0));
    peca(new BoxGeometry(0.075, 0.03, 0.02), 'visor', 0, 0.625, 0.158);
    // Faixa de corrida, rente ao casco: a viseira e a moldura passam por cima.
    curva(peca(new CylinderGeometry(0.1718, 0.1718, 0.05, 32, 1, true).rotateZ(Math.PI / 2), 'frisoCasco', 0, 0.72, 0));
  },
};

/** Aponta um membro de duas partes para `alvo` (no espaço do pai) e calcula a dobra. */
function alcancar(base: Object3D, dobra: Object3D, alvo: Vector3, tamanhos: readonly [number, number], sentido: number): void {
  const [a, b] = tamanhos;
  const direcao = alvo.clone().sub(base.position);
  const d = limitar(direcao.length(), Math.abs(a - b) + 0.01, (a + b) * 0.998);
  const angulo = Math.acos(limitar((d * d - a * a - b * b) / (2 * a * b), -1, 1)) * sentido;
  // Onde a ponta do membro fica antes de girar a base.
  const ponta = new Vector3(0, -a - b * Math.cos(angulo), -b * Math.sin(angulo)).normalize();
  base.quaternion.copy(new Quaternion().setFromUnitVectors(ponta, direcao.normalize()));
  dobra.rotation.set(angulo, 0, 0);
}

/**
 * Como `alcancar`, mas com o cotovelo apontado para `fora`: para mãos perto da cabeça. `peso` mistura com a pose atual.
 */
function alcancarAberto(base: Object3D, dobra: Object3D, alvo: Vector3, tamanhos: readonly [number, number], fora: Vector3, peso: number): void {
  const [a, b] = tamanhos;
  const direcao = alvo.clone().sub(base.position);
  const d = limitar(direcao.length(), Math.abs(a - b) + 0.01, (a + b) * 0.998);
  direcao.normalize();
  const lado = fora.clone().addScaledVector(direcao, -fora.dot(direcao)).normalize();
  const noOmbro = Math.acos(limitar((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  const cima = direcao.clone().multiplyScalar(Math.cos(noOmbro)).addScaledVector(lado, Math.sin(noOmbro));
  const baixo = direcao.multiplyScalar(d).addScaledVector(cima, -a).normalize();
  const y = cima.clone().negate();
  const z = baixo.clone().addScaledVector(cima, -baixo.dot(cima)).normalize();
  const giro = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
  base.quaternion.slerp(giro, peso);
  dobra.rotation.x = misturar(dobra.rotation.x, -Math.acos(limitar(baixo.dot(cima), -1, 1)), peso);
}

/** Como `alcancar`, para a perna, mas com o joelho à distância `fora` do meio da moto: assim ele abraça o tanque por fora. */
function alcancarPorFora(base: Object3D, dobra: Object3D, alvo: Vector3, tamanhos: readonly [number, number], lado: number, fora: number): void {
  const [a, b] = tamanhos;
  const rumo = alvo.clone().sub(base.position);
  const d = limitar(rumo.length(), Math.abs(a - b) + 0.01, (a + b) * 0.998);
  rumo.normalize();
  const noQuadril = Math.acos(limitar((a * a + d * d - b * b) / (2 * a * d), -1, 1));
  // O joelho fica em um círculo em volta da linha do quadril ao pé: `frente` é a ponta de cima dele e `aberto`, a de fora.
  const frente = new Vector3(0, 0, 1).addScaledVector(rumo, -rumo.z).normalize();
  const aberto = new Vector3(lado, 0, 0);
  aberto.addScaledVector(rumo, -aberto.dot(rumo)).addScaledVector(frente, -aberto.dot(frente)).normalize();
  const raio = a * Math.sin(noQuadril);
  const falta = fora - lado * (base.position.x + rumo.x * a * Math.cos(noQuadril));
  const [fx, ax] = [frente.x * lado, aberto.x * lado];
  const giro = Math.asin(limitar(falta / (raio * Math.hypot(fx, ax) || 1), -0.95, 0.95)) - Math.atan2(fx, ax);
  const coxa = rumo.clone().multiplyScalar(Math.cos(noQuadril))
    .addScaledVector(frente, Math.sin(noQuadril) * Math.cos(giro)).addScaledVector(aberto, Math.sin(noQuadril) * Math.sin(giro));
  const canela = rumo.multiplyScalar(d).addScaledVector(coxa, -a).normalize();
  const y = coxa.clone().negate();
  const z = canela.clone().addScaledVector(coxa, -canela.dot(coxa)).normalize().negate();
  base.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(z), y, z));
  dobra.rotation.set(Math.acos(limitar(canela.dot(coxa), -1, 1)), 0, 0);
}

/** Até onde o corpo pode ir em volta da cintura (m): usado para saber se ele aparece na tela. */
const RAIO_CORPO = 1.5;

/**
 * Personagem feito por código. Olha para +Z, com os pés em y = 0.
 * O esqueleto é uma árvore de ossos (ombro > cotovelo > mão, quadril > joelho > pé) e o corpo é uma malha só,
 * que acompanha os ossos: a pele e o pano dobram nas juntas.
 */
const ARMA_NO_PEITO = new Quaternion().setFromEuler(new Euler(0.55, 1.15, 0));
const ARMA_MIRANDO = new Quaternion();
/** Onde cada mão pega a arma, no espaço dela: direita no punho, esquerda na frente. */
const PUNHOS_DA_ARMA: readonly [P3, P3] = [[0, -0.07, -0.07], [0.01, -0.03, 0.24]];

export class ModeloPersonagem {
  readonly raiz = new Group();
  readonly partes: Parte[] = [];
  private readonly capacete: Mesh;
  private readonly bone: Mesh;
  private readonly corpo: SkinnedMesh;
  private readonly tronco = new Bone();
  private readonly cabeca = new Bone();
  private readonly bracos: { ombro: Bone; cotovelo: Bone; mao: Bone; lado: number }[] = [];
  private readonly pernas: { quadril: Bone; joelho: Bone; pe: Bone; lado: number }[] = [];
  private readonly repouso: Vector3[];
  private readonly material: MaterialPessoa;
  private readonly materialCabeca: MaterialPaleta;
  private fase = 0;
  private balanco = 0;
  private noAr = 0;
  private tempo = 0;
  private sorriso = 0;
  private sorrisoAgora = 0;
  private proximaPiscada: number = ROSTO.pisca.cada;
  /** Celular na mão, criado na primeira ligação. */
  private aparelho: Mesh | null = null;
  /** Mochila das entregas, criada na primeira vez. */
  private bag: Mesh | null = null;
  /** Arma de quem vigia o morro e copo de quem está no bar. */
  private arma: Mesh | null = null;
  private copo: Mesh | null = null;
  /** Agachado: o que foi pedido e quanto já desceu (0 a 1). */
  private querBaixo = false;
  private baixo = 0;
  private readonly maosAgora = [new Vector3(), new Vector3()] as const;
  /** Como o corpo estava quando começou a levantar. */
  private caido: { roteiro: readonly Quadro[]; partes: { pos: Vector3; rot: Quaternion }[] } | null = null;

  constructor(aparencia: Aparencia = {}) {
    const forma = formaDe(aparencia);
    const tintas = tintasDe(aparencia);
    this.material = new MaterialPessoa(tintas, TINTAS);
    this.material.mudarFeitio(feitioDe(aparencia));
    this.sorriso = this.sorrisoAgora = aparencia.sorriso ? 1 : 0;
    this.materialCabeca = new MaterialPaleta(tintas);
    const junta = (pai: Object3D, x: number, y: number): Bone => {
      const osso = new Bone();
      osso.position.set(x, y, 0);
      pai.add(osso);
      return osso;
    };

    // Tronco: gira a partir da cintura.
    this.tronco.position.y = ALTURA_CINTURA;
    this.raiz.add(this.tronco);
    this.partes.push({
      grupo: this.tronco, pai: null, encaixe: null, raio: 0.15, meiaAltura: 0.26, centroY: 0.4, dobra: null,
    });
    // A cabeça gira a partir do pescoço.
    this.cabeca.position.y = PESCOCO;
    this.tronco.add(this.cabeca);

    for (const lado of [-1, 1]) {
      const ombro = junta(this.tronco, lado * J.ombro[0], J.ombro[1]);
      const cotovelo = junta(ombro, 0, -J.braco);
      this.bracos.push({ ombro, cotovelo, mao: junta(cotovelo, 0, -J.punho), lado });
      const i = this.partes.length;
      this.partes.push(
        { grupo: ombro, pai: 0, encaixe: 0, raio: 0.055, meiaAltura: 0.08, centroY: -0.13, dobra: null },
        { grupo: cotovelo, pai: i, encaixe: i, raio: 0.045, meiaAltura: 0.11, centroY: -0.15, dobra: [-2.3, 0] },
      );

      const quadril = junta(this.raiz, lado * J.quadril[0], J.quadril[1]);
      const joelho = junta(quadril, 0, -J.coxa);
      this.pernas.push({ quadril, joelho, pe: junta(joelho, 0, -J.tornozelo), lado });
      const j = this.partes.length;
      this.partes.push(
        { grupo: quadril, pai: 0, encaixe: null, raio: 0.075, meiaAltura: 0.13, centroY: -0.21, dobra: null },
        { grupo: joelho, pai: j, encaixe: j, raio: 0.06, meiaAltura: 0.17, centroY: -0.24, dobra: [0, 2.3] },
      );
    }
    this.repouso = this.partes.map((p) => p.grupo.position.clone());

    // O corpo nasce de pé, com cada osso no lugar de descanso. A ordem é a de `OSSOS`.
    this.raiz.updateMatrixWorld(true);
    const [bd, be] = this.bracos as [(typeof this.bracos)[0], (typeof this.bracos)[0]];
    const [pd, pe] = this.pernas as [(typeof this.pernas)[0], (typeof this.pernas)[0]];
    const esqueleto = new Skeleton([
      this.tronco, this.cabeca, bd.ombro, be.ombro, bd.cotovelo, be.cotovelo, bd.mao, be.mao, pd.quadril, pe.quadril, pd.joelho, pe.joelho, pd.pe, pe.pe,
    ]);
    this.corpo = new SkinnedMesh(pegarMolde('corpo', forma), this.material);
    this.corpo.bind(esqueleto, new Matrix4());
    this.acertarOmbros(forma.corpo);
    this.corpo.name = 'corpo';
    // Recalcular o tamanho a cada pose é caro: vale uma esfera folgada em volta da cintura.
    const esfera = (this.corpo.boundingSphere = new Sphere(new Vector3(), RAIO_CORPO));
    this.corpo.computeBoundingSphere = () => undefined;
    const seguir = this.corpo.updateMatrixWorld.bind(this.corpo);
    this.corpo.updateMatrixWorld = (forcar) => {
      seguir(forcar);
      esfera.center.copy(this.tronco.position);
    };
    this.raiz.add(this.corpo);

    const naCabeca = (parte: 'bone' | 'capacete'): Mesh => {
      const malha = new Mesh(pegarMolde(parte, forma), this.materialCabeca);
      malha.name = `corpo-${parte}`;
      // As peças usam as medidas do tronco.
      malha.position.y = -PESCOCO;
      this.cabeca.add(malha);
      return malha;
    };
    this.bone = naCabeca('bone');
    // Capacete: aparece no lugar do boné quando ele pilota.
    this.capacete = naCabeca('capacete');
    this.capacete.visible = false;
    this.acertarCabeca(forma.corpo);
    for (const malha of [this.corpo, this.bone, this.capacete]) malha.castShadow = malha.receiveShadow = true;
  }

  /** Troca de roupa na hora, em qualquer pose: a pé, na moto ou caído. */
  vestir(aparencia: Aparencia): void {
    const forma = formaDe(aparencia);
    this.corpo.geometry = pegarMolde('corpo', forma);
    this.acertarOmbros(forma.corpo);
    this.bone.geometry = pegarMolde('bone', forma);
    this.acertarCabeca(forma.corpo);
    this.capacete.geometry = pegarMolde('capacete', forma);
    for (const m of [this.material, this.materialCabeca]) m.pintar(tintasDe(aparencia));
    this.material.mudarFeitio(feitioDe(aparencia));
    this.sorriso = this.sorrisoAgora = aparencia.sorriso ? 1 : 0;
  }

  /** Os ossos do braço ficam mais perto do meio no corpo feminino. Vale em qualquer pose. */
  private acertarOmbros(corpo: Forma['corpo']): void {
    const x = corpo === 'feminino' ? FEMININO.ombro : J.ombro[0];
    const { bones, boneInverses } = this.corpo.skeleton;
    for (const { ombro, cotovelo, mao, lado } of this.bracos) {
      ombro.position.x = lado * x;
      this.repouso[this.partes.findIndex((p) => p.grupo === ombro)]!.x = lado * x;
      // No corpo de pé estes ossos só estão deslocados, sem giro: basta acertar o lado.
      for (const osso of [ombro, cotovelo, mao]) boneInverses[bones.indexOf(osso)]!.elements[12] = -lado * x;
    }
  }

  /** Chapéu, cabelo e capacete acompanham o tamanho da cabeça. */
  private acertarCabeca(corpo: Forma['corpo']): void {
    const { tamanho, topo } = FEMININO.cabeca;
    const k = corpo === 'feminino' ? tamanho : 1;
    for (const malha of [this.bone, this.capacete]) {
      malha.scale.setScalar(k);
      malha.position.y = -PESCOCO + (topo - ALTURA_CINTURA) * (1 - k);
    }
  }

  /**
   * O corpo na pose de agora, com poucas faces e sem esqueleto: para quem é desenhado aos montes, como os pilotos do
   * trânsito. Cada vértice traz `tinta` (ver `numeroDaTinta`) e `sombra`. Quem chama é dono da geometria.
   */
  copiarPose(aparencia: Aparencia): BufferGeometry {
    const molde = montarCorpo(formaDe(aparencia), TINTAS, 'longe');
    const vestido = this.corpo.geometry;
    this.corpo.geometry = molde;
    this.raiz.updateMatrixWorld(true);
    const g = molde.clone();
    const pos = g.getAttribute('position');
    const p = new Vector3();
    for (let i = 0; i < pos.count; i++) {
      this.corpo.applyBoneTransform(i, p.fromBufferAttribute(pos, i));
      pos.setXYZ(i, p.x, p.y, p.z);
    }
    this.corpo.geometry = vestido;
    molde.dispose();
    for (const nome of ['skinIndex', 'skinWeight']) g.deleteAttribute(nome);
    g.computeVertexNormals();
    return g;
  }

  /** Luz das lâmpadas em volta dele, de 0 a 1. */
  clarear(quanto: number): void {
    this.material.clarear(quanto);
    this.materialCabeca.clarear(quanto);
  }

  /** Pisca de vez em quando; `sorriso`: outro sorriso só neste quadro. Chame a cada quadro em que o rosto aparece. */
  viverRosto(dt: number, sorriso = this.sorriso): void {
    this.sorrisoAgora += (sorriso - this.sorrisoAgora) * Math.min(1, dt * 5);
    this.proximaPiscada -= dt;
    if (this.proximaPiscada < -ROSTO.pisca.dura) this.proximaPiscada = ROSTO.pisca.cada * (0.4 + Math.random() * 1.2);
    const k = this.proximaPiscada < 0 ? Math.sin((-this.proximaPiscada / ROSTO.pisca.dura) * Math.PI) : 0;
    this.material.expressao(this.sorrisoAgora, k);
  }

  /** Desfaz pilotagem e ragdoll, devolvendo cada parte ao lugar. */
  reiniciarPose(): void {
    this.baixo = 0;
    this.partes.forEach((p, i) => {
      p.grupo.position.copy(this.repouso[i] ?? p.grupo.position);
      p.grupo.rotation.set(0, 0, 0);
    });
    this.cabeca.rotation.set(0, 0, 0);
    for (const { mao } of this.bracos) mao.rotation.set(0, 0, 0);
    for (const { pe } of this.pernas) pe.rotation.set(0, 0, 0);
  }

  /** Deixa a sola paralela ao chão, até onde o tornozelo dobra. `sobra`: quanto o calcanhar levanta (rad). */
  private assentarPe({ quadril, joelho, pe }: { quadril: Bone; joelho: Bone; pe: Bone }, sobra = 0): void {
    const frente = new Vector3(0, 0, 1).applyQuaternion(joelho.quaternion).applyQuaternion(quadril.quaternion);
    const inclinado = Math.atan2(-frente.y, frente.z);
    pe.rotation.set(limitar(sobra - inclinado, TORNOZELO.minimo, TORNOZELO.maximo), 0, 0);
  }

  usarCapacete(sim: boolean): void {
    this.capacete.visible = sim;
    this.bone.visible = !sim;
  }

  /** Como o corpo está deitado: para onde aponta o corpo de pé e quanto a cintura fica atrás dos pés. */
  deitado(): { deCostas: boolean; angulo: number; recuo: number } {
    this.tronco.updateWorldMatrix(true, false);
    const rot = this.tronco.getWorldQuaternion(new Quaternion());
    const cabeca = new Vector3(0, 1, 0).applyQuaternion(rot);
    const deCostas = new Vector3(0, 0, 1).applyQuaternion(rot).y > 0;
    const s = deCostas ? -1 : 1;
    return { deCostas, angulo: Math.atan2(cabeca.x * s, cabeca.z * s), recuo: deCostas ? 0.5 : 0 };
  }

  /** Começa a levantar a partir da pose atual, com a raiz já no lugar onde vai ficar de pé. */
  comecarLevantar(deCostas: boolean, lugar: { x: number; y: number; z: number; angulo: number }): void {
    this.raiz.updateWorldMatrix(true, true);
    const mundos = this.partes.map((p) => p.grupo.matrixWorld.clone());
    this.raiz.position.set(lugar.x, lugar.y, lugar.z);
    this.raiz.rotation.set(0, lugar.angulo, 0);
    this.raiz.updateMatrixWorld(true);
    const partes = this.partes.map((p, i) => {
      const acima = p.encaixe === null ? this.raiz.matrixWorld : mundos[p.encaixe]!;
      const pos = new Vector3();
      const rot = new Quaternion();
      acima.clone().invert().multiply(mundos[i]!).decompose(pos, rot, new Vector3());
      return { pos, rot };
    });
    this.caido = { roteiro: deCostas ? DE_COSTAS : DE_BRUCOS, partes };
  }

  /** Animação de levantar, com `t` de 0 (caído) a 1 (de pé). */
  levantar(t: number): void {
    if (!this.caido) return;
    const { roteiro, partes } = this.caido;
    this.interpretar(roteiro, t);
    // No começo, sai de como o corpo caiu até a primeira pose.
    const resto = 1 - suave(limitar(t / roteiro[0]!.t, 0, 1));
    if (resto <= 0) return;
    this.partes.forEach(({ grupo }, i) => {
      grupo.position.lerp(partes[i]!.pos, resto);
      grupo.quaternion.slerp(partes[i]!.rot, resto);
    });
  }

  /** Ajoelha com as mãos na cabeça, com `t` de 0 (de pé) a 1 (rendido). */
  render(t: number): void {
    this.material.expressao(0, 0);
    this.interpretar(RENDIDO, t);
    // Com as mãos na nuca, olha para o chão.
    const k = suave(limitar((t - 0.55) / 0.4, 0, 1));
    this.cabeca.rotation.set(0.42 * k, 0, 0);
    if (k <= 0) return;
    for (const { ombro, cotovelo, lado } of this.bracos) {
      alcancarAberto(ombro, cotovelo, new Vector3(lado * 0.1, 0.7, -0.07), BRACO, new Vector3(lado, 0.15, 0.25), k);
    }
  }

  /** Põe o corpo em um momento de um roteiro de quadros. */
  private interpretar(roteiro: readonly Quadro[], t: number): void {
    const k = Math.max(1, roteiro.findIndex((q) => q.t >= t));
    const a = roteiro[k - 1]!;
    const b = roteiro[k]!;
    const m = suave(limitar((t - a.t) / (b.t - a.t), 0, 1));

    const y = misturar(a.cintura[0], b.cintura[0], m);
    const z = misturar(a.cintura[1], b.cintura[1], m);
    this.partes.forEach((p, i) => p.grupo.position.copy(this.repouso[i]!));
    this.tronco.position.set(0, y, z);
    this.tronco.rotation.set(misturar(a.tronco, b.tronco, m), 0, 0);
    this.tronco.updateMatrix();
    const paraTronco = this.tronco.matrix.clone().invert();
    for (const { ombro, cotovelo, lado } of this.bracos) {
      const i = lado < 0 ? 0 : 1;
      alcancar(ombro, cotovelo, misturar3(a.maos[i], b.maos[i], m).applyMatrix4(paraTronco), BRACO, -1);
    }
    for (const { quadril, joelho, lado } of this.pernas) {
      const i = lado < 0 ? 0 : 1;
      quadril.position.set(lado * 0.1, y - 0.02, z);
      alcancar(quadril, joelho, misturar3(a.pes[i], b.pes[i], m), PERNA, 1);
    }
    for (const { mao } of this.bracos) mao.rotation.set(0, 0, 0);
    for (const perna of this.pernas) this.assentarPe(perna);
  }

  /** Pose sobre a moto. As coordenadas são as da moto, com a raiz do modelo na origem dela. */
  posarNaMoto(p: PosePiloto): void {
    const s = p.emPe;
    // Sentado: cintura no banco. Em pé: agachado em cima do banco, com o quadril para trás.
    const banco = p.assento ?? { y: 1, z: -0.3, tronco: 0.42 };
    const y = banco.y + 0.42 * s - (p.baixo ?? 0);
    const z = banco.z - 0.16 * s;
    this.tronco.position.set(0, y, z);
    const esterco = p.esterco ?? 0;
    const curva = p.curva ?? 0;
    // Guidão muito virado: ele gira os ombros e se debruça para a mão de fora alcançar.
    this.tronco.rotation.set(misturar(banco.tronco - p.grau * 0.12, 1, s) + Math.abs(esterco) * 0.35 + (p.corpo ?? 0) * 0.13, -esterco * 0.75, curva * 0.12);
    // Debruçado nas esportivas, ele levanta a cabeça para olhar a rua.
    this.cabeca.rotation.set((-0.1 - Math.max(0, banco.tronco - 0.42) * 0.8) * (1 - s), -curva * 0.45 - esterco * 0.25, -curva * 0.45);
    this.tronco.updateMatrix();
    const paraTronco = this.tronco.matrix.clone().invert();

    for (const { ombro, cotovelo, mao, lado } of this.bracos) {
      const alvo = new Vector3(...p.mao(lado)).applyMatrix4(paraTronco);
      // A mão que solta é a esquerda dele (+X), que não controla o acelerador.
      if (lado > 0) alvo.lerp(new Vector3(0.72, 0.62, -0.05), p.maoSolta);
      alcancar(ombro, cotovelo, alvo, BRACO, -1);
      // A palma vira para baixo e segura a manopla.
      const segura = lado > 0 ? 1 - p.maoSolta : 1;
      mao.rotation.set(PUNHO_MOTO.dobra * segura, PUNHO_MOTO.giro * -lado * segura, 0);
    }
    for (const perna of this.pernas) {
      const { quadril, joelho, lado } = perna;
      quadril.position.set(lado * J.quadril[0], y - 0.02, z);
      const pe = p.pe(lado);
      const alvo = new Vector3(pe[0], pe[1] + 0.02, pe[2]);
      // Em pé no banco, os joelhos voltam para cima dos pés.
      if (banco.joelho === undefined) alcancar(quadril, joelho, alvo, PERNA, 1);
      else alcancarPorFora(quadril, joelho, alvo, PERNA, lado, misturar(banco.joelho, (J.quadril[0] + Math.abs(pe[0])) / 2, s));
      this.assentarPe(perna);
    }
  }

  /** Mão direita na orelha, segurando o celular. Chame depois de `animar`. */
  telefonar(): void {
    const direito = this.bracos.find((b) => b.lado < 0);
    if (direito) alcancar(direito.ombro, direito.cotovelo, new Vector3(-0.17, 0.69, 0.06), BRACO, -1);
  }

  /**
   * Ligação do QG: celular na orelha e a outra mão gesticulando. `pulo`: altura do pulo agora (m), na comemoração.
   * Troca os gestos aos poucos. Chame com a raiz já no lugar.
   */
  ligacao(gesto: GestoLigacao, t: number, pulo: number, dt: number): void {
    this.animar(0, true, dt);
    this.comCelular(true);
    const [dir, esq] = [this.bracos.find((b) => b.lado < 0), this.bracos.find((b) => b.lado > 0)];
    if (!dir || !esq) return;
    const onda = Math.sin;
    const orelha: P3 = [-0.172, 0.615, 0.05];
    const poses: Record<GestoLigacao, readonly [P3, P3]> = {
      espera: [orelha, [0.3, 0.06, 0.12]],
      ouve: [orelha, [0.27 + onda(t * 1.3) * 0.02, 0.12 + onda(t * 1.7) * 0.03, 0.26]],
      fala: [orelha, [0.3 + onda(t * 3.1) * 0.12, 0.34 + onda(t * 4.7 + 1) * 0.15, 0.33 + onda(t * 2.3) * 0.08]],
      comemora: [[-0.3, 0.93 + onda(t * 9) * 0.06, 0.1], [0.32, 0.93 + onda(t * 9 + 1) * 0.06, 0.1]],
      apavora: [[-0.17, 0.82 + onda(t * 14) * 0.012, 0.06], [0.17, 0.82 + onda(t * 14 + 2) * 0.012, 0.06]],
    };
    const k = suavizar(gesto === 'fala' ? 9 : 7, dt);
    [dir, esq].forEach((braco, i) => {
      const mao = this.maosAgora[i]!;
      const alvo = new Vector3(...poses[gesto][i]!);
      if (mao.lengthSq() === 0) mao.copy(alvo);
      else mao.lerp(alvo, k);
      alcancar(braco.ombro, braco.cotovelo, mao, BRACO, -1);
    });
    // Palma para cima e solta enquanto explica; punho firme na festa.
    esq.mao.rotation.set(gesto === 'fala' ? -0.35 + onda(t * 4.7) * 0.3 : -0.08, gesto === 'fala' ? -0.9 : 0, 0);
    const festa = gesto === 'comemora';
    this.viverRosto(dt, festa ? 1 : gesto === 'apavora' ? 0 : 0.35);
    this.tronco.rotation.y = onda(t * 1.1) * (gesto === 'fala' ? 0.16 : 0.07);
    this.tronco.rotation.x = festa ? -0.06 : gesto === 'apavora' ? 0.16 : 0.04 + onda(t * 2.1) * 0.02;
    this.cabeca.rotation.set(
      festa ? -0.22 + onda(t * 9) * 0.07 : gesto === 'ouve' ? 0.05 + Math.max(0, onda(t * 2.6)) * 0.1 : onda(t * 3.7) * 0.06,
      gesto === 'apavora' ? onda(t * 8) * 0.3 : onda(t * 0.9) * 0.12, festa ? onda(t * 4.5) * 0.1 : gesto === 'apavora' ? 0 : 0.09,
    );
    // No pulo, o corpo todo sobe e os joelhos dobram.
    const dobra = Math.min(1, pulo / 0.2);
    for (const perna of this.pernas) {
      perna.quadril.rotation.x = -0.75 * dobra;
      perna.joelho.rotation.x = 1.35 * dobra;
      this.assentarPe(perna, 0.5 * dobra);
    }
    this.raiz.position.y += pulo;
  }

  /** Veste ou tira a mochila das entregas. */
  usarBag(sim: boolean): void {
    if (!this.bag) {
      if (!sim) return;
      this.bag = new Mesh(geometriaDaBag(), MATERIAL_CORES);
      this.bag.name = 'corpo-bag';
      this.bag.castShadow = this.bag.receiveShadow = true;
      this.tronco.add(this.bag);
    }
    this.bag.visible = sim;
  }

  /**
   * Segura a arma: atravessada no peito ou, com `mira` em 1, apontada para a frente. Chame depois de `animar`.
   * É uma arma inventada, de brinquedo no traço: o jogo não mostra ferimento.
   */
  segurarArma(mira: number): void {
    if (!this.arma) {
      this.arma = new Mesh(geometriaDaArma(), MATERIAL_CORES);
      this.arma.name = 'corpo-arma';
      this.arma.castShadow = true;
      this.tronco.add(this.arma);
    }
    const { arma } = this;
    arma.position.set(misturar(0.02, -0.13, mira), misturar(0.24, 0.47, mira), misturar(0.235, 0.27, mira));
    arma.quaternion.copy(ARMA_NO_PEITO).slerp(ARMA_MIRANDO, mira);
    arma.updateMatrix();
    for (const { ombro, cotovelo, lado } of this.bracos) alcancar(ombro, cotovelo, new Vector3(...PUNHOS_DA_ARMA[lado < 0 ? 0 : 1]).applyMatrix4(arma.matrix), BRACO, -1);
    this.cabeca.rotation.z = -0.14 * mira;
  }

  /** Ponta do cano, no mundo. */
  pontaDaArma(em: Vector3): Vector3 {
    return this.arma ? this.arma.localToWorld(em.set(0, 0.02, 0.52)) : em.copy(this.raiz.position);
  }

  /** Sentado em uma cadeira com o assento a `alto` metros, bebendo de vez em quando. A raiz fica no meio do assento. */
  sentar(alto: number, t: number, dt: number): void {
    this.comCopo();
    const volta = t % 7;
    const gole = limitar(Math.min((volta - 4) / 0.7, (6.6 - volta) / 0.7), 0, 1);
    const k = gole * gole * (3 - 2 * gole);
    const cintura = alto + 0.1;
    const conversa = Math.sin(t * 1.7) * 0.05 * (1 - k);
    this.viverRosto(dt);
    this.posarNaMoto({
      assento: { y: cintura, z: -0.04, tronco: 0.1 - k * 0.12 }, emPe: 0, maoSolta: 0, grau: 0,
      mao: (lado) => (lado < 0
        ? [misturar(-0.2, -0.05, k), misturar(0.8, cintura + 0.57, k), misturar(0.4, 0.24, k)]
        : [0.2 + conversa, 0.78 + Math.abs(conversa) * 1.6, 0.34]),
      pe: (lado) => [lado * 0.13, 0.02, 0.36 + lado * 0.06],
    });
    this.cabeca.rotation.set(-0.05 - k * 0.22, Math.sin(t * 0.6) * 0.3 * (1 - k), 0);
    for (const { mao, lado } of this.bracos) if (lado < 0) mao.rotation.set(-0.5 + k * 0.3, 0, 0);
  }

  /** Copo na mão direita. */
  private comCopo(): void {
    if (this.copo) return;
    this.copo = new Mesh(geometriaDoCopo(), MATERIAL_CORES);
    this.copo.name = 'corpo-copo';
    this.copo.position.set(0.01, -0.1, 0.045);
    this.bracos.find((b) => b.lado < 0)?.mao.add(this.copo);
  }

  /** Pede para ele se abaixar ou levantar; quem move o corpo aos poucos é `animar`. */
  agachar(sim: boolean): void {
    this.querBaixo = sim;
  }

  /** Mostra ou guarda o celular da mão direita. */
  comCelular(sim: boolean): void {
    if (!sim) {
      if (this.aparelho) this.aparelho.visible = false;
      for (const mao of this.maosAgora) mao.set(0, 0, 0);
      return;
    }
    if (!this.aparelho) {
      const geometria = juntarComTinta([
        { geometria: new BoxGeometry(0.074, 0.152, 0.01), tinta: numeroDaTinta('casco') },
        { geometria: new BoxGeometry(0.068, 0.144, 0.004).translate(0, 0, 0.006), tinta: numeroDaTinta('visor') },
      ]);
      this.aparelho = new Mesh(geometria, this.materialCabeca);
      this.aparelho.name = 'corpo-celular';
      this.aparelho.castShadow = true;
      this.aparelho.position.set(0.028, -0.11, 0.02);
      this.aparelho.rotation.set(0, 1.2, -0.12);
      this.bracos.find((b) => b.lado < 0)?.mao.add(this.aparelho);
    }
    this.aparelho.visible = true;
  }

  /** Braço direito erguido, com a palma para a frente, balançando de leve. Chame depois de `animar`. */
  mandarParar(tempo: number): void {
    const direito = this.bracos.find((b) => b.lado < 0);
    if (direito) alcancar(direito.ombro, direito.cotovelo, new Vector3(-0.32 + Math.sin(tempo * 5) * 0.06, 0.88, 0.28), BRACO, -1);
  }

  /** Gestos de quem está na calçada. Chame depois de `animar`. */
  gesto(qual: 'torcer' | 'filmar' | 'falar' | 'ouvir' | 'assustar', t: number): void {
    const onda = Math.sin;
    const poses: Record<typeof qual, readonly [P3, P3]> = {
      torcer: [[-0.3, 0.95 + onda(t * 10) * 0.07, 0.12], [0.3, 0.95 + onda(t * 10 + 1.2) * 0.07, 0.12]],
      filmar: [[-0.07, 0.6 + onda(t * 1.3) * 0.01, 0.42], [0.09, 0.53 + onda(t * 1.3) * 0.01, 0.36]],
      falar: [[-0.24, 0.3 + onda(t * 4.1) * 0.1, 0.32 + onda(t * 2.7) * 0.06], [0.26, 0.27 + onda(t * 3.3 + 1) * 0.1, 0.3]],
      ouvir: [[-0.06, 0.24, 0.2], [0.08, 0.27, 0.19]],
      assustar: [[-0.2, 0.66, 0.34], [0.2, 0.68, 0.34]],
    };
    for (const { ombro, cotovelo, lado } of this.bracos) alcancar(ombro, cotovelo, new Vector3(...poses[qual][lado < 0 ? 0 : 1]), BRACO, -1);
    if (qual === 'torcer') this.tronco.position.y += Math.max(0, onda(t * 10)) * 0.025;
    if (qual === 'ouvir') this.cabeca.rotation.x = 0.04 + Math.max(0, onda(t * 2.3)) * 0.09;
    if (qual === 'falar') this.cabeca.rotation.y = onda(t * 1.9) * 0.12;
  }

  /**
   * Dança no ritmo. `b`: quantas batidas a música já tocou. Os pés ficam no chão e o corpo é que balança.
   * Chame depois de `animar`, com ele parado.
   */
  dancar(passo: PassoDeDanca, b: number): void {
    const onda = (vezes: number, atraso = 0): number => Math.sin((b * vezes + atraso) * Math.PI * 2);
    /** Um quique por batida, mais forte na descida. */
    const quica = Math.abs(Math.sin(b * Math.PI));
    const cintura = ALTURA_CINTURA;
    let meio: P3;
    let giro: P3;
    let maos: readonly [P3, P3];
    let pes: readonly [P3, P3];
    if (passo === 'passinho') {
      // Os pés trocam de lugar, um de cada vez, com os braços no contratempo.
      const anda = (atraso: number): number => onda(0.5, atraso);
      const sobe = (atraso: number): number => Math.max(0, onda(0.5, atraso + 0.25)) * 0.13;
      meio = [anda(0) * 0.05, cintura - 0.07 + quica * 0.03, 0];
      giro = [0.14, anda(0) * 0.3, anda(0) * -0.06];
      maos = [[-0.3, 1.12 + anda(0) * 0.16, 0.24], [0.3, 1.12 - anda(0) * 0.16, 0.24]];
      pes = [[-0.13 + anda(0) * 0.07, 0.02 + sobe(0), anda(0) * 0.15], [0.13 + anda(0) * 0.07, 0.02 + sobe(0.5), anda(0.5) * 0.15]];
    } else if (passo === 'gingado') {
      // Joelhos dobrados e quadril de um lado para o outro, com os ombros parados.
      meio = [onda(0.5) * 0.085, cintura - 0.13 - quica * 0.035, -0.05 + onda(1) * 0.025];
      giro = [0.24, onda(0.5) * 0.16, onda(0.5) * 0.15];
      maos = [[-0.34, 1.0 + onda(0.5) * 0.06, 0.26], [0.34, 1.0 - onda(0.5) * 0.06, 0.26]];
      pes = [[-0.19, 0.02, 0.02], [0.19, 0.02, -0.02]];
    } else if (passo === 'pulo') {
      const alto = quica * 0.085;
      meio = [0, cintura - 0.07 + alto, 0];
      giro = [0.05, onda(0.25) * 0.15, 0];
      maos = [[-0.24, 1.78 + quica * 0.1, 0.16], [0.31, 1.06 + quica * 0.05, 0.24]];
      pes = [[-0.14, 0.02 + Math.max(0, alto - 0.03), 0], [0.14, 0.02 + Math.max(0, alto - 0.03), 0]];
    } else if (passo === 'robo') {
      // Trava em uma pose por batida, com um tranco seco entre elas.
      const n = Math.floor(b);
      const k = Math.min(1, (b - n) * 4.5);
      const [a, c] = [ROBO[(n + 3) % 4]!, ROBO[n % 4]!];
      const lado = (i: number): number => (i % 2 ? 1 : -1);
      const vira = misturar(lado(n + 1), lado(n), k);
      const entre = (i: 0 | 1): P3 => [misturar(a[i][0], c[i][0], k), misturar(a[i][1], c[i][1], k), misturar(a[i][2], c[i][2], k)];
      meio = [vira * 0.03, cintura - 0.04, 0];
      giro = [0.02, vira * 0.38, 0];
      maos = [entre(0), entre(1)];
      pes = [[-0.13, 0.02, 0.03], [0.13, 0.02, -0.03]];
    } else if (passo === 'moonwalk') {
      // Um pé desliza para trás, chapado; o outro espera na ponta. Uma mão na aba do chapéu.
      const fase = (b / 2) % 1;
      const desliza = (f: number): P3 => {
        const volta = f < 0.5;
        const k = suave(volta ? f * 2 : f * 2 - 1);
        return [0, volta ? 0.02 : 0.02 + Math.sin(k * Math.PI) * 0.05, volta ? 0.2 - k * 0.4 : -0.2 + k * 0.4];
      };
      const [d, e] = [desliza(fase), desliza((fase + 0.5) % 1)];
      meio = [0, cintura - 0.07, -0.02];
      giro = [0.16, onda(0.5) * 0.14, 0];
      maos = [[-0.15, 1.66, 0.2], [0.34, 0.95 + onda(0.5) * 0.04, onda(0.5) * 0.2]];
      pes = [[-0.09, d[1], d[2]], [0.09, e[1], e[2]]];
    } else if (passo === 'samba') {
      // Pés miúdos e ligeiros, com os braços abertos acompanhando.
      const pe = (atraso: number): P3 => [0, 0.02 + Math.max(0, onda(1, atraso)) * 0.07, onda(1, atraso + 0.25) * 0.13];
      const [d, e] = [pe(0), pe(0.5)];
      meio = [onda(0.5) * 0.035, cintura - 0.07 + Math.abs(onda(1)) * 0.02, 0];
      giro = [0.05, onda(0.5) * 0.22, onda(0.5) * 0.05];
      maos = [[-0.46, 1.2 + onda(0.5) * 0.1, 0.2], [0.46, 1.2 - onda(0.5) * 0.1, 0.2]];
      pes = [[-0.11, d[1], d[2]], [0.11, e[1], e[2]]];
    } else if (passo === 'frevo') {
      // Salta trocando a perna que chuta, com a sombrinha de mentira no alto.
      const chuta = onda(0.5);
      const [d, e] = [Math.max(0, chuta), Math.max(0, -chuta)];
      const salto = Math.abs(chuta) * 0.07;
      meio = [0, cintura - 0.1 + salto, 0];
      giro = [-0.04, chuta * 0.2, chuta * 0.06];
      maos = [[-0.24, 1.84 + quica * 0.04, 0.14], [0.52, 1.28 + chuta * 0.08, 0.1]];
      pes = [[-0.12 + d * 0.2, 0.02 + salto * 0.6 + d * 0.3, d * 0.42], [0.12 - e * 0.2, 0.02 + salto * 0.6 + e * 0.3, e * 0.42]];
    } else if (passo === 'ginga') {
      // Um pé vai para trás enquanto o braço do mesmo lado protege o rosto.
      const vai = onda(0.25);
      const [d, e] = [Math.max(0, vai), Math.max(0, -vai)];
      const passa = Math.max(0, 0.5 - Math.abs(vai)) * 0.14;
      meio = [vai * 0.1, cintura - 0.2 - Math.abs(vai) * 0.05, -Math.abs(vai) * 0.1];
      giro = [0.32, vai * -0.35, vai * -0.06];
      maos = [[misturar(-0.5, 0.02, d), misturar(1.0, 1.42, d), misturar(-0.05, 0.42, d)], [misturar(0.5, -0.02, e), misturar(1.0, 1.42, e), misturar(-0.05, 0.42, e)]];
      pes = [[-0.24 + d * 0.06, 0.02 + passa + d * 0.05, 0.1 - d * 0.62], [0.24 - e * 0.06, 0.02 + passa + e * 0.05, 0.1 - e * 0.62]];
    } else if (passo === 'treme') {
      // Os ombros tremem depressa, e o corpo vai descendo e subindo.
      const desce = (1 - Math.cos((b / 8) * Math.PI * 2)) * 0.07;
      meio = [onda(0.5) * 0.03, cintura - 0.07 - desce, -0.02];
      giro = [0.12 + desce, onda(3) * 0.13, onda(0.5) * 0.04];
      maos = [[-0.42, 1.08 - desce + onda(3) * 0.03, 0.2 - onda(3) * 0.05], [0.42, 1.08 - desce - onda(3) * 0.03, 0.2 + onda(3) * 0.05]];
      pes = [[-0.19, 0.02, 0.03], [0.19, 0.02, -0.01]];
    } else {
      // Mãos para o alto, de um lado para o outro.
      meio = [onda(0.25) * 0.07, cintura - 0.05 - quica * 0.03, 0];
      giro = [0, 0, onda(0.25) * -0.05];
      const vai = onda(0.25) * 0.13;
      maos = [[-0.28 - vai, 1.84, 0.1], [0.28 - vai, 1.84, 0.1]];
      pes = [[-0.17, 0.02, 0], [0.17, 0.02, 0]];
    }
    this.tronco.position.set(...meio);
    this.tronco.rotation.set(...giro);
    this.cabeca.rotation.set(-giro[0] * 0.6 + quica * 0.1, -giro[1] * 0.5, -giro[2] * 0.7);
    this.tronco.updateMatrix();
    const paraTronco = this.tronco.matrix.clone().invert();
    for (const { ombro, cotovelo, mao, lado } of this.bracos) {
      alcancar(ombro, cotovelo, new Vector3(...maos[lado < 0 ? 0 : 1]).applyMatrix4(paraTronco), BRACO, -1);
      mao.rotation.set(-0.08, 0, 0);
    }
    for (const perna of this.pernas) {
      perna.quadril.position.set(meio[0] + perna.lado * J.quadril[0], meio[1] + J.quadril[1] - cintura, meio[2]);
      alcancar(perna.quadril, perna.joelho, new Vector3(...pes[perna.lado < 0 ? 0 : 1]), PERNA, 1);
      this.assentarPe(perna);
    }
  }

  projetarSombra(sim: boolean): void {
    this.corpo.castShadow = this.bone.castShadow = this.capacete.castShadow = sim;
  }

  /** Libera a memória de vídeo. Os moldes ficam: outros bonecos usam. */
  descartar(): void {
    this.corpo.skeleton.dispose();
    descartar(this.raiz);
  }

  animar(velocidade: number, noChao: boolean, dt: number): void {
    this.viverRosto(dt);
    const k = suavizar(A.suavidade, dt);
    this.tempo += dt;
    this.fase = (this.fase + velocidade * A.passosPorMetro * dt) % (Math.PI * 2);
    this.balanco += (Math.min(1, velocidade / A.velBalancoMaximo) - this.balanco) * k;
    this.noAr += ((noChao ? 0 : 1) - this.noAr) * k;

    const b = this.balanco;
    const onda = Math.sin(this.fase) * b;
    const correndo = Math.max(0, b - 0.65) / 0.35;

    for (const perna of this.pernas) {
      const { quadril, joelho, lado } = perna;
      const dobra = Math.max(0, Math.cos(this.fase) * -lado) * b * 1.3 + b * 0.15;
      quadril.rotation.x = misturar(-onda * lado, lado > 0 ? -0.7 : 0.1, this.noAr);
      joelho.rotation.x = misturar(dobra, 0.8, this.noAr);
      // A perna de trás empurra com a ponta do pé; a da frente pousa de calcanhar.
      const atras = onda * lado;
      this.assentarPe(perna, misturar(Math.max(0, atras) * 0.75 - Math.max(0, -atras) * 0.3, 0.6, this.noAr));
    }
    for (const { ombro, cotovelo, mao, lado } of this.bracos) {
      mao.rotation.set(-0.08, 0, 0);
      ombro.rotation.set(misturar(onda * lado * 0.9, -0.9, this.noAr), 0, lado * misturar(0.1, 0.45, this.noAr));
      cotovelo.rotation.x = misturar(-0.12 - correndo * 1.2, -0.5, this.noAr);
    }
    const respiracao = Math.sin(this.tempo * 1.8) * 0.006 * (1 - b);
    this.tronco.position.y = ALTURA_CINTURA + respiracao + Math.abs(Math.cos(this.fase)) * 0.035 * b;
    this.tronco.rotation.x = 0.03 + b * 0.12;
    this.tronco.rotation.y = -onda * 0.12;
    // A cabeça não balança junto com os ombros.
    this.cabeca.rotation.set(-b * 0.1, onda * 0.1, 0);
    this.abaixar(velocidade, dt);
  }

  /** Agachado: quadril baixo, tronco à frente e passos curtos. Mistura com a pose de pé enquanto desce e sobe. */
  private abaixar(velocidade: number, dt: number): void {
    if (!this.querBaixo && this.baixo === 0) return;
    this.baixo += ((this.querBaixo ? 1 : 0) - this.baixo) * suavizar(12, dt);
    if (!this.querBaixo && this.baixo < 0.01) {
      this.baixo = 0;
      this.tronco.position.z = 0;
      for (const { quadril, lado } of this.pernas) quadril.position.set(lado * J.quadril[0], J.quadril[1], 0);
      return;
    }
    const k = this.baixo;
    const passo = Math.min(1, velocidade / 1.5);
    const y = 0.42 * k;
    const z = -0.1 * k;
    this.tronco.position.y -= y;
    this.tronco.position.z = z;
    this.tronco.rotation.x = misturar(this.tronco.rotation.x, 0.62, k);
    this.cabeca.rotation.x = misturar(this.cabeca.rotation.x, -0.45, k);
    for (const { ombro, cotovelo, lado } of this.bracos) {
      ombro.rotation.x = misturar(ombro.rotation.x, -0.75 + Math.sin(this.fase) * lado * 0.18 * passo, k);
      cotovelo.rotation.x = misturar(cotovelo.rotation.x, -1.15, k);
    }
    for (const perna of this.pernas) {
      const { quadril, joelho, lado } = perna;
      const [coxa, canela] = [quadril.quaternion.clone(), joelho.rotation.x];
      quadril.position.set(lado * J.quadril[0], J.quadril[1] - y, z);
      const frente = -Math.sin(this.fase) * lado * -0.24 * passo + (1 - passo) * lado * 0.1;
      const alto = Math.max(0, Math.cos(this.fase) * -lado) * 0.1 * passo;
      alcancar(quadril, joelho, new Vector3(lado * 0.13, 0.02 + alto, frente), PERNA, 1);
      const quanto = Math.min(1, k * 1.6);
      quadril.quaternion.copy(coxa.slerp(quadril.quaternion, quanto));
      joelho.rotation.x = misturar(canela, joelho.rotation.x, quanto);
      this.assentarPe(perna);
    }
  }
}
