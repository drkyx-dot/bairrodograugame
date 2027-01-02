import { CASSETETE as K } from '../config/policia';
import { diferencaAngulo, limitar } from '../core/matematica';

interface Andando {
  x: number;
  z: number;
  angulo: number;
  /** m/s */
  v: number;
}

/** O cassetete de um policial de moto: espera, braço erguido e golpe. Sem tela nem física. */
export class Cassetete {
  /** Golpe em andamento: de que lado (1 = esquerda dele, +X) e há quanto tempo. */
  golpe: { lado: 1 | -1; t: number; bateu: boolean } | null = null;
  /** Lado do último golpe. */
  lado: 1 | -1 = 1;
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
    const perto = (d: number): boolean => Math.hypot(dx, dz) < d;
    const g = this.golpe;
    if (!g) {
      const junto = perto(K.ergue) && Math.abs(alvo.v - eu.v) < K.diferenca && Math.abs(diferencaAngulo(eu.angulo, alvo.angulo)) < 1;
      if (!liberado || this.espera > 0 || !junto) return null;
      this.lado = dx * k - dz * s >= 0 ? 1 : -1;
      this.golpe = { lado: this.lado, t: 0, bateu: false };
      return 'ergueu';
    }
    g.t += dt;
    if (g.t >= K.aviso + K.golpe) {
      this.golpe = null;
      return null;
    }
    if (g.bateu || g.t < K.aviso + K.impacto) return null;
    g.bateu = true;
    this.espera = K.espera[nivel] ?? 9;
    return liberado && perto(K.acerta) ? 'acertou' : 'errou';
  }

  /** Para o desenho: quanto o braço está erguido e quanto já desceu (0 a 1). Null com as mãos no guidão. */
  get braco(): { lado: 1 | -1; erguido: number; batendo: number } | null {
    if (!this.golpe) return null;
    const { lado, t } = this.golpe;
    const suave = (k: number): number => { const c = limitar(k, 0, 1); return c * c * (3 - 2 * c); };
    const desceu = suave((t - K.aviso) / K.impacto);
    const volta = 1 - suave((t - K.aviso - K.golpe * 0.5) / (K.golpe * 0.5));
    return { lado, erguido: suave(t / (K.aviso * 0.55)) * (1 - desceu), batendo: desceu * volta };
  }

  cancelar(espera = 0): void {
    this.golpe = null;
    this.espera = Math.max(this.espera, espera);
  }
}
