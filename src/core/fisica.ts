import RAPIER from '@dimforge/rapier3d-compat';
import { LOOP } from '../config/ajustes';

/** Grupos de colisão: quem é cada coisa (metade alta) e com quem ela colide (metade baixa). */
const CENARIO = 1;
const VEICULO = 2;
const BONECO = 4;
/** Coisas pequenas caídas na rua: ninguém tropeça nelas, elas é que voam (ver world/soltos.ts). */
const LEVE = 8;
/** Troncos e postes caídos: batem em tudo. */
const PESADO = 16;
/** Moto deitada: bate em tudo, menos em quem caiu dela. */
const MOTO_CAIDA = 32;
const grupo = (membro: number, colideCom: number): number => ((membro << 16) | colideCom) >>> 0;
export const GRUPO_VEICULO = grupo(VEICULO, 0xffff);
export const GRUPO_BONECO = grupo(BONECO, CENARIO);
/** Piloto que voou: além do cenário, bate nos carros e no que está caído na rua. */
export const GRUPO_PILOTO = grupo(BONECO, CENARIO | VEICULO | PESADO);
export const GRUPO_MOTO_CAIDA = grupo(MOTO_CAIDA, 0xffff);
export const GRUPO_LEVE = grupo(LEVE, CENARIO | LEVE | PESADO);
export const GRUPO_PESADO = grupo(PESADO, 0xffff);
/** Tronco que acabou de quebrar: por um instante não bate no carro que o derrubou. */
export const GRUPO_PESADO_VOANDO = grupo(PESADO, CENARIO | LEVE | PESADO);
/** Para consultas de quem anda na rua: enxerga tudo, menos as coisas leves. */
export const SEM_LEVES = grupo(0xffff, 0xffff & ~LEVE);
/** Para consultas que só devem enxergar o cenário. */
export const SO_CENARIO = grupo(0xffff, CENARIO);
/** Só carros e o que está caído na rua. */
export const SO_VEICULOS = grupo(0xffff, VEICULO | PESADO);

/** Carrega o Rapier (WebAssembly) e cria o mundo físico. */
export async function criarMundoFisico(): Promise<RAPIER.World> {
  await RAPIER.init();
  const mundo = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  mundo.timestep = LOOP.passo;
  return mundo;
}

/**
 * Move um corpo pelo controlador do Rapier e devolve o que ele conseguiu andar.
 * Às vezes o Rapier trava um passo inteiro em chão liso, por arredondamento. Quando isso
 * acontece, tenta de novo um fio de cabelo acima do chão. Só vale se nada além de chão (quase) plano
 * foi tocado: contra parede ou rampa íngreme, parar é o certo.
 */
export function moverComControlador(
  controlador: RAPIER.KinematicCharacterController,
  colisor: RAPIER.Collider,
  desejo: { x: number; y: number; z: number },
): { x: number; y: number; z: number } {
  controlador.computeColliderMovement(colisor, desejo, undefined, SEM_LEVES);
  const feito = controlador.computedMovement();
  const pedido = Math.hypot(desejo.x, desejo.z);
  if (desejo.y !== 0 || pedido < 1e-4 || Math.hypot(feito.x, feito.z) > pedido * 0.95) return feito;
  for (let i = 0; i < controlador.numComputedCollisions(); i++) {
    if ((controlador.computedCollision(i)?.normal1.y ?? 1) < 0.9) return feito;
  }
  controlador.computeColliderMovement(colisor, { x: desejo.x, y: 0.004, z: desejo.z }, undefined, SEM_LEVES);
  return controlador.computedMovement();
}
