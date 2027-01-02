import { BoxGeometry, CylinderGeometry, Euler, Group, Matrix4, Mesh, Vector3 } from 'three';
import { CORES_FORA as COR, FAVELA as F } from '../config/mundo';
import { CORES_CIDADE } from '../config/cidade';
import { BAR } from '../config/morro';
import { poseDaRampa } from './cidade-colisao';
import { fileira, FUNDO_MORRO, TOPO_MORRO, type Fora } from './fora-dados';
import type { Lampada } from './luzes';
import { instanciarArvores, MATERIAL_CORES, Montagem } from './natureza';

/** Degraus de terra e concreto, ladeira, escadarias pintadas e mirante. As casas vêm à parte. */
export function criarMorro(fora: Fora): Group {
  const grupo = new Group();
  grupo.name = 'morro';
  const m = new Montagem();
  const caixa = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cor: string): void => {
    m.por(new BoxGeometry(x1 - x0, y1 - y0, z1 - z0), cor, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
  };
  caixa(F.x0, -6, -0.3, 0.15, F.z0, F.z1, '#cfc6b6');
  for (let k = 0; k < F.fileiras; k++) {
    const { leste, oeste, y } = fileira(k);
    const cima = y + F.degrau;
    caixa(FUNDO_MORRO, oeste, y - 0.6, cima, F.z0, F.z1, COR.arrimo);
    // Piso da viela, com a canaleta de água no meio.
    caixa(oeste - F.viela, oeste, cima - 0.02, cima + 0.012, F.z0 + 0.3, F.z1 - 0.3, '#bdb3a3');
    caixa(oeste - F.viela / 2 - 0.16, oeste - F.viela / 2 + 0.16, cima, cima + 0.018, F.z0 + 0.3, F.z1 - 0.3, '#8b8377');

    // Ladeira de concreto riscado.
    const r = poseDaRampa({ a: { x: leste, y: y + 0.012, z: F.ladeiraZ }, b: { x: oeste, y: cima + 0.012, z: F.ladeiraZ }, larg: 0 });
    const placa = new Matrix4().compose(r.centro, r.giro, new Vector3(1, 1, 1));
    m.por(new BoxGeometry(F.ladeiraLarg, 0.8, r.comprimento).applyMatrix4(placa), '#8f8b85');
    for (let t = 0.05; t < 1; t += 0.09) {
      const g = new BoxGeometry(0.07, 0.03, F.ladeiraLarg - 0.5).applyMatrix4(new Matrix4().makeRotationZ(-Math.atan2(F.degrau, F.casa)));
      m.por(g, '#76726c', leste - F.casa * t, y + F.degrau * t + 0.012, F.ladeiraZ);
    }

    // Escadarias: o espelho de cada degrau tem uma cor.
    F.escadas.forEach((z, e) => {
      const n = F.escadaDegraus;
      const piso = F.casa / n;
      for (let d = 0; d < n; d++) {
        const topo = y + (F.degrau * (d + 0.5)) / n;
        const x1 = leste - piso * d;
        caixa(oeste, x1, topo - F.degrau / n, topo, z - F.escadaLarg / 2, z + F.escadaLarg / 2, '#b9b0a2');
        const cor = CORES_CIDADE.paredes[(d + e * 3 + k) % CORES_CIDADE.paredes.length]!;
        caixa(x1 - 0.01, x1 + 0.02, topo - F.degrau / n, topo - 0.02, z - F.escadaLarg / 2, z + F.escadaLarg / 2, cor);
      }
      // Corrimão de cano e o frade da entrada.
      for (const s of [-1, 1]) {
        const cz = z + s * (F.escadaLarg / 2 - 0.09);
        m.cano('#2f7f86', [leste, y + 0.95, cz], [oeste, cima + 0.95, cz], 0.03);
        for (const t of [0.02, 0.5, 0.98]) m.cano('#2f7f86', [leste - F.casa * t, y + F.degrau * t, cz], [leste - F.casa * t, y + F.degrau * t + 0.95, cz], 0.025);
      }
      m.por(new CylinderGeometry(0.1, 0.12, 0.95, 8), '#f2b705', leste + 0.15, y + 0.475, z);
    });
  }
  mirante(m, caixa);
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = malha.receiveShadow = true;
  malha.name = 'morro';
  grupo.add(malha);
  const ipes = instanciarArvores('ipe-amarelo', fora.arvores.filter((a) => a.x < -6 && a.z > 0), 'perto', { x: 0, z: 0 }, TOPO_MORRO);
  ipes.castShadow = true;
  grupo.add(ipes);
  return grupo;
}

