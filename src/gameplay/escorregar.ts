import { ESCORREGAR as E } from '../config/escorregar';

export interface SituacaoDaPista {
  /** 0 seco, 1 encharcado. */
  molhado: number;
  velocidade: number;
  /** -1 a 1. */
  guidao: number;
  /** Freio traseiro, de 0 a 1. */
  freio: number;
  /** Roda da frente no chão e moto sem voar. */
  noChao: boolean;
}

/** Quanto a moto está perto de escapar na chuva. Sem tela. */
export class Escorregao {
  /** 0 firme, 1 caiu. */
  risco = 0;
  private avisou = false;

  passo(s: SituacaoDaPista, dt: number): 'avisa' | 'caiu' | null {
    if (s.molhado < E.molhado || !s.noChao) {
      this.zerar();
      return null;
    }
    const v = Math.abs(s.velocidade);
    const virado = Math.abs(s.guidao);
    let sobe = Math.max(0, v - E.velReta) * E.porReta;
    if (virado > E.guidao) sobe += Math.max(0, v - E.velCurva) * E.porCurva * virado;
    if (s.freio > 0.5 && v > E.velFreio) sobe += 1 / (virado > E.guidao ? E.freioCurva : E.freioReto);
    this.risco = sobe > 0 ? this.risco + sobe * s.molhado * dt : Math.max(0, this.risco - E.alivia * dt);
    if (this.risco >= 1) {
      this.zerar();
      return 'caiu';
    }
    if (this.risco < E.avisa * 0.5) this.avisou = false;
    if (this.risco < E.avisa || this.avisou) return null;
    this.avisou = true;
    return 'avisa';
  }

  zerar(): void {
    this.risco = 0;
    this.avisou = false;
  }
}
