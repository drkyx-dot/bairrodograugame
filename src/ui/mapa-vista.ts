import { MAPA as M, MAPA_GRANDE as G } from '../config/mapa';
import { limitar } from '../core/matematica';

/** Pedaço do mundo que a janela do mapa mostra. Só contas; o norte (-Z) fica para cima. */
export interface Vista {
  /** Ponto do mundo no meio da janela. */
  x: number;
  z: number;
  /** Pixels da tela por metro. */
  escala: number;
}
export interface Janela {
  larg: number;
  alt: number;
}
export interface PontoTela {
  /** Para a direita. */
  x: number;
  /** Para baixo. */
  y: number;
}

/** Canto noroeste do quadrado desenhado: cabe o mundo inteiro. */
export const CANTO = { x: M.meio[0] - M.lado / 2, z: M.meio[1] - M.lado / 2 };

export const paraTela = (v: Vista, j: Janela, x: number, z: number): PontoTela => ({
  x: j.larg / 2 + (x - v.x) * v.escala, y: j.alt / 2 + (z - v.z) * v.escala,
});
export const paraMundo = (v: Vista, j: Janela, x: number, y: number): { x: number; z: number } => ({
  x: v.x + (x - j.larg / 2) / v.escala, z: v.z + (y - j.alt / 2) / v.escala,
});

/** Menor aproximação: o mundo inteiro na janela. */
export const escalaInteira = (j: Janela): number => Math.min(j.larg, j.alt) / M.lado;

export const vistaInteira = (j: Janela): Vista => ({ x: M.meio[0], z: M.meio[1], escala: escalaInteira(j) });

/** Segura a aproximação e não deixa o mapa fugir da janela. Altera `v`. */
export function prenderVista(v: Vista, j: Janela): Vista {
  v.escala = limitar(v.escala, escalaInteira(j), G.zoomMaximo);
  // A conta usa o lado menor da janela: assim, aproximar em um canto do mundo nunca empurra o mapa.
  const folga = M.lado / 2 - Math.min(j.larg, j.alt) / 2 / v.escala;
  v.x = limitar(v.x, M.meio[0] - folga, M.meio[0] + folga);
  v.z = limitar(v.z, M.meio[1] - folga, M.meio[1] + folga);
  return v;
}

/** Aproxima ou afasta mantendo parado o ponto do mundo que está em (x, y) da janela. */
export function aproximar(v: Vista, j: Janela, x: number, y: number, fator: number): void {
  const antes = paraMundo(v, j, x, y);
  v.escala = limitar(v.escala * fator, escalaInteira(j), G.zoomMaximo);
  v.x = antes.x - (x - j.larg / 2) / v.escala;
  v.z = antes.z - (y - j.alt / 2) / v.escala;
  prenderVista(v, j);
}

/** Arrasta o mapa: ele acompanha o cursor. */
export function arrastar(v: Vista, j: Janela, dx: number, dy: number): void {
  v.x -= dx / v.escala;
  v.z -= dy / v.escala;
  prenderVista(v, j);
}

/** Dois dedos no mapa: afastar aproxima, juntar afasta, e o mapa acompanha o meio deles. */
export function beliscar(
  v: Vista, j: Janela, antes: readonly [PontoTela, PontoTela], agora: readonly [PontoTela, PontoTela],
): void {
  const meio = ([a, b]: readonly [PontoTela, PontoTela]): PontoTela => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
  // Dedos quase juntos dariam um salto: abaixo de 20 pixels a distância para de contar.
  const entre = ([a, b]: readonly [PontoTela, PontoTela]): number => Math.max(20, Math.hypot(a.x - b.x, a.y - b.y));
  const [m0, m1] = [meio(antes), meio(agora)];
  arrastar(v, j, m1.x - m0.x, m1.y - m0.y);
  aproximar(v, j, m1.x, m1.y, entre(agora) / entre(antes));
}

/** Ajeita a vista para caberem todos os pontos, sem aproximar mais do que o botão de centralizar. */
export function enquadrar(v: Vista, j: Janela, pontos: readonly { x: number; z: number }[]): void {
  if (!pontos.length) return;
  const xs = pontos.map((p) => p.x);
  const zs = pontos.map((p) => p.z);
  const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  v.x = (x0 + x1) / 2;
  v.z = (z0 + z1) / 2;
  const cabe = (pixels: number, metros: number): number => Math.max(50, pixels - 2 * G.folgaRota) / Math.max(1, metros);
  v.escala = Math.min(G.zoomCentrar, cabe(j.larg, x1 - x0), cabe(j.alt, z1 - z0));
  prenderVista(v, j);
}
