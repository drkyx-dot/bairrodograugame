/** Tutorial, partículas e marcas de pneu. */
export const TUTORIAL = {
  /** Distância andada no primeiro passo (m). */
  metrosAndando: 5,
  /** Velocidade pedida no passo de acelerar (m/s). 7 ≈ 25 km/h. */
  velAcelerar: 7,
  /** Quanto do guidão precisa virar para cada lado. */
  guidao: 0.5,
  /** Ângulo da frente que conta como grau dado (rad), e segundos a segurar depois. */
  anguloGrau: 0.45,
  segundosGrau: 1.5,
  /** Quanto tempo o "feito" fica na tela (s). */
  comemorar: 0.9,
} as const;

export type TipoParticula = 'poeira' | 'areia' | 'fumaca' | 'escape' | 'faisca' | 'respingo' | 'borrifo' | 'folha' | 'florAmarela' | 'florRosa' | 'lasca';

interface FichaParticula {
  cor: string;
  /** Tamanho ao nascer e ao sumir (m). */
  tamanho: readonly [number, number];
  vida: number;
  /** Opacidade no começo. */
  forca: number;
  /** Aceleração vertical (m/s²): negativa cai, positiva sobe. */
  peso: number;
  /** Quanto o ar freia (por segundo). */
  freio: number;
}

export const PARTICULAS: Readonly<Record<TipoParticula, FichaParticula>> = {
  poeira: { cor: '#bf9468', tamanho: [0.35, 2.3], vida: 1.7, forca: 0.26, peso: 0.25, freio: 2.2 },
  areia: { cor: '#e6d2a4', tamanho: [0.3, 1.3], vida: 0.95, forca: 0.55, peso: -2, freio: 1.8 },
  fumaca: { cor: '#e6e3de', tamanho: [0.35, 2.6], vida: 1.9, forca: 0.24, peso: 0.7, freio: 2 },
  escape: { cor: '#b9bcbf', tamanho: [0.07, 0.42], vida: 0.7, forca: 0.2, peso: 0.5, freio: 1.5 },
  faisca: { cor: '#ffc04a', tamanho: [0.07, 0.03], vida: 0.45, forca: 1, peso: -9, freio: 0.6 },
  respingo: { cor: '#c9d8e2', tamanho: [0.05, 0.22], vida: 0.45, forca: 0.45, peso: -8, freio: 0.8 },
  // Névoa de água que o pneu levanta no chão encharcado.
  borrifo: { cor: '#c3ced6', tamanho: [0.3, 1.9], vida: 0.9, forca: 0.22, peso: -0.6, freio: 1.9 },
  // Folhas e pétalas caem devagar; lascas de madeira e concreto, depressa.
  folha: { cor: '#5b9a45', tamanho: [0.17, 0.14], vida: 2.6, forca: 1, peso: -1.9, freio: 1.5 },
  florAmarela: { cor: '#f5c62a', tamanho: [0.17, 0.14], vida: 2.8, forca: 1, peso: -1.7, freio: 1.5 },
  florRosa: { cor: '#dd74b8', tamanho: [0.17, 0.14], vida: 2.8, forca: 1, peso: -1.7, freio: 1.5 },
  lasca: { cor: '#c9a36c', tamanho: [0.12, 0.08], vida: 0.9, forca: 1, peso: -9, freio: 0.5 },
};

export const EFEITOS = {
  /** Quantas partículas existem ao mesmo tempo, por qualidade. */
  maximo: { celular: 70, baixa: 140, media: 320, alta: 600 },
  /** Partículas por segundo de cada efeito com força total. */
  porSegundo: { poeira: 32, areia: 38, fumaca: 42, escape: 9, faisca: 90, respingo: 60, borrifo: 30, folha: 0, florAmarela: 0, florRosa: 0, lasca: 0 },
  /** Marcas de pneu no asfalto: quantas ficam, largura (m), distância entre elas (m) e quanto duram (s). */
  marcas: 260,
  larguraMarca: 0.1,
  passoMarca: 0.35,
  duracaoMarca: 25,
  /** O pneu de trás escorrega: força do freio traseiro acima desta velocidade (m/s). */
  velDerrapar: 4,
  /** Fração da força de curva em que o pneu começa a cantar. */
  curvaCantando: 0.86,
  /** Arrancada: até esta velocidade (m/s), acelerador no fundo solta fumaça nas motos fortes. */
  velArrancada: 4.5,
  aceleracaoForte: 9,
  /** No RL, a rabeta raspa no chão acima deste ângulo (rad) e desta velocidade (m/s). */
  anguloRaspar: 1.24,
  velRaspar: 3,
} as const;

export const SONS = {
  derrapada: 0.16,
  vento: 0.1,
  /** Velocidade em que o vento chega ao máximo (m/s). */
  velVento: 34,
  raspada: 0.2,
  passo: 0.1,
  marcha: 0.06,
  estouro: 0.16,
  dinheiro: 0.12,
  aviso: 0.07,
  estrela: 0.12,
  preso: 0.3,
  tiro: 0.34,
  radar: 0.3,
  clique: 0.05,
  capacete: 0.14,
  passarinho: 0.035,
  grilo: 0.014,
  /** Metros entre um passo e outro, andando e correndo. */
  metrosPorPasso: 0.95,
} as const;
