import RAPIER from '@dimforge/rapier3d-compat';
import {
  BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, type BufferGeometry,
} from 'three';
import { RADAR as R, RADARES } from '../config/radares';
import type { Radar } from '../gameplay/radares';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATERIAL_CORES, Montagem } from './natureza';

const ALTURA = 3.4;
const PLACA = { altura: 2.45, raio: 0.42 } as const;

/** Lugar de um ponto do radar: `lado` a partir do meio da pista, `ao` ao longo dela. */
const em = (r: Radar, lado: number, ao: number): { x: number; z: number } => ({
  x: r.x + Math.cos(r.angulo) * lado + Math.sin(r.angulo) * ao, z: r.z - Math.sin(r.angulo) * lado + Math.cos(r.angulo) * ao,
});

/** Uma placa por limite, lado a lado na mesma textura. */
function texturaDasPlacas(): CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const tela = document.createElement('canvas');
  tela.width = 128 * RADARES.length;
  tela.height = 128;
  const c = tela.getContext('2d');
  if (!c) return null;
  RADARES.forEach((r, i) => {
    const x = 128 * i + 64;
    for (const [raio, cor] of [[64, '#d4241c'], [49, '#fffdf6']] as const) {
      c.fillStyle = cor;
      c.beginPath();
      c.arc(x, 64, raio, 0, 7);
      c.fill();
    }
    c.fillStyle = '#17191c';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '54px "Lilita One", sans-serif';
    c.fillText(String(r.limite), x, 58);
    c.font = '18px Rubik, sans-serif';
    c.fillText('km/h', x, 92);
  });
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  return textura;
}

/** Os três radares: poste com a câmera, placas de limite antes dele nos dois sentidos e a lâmpada que pisca. */
export class RadaresVisual {
  readonly grupo = new Group();
  private readonly lampadas = new Map<string, MeshStandardMaterial>();
  private readonly partes: { grupo: Group; x: number; z: number }[] = [];
  private aceso: { luz: MeshStandardMaterial; t: number } | null = null;

  constructor(lista: readonly Radar[], altura: (x: number, z: number) => number, mundo: RAPIER.World | null) {
    this.grupo.name = 'radares';
    const textura = texturaDasPlacas();
    const placas = new MeshStandardMaterial({ map: textura, color: textura ? '#ffffff' : '#fffdf6', roughness: 0.6, emissive: '#ffffff', emissiveMap: textura, emissiveIntensity: textura ? 0.25 : 0 });
    lista.forEach((r, i) => {
      const g = new Group();
      const m = new Montagem();
      const discos: BufferGeometry[] = [];
      const firmar = (x: number, y: number, z: number, alt: number): void => {
        mundo?.createCollider(RAPIER.ColliderDesc.cuboid(0.09, alt / 2, 0.09).setTranslation(x, y + alt / 2, z));
      };
      // O poste fica do lado +X da pista; a câmera olha para o meio dela.
      const poste = em(r, r.meia + R.recuo, 0);
      const y = altura(poste.x, poste.z);
      const paraPista = r.angulo - Math.PI / 2;
      const [s, k] = [Math.sin(paraPista), Math.cos(paraPista)];
      const aqui = (x: number, z: number): [number, number] => [poste.x + k * x + s * z, poste.z - s * x + k * z];
      const caixa = (cor: string, l: number, a: number, p: number, x: number, yy: number, z: number): void => {
        const [px, pz] = aqui(x, z);
        m.por(new BoxGeometry(l, a, p).rotateY(paraPista), cor, px, y + yy, pz);
      };
      m.cano('#8d979c', [poste.x, y - 0.3, poste.z], [poste.x, y + ALTURA, poste.z], 0.075, 0.06, 10);
      for (let n = 0; n < 4; n++) m.por(new CylinderGeometry(0.083, 0.083, 0.2, 10), n % 2 ? '#22262a' : '#f2b705', poste.x, y + 0.5 + n * 0.2, poste.z);
      caixa('#e9ecec', 0.62, 0.5, 0.42, 0, ALTURA, 0.02);
      caixa('#f2b705', 0.64, 0.08, 0.44, 0, ALTURA + 0.2, 0.02);
      caixa('#22262a', 0.7, 0.04, 0.52, 0, ALTURA + 0.28, 0.04);
      for (const x of [-0.16, 0.1]) {
        const [px, pz] = aqui(x, 0.25);
        m.por(new CylinderGeometry(0.075, 0.085, 0.07, 14).rotateX(Math.PI / 2).rotateY(paraPista), '#17191c', px, y + ALTURA - 0.03, pz);
      }
      firmar(poste.x, y, poste.z, ALTURA);
      // Placas de limite: uma para cada sentido, à direita de quem vem.
      for (const sentido of [1, -1]) {
        const p = em(r, -sentido * (r.meia + R.recuo), -sentido * R.aviso);
        const py = altura(p.x, p.z);
        // Virada para quem vem chegando.
        const giro = r.angulo + (sentido > 0 ? Math.PI : 0);
        m.cano('#8d979c', [p.x, py - 0.3, p.z], [p.x, py + PLACA.altura + 0.35, p.z], 0.035, 0.035, 8);
        m.por(new CylinderGeometry(PLACA.raio, PLACA.raio, 0.02, 24).rotateX(Math.PI / 2).rotateY(giro), '#9aa4a8', p.x + Math.sin(giro) * 0.045, py + PLACA.altura, p.z + Math.cos(giro) * 0.045);
        const disco = new CircleGeometry(PLACA.raio, 24);
        const uv = disco.getAttribute('uv');
        for (let n = 0; n < uv.count; n++) uv.setX(n, (i + uv.getX(n)) / lista.length);
        discos.push(disco.rotateY(giro).translate(p.x + Math.sin(giro) * 0.06, py + PLACA.altura, p.z + Math.cos(giro) * 0.06));
        firmar(p.x, py, p.z, PLACA.altura);
      }
      const pecas = new Mesh(m.montar(), MATERIAL_CORES);
      pecas.castShadow = pecas.receiveShadow = true;
      const luz = new MeshStandardMaterial({ color: '#dfe6e8', emissive: '#ffffff', emissiveIntensity: 0 });
      this.lampadas.set(r.id, luz);
      const [lx, lz] = aqui(0.24, 0.24);
      const vidro = new Mesh(new BoxGeometry(0.13, 0.3, 0.03).rotateY(paraPista).translate(lx, y + ALTURA - 0.03, lz), luz);
      g.add(pecas, new Mesh(mergeGeometries(discos), placas), vidro);
      g.name = `radar-${r.id}`;
      this.grupo.add(g);
      this.partes.push({ grupo: g, x: r.x, z: r.z });
    });
  }

  piscar(id: string): void {
    const luz = this.lampadas.get(id);
    if (!luz) return;
    luz.emissiveIntensity = 12;
    this.aceso = { luz, t: R.flash };
  }

  atualizar(foco: { x: number; z: number }, alcance: number, dt: number): void {
    for (const p of this.partes) p.grupo.visible = Math.hypot(p.x - foco.x, p.z - foco.z) < Math.min(alcance, 180);
    if (!this.aceso) return;
    this.aceso.t -= dt;
    this.aceso.luz.emissiveIntensity = Math.max(0, this.aceso.t / R.flash) * 12;
    if (this.aceso.t <= 0) this.aceso = null;
  }
}
