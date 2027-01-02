/** Aparência do QG e do desmanche. Só visual: medidas de colisão ficam em locais.ts. */
export const LOCAIS_VISUAL = {
  /** Altura livre da entrada (m), embaixo da porta de enrolar. */
  vaoQg: 3.05,
  vaoDesmanche: 3.6,
  vaoOficina: 3.4,
  vaoDelegacia: 3,
  vaoAutoescola: 3,
  /** O piso fica este tanto acima da calçada, para não piscar. */
  piso: 0.012,
  /** Claridade do salão sem lâmpada, força e alcance (m) de cada lâmpada. */
  claridade: 0.95,
  lampada: 0.75,
  alcanceLampada: 3.2,
  corLampadaQg: '#ffd9a0',
  corLampadaDesmanche: '#dcecff',
  corLampadaOficina: '#fff4e0',
  corLampadaDelegacia: '#eef4ff',
  corLampadaAutoescola: '#fff6e4',
  corLampadaCasa: '#ffe2b0',
  brilhoLampada: 1.6,
  /** De noite, quanto as lâmpadas clareiam o salão e quem está dentro dele. */
  salaoDeNoite: 0.42,
  pessoaDeNoite: 0.4,
  /** Quanto cartazes e letreiros brilham sozinhos. */
  brilhoCartaz: 0.35,
  /** Lado da textura única de cartazes (pixels). */
  atlas: 1024,
} as const;

/** A casa do jogador: cores e desenho. Metros, a partir do meio da casa. */
export const CASA_VISUAL = {
  /** Altura livre da porta. */
  vao: 2.72,
  /** Janelas da frente, iguais dos dois lados: de onde a onde em X e em altura. */
  janela: { x: [3.05, 4.35], y: [1.3, 2.35] },
  telhado: { subida: 1.5, beiral: 0.35 },
  lampadas: [[-3, 3], [3, 3], [-3, -2.2], [2.6, -2.2]],
  /** Piso da vaga da moto: meio, largura e até onde vai na calçada. */
  vaga: { x: 2.7, larg: 1.5, fim: 8.7 },
  cores: {
    fora: '#efb64a', barra: '#2f6f8a', detalhe: '#fff8ec', dentro: '#efe3c8', rodape: '#7a4630', piso: '#b9714f', rejunte: '#8e543b',
    teto: '#f7f1e2', grade: '#2b3338', portao: '#1f5f7a', telha: ['#a8472f', '#c4553a', '#cf6643'],
  },
} as const;

/** Marcador no chão dos pontos de uso, inspirado em um velocímetro. */
export const MARCADOR = {
  raio: 0.85,
  riscos: 20,
  /** Altura do véu de luz (m) e opacidade na base. */
  veu: 0.75,
  opacidade: 0.3,
  /** Voltas por segundo do ponteiro e ritmo da pulsação. */
  giro: 0.22,
  pulso: 2.2,
} as const;
