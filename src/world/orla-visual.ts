import {
  BoxGeometry, Color, ConeGeometry, CylinderGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping,
} from 'three';
import { AVENIDA as A, CORES_FORA as COR, FIM, ORLA as O } from '../config/mundo';
import { CIDADE as C } from '../config/cidade';
import { criarSorteio } from './cidade-dados';
import { marcarDonos } from './esconder';
import { alturaFora, type Fora } from './fora-dados';
import { molhaComChuva, type Lampada } from './luzes';
import { BLOCO_PALMEIRAS } from '../config/natureza';
import { criarMar } from './mar';
import { instanciarArvores, MATERIAL_CORES, Montagem, repartir } from './natureza';
import { desenharTextura } from './pista-visual';
import { MATERIAL_AREIA } from './solo-material';
import { chaveDe, corDoGuardaSol, guardaSois } from './soltos-dados';
import { partesDoModelo } from './soltos-modelos';

/** Calçadão com desenho de ondas, em mosaico claro e azul-petróleo. */
function criarCalcadao(): Mesh {
  const textura = desenharTextura(512, 512, (c) => {
    c.fillStyle = '#ece5d6';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#3c6f78';
    for (let k = -1; k < 4; k++) {
      c.beginPath();
      for (let x = 0; x <= 512; x += 8) c.lineTo(x, k * 171 + 60 + Math.sin((x / 512) * Math.PI * 2) * 44);
      for (let x = 512; x >= 0; x -= 8) c.lineTo(x, k * 171 + 130 + Math.sin((x / 512) * Math.PI * 2) * 44);
      c.fill();
    }
    // Junta das pedrinhas.
    const sorteio = criarSorteio(5);
    for (let k = 0; k < 9000; k++) {
      c.fillStyle = k % 2 ? 'rgba(255,255,255,.10)' : 'rgba(20,30,30,.12)';
      c.fillRect(sorteio() * 512, sorteio() * 512, 4, 4);
    }
  });
  textura.wrapS = textura.wrapT = RepeatWrapping;
  const larg = A.calcadaFim + 6;
  const prof = O.calcadaoFim - O.calcadaoInicio;
  textura.repeat.set(larg / 6, prof / 6);
  const piso = new Mesh(
    new PlaneGeometry(larg, prof).rotateX(-Math.PI / 2), molhaComChuva(new MeshStandardMaterial({ map: textura, roughness: 0.85 })),
  );
  piso.position.set((A.calcadaFim - 6) / 2, C.calcada + 0.004, (O.calcadaoInicio + O.calcadaoFim) / 2);
  piso.receiveShadow = true;
  return piso;
}

/** Areia em descida. A parte molhada, as ondinhas do vento e as conchas são do material. */
function criarAreia(): Mesh {
  const prof = O.areiaFim - O.calcadaoFim;
  const g = new PlaneGeometry(760, prof, 8, 1).rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) pos.setY(i, (pos.getZ(i) / prof + 0.5) * O.fundo);
  g.computeVertexNormals();
  const areia = new Mesh(g, MATERIAL_AREIA);
  areia.position.set(FIM / 2, 0, (O.calcadaoFim + O.areiaFim) / 2);
  areia.receiveShadow = true;
  areia.name = 'areia';
  return areia;
}

