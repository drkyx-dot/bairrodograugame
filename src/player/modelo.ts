import {
  BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, Mesh, Object3D, Quaternion, SphereGeometry, TorusGeometry,
  Vector3, type BufferGeometry,
} from 'three';
import { ANIMACAO as A } from '../config/ajustes';
import { limitar, misturar, suavizar } from '../core/matematica';
import { descartar } from '../world/nivel';
import { juntarComTinta, MaterialPaleta, type Tinta } from '../world/paleta';

/** Cores e feitio da roupa. O que faltar usa o visual de fábrica. */
export interface Aparencia {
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
  /** Feitio das peças: muda a forma. Sem isto, vale a roupa de sempre. */
  molde?: 'camiseta' | 'regata' | 'listrada' | 'time' | 'comprida' | 'moletom' | 'jaqueta';
  barra?: 'bermuda' | 'jeans' | 'moletom';
  calcado?: 'tenis' | 'chinelo' | 'cano-alto';
  chapeu?: 'bone' | 'bone-tras' | 'aba-reta' | 'touca' | 'nada';
  corte?: 'curto' | 'raspado' | 'black' | 'trancas' | 'comprido';
  casco?: 'fechado' | 'aberto' | 'trilha';
}

/** Uma parte do corpo que o ragdoll transforma em corpo físico. */
export interface Parte {
  grupo: Group;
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
  assento?: { y: number; z: number; tronco: number };
}

const BRACO = [0.27, 0.28] as const;
const PERNA = [0.42, 0.46] as const;
const ALTURA_CINTURA = 0.92;
/** Altura do pescoço no tronco: a cabeça gira a partir daqui. */
const PESCOCO = 0.56;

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
const suave = (t: number): number => t * t * (3 - 2 * t);
const misturar3 = (a: P3, b: P3, t: number): Vector3 => new Vector3(...a).lerp(new Vector3(...b), t);

/** Ordem das tintas na paleta do boneco. */
const TINTAS = [
  'pele', 'camisa', 'faixa', 'perna', 'braco', 'casco', 'bermuda', 'tenis', 'bone', 'cabelo', 'olhos', 'sola', 'visor',
  'friso', 'frisoCasco', 'oculos', 'corrente',
] as const;
type NomeTinta = (typeof TINTAS)[number];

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
    oculos: pano(a.oculos ?? '#17191c', 0.12), corrente: { cor: a.corrente ?? '#cfd5d8', aspereza: 0.3, metal: 0.35 },
  };
  return TINTAS.map((nome) => todas[nome]);
}

const PARTES_DO_CORPO = ['tronco', 'cabeca', 'bone', 'capacete', 'ombro', 'cotovelo', 'quadril', 'joelho'] as const;
type NomeParte = (typeof PARTES_DO_CORPO)[number];
type Por = (geometria: BufferGeometry, tinta: NomeTinta, x?: number, y?: number, z?: number) => Object3D;

/** Só o que muda a forma. As cores ficam na paleta. */
interface Forma {
  molde: NonNullable<Aparencia['molde']> | 'faixa';
  barra: NonNullable<Aparencia['barra']>;
  calcado: NonNullable<Aparencia['calcado']>;
  chapeu: NonNullable<Aparencia['chapeu']>;
  corte: NonNullable<Aparencia['corte']>;
  casco: NonNullable<Aparencia['casco']>;
  oculos: boolean;
  corrente: boolean;
}
const formaDe = (a: Aparencia): Forma => ({
  molde: a.molde ?? (a.faixa ? 'faixa' : 'camiseta'), barra: a.barra ?? 'bermuda', calcado: a.calcado ?? 'tenis',
  chapeu: a.chapeu ?? 'bone', corte: a.corte ?? 'curto', casco: a.casco ?? 'fechado', oculos: !!a.oculos, corrente: !!a.corrente,
});

/** De que cada parte depende: duas roupas que não mexem nela usam o mesmo molde. */
const DEPENDE: Readonly<Record<NomeParte, readonly (keyof Forma)[]>> = {
  tronco: ['molde', 'corrente'], cabeca: ['corte', 'oculos'], bone: ['chapeu', 'corte'], capacete: ['casco'],
  ombro: ['molde'], cotovelo: ['molde'], quadril: ['barra'], joelho: ['barra', 'calcado'],
};

