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
    comum: ['#2f7d3c', '#4b9a45', '#7dbb55'],
    'ipe-amarelo': ['#e0a400', '#f8c81c', '#ffe45c'],
    'ipe-rosa': ['#b8488f', '#dd70b6', '#f5a5d6'],
    palmeira: ['#2f7a3a', '#4d9a43', '#86b84e'],
  },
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
  brumaTopo: 0.5,
  brumaAltura: 42,
  alcance: 700,
  muroEspessura: 0.6,
  muroPilar: 8,
  arvoresSoltas: 230,
  morros: 26,
  /** Distância do meio dos morros até a borda do mundo. */
  morroMinimo: 120,
  morroVariacao: 65,
  casasPorMorro: 64,
  /** Um morro com casas a cada tantos. */
  morroComCasas: 2,
  /** Morros vizinhos com casas em cada desenho: a câmera só vê alguns de cada vez. */
  morrosPorBloco: 3,
  coresMorro: ['#5f9e63', '#6fae6a', '#4f8f62'],
} as const;
