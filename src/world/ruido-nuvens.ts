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
