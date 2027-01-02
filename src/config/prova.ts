/** Autoescola e prova prática da CNH. Metros e segundos; posições a partir do centro da quadra; rumo 0 = +Z, PI/2 = +X. */
const SUL = 0;
const LESTE = Math.PI / 2;
const NORTE = Math.PI;
const OESTE = -Math.PI / 2;

export const PROVA = {
  quadra: [1, 2],
  /** Taxa de cada tentativa. Quem fez a aula da Tia Neide não paga. */
  taxa: 200,
  aula: 'aula',
  tempo: 80,
  /** Com uma falta a mais do que isto, reprova. */
  faltas: 3,
  /** Inclinação da moto (rad) que já conta como grau: reprova na hora. */
  grau: 0.3,
  /** Distância entre o meio do cone e a moto que já derruba, e meio comprimento da moto. */
  cone: 0.42,
  meiaMoto: 0.75,
  /** Parar na vaga: abaixo desta velocidade (m/s), por este tempo. */
  parado: 0.5,
  tempoParado: 0.7,
  /** Onde a moto espera a largada. */
  largada: { x: -17, z: 18.5, angulo: NORTE },
  /** Metade do tamanho do pátio, e o portão no muro norte. */
  patio: 22.9,
  portao: { x: 0, meio: 4 },
  muro: 1.6,
  /** Sair do pátio mais do que isto é desistir (m). */
  fuga: 3,
  /** Fora da prova, cone derrubado volta para o lugar depois deste tempo (s). */
  conesVoltam: 15,
} as const;

/** Uma linha imaginária a cruzar. `folga`: quanto, para cada lado, ainda conta como ter passado por fora. */
export interface Portao {
  x: number;
  z: number;
  rumo: number;
  larg: number;
  folga: number;
  texto: string;
}

const ZIGUE = [10, 4, -2, -8] as const;
const EIXO_ZIGUE = -17;
const CORREDOR = { x: -7, de: -9, ate: 5, larg: 1.9 } as const;
export const ILHA = { x: 1.5, z: 12, raio: 1.3 } as const;
/** Vaga da parada final. */
export const VAGA = { x: 6, z: -12, rumo: NORTE, larg: 2.7, comp: 4.8 } as const;

const naRotatoria = (rumo: number): Portao => ({
  // A ilha fica sempre à esquerda de quem contorna.
  x: ILHA.x + { [SUL]: -3.9, [LESTE]: 0, [NORTE]: 3.9, [OESTE]: 0 }[rumo]!, z: ILHA.z + { [SUL]: 0, [LESTE]: 3.9, [NORTE]: 0, [OESTE]: -3.9 }[rumo]!,
  rumo, larg: 4.6, folga: 2.5, texto: 'Contorne a rotatória, uma volta inteira',
});

export const PORTOES: readonly Portao[] = [
  ...ZIGUE.map((z, i): Portao => ({ x: EIXO_ZIGUE + (i % 2 ? -1.7 : 1.7), z, rumo: NORTE, larg: 3, folga: 4, texto: 'Ziguezague: um cone de cada lado' })),
  { x: -12, z: -15.5, rumo: LESTE, larg: 9, folga: 2, texto: 'Vire à direita' },
  { x: CORREDOR.x, z: CORREDOR.de, rumo: SUL, larg: CORREDOR.larg, folga: 4, texto: 'Entre no corredor estreito' },
  { x: CORREDOR.x, z: CORREDOR.ate, rumo: SUL, larg: CORREDOR.larg, folga: 4, texto: 'Siga reto, sem encostar nos cones' },
  ...[SUL, LESTE, NORTE, OESTE, SUL, LESTE].map(naRotatoria),
];

export const CONES: readonly (readonly [x: number, z: number])[] = [
  ...ZIGUE.map((z) => [EIXO_ZIGUE, z] as const),
  [-12, -10.6], [-12, -20.4],
  ...Array.from({ length: 8 }, (_, i) => CORREDOR.de + i * 2).flatMap((z) => [[CORREDOR.x - CORREDOR.larg / 2, z], [CORREDOR.x + CORREDOR.larg / 2, z]] as const),
  ...Array.from({ length: 6 }, (_, i) => [ILHA.x + Math.cos((i / 3) * Math.PI) * ILHA.raio, ILHA.z + Math.sin((i / 3) * Math.PI) * ILHA.raio] as const),
  ...[-1, 1].flatMap((a) => [-1, 1].map((b) => [VAGA.x + (a * VAGA.larg) / 2, VAGA.z + (b * VAGA.comp) / 2] as const)),
];
