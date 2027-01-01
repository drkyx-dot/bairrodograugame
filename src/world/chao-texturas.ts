import { CHAO as K } from '../config/chao';
import { criarSorteio } from './cidade-dados';

/** Texturas do chão calculadas ponto a ponto. Sem Three.js nem tela. Todas se repetem sem emenda. */
export interface Superficie {
  cor: Uint8Array<ArrayBuffer>;
  normal: Uint8Array<ArrayBuffer>;
}

/** Transforma alturas em direções: é o que faz a luz enxergar o relevo em um chão plano. */
export function normalDeAlturas(alturas: Float32Array, n: number, forca: number): Uint8Array<ArrayBuffer> {
  const saida = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++) {
    const cima = ((y + 1) % n) * n;
    const baixo = ((y + n - 1) % n) * n;
    for (let x = 0; x < n; x++) {
      const dx = (alturas[y * n + ((x + n - 1) % n)]! - alturas[y * n + ((x + 1) % n)]!) * forca;
      const dy = (alturas[baixo + x]! - alturas[cima + x]!) * forca;
      const t = 127.5 / Math.sqrt(dx * dx + dy * dy + 1);
      const i = (y * n + x) * 4;
      saida[i] = 127.5 + dx * t;
      saida[i + 1] = 127.5 + dy * t;
      saida[i + 2] = 127.5 + t;
      saida[i + 3] = 255;
    }
  }
  return saida;
}

function pintar(n: number, tom: (i: number) => number, base: readonly [number, number, number]): Uint8Array<ArrayBuffer> {
  const cor = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const t = tom(i);
    for (let c = 0; c < 3; c++) cor[i * 4 + c] = Math.min(255, Math.max(0, base[c]! * t));
    cor[i * 4 + 3] = 255;
  }
  return cor;
}

/** Asfalto: pedrinhas de vários tamanhos e tons presas no piche. */
export function superficieDoAsfalto(n: number): Superficie {
  const sorteio = criarSorteio(11);
  const alturas = new Float32Array(n * n);
  const tons = new Float32Array(n * n).fill(0.86);
  const quantas = Math.round((K.pedrinhas * n * n) / (512 * 512));
  for (let k = 0; k < quantas; k++) {
    const [cx, cy, r, tom] = [sorteio() * n, sorteio() * n, 0.7 + sorteio() ** 3 * 1.1, 0.86 + sorteio() * 0.24];
    for (let y = Math.ceil(cy - r); y <= cy + r; y++) {
      for (let x = Math.ceil(cx - r); x <= cx + r; x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r);
        if (d >= 1) continue;
        const i = ((y + n) % n) * n + ((x + n) % n);
        alturas[i] = Math.max(alturas[i]!, Math.sqrt(1 - d) * (0.5 + r * 0.25));
        tons[i] = tom;
      }
    }
  }
  return {
    cor: pintar(n, (i) => tons[i]! * (0.94 + sorteio() * 0.1), [92, 95, 101]),
    normal: normalDeAlturas(alturas, n, K.relevoAsfalto),
  };
}

/** Calçada: placas de cimento de 1 m, com juntas afundadas e poros. */
export function superficieDaCalcada(n: number): Superficie {
  const sorteio = criarSorteio(12);
  const placas = K.calcadaMetros;
  const lado = n / placas;
  const tomDaPlaca = Array.from({ length: placas * placas }, () => 0.93 + sorteio() * 0.13);
  const alturas = new Float32Array(n * n);
  const tons = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x;
      const borda = Math.min(x % lado, lado - 1 - (x % lado), y % lado, lado - 1 - (y % lado)) * (512 / n);
      const junta = Math.min(1, borda / 2.5);
      const poro = sorteio();
      alturas[i] = junta * 2.2 + (poro > 0.985 ? -0.9 : poro * 0.22);
      tons[i] = tomDaPlaca[Math.floor(y / lado) * placas + Math.floor(x / lado)]! * (0.55 + 0.45 * junta) * (0.96 + poro * 0.07);
    }
  }
  return { cor: pintar(n, (i) => tons[i]!, [200, 191, 175]), normal: normalDeAlturas(alturas, n, K.relevoCalcada) };
}
