/** Números de árvores, praça, campinho, postes e arredores. Medidas em metros. */
export const ARVORES = {
  /** Altura de tronco para a qual os modelos foram desenhados; as outras são escaladas. */
  troncoPadrao: 3.1,
  palmeiraPadrao: 7,
  /** Flores caídas em volta de cada ipê, e até onde se espalham. */
  floresNoChao: 190,
  raioFlores: 2.7,
  cores: {
    tronco: '#6d4c33',
    comum: ['#37682f', '#5d9a40', '#9cc25c'],
    'ipe-amarelo': ['#e0a400', '#f8c81c', '#ffe45c'],
    'ipe-rosa': ['#b8488f', '#dd70b6', '#f5a5d6'],
    palmeira: ['#3c7a35', '#5f9a42', '#8db552'],
    palhaSeca: '#7d6440',
    troncoPalmeira: ['#a39177', '#8c7a61'],
  },
} as const;

/** Folhas recortadas, galhos e capim. */
export const FOLHAGEM = {
  /** Lado da folha de desenhos (pixels). */
  textura: 512,
  /** Abaixo desta opacidade o ponto é vão entre as folhas. */
  corte: 0.45,
  /** Ramos em cada uma das bolas da copa: normal e no celular; e na árvore de meia distância, na copa toda. */
  ramos: 44,
  ramosLeve: 26,
  ramosMedio: 54,
  /** Tamanho do ramo em relação ao raio da bola. */
  tamanhoRamo: 1.1,
  /** Quanto o vento move tronco, folhas e capim. */
  ventoTronco: 0.0035,
  ventoFolha: 0.022,
  ventoCapim: 0.16,
  /** Sol que atravessa as folhas quando se olha contra ele. */
  contraLuz: 0.5,
} as const;

/** Capim que nasce em volta do jogador na serra, nos canteiros e na praça. Medidas em metros. */
export const CAPIM = {
  /** Até onde ele aparece em cada qualidade (0 = sem capim). */
  alcance: { celular: 0, baixa: 12, media: 24, alta: 30 },
  /** Lado de cada quadrado plantado de uma vez, e touceiras em cada um. */
  quadrado: 6,
  touceiras: 48,
  /** Quadrados plantados por quadro, no máximo: evita travar em alta velocidade. */
  porQuadro: 6,
  largura: 0.62,
  altura: 0.42,
  /** Tamanho na serra (mato alto) e na cidade (aparado). */
  naSerra: [0.7, 1.5],
  naCidade: [0.4, 0.62],
  /** Claridade do capim nas qualidades sem sombra de contato. */
  semContato: 0.6,
} as const;

/** Mato, terra e areia, desenhados na placa de vídeo pela posição no mundo. */
export const SOLO = {
  /** Detalhe fino: inteiro até aqui, e some nesta distância (m). */
  detalhePerto: 14,
  detalheLonge: 75,
  /** Quantas vezes por metro o desenho miúdo se repete, em cada um dos dois tamanhos. */
  repeteA: 0.43,
  repeteB: 0.19,
  matoEscuro: 0.6,
  matoClaro: 1.3,
  corPalha: '#a89a55',
  palha: 0.5,
  corTerra: '#94795a',
  corPedra: '#a79d90',
  corAreia: '#e6cf9f',
  corAreiaMolhada: '#8d7250',
  relevoMato: 0.05,
  relevoTerra: 0.05,
  relevoAreia: 0.05,
} as const;

/** Ondas e cor do mar. */
export const MAR = {
  /** Altura da onda que quebra perto da praia e do balanço ao longe (m). */
  quebra: 0.5,
  aoLonge: 0.16,
  raso: '#35b5ab',
  fundo: '#0d5670',
  /** Distância da beira em que a cor de fundo toma conta (m). */
  ateOFundo: 46,
  /** Quanto as ondinhas miúdas entortam o reflexo. */
  miudas: 0.5,
  /** A água vira opaca conforme a profundidade (por metro). */
  turva: 1.9,
  /** Comprimento de cada quadrado da malha, na beira e de lado (m). */
  malhaBeira: 1.3,
  malhaLado: 7,
} as const;

export const FIACAO = {
  alturaPoste: 8,
  /** Cabos de cima: afastamento do poste, altura e barriga no meio do vão. */
  cabos: [
    { x: -0.9, y: 7.42, barriga: 0.6 }, { x: 0, y: 7.5, barriga: 0.6 }, { x: 0.9, y: 7.42, barriga: 0.6 },
    { x: 0.16, y: 6.2, barriga: 0.85 }, { x: -0.16, y: 5.9, barriga: 1.05 }, { x: 0.17, y: 5.65, barriga: 0.8 },
  ],
  raioCabo: 0.018,
  trechos: 10,
  /** Um transformador a cada tantos postes. */
  transformadorACada: 5,
} as const;

/** Lado da textura do piso do campinho e da praça, em pixels. */
export const PISO_TEXTURA = 2048;
/** Quanto o piso fica acima da calçada: evita que as superfícies tremam. */
export const PISO_FOLGA = { perto: 0.03, longe: 0.07 } as const;

export const PRACA_MOVEIS = {
  /** Bancos ao longo dos caminhos: distância do centro e do meio do caminho. */
  bancoDistancia: 9,
  bancoLado: 2.45,
  bancoAltura: 0.42,
  /** Canteiros: centro (em X e Z) e raio. */
  canteiro: 6.6,
  canteiroRaio: 1.5,
} as const;

/** Comprimento de cada bloco de palmeiras da avenida e da orla (m). */
export const BLOCO_PALMEIRAS = 110;

export const ARREDORES = {
  /** Bruma nos morros: fração da cor do horizonte no pé e no topo, e altura (m) em que ela rareia. */
  brumaPe: 1,
  brumaTopo: 0.38,
  brumaAltura: 42,
  alcance: 700,
  muroEspessura: 0.6,
  muroPilar: 8,
  arvoresSoltas: 230,
  morros: 26,
  /** Quanto dos morros tem paredão de pedra (-1 = tudo, 1 = nada). */
  pedraNoMorro: 0.25,
  /** Distância do meio dos morros até a borda do mundo. */
  morroMinimo: 120,
  morroVariacao: 65,
  casasPorMorro: 64,
  /** Um morro com casas a cada tantos. */
  morroComCasas: 2,
  /** Morros vizinhos com casas em cada desenho: a câmera só vê alguns de cada vez. */
  morrosPorBloco: 3,
  coresMorro: ['#4d8150', '#5b9055', '#42744e'],
} as const;
