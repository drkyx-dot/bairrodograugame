import type { Equipamentos } from '../config/equipamentos';
import type { Corte, FormaMoto, V3 } from '../config/motos';
import { larguraEm } from './garfo';
import type { Bancada } from './montar-moto';

/** Equipamentos da oficina: retrovisores, baús, proteções, bolha e faróis. Cada um se ajusta às medidas da moto. */

/** Retrovisor de um lado. `base` é onde a haste começa, `onde` é o meio do espelho e `manopla` é a ponta do guidão. */
export function montarRetrovisor(b: Bancada, qual: string, s: number, base: V3, onde: V3, manopla: V3, gota: boolean): void {
  const [x, y, z] = onde;
  const concha = (tinta: 'preto' | 'metal', l: number, a: number, quina: number, fora = 0): void => {
    b.casco(tinta, [[z + 0.03, y, l * 0.5, a * 0.5, x], [z + 0.012, y, l * 0.9, a * 0.9, x + s * fora], [z - 0.008, y, l, a, x + s * fora]], quina);
    if (!b.leve) b.casco('metal', [[z - 0.006, y, l * 0.9, a * 0.85, x + s * fora], [z - 0.011, y, l * 0.9, a * 0.85, x + s * fora]], quina);
  };
  switch (qual) {
    case 'sem': return;
    case 'esportivo':
      // Concha baixa e comprida, de quina viva.
      b.cano('preto', [base, [base[0] + s * 0.02, base[1] + 0.07, base[2] + 0.02], [x - s * 0.07, y - 0.02, z]], 0.0075);
      concha('preto', 0.092, 0.034, 4, 0.015);
      return;
    case 'redondo':
      b.cano('metal', [base, [base[0], base[1] + 0.11, base[2]], [x, y - 0.05, z]], 0.006);
      concha('metal', 0.056, 0.056, 2);
      return;
    case 'ponta': {
      // Preso na ponta da manopla, virado para baixo do braço.
      const [mx, my, mz] = manopla;
      const c: V3 = [mx + s * 0.065, my + 0.035, mz];
      b.cano('preto', [[mx, my, mz], [mx + s * 0.02, my, mz + 0.005], [c[0] - s * 0.01, c[1] - 0.035, mz + 0.004]], 0.008);
      b.casco('preto', [[mz + 0.018, c[1], 0.03, 0.03, c[0]], [mz + 0.006, c[1], 0.046, 0.046, c[0]], [mz - 0.006, c[1], 0.047, 0.047, c[0]]], 2);
      if (!b.leve) b.casco('metal', [[mz - 0.004, c[1], 0.041, 0.041, c[0]], [mz - 0.009, c[1], 0.041, 0.041, c[0]]], 2);
      return;
    }
    default:
      if (qual === 'gota' || gota) {
        // Haste curva e concha em gota, mais gorda para fora.
        b.cano('preto', [base, [base[0], base[1] + 0.1, base[2] + 0.01], [x - s * 0.06, y - 0.045, z]], 0.008);
        concha('preto', 0.088, 0.052, 2.6);
        return;
      }
      b.tubo('preto', base, onde, 0.007).bola('preto', onde, [0.07, 0.043, 0.018]);
      if (!b.leve) b.bola('metal', [x, y, z - 0.009], [0.061, 0.035, 0.012]);
  }
}

/** Caixa de quinas redondas entre dois z. */
const caixa = (z: number, fundo: number, y: number, l: number, a: number, x = 0): Corte[] =>
  [[z, y, l * 0.94, a * 0.92, x], [z - 0.02, y, l, a, x], [z - fundo + 0.02, y, l, a, x], [z - fundo, y, l * 0.94, a * 0.92, x]];

function montarBau(o: Bancada, [y, z]: readonly [number, number], qual: string): void {
  const aluminio = qual === 'aluminio' || qual === 'viagem';
  const [l, a, fundo] = aluminio ? [0.225, 0.155, 0.37] as const : qual === 'grande' ? [0.265, 0.16, 0.42] as const : [0.19, 0.14, 0.34] as const;
  const meio = y + 0.022 + a;
  const atras = z - fundo;
  o.bloco('preto', [0, y + 0.01, z - fundo / 2], [0.2, 0.024, fundo * 0.75]);
  if (aluminio) {
    o.casco('metal', caixa(z, fundo, meio, l, a), 9);
    tampa(o, z, fundo, meio + a * 0.55, l, a);
  } else {
    o.casco('preto', caixa(z, fundo, meio, l, a), 4.5);
    // Tampa na cor da moto no grande; no pequeno, tudo preto com o friso prata.
    if (qual === 'grande') o.casco('tinta', caixa(z + 0.004, fundo + 0.008, meio + a * 0.5, l + 0.005, a * 0.53), 4.5);
    o.casco('cinza', caixa(z + 0.003, fundo + 0.006, meio - a * 0.06, l + 0.006, 0.006), 6);
    o.bloco('lanterna', [0, meio - a * 0.35, atras - 0.004], [l * 1.1, 0.035, 0.012]).bloco('metal', [0, meio + a * 0.02, atras - 0.008], [0.04, 0.045, 0.012]);
    // Encosto para quem vai na garupa.
    o.bloco('preto', [0, meio + a * 0.3, z + 0.012], [l * 1.1, a * 0.7, 0.03]);
  }
  if (qual !== 'viagem') return;
  for (const s of [1, -1]) {
    const x = s * 0.365;
    const yy = y - 0.24;
    const zz = z + 0.1;
    o.casco('metal', caixa(zz, 0.38, yy, 0.095, 0.16, x), 9);
    tampa(o, zz, 0.38, yy + 0.09, 0.095, 0.16, x);
    for (const dz of [-0.09, -0.29]) o.tubo('preto', [s * 0.12, y - 0.09, zz + dz], [s * 0.28, y - 0.13, zz + dz], 0.011);
    o.bloco('pisca', [x, yy - 0.06, zz - 0.383], [0.05, 0.03, 0.008]);
  }
}

