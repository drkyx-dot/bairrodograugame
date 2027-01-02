import { BoxGeometry, CanvasTexture, CylinderGeometry, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three';
import { CIDADE } from '../config/cidade';
import { BAR as B, CADEIRAS, HOSPITAL as H } from '../config/morro';
import { AVENIDA as A, FAVELA as F } from '../config/mundo';
import type { Fora, Predio } from './fora-dados';
import { MATERIAL_CORES, Montagem } from './natureza';

/** Placa com letras: um desenho só, de um lado. */
function placa(texto: string, fundo: string, letra: string, larg: number, alt: number): Mesh {
  const tela = document.createElement('canvas');
  tela.width = 1024;
  tela.height = Math.round((1024 * alt) / larg);
  const c = tela.getContext('2d')!;
  c.fillStyle = fundo;
  c.fillRect(0, 0, tela.width, tela.height);
  c.fillStyle = letra;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  let tamanho = tela.height * 0.72;
  do c.font = `${tamanho}px "Lilita One", Rubik, sans-serif`;
  while (c.measureText(texto).width > tela.width * 0.92 && (tamanho *= 0.92) > 10);
  c.fillText(texto, tela.width / 2, tela.height * 0.54);
  const textura = new CanvasTexture(tela);
  textura.colorSpace = SRGBColorSpace;
  textura.anisotropy = 4;
  // Um pouco de luz própria: dá para ler de noite.
  const material = new MeshStandardMaterial({ map: textura, emissiveMap: textura, emissive: '#ffffff', emissiveIntensity: 0.25, roughness: 0.7 });
  return new Mesh(new PlaneGeometry(larg, alt), material);
}

/** O prédio da avenida que é o hospital. */
export const predioDoHospital = (fora: Fora): Predio => {
  const predios = fora.setores.flatMap((s) => s.predios ?? []).filter((p) => p.x > A.calcadaFim);
  return predios.reduce((a, b) => (Math.abs(b.z - H.z) < Math.abs(a.z - H.z) ? b : a));
};
/** Na calçada, na frente da porta, olhando para a rua. */
export const portaDoHospital = (fora: Fora): { x: number; y: number; z: number; angulo: number } => ({
  x: A.calcadaFim - 2.9, y: CIDADE.calcada, z: predioDoHospital(fora).z, angulo: -Math.PI / 2,
});

/** Entrada do hospital: marquise, porta de vidro, cruz verde, letreiro, banco e a rampa. */
function criarHospital(fora: Fora): Group {
  const grupo = new Group();
  grupo.name = 'hospital';
  const { z } = predioDoHospital(fora);
  const m = new Montagem();
  const x = A.calcadaFim;
  const y = CIDADE.calcada;
  const caixa = (cor: string, l: number, a: number, p: number, cx: number, cy: number, cz: number): void => void m.por(new BoxGeometry(l, a, p), cor, cx, y + cy, z + cz);
  // Moldura e vidro da porta, com a faixa de aviso.
  caixa('#f6f8f6', 0.3, 3, 6.4, x - 0.3, 1.5, 0);
  for (const s of [-1, 1]) {
    caixa('#8fc7cf', 0.08, 2.5, 1.5, x - 0.47, 1.27, s * 0.78);
    caixa('#dfe6e4', 0.1, 2.56, 0.07, x - 0.49, 1.28, s * 1.55);
    caixa(H.friso, 0.1, 0.1, 1.4, x - 0.5, 1.15, s * 0.78);
    caixa('#b9dde2', 0.08, 1.5, 1.1, x - 0.47, 1.7, s * 2.4);
  }
  caixa('#dfe6e4', 0.1, 2.56, 0.05, x - 0.49, 1.28, 0);
  // Marquise em duas colunas.
  caixa('#ffffff', 3, 0.28, 7.4, x - 1.6, 3.25, 0);
  caixa(H.friso, 3.06, 0.1, 7.46, x - 1.6, 3.1, 0);
  for (const s of [-1, 1]) m.por(new CylinderGeometry(0.11, 0.13, 3.1, 12), '#dfe6e4', x - 2.8, y + 1.55, z + s * 3.3);
  // Cruz verde em cima da marquise, dos dois lados do letreiro.
  for (const s of [-1, 1]) {
    caixa('#1f9a4c', 0.16, 1.1, 0.36, x - 2.9, 4.1, s * 3.1);
    caixa('#1f9a4c', 0.16, 0.36, 1.1, x - 2.9, 4.1, s * 3.1);
  }
  // Banco de espera, lixeira e a faixa que guia até a porta.
  caixa('#2f7f86', 0.5, 0.08, 1.8, x - 0.9, 0.46, 4.9);
  for (const s of [-1, 1]) caixa('#5d6b70', 0.4, 0.44, 0.08, x - 0.9, 0.22, 4.9 + s * 0.75);
  caixa('#e9c533', 2.4, 0.015, 0.3, x - 1.9, 0.01, 0);
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = malha.receiveShadow = true;
  const letreiro = placa('HOSPITAL', H.friso, '#ffffff', 4.6, 0.95);
  letreiro.rotation.y = -Math.PI / 2;
  letreiro.position.set(x - 2.95, y + 4.05, z);
  grupo.add(malha, letreiro);
  return grupo;
}

/** O bar do mirante e o que há nas entradas do morro. */
function criarBar(): Group {
  const grupo = new Group();
  grupo.name = 'bar-do-varal';
  const m = new Montagem();
  const caixa = (cor: string, l: number, a: number, p: number, x: number, y: number, z: number): void => void m.por(new BoxGeometry(l, a, p), cor, x, B.y + y, z);
  const [fundo, frente] = [B.x - B.prof / 2, B.x + B.prof / 2];
  caixa('#e8b23c', 0.2, B.alt, B.larg, fundo + 0.1, B.alt / 2, B.z);
  for (const s of [-1, 1]) {
    caixa('#e8b23c', B.prof, B.alt, 0.2, B.x, B.alt / 2, B.z + s * (B.larg / 2 - 0.1));
    caixa('#2f7f86', B.prof + 0.02, 0.9, 0.24, B.x, 0.45, B.z + s * (B.larg / 2 - 0.1));
    m.cano('#8a5a34', [frente + B.toldo - 0.2, B.y, B.z + s * (B.larg / 2 - 0.3)], [frente + B.toldo - 0.2, B.y + B.alt - 0.25, B.z + s * (B.larg / 2 - 0.3)], 0.07);
  }
  caixa('#a8a298', B.prof + B.toldo, 0.03, B.larg, B.x + B.toldo / 2, 0.015, B.z);
  // Telha ondulada, caindo para a frente.
  const larg = B.prof + B.toldo + 0.5;
  for (let i = 0; i < 18; i++) {
    const g = new CylinderGeometry(0.28, 0.28, larg, 6, 1, true, -Math.PI / 2, Math.PI).rotateZ(-Math.PI / 2 - 0.1);
    m.por(g, i % 2 ? '#b85f3e' : '#a9543a', B.x + B.toldo / 2, B.y + B.alt + 0.02, B.z - B.larg / 2 + 0.25 + (i * (B.larg - 0.5)) / 17);
  }
  // Balcão, prateleiras com garrafas e a geladeira.
  const k = B.balcao;
  caixa('#2f7f86', k.prof - 0.1, k.alt - 0.06, k.larg, k.x, (k.alt - 0.06) / 2, B.z);
  caixa('#6b4327', k.prof + 0.08, 0.06, k.larg + 0.1, k.x, k.alt - 0.03, B.z);
  const garrafas = ['#3c8a3f', '#7a4a1e', '#c9d8d2', '#b8862b', '#3c8a3f', '#8c2f2b'];
  for (const [n, y] of [1.25, 1.75, 2.25].entries()) {
    caixa('#6b4327', 0.3, 0.04, 5.4, fundo + 0.36, y, B.z - 0.9);
    for (let i = 0; i < 17; i++) {
      if ((i * 7 + n * 3) % 9 === 0) continue;
      const z = B.z - 3.45 + i * 0.32;
      const cor = garrafas[(i * 5 + n) % garrafas.length]!;
      m.por(new CylinderGeometry(0.045, 0.05, 0.22, 7), cor, fundo + 0.36, B.y + y + 0.13, z).por(new CylinderGeometry(0.018, 0.03, 0.1, 6), cor, fundo + 0.36, B.y + y + 0.29, z);
    }
  }
  caixa('#d9dedb', 0.75, 1.9, 1.1, fundo + 0.62, 0.95, B.z + 3.1);
  caixa('#9fd0dc', 0.03, 1.5, 0.9, fundo + 1.01, 1.05, B.z + 3.1);
  for (const [i, z] of [-2.4, -0.9, 0.4, 2.1].entries()) m.por(new CylinderGeometry(0.035, 0.03, 0.12, 8), i % 2 ? '#e0a63a' : '#c9d8d2', k.x + 0.05, B.y + k.alt + 0.06, B.z + z);

  // Mesas e cadeiras de plástico amarelas.
  for (const { x, z } of B.mesas) {
    caixa('#f2c21a', 0.8, 0.04, 0.8, x, 0.72, z);
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.cano('#dba90f', [x + a * 0.34, B.y, z + b * 0.34], [x + a * 0.3, B.y + 0.7, z + b * 0.3], 0.025);
    m.por(new CylinderGeometry(0.04, 0.045, 0.24, 8), '#7a4a1e', x + 0.08, B.y + 0.86, z - 0.06).por(new CylinderGeometry(0.018, 0.028, 0.1, 6), '#7a4a1e', x + 0.08, B.y + 1.03, z - 0.06);
    m.por(new CylinderGeometry(0.13, 0.11, 0.03, 12), '#f4f2ec', x - 0.14, B.y + 0.755, z + 0.1);
  }
  const ALT = B.cadeira.alt;
  for (const { x, z, angulo } of CADEIRAS) {
    const peca = (l: number, a: number, p: number, px: number, py: number, pz: number): void =>
      void m.por(new BoxGeometry(l, a, p).translate(px, py, pz).rotateY(angulo), '#f2c21a', x, B.y, z);
    peca(0.46, 0.04, 0.44, 0, ALT, 0);
    peca(0.46, 0.44, 0.04, 0, ALT + 0.24, -0.22);
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) peca(0.04, ALT, 0.04, a * 0.2, ALT / 2, b * 0.19);
      peca(0.04, 0.03, 0.36, a * 0.23, ALT + 0.2, -0.03);
    }
  }
  entradas(m);
  const malha = new Mesh(m.montar(), MATERIAL_CORES);
  malha.castShadow = malha.receiveShadow = true;
  const letreiro = placa('BAR DO VARAL', '#b3262d', '#ffe08a', 5, 0.7);
  letreiro.rotation.y = Math.PI / 2;
  letreiro.position.set(frente + B.toldo + 0.08, B.y + B.alt - 0.2, B.z);
  grupo.add(malha, letreiro);
  return grupo;
}

