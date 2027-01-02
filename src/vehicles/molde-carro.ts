import { BufferAttribute, BufferGeometry, CylinderGeometry, LatheGeometry, PlaneGeometry, Vector2, Vector3 } from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARRO_VISUAL as V } from '../config/carros-visual';
import type { FichaCarro } from '../config/carros';
import { dividirTriangulos } from './amassar';

type P3 = readonly [number, number, number];
const passo = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** O que o molde precisa saber de cada carro, além da ficha. */
export interface Curvas {
  /** Altura onde começam os vidros, onde o capô encontra o para-brisa. */
  cintura: number;
  capoDe: number;
}

/**
 * Leva um ponto do carro "de caixa" para o carro curvo: lateral barriguda, bico arredondado, aba nas rodas e capô abaulado.
 * Tudo que é preso na carroceria passa por aqui, então faróis, frisos e letras acompanham a chapa.
 */
export function moldar([x, y, z]: P3, f: FichaCarro, c: Curvas): [number, number, number] {
  const meia = f.larg / 2;
  const u = x / meia;
  const h = Math.min(y, c.cintura) - V.barriga;
  const barriga = h > 0 ? V.afinaEmCima * (h / (c.cintura - V.barriga)) ** 2 : V.afinaEmBaixo * (h / (V.barriga - 0.25)) ** 2;
  const ponta = Math.max(0, (Math.abs(z) / (f.comp / 2) - V.pontaDe) / (1 - V.pontaDe));
  const daRoda = Math.hypot(Math.abs(z) - f.eixo, y - f.raioRoda) - (f.raioRoda + 0.05);
  const aba = Math.abs(u) > 0.9 && y < c.cintura - 0.08 ? V.aba * Math.exp(-((Math.max(0, daRoda) / V.abaLarga) ** 2)) : 0;
  const noCapo = passo(c.capoDe - 0.05, c.capoDe + 0.25, z) * passo(0.6, 0.72, y);
  return [
    x * (1 - barriga - V.pontaEstreita * ponta * ponta) + Math.sign(x) * aba * (1 - ponta),
    y + V.capo * noCapo * (1 - u * u),
    z - Math.sign(z) * V.pontaRecua * ponta * u * u,
  ];
}

export function moldarGeometria(g: BufferGeometry, f: FichaCarro, c: Curvas): BufferGeometry {
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...moldar([pos.getX(i), pos.getY(i), pos.getZ(i)], f, c));
  return g;
}

/** Chapa da carroceria: dividida em pedaços pequenos, moldada, lisa nas curvas e com quina nas dobras. */
export function chaparia(g: BufferGeometry, f: FichaCarro, c: Curvas, malha: number = V.malha): BufferGeometry {
  const solta = g.index ? g.toNonIndexed() : g;
  // Assoalho e fundo das caixas de roda ninguém vê: ficam como estão.
  const todos = solta.getAttribute('position').array;
  const [vistos, escondidos]: [number[], number[]] = [[], []];
  for (let i = 0; i < todos.length; i += 9) {
    let fora = 3;
    for (let k = i; k < i + 9; k += 3) {
      const [x, y, z] = [todos[k]!, todos[k + 1]!, todos[k + 2]!];
      const naCaixa = Math.hypot(Math.abs(z) - f.eixo, y - f.raioRoda) < f.raioRoda + 0.055;
      if ((naCaixa || y < 0.255) && Math.abs(x) < f.larg / 2 - 0.02) fora--;
    }
    (fora === 0 ? escondidos : vistos).push(...todos.slice(i, i + 9));
  }
  const { pos } = dividirTriangulos(vistos, null, malha);
  const nova = new BufferGeometry();
  nova.setAttribute('position', new BufferAttribute(new Float32Array([...pos, ...escondidos]), 3));
  const lisa = toCreasedNormals(moldarGeometria(nova, f, c), V.quina);
  lisa.deleteAttribute('uv');
  return lisa;
}

