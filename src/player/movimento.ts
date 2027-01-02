import { PERSONAGEM as P } from '../config/ajustes';
import { diferencaAngulo, suavizar } from '../core/matematica';

/** Pedido do jogador neste passo da física. */
export interface ComandoAPe {
  /** Direita (+) e esquerda (-). */
  x: number;
  /** Frente (+) e trás (-). */
  y: number;
  correr: boolean;
  /** Verdadeiro só no passo em que o botão foi apertado. */
  pular: boolean;
  /** Verdadeiro só no passo em que o botão foi apertado: abaixa ou levanta. */
  agachar?: boolean;
  /** Para onde a câmera olha: a "frente" do jogador. */
  anguloCamera: number;
}

export interface EstadoMovimento {
  /** Para onde o corpo aponta. 0 = eixo +Z. */
  angulo: number;
  velocidade: number;
  velVertical: number;
  noChao: boolean;
  tempoNoAr: number;
  /** Tempo restante em que um aperto de pulo ainda vale. */
  puloPedido: number;
  /** O que ele pediu e como está: embaixo de algo baixo, continua agachado até ter espaço. */
  querAgachar: boolean;
  agachado: boolean;
}

export const estadoInicial = (angulo = 0): EstadoMovimento => ({
  angulo,
  velocidade: 0,
  velVertical: 0,
  noChao: false,
  // Começa "fora da tolerância" para não pular no ar ao nascer.
  tempoNoAr: P.toleranciaBeirada + 1,
  puloPedido: 0,
  querAgachar: false,
  agachado: false,
});

/**
 * Regras de andar, correr e pular, sem Three.js nem Rapier, para poder testar.
 * Altera `e` e devolve o deslocamento desejado neste passo. `cabeEmPe`: há altura livre para levantar.
 */
export function moverAPe(e: EstadoMovimento, c: ComandoAPe, dt: number, cabeEmPe = true): { x: number; y: number; z: number } {
  const forca = Math.min(1, Math.hypot(c.x, c.y));
  if (c.agachar) e.querAgachar = !e.querAgachar;
  // Pular ou correr também levanta.
  const levantou = e.querAgachar && (c.pular || (c.correr && forca > 0));
  if (levantou) e.querAgachar = false;
  e.agachado = e.querAgachar || (e.agachado && !cabeEmPe);
  const desejada = forca * (e.agachado ? P.velAgachado : c.correr ? P.velCorrer : P.velAndar);
  e.velocidade += (desejada - e.velocidade) * suavizar(e.noChao ? P.aceleracao : P.aceleracaoNoAr, dt);

  if (forca > 0) {
    const s = Math.sin(c.anguloCamera);
    const k = Math.cos(c.anguloCamera);
    // Frente da câmera = (s, k); direita da câmera = (-k, s).
    const alvo = Math.atan2(s * c.y - k * c.x, k * c.y + s * c.x);
    e.angulo += diferencaAngulo(e.angulo, alvo) * suavizar(e.noChao ? P.giro : P.giroNoAr, dt);
  }

  e.tempoNoAr = e.noChao ? 0 : e.tempoNoAr + dt;
  e.puloPedido = c.pular && !levantou && !e.agachado ? P.memoriaPulo : Math.max(0, e.puloPedido - dt);

  if (e.puloPedido > 0 && e.tempoNoAr <= P.toleranciaBeirada) {
    e.velVertical = P.impulsoPulo;
    e.puloPedido = 0;
    e.noChao = false;
    e.tempoNoAr = P.toleranciaBeirada + dt; // impede um segundo pulo no ar
  }
  // No chão não há gravidade: quem segura os pés é o "gruda no chão" do controlador.
  // Empurrar para baixo fazia o Rapier perder um passo de vez em quando (travadinha ao andar).
  e.velVertical = e.noChao ? 0 : Math.max(-P.quedaMaxima, e.velVertical - P.gravidade * dt);

  return {
    x: Math.sin(e.angulo) * e.velocidade * dt,
    y: e.velVertical * dt,
    z: Math.cos(e.angulo) * e.velocidade * dt,
  };
}
