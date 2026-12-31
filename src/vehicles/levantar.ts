import RAPIER from '@dimforge/rapier3d-compat';
import { PERSONAGEM as P } from '../config/ajustes';
import { SO_CENARIO } from '../core/fisica';
import type { Ponto, Pose } from '../player/personagem';

const SEM_ROTACAO = { x: 0, y: 0, z: 0, w: 1 };
/** Um pouco mais fina que o personagem, para não acusar o próprio chão. */
export const FORMA_LIVRE = new RAPIER.Capsule(P.altura / 2 - P.raio - 0.05, P.raio);

/** Onde alguém caído em `centro` fica de pé: ali mesmo ou, se houver parede ou carro, logo ao lado. */
export function lugarParaLevantar(
  mundo: RAPIER.World, centro: Ponto, angulo: number, recuo: number, ignorar: readonly number[],
): Pose | null {
  for (const raio of [0, 0.5, 0.9, 1.4, 2, 2.8]) {
    for (let k = 0; k < (raio ? 8 : 1); k++) {
      const a = angulo + (k * Math.PI) / 4;
      const x = centro.x + Math.sin(angulo) * recuo + Math.sin(a) * raio;
      const z = centro.z + Math.cos(angulo) * recuo + Math.cos(a) * raio;
      const origem = { x, y: centro.y + 0.6, z };
      const chao = mundo.castRay(new RAPIER.Ray(origem, { x: 0, y: -1, z: 0 }), 4, true, undefined, SO_CENARIO);
      if (!chao) continue;
      const y = origem.y - chao.timeOfImpact;
      const ocupado = mundo.intersectionWithShape(
        { x, y: y + 0.12 + P.altura / 2, z }, SEM_ROTACAO, FORMA_LIVRE, undefined, undefined, undefined, undefined,
        (c) => !ignorar.includes(c.handle),
      );
      if (!ocupado) return { x, y, z, angulo };
    }
  }
  return null;
}
