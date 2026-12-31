import { Frustum, Matrix4, Sphere, type PerspectiveCamera } from 'three';

/** O que a câmera enxergava no último quadro, para não preparar nem desenhar veículos que não aparecem. */
const vista = new Frustum();
const matriz = new Matrix4();
const bola = new Sphere();
let pronta = false;

/** Guarda a vista da câmera. Chame a cada quadro, com a matriz dela em dia. */
export function guardarVista(camera: PerspectiveCamera): void {
  vista.setFromProjectionMatrix(matriz.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  pronta = true;
}

/**
 * Algo em volta deste ponto pode aparecer? A `folga` (m) cobre o tamanho do objeto, a sombra que ele joga na
 * vista e o giro da câmera de um quadro para o outro. Sem câmera (nos testes), tudo aparece.
 */
export function podeAparecer(p: { x: number; y: number; z: number }, folga: number): boolean {
  if (!pronta) return true;
  bola.center.set(p.x, p.y, p.z);
  bola.radius = folga;
  return vista.intersectsSphere(bola);
}
