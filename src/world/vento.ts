/** Relógio do vento e das ondas, o mesmo para folhas, capim, mar e areia molhada (segundos). */
export const TEMPO = { value: 0 };

export function passarTempo(dt: number): void {
  TEMPO.value = (TEMPO.value + dt) % 3600;
}