/** Geometrias já prontas, que todos os bonecos dividem: montar uma vez demora, reaproveitar é de graça. */
const moldesProntos = new Map<string, BufferGeometry>();

/** `lado` só muda os membros. */
function pegarMolde(parte: NomeParte, lado: number, forma: Forma): BufferGeometry {
  const chave = [parte, lado, ...DEPENDE[parte].map((k) => forma[k])].join(' ');
  let pronto = moldesProntos.get(chave);
  if (!pronto) {
    const pecas: { geometria: BufferGeometry; tinta: number; lugar: Object3D }[] = [];
    COSTURA[parte]((geometria, tinta, x = 0, y = 0, z = 0) => {
      const lugar = new Object3D();
      lugar.position.set(x, y, z);
      pecas.push({ geometria, tinta: TINTAS.indexOf(tinta), lugar });
      return lugar;
    }, forma, lado);
    pronto = juntarComTinta(pecas.map(({ geometria, tinta, lugar }) => {
      lugar.updateMatrix();
      return { geometria: geometria.applyMatrix4(lugar.matrix), tinta };
    }));
    moldesProntos.set(chave, pronto);
  }
  return pronto;
}

const comMangaComprida = (m: Forma['molde']): boolean => m === 'comprida' || m === 'moletom' || m === 'jaqueta';
/** Calota de cabelo ou de touca, um pouco caída para trás. */
const calota = (raio: number, ate = Math.PI / 2): SphereGeometry => new SphereGeometry(raio, 16, 8, 0, Math.PI * 2, 0, ate);