function criarQuiosques(): Mesh {
  const m = new Montagem();
  for (const [i, x] of O.quiosques.entries()) {
    const z = O.calcadaoFim - 2.6;
    const y = C.calcada;
    const cor = COR.guardaSol[i % COR.guardaSol.length]!;
    m.por(new BoxGeometry(5, 1.05, 3), '#f5f0e4', x, y + 0.52, z).por(new BoxGeometry(5.2, 0.1, 3.2), '#8a5a34', x, y + 1.1, z);
    m.por(new BoxGeometry(4.6, 1.4, 0.12), '#39545c', x, y + 1.8, z);
    for (const a of [-2.35, 2.35]) for (const b of [-1.35, 1.35]) m.cano('#7a5030', [x + a, y, z + b], [x + a, y + 2.6, z + b], 0.09);
    // Telhado de palha e uma faixa colorida.
    m.por(new ConeGeometry(4.6, 1.5, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.72), '#b98f4e', x, y + 3.35, z);
    m.por(new BoxGeometry(5.3, 0.36, 3.5), cor, x, y + 2.5, z);
    // Banquetas baixas do lado do calçadão.
    for (const a of [-1.8, -0.6, 0.6, 1.8]) m.por(new CylinderGeometry(0.2, 0.16, 0.48, 8), cor, x + a, y + 0.24, z - 2.2);
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = malha.receiveShadow = true;
  malha.name = 'quiosques';
  return malha;
}

/** Guarda-sóis com cadeiras, espalhados pela areia seca. Quem passa por cima joga longe (world/soltos.ts). */
function criarGuardaSois(): Group {
  const grupo = new Group();
  const lista = guardaSois();
  const m = new Matrix4();
  const cor = new Color();
  for (const parte of partesDoModelo('guardasol')) {
    const im = new InstancedMesh(parte.geometria, parte.material, lista.length);
    lista.forEach((g, i) => {
      im.setMatrixAt(i, m.makeRotationY(g.giro).setPosition(g.x, alturaFora(g.x, g.z) - 0.03, g.z));
      if (parte.colorida) im.setColorAt(i, cor.set(corDoGuardaSol(g)));
    });
    marcarDonos(im, lista.map((g) => [chaveDe(g.x, g.z)]));
    im.castShadow = true;
    im.computeBoundingSphere();
    grupo.add(im);
  }
  return grupo;
}

/** Dois barcos de pesca ancorados, só para olhar. */
function criarBarcos(): Mesh {
  const m = new Montagem();
  for (const [x, z, cor] of [[120, FIM + 92, '#e5322d'], [262, FIM + 118, '#17a7a0'], [372, FIM + 84, '#f2b705']] as const) {
    const casco = new CylinderGeometry(1.5, 0.8, 1.3, 4, 1).rotateY(Math.PI / 4).scale(0.95, 1, 3);
    m.por(casco, cor, x, O.mar + 0.45, z).por(new BoxGeometry(1.5, 1.2, 1.8), '#f5f0e4', x, O.mar + 1.6, z - 1).por(new BoxGeometry(1.7, 0.1, 2.1), cor, x, O.mar + 2.25, z - 1);
    m.cano('#7a5030', [x, O.mar + 1, z + 1.3], [x, O.mar + 4, z + 1.3], 0.06);
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.name = 'barcos';
  return malha;
}

export function criarOrla(fora: Fora): Group {
  const grupo = new Group();
  grupo.name = 'orla';
  const meioFio = new Mesh(
    new BoxGeometry(A.calcadaFim + 6, 0.4, O.calcadaoFim - O.calcadaoInicio), new MeshStandardMaterial({ color: '#ddd6c8', roughness: 0.9 }),
  );
  meioFio.position.set((A.calcadaFim - 6) / 2, C.calcada - 0.2, (O.calcadaoInicio + O.calcadaoFim) / 2);
  meioFio.receiveShadow = true;
  grupo.add(meioFio, criarCalcadao(), criarAreia(), criarQuiosques(), criarGuardaSois(), criarBarcos(), criarMar());
  for (const bloco of repartir(fora.palmeiras.filter((p) => p.z > FIM), (p) => p.x, BLOCO_PALMEIRAS)) {
    const palmeiras = instanciarArvores('palmeira', bloco, 'perto', { x: 0, z: 0 }, C.calcada);
    palmeiras.castShadow = true;
    grupo.add(palmeiras);
  }
  return grupo;
}

/** Luzes do calçadão e dos quiosques. */
export function lampadasDaOrla(): Lampada[] {
  const lista: Lampada[] = O.quiosques.map((x) => ({ x, y: 2.5, z: O.calcadaoFim - 2.6, chao: C.calcada, raio: 7 }));
  for (let x = 16; x < A.calcadaFim; x += 32) lista.push({ x, y: 5.2, z: O.calcadaoInicio + 1, chao: C.calcada, raio: 8 });
  return lista;
}

/** Postes baixos do calçadão, um por lâmpada. */
export function criarPostesDaOrla(): Mesh {
  const m = new Montagem();
  for (let x = 16; x < A.calcadaFim; x += 32) {
    const z = O.calcadaoInicio + 1;
    m.cano('#2f7f86', [x, 0, z], [x, 5.1, z], 0.09, 0.06).por(new CylinderGeometry(0.34, 0.2, 0.24, 10), '#2f7f86', x, 5.35, z);
  }
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = true;
  malha.name = 'postes-orla';
  return malha;
}
