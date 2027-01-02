import { ClampToEdgeWrapping, DataTexture, LinearFilter, RGFormat } from 'three';
import { LUZES } from '../config/clima';
import { limitar } from '../core/matematica';
import type { Lampada } from './luzes';

const M = LUZES.mapa;

/** Claridade no chão a `d` metros do pé de uma lâmpada: 1 embaixo dela, 0 no fim do alcance. */
export function claridade(l: Pick<Lampada, 'y' | 'chao' | 'raio' | 'forca'>, d: number): number {
  const fim = l.raio * M.alcance;
  if (d >= fim) return 0;
  const h = Math.max(1.5, l.y - l.chao);
  const borda = 1 - (d / fim) ** 2;
  return (l.forca ?? 1) * (h / Math.hypot(h, d)) ** 3 * borda * borda;
}

/**
 * Todas as lâmpadas do mundo desenhadas em uma textura vista de cima: claridade (R) e altura do chão (G). Assim cem
 * postes custam o mesmo que um, e a luz deles bate em tudo: rua, parede, carro, árvore e gente.
 */
export class MapaDeLuz {
  private readonly dados = new Uint8Array(M.pontos * M.pontos * 2);
  readonly textura = new DataTexture(this.dados, M.pontos, M.pontos, RGFormat);
  /** Canto do mundo e quanto do mapa cabe em um metro: x, z, 1/largura, 1/profundidade. */
  readonly caixa = new Float32Array([0, 0, 1, 1]);
  private lampadas: readonly Lampada[] = [];
  private readonly apagadas = new Set<string>();

  constructor() {
    this.textura.minFilter = this.textura.magFilter = LinearFilter;
    this.textura.wrapS = this.textura.wrapT = ClampToEdgeWrapping;
    // Um mapa só para todos os materiais: o Three.js faria uma cópia vazia para cada um.
    this.textura.clone = () => this.textura;
    this.textura.needsUpdate = true;
  }

  definir(lampadas: readonly Lampada[]): void {
    this.lampadas = lampadas;
    this.apagadas.clear();
    if (!lampadas.length) return;
    const folga = Math.max(...lampadas.map((l) => l.raio)) * M.alcance + 2;
    const xs = lampadas.map((l) => l.x);
    const zs = lampadas.map((l) => l.z);
    const [x0, z0] = [Math.min(...xs) - folga, Math.min(...zs) - folga];
    this.caixa.set([x0, z0, 1 / (Math.max(...xs) + folga - x0), 1 / (Math.max(...zs) + folga - z0)]);
    this.pintar(0, 0, M.pontos - 1, M.pontos - 1);
  }

  /** O poste caiu (ou voltou ao lugar). */
  acender(dono: string, acesa: boolean): void {
    if (acesa === !this.apagadas.has(dono)) return;
    if (acesa) this.apagadas.delete(dono);
    else this.apagadas.add(dono);
    for (const l of this.lampadas) {
      if (l.dono !== dono) continue;
      const [i, j] = this.ponto(l.x, l.z);
      const [ri, rj] = this.raio(l);
      this.pintar(Math.floor(i - ri), Math.floor(j - rj), Math.ceil(i + ri), Math.ceil(j + rj));
    }
  }

  /** Claridade em um lugar, para os testes. */
  em(x: number, z: number): number {
    const [i, j] = this.ponto(x, z).map((v) => limitar(Math.round(v), 0, M.pontos - 1)) as [number, number];
    return this.dados[(j * M.pontos + i) * 2]! / 255;
  }

  private ponto(x: number, z: number): [number, number] {
    return [(x - this.caixa[0]!) * this.caixa[2]! * M.pontos - 0.5, (z - this.caixa[1]!) * this.caixa[3]! * M.pontos - 0.5];
  }

  private raio(l: Lampada): [number, number] {
    const r = l.raio * M.alcance;
    return [r * this.caixa[2]! * M.pontos + 2, r * this.caixa[3]! * M.pontos + 2];
  }

  /** Refaz um retângulo do mapa com todas as lâmpadas acesas que o alcançam. */
  private pintar(i0: number, j0: number, i1: number, j1: number): void {
    const P = M.pontos;
    [i0, j0, i1, j1] = [Math.max(0, i0), Math.max(0, j0), Math.min(P - 1, i1), Math.min(P - 1, j1)];
    const largo = i1 - i0 + 1;
    const soma = new Float32Array(largo * (j1 - j0 + 1));
    for (let j = j0; j <= j1; j++) this.dados.fill(0, (j * P + i0) * 2, (j * P + i1 + 1) * 2);
    for (const l of this.lampadas) {
      if (l.dono && this.apagadas.has(l.dono)) continue;
      const [ci, cj] = this.ponto(l.x, l.z);
      const [ri, rj] = this.raio(l);
      const chao = Math.round(limitar(l.chao / M.altura, 0, 1) * 255);
      for (let j = Math.max(j0, Math.floor(cj - rj)); j <= Math.min(j1, cj + rj); j++) {
        for (let i = Math.max(i0, Math.floor(ci - ri)); i <= Math.min(i1, ci + ri); i++) {
          const k = (j - j0) * largo + i - i0;
          const forca = claridade(l, Math.hypot((i - ci) / (this.caixa[2]! * P), (j - cj) / (this.caixa[3]! * P)));
          const o = (j * P + i) * 2;
          // A altura é a da lâmpada mais forte ali; a borda, sem luz, também a recebe.
          if (forca >= soma[k]!) this.dados[o + 1] = chao;
          soma[k] = soma[k]! + forca;
          this.dados[o] = Math.round(Math.min(1, soma[k]!) * 255);
        }
      }
    }
    this.textura.needsUpdate = true;
  }
}
