import { BoxGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, Color, SphereGeometry } from 'three';
import { CIDADE as C } from '../config/cidade';
import { AVENIDA as A, CORES_FORA as COR, FIM, ROTATORIA } from '../config/mundo';
import type { Fora } from './fora-dados';
import { molhaComChuva } from './luzes';
import { BLOCO_PALMEIRAS } from '../config/natureza';
import { instanciarArvores, MATERIAL_CORES, Montagem, repartir } from './natureza';
import { FIM_ESTRADA } from './relevo';

/** Canteiro redondo no meio de cada rotatória. */
function rotatorias(m: Montagem): void {
  for (const [x, z] of [[A.centro, A.rotatoriaZ], [FIM_ESTRADA.x, FIM_ESTRADA.z]] as const) {
    m.por(new CylinderGeometry(ROTATORIA.ilha, ROTATORIA.ilha, 0.34, 28), '#ddd6c8', x, 0.17, z);
    m.por(new CylinderGeometry(ROTATORIA.ilha - 0.3, ROTATORIA.ilha - 0.3, 0.06, 28), COR.grama, x, 0.36, z);
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2;
      m.por(new SphereGeometry(0.34, 7, 5), k % 3 ? '#4f9450' : '#d76fb5', x + Math.sin(a) * 1.6, 0.52, z + Math.cos(a) * 1.6);
    }
  }
}

/** Pista expressa, canteiro com palmeiras e calçada dos prédios. Os prédios vêm à parte. */
export function criarAvenida(fora: Fora, asfalto: MeshStandardMaterial): Group {
  const grupo = new Group();
  grupo.name = 'avenida';
  const inicio = A.canteiroInicio;
  const larg = A.calcadaFim - inicio;
  const z0 = -6;
  const prof = FIM + C.meiaRua - z0;
  const g = new PlaneGeometry(larg, prof).rotateX(-Math.PI / 2).translate(inicio + larg / 2, 0, z0 + prof / 2);
  // Mesma escala da textura das ruas: repete a cada 8 m.
  const uv = g.getAttribute('uv');
  const pos = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 8, pos.getZ(i) / 8);
  const pista = new Mesh(g, asfalto);
  pista.receiveShadow = true;
  grupo.add(pista);

  const m = new Montagem();
  // As calçadas e os canteiros têm o tamanho exato dos colisores.
  for (const c of fora.colisores) {
    if (c.x < inicio || c.z > A.largoInicio || c.z < -6 || c.y >= 0 || c.alt > 1) continue;
    const canteiro = c.x < A.centro;
    m.por(new BoxGeometry(c.larg, c.alt, c.prof), '#ddd6c8', c.x, c.y + c.alt / 2, c.z);
    m.por(new BoxGeometry(c.larg - 0.5, 0.02, c.prof - 0.5), canteiro ? COR.grama : '#c8bfaf', c.x, C.calcada + 0.008, c.z);
  }
  rotatorias(m);
  const chao = new Mesh(m.montar(), MATERIAL_CORES);
  chao.receiveShadow = true;
  grupo.add(chao);

  const tintas: [number, number, number, number, string][] = [];
  const x = A.centro;
  for (let z = -4; z < A.largoInicio - 2; z += 4) {
    for (const s of [-0.16, 0.16]) tintas.push([x + s, z, 0.12, 4, '#e8bd45']);
    if ((z + 4) % 8 === 0) for (const s of [-1, 1]) tintas.push([x + s * 5.6, z + 2, 0.12, 8, '#dedbd0']);
  }
  for (let j = 1; j < C.quadras; j++) for (let k = -4; k <= 4; k++) tintas.push([x + k * 1.25, j * C.passo - 8.4, 0.6, 2.4, '#dedbd0']);
  const material = molhaComChuva(new MeshStandardMaterial({ roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
  const faixas = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), material, tintas.length);
  const matriz = new Matrix4();
  const cor = new Color();
  tintas.forEach(([tx, tz, l, p, c], i) => {
    faixas.setMatrixAt(i, matriz.makeScale(l, 1, p).setPosition(tx, 0.014, tz));
    faixas.setColorAt(i, cor.set(c));
  });
  faixas.computeBoundingSphere();
  faixas.receiveShadow = true;
  grupo.add(faixas);

  const palmeiras = fora.palmeiras.filter((p) => p.z < FIM);
  for (const bloco of repartir(palmeiras, (p) => p.z, BLOCO_PALMEIRAS)) {
    const im = instanciarArvores('palmeira', bloco, 'perto', { x: 0, z: 0 }, C.calcada);
    im.castShadow = true;
    grupo.add(im);
  }
  return grupo;
}
