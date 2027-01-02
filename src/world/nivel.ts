import type { Object3D } from 'three';

/** Nível de detalhe: 'perto' tem tudo; 'longe' tem só o volume e as cores principais. */
export type Nivel = 'perto' | 'longe';

/**
 * Geometrias e materiais reaproveitados entre quadras são marcados com isto,
 * para não serem apagados quando uma quadra é descarregada.
 */
export function compartilhar<T extends { userData: Record<string, unknown> }>(recurso: T): T {
  recurso.userData['compartilhado'] = true;
  return recurso;
}

/**
 * Para objetos que nunca mais se mexem: calcula as posições uma vez e tira o objeto (e tudo dentro dele) da
 * conta que o Three.js refaz a cada quadro. Chame depois de pôr o objeto no lugar final.
 */
export function congelar(objeto: Object3D): void {
  objeto.updateWorldMatrix(true, true);
  objeto.updateMatrixWorld = () => undefined;
}

/** Quem está escondido direto na cena não precisa ter a posição recalculada a cada quadro. Ao aparecer, ela é feita na hora. */
export function pularEscondidos(cena: Object3D): void {
  cena.updateMatrixWorld = (forcar) => {
    for (const o of cena.children) if (o.visible) o.updateMatrixWorld(forcar);
  };
}

/** Libera a memória de vídeo de um objeto, menos o que é compartilhado. */
export function descartar(objeto: Object3D): void {
  objeto.traverse((o) => {
    const { geometry, material, isInstancedMesh, dispose } = o as Object3D & {
      geometry?: { userData: Record<string, unknown>; dispose(): void };
      material?: MaterialDescartavel | MaterialDescartavel[];
      isInstancedMesh?: boolean;
      dispose?: () => void;
    };
    if (geometry && !geometry.userData['compartilhado']) geometry.dispose();
    for (const m of material ? [material].flat() : []) if (!m.userData['compartilhado']) m.dispose();
    if (isInstancedMesh) dispose?.call(o);
  });
}

interface MaterialDescartavel {
  userData: Record<string, unknown>;
  dispose(): void;
}