/** Malha de `colunas` x `linhas` a partir de uma função do ponto (0 a 1 nos dois sentidos), com as normais lisas. */
export function superficie(colunas: number, linhas: number, ponto: (u: number, v: number) => P3): BufferGeometry {
  const g = new PlaneGeometry(1, 1, colunas, linhas);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setXYZ(i, ...ponto(pos.getX(i) + 0.5, pos.getY(i) + 0.5));
  g.computeVertexNormals();
  const solta = g.toNonIndexed();
  solta.deleteAttribute('uv');
  return solta;
}

/** Barra ao longo da largura, com o corte dado em [z, y]: para-choques e saias. Fechada nas pontas. */
export function barra(corte: readonly (readonly [number, number])[], larg: number, partes: number): BufferGeometry {
  const pontos: number[] = [];
  const n = corte.length;
  const em = (i: number, k: number): Vector3 => {
    const [z, y] = corte[i % n]!;
    return new Vector3(larg * (k / partes - 0.5), y, z);
  };
  const area = corte.reduce((s, [z, y], i) => s + z * corte[(i + 1) % n]![1] - corte[(i + 1) % n]![0] * y, 0);
  const tri = (a: Vector3, b: Vector3, c: Vector3): void => {
    for (const v of area > 0 ? [a, b, c] : [a, c, b]) pontos.push(v.x, v.y, v.z);
  };
  for (let i = 0; i < n; i++) for (let k = 0; k < partes; k++) {
    const [a, b, c, d] = [em(i, k), em(i, k + 1), em(i + 1, k + 1), em(i + 1, k)];
    tri(a, b, c);
    tri(a, c, d);
  }
  for (let i = 1; i < n - 1; i++) {
    tri(em(0, 0), em(i, 0), em(i + 1, 0));
    tri(em(0, partes), em(i + 1, partes), em(i, partes));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
  return toCreasedNormals(g, 0.9);
}

/** Pneu e aro de raio 1 (a largura é real), deitados no eixo X. */
export function pneu(larg: number, lados: number): BufferGeometry {
  const corte = [[0.63, -0.5], [0.7, -0.5], [0.9, -0.48], [0.985, -0.38], [1, -0.2], [1, 0.2], [0.985, 0.38], [0.9, 0.48], [0.7, 0.5], [0.63, 0.5]] as const;
  return new LatheGeometry(corte.map(([r, x]) => new Vector2(r, x * larg)), lados).rotateZ(-Math.PI / 2);
}
export function aro(larg: number, lados: number, lado: number): BufferGeometry {
  // Da beirada brilhante para o fundo escuro, visto de fora.
  const corte = [[0.66, 0.5], [0.6, 0.47], [0.55, 0.2]] as const;
  const pontos = corte.map(([r, x]) => new Vector2(r, x * larg));
  const g = new LatheGeometry(lado > 0 ? pontos.reverse() : pontos, lados).rotateZ(-Math.PI / 2);
  return lado > 0 ? g : g.scale(-1, 1, 1);
}
/** Um raio da roda: mais alto no meio que nas pontas, virado para `lado`. */
export function raioDaRoda(larg: number, lado: number, giro: number): BufferGeometry {
  const s = (r: number, l: number, x: number): P3 => [lado * x * larg, Math.cos(giro) * r - Math.sin(giro) * l, Math.sin(giro) * r + Math.cos(giro) * l];
  const [a, b, c, d] = [s(0.12, -0.11, 0.44), s(0.12, 0.11, 0.44), s(0.6, 0.075, 0.4), s(0.6, -0.075, 0.4)];
  const [e, f, g, h] = [s(0.12, -0.15, 0.22), s(0.12, 0.15, 0.22), s(0.6, 0.12, 0.22), s(0.6, -0.12, 0.22)];
  const tri: P3[] = [a, b, c, a, c, d, b, f, g, b, g, c, a, d, h, a, h, e];
  const pontos = lado > 0 ? tri : tri.map((_, i) => tri[i - (i % 3) + [0, 2, 1][i % 3]!]!);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pontos.flat()), 3));
  geo.computeVertexNormals();
  return geo;
}
export const cubo = (larg: number, lado: number): BufferGeometry =>
  new CylinderGeometry(0.15, 0.19, larg * 0.12, 8).rotateZ((-lado * Math.PI) / 2).translate(lado * larg * 0.44, 0, 0);
