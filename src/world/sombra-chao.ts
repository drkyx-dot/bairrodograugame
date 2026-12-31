import {
  BufferAttribute, DynamicDrawUsage, Euler, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3,
} from 'three';
import { CARROS } from '../config/carros';
import { SOMBRA_CHAO as S } from '../config/clima';
import type { PoseCarro, PoseMotoNpc } from './vida-tipos';

/** Retângulo de 2 x 2 no chão, escuro no meio e sumindo na borda. */
function geometria(): PlaneGeometry {
  const g = new PlaneGeometry(2, 2, 6, 6).rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position');
  const cores = new Float32Array(pos.count * 4);
  const queda = (v: number): number => {
    const t = Math.min(1, Math.max(0, (1 - Math.abs(v)) / S.borda));
    return t * t * (3 - 2 * t);
  };
  for (let i = 0; i < pos.count; i++) cores[i * 4 + 3] = queda(pos.getX(i)) * queda(pos.getZ(i));
  g.setAttribute('color', new BufferAttribute(cores, 4));
  return g;
}

/** Sombra embaixo de cada carro e moto, que os assenta no chão mesmo na sombra e na qualidade baixa. Um desenho só. */
export class SombrasNoChao {
  readonly malha: InstancedMesh;
  private readonly m = new Matrix4();
  private readonly pos = new Vector3();
  private readonly giro = new Quaternion();
  private readonly euler = new Euler(0, 0, 0, 'YXZ');
  private readonly escala = new Vector3();

  constructor(private readonly maximo: number) {
    const material = new MeshBasicMaterial({
      color: '#000000', vertexColors: true, transparent: true, depthWrite: false, opacity: S.forca,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
    });
    this.malha = new InstancedMesh(geometria(), material, maximo);
    this.malha.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malha.frustumCulled = false;
    this.malha.count = 0;
    this.malha.name = 'sombras-no-chao';
  }

  atualizar(carros: readonly PoseCarro[], motos: readonly PoseMotoNpc[]): void {
    let n = 0;
    const por = (p: PoseCarro | PoseMotoNpc, larg: number, comp: number): void => {
      if (n >= this.maximo) return;
      this.euler.set(-p.ladeira, p.angulo, 0);
      this.pos.set(p.x, p.y + S.altura, p.z);
      this.malha.setMatrixAt(n++, this.m.compose(this.pos, this.giro.setFromEuler(this.euler), this.escala.set(larg / 2 + S.sobra, 1, comp / 2 + S.sobra)));
    };
    for (const p of carros) por(p, CARROS[p.tipo]!.larg, CARROS[p.tipo]!.comp);
    for (const p of motos) por(p, S.moto[0], S.moto[1]);
    this.malha.count = n;
    this.malha.instanceMatrix.needsUpdate = true;
  }
}
