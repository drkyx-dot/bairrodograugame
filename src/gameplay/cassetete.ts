import { CASSETETE as K } from '../config/policia';
import { diferencaAngulo, limitar } from '../core/matematica';
import type { BracoDoCassetete } from '../world/vida-tipos';

interface Andando {
  x: number;
  z: number;
  angulo: number;
  /** m/s */
  v: number;
}

const suave = (k: number): number => {
  const c = limitar(k, 0, 1);
  return c * c * (3 - 2 * c);
};

/** O cassetete na mão direita de um policial de moto: espera, braço erguido e golpe. Sem tela nem física. */
export class Cassetete {
  /** Golpe em andamento: há quanto tempo, e se já desceu. */
  golpe: { t: number; bateu: boolean } | null = null;
  /** Há quanto tempo tenta emparelhar (s). */
  private investida = 0;
  private espera = 1.5;

  /** Pode chegar perto para bater? */
  get pronto(): boolean {
    return this.espera <= 0;
  }

  /** `liberado`: o jogador pode levar um golpe agora (não está caído, de carro nem parado). */
  passo(dt: number, eu: Andando, alvo: Andando, nivel: number, liberado: boolean): 'ergueu' | 'acertou' | 'errou' | null {
    this.espera -= dt;
    const [dx, dz] = [alvo.x - eu.x, alvo.z - eu.z];
    const [s, k] = [Math.sin(eu.angulo), Math.cos(eu.angulo)];
    const d = Math.hypot(dx, dz);
    // O jogador precisa estar do lado do braço: +X é a esquerda, então a direita dá negativo.
    const naDireita = dx * k - dz * s < 0;
    const g = this.golpe;
    if (!g) {
      const junto = d < K.ergue && naDireita && Math.abs(alvo.v - eu.v) < K.diferenca && Math.abs(diferencaAngulo(eu.angulo, alvo.angulo)) < 1;
      if (!liberado || this.espera > 0 || !junto) return null;
      this.golpe = { t: 0, bateu: false };
      return 'ergueu';
    }
    g.t += dt;
    if (g.t >= K.aviso + K.golpe) {
      this.golpe = null;
      return null;
    }
    if (g.bateu || g.t < K.aviso + K.impacto) return null;
    g.bateu = true;
    this.investida = 0;
    this.espera = K.espera[nivel] ?? 9;
    return liberado && naDireita && d < K.acerta ? 'acertou' : 'errou';
  }

  /** Chame enquanto ele tenta emparelhar: se demorar demais, recua e tenta mais tarde. */
  tentar(dt: number): void {
    this.investida += dt;
    if (this.investida > K.investida && !this.golpe) this.cancelar(K.desiste);
  }

  /** Para o desenho: quanto o braço está em cada posição (0 a 1). O que sobra é o cassetete só empunhado. */
  get braco(): BracoDoCassetete {
    if (!this.golpe) return { erguido: 0, meio: 0, batendo: 0 };
    const { t } = this.golpe;
    if (t < K.aviso) return { erguido: suave(t / (K.aviso * 0.55)), meio: 0, batendo: 0 };
    const desce = limitar((t - K.aviso) / K.impacto, 0, 1);
    if (desce < 0.5) return { erguido: 1 - desce * 2, meio: desce * 2, batendo: 0 };
    if (desce < 1) return { erguido: 0, meio: 2 - desce * 2, batendo: desce * 2 - 1 };
    return { erguido: 0, meio: 0, batendo: 1 - suave((t - K.aviso - K.golpe * 0.5) / (K.golpe * 0.5)) };
  }

  cancelar(espera = 0): void {
    this.golpe = null;
    this.investida = 0;
    this.espera = Math.max(this.espera, espera);
  }
}
