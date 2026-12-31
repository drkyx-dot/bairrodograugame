import { MOTO as M } from '../config/ajustes';
import { limitar } from '../core/matematica';

/** Conta da direção: o guidão vira a roda, e a roda virada muda o rumo. */
const ENTRE_EIXOS = M.eixo * 2;

/** Maior ângulo do guidão nesta velocidade: devagar vai até o batente; depressa, até onde o pneu agarra. */
export function estercoMaximo(velocidade: number, aderencia = 1): number {
  const v = Math.abs(velocidade);
  if (v < 1) return M.estercoMaximo;
  // Devagar a chuva não atrapalha; depressa, a curva abre.
  const pega = M.forcaCurva * (1 - (1 - aderencia) * limitar((v - 5) / 8, 0, 1));
  return Math.min(M.estercoMaximo, Math.atan((ENTRE_EIXOS * pega) / (v * v)));
}

/** Rumo que a roda virada dá à moto (rad/s, positivo para a direita). De ré, sai ao contrário sozinho. */
export function giroDaRoda(velocidade: number, esterco: number): number {
  return limitar((velocidade * Math.tan(esterco)) / ENTRE_EIXOS, -M.giroMaximo, M.giroMaximo);
}

/** Ângulo do guidão que produz este giro: usado nas motos do trânsito, que seguem um caminho pronto. */
export function estercoDoGiro(giro: number, velocidade: number): number {
  if (Math.abs(velocidade) < 0.5) return 0;
  return limitar(Math.atan((ENTRE_EIXOS * giro) / velocidade) * M.estercoVisivel, -M.estercoTransito, M.estercoTransito);
}
