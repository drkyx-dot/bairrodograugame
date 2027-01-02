import { DataTexture, LinearFilter, RedFormat } from 'three';

/**
 * Letras das motos, desenhadas por código. Cada letra é uma lista de traços em uma caixa de 0,6 de largura por 1 de
 * altura. A textura guarda a distância de cada ponto até o traço mais próximo, e por isso a borda fica nítida de perto.
 */
type Traco = readonly (readonly [x: number, y: number])[];
const LETRAS: Readonly<Record<string, readonly Traco[]>> = {
  G: [[[0.6, 0.8], [0.45, 0.98], [0.15, 0.98], [0, 0.8], [0, 0.2], [0.15, 0.02], [0.45, 0.02], [0.6, 0.2], [0.6, 0.48], [0.34, 0.48]]],
  ê: [[[0.03, 0.31], [0.52, 0.31], [0.52, 0.44], [0.4, 0.6], [0.14, 0.6], [0, 0.44], [0, 0.17], [0.14, 0.02], [0.5, 0.02]], [[0.08, 0.78], [0.27, 0.95], [0.46, 0.78]]],
  S: [[[0.58, 0.82], [0.44, 0.98], [0.15, 0.98], [0, 0.82], [0, 0.66], [0.14, 0.53], [0.46, 0.47], [0.6, 0.34], [0.6, 0.18], [0.45, 0.02], [0.14, 0.02], [0, 0.18]]],
  B: [[[0, 0], [0, 1], [0.42, 1], [0.55, 0.87], [0.55, 0.66], [0.42, 0.53], [0, 0.53]], [[0.42, 0.53], [0.6, 0.4], [0.6, 0.14], [0.46, 0], [0, 0]]],
  A: [[[0, 0], [0.3, 1], [0.6, 0]], [[0.12, 0.34], [0.48, 0.34]]],
  I: [[[0.3, 0], [0.3, 1]]],
  R: [[[0, 0], [0, 1], [0.44, 1], [0.58, 0.86], [0.58, 0.66], [0.44, 0.5], [0, 0.5]], [[0.3, 0.5], [0.6, 0]]],
  O: [[[0.15, 0], [0, 0.18], [0, 0.82], [0.15, 1], [0.45, 1], [0.6, 0.82], [0.6, 0.18], [0.45, 0], [0.15, 0]]],
  D: [[[0, 0], [0, 1], [0.38, 1], [0.6, 0.78], [0.6, 0.22], [0.38, 0], [0, 0]]],
  1: [[[0.1, 0.78], [0.32, 1], [0.32, 0]]],
  2: [[[0, 0.8], [0.15, 1], [0.45, 1], [0.6, 0.82], [0.58, 0.62], [0, 0], [0.6, 0]]],
  5: [[[0.56, 1], [0.06, 1], [0, 0.56], [0.42, 0.6], [0.6, 0.44], [0.6, 0.16], [0.45, 0], [0.14, 0], [0, 0.16]]],
  0: [[[0.15, 0], [0, 0.18], [0, 0.82], [0.15, 1], [0.45, 1], [0.6, 0.82], [0.6, 0.18], [0.45, 0], [0.15, 0]]],
  U: [[[0, 1], [0, 0.18], [0.15, 0], [0.45, 0], [0.6, 0.18], [0.6, 1]]],
};
/** Cada estampa ocupa uma parte igual da textura, da esquerda para a direita, com as linhas de cima para baixo. */
const ESTAMPAS = [
  { linhas: ['GêS'], grossura: 0.115, deitada: 0.14 },
  { linhas: ['BAIRRO', 'DO GRAU'], grossura: 0.105, deitada: 0.2 },
  { linhas: ['1250'], grossura: 0.11, deitada: 0.24 },
] as const;
export const QUANTAS_ESTAMPAS = ESTAMPAS.length;
const [LARGURA, ALTURA] = [256, 128];
const ENTRE_LETRAS = 0.27;
/** Distância, em alturas de letra, que vai do meio do cinza até o branco ou o preto. */
const ALCANCE = 0.22;

/** Distância de cada ponto às letras: 0,5 é a borda, mais que isso é dentro. Linhas de baixo para cima. */
export function desenharEstampas(): Uint8Array {
  const dados = new Uint8Array(LARGURA * ESTAMPAS.length * ALTURA);
  ESTAMPAS.forEach(({ linhas, grossura, deitada }, qual) => {
    const passo = 0.6 + ENTRE_LETRAS;
    const maior = Math.max(...linhas.map((l) => l.length)) * passo - ENTRE_LETRAS + deitada + 0.5;
    const altura = linhas.length * 1.36 + 0.14;
    const escala = Math.min(LARGURA / maior, ALTURA / altura);
    linhas.forEach((linha, n) => {
      const largura = linha.length * passo - ENTRE_LETRAS + deitada;
      const x0 = (LARGURA / escala - largura) / 2;
      const y0 = (ALTURA / escala - altura) / 2 + 0.25 + (linhas.length - 1 - n) * 1.36;
      const tracos = [...linha].flatMap((letra, i) => (LETRAS[letra] ?? []).flatMap((t) =>
        t.slice(1).map((b, k) => [t[k]!, b].flatMap(([x, y]) => [x0 + i * passo + x + y * deitada, y0 + y]) as [number, number, number, number])));
      for (const [ax, ay, bx, by] of tracos) {
        const folga = grossura + ALCANCE;
        const [de, ate] = [Math.max(0, Math.floor((Math.min(ax, bx) - folga) * escala)), Math.min(LARGURA - 1, Math.ceil((Math.max(ax, bx) + folga) * escala))];
        const [baixo, cima] = [Math.max(0, Math.floor((Math.min(ay, by) - folga) * escala)), Math.min(ALTURA - 1, Math.ceil((Math.max(ay, by) + folga) * escala))];
        const [dx, dy] = [bx - ax, by - ay];
        for (let j = baixo; j <= cima; j++) {
          for (let i = de; i <= ate; i++) {
            const [px, py] = [(i + 0.5) / escala - ax, (j + 0.5) / escala - ay];
            const t = Math.min(1, Math.max(0, (px * dx + py * dy) / (dx * dx + dy * dy)));
            const longe = Math.hypot(px - dx * t, py - dy * t);
            const v = Math.round(Math.min(1, Math.max(0, 0.5 + (grossura - longe) / (2 * ALCANCE))) * 255);
            const onde = j * LARGURA * ESTAMPAS.length + qual * LARGURA + i;
            if (v > dados[onde]!) dados[onde] = v;
          }
        }
      }
    });
  });
  return dados;
}

let pronta: DataTexture | null = null;
/** A mesma textura para todas as motos, feita na primeira vez. */
export function texturaDeEstampas(): DataTexture {
  if (pronta) return pronta;
  const t = new DataTexture(desenharEstampas(), LARGURA * ESTAMPAS.length, ALTURA, RedFormat);
  t.magFilter = t.minFilter = LinearFilter;
  t.needsUpdate = true;
  return (pronta = t);
}
