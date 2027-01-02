import { FOLHAGEM as F } from '../config/natureza';
import { criarSorteio } from './cidade-dados';

/** Pedaços da folha de desenhos, em frações do lado: x, y, largura e altura. */
export const QUADROS = {
  folhas: [0, 0, 0.5, 0.5],
  flores: [0.5, 0, 0.5, 0.5],
  palma: [0, 0.5, 0.5, 0.5],
  casca: [0.5, 0.5, 0.25, 0.25],
  miolo: [0.75, 0.5, 0.25, 0.25],
  capim: [0.5, 0.75, 0.25, 0.25],
} as const;
export type Quadro = keyof typeof QUADROS;

/** Leva `u` e `v` (0 a 1) para dentro de um quadro, com uma folga para os vizinhos não vazarem. */
export function noQuadro(quadro: Quadro, u: number, v: number): [number, number] {
  const [x, y, l, a] = QUADROS[quadro];
  const folga = 4 / F.textura;
  return [x + folga + Math.min(1, Math.max(0, u)) * (l - folga * 2), y + folga + Math.min(1, Math.max(0, v)) * (a - folga * 2)];
}

/**
 * Ramos de folhas, cachos de flor, folha de palmeira, casca, folhagem fechada e capim, em tons de cinza: a cor vem
 * dos vértices. O canal alfa é o recorte. Devolve `n` x `n` pontos RGBA.
 */
export function desenharFolhas(n: number): Uint8Array<ArrayBuffer> {
  const dados = new Uint8Array(n * n * 4);
  // O que é vazio também tem um tom médio: assim o contorno não escurece quando a textura encolhe.
  for (let i = 0; i < dados.length; i += 4) dados.fill(150, i, i + 3);
  const sorteio = criarSorteio(4127);
  const k = n / 512;
  const ponto = (x: number, y: number, tom: number, alfa: number): void => {
    if (x < 0 || y < 0 || x >= n || y >= n || alfa <= 0) return;
    const i = (y * n + x) * 4;
    const a = Math.min(1, alfa);
    const velho = dados[i]!;
    const novo = Math.min(255, Math.max(0, tom * 255));
    dados.fill(velho + (novo - velho) * a, i, i + 3);
    dados[i + 3] = Math.max(dados[i + 3]!, a * 255);
  };
  /** Uma folha: começa em (x, y), aponta para `giro`; tem nervura clara e um lado mais escuro. Medidas em pontos de 512. */
  const folha = (x: number, y: number, giro: number, comprimento: number, largura: number, tom: number, curva = 0): void => {
    const [c, s] = [Math.cos(giro), Math.sin(giro)];
    const alcance = Math.ceil((comprimento + largura) * k) + 1;
    const [px, py] = [x * k, y * k];
    for (let j = -alcance; j <= alcance; j++) {
      for (let i = -alcance; i <= alcance; i++) {
        const u = (i * c + j * s) / (comprimento * k);
        if (u < 0 || u > 1) continue;
        const v = (-i * s + j * c) / k - curva * u * u;
        const meia = (largura / 2) * Math.sin(Math.PI * Math.pow(u, 0.72)) + 0.35;
        const dentro = (meia - Math.abs(v)) * k + 0.5;
        if (dentro <= 0) continue;
        const nervura = Math.abs(v) < 0.7 ? 0.14 : 0;
        ponto(Math.round(px + i), Math.round(py + j), tom * (v > 0 ? 1 : 0.84) + nervura, dentro);
      }
    }
  };

  // Ramo de folhas: galhinhos que saem do meio, os de trás mais escuros.
  for (let camada = 0; camada < 3; camada++) {
    for (let g = 0; g < 7; g++) {
      const giro = (g / 7) * Math.PI * 2 + camada * 0.3 + sorteio() * 0.4;
      const alcance = 92 - camada * 22;
      folha(128, 128, giro, alcance, 3, 0.34);
      for (let p = 0; p < 7; p++) {
        const d = ((p + 1) / 7) * alcance;
        const lado = p % 2 ? 1 : -1;
        const tom = 0.5 + camada * 0.13 + sorteio() * 0.2;
        folha(128 + Math.cos(giro) * d, 128 + Math.sin(giro) * d, giro + lado * (0.5 + sorteio() * 0.6), 22 + sorteio() * 11, 10 + sorteio() * 4, tom);
      }
    }
  }
  // Cachos de flor: cinco pétalas e o fundo escuro.
  for (let f = 0; f < 120; f++) {
    const giro = sorteio() * Math.PI * 2;
    const d = Math.sqrt(sorteio()) * 100;
    const [x, y] = [384 + Math.cos(giro) * d, 128 + Math.sin(giro) * d];
    const tom = 0.58 + (f / 120) * 0.26 + sorteio() * 0.14;
    const comeco = sorteio() * 6;
    for (let p = 0; p < 5; p++) folha(x, y, comeco + p * 1.257, 12 + sorteio() * 4, 9, tom);
    folha(x - 2, y, 0, 5, 5, tom * 0.55);
  }
  // Folha de palmeira: a nervura deitada no meio e os folíolos abrindo para a ponta (à direita).
  for (let p = 0; p < 46; p++) {
    const t = p / 46;
    const comprido = 118 * Math.pow(Math.sin(Math.PI * Math.min(0.97, t * 0.9 + 0.13)), 0.6);
    for (const lado of [-1, 1]) {
      folha(8 + t * 216, 384, lado * (1.12 - t * 0.55 + sorteio() * 0.1), comprido * (0.88 + sorteio() * 0.12), 6.5, 0.6 + sorteio() * 0.34, -lado * 5);
    }
  }
  for (let x = 6; x < 244; x++) for (let y = -2; y <= 2; y++) for (let q = 0; q < Math.max(1, k); q++) ponto(Math.round(x * k + q), Math.round((384 + y) * k), 0.92, 1);
  // Casca: sulcos compridos e tortos. Folhagem fechada: folhas até não sobrar vão.
  const meio = n / 2;
  const quarto = n / 4;
  for (let y = 0; y < quarto; y++) {
    for (let x = 0; x < quarto; x++) {
      const [u, v] = [x / quarto, y / quarto];
      const sulco = Math.sin((u * 9 + Math.sin(v * 12.6) * 0.22 + Math.sin(v * 31) * 0.07) * Math.PI * 2);
      const racha = Math.sin(v * 44 + Math.floor(u * 9) * 2.1) > 0.86 ? 0.16 : 0;
      ponto(meio + x, meio + y, 0.72 + sulco * 0.2 - racha + (sorteio() - 0.5) * 0.14, 1);
      ponto(meio + quarto + x, meio + y, 0.34, 1);
    }
  }
  for (let f = 0; f < 420; f++) {
    folha(384 + 20 + sorteio() * 88, 256 + 20 + sorteio() * 88, sorteio() * 6.3, 16, 9, 0.36 + (f / 420) * 0.3 + sorteio() * 0.12);
  }
  // Capim: lâminas que saem juntas da base (em cima, v = 0) e abrem.
  for (let l = 0; l < 30; l++) {
    const abre = (l % 15) / 14 - 0.5;
    const alto = 74 + sorteio() * 46 - Math.abs(abre) * 46;
    folha(320 + abre * 44 + (sorteio() - 0.5) * 8, 385, Math.PI / 2 - abre * 0.75, alto, 5.5, 0.52 + (l / 30) * 0.3 + sorteio() * 0.16, -abre * 26);
  }
  return dados;
}
