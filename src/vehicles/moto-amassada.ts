import { BufferAttribute, BufferGeometry, Mesh, Quaternion, Vector3 } from 'three';
import { AMASSADO_MOTO as A } from '../config/dano';
import { raioPneu, type FormaMoto } from '../config/motos';
import { ladoTorto, type Dano } from '../gameplay/dano';
import { acaso, queda, refazerNormais, type Trecho } from './amassar';
import { direcaoDaForma, type Direcao } from './garfo';

/** O que a batida muda no conjunto da moto, fora das chapas. */
export interface Torto {
  /** Guidão torcido em volta do garfo (rad), e quanto cada manopla desceu (m), do lado de quem pilota. */
  guidao: number;
  caiu: (lado: number) => number;
  /** Roda da frente: para trás (m) e fora do prumo (rad). */
  recuo: number;
  roda: number;
}

export function tortoDe(d: Dano): Torto {
  const { frente, esquerda, direita } = d.regioes;
  const lado = ladoTorto(d);
  return {
    guidao: Math.max(0, frente - 0.1) * A.guidao * lado,
    caiu: (s) => (s > 0 ? esquerda : direita) * A.manopla,
    recuo: frente * A.recuo,
    roda: Math.max(0, frente - 0.15) * A.rodaTorta * lado,
  };
}

/** Índices das tintas que riscam e a que aparece por baixo do risco. */
export interface TintasDoRisco {
  pintadas: readonly number[];
  risco: number;
}

/**
 * Cópia só desta moto de um conjunto de peças, que pode ser amassada e perder peças. As outras motos
 * do mesmo modelo continuam com a geometria original.
 */
export class PecasAmassadas {
  readonly geometria = new BufferGeometry();

  constructor(private readonly origem: BufferGeometry, private readonly trechos: readonly Trecho[]) {
    for (const nome of Object.keys(origem.attributes)) this.geometria.setAttribute(nome, (origem.getAttribute(nome) as BufferAttribute).clone());
    this.geometria.setIndex(origem.index!.clone());
    this.geometria.boundingSphere = origem.boundingSphere!.clone();
    // Peças que saem do lugar continuam dentro dela.
    this.geometria.boundingSphere.radius += 0.3;
  }

  refazer(d: Dano, f: FormaMoto, qual: 'corpo' | 'frente', tintas: TintasDoRisco): void {
    const { geometria: g, origem } = this;
    const pos = g.getAttribute('position').array as Float32Array;
    const tinta = g.getAttribute('tinta').array as Float32Array;
    const original = origem.getAttribute('position').array;
    pos.set(original);
    tinta.set(origem.getAttribute('tinta').array);
    if (qual === 'corpo') amassarCorpo(pos, d, f);
    else entortarFrente(pos, d, f, this.trechos);
    riscar(original, tinta, d, tintas);
    refazerNormais(g, original, origem.getAttribute('normal').array);

    // Peça que caiu: os triângulos dela somem.
    const index = g.index!;
    (index.array as Uint16Array).set(origem.index!.array as Uint16Array);
    for (const t of this.trechos) if (d.caidas.includes(t.peca)) index.array.fill(0, t.indiceDe, t.indiceDe + t.indices);
    for (const nome of ['position', 'normal', 'tinta']) g.getAttribute(nome).needsUpdate = true;
    index.needsUpdate = true;
  }

  /** Mostra a versão amassada nesta malha. */
  vestir(malha: Mesh): void {
    malha.geometry = this.geometria;
  }
}

/** Tanque, laterais e rabeta. */
function amassarCorpo(pos: Float32Array, d: Dano, f: FormaMoto): void {
  const { frente, tras, esquerda, direita } = d.regioes;
  const meio = f.entreEixos / 2;
  const yTanque = f.banco.alto + 0.08;
  const p = new Vector3();
  /** Afunda em volta de um ponto, na direção dada. */
  const afundar = (c: readonly [number, number, number], raio: number, dir: readonly [number, number, number], fundo: number): void => {
    if (fundo <= 0) return;
    for (let i = 0; i < pos.length; i += 3) {
      const w = queda(Math.hypot(pos[i]! - c[0], pos[i + 1]! - c[1], pos[i + 2]! - c[2]), raio);
      if (w === 0) continue;
      for (let k = 0; k < 3; k++) pos[i + k]! += dir[k]! * fundo * w;
    }
  };
  // Bico: tudo que passa da frente do tanque é empurrado para trás.
  if (frente > 0) {
    for (let i = 0; i < pos.length; i += 3) {
      const k = Math.min(1, Math.max(0, (pos[i + 2]! - 0.25) / (meio - 0.2)));
      pos[i + 2]! -= frente * 0.13 * k;
      pos[i]! += frente * 0.06 * k * ladoTorto(d);
    }
    const s = ladoTorto(d);
    // O peito do piloto e o guidão batem no alto do tanque.
    afundar([-s * 0.05, yTanque + 0.07, 0.1], A.raioTanque, [s * 0.25, -1, -0.2], frente * A.tanque);
  }
  for (const [s, forca] of [[1, esquerda], [-1, direita]] as const) {
    afundar([s * 0.14, yTanque - 0.01, 0.1], A.raioTanque, [-s, 0, -0.1], forca * A.tanque);
    afundar([s * 0.13, yTanque - 0.22, -0.32], 0.2, [-s, 0.2, 0], forca * A.tanque * 0.7);
    if (forca === 0) continue;
    // O que fica para fora raspa no chão: entorta para dentro e para cima.
    for (let i = 0; i < pos.length; i += 3) {
      const fora = pos[i]! * s - 0.17;
      if (fora <= 0) continue;
      pos[i]! -= s * fora * forca * 0.45;
      pos[i + 1]! += fora * forca * 0.5;
    }
  }
  if (tras > 0) {
    for (let i = 0; i < pos.length; i += 3) {
      const k = Math.min(1, Math.max(0, (-pos[i + 2]! - 0.4) / 0.55));
      if (k === 0 || pos[i + 1]! < 0.5) continue;
      p.set(0, tras * A.rabeta * k * k, tras * A.rabeta * 0.6 * k);
      pos[i + 1]! += p.y;
      pos[i + 2]! += p.z;
    }
  }
}

