import { AVENIDA as A, ESTRADA as E, FAVELA as F, FIM, ROTATORIA } from '../config/mundo';
import { limitar, misturar } from '../core/matematica';

/**
 * A serra ao norte do bairro: traçado da estrada e altura do terreno. Só números.
 * Física, desenho e trânsito usam os mesmos triângulos, então ninguém flutua nem afunda.
 */
export const suave = (a: number, b: number, x: number): number => {
  const t = limitar((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export interface PontoEstrada {
  x: number;
  z: number;
  y: number;
  /** Direção do trajeto (ângulo do jogo: 0 = +Z). */
  angulo: number;
  /** Distância desde o começo. */
  s: number;
}

function catmull(p: readonly number[], t: number): number {
  const [a, b, c, d] = p as [number, number, number, number];
  return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
}

function tracar(): PontoEstrada[] {
  const p = E.pontos;
  const lista: PontoEstrada[] = [];
  let s = 0;
  for (let i = 0; i < p.length - 1; i++) {
    const quatro = [p[Math.max(0, i - 1)]!, p[i]!, p[i + 1]!, p[Math.min(p.length - 1, i + 2)]!];
    const partes = 16;
    for (let k = i === 0 ? 0 : 1; k <= partes; k++) {
      const [x, z, y] = [0, 1, 2].map((e) => catmull(quatro.map((q) => q[e]!), k / partes)) as [number, number, number];
      const antes = lista.at(-1);
      if (antes) s += Math.hypot(x - antes.x, z - antes.z);
      lista.push({ x, z, y: Math.max(0, y), angulo: 0, s });
    }
  }
  lista.forEach((q, i) => {
    const a = lista[Math.max(0, i - 1)]!;
    const b = lista[Math.min(lista.length - 1, i + 1)]!;
    q.angulo = Math.atan2(b.x - a.x, b.z - a.z);
  });
  return lista;
}

/** Meio da estrada, do portão da avenida até a rotatória, com pontos a cada 2 a 3 metros. */
export const TRACADO: readonly PontoEstrada[] = tracar();
export const FIM_ESTRADA = TRACADO.at(-1)!;

/** Distância até o meio da estrada (ou da ligação com o portão) e altura dela ali. */
export function pertoDaEstrada(x: number, z: number): { distancia: number; y: number } {
  // Primeiro, um ponto a cada oito: dá um limite para pular quase todos os trechos na conta exata.
  let limite = Infinity;
  for (let i = 0; i < TRACADO.length; i += 8) {
    const p = TRACADO[i]!;
    limite = Math.min(limite, (p.x - x) ** 2 + (p.z - z) ** 2);
  }
  let distancia = Math.sqrt(limite) + 0.001;
  let y = 0;
  for (let i = 0; i < TRACADO.length - 1; i++) {
    const a = TRACADO[i]!;
    const b = TRACADO[i + 1]!;
    if ((a.x - x) ** 2 + (a.z - z) ** 2 > (distancia + b.s - a.s) ** 2) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const t = limitar(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    const d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
    if (d < distancia) {
      distancia = d;
      y = misturar(a.y, b.y, t);
    }
  }
  // Reta da rotatória até o portão, e o círculo dela: tudo no nível da rua.
  const f = FIM_ESTRADA;
  const reta = Math.hypot(x - f.x, Math.max(0, f.z - z));
  if (reta < distancia) [distancia, y] = [reta, 0];
  const roda = Math.max(0, Math.hypot(x - f.x, z - f.z) - ROTATORIA.fora + E.meiaPista);
  return roda < distancia ? { distancia: roda, y: 0 } : { distancia, y };
}

const onda = (x: number, z: number): number =>
  Math.sin(x * 0.031 + 1.3) * Math.cos(z * 0.027) * 0.6 + Math.sin(x * 0.083 + z * 0.061) * 0.4;

/** Quanto se está fora da parte plana do mundo (0 dentro dela). */
const paraFora = (x: number, z: number): number => Math.max(-6.3 - x, x - A.calcadaFim, -6.3 - z, z - FIM - 6, 0);

const FUNDO = F.x0 - F.fileiras * (F.casa + F.viela) + F.viela - F.mirante;

/** Encosta em que a favela sobe: acompanha os degraus dela e continua para trás. */
function encosta(x: number, z: number): number {
  const passo = F.casa + F.viela;
  const lado = Math.max(F.z0 - z, z - F.z1, 0);
  const subida = Math.max(0, (F.x0 - 10 - x) / passo) * F.degrau;
  // Sempre um pouco abaixo dos degraus e do mirante; o morro só volta a subir bem atrás dele.
  const teto = F.fileiras * F.degrau - 0.9;
  return (Math.min(subida, teto) + Math.max(0, FUNDO - 14 - x) * 0.12) * (1 - suave(8, 75, lado));
}
/** 1 em volta da favela, onde o terreno não pode ondular, e 0 longe dela. */
const juntoDoMorro = (x: number, z: number): number =>
  x > 0 ? 0 : (1 - suave(8, 70, Math.max(F.z0 - z, z - F.z1, 0))) * (1 - suave(12, 90, FUNDO - x));

/** Altura do terreno, sem estrada. Junto do bairro é plano; ao sul acaba no mar. */
export function alturaTerreno(x: number, z: number): number {
  const d = paraFora(x, z);
  const morros = (onda(x, z) + 0.55) * misturar(5, E.alturaMorros, suave(-8, -70, z)) * suave(10, 90, d) * (1 - juntoDoMorro(x, z));
  const praia = 1 - suave(FIM - 60, FIM + 10, z);
  return -0.03 + (morros + encosta(x, z)) * praia - (1 - praia) * suave(FIM + 14, FIM + 74, z) * 4;
}

function alturaSerra(x: number, z: number): number {
  const e = pertoDaEstrada(x, z);
  const t = suave(E.acostamento, E.morro, e.distancia);
  // Encostado no bairro, tudo volta para o nível da rua.
  return misturar(e.y, Math.max(0, alturaTerreno(x, z)), t) * suave(-9, -24, z);
}

export const COLUNAS = Math.round((E.x1 - E.x0) / E.celula);
export const LINHAS = Math.round((-6 - E.z0) / E.celula);
let alturas: Float32Array | null = null;

/** Alturas nos cantos dos quadrados: linha por linha (Z), coluna por coluna (X). */
export function alturasDaSerra(): Float32Array {
  if (alturas) return alturas;
  alturas = new Float32Array((COLUNAS + 1) * (LINHAS + 1));
  for (let j = 0; j <= LINHAS; j++) {
    for (let i = 0; i <= COLUNAS; i++) {
      alturas[j * (COLUNAS + 1) + i] = alturaSerra(E.x0 + i * E.celula, E.z0 + j * E.celula);
    }
  }
  return alturas;
}

/** Está na área da serra em que se pode andar? */
export const naSerra = (x: number, z: number): boolean => z < -6 && z > E.z0 && x > E.x0 && x < E.x1;

/** Altura exata do chão da serra: a do triângulo embaixo do ponto. */
export function alturaNaSerra(x: number, z: number): number {
  const a = alturasDaSerra();
  const u = limitar((x - E.x0) / E.celula, 0, COLUNAS - 1e-4);
  const v = limitar((z - E.z0) / E.celula, 0, LINHAS - 1e-4);
  const i = Math.floor(u);
  const j = Math.floor(v);
  const fx = u - i;
  const fz = v - j;
  const n = COLUNAS + 1;
  const h00 = a[j * n + i]!;
  const h10 = a[j * n + i + 1]!;
  const h01 = a[(j + 1) * n + i]!;
  const h11 = a[(j + 1) * n + i + 1]!;
  // Cada quadrado é cortado na diagonal de (1,0) a (0,1).
  return fx + fz <= 1 ? h00 + (h10 - h00) * fx + (h01 - h00) * fz : h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}

/** Triângulos do terreno para a física, no mesmo corte de `alturaNaSerra`. */
export function trianguloSerra(): { vertices: Float32Array; indices: Uint32Array } {
  const a = alturasDaSerra();
  const n = COLUNAS + 1;
  const vertices = new Float32Array(a.length * 3);
  for (let k = 0; k < a.length; k++) {
    vertices.set([E.x0 + (k % n) * E.celula, a[k]!, E.z0 + Math.floor(k / n) * E.celula], k * 3);
  }
  const indices: number[] = [];
  for (let j = 0; j < LINHAS; j++) for (let i = 0; i < COLUNAS; i++) indices.push(...cantos(i, j));
  return { vertices, indices: new Uint32Array(indices) };
}

/** Os dois triângulos de um quadrado, virados para cima. */
export function cantos(i: number, j: number): [number, number, number, number, number, number] {
  const n = COLUNAS + 1;
  const p = j * n + i;
  return [p, p + n, p + 1, p + 1, p + n, p + n + 1];
}
