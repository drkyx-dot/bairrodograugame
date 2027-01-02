/** Física das coisas da rua: árvores, postes e objetos leves. Metros, segundos, kg e m/s. */

/** Quantos corpos soltos podem existir ao mesmo tempo. Passou disto, o mais antigo some (antes, os fora da vista). */
export const LIMITES_SOLTOS = {
  /** Árvores e postes caídos. */
  pesados: 12,
  /** Lixeiras, cadeiras, bancos... */
  leves: 36,
  /** Peças que caíram de motos e carros. */
  pecas: 24,
  /** Tocos de árvores e postes quebrados. */
  tocos: 64,
  /** Uma peça some depois deste tempo, quando ninguém está olhando. */
  duracaoPeca: 60,
} as const;

export const CORPO_SOLTO = {
  /** Peças pequenas ganham no mínimo esta espessura, para não atravessar o chão. */
  espessuraMinima: 0.06,
  densidadePeca: 120,
  atrito: 0.75,
  quique: 0.3,
  /** Quanto o ar segura o giro das coisas leves, das peças e dos troncos (por segundo). */
  freioGiro: 0.6,
  freioGiroPesado: 0.9,
  /** O mesmo para o movimento: sem isto, o que é redondo rolaria sem fim. */
  freioAndar: 0.25,
  /** Depois de tantos segundos do último empurrão, os freios aumentam para ela parar de vez e não gastar física. */
  acalmar: 4,
  freioCalmo: 4,
  /** Calma e mais devagar que isto (m/s e rad/s): dorme na hora. */
  dormir: 0.12,
  /** Caiu abaixo disto, saiu do mundo. */
  fundo: -12,
} as const;

/** Coisas grandes, presas no chão: só carro rápido derruba. */
export interface FichaPesada {
  /** Velocidade do carro (m/s) a partir da qual o tronco quebra. 11 m/s = 40 km/h. */
  quebra: number;
  /** Largura do tronco (m), altura do miolo e raio da copa que também bate nas coisas (0 = sem copa). */
  tronco: number;
  copa: number;
  massa: number;
}
/** O que o carro perde ao derrubar: uma parte fixa (fração da velocidade que quebra) e uma parte da própria velocidade. */
export const QUEBRA = {
  perdeFixo: 0.45,
  perdeParte: 0.15,
  /** Abaixo disto (m/s), encostar numa árvore não faz nada; acima, ela balança e solta folhas. */
  balanca: 2.5,
  /** Raio (m) da ponta do veículo até o tronco em que a moto, que cai antes, também balança a árvore. */
  folga: 0.15,
  /** O tronco sai com esta velocidade mínima e ganha isto por m/s acima do limite. */
  empurrao: 1.6,
  empurraoPorVel: 1.05,
  /** Sai pelo menos esta fração mais rápido que o carro que segue. */
  naFrente: 1.12,
  /** Para cima (m/s): fixo e por m/s acima do limite. */
  salto: 0.9,
  saltoPorVel: 0.42,
  /** Giro ao tombar para a frente (rad/s) e quanto ele cresce por m/s acima do limite. */
  tomba: 1.1,
  tombaPorVel: 0.24,
  /** Bater fora do meio do para-choque faz rodar e sair de lado. */
  rodaPorLado: 1.8,
  saiDeLado: 2.2,
  /** Segundos em que o tronco atravessa os veículos, para não travar o carro que o derrubou. */
  semBater: 0.4,
  /** E só volta a bater quando nenhum veículo está a menos disto do tronco (m). */
  livre: 2.3,
  /** Carro encostado em tronco caído: empurra com esta velocidade além da dele (m/s), para a frente, para o lado e para cima. */
  arrasta: 1.4,
  arrastaLado: 1.6,
  arrastaCima: 0.7,
  /** Empurrou por este tempo (s) sem sair do lugar: o carro passa por cima, para nunca ficar preso. */
  preso: 1.2,
  /** O trânsito desvia do que caiu por este tempo (s); depois, empurra. */
  desviar: 12,
  /** No meio da rua, some depois deste tempo (s), quando ninguém está olhando. */
  limparRua: 25,
  /** Distância (m) do meio da rua em que ainda atrapalha. */
  meiaRua: 6.5,
  /** Volta ao normal a esta distância (m) se ninguém estiver olhando, e a esta outra de qualquer jeito. */
  voltar: 130,
  voltarSempre: 420,
  /** Toco que fica no chão (m). */
  toco: 0.28,
} as const;

export const PESADOS = {
  comum: { quebra: 11, tronco: 0.17, copa: 0.95, massa: 210 },
  'ipe-amarelo': { quebra: 11, tronco: 0.17, copa: 0.95, massa: 210 },
  'ipe-rosa': { quebra: 11, tronco: 0.17, copa: 0.95, massa: 210 },
  palmeira: { quebra: 13, tronco: 0.17, copa: 0.55, massa: 300 },
  poste: { quebra: 18, tronco: 0.16, copa: 0, massa: 420 },
} as const satisfies Record<string, FichaPesada>;
export type TipoPesado = keyof typeof PESADOS;

