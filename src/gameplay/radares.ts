import { RADAR as R, RADARES, type FichaRadar } from '../config/radares';
import { MOTIVOS_DA_BLITZ, NOME_DA_BLITZ } from './revista';
import { TRACADO } from '../world/relevo';

export interface Multa {
  onde: string;
  velocidade: number;
  limite: number;
  valor: number;
  /** "21:35" */
  hora: string;
  /** Só nas da blitz: por que foi multado. Nelas não há velocidade. */
  motivo?: string;
}

export interface Radar extends FichaRadar {
  x: number;
  z: number;
  angulo: number;
}

/** Os radares com o lugar já resolvido. */
export function listarRadares(): Radar[] {
  return RADARES.map((r) => {
    if ('x' in r.lugar) return { ...r, ...r.lugar };
    const i = Math.floor(r.lugar.trecho * (TRACADO.length - 2));
    const [a, b] = [TRACADO[i]!, TRACADO[i + 1]!];
    return { ...r, x: a.x, z: a.z, angulo: Math.atan2(b.x - a.x, b.z - a.z) };
  });
}

/** Valor para quem passou a `velocidade` km/h onde o limite é `limite`; 0 se não há multa. */
export function valorDaMulta(velocidade: number, limite: number): number {
  if (velocidade <= limite + R.tolerancia) return 0;
  return R.faixas.find(([ate]) => velocidade / limite - 1 <= ate)![1];
}

/** Vê quem cruza a linha de cada radar. Sem tela. */
export class Radares {
  readonly lista = listarRadares();
  private readonly espera = new Map<string, number>();
  private antes: { x: number; z: number } | null = null;

  /** `velocidade` em m/s. Devolve o radar que fotografou e a multa. */
  passo(dt: number, eu: { x: number; z: number; velocidade: number; dirigindo: boolean }, hora: string): { radar: Radar; multa: Multa } | null {
    const antes = this.antes;
    this.antes = { x: eu.x, z: eu.z };
    for (const [id, t] of this.espera) this.espera.set(id, t - dt);
    // Mais que isto em um passo só é teletransporte.
    if (!antes || !eu.dirigindo || Math.hypot(eu.x - antes.x, eu.z - antes.z) > 5) return null;
    for (const r of this.lista) {
      if ((this.espera.get(r.id) ?? 0) > 0) continue;
      const [s, k] = [Math.sin(r.angulo), Math.cos(r.angulo)];
      const ao = (p: { x: number; z: number }): number => (p.x - r.x) * s + (p.z - r.z) * k;
      if (ao(antes) < 0 === ao(eu) < 0 || Math.abs((eu.x - r.x) * k - (eu.z - r.z) * s) > r.meia + 1) continue;
      const velocidade = Math.round(eu.velocidade * 3.6);
      const valor = valorDaMulta(velocidade, r.limite);
      if (!valor) continue;
      this.espera.set(r.id, R.espera);
      return { radar: r, multa: { onde: r.nome, velocidade, limite: r.limite, valor, hora } };
    }
    return null;
  }
}

export const totalDasMultas = (m: readonly Multa[]): number => m.reduce((s, x) => s + x.valor, 0);

/** Lê as multas do save, jogando fora o que não fizer sentido. */
export function lerMultas(bruto: unknown): Multa[] {
  if (!Array.isArray(bruto)) return [];
  const numero = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? Math.min(1e5, Math.max(0, Math.floor(v))) : 0);
  return bruto.flatMap((m: Partial<Record<keyof Multa, unknown>> | null): Multa[] => {
    const onde = RADARES.find((r) => r.nome === m?.onde)?.nome;
    const valor = numero(m?.valor);
    if (!valor) return [];
    const hora = typeof m?.hora === 'string' && /^\d\d:\d\d$/.test(m.hora) ? m.hora : '00:00';
    const motivo = MOTIVOS_DA_BLITZ.find((t) => t === m?.motivo);
    if (m?.onde === NOME_DA_BLITZ && motivo) return [{ onde: NOME_DA_BLITZ, velocidade: 0, limite: 0, valor, hora, motivo }];
    if (!onde) return [];
    return [{ onde, velocidade: numero(m?.velocidade), limite: numero(m?.limite), valor, hora }];
  }).slice(-R.maximo);
}
