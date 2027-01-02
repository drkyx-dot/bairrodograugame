/** Helicóptero da polícia. Metros, segundos, m/s. */
export const HELICOPTERO = {
  /** Aparece com mais estrelas do que isto. */
  acimaDe: 4,
  altura: 27,
  /** De onde ele vem, e a que distância some quando vai embora. */
  nasce: 190,
  some: 240,
  velocidade: 46,
  aceleracao: 15,
  /** Voa um pouco atrás do jogador, girando devagar em volta (m, rad/s). */
  raio: 11,
  ronda: 0.22,
  /** Enxerga até esta distância no chão; teto, marquise e copa de árvore escondem. */
  visao: 75,
  /** Raio da copa de uma árvore que esconde quem está embaixo (m). */
  copa: 2.6,
  /** Perdeu o jogador de vista: por este tempo ainda vai ao último lugar em que o viu, e depois procura em volta. */
  procura: { lembra: 2.5, raio: 32, giro: 0.5 },
  /** Inclina ao acelerar (rad por m/s²) e no máximo. */
  inclina: 0.022,
  inclinaMax: 0.38,
  holofote: { raio: 4.6, segue: 3.2, forca: 0.5, chao: 0.55 },
  rotor: 34,
  som: { volume: 0.34, alcance: 190, batidas: 12.5 },
} as const;
