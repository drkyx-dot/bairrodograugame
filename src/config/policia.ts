/** Polícia e estrelas de procurado (0 a 6). Listas: uma posição por estrela, começando em 0. Metros, segundos, m/s. */
export const POLICIA = {
  maximo: 6,
  /** Campo de visão: alcance, meio ângulo (rad) e distância em que percebe até de costas. */
  visao: 45,
  visaoAngulo: 1.2,
  visaoPerto: 9,
  /** Tempo sendo visto sem capacete até começar a perseguição. */
  tempoNotar: 1,
  /** Tempo que a vítima leva para completar a ligação. */
  tempoLigacao: 9,
  /** Tempo fora da vista para despistar. */
  despistar: [0, 12, 16, 21, 27, 34, 42],
  /** Fugindo à vista da polícia por este tempo, ganha mais uma estrela. */
  subirFugindo: [0, 22, 28, 36, 48, 65, Infinity],
  /** Abaixo desta velocidade não conta como fuga. */
  velFuga: 5,
  /** Quantas unidades perseguem, e de quanto em quanto tempo chega outra. */
  unidades: [0, 2, 3, 5, 6, 8, 10],
  reforco: [0, 5, 4, 3, 2.4, 1.8, 1.3],
  /** Velocidade máxima e aceleração na perseguição. */
  velCarro: [0, 15, 18, 21, 24, 28, 32],
  velMoto: [0, 16, 20, 24, 28, 32, 37],
  aceleracao: [7, 6, 7, 8, 9, 10.5, 12],
  /** Parte das unidades que corta caminho para sair na sua frente, e quantos segundos ela prevê. */
  interceptam: [0, 0, 0.25, 0.4, 0.5, 0.6, 0.6],
  previsao: [0, 0, 1.4, 1.8, 2.2, 2.6, 3],
  /** Bloqueios de rua ao mesmo tempo. */
  bloqueios: [0, 0, 0, 1, 1, 2, 3],
  freada: 14,
  /** Distância que a polícia guarda de quem está caído no chão (m). */
  folgaCaido: 2.2,
  giro: 2.4,
  /** Aperto máximo das curvas (m/s²): correndo, moto e carro precisam abrir ou frear, como de verdade. */
  aderencia: { moto: 13, carro: 11 },
  /** Atraso para notar que o jogador acelerou ou freou (s). */
  reacao: 0.7,
  /**
   * Com o jogador andando a mais de `velMinima` m/s, cada um tem o seu lugar atrás dele, que muda com o tempo: distância
   * (m, de/até), desvio para o lado (m, até), quanto os dois balançam, e a pressa para corrigir (1/s).
   */
  escolta: { velMinima: 5, perto: 7, longe: 15, lado: 2.6, balancoLongo: 2.2, balancoLado: 0.8, pressa: 0.55, alcance: 32 },
  /** Reforços aparecem fora da vista, entre estas distâncias. */
  reforcoMin: 70,
  reforcoMax: 135,
  /** Preso: quase parado, com um policial perto, por este tempo. */
  prenderDistancia: 4.5,
  prenderVelocidade: 2,
  /** Se você está de carro, os dois carros se encostam antes: estas distâncias (m) a mais entre os centros. */
  folgaCarro: 1.8,
  /** Abaixo desta velocidade (m/s) ele encosta sem empurrar o seu carro; acima, pode bater. */
  naoEmpurra: 6,
  prenderTempo: 2.2,
  /** Depois de preso ou de despistar, a polícia não implica com nada por este tempo. */
  tregua: 6,
} as const;

/** Policial de moto com cassetete: emparelha, ergue o braço (dá tempo de fugir) e bate. Quem leva, cai. */
export const CASSETETE = {
  /** Tempo mínimo entre duas tentativas do mesmo policial, por estrela. */
  espera: [Infinity, 9, 8, 7, 6, 5, 4.5],
  /** Depois que alguém acertou, todos esperam isto: dá tempo de levantar e correr. */
  descanso: 12,
  /** Começa a emparelhar a esta distância, e fica a esta distância do lado (m). */
  chega: 18,
  lado: 1.35,
  /** Chega por fora, a esta distância, e só fecha para o lado do jogador no fim. */
  abre: 2.5,
  /** Se não conseguir bater neste tempo, desiste, recua e espera `desiste` s. */
  investida: 5,
  desiste: 3.5,
  /** O cassetete fica na mão direita: ele vem sempre pela esquerda do jogador. Ergue o braço se estiver a menos disto; acerta se, no fim, ainda estiver a menos de `acerta`. */
  ergue: 2.1,
  acerta: 2.35,
  /** Diferença de velocidade máxima para erguer o braço (m/s). */
  diferenca: 7,
  /** Braço erguido (o aviso) e o golpe (s). */
  aviso: 0.65,
  golpe: 0.62,
  /** Da descida do braço até acertar (s). */
  impacto: 0.14,
  /** Parado, ele só é preso, sem bater (m/s). */
  velMinima: 1.5,
  /** Empurrão em quem leva (m/s) e força da batida na moto, que risca de um lado. */
  empurra: 2.6,
  sobe: 1.9,
  forca: 5,
} as const;