/** Como cada parte é montada, conforme a roupa. */
const COSTURA: Readonly<Record<NomeParte, (peca: Por, f: Forma, lado: number) => void>> = {
  tronco: (peca, { molde, corrente }) => {
    peca(new SphereGeometry(0.17, 14, 10), 'bermuda', 0, 0.02).scale.set(1, 0.75, 0.78);
    if (molde === 'regata') {
      // Os ombros ficam de fora; duas alças passam por cima deles.
      peca(new CapsuleGeometry(0.17, 0.24, 5, 14), 'pele', 0, 0.27).scale.set(1.1, 1, 0.7);
      peca(new CylinderGeometry(0.172, 0.174, 0.33, 18), 'camisa', 0, 0.235).scale.set(1.14, 1, 0.745);
      for (const s of [-1, 1]) {
        peca(new TorusGeometry(0.125, 0.022, 5, 12, Math.PI).rotateY(Math.PI / 2), 'camisa', s * 0.09, 0.385).scale.set(1.35, 1.27, 0.93);
      }
      peca(new CylinderGeometry(0.1735, 0.1735, 0.018, 18, 1, true), 'faixa', 0, 0.392).scale.set(1.14, 1, 0.75);
    } else {
      const grosso = molde === 'moletom' || molde === 'jaqueta';
      peca(new CapsuleGeometry(0.17, 0.24, 5, 14), 'camisa', 0, 0.27).scale.set(grosso ? 1.19 : 1.12, 1, grosso ? 0.8 : 0.72);
    }
    if (molde === 'time') peca(new CylinderGeometry(0.174, 0.174, 0.2, 20), 'faixa', 0, 0.27).scale.set(1.125, 1, 0.735);
    if (molde === 'camiseta' || molde === 'faixa') {
      peca(new BoxGeometry(0.385, molde === 'camiseta' ? 0.06 : 0.2, 0.25), 'faixa', 0, 0.27);
    }
    peca(new CylinderGeometry(0.055, 0.06, 0.14, 10), 'pele', 0, 0.55);
    if (molde === 'time') {
      // Número 10 nas costas e escudo no peito.
      const risco = (l: number, a: number, x: number, y: number): Object3D => peca(new BoxGeometry(l, a, 0.03), 'camisa', x, 0.27 + y, -0.117);
      risco(0.026, 0.14, 0.055, 0);
      for (const s of [-1, 1]) {
        risco(0.024, 0.14, -0.045 + s * 0.032, 0);
        risco(0.088, 0.024, -0.045, s * 0.058);
      }
      peca(new CylinderGeometry(0.024, 0.024, 0.03, 6).rotateX(Math.PI / 2), 'camisa', 0.09, 0.31, 0.105);
    }
    if (molde === 'listrada') {
      for (const y of [0.12, 0.2, 0.28, 0.36]) peca(new CylinderGeometry(0.1715, 0.1715, 0.034, 18, 1, true), 'faixa', 0, y).scale.set(1.125, 1, 0.725);
    }
    if (molde === 'moletom') {
      // Capuz caído nas costas, cordões, bolso e barra.
      peca(new TorusGeometry(0.088, 0.036, 7, 16).rotateX(Math.PI / 2 + 0.35), 'camisa', 0, 0.5, -0.012);
      peca(new SphereGeometry(0.115, 14, 10), 'camisa', 0, 0.45, -0.115).scale.set(1.05, 0.95, 0.62);
      for (const s of [-1, 1]) peca(new CylinderGeometry(0.0055, 0.0055, 0.13, 5), 'faixa', s * 0.04, 0.405, 0.133).rotation.x = -0.1;
      peca(new BoxGeometry(0.21, 0.1, 0.03), 'camisa', 0, 0.17, 0.132);
      peca(new BoxGeometry(0.17, 0.012, 0.032), 'faixa', 0, 0.222, 0.132);
      peca(new CylinderGeometry(0.176, 0.172, 0.05, 16), 'faixa', 0, 0.075).scale.set(1.13, 1, 0.78);
    } else if (molde === 'jaqueta') {
      // Aberta na frente, com a camisa aparecendo, gola em pé e barra.
      peca(new BoxGeometry(0.1, 0.34, 0.02), 'faixa', 0, 0.27, 0.13);
      for (const s of [-1, 1]) {
        peca(new BoxGeometry(0.03, 0.36, 0.03), 'camisa', s * 0.06, 0.27, 0.133);
        peca(new BoxGeometry(0.06, 0.012, 0.012), 'corrente', s * 0.125, 0.18, 0.12).rotation.set(0, s * 0.45, s * 0.5);
      }
      peca(new CylinderGeometry(0.086, 0.1, 0.075, 16, 1, true, Math.PI * 0.2, Math.PI * 1.6), 'camisa', 0, 0.515);
      peca(new TorusGeometry(0.086, 0.013, 6, 18, Math.PI * 1.6).rotateX(Math.PI / 2).rotateY(Math.PI * 1.3), 'camisa', 0, 0.55);
      peca(new CylinderGeometry(0.175, 0.178, 0.065, 16), 'camisa', 0, 0.085).scale.set(1.15, 1, 0.8);
    } else if (molde !== 'regata') {
      // Gola e barra da camisa.
      peca(new TorusGeometry(0.068, 0.014, 6, 16).rotateX(Math.PI / 2), 'faixa', 0, 0.5);
      peca(new CylinderGeometry(0.172, 0.176, 0.06, 16), 'camisa', 0, 0.09).scale.set(1.1, 1, 0.74);
    }
    if (corrente) {
      const solta = molde === 'jaqueta' || molde === 'moletom' ? 0.02 : 0;
      peca(new TorusGeometry(0.093, 0.0085, 6, 24).rotateX(Math.PI / 2 + 0.62), 'corrente', 0, 0.468, 0.045 + solta).scale.set(1, 1, 1.12);
      peca(new CylinderGeometry(0.021, 0.021, 0.01, 12).rotateX(Math.PI / 2), 'corrente', 0, 0.385, 0.135 + solta);
    }
  },
  cabeca: (peca, { corte, oculos }) => {
    peca(new SphereGeometry(0.125, 16, 12), 'pele', 0, 0.71, 0.01).scale.set(0.92, 1.1, 1);
    peca(new SphereGeometry(0.129, 14, 10), 'cabelo', 0, 0.72, -0.015).scale.set(0.94, 1, 1);
    for (const s of [-1, 1]) peca(new SphereGeometry(0.016, 8, 6), 'olhos', s * 0.045, 0.71, 0.13);
    // Rosto: orelhas, sobrancelhas, nariz e boca.
    for (const s of [-1, 1]) {
      peca(new SphereGeometry(0.03, 8, 6), 'pele', s * 0.115, 0.7, 0).scale.set(0.5, 1, 0.8);
      peca(new BoxGeometry(0.038, 0.008, 0.012), 'cabelo', s * 0.045, 0.735, 0.126);
    }
    peca(new SphereGeometry(0.018, 8, 6), 'pele', 0, 0.685, 0.134).scale.set(0.8, 1.1, 1);
    peca(new BoxGeometry(0.045, 0.007, 0.01), 'olhos', 0, 0.645, 0.118);
    if (corte === 'trancas') {
      // Caem em volta da nuca, de uma orelha à outra.
      for (let i = 0; i < 9; i++) {
        const a = Math.PI * (0.56 + (i / 8) * 0.88);
        const tranca = peca(new CapsuleGeometry(0.015, 0.17, 3, 6), 'cabelo', Math.sin(a) * 0.122, 0.625, Math.cos(a) * 0.122 - 0.012);
        tranca.rotation.set(Math.cos(a) * -0.12, 0, Math.sin(a) * 0.12);
        peca(new CylinderGeometry(0.0165, 0.0165, 0.018, 6), 'friso', Math.sin(a) * 0.132, 0.545, Math.cos(a) * 0.132 - 0.012);
      }
    } else if (corte === 'comprido') {
      peca(new CapsuleGeometry(0.1, 0.14, 4, 12), 'cabelo', 0, 0.62, -0.075).scale.set(1.12, 1, 0.56);
    }
    if (oculos) {
      for (const s of [-1, 1]) {
        peca(new BoxGeometry(0.066, 0.036, 0.014), 'oculos', s * 0.043, 0.711, 0.145).rotation.set(0, s * 0.2, s * -0.06);
        peca(new BoxGeometry(0.007, 0.01, 0.15), 'olhos', s * 0.105, 0.718, 0.07).rotation.y = s * -0.24;
      }
      peca(new BoxGeometry(0.03, 0.009, 0.01), 'olhos', 0, 0.72, 0.15);
    }
  },
  /** O que fica por fora da cabeça e some embaixo do capacete: chapéu e volume do cabelo. */
  bone: (peca, { chapeu, corte }) => {
    if (chapeu === 'bone') {
      peca(calota(0.139), 'bone', 0, 0.745, -0.005);
      peca(new BoxGeometry(0.17, 0.018, 0.13), 'bone', 0, 0.755, 0.17);
    } else if (chapeu === 'bone-tras') {
      peca(calota(0.139), 'bone', 0, 0.745, -0.005);
      peca(new BoxGeometry(0.17, 0.018, 0.13), 'bone', 0, 0.748, -0.175).rotation.x = -0.2;
      peca(new CylinderGeometry(0.1405, 0.1405, 0.014, 16, 1, true), 'friso', 0, 0.752, -0.005);
    } else if (chapeu === 'aba-reta') {
      peca(calota(0.143), 'bone', 0, 0.75, -0.005).scale.set(1, 1.1, 1);
      peca(new BoxGeometry(0.2, 0.013, 0.15), 'friso', 0, 0.757, 0.175);
      peca(new CylinderGeometry(0.018, 0.018, 0.012, 10), 'friso', 0, 0.907, -0.005);
      peca(new BoxGeometry(0.075, 0.05, 0.012), 'friso', 0, 0.82, 0.128).rotation.x = -0.3;
    } else if (chapeu === 'touca') {
      peca(calota(0.142), 'bone', 0, 0.75, -0.01).scale.set(1, 1.22, 1.02);
      peca(new CylinderGeometry(0.1455, 0.143, 0.055, 18), 'friso', 0, 0.76, -0.01).scale.set(1, 1, 1.02);
    } else {
      const topo = peca(calota(corte === 'raspado' ? 0.1325 : 0.1375, Math.PI * 0.52), 'cabelo', 0, 0.725, -0.008);
      topo.scale.set(0.96, corte === 'raspado' ? 1 : 1.06, 1.02);
      topo.rotation.x = -0.42;
      if (corte === 'curto') for (const s of [-1, 0, 1]) peca(new SphereGeometry(0.05, 8, 6), 'cabelo', s * 0.05, 0.843, 0.048).scale.set(1, 0.5, 0.9);
    }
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
    peca(new BoxGeometry(0.05, 0.03, 0.3), 'frisoCasco', 0, 0.885, -0.01);
  },
  ombro: (peca, { molde }) => {
    if (molde === 'regata') peca(new CapsuleGeometry(0.056, 0.18, 4, 10), 'pele', 0, -0.1);
    else peca(new CapsuleGeometry(comMangaComprida(molde) && molde !== 'comprida' ? 0.072 : 0.062, 0.18, 4, 10), 'camisa', 0, -0.1);
    // Barra da manga curta.
    if (molde !== 'regata' && !comMangaComprida(molde)) peca(new CylinderGeometry(0.066, 0.069, 0.05, 12), 'faixa', 0, -0.2);
  },
  cotovelo: (peca, { molde }, lado) => {
    if (comMangaComprida(molde)) {
      const fina = molde === 'comprida';
      peca(new CapsuleGeometry(fina ? 0.05 : 0.06, 0.18, 4, 10), 'camisa', 0, -0.105);
      peca(new CylinderGeometry(fina ? 0.05 : 0.052, fina ? 0.047 : 0.05, 0.045, 12), molde === 'jaqueta' ? 'camisa' : 'faixa', 0, -0.225);
    } else peca(new CapsuleGeometry(0.043, 0.2, 4, 10), 'braco', 0, -0.12);
    peca(new SphereGeometry(0.05, 10, 8), 'pele', 0, -0.285).scale.set(0.75, 1.05, 1);
    peca(new CapsuleGeometry(0.014, 0.03, 3, 6), 'pele', lado * -0.02, -0.28, 0.042).rotation.x = 0.5;
  },
  quadril: (peca, { barra }, lado) => {
    peca(new CapsuleGeometry(barra === 'moletom' ? 0.096 : 0.088, 0.27, 4, 12), 'bermuda', 0, -0.2);
    if (barra === 'bermuda') peca(new CylinderGeometry(0.09, 0.095, 0.07, 12), 'bermuda', 0, -0.35);
    if (barra === 'moletom') peca(new BoxGeometry(0.012, 0.34, 0.04), 'faixa', lado * 0.092, -0.2);
  },
  joelho: (peca, { barra, calcado }, lado) => {
    if (barra === 'bermuda') peca(new CapsuleGeometry(0.056, 0.28, 4, 10), 'perna', 0, -0.17);
    else if (barra === 'jeans') {
      peca(new CapsuleGeometry(0.069, 0.26, 4, 12), 'perna', 0, -0.15);
      // Barra dobrada, em cima do tênis.
      peca(new CylinderGeometry(0.068, 0.073, 0.16, 12), 'perna', 0, -0.3);
      peca(new CylinderGeometry(0.076, 0.078, 0.028, 12), 'perna', 0, -0.375);
    } else {
      peca(new CapsuleGeometry(0.076, 0.24, 4, 12), 'perna', 0, -0.145);
      peca(new CylinderGeometry(0.074, 0.06, 0.09, 12), 'perna', 0, -0.305);
      peca(new CylinderGeometry(0.058, 0.056, 0.035, 12), 'perna', 0, -0.36);
      peca(new BoxGeometry(0.012, 0.3, 0.038), 'faixa', lado * 0.073, -0.15);
    }
    if (calcado === 'chinelo') {
      peca(new CylinderGeometry(0.043, 0.047, 0.09, 10), 'pele', 0, -0.38);
      peca(new BoxGeometry(0.084, 0.05, 0.17), 'pele', 0, -0.432, 0.025);
      peca(new SphereGeometry(0.046, 12, 8), 'pele', 0, -0.436, 0.112).scale.set(0.98, 0.55, 1.15);
      peca(new BoxGeometry(0.108, 0.024, 0.285), 'sola', 0, -0.468, 0.045);
      // Tiras em V, saindo de entre os dedos.
      for (const s of [-1, 1]) peca(new BoxGeometry(0.016, 0.012, 0.115), 'tenis', s * 0.026, -0.4, 0.085).rotation.set(0.12, s * -0.45, 0);
      return;
    }
    // Meia, tênis com bico redondo e sola.
    if (calcado === 'cano-alto') peca(new CylinderGeometry(0.06, 0.062, 0.12, 12), 'tenis', 0, -0.36, -0.004);
    else peca(new CylinderGeometry(0.05, 0.052, 0.09, 10), 'faixa', 0, -0.35);
    peca(new BoxGeometry(0.1, 0.075, 0.18), 'tenis', 0, -0.42, 0.02);
    peca(new SphereGeometry(0.055, 12, 8), 'tenis', 0, -0.43, 0.115).scale.set(0.95, 0.75, 1.25);
    peca(new BoxGeometry(0.112, 0.028, 0.29), 'sola', 0, -0.467, 0.05);
  },
};

