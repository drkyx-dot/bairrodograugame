import type { PerspectiveCamera } from 'three';

/** Quanto desviar a mira (m) para o que está à venda aparecer no meio do pedaço de tela que o painel deixa livre. */
export interface Desvio {
  /** Para a direita da tela. */
  lado: number;
  /** Para cima da tela. */
  cima: number;
}

/** `parte`: fração da tela coberta pelo painel, à esquerda (deitado) ou embaixo (em pé). */
export function desvioDaVitrine(distancia: number, visao: number, proporcao: number, parte: number, emPe: boolean): Desvio {
  const meiaAltura = distancia * Math.tan((visao * Math.PI) / 360);
  return emPe ? { lado: 0, cima: meiaAltura * parte } : { lado: meiaAltura * proporcao * parte, cima: 0 };
}

/** No aparelho de toque, a conta segue o painel de verdade; no computador devolve null e valem os números fixos. */
export function vitrineDoToque(camera: PerspectiveCamera, painel: HTMLElement | null, distancia: number): (Desvio & { emPe: boolean }) | null {
  if (!painel || !document.documentElement.classList.contains('movel')) return null;
  const emPe = innerHeight > innerWidth;
  const parte = emPe ? painel.offsetHeight / innerHeight : painel.offsetWidth / innerWidth;
  return { ...desvioDaVitrine(distancia, camera.fov, innerWidth / innerHeight, parte, emPe), emPe };
}