/** Ladeira: pneus pintados dos dois lados, varal de roupa atravessado no alto e um sofá velho de quem vigia. */
function entradas(m: Montagem): void {
  const z0 = F.ladeiraZ;
  const y = CIDADE.calcada;
  const cores = ['#f2b705', '#f4f4f0', '#e5322d'];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) m.por(new TorusGeometry(0.27, 0.1, 7, 14).rotateX(Math.PI / 2), cores[i]!, -6.7, y + 0.1 + i * 0.19, z0 + s * 4.5);
  const [x, alto] = [-9.3, 5.4];
  for (const s of [-1, 1]) m.cano('#8a5a34', [x, y, z0 + s * 4.1], [x, alto + 0.2, z0 + s * 4.1], 0.07);
  const roupas = ['#e84f93', '#f4f2ec', '#1769d2', '#f2b705', '#17a7a0', '#f26a1b', '#7a2bbf'];
  let antes: [number, number, number] | null = null;
  for (let i = 0; i <= 14; i++) {
    const z = -4.1 + (8.2 * i) / 14;
    const ponto: [number, number, number] = [x, alto - 0.5 * (1 - (z / 4.1) ** 2), z0 + z];
    if (antes) m.cano('#e9e4d6', antes, ponto, 0.012);
    if (i % 2) m.por(new BoxGeometry(0.03, 0.62 + (i % 3) * 0.1, 0.7), roupas[(i - 1) / 2]!, x, ponto[1] - 0.34, ponto[2]);
    antes = ponto;
  }
  const caixa = (l: number, a: number, p: number, cor: string, px: number, py: number, pz: number): void => void m.por(new BoxGeometry(l, a, p), cor, px, y + py, pz);
  const s = z0 + 9.6;
  caixa(0.75, 0.4, 1.9, '#7d4a2c', -8.3, 0.24, s);
  caixa(0.2, 0.5, 1.9, '#6b3d23', -8.6, 0.64, s);
  for (const l of [-1, 1]) caixa(0.75, 0.6, 0.2, '#6b3d23', -8.3, 0.34, s + l * 0.9);
}

export function criarMorroVivo(fora: Fora): Group {
  const grupo = new Group();
  grupo.add(criarBar(), criarHospital(fora));
  return grupo;
}
