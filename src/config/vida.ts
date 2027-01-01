/** Trânsito. Metros, segundos. */
export const TRAFEGO = {
  /** Distância do meio da rua até o meio da mão de direção. */
  faixa: 2.6,
  /** Os carros esperam a esta distância do meio do cruzamento (linha de parada). */
  parada: 9.8,
  /** Velocidade no trecho reto (sorteada entre as duas) e dentro do cruzamento. */
  velMinima: 8,
  velMaxima: 12,
  velCurva: 5,
  velCruzamento: 8,
  /** Na avenida e na estrada, a velocidade do trecho reto é multiplicada por isto. */
  expressa: 1.45,
  /** Perto delas, parte dos veículos que nasce ali em vez de nas ruas. */
  parteNaRota: 0.45,
  aceleracao: 2.6,
  /** Freada confortável e freada de emergência. */
  freada: 4,
  freadaMaxima: 11,
  /** Espaço que deixam até o da frente, parados, e tempo de distância em movimento. */
  folga: 1.8,
  tempoSeguro: 1.1,
  /** A partir desta distância da linha de parada, pedem a vez no cruzamento. */
  pedirVez: 16,
  /** Largura livre que exigem para passar ao lado de algo, além do raio dele. */
  margemLateral: 1.05,
  /** Bloqueado por este tempo, buzina; por este outro, some se ninguém estiver vendo. */
  buzinar: 2.5,
  desistir: 14,
  /** Assustado com uma batida, fica parado por este tempo. */
  susto: 4,
  /** Nascem e somem em volta do jogador, entre estas distâncias. */
  nascerMin: 75,
  nascerMax: 170,
  sumir: 200,
} as const;

/** Carros estacionados junto ao meio-fio, que dá para pegar. */
export const ESTACIONADOS = { quantidade: 44, distanciaMeio: 4.95 } as const;

/** Quantos existem ao mesmo tempo, por nível de qualidade. */
export const QUANTIDADE = {
  celular: { carros: 8, motos: 4 },
  baixa: { carros: 11, motos: 5 },
  media: { carros: 17, motos: 8 },
  alta: { carros: 24, motos: 11 },
} as const;

/** Tirar fina: passar raspando em um carro durante o grau. */
export const FINA = {
  pontos: 60,
  /** Precisa estar empinando há este tempo e acima desta velocidade. */
  tempoGrau: 0.5,
  velMinima: 8,
  /** Espaço máximo entre a moto e a lateral do carro (m). */
  espaco: 1.5,
  /** O mesmo carro só vale de novo depois deste tempo. */
  espera: 4,
} as const;

export const CARRO = {
  resistencia: 0.12,
  freio: 16,
  re: 7,
  velRe: 8,
  freioMao: 6,
  /** Quão rápido a derrapagem lateral some: normal e com freio de mão. */
  aderencia: 7,
  aderenciaFreioMao: 1.3,
  giroMaximo: 1.7,
  giroVelocidade: 17,
  giroFreioMao: 1.45,
  volante: 6,
  /** Altura livre embaixo da caixa de colisão: passa por cima do meio-fio. */
  vao: 0.32,
  /** Quão rápido a carroceria acompanha o chão. */
  suspensao: 14,
  /** Batida mais forte que isto (m/s) treme a câmera e faz barulho. */
  impacto: 4,
  distanciaEntrar: 1.6,
  velParaDescer: 4,
  /** Carros largados: quantos guardar, e a que distância somem. */
  largadosMaximo: 5,
  largadosSumir: 120,
  distanciaCamera: 6.4,
} as const;