/** Balanço da árvore depois de uma batida fraca. */
export const BALANCO = {
  /** Inclinação (rad) por m/s de batida, e o máximo. */
  porVel: 0.011,
  maximo: 0.1,
  /** Balanços por segundo e quanto dura (s). */
  vezes: 2.6,
  duracao: 1.6,
  /** Folhas que caem: numa batida fraca (por m/s) e quando a árvore quebra. */
  folhas: 1.6,
  folhasQuebra: 46,
  lascas: 14,
} as const;

/** Objetos leves da calçada. */
export interface FichaLeve {
  /** Meia largura, meia altura e meia profundidade da caixa de colisão (m). */
  meia: readonly [number, number, number];
  massa: number;
  /** Fração da velocidade que a moto e o carro perdem ao bater. */
  perdeMoto: number;
  perdeCarro: number;
  /** Acima desta velocidade (m/s) o piloto da moto cai. 24 m/s = 86 km/h. */
  derruba: number;
  /** Chance relativa de aparecer na calçada (0 = tem lugar próprio). */
  peso: number;
  /** Fica junto da parede em vez de junto do meio-fio. */
  naParede?: boolean;
}
export const LEVES = {
  lixeira: { meia: [0.24, 0.45, 0.24], massa: 12, perdeMoto: 0.12, perdeCarro: 0.02, derruba: 25, peso: 4 },
  saco: { meia: [0.26, 0.24, 0.26], massa: 6, perdeMoto: 0.07, perdeCarro: 0.01, derruba: 31, peso: 6 },
  caixote: { meia: [0.28, 0.17, 0.2], massa: 7, perdeMoto: 0.1, perdeCarro: 0.01, derruba: 27, peso: 4 },
  cone: { meia: [0.17, 0.33, 0.17], massa: 3, perdeMoto: 0.03, perdeCarro: 0, derruba: 45, peso: 1.5 },
  cadeira: { meia: [0.26, 0.42, 0.26], massa: 3, perdeMoto: 0.06, perdeCarro: 0.01, derruba: 33, peso: 3, naParede: true },
  mesa: { meia: [0.4, 0.37, 0.4], massa: 8, perdeMoto: 0.12, perdeCarro: 0.02, derruba: 25, peso: 0, naParede: true },
  placa: { meia: [0.3, 0.45, 0.22], massa: 6, perdeMoto: 0.08, perdeCarro: 0.01, derruba: 28, peso: 1.5 },
  vaso: { meia: [0.24, 0.42, 0.24], massa: 16, perdeMoto: 0.16, perdeCarro: 0.02, derruba: 22, peso: 2.5, naParede: true },
  banco: { meia: [0.9, 0.21, 0.23], massa: 45, perdeMoto: 0.3, perdeCarro: 0.05, derruba: 15, peso: 0 },
  guardasol: { meia: [0.95, 0.3, 0.3], massa: 7, perdeMoto: 0.1, perdeCarro: 0.02, derruba: 26, peso: 0 },
} as const satisfies Record<string, FichaLeve>;
export type TipoLeve = keyof typeof LEVES;

export const VOO_LEVE = {
  /** Sai com esta parte da velocidade de quem bateu, mais o mínimo (m/s). */
  parte: 1.05,
  minimo: 1.4,
  /** Para cima: fixo e por m/s. */
  salto: 1.1,
  saltoPorVel: 0.17,
  /** Giro (rad/s) por m/s, e o máximo. */
  giroPorVel: 0.5,
  giroMaximo: 11,
  /** Para o lado, conforme bateu fora do meio. */
  lado: 2.5,
  /** Quem está a pé chuta o que já está solto a partir desta velocidade (m/s). */
  chute: 1.2,
  /** Folga em volta do veículo (m). */
  folga: 0.12,
} as const;

/** Onde ficam os objetos leves. */
export const CALCADA_VIVA = {
  /** Tentativas por quadra, para cada tipo de quadra. Nem todas acham lugar livre. */
  porQuadra: { casas: 13, predios: 9, praca: 7, campo: 8, autoescola: 8, favela: 0 },
  /** Distância do centro da quadra até a fila do meio-fio e até a fila da parede (m). A calçada livre vai de 23 a 26. */
  meioFio: 25.45,
  parede: 23.4,
  /** Fica longe das esquinas, de árvores e postes, de outro objeto e da entrada dos locais (m). */
  esquina: 5,
  daArvore: 1.3,
  deOutro: 2.4,
  daEntrada: 7.5,
  doInicio: 4,
  /** Comércio põe mesa com cadeiras na porta: chance por casa com toldo. */
  mesaNoComercio: 0.55,
  semente: 53,
} as const;
