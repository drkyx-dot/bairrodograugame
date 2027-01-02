import { BoxGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { medidasDoLocal } from '../config/locais';
import { CASA_VISUAL as V, LOCAIS_VISUAL } from '../config/locais-visual';
import { MOVEIS, type Caixa } from './cidade-dados';
import type { Obra } from './locais';
import { Montagem } from './natureza';

/** A casa do jogador: fachada, interior e móveis. As medidas sólidas vêm da planta. */
const PI = Math.PI;
const L = medidasDoLocal('casa');
const DX = L.larg / 2 - L.parede;
const DZ = L.prof / 2 - L.parede;
const [CAMA, ARMARIO, SOFA, RACK, PIA, GELADEIRA, MESA, ENCOSTO] = MOVEIS.casa as readonly [Caixa, Caixa, Caixa, Caixa, Caixa, Caixa, Caixa, Caixa];
type Cores = Record<Exclude<keyof typeof V.cores, 'telha'>, string> & { telha: readonly string[] };
/** Cores da casa que está sendo montada agora. */
let COR: Cores = V.cores;

/** Um pedaço de parede, com a pintura de fora e a de dentro. `nx`/`nz` apontam para fora. */
function parede(o: Obra, l: number, a: number, p: number, x: number, y: number, z: number, nx: number, nz: number): void {
  const m = L.parede / 2;
  o.caixa(o.fora, COR.fora, nx ? m : l, a, nx ? p : m, x + (nx * m) / 2, y, z + (nz * m) / 2);
  o.superficie(o.dentro, COR.dentro, nx ? m : l, a, nx ? p : m, x - (nx * m) / 2, y, z - (nz * m) / 2);
}

function casca(o: Obra, entrada: number): void {
  const { larg, prof, alt } = L;
  const meia = L.parede / 2;
  const frente = (prof - L.parede) / 2;
  parede(o, larg, alt, L.parede, 0, alt / 2, -frente, 0, -1);
  const [j0, j1] = V.janela.x;
  const [b, t] = V.janela.y;
  for (const s of [-1, 1]) {
    parede(o, L.parede, alt, prof - 2 * L.parede, (s * (larg - L.parede)) / 2, alt / 2, 0, s, 0);
    // Fachada: a parede contorna a janela, que é aberta de verdade.
    const pano = (de: number, ate: number, y0: number, y1: number): void =>
      parede(o, ate - de, y1 - y0, L.parede, (s * (de + ate)) / 2, (y0 + y1) / 2, frente, 0, 1);
    pano(entrada / 2, j0, 0, alt);
    pano(j1, larg / 2, 0, alt);
    pano(j0, j1, 0, b);
    pano(j0, j1, t, alt);
    janela(o, s * ((j0 + j1) / 2), (b + t) / 2, j1 - j0, t - b);
    // Barrado de fora e rodapé de dentro.
    const aba = (larg - entrada) / 2;
    o.caixa(o.fora, COR.barra, aba, 0.75, 0.03, (s * (entrada + aba)) / 2, 0.375, prof / 2 + 0.01);
    o.caixa(o.fora, COR.barra, 0.03, 0.75, prof, s * (larg / 2 + 0.01), 0.375, 0);
    o.caixa(o.dentro, COR.rodape, aba - 0.3, 0.12, 0.02, (s * (entrada + aba - 0.26)) / 2, 0.1, DZ - 0.01);
    o.caixa(o.dentro, COR.rodape, 0.02, 0.12, 2 * DZ, s * (DX - 0.01), 0.1, 0);
  }
  o.caixa(o.dentro, COR.rodape, 2 * DX, 0.12, 0.02, 0, 0.1, -DZ + 0.01);
  parede(o, entrada, alt - V.vao, L.parede, 0, (alt + V.vao) / 2, frente, 0, 1);
  // Piso de cerâmica com rejunte, forro e laje.
  const y0 = LOCAIS_VISUAL.piso;
  o.superficie(o.chao, COR.piso, 2 * DX, 0.2, prof - L.parede, 0, y0 - 0.1, meia);
  for (let x = -5; x <= 5; x += 0.625) o.caixa(o.chao, COR.rejunte, 0.018, 0.006, prof - L.parede, x, y0 + 0.002, meia);
  for (let z = -4.375; z <= 5; z += 0.625) o.caixa(o.chao, COR.rejunte, 2 * DX, 0.006, 0.018, 0, y0 + 0.002, z);
  o.superficie(o.dentro, COR.teto, 2 * DX, 0.06, 2 * DZ, 0, alt - 0.03, 0);
  o.caixa(o.fora, COR.detalhe, larg, 0.25, prof, 0, alt + 0.125, 0);
}

/** Vão com moldura, vidro aberto para os lados, cortina e grade. */
function janela(o: Obra, x: number, y: number, l: number, a: number): void {
  const f = L.prof / 2;
  const m = o.fora;
  for (const s of [-1, 1]) {
    o.caixa(m, COR.detalhe, 0.09, a + 0.18, 0.31, x + s * (l / 2 + 0.02), y, f - 0.125);
    o.caixa(m, COR.detalhe, l + 0.12, 0.09, 0.31, x, y + s * (a / 2 + 0.02), f - 0.125);
    // Folha de vidro recolhida e cortina.
    o.caixa(o.dentro, '#fffaf0', 0.05, a - 0.1, 0.05, x + s * (l / 2 - 0.3), y, DZ + 0.08);
    for (let i = 0; i < 4; i++) o.caixa(o.dentro, i % 2 ? '#e86f51' : '#f08a68', 0.07, a + 0.45, 0.05 + (i % 2) * 0.03, x + s * (l / 2 + 0.16 - i * 0.07), y - 0.05, DZ - 0.05);
  }
  o.caixa(m, COR.detalhe, l + 0.3, 0.07, 0.2, x, y - a / 2 - 0.06, f + 0.05);
  o.dentro.cano('#7a4630', [x - l / 2 - 0.3, y + a / 2 + 0.2, DZ - 0.05], [x + l / 2 + 0.3, y + a / 2 + 0.2, DZ - 0.05], 0.018);
  for (let i = 0; i <= 6; i++) m.cano(COR.grade, [x - l / 2 + (i * l) / 6, y - a / 2, f - 0.03], [x - l / 2 + (i * l) / 6, y + a / 2, f - 0.03], 0.012, 0.012, 5);
  for (const k of [-0.2, 0.2]) o.caixa(m, COR.grade, l, 0.03, 0.02, x, y + k * a, f - 0.03);
}

/** Telhado de barro de duas águas, com beiral. */
export function telhado(m: Montagem, telhas: boolean, onde: { x: number; larg: number; base: number; fora: string } = { x: 0, larg: L.larg, base: L.alt + 0.25, fora: COR.fora }): void {
  const { x: meio, base } = onde;
  const { subida, beiral } = V.telhado;
  const meia = L.prof / 2 + beiral;
  const incl = Math.atan2(subida, meia);
  const agua = Math.hypot(subida, meia);
  const larg = onde.larg + 0.5;
  const fatia = (cor: string, l: number, a: number, x: number, y: number, lado: number): void => {
    m.por(new BoxGeometry(l, a, agua).rotateX(lado * incl), cor, meio + x, base + subida / 2 + y, (lado * meia) / 2);
  };
  for (const lado of [-1, 1]) {
    fatia(COR.telha[0]!, larg, 0.08, 0, 0.04, lado);
    if (telhas) {
      const n = Math.round(larg * 2.66);
      for (let i = 0; i < n; i++) fatia(COR.telha[1 + (i % 2)]!, 0.16, 0.07, -larg / 2 + ((i + 0.5) * larg) / n, 0.1, lado);
    }
    // Oitão: o triângulo de parede debaixo do telhado.
    m.por(new CylinderGeometry(1, 1, 0.12, 3, 1).rotateX(-PI / 2).scale(L.prof / Math.sqrt(3), (subida * 0.96) / 1.5, 1).rotateY(PI / 2), onde.fora, meio + lado * (onde.larg / 2 - 0.06), base + (subida * 0.96) / 3, 0);
  }
  m.por(new CylinderGeometry(0.11, 0.11, larg, 8).rotateZ(PI / 2), COR.telha[1]!, meio, base + subida + 0.08, 0);
}

function fachada(o: Obra, entrada: number, daVo: boolean): void {
  const m = o.fora;
  const f = L.prof / 2;
  if (daVo) telhado(m, true);
  // Batente e o portão de grade, aberto e encostado na parede dos dois lados.
  o.caixa(m, COR.detalhe, entrada + 0.24, 0.12, 0.3, 0, V.vao + 0.05, f - 0.1);
  for (const s of [-1, 1]) {
    o.caixa(m, COR.detalhe, 0.1, V.vao, 0.3, s * (entrada / 2 + 0.05), V.vao / 2, f - 0.1);
    const x0 = entrada / 2 + 0.16;
    const l = 1.05;
    for (const y of [0.12, 1.15, 2.2]) o.caixa(m, COR.portao, l, 0.05, 0.035, s * (x0 + l / 2), y, f + 0.1);
    for (let i = 0; i <= 8; i++) {
      const x = s * (x0 + (i * l) / 8);
      m.cano(COR.portao, [x, 0.12, f + 0.1], [x, 2.2, f + 0.1], 0.013, 0.013, 5);
      m.por(new SphereGeometry(0.024, 6, 5), COR.portao, x, 2.27, f + 0.1);
    }
    // Vaso de planta e luminária.
    const vx = s * 4.95;
    m.por(new CylinderGeometry(0.17, 0.12, 0.3, 12), '#b5593f', vx, 0.15, f + 0.24);
    for (let i = 0; i < 9; i++) {
      const a = i * 0.7;
      m.cano(i % 2 ? '#3f8f4a' : '#57a85a', [vx, 0.28, f + 0.24], [vx + Math.cos(a) * 0.2, 0.7 + (i % 3) * 0.12, f + 0.24 + Math.sin(a) * 0.17], 0.02, 0.05, 4);
    }
    m.por(new CylinderGeometry(0.05, 0.09, 0.16, 8), '#2b2f33', s * (entrada / 2 + 0.28), 2.52, f + 0.1);
    m.por(new SphereGeometry(0.06, 8, 6), '#ffe7a8', s * (entrada / 2 + 0.28), 2.42, f + 0.1);
  }
  // Relógio de luz, cano da rua e número.
  o.caixa(m, '#cfd5d8', 0.36, 0.5, 0.14, 2.62, 1.55, f + 0.07);
  m.por(new CylinderGeometry(0.11, 0.11, 0.05, 12).rotateX(PI / 2), '#5d6b70', 2.62, 1.63, f + 0.15);
  m.cano('#5d6b70', [2.62, 1.8, f + 0.05], [2.62, L.alt, f + 0.05], 0.025);
  o.cartaz('numero', 0.42, -2.62, 1.75, f + 0.02);
  // Vagas das motos na calçada, uma de cada lado, com guia rebaixada até a rua.
  const v = V.vaga;
  if (daVo) for (const x of [v.x, -v.x]) {
    o.caixa(o.chao, '#b9b4a8', v.larg, 0.02, v.fim - f - 0.3, x, 0.011, (f + 0.3 + v.fim) / 2);
    for (const s of [-1, 1]) o.caixa(o.chao, '#e8bd45', 0.07, 0.008, v.fim - f - 0.3, x + s * (v.larg / 2 - 0.08), 0.025, (f + 0.3 + v.fim) / 2);
  }
  // Capacho.
  o.caixa(o.chao, '#7a4630', 1.2, 0.03, 0.42, 0, 0.02, f + 0.32);
  o.caixa(o.chao, '#c98f5a', 1.06, 0.032, 0.3, 0, 0.022, f + 0.32);
}

function cama(o: Obra): void {
  const { x, z, larg, alt, prof } = CAMA;
  const m = o.dentro;
  o.caixa(m, '#7a4a2a', larg, alt - 0.2, prof, x, (alt - 0.2) / 2, z);
  o.caixa(m, '#f4f2ec', larg, 0.2, prof, x, alt - 0.1, z);
  // Colcha até a borda, com faixa; cabeceira e travesseiro do lado da parede.
  o.caixa(m, '#1f6f8f', larg - 0.6, 0.26, prof + 0.012, x + 0.305, alt - 0.11, z);
  o.caixa(m, '#ffc531', 0.16, 0.27, prof + 0.018, x - larg / 2 + 0.78, alt - 0.105, z);
  o.caixa(m, '#7a4a2a', 0.08, 0.65, prof, -DX + 0.05, 0.72, z);
  o.caixa(m, '#fffaf0', 0.36, 0.13, 0.85, x - larg / 2 + 0.3, alt + 0.03, z, 0, 0);
  // Criado-mudo com abajur e despertador.
  const nz = z - prof / 2 - 0.34;
  o.caixa(m, '#8a5a35', 0.45, 0.5, 0.45, -DX + 0.27, 0.27, nz);
  o.caixa(m, '#6b4427', 0.02, 0.18, 0.36, -DX + 0.5, 0.36, nz);
  m.cano('#d4d9db', [-DX + 0.24, 0.52, nz], [-DX + 0.24, 0.78, nz], 0.015).por(new CylinderGeometry(0.08, 0.14, 0.18, 12), '#ffe3a1', -DX + 0.24, 0.85, nz);
  o.caixa(m, '#c92f2a', 0.05, 0.08, 0.14, -DX + 0.4, 0.56, nz + 0.12);
}

function armario(o: Obra): void {
  const { x, z, larg, alt, prof } = ARMARIO;
  const m = o.dentro;
  o.caixa(m, '#8a5a35', larg, alt, prof, x, alt / 2, z);
  const f = z + prof / 2;
  // Porta da esquerda aberta mostra as roupas penduradas; a do meio é um espelho.
  const porta = larg / 3;
  o.caixa(m, '#4b301c', porta - 0.08, alt - 0.3, 0.01, x - porta, alt / 2 + 0.06, f + 0.006);
  ['#17a7a0', '#e5322d', '#f2b705', '#5a2a99', '#f5f0e4'].forEach((cor, i) => {
    o.caixa(m, cor, 0.09, 0.75 + (i % 2) * 0.15, 0.03, x - porta - 0.24 + i * 0.12, 1.45 - (i % 2) * 0.07, f + 0.02);
  });
  m.cano('#d4d9db', [x - porta * 1.45, 1.88, f + 0.02], [x - porta * 0.55, 1.88, f + 0.02], 0.012, 0.012, 5);
  for (let i = 0; i < 3; i++) o.caixa(m, ['#f4f4f0', '#22262a', '#c92f2a'][i]!, 0.14, 0.09, 0.03, x - porta - 0.2 + i * 0.2, 0.36, f + 0.02);
  o.caixa(m, '#a9cdd6', porta - 0.1, alt - 0.34, 0.012, x, alt / 2 + 0.05, f + 0.006);
  o.caixa(m, '#c5dfe5', 0.05, alt - 0.9, 0.014, x - 0.14, alt / 2 + 0.1, f + 0.008);
  o.caixa(m, '#a0693e', porta - 0.06, alt - 0.3, 0.02, x + porta, alt / 2 + 0.05, f + 0.008);
  for (const s of [porta * 0.62, porta * 0.42]) o.caixa(m, '#e0a21b', 0.025, 0.2, 0.03, x + s, 1.1, f + 0.02);
  // Caixas e o capacete velho em cima.
  o.caixa(m, '#c9a877', 0.5, 0.26, 0.4, x - 0.6, alt + 0.13, z);
  o.caixa(m, '#8fb6e0', 0.38, 0.18, 0.36, x - 0.02, alt + 0.09, z);
  m.por(new SphereGeometry(0.17, 12, 9), '#f2b705', x + 0.65, alt + 0.16, z).por(new BoxGeometry(0.26, 0.09, 0.06), '#16252b', x + 0.65, alt + 0.17, z + 0.14);
}

function sala(o: Obra): void {
  const m = o.dentro;
  const y0 = LOCAIS_VISUAL.piso;
  // Tapete com franja, entre o sofá e a TV.
  o.caixa(o.chao, '#8c3b34', 2.5, 0.02, 1.6, SOFA.x, y0 + 0.012, 3);
  o.caixa(o.chao, '#e8bd78', 2.2, 0.024, 1.3, SOFA.x, y0 + 0.014, 3);
  o.caixa(o.chao, '#2d6a6a', 1.8, 0.028, 0.95, SOFA.x, y0 + 0.016, 3);
  for (const s of [-1, 1]) for (let i = 0; i < 16; i++) o.caixa(o.chao, '#f5f0e4', 0.08, 0.01, 0.03, SOFA.x + s * 1.28, y0 + 0.008, 2.25 + i * 0.1);
  o.caixa(o.chao, '#6fa8a0', 1.5, 0.02, 0.7, CAMA.x + 0.3, y0 + 0.012, CAMA.z + 1.35);

  // Sofá, de costas para a cama e de frente para a TV.
  const { x, z, larg, alt, prof } = SOFA;
  o.caixa(m, '#b5532f', larg, 0.42, prof, x, 0.23, z);
  o.caixa(m, '#c4623a', larg, ENCOSTO.alt - 0.4, ENCOSTO.prof, x, (ENCOSTO.alt + 0.4) / 2, ENCOSTO.z);
  for (const s of [-1, 1]) {
    o.caixa(m, '#a94b2a', 0.2, alt, prof, x + s * (larg / 2 - 0.1), alt / 2, z);
    o.caixa(m, '#d0744a', larg / 2 - 0.24, 0.12, prof - 0.3, x + s * (larg / 4 - 0.1), 0.5, z + 0.12);
  }
  o.caixa(m, '#ffc531', 0.36, 0.34, 0.12, x - 0.55, 0.7, z - 0.1, 0.2, -0.25);
  o.caixa(m, '#2d6a6a', 0.36, 0.34, 0.12, x + 0.6, 0.7, z - 0.1, -0.25, -0.25);

  // Rack e televisão, com antena e videogame.
  const r = RACK;
  o.caixa(m, '#6b4427', r.larg, r.alt, r.prof, r.x, r.alt / 2, r.z);
  o.caixa(m, '#3a2415', r.larg - 0.2, 0.2, 0.01, r.x, 0.27, r.z - r.prof / 2 - 0.004);
  o.caixa(m, '#1d2023', 1.16, 0.7, 0.06, r.x, r.alt + 0.42, r.z);
  o.caixa(m, '#1d2023', 0.4, 0.08, 0.2, r.x, r.alt + 0.04, r.z);
  o.cartaz('tv', 1.08, r.x, r.alt + 0.42, r.z - 0.035, PI);
  o.caixa(m, '#f4f4f0', 0.26, 0.06, 0.2, r.x + 0.68, r.alt + 0.03, r.z - 0.05);

  // Ventilador de pé.
  const [vx, vz] = [-DX + 0.42, 3.55];
  m.por(new CylinderGeometry(0.2, 0.22, 0.05, 16), '#f4f4f0', vx, y0 + 0.025, vz).cano('#d4d9db', [vx, y0, vz], [vx, 1.25, vz], 0.02);
  const v = new Montagem();
  for (const raio of [0.27, 0.19, 0.1]) v.por(new TorusGeometry(raio, 0.008, 5, 22), '#d4d9db', 0, 0, 0.12);
  for (let i = 0; i < 4; i++) v.por(new BoxGeometry(0.22, 0.1, 0.01).translate(0.13, 0, 0).rotateZ((i * PI) / 2 + 0.3), '#2a7fe0', 0, 0, 0.08);
  v.por(new CylinderGeometry(0.07, 0.07, 0.16, 10).rotateX(PI / 2), '#f4f4f0');
  m.por(v.montar().rotateY(2.1), '', vx, 1.35, vz);
}

function cozinha(o: Obra): void {
  const m = o.dentro;
  const p = PIA;
  o.caixa(m, '#e9e6dc', p.larg - 0.04, p.alt - 0.06, p.prof, p.x + 0.02, (p.alt - 0.06) / 2, p.z);
  o.caixa(m, '#6d757c', p.larg, 0.06, p.prof, p.x, p.alt - 0.03, p.z);
  const f = p.x - p.larg / 2 + 0.03;
  for (const z of [-0.35, 0.35, 0.95]) {
    o.caixa(m, '#2d8f86', 0.02, 0.62, 0.54, f, 0.45, p.z + z);
    o.caixa(m, '#e0a21b', 0.03, 0.03, 0.16, f - 0.015, 0.7, p.z + z);
  }
  // Fogão de quatro bocas na ponta do fundo, com panela; cuba e torneira no meio.
  const fz = p.z - p.prof / 2 + 0.32;
  o.caixa(m, '#f4f4f0', 0.02, 0.8, 0.6, f - 0.005, 0.43, fz);
  o.caixa(m, '#1d2023', 0.025, 0.36, 0.46, f - 0.012, 0.36, fz);
  o.caixa(m, '#d4d9db', p.larg - 0.08, 0.02, 0.58, p.x, p.alt + 0.01, fz);
  for (const a of [-0.13, 0.13]) for (const b of [-0.14, 0.14]) m.por(new CylinderGeometry(0.075, 0.075, 0.02, 10), '#1d2023', p.x + a, p.alt + 0.03, fz + b);
  m.por(new CylinderGeometry(0.11, 0.1, 0.14, 14), '#c92f2a', p.x + 0.13, p.alt + 0.11, fz - 0.14).cano('#22262a', [p.x + 0.02, p.alt + 0.15, fz - 0.14], [p.x - 0.18, p.alt + 0.17, fz - 0.14], 0.012);
  o.caixa(m, '#aeb6ba', 0.38, 0.012, 0.5, p.x, p.alt + 0.006, p.z + 0.35);
  o.caixa(m, '#8d9599', 0.32, 0.014, 0.44, p.x, p.alt + 0.007, p.z + 0.35);
  m.cano('#d4d9db', [p.x + 0.22, p.alt, p.z + 0.35], [p.x + 0.22, p.alt + 0.26, p.z + 0.35], 0.014).cano('#d4d9db', [p.x + 0.22, p.alt + 0.26, p.z + 0.35], [p.x + 0.04, p.alt + 0.22, p.z + 0.35], 0.012);
  // Azulejo, armário de cima, filtro de barro e pratos.
  for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) o.caixa(m, (i + j) % 2 ? '#dff0ee' : '#8fcac3', 0.012, 0.31, 0.31, DX - 0.008, p.alt + 0.17 + j * 0.32, p.z - 1.13 + i * 0.322);
  o.caixa(m, '#2d8f86', 0.36, 0.6, 1.9, DX - 0.18, 2.2, p.z + 0.3);
  for (const z of [-0.6, 0, 0.6]) o.caixa(m, '#37a499', 0.015, 0.52, 0.56, DX - 0.365, 2.2, p.z + 0.3 + z);
  m.por(new CylinderGeometry(0.13, 0.12, 0.24, 14), '#c4603c', p.x + 0.08, p.alt + 0.12, p.z + 1.05).por(new CylinderGeometry(0.12, 0.13, 0.2, 14), '#d0744a', p.x + 0.08, p.alt + 0.34, p.z + 1.05)
    .por(new CylinderGeometry(0.13, 0.13, 0.03, 14), '#b5532f', p.x + 0.08, p.alt + 0.455, p.z + 1.05);
  for (let i = 0; i < 4; i++) m.por(new CylinderGeometry(0.1, 0.07, 0.02, 14), i % 2 ? '#fffaf0' : '#8fb6e0', p.x + 0.05, p.alt + 0.01 + i * 0.02, p.z + 0.78);

  const g = GELADEIRA;
  o.caixa(m, '#eef0ee', g.larg, g.alt, g.prof, g.x, g.alt / 2, g.z);
  const gf = g.x - g.larg / 2;
  o.caixa(m, '#9aa4a8', 0.012, 0.02, g.prof, gf - 0.002, 1.22, g.z);
  for (const [y, a] of [[1.4, 0.2], [0.95, 0.36]] as const) o.caixa(m, '#8d9599', 0.03, a, 0.03, gf - 0.015, y, g.z + 0.3);
  [['#e5322d', 1.5, -0.1], ['#ffc531', 1.42, 0.05], ['#1769d2', 1.02, -0.15], ['#3fae49', 0.92, 0.02]].forEach(([cor, y, z]) => o.caixa(m, cor as string, 0.01, 0.06, 0.07, gf - 0.005, y as number, g.z + (z as number)));

  // Mesa com toalha e duas cadeiras.
  const t = MESA;
  o.caixa(m, '#f5f0e4', t.larg, 0.05, t.prof, t.x, t.alt - 0.025, t.z);
  for (let i = -2; i <= 2; i++) o.caixa(m, '#e5322d', 0.07, 0.052, t.prof - 0.01, t.x + i * 0.2, t.alt - 0.025, t.z);
  for (const a of [-1, 1]) for (const b of [-1, 1]) m.cano('#8a5a35', [t.x + a * 0.42, 0, t.z + b * 0.42], [t.x + a * 0.42, t.alt - 0.05, t.z + b * 0.42], 0.03, 0.03, 6);
  m.por(new CylinderGeometry(0.045, 0.04, 0.1, 10), '#f2b705', t.x + 0.2, t.alt + 0.05, t.z - 0.2).por(new CylinderGeometry(0.06, 0.07, 0.22, 10), '#1d2023', t.x - 0.1, t.alt + 0.11, t.z + 0.2);
  m.por(new SphereGeometry(0.1, 12, 6, 0, PI * 2, PI / 2, PI / 2), '#8fb6e0', t.x, t.alt + 0.1, t.z - 0.05);
  for (const [i, cor] of ['#f26a1b', '#ffc531', '#7fbf4f'].entries()) m.por(new SphereGeometry(0.05, 8, 6), cor, t.x + Math.cos(i * 2.1) * 0.045, t.alt + 0.1, t.z - 0.05 + Math.sin(i * 2.1) * 0.045);
  for (const s of [-1, 1]) {
    const cz = t.z + s * 0.72;
    for (const a of [-1, 1]) for (const b of [-1, 1]) m.cano('#1f8a4c', [t.x + a * 0.2, 0, cz + b * 0.2], [t.x + a * 0.17, 0.44, cz + b * 0.17], 0.02, 0.024, 5);
    o.caixa(m, '#1f8a4c', 0.42, 0.04, 0.42, t.x, 0.45, cz);
    for (let i = -2; i <= 2; i++) o.caixa(m, '#1f8a4c', 0.05, 0.4, 0.03, t.x + i * 0.085, 0.68, cz + s * 0.2);
    o.caixa(m, '#1f8a4c', 0.44, 0.08, 0.035, t.x, 0.9, cz + s * 0.2);
  }
}

