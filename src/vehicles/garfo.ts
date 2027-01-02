import { Vector3 } from 'three';
import { MOTO as M } from '../config/ajustes';
import { JUNTAS } from '../config/corpo';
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
  assento: { y: number; z: number; tronco: number; joelho?: number };
}

/** Do topo do banco até o centro do quadril. */
const QUADRIL = 0.09;
/** A mão segura o meio da manopla, um pouco para dentro da ponta. */
export const MANOPLA = { dentro: 0.06, comprimento: 0.13, avanco: 0.05 } as const;

/** Folga entre o meio da moto e o miolo da perna: meia coxa e meio joelho, já com a calça (m). */
const COXA = 0.082;
const JOELHO = 0.07;
/** Mais aberto que isto, a pessoa pareceria montada em um cavalo (m). */
const JOELHO_MAXIMO = 0.36;

/** Até onde a carroceria vai para o lado nesta altura e frente (m); 0 se não há nada ali. */
export function larguraEm(f: FormaMoto, z: number, y: number): number {
  let larg = 0;
  for (const p of f.pecas) {
    if (p.frente || p.t === 'vidro') continue;
    if ('casco' in p) {
      const i = p.casco.findIndex((c, k) => k > 0 && (c[0] - z) * (p.casco[k - 1]![0] - z) <= 0);
      if (i < 1) continue;
      const [a, b] = [p.casco[i - 1]!, p.casco[i]!];
      const t = a[0] === b[0] ? 0 : (z - a[0]) / (b[0] - a[0]);
      const em = (k: number): number => (a[k] ?? 0) + ((b[k] ?? 0) - (a[k] ?? 0)) * t;
      const alto = Math.abs(y - em(1)) / em(3);
      if (alto < 1) larg = Math.max(larg, em(4) + em(2) * (1 - alto ** (p.quina ?? 2)) ** (1 / (p.quina ?? 2)));
    } else if ('placa' in p) {
      // Dentro do recorte da chapa?
      let dentro = false;
      p.placa.forEach(([z1, y1], i) => {
        const [z0, y0] = p.placa[(i + p.placa.length - 1) % p.placa.length]!;
        if (y1 > y !== y0 > y && z < ((z0 - z1) * (y - y1)) / (y0 - y1) + z1) dentro = !dentro;
      });
      if (dentro) larg = Math.max(larg, Math.abs(p.x) + (p.grossura ?? 0.02) / 2);
    }
  }
  return larg;
}

/** Quanto o joelho abre para a perna passar por fora do tanque e das abas, em vez de por dentro deles. */
function abrirJoelho(f: FormaMoto): number {
  const { banco, pedaleira: [px, py, pz] } = f;
  const quadril = [banco.alto + QUADRIL - 0.02, banco.z] as const;
  const [a, b] = [JUNTAS.coxa, JUNTAS.sola];
  let abre = (JUNTAS.quadril[0] + px) / 2;
  // Abrir muda um pouco a altura do joelho: duas voltas bastam.
  for (let volta = 0; volta < 2; volta++) {
    const [dy, dz] = [py + 0.05 - quadril[0], pz - quadril[1]];
    const [coxa, canela] = [Math.sqrt(Math.max(0.01, a * a - (abre - JUNTAS.quadril[0]) ** 2)), Math.sqrt(Math.max(0.01, b * b - (abre - px) ** 2))];
    const d = Math.min(Math.hypot(dy, dz), (coxa + canela) * 0.998);
    const dobra = Math.acos(Math.min(1, Math.max(-1, (coxa * coxa + d * d - canela * canela) / (2 * coxa * d))));
    const rumo = Math.atan2(dz, -dy) + dobra;
    const joelho = [quadril[0] - Math.cos(rumo) * coxa, quadril[1] + Math.sin(rumo) * coxa] as const;
    let precisa = (JUNTAS.quadril[0] + px) / 2;
    for (const t of [0.55, 0.7, 0.85, 1]) {
      const [y, z] = [quadril[0] + (joelho[0] - quadril[0]) * t, quadril[1] + (joelho[1] - quadril[1]) * t];
      // Embaixo da coxa é banco, e nele a pessoa senta: só conta o que está da metade para cima.
      const larg = Math.max(...[0, 0.03, 0.06].flatMap((s) => [-0.03, 0.03].map((k) => larguraEm(f, z + k, y + s))));
      const folga = COXA + (JOELHO - COXA) * t;
      if (larg > 0) precisa = Math.max(precisa, JUNTAS.quadril[0] + (larg + folga - JUNTAS.quadril[0]) / t);
    }
    for (const t of [0.15, 0.3]) {
      const [y, z] = [joelho[0] + (py - joelho[0]) * t, joelho[1] + (pz - joelho[1]) * t];
      const larg = larguraEm(f, z, y);
      if (larg > 0) precisa = Math.max(precisa, px + (larg + JOELHO - 0.01 - px) / (1 - t));
    }
    abre = Math.min(JOELHO_MAXIMO, precisa);
  }
  return abre;
}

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
    assento: { y: b.alto + QUADRIL, z: b.z, tronco: b.tronco, joelho: abrirJoelho(f) },
  };
}

/** Apoios das medidas padrão, para um modelo próprio (.glb). */
export const APOIOS_PADRAO: Apoios = {
  mao: (lado, esterco = 0) => girarComGuidao(new Vector3(lado * 0.4, 1.12, 0.27), esterco).toArray(),
  pedaleira: (lado) => [lado * 0.2, 0.36, -0.02],
  banco: (lado) => [lado * 0.1, 0.92, -0.38],
  assento: { y: 1, z: -0.3, tronco: 0.42 },
};
