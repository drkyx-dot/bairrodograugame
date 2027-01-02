/** Batidas: quanto amassa, o que cai, como isso atrapalha e quanto custa consertar. Metros, segundos e reais. */

export interface RegraDano {
  /** Abaixo disto (m/s) não acontece nada. */
  minimo: number;
  /** A partir daqui (m/s) começa a amassar; antes, só arranha. */
  amassa: number;
  /** Uma batida só, com esta força (m/s), destrói a região inteira. */
  destroi: number;
  /** Maior que 1: batida média amassa menos e a forte, muito mais. */
  curva: number;
  /** Dano de um arranhão (0 a 1). */
  arranhao: number;
}

export const DANO_MOTO: RegraDano = { minimo: 2, amassa: 5, destroi: 30, curva: 0.85, arranhao: 0.05 };
export const DANO_CARRO: RegraDano = { minimo: 4, amassa: 5, destroi: 28, curva: 0.9, arranhao: 0.04 };

/** Depois de bater, a moto cai de lado: parte da força vai também para o lado em que ela tomba. */
export const TOMBO = {
  parte: 0.45,
  virou: 0.45,
  /** Cair por bater em uma árvore ou em alguém: parte da velocidade que vira pancada na frente. */
  semParede: 0.8,
  /** Atropelar uma moto sem cair: parte da força que amassa o próprio veículo. */
  atropelou: 0.45,
} as const;

export type Regiao = 'frente' | 'tras' | 'esquerda' | 'direita';

/** Nome de cada região na oficina. */
export const REGIOES_DA_MOTO: Readonly<Record<Regiao, string>> = {
  frente: 'Garfo, guidão e roda da frente', tras: 'Rabeta e traseira', esquerda: 'Tanque e lado esquerdo', direita: 'Tanque e lado direito',
};
export const REGIOES_DO_CARRO: Readonly<Record<Regiao, string>> = {
  frente: 'Frente', tras: 'Traseira', esquerda: 'Lateral esquerda', direita: 'Lateral direita',
};

export interface PecaSolta {
  id: string;
  nome: string;
  regiao: Regiao;
  /** Dano da região a partir do qual a peça pode cair (0 a 1). */
  limiar: number;
  /** Parte do valor do veículo cobrada pela peça, e preço mínimo. */
  parte: number;
  minimo: number;
}

/** O que a moto pode perder. A esquerda é a de quem pilota. */
export const PECAS_MOTO = [
  { id: 'retrovisorE', nome: 'Retrovisor esquerdo', regiao: 'esquerda', limiar: 0.16, parte: 0.006, minimo: 15 },
  { id: 'retrovisorD', nome: 'Retrovisor direito', regiao: 'direita', limiar: 0.16, parte: 0.006, minimo: 15 },
  { id: 'piscaFE', nome: 'Pisca dianteiro esquerdo', regiao: 'frente', limiar: 0.3, parte: 0.003, minimo: 10 },
  { id: 'piscaFD', nome: 'Pisca dianteiro direito', regiao: 'frente', limiar: 0.45, parte: 0.003, minimo: 10 },
  { id: 'piscaTE', nome: 'Pisca traseiro esquerdo', regiao: 'esquerda', limiar: 0.3, parte: 0.003, minimo: 10 },
  { id: 'piscaTD', nome: 'Pisca traseiro direito', regiao: 'direita', limiar: 0.3, parte: 0.003, minimo: 10 },
  { id: 'paralama', nome: 'Para-lama dianteiro', regiao: 'frente', limiar: 0.55, parte: 0.01, minimo: 30 },
  { id: 'placa', nome: 'Placa', regiao: 'tras', limiar: 0.12, parte: 0.002, minimo: 20 },
  { id: 'abaE', nome: 'Carenagem esquerda', regiao: 'esquerda', limiar: 0.26, parte: 0.015, minimo: 35 },
  { id: 'abaD', nome: 'Carenagem direita', regiao: 'direita', limiar: 0.26, parte: 0.015, minimo: 35 },
  { id: 'ponteira', nome: 'Ponteira do escape', regiao: 'direita', limiar: 0.36, parte: 0.02, minimo: 45 },
] as const satisfies readonly PecaSolta[];
export type IdPecaMoto = (typeof PECAS_MOTO)[number]['id'];

export const PECAS_CARRO = [
  { id: 'capo', nome: 'Capô', regiao: 'frente', limiar: 0.6, parte: 0.04, minimo: 120 },
  { id: 'parachoqueF', nome: 'Para-choque dianteiro', regiao: 'frente', limiar: 0.38, parte: 0.03, minimo: 90 },
  { id: 'parachoqueT', nome: 'Para-choque traseiro', regiao: 'tras', limiar: 0.38, parte: 0.03, minimo: 90 },
  { id: 'farolE', nome: 'Farol esquerdo', regiao: 'frente', limiar: 0.25, parte: 0.01, minimo: 50 },
  { id: 'farolD', nome: 'Farol direito', regiao: 'frente', limiar: 0.25, parte: 0.01, minimo: 50 },
  { id: 'retrovisorE', nome: 'Retrovisor esquerdo', regiao: 'esquerda', limiar: 0.15, parte: 0.01, minimo: 40 },
  { id: 'retrovisorD', nome: 'Retrovisor direito', regiao: 'direita', limiar: 0.15, parte: 0.01, minimo: 40 },
] as const satisfies readonly PecaSolta[];
export type IdPecaCarro = (typeof PECAS_CARRO)[number]['id'];