/** `cores`: das casas à venda, que não têm telhado próprio nem vaga na calçada. */
export function montarCasa(o: Obra, entrada: number, cores?: Partial<Cores>): void {
  COR = { ...V.cores, ...cores };
  casca(o, entrada);
  fachada(o, entrada, !cores);
  // Porta de madeira de duas folhas, aberta para dentro.
  for (const s of [-1, 1]) {
    o.caixa(o.dentro, '#8a5a35', 0.05, V.vao - 0.08, 1.02, s * (entrada / 2 + 0.03), V.vao / 2, DZ - 0.5);
    for (const y of [0.65, 1.75]) o.caixa(o.dentro, '#a0693e', 0.06, 0.85, 0.7, s * (entrada / 2 + 0.03), y, DZ - 0.5);
  }
  for (const [x, z] of V.lampadas) {
    o.dentro.cano('#2b2b2e', [x, 3, z], [x, L.alt, z], 0.012, 0.012, 4);
    o.dentro.por(new CylinderGeometry(0.06, 0.26, 0.18, 14, 1, true), '#e8bd45', x, 2.96, z);
    o.luz(new SphereGeometry(0.09, 10, 8), x, 2.89, z);
  }
  cama(o);
  armario(o);
  sala(o);
  cozinha(o);
  // Paredes: quadro em cima da cama, pôster, calendário e relógio.
  const moldura = (cor: string, l: number, a: number, z: number, y: number): void => o.caixa(o.dentro, cor, 0.03, a, l, -DX + 0.016, y, z);
  moldura('#7a4630', 1.36, 1, CAMA.z, 1.95);
  o.cartaz('quadro', 1.24, -DX + 0.035, 1.95, CAMA.z, PI / 2);
  o.cartaz('poster', 0.85, -DX + 0.02, 1.85, 1.35, PI / 2);
  o.cartaz('poster', 0.75, -2.2, 1.95, -DZ + 0.02);
  o.cartaz('calendario', 0.55, 0.2, 1.75, -DZ + 0.02);
  o.cartaz('relogio', 0.42, 0, V.vao + 0.4, DZ - 0.02, PI);
  // Prateleira com troféus de grau.
  o.caixa(o.dentro, '#8a5a35', 0.24, 0.04, 1.3, DX - 0.12, 1.65, 2.6);
  for (let i = 0; i < 3; i++) {
    const z = 2.2 + i * 0.4;
    const a = 0.14 + (i % 2) * 0.08;
    o.caixa(o.dentro, '#2b2f33', 0.12, 0.05, 0.12, DX - 0.12, 1.695, z);
    o.dentro.cano('#e0a21b', [DX - 0.12, 1.72, z], [DX - 0.12, 1.72 + a, z], 0.02, 0.03, 8).por(new CylinderGeometry(0.075, 0.035, 0.12, 12), '#f0b429', DX - 0.12, 1.78 + a, z);
  }
}

/** De longe: volume, telhado, porta e janelas. */
export function montarCasaDeLonge(m: Montagem, entrada: number): void {
  COR = V.cores;
  const f = L.prof / 2;
  const alto = L.alt + 0.25;
  m.por(new BoxGeometry(L.larg, alto, L.prof), COR.fora, 0, alto / 2, 0);
  m.por(new BoxGeometry(entrada, V.vao, 0.05), '#8b6f52', 0, V.vao / 2, f + 0.03);
  const [j0, j1] = V.janela.x;
  const [b, t] = V.janela.y;
  for (const s of [-1, 1]) {
    const aba = (L.larg - entrada) / 2;
    m.por(new BoxGeometry(aba, 0.75, 0.05), COR.barra, (s * (entrada + aba)) / 2, 0.375, f + 0.03);
    m.por(new BoxGeometry(j1 - j0, t - b, 0.05), '#7d6a55', (s * (j0 + j1)) / 2, (b + t) / 2, f + 0.03);
  }
  telhado(m, false);
}
