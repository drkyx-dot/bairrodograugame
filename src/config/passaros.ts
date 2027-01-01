import type { NivelQualidade } from './qualidade';

/** Pássaros do bairro. Metros, segundos e radianos. */
export type EspeciePassaro = 'pombo' | 'andorinha' | 'urubu' | 'maritaca' | 'gaivota' | 'garca';

export interface FichaPassaro {
  /** Tamanho das asas, do corpo na altura e do corpo no comprimento (1 = 1 m de ponta a ponta). */
  asa: number;
  alto: number;
  comprido: number;
  cor: string;
  velocidade: number;
  /** Batidas de asa por segundo e abertura de cada uma (rad). */
  ritmo: number;
  abre: number;
  /** Parte do tempo em que só plana. */
  plana: number;
  /** Altura de voo em bando, e quantos por bando. */
  altura: readonly [number, number];
  bando: readonly [number, number];
  /** Distância entre eles no bando. */
  espaco: number;
  /** Quanto o caminho serpenteia (rad/s). Quem `circula` dá voltas no mesmo lugar. */
  curva: number;
  circula?: boolean;
}

// Um pouco maiores que os de verdade, para aparecerem na tela.
export const PASSAROS: Readonly<Record<EspeciePassaro, FichaPassaro>> = {
  pombo: { asa: 0.95, alto: 0.95, comprido: 0.9, cor: '#8b95a6', velocidade: 11, ritmo: 5.2, abre: 0.85, plana: 0.25, altura: [17, 25], bando: [8, 13], espaco: 1.7, curva: 0.3 },
  andorinha: { asa: 0.72, alto: 0.55, comprido: 0.62, cor: '#2c3a5c', velocidade: 14, ritmo: 7, abre: 0.7, plana: 0.45, altura: [13, 20], bando: [6, 10], espaco: 3.4, curva: 0.9 },
  urubu: { asa: 2.1, alto: 1.5, comprido: 1.55, cor: '#23211f', velocidade: 8, ritmo: 1.6, abre: 0.4, plana: 0.93, altura: [42, 68], bando: [3, 6], espaco: 9, curva: 0.3, circula: true },
  maritaca: { asa: 0.8, alto: 0.8, comprido: 0.95, cor: '#46b04a', velocidade: 13, ritmo: 7.5, abre: 0.75, plana: 0.05, altura: [16, 24], bando: [5, 9], espaco: 1.5, curva: 0.12 },
  gaivota: { asa: 1.35, alto: 0.95, comprido: 1.05, cor: '#f2f3f0', velocidade: 9, ritmo: 2.6, abre: 0.6, plana: 0.6, altura: [8, 15], bando: [4, 7], espaco: 4, curva: 0.25 },
  garca: { asa: 1.6, alto: 1.35, comprido: 1.4, cor: '#fdfdf8', velocidade: 8, ritmo: 2, abre: 0.65, plana: 0.3, altura: [12, 18], bando: [2, 4], espaco: 3, curva: 0.1 },
};

/** Quantos ao mesmo tempo: bandos no céu, grupos pousados por perto e o máximo desenhado. */
export const REVOADA: Readonly<Record<NivelQualidade, { bandos: number; grupos: number; maximo: number }>> = {
  celular: { bandos: 2, grupos: 2, maximo: 36 },
  baixa: { bandos: 3, grupos: 4, maximo: 60 },
  media: { bandos: 5, grupos: 7, maximo: 110 },
  alta: { bandos: 7, grupos: 11, maximo: 170 },
};

export const VOO = {
  /** Um bando novo nasce a esta distância do jogador e passa perto dele; além da segunda, dá lugar a outro. */
  nascer: 135,
  sumir: 215,
  /** Quanto o caminho pode passar ao lado do jogador. */
  desvio: 60,
  /** Folga acima de prédios e morros, até onde olham para a frente e quão depressa sobem (m/s). */
  folga: 5,
  olhar: 28,
  subir: 7,
  /** Raio das voltas do urubu. */
  raioVolta: 30,
  /** A esta distância da praia, os bandos são de gaivotas e garças. */
  praia: 130,
  /** Inclinação nas curvas. */
  inclina: 0.9,
  /** Acima desta escuridão ou chuva (0 a 1), eles se recolhem. Sobra esta parte dos grupos pousados. */
  escuro: 0.55,
  chuva: 0.35,
  sobra: 0.15,
} as const;

export const POUSO = {
  /** Grupos pousados aparecem até esta distância do jogador e somem além da outra. */
  perto: 95,
  longe: 125,
  /** Mais perto que isto, só aparecem se ninguém estiver olhando. */
  semVer: 55,
  /** Susto: raio com quem está parado, quanto aumenta por m/s de quem vem, e o máximo. */
  susto: 2.6,
  sustoPorVel: 0.62,
  sustoMaximo: 17,
  /** A altura conta menos: quem está no fio também se assusta com a moto que passa embaixo. */
  pesoAltura: 0.75,
  /** Uma batida espanta até aqui. */
  sustoBatida: 45,
  /** Demora de cada um para reagir, no máximo. */
  reacao: 0.4,
  /** Fuga: velocidade, arrancada para cima, quanto sobem e quanto dura. */
  fuga: 10.5,
  arrancada: 5.2,
  sobe: [10, 20],
  duracao: 14,
  /** Acima desta altura, o que está no caminho é prédio, e quem foge dá a volta. */
  predio: 13,
  /** Voltam depois deste tempo, se não houver ninguém por perto. */
  voltar: [35, 80],
  livre: 24,
  /** Segundos da descida até o pouso, e de onde ela começa (m). */
  descida: 6.5,
  deLonge: 55,
  /** De quantos em quantos postes, casas de laje e metros de praia há um grupo. */
  aCadaPoste: 4,
  aCadaLaje: 7,
  aCadaPraia: 38,
  semente: 71,
} as const;
