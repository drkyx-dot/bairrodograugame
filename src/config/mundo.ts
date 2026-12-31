import { CIDADE as C } from './cidade';

/** Medidas do que existe em volta do bairro, em metros. O bairro vai de 0 a FIM nos dois eixos. */
export const FIM = C.quadras * C.passo;

/** Pista expressa, a leste da última rua. Corre em Z e vira estrada depois do portão norte. */
export const AVENIDA = {
  /** Meio da pista expressa e metade da largura dela. */
  centro: FIM + 18,
  meiaPista: 6,
  /** Canteiro com palmeiras entre a rua do bairro e a expressa. */
  canteiroInicio: FIM + 6,
  /** Metade da abertura do canteiro em cada cruzamento. */
  abertura: 6.5,
  /** Fim da calçada leste, onde começam os prédios. */
  calcadaFim: FIM + 29,
  predioProf: 15,
  /** Rotatória no fim sul. */
  rotatoriaZ: FIM - 18,
  /** Daqui até a orla não há canteiro nem calçada: é o largo da rotatória. */
  largoInicio: FIM - 32,
  entrePalmeiras: 13,
} as const;

export const ROTATORIA = { ilha: 2.8, faixa: 5.8, fora: 9.4 } as const;

export const ORLA = {
  calcadaoInicio: FIM + 6,
  calcadaoFim: FIM + 14.5,
  /** A areia desce até aqui, chegando à profundidade `fundo`. */
  areiaFim: FIM + 74,
  fundo: -2.6,
  mar: -1.05,
  /** Ninguém passa daqui: água pela cintura. */
  limite: FIM + 54,
  entreCoqueiros: 16,
  quiosques: [40, 168, 296, 400],
  guardaSois: 46,
} as const;

/** O morro: fileiras de casas em degraus, a oeste da primeira rua. */
export const FAVELA = {
  /** Começo e fim em Z. */
  z0: 102,
  z1: 282,
  /** Onde começa a primeira fileira (X), indo para -X. */
  x0: -9,
  fileiras: 6,
  /** Fundo das casas, largura da viela e altura de cada degrau. */
  casa: 9.4,
  viela: 4,
  degrau: 2.6,
  /** Ladeira principal, na direção da rua do meio. */
  ladeiraZ: 3 * C.passo,
  ladeiraLarg: 8,
  /** Escadarias: Z do meio de cada uma, largura e número de degraus. */
  escadas: [117, 150, 234, 267],
  escadaLarg: 2.8,
  escadaDegraus: 13,
  /** Fundo do mirante, no alto. */
  mirante: 26,
  semente: 311,
} as const;

/** Estrada da serra: [x, z, altura]. Começa na avenida e termina na rotatória do portão norte. */
export const ESTRADA = {
  pontos: [
    [FIM + 18, 0, 0], [FIM + 18, -28, 0], [FIM + 17, -58, 1], [FIM - 2, -104, 5], [FIM - 46, -142, 9.5], [FIM - 98, -148, 12],
    [FIM - 140, -116, 10.5], [FIM - 180, -84, 8], [FIM - 224, -80, 8], [FIM - 262, -110, 10.5], [FIM - 298, -150, 13],
    [FIM - 340, -168, 12.5], [FIM - 376, -146, 8.5], [FIM - 388, -108, 4], [FIM - 384, -76, 1], [FIM - 384, -46, 0],
  ] as readonly (readonly [number, number, number])[],
  meiaPista: 6,
  /** A partir desta distância do meio da estrada o terreno começa a virar morro, e aqui já é morro. */
  acostamento: 9,
  morro: 32,
  alturaMorros: 11,
  /** Área em que se pode andar ao norte do bairro. */
  x0: -30,
  x1: FIM + 60,
  z0: -216,
  /** Tamanho de cada quadrado do terreno. */
  celula: 4,
  arvores: 210,
  /** Distância entre os postes de proteção (guard-rail). */
  entrePostes: 4,
} as const;

/** Portões abertos no muro norte: meio (X) e metade da largura. */
export const PORTAO_NORTE = { x: C.passo, meio: 6 } as const;
/** Altura das barreiras invisíveis no fim do mundo. */
export const ALTURA_BARREIRA = 45;

/** Cores do cenário novo. */
export const CORES_FORA = {
  areia: '#ecd49b',
  areiaMolhada: '#c9a96f',
  concreto: '#b5ab9b',
  arrimo: '#a39582',
  grama: '#76a653',
  terra: '#b98a58',
  asfalto: '#565a61',
  predios: ['#f1e6d2', '#e7c9a4', '#bcd6dc', '#f0b79b', '#d8dcc0', '#c9bfe0', '#f5f0e4', '#9fc4c1'],
  frisos: ['#ffffff', '#d98a4e', '#2f7f86', '#7a4630'],
  guardaSol: ['#e5322d', '#f2b705', '#17a7a0', '#1769d2', '#ff8f6b'],
} as const;
