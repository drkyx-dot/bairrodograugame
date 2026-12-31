import { BufferAttribute, BufferGeometry, Matrix4, Vector3 } from 'three';

/** Contas para deformar geometrias: afundar chapa, dividir triângulos grandes e tirar peças. */

/** Trecho de uma geometria que pertence a uma peça que pode cair: do primeiro item, quantos. */
export interface Trecho {
  peca: string;
  /** Vértices. */
  de: number;
  quantos: number;
  /** Índices, quando a geometria usa. */
  indiceDe: number;
  indices: number;
}

/** Número fixo de 0 a 1 para um ponto: vértices repetidos no mesmo lugar recebem o mesmo. */
export function acaso(x: number, y: number, z: number): number {
  const n = Math.sin(Math.round(x * 200) * 12.9898 + Math.round(y * 200) * 78.233 + Math.round(z * 200) * 37.719) * 43758.5453;
  return n - Math.floor(n);
}

/** Força do afundamento a esta distância do centro: 1 no meio, 0 na borda, sem quina. */
export function queda(distancia: number, raio: number): number {
  if (distancia >= raio) return 0;
  const k = 1 - (distancia / raio) ** 2;
  return k * k;
}

/** Refaz as normais só de quem saiu do lugar; o resto continua com a curvatura original. */
export function refazerNormais(g: BufferGeometry, antes: ArrayLike<number>, normaisAntes: ArrayLike<number>): void {
  // Conta feita direto nas listas: a do Three.js, com objetos, leva várias vezes mais e travaria o quadro da batida.
  const pos = g.getAttribute('position').array;
  const normais = g.getAttribute('normal').array;
  const index = g.index!.array;
  normais.fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i]! * 3;
    const b = index[i + 1]! * 3;
    const c = index[i + 2]! * 3;
    if (a === b) continue;
    const abx = pos[b]! - pos[a]!;
    const aby = pos[b + 1]! - pos[a + 1]!;
    const abz = pos[b + 2]! - pos[a + 2]!;
    const acx = pos[c]! - pos[a]!;
    const acy = pos[c + 1]! - pos[a + 1]!;
    const acz = pos[c + 2]! - pos[a + 2]!;
    const nx = aby * acz - abz * acy;
    const ny = abz * acx - abx * acz;
    const nz = abx * acy - aby * acx;
    normais[a]! += nx; normais[a + 1]! += ny; normais[a + 2]! += nz;
    normais[b]! += nx; normais[b + 1]! += ny; normais[b + 2]! += nz;
    normais[c]! += nx; normais[c + 1]! += ny; normais[c + 2]! += nz;
  }
  for (let i = 0; i < pos.length; i += 3) {
    if (pos[i] === antes[i] && pos[i + 1] === antes[i + 1] && pos[i + 2] === antes[i + 2]) {
      for (let k = 0; k < 3; k++) normais[i + k] = normaisAntes[i + k]!;
      continue;
    }
    const l = Math.hypot(normais[i]!, normais[i + 1]!, normais[i + 2]!) || 1;
    for (let k = 0; k < 3; k++) normais[i + k]! /= l;
  }
}

/**
 * Divide os triângulos com lado maior que `maximo`, sempre no meio do maior lado. Lados iguais são divididos
 * igual nos dois triângulos, então a chapa não abre frestas. `cor` tem 4 números por vértice, ou não existe.
 * Chama `ao(original, novo)` para cada vértice de partida, na ordem, com quantos vértices já saíram.
 */
export function dividirTriangulos(
  pos: ArrayLike<number>, cor: ArrayLike<number> | null, maximo: number,
): { pos: Float32Array; cor: Float32Array | null; inicio: Uint32Array } {
  const saida: number[] = [];
  const cores: number[] = [];
  const triangulos = pos.length / 9;
  /** Onde cada triângulo original começa na saída (em vértices), mais o fim. */
  const inicio = new Uint32Array(triangulos + 1);
  type P = [number, number, number];
  const lado = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const meio = (a: P, b: P): P => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
  const dividir = (a: P, b: P, c: P, t: number, fundo: number): void => {
    const [ab, bc, ca] = [lado(a, b), lado(b, c), lado(c, a)];
    const maior = Math.max(ab, bc, ca);
    if (maior <= maximo || fundo > 14) {
      saida.push(...a, ...b, ...c);
      if (cor) for (let v = 0; v < 3; v++) for (let k = 0; k < 4; k++) cores.push(cor[t * 12 + k]!);
      return;
    }
    if (maior === ab) {
      const m = meio(a, b);
      dividir(a, m, c, t, fundo + 1);
      dividir(m, b, c, t, fundo + 1);
    } else if (maior === bc) {
      const m = meio(b, c);
      dividir(a, b, m, t, fundo + 1);
      dividir(a, m, c, t, fundo + 1);
    } else {
      const m = meio(c, a);
      dividir(a, b, m, t, fundo + 1);
      dividir(m, b, c, t, fundo + 1);
    }
  };
  const ler = (i: number): P => [pos[i * 3]!, pos[i * 3 + 1]!, pos[i * 3 + 2]!];
  for (let t = 0; t < triangulos; t++) {
    inicio[t] = saida.length / 3;
    dividir(ler(t * 3), ler(t * 3 + 1), ler(t * 3 + 2), t, 0);
  }
  inicio[triangulos] = saida.length / 3;
  return { pos: new Float32Array(saida), cor: cor ? new Float32Array(cores) : null, inicio };
}

/** Copia um trecho para uma geometria própria, centrada nela mesma. Devolve também onde era o centro e o tamanho. */
export function recortar(origem: BufferGeometry, trechos: readonly Trecho[]): { geometria: BufferGeometry; centro: Vector3; tamanho: Vector3 } {
  const g = new BufferGeometry();
  for (const nome of Object.keys(origem.attributes)) {
    const a = origem.getAttribute(nome) as BufferAttribute;
    const partes = trechos.flatMap((t) => Array.from(a.array.slice(t.de * a.itemSize, (t.de + t.quantos) * a.itemSize)));
    g.setAttribute(nome, new BufferAttribute(new Float32Array(partes), a.itemSize));
  }
  const { index } = origem;
  if (index) {
    let base = 0;
    const indices = trechos.flatMap((t) => {
      const meus = Array.from(index.array.slice(t.indiceDe, t.indiceDe + t.indices), (i) => i - t.de + base);
      base += t.quantos;
      return meus;
    });
    g.setIndex(indices);
  }
  g.computeBoundingBox();
  const caixa = g.boundingBox!;
  const centro = caixa.getCenter(new Vector3());
  const tamanho = caixa.getSize(new Vector3());
  g.applyMatrix4(new Matrix4().makeTranslation(-centro.x, -centro.y, -centro.z));
  g.computeBoundingSphere();
  return { geometria: g, centro, tamanho };
}

/** Cópia de uma geometria sem índice, sem estes trechos: o que não aparece não custa nada. */
export function semTrechos(g: BufferGeometry, trechos: readonly Trecho[]): BufferGeometry {
  const nova = new BufferGeometry();
  const fica = (vertice: number): boolean => trechos.every((t) => vertice < t.de || vertice >= t.de + t.quantos);
  for (const [nome, a] of Object.entries(g.attributes)) {
    const n = a.itemSize;
    const dados = (a.array as Float32Array).filter((_, i) => fica(Math.floor(i / n)));
    nova.setAttribute(nome, new BufferAttribute(dados, n, a.normalized));
  }
  return nova;
}