/** No alto: piso claro, mureta, bancos, caixa d'água e antena. */
function mirante(m: Montagem, caixa: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, cor: string) => void): void {
  const y = TOPO_MORRO;
  const oeste = fileira(F.fileiras - 1).oeste - F.viela;
  caixa(FUNDO_MORRO + 0.3, oeste, y - 0.02, y + 0.014, F.z0 + 0.4, F.z1 - 0.4, '#cbbfa8');
  // Estrela dos ventos no piso, na direção da ladeira.
  for (let k = 0; k < 8; k++) {
    const g = new BoxGeometry(0.5, 0.03, 4.4).translate(0, 0, 2.6).applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(0, (k * Math.PI) / 4, 0)));
    m.por(g, k % 2 ? '#d98a4e' : '#2f7f86', FUNDO_MORRO + 12, y + 0.008, F.ladeiraZ);
  }
  caixa(FUNDO_MORRO, FUNDO_MORRO + 0.35, y, y + 1.1, F.z0, F.z1, '#f5f0e4');
  for (const z of [F.z0, F.z1 - 0.35]) caixa(FUNDO_MORRO, oeste, y, y + 1.1, z, z + 0.35, '#f5f0e4');
  // Atrás da mureta, a caixa d'água do bairro.
  const [tx, tz] = [FUNDO_MORRO - 6, F.ladeiraZ - 22];
  for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]] as const) m.cano('#8d8980', [tx + a, y - 3, tz + b], [tx + a, y + 8, tz + b], 0.2);
  m.por(new CylinderGeometry(3.2, 3, 4, 18), '#3f7fc0', tx, y + 10, tz).por(new CylinderGeometry(0.4, 3.3, 0.9, 18), '#2f6aa6', tx, y + 12.4, tz);
  const ax = FUNDO_MORRO - 5;
  const az = F.ladeiraZ + 24;
  for (let k = 0; k < 9; k++) m.cano(k % 2 ? '#f4f1e6' : '#e5322d', [ax, y - 2 + k * 2, az], [ax, y + k * 2, az], 0.16 - k * 0.012, 0.15 - k * 0.012);
  for (const h of [9, 12]) m.por(new CylinderGeometry(0.9, 0.5, 0.35, 12).rotateX(Math.PI / 2), '#dfe3e4', ax, y + h, az + 0.4);
}

/** Lâmpadas penduradas nas vielas e no mirante. */
export function lampadasDoMorro(): Lampada[] {
  const lista: Lampada[] = [];
  for (let k = 1; k <= F.fileiras; k++) {
    const y = k * F.degrau;
    const x = fileira(k - 1).oeste - F.viela + 0.5;
    for (let z = F.z0 + 9; z < F.z1; z += 18) lista.push({ x, y: y + 2.7, z, chao: y, raio: 4.6 });
  }
  for (const z of [F.ladeiraZ - 24, F.ladeiraZ, F.ladeiraZ + 24]) lista.push({ x: FUNDO_MORRO + 9, y: TOPO_MORRO + 3.4, z, chao: TOPO_MORRO, raio: 8 });
  lista.push({ x: BAR.x + 2, y: BAR.y + 2.6, z: BAR.z, chao: BAR.y, raio: 6.5 });
  return lista;
}
