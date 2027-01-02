/**
 * Medidas do corpo das pessoas, em metros, com ele de pé, braços soltos e pés no chão (y = 0).
 * Cada anel é um corte do corpo: [altura, meia largura, meia profundidade, quanto vai para a frente].
 */
export type Anel = readonly [y: number, larg: number, prof: number, frente?: number];

export const JUNTAS = {
  cintura: 0.92,
  /** Altura a partir da cintura em que a cabeça gira. */
  pescoco: 0.56,
  /** Ombro: distância do meio do corpo e altura a partir da cintura. */
  ombro: [0.208, 0.44],
  quadril: [0.1, 0.9],
  braco: 0.27,
  /** Do cotovelo ao punho, e do cotovelo ao meio da mão. */
  punho: 0.235,
  mao: 0.28,
  coxa: 0.42,
  /** Do joelho ao tornozelo, e do joelho à sola. */
  tornozelo: 0.4,
  sola: 0.46,
} as const;

/** Lados de cada tubo e distância entre os anéis: mais = mais redondo e mais pesado. O `leve` é das qualidades baixas. */
export const MALHA_CORPO = {
  completo: { tronco: 20, braco: 9, perna: 10, passo: 0.034, cabecaLados: 30, cabecaAneis: 24, cabeloLados: 24, cabeloAneis: 16, sapato: 12, miudos: 8, dedos: 6, cadarco: 3 },
  leve: { tronco: 14, braco: 6, perna: 8, passo: 0.05, cabecaLados: 22, cabecaAneis: 17, cabeloLados: 16, cabeloAneis: 11, sapato: 8, miudos: 6, dedos: 4, cadarco: 0 },
  /** Pilotos do trânsito: sem rosto (o capacete cobre) e com a mão fechada em uma peça só. */
  longe: { tronco: 10, braco: 5, perna: 6, passo: 0.085, cabecaLados: 0, cabecaAneis: 0, cabeloLados: 0, cabeloAneis: 0, sapato: 6, miudos: 4, dedos: 0, cadarco: 0 },
} as const;

/** Tamanho das dobras do pano (m). */
export const DOBRAS = { camisa: 0.0032, grosso: 0.0055, calca: 0.004, jeans: 0.0035 } as const;

/** Tronco, na altura do mundo. A camisa fica por fora do corpo. */
export const TRONCO = {
  corpo: [
    [0.98, 0.145, 0.098], [1.08, 0.147, 0.1, 0.003], [1.18, 0.165, 0.11, 0.006], [1.28, 0.18, 0.118, 0.008], [1.34, 0.176, 0.111, 0.003],
    [1.385, 0.16, 0.098, -0.003], [1.425, 0.126, 0.08, -0.008], [1.462, 0.08, 0.061, -0.008], [1.5, 0.053, 0.055, -0.003], [1.56, 0.05, 0.054, 0.003],
  ],
  camisa: [
    [0.915, 0.18, 0.132], [0.96, 0.178, 0.13], [1.02, 0.171, 0.122], [1.1, 0.168, 0.118, 0.003], [1.19, 0.179, 0.124, 0.006],
    [1.28, 0.192, 0.13, 0.008], [1.34, 0.188, 0.122, 0.003], [1.385, 0.172, 0.108, -0.003], [1.425, 0.138, 0.09, -0.008], [1.457, 0.097, 0.075, -0.008],
    [1.478, 0.073, 0.067, -0.005],
  ],
  quadril: [[0.79, 0.045, 0.05], [0.82, 0.12, 0.092, -0.004], [0.87, 0.172, 0.118, -0.008], [0.93, 0.172, 0.12, -0.006], [0.99, 0.16, 0.112], [1.03, 0.152, 0.104]],
} as const satisfies Record<string, readonly Anel[]>;

/** Braço: altura a partir do ombro. `frente` vale para dentro do corpo no alto do ombro. */
export const BRACO_CORPO = {
  pele: [
    [0.048, 0.02, 0.026], [0.035, 0.042, 0.045], [0.004, 0.055, 0.058], [-0.06, 0.053, 0.056], [-0.14, 0.046, 0.05], [-0.22, 0.041, 0.044], [-0.27, 0.038, 0.041],
    [-0.32, 0.04, 0.043], [-0.37, 0.038, 0.041], [-0.44, 0.03, 0.033], [-0.49, 0.022, 0.029], [-0.52, 0.02, 0.031],
  ],
  curta: [[0.056, 0.022, 0.03], [0.042, 0.046, 0.05], [0.008, 0.062, 0.065], [-0.07, 0.06, 0.064], [-0.14, 0.06, 0.064], [-0.2, 0.063, 0.067]],
  comprida: [
    [0.056, 0.022, 0.03], [0.042, 0.046, 0.05], [0.008, 0.061, 0.064], [-0.1, 0.057, 0.061], [-0.2, 0.052, 0.055], [-0.27, 0.05, 0.053], [-0.36, 0.049, 0.052],
    [-0.44, 0.042, 0.045], [-0.5, 0.035, 0.039],
  ],
  grossa: [
    [0.063, 0.024, 0.033], [0.05, 0.052, 0.056], [0.01, 0.07, 0.073], [-0.1, 0.067, 0.071], [-0.2, 0.063, 0.067], [-0.27, 0.06, 0.064], [-0.36, 0.061, 0.064],
    [-0.44, 0.057, 0.06], [-0.475, 0.045, 0.049], [-0.505, 0.039, 0.043],
  ],
} as const satisfies Record<string, readonly Anel[]>;