/** Tampa de mala de alumínio, com a borda preta, os cantos e os dois fechos. */
function tampa(o: Bancada, z: number, fundo: number, y: number, l: number, a: number, x = 0): void {
  o.casco('preto', caixa(z + 0.004, fundo + 0.008, y, l + 0.005, 0.008, x), 9);
  for (const sx of [1, -1]) {
    o.bloco('preto', [x + sx * l * 0.55, y, z - fundo - 0.006], [0.028, 0.06, 0.014]);
    for (const dz of [0.012, fundo - 0.012]) o.bloco('preto', [x + sx * (l - 0.008), y - a * 1.35, z - dz], [0.034, 0.05, 0.036]);
  }
}

export function montarEquipamentos(o: Bancada, v: Bancada, f: FormaMoto, eq: Equipamentos, noGarfo: (y: number, x?: number) => V3, mesa: number): void {
  const { guidao: g, motor: m } = f;
  if (eq.bau !== 'sem' && f.bagageiro) montarBau(o, f.bagageiro, eq.bau);
  // Dos lados que viram: protetor de mão e farol auxiliar.
  const [, , frente] = noGarfo(g.alto);
  for (const s of [1, -1]) {
    if (eq.protecao === 'slider') {
      const [y, z] = [m.y + 0.17, m.z + 0.16];
      const x = Math.max(larguraEm(f, z, y), m.larg / 2);
      o.disco('metal', [s * (x + 0.01), y, z], 0.016, 0.05, 12).disco('preto', [s * (x + 0.06), y, z], 0.027, 0.07, 16).disco('cinza', [s * (x + 0.097), y, z], 0.018, 0.006, 12);
    } else if (eq.protecao === 'mata') {
      const l = m.larg / 2 + 0.14;
      o.cano('metal', [
        [s * 0.03, m.y + 0.3, m.z + 0.28], [s * l * 0.8, m.y + 0.25, m.z + 0.28], [s * l, m.y + 0.11, m.z + 0.25], [s * l * 0.88, m.y - 0.03, m.z + 0.22], [s * 0.07, m.y - 0.1, m.z + 0.17],
      ], 0.0125).disco('preto', [s * (l + 0.004), m.y + 0.11, m.z + 0.25], 0.024, 0.05, 14);
    }
    if (eq.mao === 'fechado') {
      v.casco('preto', [
        [g.z - 0.01, g.alto - 0.02, 0.006, 0.016, g.larg - 0.005], [g.z + 0.05, g.alto - 0.006, 0.014, 0.036, g.larg - 0.012],
        [g.z + 0.105, g.alto + 0.006, 0.045, 0.046, g.larg - 0.045], [g.z + 0.135, g.alto + 0.014, 0.062, 0.036, g.larg - 0.08],
      ], 3.5, s).casco('tinta', [[g.z + 0.125, g.alto + 0.012, 0.045, 0.014, g.larg - 0.07], [g.z + 0.142, g.alto + 0.015, 0.045, 0.014, g.larg - 0.085]], 3, s);
    } else if (eq.mao === 'aberto') {
      const e = (x: number, y: number, z: number): V3 => [s * (g.larg + x), g.alto + y, g.z + z];
      v.cano('metal', [e(0.006, 0, 0), e(0.008, 0.006, 0.07), e(-0.05, 0.012, 0.13), e(-0.18, 0.01, 0.11)], 0.0085)
        .casco('preto', [[g.z + 0.115, g.alto + 0.012, 0.05, 0.03, g.larg - 0.065], [g.z + 0.137, g.alto + 0.014, 0.055, 0.034, g.larg - 0.07]], 3.5, s);
    }
    if (eq.farol === 'milha') {
      const [, y, z] = noGarfo(mesa - 0.24);
      const x = s * (Math.max(f.tubo[1], f.pneus[0][0] / 2000 + 0.035) + 0.075);
      v.tubo('preto', [x * 0.55, y, z], [x, y, z + 0.03], 0.008)
        .casco('preto', [[z + 0.02, y, 0.024, 0.024, x], [z + 0.045, y, 0.04, 0.04, x], [z + 0.075, y, 0.043, 0.043, x]], 2)
        .bola('farol', [x, y, z + 0.074], [0.036, 0.036, 0.012]).desenhar('farol', (_u, _v, px, py) => [px, py]);
    }
    if (eq.bolha !== 'sem') v.tubo('preto', [s * 0.07, g.alto + 0.02, frente + 0.02], [s * 0.08, g.alto + 0.07, frente + 0.15], 0.006);
  }
  if (eq.farol === 'barra') {
    const [, y, z] = noGarfo(mesa - 0.24);
    v.bloco('preto', [0, y, z + 0.075], [0.3, 0.046, 0.04]).tubo('preto', [0, y, z], [0, y, z + 0.06], 0.012);
    for (let i = -3; i <= 3; i++) v.bloco('farol', [i * 0.04, y, z + 0.097], [0.032, 0.03, 0.006]);
  }
  if (eq.bolha !== 'sem') {
    const sobe = eq.bolha === 'alta' ? 0.15 : 0;
    v.casco('vidro', [
      [frente + 0.08 - sobe * 0.35, g.alto + 0.2 + sobe, 0.08, 0.008], [frente + 0.115 - sobe * 0.2, g.alto + 0.155 + sobe * 0.7, 0.118, 0.016],
      [frente + 0.17, g.alto + 0.07, 0.135, 0.02], [frente + 0.215, g.alto - 0.01, 0.115, 0.014],
    ], 3);
  }
}