/** Garfo, guidão, farol, para-lama e retrovisores. */
function entortarFrente(pos: Float32Array, d: Dano, f: FormaMoto, trechos: readonly Trecho[]): void {
  const t = tortoDe(d);
  const dir: Direcao = direcaoDaForma(f);
  const rF = raioPneu(f.pneus[0]);
  const mesa = f.guidao.tipo === 'semi' ? f.guidao.alto + 0.02 : f.guidao.alto - 0.07;
  const p = new Vector3();
  const { frente, esquerda, direita } = d.regioes;

  // Peças soltas do lugar, antes de cair: giram em volta de onde são presas.
  const girar = (peca: string, pivo: Vector3, eixo: Vector3, angulo: number): void => {
    for (const trecho of trechos) {
      if (trecho.peca !== peca) continue;
      for (let i = trecho.de; i < trecho.de + trecho.quantos; i++) {
        p.fromArray(pos, i * 3).sub(pivo).applyAxisAngle(eixo, angulo).add(pivo).toArray(pos, i * 3);
      }
    }
  };
  const paraFrente = new Vector3(0, 0, 1);
  girar('paralama', new Vector3(0, rF * 2, f.entreEixos / 2 - 0.08), new Vector3(0.4, 0.7, 0.6).normalize(), frente * A.paralama * ladoTorto(d));
  const { larg, alto, z } = f.guidao;
  for (const [s, forca, nome] of [[1, esquerda, 'retrovisorE'], [-1, direita, 'retrovisorD']] as const) {
    girar(nome, new Vector3(s * (larg - 0.13), alto, z + 0.07), paraFrente, s * -forca * 2.2 - s * frente * 0.3);
  }

  const inteiro = new Quaternion().setFromAxisAngle(dir.eixo, -t.guidao);
  for (let i = 0; i < pos.length; i += 3) {
    p.fromArray(pos, i);
    // Do meio da mesa para cima, tudo torce junto; o garfo, embaixo, acompanha a roda.
    const acima = Math.min(1, Math.max(0, (p.y - (mesa - 0.17)) / 0.15));
    if (acima > 0 && t.guidao !== 0) {
      p.sub(dir.pivo);
      if (acima === 1) p.applyQuaternion(inteiro);
      else p.applyAxisAngle(dir.eixo, -t.guidao * acima);
      p.add(dir.pivo);
    }
    if (acima > 0) p.y -= t.caiu(p.x) * Math.min(1, Math.abs(p.x) / larg) ** 2;
    const abaixo = Math.min(1, Math.max(0, (mesa - 0.1 - p.y) / (mesa - 0.1 - rF)));
    p.z -= t.recuo * abaixo * abaixo;
    p.x += Math.sin(t.roda) * (rF - p.y) * abaixo;
    p.toArray(pos, i);
  }
}

/** Pintura raspada até o metal, do lado que pegou no chão e na frente. */
function riscar(original: ArrayLike<number>, tinta: Float32Array, d: Dano, tintas: TintasDoRisco): void {
  const { frente, tras, esquerda, direita } = d.regioes;
  const [tintaA, tintaB] = tintas.pintadas;
  for (let v = 0; v < tinta.length; v++) {
    if (tinta[v] !== tintaA && tinta[v] !== tintaB) continue;
    const [x, y, z] = [original[v * 3]!, original[v * 3 + 1]!, original[v * 3 + 2]!];
    const lado = Math.abs(x) > 0.05 ? (x > 0 ? esquerda : direita) : 0;
    const quanto = Math.max(lado, z > 0.25 ? frente : 0, z < -0.6 ? tras : 0);
    // Raiz: o primeiro tombo já deixa marca, e a moto destruída ainda mostra a cor.
    if (quanto > 0 && acaso(x, y, z) < Math.sqrt(quanto) * A.riscos * 0.6) tinta[v] = tintas.risco;
  }
}
