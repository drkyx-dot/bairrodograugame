/** Manchas suaves que se repetem sem emenda: o desenho das nuvens. Devolve `n` x `n` valores de 0 a 255. */
export function mapaDeNuvens(n: number): Uint8Array<ArrayBuffer> {
  const soma = new Float32Array(n * n);
  let semente = 7;
  const sortear = (): number => {
    semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
    return semente / 4294967296;
  };
  let peso = 1;
  for (let celulas = 4; celulas <= n / 4; celulas *= 2, peso *= 0.52) {
    const grade = Float32Array.from({ length: celulas * celulas }, sortear);
    const passo = celulas / n;
    for (let y = 0; y < n; y++) {
      const gy = Math.floor(y * passo);
      const ty = suave(y * passo - gy);
      const [l0, l1] = [gy * celulas, ((gy + 1) % celulas) * celulas];
      for (let x = 0; x < n; x++) {
        const gx = Math.floor(x * passo);
        const tx = suave(x * passo - gx);
        const gx1 = (gx + 1) % celulas;
        const a = grade[l0 + gx]! + (grade[l0 + gx1]! - grade[l0 + gx]!) * tx;
        const b = grade[l1 + gx]! + (grade[l1 + gx1]! - grade[l1 + gx]!) * tx;
        soma[y * n + x]! += (a + (b - a) * ty) * peso;
      }
    }
  }
  let [menor, maior] = [Infinity, -Infinity];
  for (const v of soma) {
    menor = Math.min(menor, v);
    maior = Math.max(maior, v);
  }
  return Uint8Array.from(soma, (v) => Math.round(((v - menor) / (maior - menor)) * 255));
}

const suave = (t: number): number => t * t * (3 - 2 * t);

/**
 * Detalhe miúdo do chão, que se repete sem emenda, em dois canais: fiapos de grama e grãos com pedrinhas.
 * Devolve `n` x `n` pares de 0 a 255, com média perto de 128.
 */
export function mapaDeGraos(n: number): Uint8Array<ArrayBuffer> {
  const dados = new Uint8Array(n * n * 2);
  let semente = 91;
  const sortear = (): number => {
    semente = (Math.imul(semente, 1664525) + 1013904223) >>> 0;
    return semente / 4294967296;
  };
  const por = (x: number, y: number, canal: number, valor: number, peso: number): void => {
    const i = ((((y % n) + n) % n) * n + (((x % n) + n) % n)) * 2 + canal;
    dados[i] = dados[i]! + (valor - dados[i]!) * peso;
  };
  for (let i = 0; i < n * n; i++) {
    dados[i * 2] = 70 + sortear() * 40;
    dados[i * 2 + 1] = 96 + sortear() * 64;
  }
  // Fiapos: riscos curtos, os últimos mais claros e por cima.
  const fiapos = (n * n) / 9;
  for (let k = 0; k < fiapos; k++) {
    let [x, y] = [sortear() * n, sortear() * n];
    const giro = sortear() * Math.PI * 2;
    const comprimento = 5 + sortear() * 9;
    const tom = 70 + (k / fiapos) * 90 + sortear() * 70;
    for (let t = 0; t < comprimento; t++) {
      por(Math.floor(x), Math.floor(y), 0, tom + t * 3, 0.85);
      x += Math.cos(giro);
      y += Math.sin(giro);
    }
  }
  // Pedrinhas: claras de um lado e escuras do outro.
  for (let k = 0; k < (n * n) / 130; k++) {
    const [cx, cy, r] = [Math.floor(sortear() * n), Math.floor(sortear() * n), 1 + sortear() ** 3 * 4.5];
    const tom = 110 + sortear() * 90;
    for (let j = -6; j <= 6; j++) {
      for (let i = -6; i <= 6; i++) {
        const d = Math.hypot(i, j) / r;
        if (d < 1.25) por(cx + i, cy + j, 1, d < 1 ? tom - (i + j) * (26 / r) : 62, 0.9);
      }
    }
  }
  return dados;
}
