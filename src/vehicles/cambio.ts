import { CAMBIO as K, type Motor } from '../config/ajustes';
import { limitar, suavizar } from '../core/matematica';

/** Câmbio automático, só para o som e o painel: escolhe a marcha e o giro pela velocidade. */
export class Cambio {
  marcha = 1;
  /** Giro do motor: perto de 0 em marcha lenta, 1 no corte. */
  giro: number = K.lenta;
  /** Tempo restante da troca: o som corta por um instante. */
  trocando = 0;

  passo(velocidade: number, velMaxima: number, motor: Motor, gas: number, dt: number): void {
    const v = Math.abs(velocidade);
    this.trocando = Math.max(0, this.trocando - dt);
    this.marcha = Math.min(this.marcha, motor.marchas);
    const topo = (m: number): number => velMaxima * (m / motor.marchas) ** K.escada;
    // Com o acelerador no fundo, estica mais cada marcha.
    const subir = K.trocaLeve + (K.trocaForte - K.trocaLeve) * gas;
    if (this.trocando === 0) {
      let nova = this.marcha;
      if (nova < motor.marchas && v / topo(nova) > subir) nova++;
      else if (nova > 1 && v / topo(nova) < K.reduz) nova--;
      if (nova !== this.marcha) {
        this.marcha = nova;
        this.trocando = K.tempoTroca;
      }
    }
    // Quase parado, a embreagem patina: o acelerador sobe o giro sozinho.
    const embreagem = limitar(1 - v / K.velEmbreagem, 0, 1);
    const alvo = Math.max(K.lenta + gas * K.patina * embreagem, K.lenta + (1 - K.lenta) * limitar(v / topo(this.marcha), 0, 1));
    this.giro += (alvo - this.giro) * suavizar(K.inercia, dt);
  }
}
