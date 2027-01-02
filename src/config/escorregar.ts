/** Tombo na chuva: só com o chão molhado e a roda no chão. Velocidades em m/s (1 m/s = 3,6 km/h). */
export const ESCORREGAR = {
  /** Só vale com o chão mais molhado do que isto (0 a 1). */
  molhado: 0.45,
  /** Muito rápido: acima disto, cada curva empurra a moto para fora. Reto, só acima de `velReta`. */
  velCurva: 21,
  velReta: 30,
  /** Guidão virado menos do que isto (0 a 1) ainda é reta. */
  guidao: 0.3,
  /** Quanto o risco sobe por segundo a cada m/s acima do limite, na curva e na reta. */
  porCurva: 0.11,
  porReta: 0.035,
  /** Freio traseiro travado (Shift): acima desta velocidade a traseira escapa. Segundos até cair, reto e virando. */
  velFreio: 9,
  freioReto: 1.6,
  freioCurva: 1,
  /** O risco some nesta pressa quando ele alivia (por segundo). */
  alivia: 1.1,
  avisa: 0.45,
  /** O tombo: parte da velocidade que o corpo e a moto levam, e a força do estrago. */
  leva: 0.72,
  lado: 1.8,
  sobe: 1.1,
  forca: 5,
} as const;
