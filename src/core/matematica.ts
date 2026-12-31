export const limitar = (x: number, min: number, max: number): number => Math.min(max, Math.max(min, x));

export const misturar = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Menor diferença entre dois ângulos, de -PI a PI. */
export const diferencaAngulo = (de: number, para: number): number =>
  Math.atan2(Math.sin(para - de), Math.cos(para - de));

/** Mistura ângulos pelo caminho mais curto. */
export const misturarAngulo = (a: number, b: number, t: number): number => a + diferencaAngulo(a, b) * t;

/** Fração a percorrer neste dt para uma aproximação suave que não depende do FPS. */
export const suavizar = (taxa: number, dt: number): number => 1 - Math.exp(-taxa * dt);
