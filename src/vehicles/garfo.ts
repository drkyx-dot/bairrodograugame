import { Vector3 } from 'three';
import { MOTO as M } from '../config/ajustes';
import { raioPneu, type FormaMoto } from '../config/motos';

/** Geometria da direção: tudo que vira com o guidão gira em volta do eixo que segue o garfo. */
export interface Direcao {
  /** Centro da roda da frente. */
  pivo: Vector3;
  /** Direção do garfo, para cima. */
  eixo: Vector3;
}

export function direcaoDe(altura: number, z: number, caster: number): Direcao {
  return { pivo: new Vector3(0, altura, z), eixo: new Vector3(0, Math.cos(caster), -Math.sin(caster)) };
}

/** Direção das medidas padrão, para um modelo próprio (.glb). */
export const DIRECAO_PADRAO = direcaoDe(M.raioRoda, M.eixo, M.anguloGarfo);

export const direcaoDaForma = (f: FormaMoto): Direcao =>
  direcaoDe(raioPneu(f.pneus[0]), f.entreEixos / 2, (f.caster * Math.PI) / 180);

/** Leva um ponto da moto para onde ele fica com o guidão virado. Altera e devolve `p`. */
export function girarComGuidao(p: Vector3, esterco: number, d: Direcao = DIRECAO_PADRAO): Vector3 {
  // Virar à direita (esterço positivo) diminui o ângulo, igual ao rumo da moto.
  return p.sub(d.pivo).applyAxisAngle(d.eixo, -esterco).add(d.pivo);
}

/** Onde o piloto se apoia, no espaço da moto (lado = -1 ou 1). */
export interface Apoios {
  /** `esterco` é o ângulo do guidão: as mãos vão junto com as manoplas. */
  mao: (lado: number, esterco?: number) => [number, number, number];
  pedaleira: (lado: number) => [number, number, number];
  /** Pés em cima do banco. */
  banco: (lado: number) => [number, number, number];
  /** Onde o quadril fica e quanto o tronco se debruça (rad). */
  assento: { y: number; z: number; tronco: number };
}

/** Do topo do banco até o centro do quadril. */
const QUADRIL = 0.09;
/** A mão segura o meio da manopla, um pouco para dentro da ponta. */
export const MANOPLA = { dentro: 0.06, comprimento: 0.13, avanco: 0.05 } as const;

export function apoiosDaForma(f: FormaMoto): Apoios {
  const d = direcaoDaForma(f);
  const { guidao: g, pedaleira: [px, py, pz], banco: b } = f;
  return {
    mao: (lado, esterco = 0) =>
      girarComGuidao(
        new Vector3(lado * (g.larg - MANOPLA.dentro), g.alto, g.z + (MANOPLA.avanco * MANOPLA.dentro) / MANOPLA.comprimento), esterco, d,
      ).toArray(),
    pedaleira: (lado) => [lado * px, py + 0.03, pz],
    banco: (lado) => [lado * 0.1, b.alto + 0.01, b.z - 0.12],
    assento: { y: b.alto + QUADRIL, z: b.z, tronco: b.tronco },
  };
}

/** Apoios das medidas padrão, para um modelo próprio (.glb). */
export const APOIOS_PADRAO: Apoios = {
  mao: (lado, esterco = 0) => girarComGuidao(new Vector3(lado * 0.4, 1.12, 0.27), esterco).toArray(),
  pedaleira: (lado) => [lado * 0.2, 0.36, -0.02],
  banco: (lado) => [lado * 0.1, 0.92, -0.38],
  assento: { y: 1, z: -0.3, tronco: 0.42 },
};
