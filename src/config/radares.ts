import { CIDADE as C } from './cidade';
import { AVENIDA } from './mundo';

/** Radares de velocidade. Só três no mapa inteiro. */
export interface FichaRadar {
  id: string;
  nome: string;
  /** Meio da pista e o sentido dela (rad). A estrada da serra usa `trecho`: fração do caminho, de 0 a 1. */
  lugar: { x: number; z: number; angulo: number } | { trecho: number };
  /** Metade da largura da pista (m). */
  meia: number;
  /** km/h */
  limite: number;
}

export const RADARES: readonly FichaRadar[] = [
  { id: 'rua', nome: 'Rua Pé de Manga', lugar: { x: 4 * C.passo, z: 3.5 * C.passo, angulo: 0 }, meia: C.meiaRua, limite: 60 },
  { id: 'avenida', nome: 'Avenida das Palmeiras', lugar: { x: AVENIDA.centro, z: 3.5 * C.passo, angulo: 0 }, meia: AVENIDA.meiaPista, limite: 80 },
  { id: 'serra', nome: 'Estrada da Serra', lugar: { trecho: 0.42 }, meia: 6, limite: 70 },
];

export const RADAR = {
  /** Só multa quem passa do limite mais isto (km/h). */
  tolerancia: 5,
  /** O mesmo radar não fotografa de novo antes disto (s). */
  espera: 12,
  /** Valor da multa: até quanto acima do limite (fração) e quanto custa (R$). */
  faixas: [[0.2, 130], [0.5, 200], [Infinity, 880]],
  /** Multas guardadas no máximo; além disso, as mais velhas somem. */
  maximo: 30,
  /** Distância da placa de aviso antes do radar (m), e do poste até a beira da pista. */
  aviso: 21,
  recuo: 0.75,
  /** Duração do clarão (s) e da mensagem na tela (s). */
  flash: 0.45,
  sms: 7,
  /** Quanto a mensagem demora a chegar depois do clarão (s). */
  demora: 1.6,
} as const;