/** Perna: altura a partir do quadril. */
export const PERNA_CORPO = {
  pele: [
    [-0.3, 0.06, 0.064], [-0.37, 0.053, 0.057, 0.003], [-0.42, 0.049, 0.054, 0.006], [-0.47, 0.046, 0.05, 0.001], [-0.55, 0.051, 0.056, -0.01],
    [-0.63, 0.046, 0.051, -0.009], [-0.73, 0.034, 0.038, -0.004], [-0.8, 0.029, 0.034, -0.003], [-0.85, 0.031, 0.037],
  ],
  bermuda: [[0.07, 0.05, 0.06], [0.03, 0.084, 0.1, -0.006], [-0.05, 0.094, 0.106, -0.004], [-0.16, 0.09, 0.1], [-0.28, 0.086, 0.094], [-0.39, 0.087, 0.094, 0.002]],
  jeans: [
    [0.07, 0.05, 0.06], [0.03, 0.082, 0.098, -0.006], [-0.05, 0.091, 0.104, -0.004], [-0.16, 0.084, 0.095], [-0.28, 0.073, 0.082], [-0.42, 0.064, 0.07, 0.004],
    [-0.55, 0.063, 0.07, -0.006], [-0.7, 0.056, 0.062, -0.003], [-0.8, 0.057, 0.064],
  ],
  moletom: [
    [0.07, 0.05, 0.06], [0.03, 0.086, 0.102, -0.006], [-0.05, 0.097, 0.11, -0.004], [-0.16, 0.093, 0.103], [-0.28, 0.084, 0.092], [-0.42, 0.076, 0.082, 0.004],
    [-0.55, 0.073, 0.08, -0.006], [-0.68, 0.067, 0.073, -0.003], [-0.74, 0.052, 0.058], [-0.78, 0.044, 0.05],
  ],
} as const satisfies Record<string, readonly Anel[]>;

/** Calçado, do calcanhar ao bico: [para a frente, meia largura, meia altura, altura do meio]. */
export const SAPATO = {
  cabedal: [
    [-0.076, 0.012, 0.022, 0.05], [-0.068, 0.03, 0.036, 0.055], [-0.04, 0.039, 0.043, 0.06], [0, 0.041, 0.045, 0.062], [0.04, 0.043, 0.037, 0.056],
    [0.09, 0.047, 0.027, 0.046], [0.13, 0.044, 0.022, 0.041], [0.158, 0.031, 0.017, 0.036], [0.172, 0.01, 0.009, 0.031],
  ],
  sola: [[-0.083, 0.014, 0.013, 0.014], [-0.074, 0.034, 0.014, 0.014], [0, 0.041, 0.014, 0.014], [0.09, 0.051, 0.014, 0.014], [0.14, 0.046, 0.013, 0.015], [0.168, 0.03, 0.011, 0.017], [0.181, 0.01, 0.008, 0.019]],
  pe: [[-0.066, 0.01, 0.016, 0.045], [-0.056, 0.027, 0.026, 0.05], [-0.02, 0.031, 0.034, 0.058], [0.03, 0.035, 0.029, 0.053], [0.08, 0.041, 0.018, 0.042], [0.115, 0.041, 0.012, 0.036], [0.13, 0.03, 0.008, 0.034]],
} as const satisfies Record<string, readonly (readonly [number, number, number, number])[]>;

/** Cabeça: centro a partir da cintura e meio tamanho (largura, altura, profundidade). */
export const CABECA = { y: 0.715, z: 0.008, larg: 0.103, alt: 0.138, prof: 0.12 } as const;

/** Mãos na moto: giro do antebraço e dobra do punho (rad). O pé acompanha o chão até estes limites. */
export const PUNHO_MOTO = { giro: 1.35, dobra: -0.35 } as const;
export const TORNOZELO = { minimo: -0.75, maximo: 0.85 } as const;

/** Superfície: daqui para cima a aspereza é de pano. Repetições por metro e força de cada textura. */
export const PANO = { asperezaDoPano: 0.8, desbotado: 2.3, forcaDesbotado: 0.3, trama: 61, forcaTrama: 0.16, forcaPele: 0.14 } as const;
