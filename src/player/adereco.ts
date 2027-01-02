import { BoxGeometry, CylinderGeometry, type BufferGeometry } from 'three';
import { Montagem } from '../world/natureza';
import { compartilhar } from '../world/nivel';

/** Coisas que as pessoas do morro seguram. Tudo inventado, sem marca. */
let arma: BufferGeometry | null = null;
/** O cano aponta para +Z; a origem fica em cima do punho. */
export function geometriaDaArma(): BufferGeometry {
  if (arma) return arma;
  const m = new Montagem();
  const caixa = (cor: string, l: number, a: number, p: number, y: number, z: number, giro = 0): void => void m.por(new BoxGeometry(l, a, p).rotateX(giro), cor, 0, y, z);
  caixa('#25292c', 0.045, 0.075, 0.3, 0.02, 0.03);
  caixa('#6b4327', 0.04, 0.085, 0.2, 0, -0.24, -0.12);
  caixa('#6b4327', 0.05, 0.055, 0.19, 0.01, 0.27);
  caixa('#6b4327', 0.032, 0.11, 0.045, -0.06, -0.07, 0.35);
  caixa('#1a1d1f', 0.03, 0.13, 0.055, -0.07, 0.09, -0.15);
  caixa('#1a1d1f', 0.03, 0.08, 0.055, -0.15, 0.115, -0.4);
  caixa('#1a1d1f', 0.02, 0.025, 0.1, 0.07, 0.02);
  m.por(new CylinderGeometry(0.011, 0.011, 0.2, 8).rotateX(Math.PI / 2), '#1a1d1f', 0, 0.02, 0.44);
  caixa('#1a1d1f', 0.01, 0.045, 0.015, 0.045, 0.5);
  return (arma = compartilhar(m.montar()));
}

let copo: BufferGeometry | null = null;
export function geometriaDoCopo(): BufferGeometry {
  return (copo ??= compartilhar(new Montagem()
    .por(new CylinderGeometry(0.034, 0.028, 0.085, 10), '#e2a93a').por(new CylinderGeometry(0.036, 0.034, 0.025, 10), '#fbf6e8', 0, 0.05).montar()));
}
