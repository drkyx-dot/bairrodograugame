import { GRAU as G, MOTO as M, type FichaMoto } from '../config/ajustes';
import { limitar, suavizar } from '../core/matematica';
import { estercoMaximo, giroDaRoda } from './direcao';

export interface ComandoMoto {
  gas: number;
  freio: number;
  freioTraseiro: number;
  puxar: number;
  /** -1 esquerda, 1 direita. */
  guidao: number;
  umaMao: boolean;
  alternarEmPe: boolean;
}

export const SEM_COMANDO: ComandoMoto = {
  gas: 0, freio: 0, freioTraseiro: 0, puxar: 0, guidao: 0, umaMao: false, alternarEmPe: false,
};

export interface EstadoPilotagem {
  angulo: number;
  velocidade: number;
  /** Comando do guidão já suavizado, de -1 a 1. */
  guidao: number;
  /** Ângulo do guidão e da roda da frente no desenho (rad, positivo para a direita). */
  esterco: number;
  /** Inclinação lateral, só visual: a moto nunca cai de lado sozinha. */
  inclinacao: number;
}

const reduzir = (v: number, quanto: number): number => Math.sign(v) * Math.max(0, Math.abs(v) - quanto);

/** O guidão acompanha o comando: mais pesado depressa, e mais rápido para voltar do que para virar. */
function virarGuidao(e: EstadoPilotagem, alvo: number, dt: number): void {
  const voltando = Math.abs(alvo) < Math.abs(e.guidao) || alvo * e.guidao < 0;
  const rapidez = (voltando ? M.guidaoVolta : M.guidao) / (1 + Math.abs(e.velocidade) * M.guidaoPeso);
  e.guidao += (alvo - e.guidao) * suavizar(rapidez, dt);
}

/** Acelerar, frear e virar. Altera `e`. */
export function pilotar(
  e: EstadoPilotagem, c: ComandoMoto, moto: FichaMoto, frenteNoAr: boolean, noChao: boolean, dt: number,
  /** 1 no chão seco; menos na chuva. */
  aderencia = 1,
): void {
  virarGuidao(e, c.guidao, dt);

  const freio = (moto.freio ?? 1) * aderencia;
  if (noChao) {
    const gas = c.gas * moto.aceleracao * (1 - e.velocidade / moto.velMaxima) * (frenteNoAr ? M.gasNoGrau : 1);
    e.velocidade += (gas - e.velocidade * M.resistencia) * dt;
    if (c.freioTraseiro) e.velocidade = reduzir(e.velocidade, c.freioTraseiro * M.freioTraseiro * freio * dt);
    // A roda da frente só freia encostada no chão. Parado, o freio vira marcha a ré.
    if (c.freio && !frenteNoAr) {
      e.velocidade =
        e.velocidade > 0.2
          ? Math.max(0, e.velocidade - c.freio * M.freioDianteiro * freio * dt)
          : Math.max(-M.velRe, e.velocidade - c.freio * M.aceleracaoRe * dt);
    }
    if (!c.gas && !c.freio && Math.abs(e.velocidade) < 0.3) e.velocidade *= Math.exp(-6 * dt);
  }

  // O guidão vira a roda, e é a roda que muda o rumo: parada, a moto não gira.
  const limite = estercoMaximo(e.velocidade, aderencia);
  e.esterco = e.guidao * Math.max(limite, M.estercoDesenho);
  const giro =
    giroDaRoda(e.velocidade, e.guidao * limite) *
    (frenteNoAr ? M.curvaNoGrau : 1) * (c.umaMao ? G.curvaUmaMao : 1) * (noChao ? 1 : M.curvaVoando);
  e.angulo -= giro * dt;
  if (noChao) e.velocidade = reduzir(e.velocidade, Math.abs(giro * e.velocidade) * M.arrastoCurva * dt);

  const alvo = limitar(
    Math.atan((giro * e.velocidade) / 9.8) * M.inclinacaoFator, -M.inclinacaoMaxima, M.inclinacaoMaxima,
  );
  e.inclinacao += (alvo - e.inclinacao) * suavizar(M.suavidadeInclinacao, dt);
}
