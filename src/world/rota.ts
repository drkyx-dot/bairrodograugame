import { AVENIDA as A, ROTATORIA } from '../config/mundo';
import { TRAFEGO as T } from '../config/vida';
import { misturar, misturarAngulo } from '../core/matematica';
import { suave, TRACADO } from './relevo';
import type { Ponto2 } from './trafego';

/** Distância entre os pontos guardados (m). */
const ENTRE = 1.5;

/**
 * Volta completa pela avenida e pela estrada: vai por uma mão, contorna a rotatória e volta pela
 * outra. É uma linha fechada que nunca se cruza, então quem anda nela só precisa cuidar do da frente.
 */
function tracar(): { pontos: Ponto2[]; comprimento: number } {
  // Meio da pista, do sul da avenida até o fim da estrada.
  const eixo: { x: number; z: number; angulo: number }[] = [];
  for (let z = A.rotatoriaZ; z > 0; z -= 3) eixo.push({ x: A.centro, z, angulo: Math.PI });
  for (const p of TRACADO) eixo.push({ x: p.x, z: p.z, angulo: p.angulo });
  const s = [0];
  for (let i = 1; i < eixo.length; i++) s.push(s[i - 1]! + Math.hypot(eixo[i]!.x - eixo[i - 1]!.x, eixo[i]!.z - eixo[i - 1]!.z));
  const total = s.at(-1)!;
  const bruto: { x: number; z: number }[] = [];
  const mao = (lado: 1 | -1): { x: number; z: number }[] =>
    eixo.map((p, i) => {
      const ponta = Math.min(s[i]!, total - s[i]!);
      const fora = misturar(ROTATORIA.faixa, T.faixa + 0.3, suave(0, 22, ponta)) * lado;
      // Direita de quem segue o ângulo: (-cos, sin).
      return { x: p.x - Math.cos(p.angulo) * fora, z: p.z + Math.sin(p.angulo) * fora };
    });
  const meiaVolta = (c: { x: number; z: number; angulo: number }): { x: number; z: number }[] =>
    Array.from({ length: 11 }, (_, k) => {
      // Da direita para a esquerda, passando pela frente.
      const a = c.angulo - Math.PI / 2 + ((k + 1) / 12) * Math.PI;
      return { x: c.x + Math.sin(a) * ROTATORIA.faixa, z: c.z + Math.cos(a) * ROTATORIA.faixa };
    });
  const fim = eixo.at(-1)!;
  const comeco = eixo[0]!;
  bruto.push(...mao(1), ...meiaVolta(fim), ...mao(-1).reverse(), ...meiaVolta({ ...comeco, angulo: comeco.angulo + Math.PI }));

  // Pontos a distâncias iguais, para achar qualquer posição com uma divisão.
  const cheio = [...bruto, bruto[0]!];
  let comprimento = 0;
  for (let i = 1; i < cheio.length; i++) comprimento += Math.hypot(cheio[i]!.x - cheio[i - 1]!.x, cheio[i]!.z - cheio[i - 1]!.z);
  const n = Math.round(comprimento / ENTRE);
  const pontos: Ponto2[] = [];
  let i = 1;
  let andado = 0;
  for (let k = 0; k < n; k++) {
    const alvo = (k / n) * comprimento;
    let d = Math.hypot(cheio[i]!.x - cheio[i - 1]!.x, cheio[i]!.z - cheio[i - 1]!.z);
    while (andado + d < alvo && i < cheio.length - 1) {
      andado += d;
      i++;
      d = Math.hypot(cheio[i]!.x - cheio[i - 1]!.x, cheio[i]!.z - cheio[i - 1]!.z);
    }
    const t = d ? (alvo - andado) / d : 0;
    pontos.push({ x: misturar(cheio[i - 1]!.x, cheio[i]!.x, t), z: misturar(cheio[i - 1]!.z, cheio[i]!.z, t), angulo: 0 });
  }
  pontos.forEach((p, k) => {
    const a = pontos[(k + n - 1) % n]!;
    const b = pontos[(k + 1) % n]!;
    p.angulo = Math.atan2(b.x - a.x, b.z - a.z);
  });
  return { pontos, comprimento };
}

let pronta: ReturnType<typeof tracar> | null = null;
export const rota = (): ReturnType<typeof tracar> => (pronta ??= tracar());

/** Coloca em `p` a posição a `s` metros do começo da volta. */
export function naRota(s: number, p: Ponto2): Ponto2 {
  const { pontos, comprimento } = rota();
  const n = pontos.length;
  const u = ((((s % comprimento) + comprimento) % comprimento) / comprimento) * n;
  const k = Math.floor(u) % n;
  const a = pontos[k]!;
  const b = pontos[(k + 1) % n]!;
  const t = u - Math.floor(u);
  p.x = misturar(a.x, b.x, t);
  p.z = misturar(a.z, b.z, t);
  p.angulo = misturarAngulo(a.angulo, b.angulo, t);
  return p;
}

/** Quanto falta de `de` até `ate`, andando para a frente. */
export function aFrente(de: number, ate: number): number {
  const { comprimento } = rota();
  return (((ate - de) % comprimento) + comprimento) % comprimento;
}

/** Curva fechada pede velocidade menor: raio aproximado a partir de `s`. */
export function velocidadeNaCurva(s: number, p: Ponto2): number {
  const a = naRota(s, p).angulo;
  const b = naRota(s + 6, p).angulo;
  const giro = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / 6;
  return Math.sqrt(3.2 / Math.max(giro, 0.004));
}