/** Chance de a peça cair quando a região chega no limiar; sobe com o dano a mais. */
export const CAIR = { chance: 0.55, porDano: 3 } as const;

export const EFEITO = {
  /** Quanto cada região pesa no estado geral. */
  peso: { frente: 0.6, tras: 0.3, esquerda: 0.35, direita: 0.35 },
  /** Velocidade perdida: por estado geral e no máximo (sempre dá para chegar à oficina). */
  motoPerde: 0.4,
  motoPerdeMaximo: 0.28,
  carroPerde: 0.6,
  carroPerdeMaximo: 0.45,
  /** Garfo torto: a partir deste dano na frente, puxa o guidão para um lado, até este tanto (1 = guidão todo virado). */
  tortoDesde: 0.3,
  puxaMaximo: 0.05,
  /** Velocidade em que a puxada já é inteira (m/s). */
  puxaVelocidade: 10,
  /** Estado geral a partir do qual o jogo manda ir à oficina, e a partir do qual a tela mostra o estado. */
  ruim: 0.3,
  mostrar: 0.02,
  /** Abaixo disto a tela diz só "arranhada". */
  arranhada: 0.08,
} as const;

export const CONSERTO = {
  /** Consertar uma região destruída: preço fixo mais uma parte do valor da moto. */
  regiaoFixo: 50,
  regiaoParte: 0.03,
  /** Parte do preço da moto que entra na conta do conserto: moto cara custa mais, sem virar outra moto. */
  parteDoPreco: 0.35,
  /** Valor contado para as motos de graça e as roubadas, e para os carros. */
  valorMinimo: 1000,
  valorRoubada: 2500,
  valorCarro: 6000,
  /** Gambiarra grátis: desentorta até este dano e não repõe peças. */
  basico: 0.22,
  /** O desmanche paga menos por veículo batido: quanto tira no pior estado. */
  descontoVenda: 0.5,
} as const;

/** Desenho do amassado da moto (m e rad, com a região destruída). */
export const AMASSADO_MOTO = {
  /** Roda da frente para trás e torta. */
  recuo: 0.09,
  rodaTorta: 0.13,
  /** Guidão torcido em volta do garfo, e manopla caída do lado do tombo. */
  guidao: 0.3,
  manopla: 0.1,
  /** Fundo e raio dos amassados do tanque e das laterais. */
  tanque: 0.085,
  raioTanque: 0.2,
  /** Rabeta torta: quanto sobe e quanto vai para a frente. */
  rabeta: 0.12,
  /** Para-lama fora do lugar (rad). */
  paralama: 0.4,
  /** Parte da pintura que vira risco. */
  riscos: 0.55,
} as const;

export const AMASSADO_CARRO = {
  /** Fundo e raio de uma batida que destrói (m). O raio começa em `raioMinimo`. */
  fundo: 0.5,
  raioMinimo: 0.6,
  raio: 0.6,
  /** Nenhum ponto da lataria anda mais que isto (m). */
  limite: 0.55,
  /** Rugas da chapa: parte do fundo e tamanho de cada ruga (m). */
  rugas: 0.35,
  tamanhoRuga: 0.2,
  /** Marcas guardadas por carro; a mais próxima absorve o que passar disto. */
  marcas: 6,
  /** Duas batidas mais perto que isto viram uma só mais funda (m). */
  juntar: 0.6,
  /** Triângulos maiores que isto são divididos antes, para a chapa poder dobrar (m). */
  malha: 0.24,
  /** Carros amassados desenhados ao mesmo tempo; os outros aparecem inteiros. */
  vagas: 12,
  /** Quadros do começo em que uma peça invisível é desenhada, só para preparar a placa de vídeo. */
  quadrosDaAmostra: 60,
  /** Dano na frente que levanta o capô e que trinca o para-brisa. */
  capoAbre: 0.2,
  capoAngulo: 0.5,
  trinca: 0.4,
  /** Dano atrás que apaga a luz de freio. */
  lanterna: 0.35,
} as const;

/** Como as peças saem voando (m/s e rad/s). */
export const PECA_VOA = { levaVelocidade: 0.45, espalha: 2.2, sobe: 2.4, sobePorForca: 0.1, giro: 9 } as const;

/** Veículo que acerta o jogador parado ou andando: a partir desta velocidade (m/s) ele é jogado. */
export const ATROPELADO = { minimo: 5, folga: 0.25 } as const;
