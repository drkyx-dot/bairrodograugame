import type { DanoCarro } from '../gameplay/dano';

/** Formatos trocados entre trânsito, polícia, física e desenho. Coordenadas do mundo, em metros. */

/** Algo que se move ou atrapalha na rua. */
export interface Movel {
  x: number;
  z: number;
  /** Velocidade no chão (m/s). */
  vx: number;
  vz: number;
  /** Raio aproximado. Veículos compridos entram como dois círculos, frente e traseira. */
  raio: number;
  tipo: 'pessoa' | 'veiculo';
}

/** Tudo que o desenho precisa saber de um carro neste quadro. */
export interface PoseCarro {
  /** Meio do carro, com y = 0 no chão. A frente é (sin angulo, cos angulo). */
  x: number;
  y: number;
  z: number;
  angulo: number;
  /** Inclinação do chão: positiva subindo (rad). */
  ladeira: number;
  /** Inclinação lateral da carroceria nas curvas e mergulho nas freadas (rad). */
  rolagem: number;
  arfagem: number;
  /** Quanto as rodas já giraram e quanto as da frente estão viradas (rad; positivo = para +X local). */
  rodas: number;
  esterco: number;
  /** Índice em CARROS (config/carros.ts). */
  tipo: number;
  cor: string;
  freando: boolean;
  /** Mostra uma pessoa ao volante. */
  motorista: boolean;
  /** Giroflex piscando (só viaturas). */
  sirene: boolean;
  /** Amassados e peças perdidas. Sem isto, o carro está inteiro. */
  dano?: DanoCarro | null;
}

/** Quanto o braço do cassetete está em cada posição, de 0 a 1. Tudo em 0: só empunhado. */
export interface BracoDoCassetete {
  erguido: number;
  meio: number;
  batendo: number;
}

/** Uma moto do trânsito ou da polícia, com quem a pilota. */
export interface PoseMotoNpc {
  x: number;
  y: number;
  z: number;
  angulo: number;
  /** Inclinação do chão: positiva subindo (rad). */
  ladeira: number;
  /** Inclinação nas curvas, com o mesmo sinal da moto do jogador. */
  rolagem: number;
  rodas: number;
  /** Guidão e roda da frente (rad, positivo para a direita). */
  esterco: number;
  cor: string;
  camisa: string;
  /** 'ninguem': estacionada. */
  piloto: 'civil' | 'policial' | 'ninguem';
  sirene: boolean;
  /** Empinada do bonde (rad), somada à inclinação do chão. */
  grau?: number;
  /** Braço do cassetete, na mão do policial que está perseguindo; null = guardado na moto. */
  golpe?: BracoDoCassetete | null;
}

/** O carro do baile: parado com o som, ou indo embora. */
export interface CarroDeSom {
  x: number;
  z: number;
  angulo: number;
  tipo: number;
  cor: string;
  motorista?: boolean;
  rodas?: number;
  esterco?: number;
  freando?: boolean;
}
