/**
 * O batidão do baile, composto por código: tambor, palma, grave e uma frase de sintetizador. Música original do jogo.
 * Oito compassos que emendam um no outro.
 */
export const BATIDAO = { bpm: 130, compassos: 8 } as const;

/** Lugar de cada pancada nas 16 partes do compasso: tum, tcha, tcha, tum-tum, tcha. */
const TAMBOR = [0, 8, 10];
const PALMA = [3, 6, 12];
/** Grave: parte do compasso, nota (semitons acima do lá grave) e quantas partes dura. Um por metade da volta. */
const GRAVE = [[[0, 0, 3], [3, 0, 3], [8, 3, 2], [10, 0, 4]], [[0, -4, 3], [3, -4, 3], [8, -2, 2], [10, -2, 4]]] as const;
/** A frase, em dois compassos. */
const FRASE = [[0, 12], [3, 15], [6, 14], [8, 12], [11, 7], [14, 10], [16, 12], [19, 19], [22, 17], [24, 15], [27, 14], [28, 10]] as const;

const nota = (semitons: number, base = 55): number => base * 2 ** (semitons / 12);

/** Uma volta inteira, mono, entre -1 e 1. `taxa`: amostras por segundo. */
export function comporBatidao(taxa: number): Float32Array<ArrayBuffer> {
  const parte = 60 / BATIDAO.bpm / 4;
  const total = Math.round(parte * 16 * BATIDAO.compassos * taxa);
  const som = new Float32Array(total);
  /** Soma um som que começa em `t` (s). O que passa do fim volta para o começo, e a emenda não aparece. */
  const por = (t: number, dura: number, onda: (s: number) => number): void => {
    const de = Math.round(t * taxa);
    const n = Math.floor(dura * taxa);
    for (let i = 0; i < n; i++) som[(de + i) % total]! += onda(i / taxa) * Math.min(1, (n - i) / (taxa * 0.004));
  };
  // Chiado sempre igual, para a música não mudar de uma vez para outra.
  let semente = 7;
  const chiado = (): number => {
    semente = (semente * 16807) % 2147483647;
    return semente / 1073741823.5 - 1;
  };
  const TAU = Math.PI * 2;
  const tambor = (t: number, forca: number): void => por(t, 0.26, (s) => Math.sin(TAU * (48 * s + 5.2 * (1 - Math.exp(-s * 34)))) * Math.exp(-s * 11) * forca);
  const palma = (t: number, forca: number): void => {
    let antes = 0;
    por(t, 0.16, (s) => {
      const c = chiado();
      const agudo = c - antes;
      antes = c;
      return (agudo * 0.55 * Math.exp(-s * 30) + Math.sin(TAU * 330 * s) * 0.5 * Math.exp(-s * 42)) * forca;
    });
  };
  const prato = (t: number, forca: number): void => {
    let antes = 0;
    por(t, 0.05, (s) => {
      const c = chiado();
      const agudo = c - antes;
      antes = c;
      return agudo * Math.exp(-s * 95) * forca;
    });
  };
  const grave = (t: number, f: number, dura: number): void =>
    por(t, dura, (s) => Math.tanh(Math.sin(TAU * f * s) * 1.8) * 0.5 * Math.min(1, s * 120) * Math.exp(-s * 2.2));
  const sintetizador = (t: number, f: number, forca: number): void =>
    por(t, 0.24, (s) => {
      const q = (x: number): number => Math.sin(TAU * f * x) + Math.sin(TAU * f * 3 * x) / 3 + Math.sin(TAU * f * 5 * x) / 5;
      return (q(s) + q(s * 1.006) * 0.7) * Math.min(1, s * 200) * Math.exp(-s * 9) * forca;
    });
  /** Um "ê!" de máquina, respondendo à frase. */
  const grito = (t: number): void =>
    por(t, 0.2, (s) => {
      const f = 290 - 190 * s;
      let v = 0;
      for (let k = 1; k <= 9; k++) v += Math.sin(TAU * f * k * s) * (Math.exp(-(((f * k - 520) / 180) ** 2)) + 0.6 * Math.exp(-(((f * k - 1850) / 260) ** 2)));
      return v * Math.sin(Math.min(1, s / 0.2) * Math.PI) * 0.26;
    });

  for (let c = 0; c < BATIDAO.compassos; c++) {
    const inicio = c * 16 * parte;
    const vira = c % 4 === 3;
    for (const p of TAMBOR) tambor(inicio + p * parte, 0.95);
    for (const p of PALMA) palma(inicio + p * parte, 0.8);
    if (vira) for (const p of [13, 14, 15]) palma(inicio + p * parte, 0.45 + (p - 12) * 0.1);
    for (let p = 2; p < 16; p += 4) prato(inicio + p * parte, 0.3);
    for (let p = 0; p < 16; p++) if (c >= 4) prato(inicio + p * parte, 0.12);
    for (const [p, n, dura] of GRAVE[Math.floor(c / 2) % 2]!) grave(inicio + p * parte, nota(n), dura * parte);
    for (const [p, n] of FRASE) {
      if (Math.floor(p / 16) !== c % 2) continue;
      const t = inicio + (p % 16) * parte;
      sintetizador(t, nota(n, 220), 0.15);
      // Na segunda metade, a frase ganha uma oitava e um eco.
      if (c >= 4) sintetizador(t, nota(n + 12, 220), 0.06);
      sintetizador(t + parte * 3, nota(n, 220), 0.04);
    }
    if (c % 2) for (const p of [5, 13]) grito(inicio + p * parte);
  }
  for (let i = 0; i < total; i++) som[i] = Math.tanh(som[i]! * 1.15) * 0.9;
  return som;
}