/** Aponta um membro de duas partes para `alvo` (no espaço do pai) e calcula a dobra. */
function alcancar(base: Group, dobra: Group, alvo: Vector3, tamanhos: readonly [number, number], sentido: number): void {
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
 * Personagem provisório feito por código. Olha para +Z, com os pés em y = 0.
 * Os membros são grupos encaixados (ombro > cotovelo, quadril > joelho) para poder animar.
 */
export class ModeloPersonagem {
  readonly raiz = new Group();
  readonly partes: Parte[] = [];
  private readonly capacete = new Group();
  private readonly bone: Mesh;
  private readonly tronco = new Group();
  private readonly cabeca = new Group();
  private readonly bracos: { ombro: Group; cotovelo: Group; lado: number }[] = [];
  private readonly pernas: { quadril: Group; joelho: Group; lado: number }[] = [];
  private readonly repouso: Vector3[];
  private readonly material: MaterialPaleta;
  /** Cada malha e a parte do corpo que ela veste, para trocar de roupa. */
  private readonly vestidas: { malha: Mesh; parte: NomeParte; lado: number }[] = [];
  private fase = 0;
  private balanco = 0;
  private noAr = 0;
  private tempo = 0;
  /** Como o corpo estava quando começou a levantar. */
  private caido: { roteiro: readonly Quadro[]; partes: { pos: Vector3; rot: Quaternion }[] } | null = null;

  constructor(aparencia: Aparencia = {}) {
    const forma = formaDe(aparencia);
    this.material = new MaterialPaleta(tintasDe(aparencia));
    const vestir = (grupo: Group, parte: NomeParte, lado = 1): Mesh => {
      const malha = new Mesh(pegarMolde(parte, lado, forma), this.material);
      this.vestidas.push({ malha, parte, lado });
      malha.castShadow = malha.receiveShadow = true;
      grupo.add(malha);
      return malha;
    };
    const junta = (pai: Group, x: number, y: number, z = 0): Group => {
      const grupo = new Group();
      grupo.position.set(x, y, z);
      pai.add(grupo);
      return grupo;
    };

    // Tronco: gira a partir da cintura.
    this.tronco.position.y = ALTURA_CINTURA;
    this.raiz.add(this.tronco);
    this.partes.push({
      grupo: this.tronco, pai: null, encaixe: null, raio: 0.15, meiaAltura: 0.26, centroY: 0.4, dobra: null,
    });
    vestir(this.tronco, 'tronco');
    // A cabeça gira a partir do pescoço; as peças usam as medidas do tronco.
    this.cabeca.position.y = PESCOCO;
    this.tronco.add(this.cabeca);
    const ossoCabeca = junta(this.cabeca, 0, -PESCOCO);
    vestir(ossoCabeca, 'cabeca');
    this.bone = vestir(ossoCabeca, 'bone');
    // Capacete: aparece no lugar do boné quando ele pilota.
    ossoCabeca.add(this.capacete);
    this.capacete.visible = false;
    vestir(this.capacete, 'capacete');

    for (const lado of [-1, 1]) {
      const ombro = junta(this.tronco, lado * 0.235, 0.44);
      vestir(ombro, 'ombro', lado);
      const cotovelo = junta(ombro, 0, -0.27);
      vestir(cotovelo, 'cotovelo', lado);
      this.bracos.push({ ombro, cotovelo, lado });
      const i = this.partes.length;
      this.partes.push(
        { grupo: ombro, pai: 0, encaixe: 0, raio: 0.055, meiaAltura: 0.08, centroY: -0.13, dobra: null },
        { grupo: cotovelo, pai: i, encaixe: i, raio: 0.045, meiaAltura: 0.11, centroY: -0.15, dobra: [-2.3, 0] },
      );

      const quadril = junta(this.raiz, lado * 0.1, 0.9);
      vestir(quadril, 'quadril', lado);
      const joelho = junta(quadril, 0, -0.42);
      vestir(joelho, 'joelho', lado);
      this.pernas.push({ quadril, joelho, lado });
      const j = this.partes.length;
      this.partes.push(
        { grupo: quadril, pai: 0, encaixe: null, raio: 0.075, meiaAltura: 0.13, centroY: -0.21, dobra: null },
        { grupo: joelho, pai: j, encaixe: j, raio: 0.06, meiaAltura: 0.17, centroY: -0.24, dobra: [0, 2.3] },
      );
    }
    this.repouso = this.partes.map((p) => p.grupo.position.clone());
  }

  /** Troca de roupa na hora, em qualquer pose: a pé, na moto ou caído. */
  vestir(aparencia: Aparencia): void {
    const forma = formaDe(aparencia);
    for (const v of this.vestidas) v.malha.geometry = pegarMolde(v.parte, v.lado, forma);
    this.material.pintar(tintasDe(aparencia));
  }

  /** Luz das lâmpadas em volta dele, de 0 a 1. */
  clarear(quanto: number): void {
    this.material.clarear(quanto);
  }

  /** Desfaz pilotagem e ragdoll, devolvendo cada parte ao lugar. */
  reiniciarPose(): void {
    this.partes.forEach((p, i) => {
      p.grupo.position.copy(this.repouso[i] ?? p.grupo.position);
      p.grupo.rotation.set(0, 0, 0);
    });
    this.cabeca.rotation.set(0, 0, 0);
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
    // No começo, sai de como o corpo caiu até a primeira pose.
    const resto = 1 - suave(limitar(t / roteiro[0]!.t, 0, 1));
    if (resto <= 0) return;
    this.partes.forEach(({ grupo }, i) => {
      grupo.position.lerp(partes[i]!.pos, resto);
      grupo.quaternion.slerp(partes[i]!.rot, resto);
    });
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

    for (const { ombro, cotovelo, lado } of this.bracos) {
      const alvo = new Vector3(...p.mao(lado)).applyMatrix4(paraTronco);
      // A mão que solta é a esquerda dele (+X), que não controla o acelerador.
      if (lado > 0) alvo.lerp(new Vector3(0.72, 0.62, -0.05), p.maoSolta);
      alcancar(ombro, cotovelo, alvo, BRACO, -1);
    }
    for (const { quadril, joelho, lado } of this.pernas) {
      quadril.position.set(lado * 0.1, y - 0.02, z);
      const pe = p.pe(lado);
      alcancar(quadril, joelho, new Vector3(pe[0], pe[1] + 0.02, pe[2]), PERNA, 1);
    }
  }

  /** Mão direita na orelha, segurando o celular. Chame depois de `animar`. */
  telefonar(): void {
    const direito = this.bracos.find((b) => b.lado < 0);
    if (direito) alcancar(direito.ombro, direito.cotovelo, new Vector3(-0.17, 0.69, 0.06), BRACO, -1);
  }

  /** Braço direito erguido, com a palma para a frente, balançando de leve. Chame depois de `animar`. */
  mandarParar(tempo: number): void {
    const direito = this.bracos.find((b) => b.lado < 0);
    if (direito) alcancar(direito.ombro, direito.cotovelo, new Vector3(-0.32 + Math.sin(tempo * 5) * 0.06, 0.88, 0.28), BRACO, -1);
  }

  /** Libera a memória de vídeo. Os moldes ficam: outros bonecos usam. */
  descartar(): void {
    descartar(this.raiz);
  }

  animar(velocidade: number, noChao: boolean, dt: number): void {
    const k = suavizar(A.suavidade, dt);
    this.tempo += dt;
    this.fase = (this.fase + velocidade * A.passosPorMetro * dt) % (Math.PI * 2);
    this.balanco += (Math.min(1, velocidade / A.velBalancoMaximo) - this.balanco) * k;
    this.noAr += ((noChao ? 0 : 1) - this.noAr) * k;

    const b = this.balanco;
    const onda = Math.sin(this.fase) * b;
    const correndo = Math.max(0, b - 0.65) / 0.35;

    for (const { quadril, joelho, lado } of this.pernas) {
      const dobra = Math.max(0, Math.cos(this.fase) * -lado) * b * 1.3 + b * 0.15;
      quadril.rotation.x = misturar(-onda * lado, lado > 0 ? -0.7 : 0.1, this.noAr);
      joelho.rotation.x = misturar(dobra, 0.8, this.noAr);
    }
    for (const { ombro, cotovelo, lado } of this.bracos) {
      ombro.rotation.set(misturar(onda * lado * 0.9, -0.9, this.noAr), 0, lado * misturar(0.1, 0.45, this.noAr));
      cotovelo.rotation.x = misturar(-0.12 - correndo * 1.2, -0.5, this.noAr);
    }
    const respiracao = Math.sin(this.tempo * 1.8) * 0.006 * (1 - b);
    this.tronco.position.y = ALTURA_CINTURA + respiracao + Math.abs(Math.cos(this.fase)) * 0.035 * b;
    this.tronco.rotation.x = 0.03 + b * 0.12;
    this.tronco.rotation.y = -onda * 0.12;
  }
}
