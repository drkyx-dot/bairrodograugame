import { CRIMES, DELEGACIA, POLICIA as P, type TipoCrime } from '../config/policia';
import { diferencaAngulo } from '../core/matematica';
import type { Solidos } from '../world/solidos';

export type EventoPolicia =
  | { tipo: 'notou' }
  | { tipo: 'subiu'; nivel: number }
  | { tipo: 'despistou' }
  | { tipo: 'preso'; nivel: number; crimes: readonly TipoCrime[] };

export interface Situacao {
  /** Alguma polícia enxerga o jogador agora. */
  visto: boolean;
  /** Está pilotando moto sem capacete. */
  semCapacete: boolean;
  /** Distância do policial mais próximo em perseguição. */
  distancia: number;
  velocidade: number;
}

/** Estrelas de procurado, de 0 (tranquilo) a 6. */
export class Procurado {
  nivel = 0;
  /** Tempo fora da vista da polícia. */
  escondido = 0;
  /** O que ele fez nesta ocorrência. */
  crimes: TipoCrime[] = [];
  private notando = 0;
  private prendendo = 0;
  private fugindo = 0;
  private tregua = 0;

  /** Um crime chegou à polícia: as estrelas dependem da gravidade, e reincidir soma mais uma. */
  denunciar(crime: TipoCrime): void {
    this.nivel = Math.min(P.maximo, Math.max(CRIMES[crime].estrelas, this.nivel + 1));
    if (!this.crimes.includes(crime)) this.crimes.push(crime);
    this.escondido = this.prendendo = this.fugindo = 0;
  }

  /** De 0 a 1: quanto falta para despistar (1 = despistou). */
  get fuga(): number {
    return this.nivel === 0 ? 0 : Math.min(1, this.escondido / (P.despistar[this.nivel] ?? 1));
  }

  /** De 0 a 1: quanto falta para ser preso. */
  get prisao(): number {
    return this.prendendo / P.prenderTempo;
  }

  passo(s: Situacao, dt: number): EventoPolicia | null {
    this.tregua -= dt;
    if (this.nivel === 0) {
      // Fora de uma ocorrência, a polícia só implica com quem pilota sem capacete.
      this.notando = s.visto && s.semCapacete && this.tregua <= 0 ? this.notando + dt : 0;
      if (this.notando < P.tempoNotar) return null;
      this.notando = 0;
      this.denunciar('semCapacete');
      return { tipo: 'notou' };
    }

    this.escondido = s.visto ? 0 : this.escondido + dt;
    if (this.escondido >= (P.despistar[this.nivel] ?? 0)) {
      this.encerrar();
      return { tipo: 'despistou' };
    }
    const cercado = s.distancia < P.prenderDistancia && s.velocidade < P.prenderVelocidade;
    this.prendendo = cercado ? this.prendendo + dt : Math.max(0, this.prendendo - dt * 2);
    if (this.prendendo >= P.prenderTempo) {
      const { nivel, crimes } = this;
      this.encerrar();
      return { tipo: 'preso', nivel, crimes };
    }
    // Fugir na cara da polícia piora a situação.
    if (s.visto && s.velocidade > P.velFuga) this.fugindo += dt;
    if (this.fugindo >= (P.subirFugindo[this.nivel] ?? Infinity)) {
      this.fugindo = 0;
      this.nivel++;
      return { tipo: 'subiu', nivel: this.nivel };
    }
    return null;
  }

  encerrar(): void {
    this.nivel = 0;
    this.crimes = [];
    this.escondido = this.prendendo = this.notando = this.fugindo = 0;
    this.tregua = P.tregua;
  }
}

export interface Boletim {
  nivel: number;
  linhas: { nome: string; valor: number }[];
  total: number;
  /** O que deu para cobrar: a conta nunca fica negativa. */
  pago: number;
  apreendido: string | null;
}

/** Conta a pagar na delegacia: cada crime, a fuga, a falta de CNH e as multas de radar que ele não pagou. */
export function fazerBoletim(
  crimes: readonly TipoCrime[], nivel: number, temCnh: boolean, dinheiro: number, apreendido: string | null, multas = 0,
  /** Para tirar a própria moto do pátio, se ela foi apreendida na blitz. */
  patio = 0,
): Boletim {
  const linhas = crimes.map((c) => ({ nome: CRIMES[c].nome as string, valor: CRIMES[c].multa as number }));
  if (nivel > 0) linhas.push({ nome: `Fuga com ${nivel} ${nivel === 1 ? 'estrela' : 'estrelas'}`, valor: DELEGACIA.multaFuga * nivel * nivel });
  if (!temCnh) linhas.push({ nome: 'Dirigir sem CNH', valor: DELEGACIA.multaSemCnh });
  if (multas) linhas.push({ nome: 'Multas atrasadas', valor: multas });
  if (patio) linhas.push({ nome: 'Liberar a moto do pátio', valor: patio });
  const total = linhas.reduce((s, l) => s + l.valor, 0);
  return { nivel, linhas, total, pago: Math.min(dinheiro, total), apreendido };
}

/** O policial em `p` enxerga o ponto `alvo`? Precisa estar perto, na frente dele e sem parede no meio. */
export function enxerga(
  p: { x: number; z: number; angulo: number }, alvo: { x: number; z: number }, solidos: Solidos, emAlerta: boolean,
): boolean {
  const dx = alvo.x - p.x;
  const dz = alvo.z - p.z;
  const d = Math.hypot(dx, dz);
  if (d > P.visao * (emAlerta ? 1.4 : 1)) return false;
  const deFrente = Math.abs(diferencaAngulo(p.angulo, Math.atan2(dx, dz))) < P.visaoAngulo * (emAlerta ? 1.5 : 1);
  return (deFrente || d < P.visaoPerto) && solidos.linhaLivre(p.x, p.z, alvo.x, alvo.z, true);
}
