import RAPIER from '@dimforge/rapier3d-compat';
import { BLOCOS } from './pista-dados';

export function criarColisoresPista(mundo: RAPIER.World): void {
  for (const b of BLOCOS) {
    mundo.createCollider(
      RAPIER.ColliderDesc.cuboid(b.larg / 2, b.alt / 2, b.prof / 2)
        .setTranslation(b.x, b.y, b.z)
        .setRotation({ x: Math.sin(b.rotX / 2), y: 0, z: 0, w: Math.cos(b.rotX / 2) }),
    );
  }
  // Atualiza o mundo uma vez para que as consultas já enxerguem os colisores.
  mundo.step();
}