/** A prisão em câmera lenta: ele se ajoelha com as mãos na cabeça. */
export const RENDICAO = {
  /** Duração para quem joga (s) e velocidade do tempo (1 = normal). */
  duracao: 5.2,
  lentidao: 0.26,
  /** Parte da cena em que ele ainda está se ajoelhando (fração). */
  ajoelha: 0.72,
  /** O policial chega andando: de onde e até onde (m), e a que velocidade (m/s). */
  policialDe: 3.4,
  policialAte: 1.5,
  policialAnda: 1.7,
  /** Câmera: distância no começo e no fim (m), altura, para onde olha e quanto gira (rad). */
  camera: { de: 3.3, ate: 2, altura: 0.8, mira: 0.95, giro: 0.75,
    /** Parte da cena em que a frase aparece (0 a 1). */
    frase: 0.3 },
} as const;

/** Gravidade: com quantas estrelas cada crime começa. Se já há perseguição, soma pelo menos uma. */
export const CRIMES = {
  desordem: { nome: 'Perturbar o sossego', estrelas: 1, multa: 200 },
  semCapacete: { nome: 'Pilotar sem capacete', estrelas: 1, multa: 130 },
  rouboCarro: { nome: 'Roubo de carro', estrelas: 2, multa: 700 },
  rouboMoto: { nome: 'Roubo de moto', estrelas: 2, multa: 600 },
  atropelo: { nome: 'Derrubar um motoqueiro', estrelas: 2, multa: 800 },
  golpe: { nome: 'Golpe por telefone', estrelas: 2, multa: 1000 },
  policialCaido: { nome: 'Derrubar um policial', estrelas: 3, multa: 1500 },
  furouBlitz: { nome: 'Furar a blitz', estrelas: 3, multa: 900 },
  tentativa: { nome: 'Tentativa de furto', estrelas: 1, multa: 300 },
  /** Estes dois são descobertos na revista da blitz. */
  receptacao: { nome: 'Andar com veículo roubado', estrelas: 2, multa: 600 },
  itemIlegal: { nome: 'Itens ilegais na mochila', estrelas: 1, multa: 700 },
  motoPolicia: { nome: 'Roubo de moto da polícia', estrelas: 4, multa: 2500 },
  quadrilha: { nome: 'Central de golpes', estrelas: 5, multa: 5000 },
} as const;
export type TipoCrime = keyof typeof CRIMES;

export const DELEGACIA = {
  multaSemCnh: 800,
  /** Multa pela fuga: este valor vezes o quadrado das estrelas. */
  multaFuga: 60,
} as const;

export const BLOQUEIO = {
  /** Distância do jogador em que é montado, e quando é desmontado. */
  minimo: 75,
  maximo: 165,
  sumir: 200,
  /** Depois deste tempo, muda de lugar se o jogador não estiver perto. */
  duracao: 40,
  /** Espera entre desmontar um e montar outro. */
  intervalo: 5,
  cones: 6,
} as const;

export const ATROPELO = {
  /** Diferença de velocidade (m/s) para derrubar um motoqueiro. */
  minimo: 3,
  /** De moto, acima disto você também cai; abaixo, perde esta parte da velocidade. */
  voceCai: 11,
  perde: 0.35,
  /** Parte da velocidade de quem bate que vai para quem é derrubado. */
  empurra: 0.75,
  /** Velocidade em que o motoqueiro volta andando até a moto. */
  andar: 2.4,
  /** Quem caiu espera isto antes de ligar para a polícia. */
  ligar: 6,
} as const;

/** Patrulha normal: quantas viaturas de carro e grupos de moto rodam pelo bairro. */
export const PATRULHA = {
  celular: { carros: 1, grupos: 1 },
  baixa: { carros: 1, grupos: 1 },
  media: { carros: 2, grupos: 1 },
  alta: { carros: 2, grupos: 2 },
  /** Policiais por grupo de moto. */
  grupoMinimo: 2,
  grupoMaximo: 3,
  espacoGrupo: 3.6,
} as const;
