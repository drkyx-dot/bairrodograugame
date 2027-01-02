import { BoxGeometry, Color, CylinderGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three';
import { LOCAIS, medidasDoLocal } from '../config/locais';
import { CASA_VISUAL, LOCAIS_VISUAL } from '../config/locais-visual';
import { MORADA, type Moradia } from '../config/moradias';
import { montarCasa, telhado } from './casa-visual';
import { Obra } from './locais';
import { Montagem } from './natureza';

/** As casas à venda: a parte de morar aproveita o interior da casa da vó; garagem, andares e enfeites são de cada uma. */
const PI = Math.PI;
const L = medidasDoLocal('casa');
const TOTAL = LOCAIS.larg;
const F = L.prof / 2;
const LAJE = L.alt + 0.25;
const [G0, G1] = MORADA.garagem;
const MEIO = (G0 + G1) / 2;
const VIDRO = '#5b7f90';

/** Troca das cores dos móveis: quanto mais cara a casa, mais chique o que tem dentro. */
const MADEIRA = ['#7a4a2a', '#8a5a35', '#6b4427', '#a0693e', '#4b301c', '#3a2415', '#7a4630'];
const SOFA = ['#b5532f', '#c4623a', '#a94b2a', '#d0744a'];
const trocar = (de: readonly string[], para: readonly string[]): [string, string][] => de.map((c, i) => [c, para[i % para.length]!]);
const CLARA = new Map<string, string>([
  ...trocar(MADEIRA, ['#d9cbb5', '#e6dac6', '#c6b495', '#efe6d6', '#a8967a', '#8d7c62', '#cdbb9d']), ...trocar(SOFA, ['#c9c3b7', '#d9d4ca', '#b9b2a4', '#ece8e0']),
  ['#2d8f86', '#f4f4f0'], ['#37a499', '#fffdf7'], ['#8fcac3', '#e6ecec'], ['#dff0ee', '#f7f9f8'], ['#8c3b34', '#a7b7b3'], ['#e8bd78', '#efe8da'], ['#2d6a6a', '#c4ccc6'],
  ['#1f6f8f', '#7f9aa0'], ['#e86f51', '#f1ece2'], ['#f08a68', '#e4ddcf'], ['#1f8a4c', '#8a6a4a'], ['#eef0ee', '#aeb6ba'],
]);
const PRETA = new Map<string, string>([
  ...trocar(MADEIRA, ['#2b2d32', '#34373d', '#212327', '#3e4249', '#17181b', '#141517', '#2b2d32']), ...trocar(SOFA, ['#1c1d20', '#26282c', '#151618', '#303338']),
  ['#2d8f86', '#2a2d33'], ['#37a499', '#d1a33c'], ['#8fcac3', '#3a3d44'], ['#dff0ee', '#4a4e56'], ['#8c3b34', '#d1a33c'], ['#e8bd78', '#26282c'], ['#2d6a6a', '#7a1f2b'],
  ['#1f6f8f', '#7a1f2b'], ['#e86f51', '#7a1f2b'], ['#f08a68', '#93303e'], ['#1f8a4c', '#d1a33c'], ['#eef0ee', '#2b2f33'], ['#e9e6dc', '#3a3d44'],
]);
const TEMA: Partial<Record<Moradia['id'], ReadonlyMap<string, string>>> = { casarao: CLARA, mansao: CLARA, palacio: PRETA };

const chaveDaCor = (r: number, g: number, b: number): string => `${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)}`;
function repintar(g: BufferGeometry, troca: ReadonlyMap<string, string>): void {
  const novas = new Map([...troca].map(([de, para]) => {
    const c = new Color(de);
    return [chaveDaCor(c.r, c.g, c.b), new Color(para)] as const;
  }));
  const cores = g.getAttribute('color');
  for (let i = 0; i < cores.count; i++) {
    const nova = novas.get(chaveDaCor(cores.getX(i), cores.getY(i), cores.getZ(i)));
    if (nova) cores.setXYZ(i, nova.r, nova.g, nova.b);
  }
}

/** A parte de morar, levada para o lado dela no lote. */
function interior(o: Obra, m: Moradia): void {
  const casa = new Obra();
  const { fora, barra, detalhe, dentro, piso, rejunte, grade, portao } = m.cores;
  montarCasa(casa, LOCAIS.casa.entrada, { fora, barra, detalhe, dentro, piso, rejunte, grade, portao, teto: dentro });
  const tema = TEMA[m.id];
  for (const qual of ['fora', 'dentro', 'chao'] as const) {
    const g = casa[qual].montar();
    if (tema && qual !== 'fora') repintar(g, tema);
    o[qual].por(g, '', MORADA.casa, 0, 0);
  }
  for (const g of casa.cartazes) o.cartazes.push(g.translate(MORADA.casa, 0, 0));
  for (const g of casa.luzes) o.luzes.push(g.translate(MORADA.casa, 0, 0));
  for (const l of casa.lampadas) {
    l.x += MORADA.casa;
    o.lampadas.push(l);
  }
}

function garagem(o: Obra, m: Moradia): void {
  const c = m.cores;
  const larg = G1 - G0;
  const meia = L.parede / 2;
  const luxo = m.id === 'palacio' || m.id === 'mansao';
  const pano = (x: number, z: number, l: number, p: number, nx: number, nz: number): void => {
    o.caixa(o.fora, c.fora, nx ? meia : l, L.alt, nx ? p : meia, x + (nx * meia) / 2, L.alt / 2, z + (nz * meia) / 2);
    o.superficie(o.dentro, c.dentro, nx ? meia : l, L.alt, nx ? p : meia, x - (nx * meia) / 2, L.alt / 2, z - (nz * meia) / 2);
  };
  // Fundo e lado de fora; do outro lado, a parede já é a da casa.
  pano((-TOTAL / 2 + G1) / 2, -F + meia, G1 + TOTAL / 2, L.parede, 0, -1);
  pano(-TOTAL / 2 + meia, 0, L.parede, L.prof, -1, 0);
  o.caixa(o.fora, c.barra, 0.03, 0.75, L.prof, -TOTAL / 2 - 0.01, 0.375, 0);
  o.caixa(o.fora, c.barra, L.parede, 0.75, 0.03, -TOTAL / 2 + meia, 0.375, F + 0.01);
  o.superficie(o.dentro, c.dentro, 0.02, L.alt, L.prof - 0.5, G1 - 0.01, L.alt / 2, 0);
  o.superficie(o.dentro, '#f4f2ec', larg, 0.06, L.prof, MEIO, L.alt - 0.03, 0);
  o.caixa(o.fora, c.detalhe, TOTAL / 2 + G1, 0.25, L.prof, (-TOTAL / 2 + G1) / 2, L.alt + 0.125, 0);
  // Viga da frente, com a porta de enrolar recolhida.
  o.caixa(o.fora, c.fora, larg, 0.5, 0.25, MEIO, L.alt - 0.25, F - 0.125);
  o.caixa(o.fora, c.portao, larg - 0.1, 0.2, 0.06, MEIO, L.alt - 0.58, F - 0.12);
  o.dentro.cano('#8f999e', [G0 + 0.05, L.alt - 0.32, F - 0.5], [G1 - 0.05, L.alt - 0.32, F - 0.5], 0.2, 0.2, 12);

  // Piso liso com as vagas pintadas e a rampa até a rua.
  const y0 = LOCAIS_VISUAL.piso;
  const [chao, faixa] = m.id === 'palacio' ? ['#2f3237', c.barra] : luxo ? ['#d9d4c8', c.barra] : ['#73797d', '#e8bd45'];
  o.superficie(o.chao, chao, larg, 0.2, L.prof - meia, MEIO, y0 - 0.1, meia / 2);
  o.caixa(o.chao, '#b9b4a8', larg, 0.02, 3.25, MEIO, 0.011, F + 1.9);
  const filas = m.vagas > MORADA.porFileira ? MORADA.fileiras.duas : MORADA.fileiras.uma;
  const n = m.vagas / filas.length;
  for (const z of filas) {
    for (let i = 0; i <= n; i++) o.caixa(o.chao, faixa, 0.07, 0.008, 2.3, Math.min(G1 - 0.08, Math.max(G0 + 0.05, G0 + (i * larg) / n)), y0 + 0.004, z);
  }

  // Rodapé.
  o.caixa(o.dentro, c.barra, larg, 0.14, 0.02, MEIO, 0.08, -F + L.parede + 0.01);
  for (const x of [G0 + 0.01, G1 - 0.03]) o.caixa(o.dentro, c.barra, 0.02, 0.14, L.prof - 0.5, x, 0.08, 0);

  // Luz fria em calhas.
  for (const x of [G0 + larg * 0.25, G0 + larg * 0.75]) for (const z of [-2.2, 2.2]) {
    o.caixa(o.dentro, '#dfe3e4', 1.7, 0.06, 0.16, x, L.alt - 0.1, z);
    o.luz(new CylinderGeometry(0.03, 0.03, 1.5, 8).rotateZ(PI / 2), x, L.alt - 0.16, z);
  }
  // Parede do fundo: painel de ferramentas, prateleira alta com capacetes e pneus pendurados.
  const fundo = -F + L.parede;
  o.caixa(o.dentro, luxo ? c.portao : '#b98a55', 3.4, 1.1, 0.04, MEIO, 1.75, fundo + 0.03);
  for (let i = 0; i < 9; i++) {
    const x = MEIO - 1.45 + i * 0.36;
    const a = 0.24 + (i % 3) * 0.1;
    o.caixa(o.dentro, i % 2 ? '#aeb6ba' : '#24282c', 0.045, a, 0.03, x, 1.95, fundo + 0.065);
    o.caixa(o.dentro, ['#c92f2a', '#1769d2', '#f2b705'][i % 3]!, 0.06, 0.13, 0.035, x, 1.95 - a / 2 - 0.05, fundo + 0.065);
  }
  for (const s of [-1, 1]) {
    const x = MEIO + s * 3.5;
    o.caixa(o.dentro, luxo ? c.portao : '#8a5a35', 2.4, 0.05, 0.34, x, 2.2, fundo + 0.19);
    for (let i = 0; i < 4; i++) {
      o.dentro.por(new SphereGeometry(0.15, 12, 8).scale(0.92, 1, 1.08), ['#f2b705', '#e5322d', '#f4f4f0', '#1769d2', '#24282c', '#1f8a4c'][(i + (s > 0 ? 3 : 0)) % 6]!, x - 0.87 + i * 0.58, 2.37, fundo + 0.2);
    }
    for (let i = 0; i < 2; i++) o.dentro.por(new TorusGeometry(0.24, 0.07, 8, 20), '#1b1d1f', x - 0.4 + i * 0.8, 1.45, fundo + 0.09);
  }
  o.cartaz('poster', 0.95, MEIO - 2.25, 1.75, fundo + 0.03);
  o.cartaz('poster', 0.95, MEIO + 2.25, 1.75, fundo + 0.03);
}

/** Janela de fora, com a moldura, os vidros e a divisão do meio. */
function janela(m: Montagem, x: number, y: number, l: number, a: number, moldura: string, folhas = 2, z = F): void {
  m.por(new BoxGeometry(l + 0.16, a + 0.16, 0.08), moldura, x, y, z + 0.03);
  m.por(new BoxGeometry(l, a, 0.06), VIDRO, x, y, z + 0.055);
  for (let i = 1; i < folhas; i++) m.por(new BoxGeometry(0.06, a, 0.05), moldura, x - l / 2 + (i * l) / folhas, y, z + 0.07);
}

/** Guarda-corpo: barras na cor da grade, ou vidro com corrimão. Vai de x0 a x1, na beirada. */
function guarda(m: Montagem, x0: number, x1: number, y: number, cor: string, vidro = false, z = F - 0.1): void {
  m.por(new BoxGeometry(x1 - x0, 0.06, 0.08), cor, (x0 + x1) / 2, y + 1, z);
  if (vidro) {
    const n = Math.max(1, Math.round((x1 - x0) / 1.6));
    for (let i = 0; i < n; i++) m.por(new BoxGeometry((x1 - x0) / n - 0.06, 0.86, 0.03), '#a9cdd6', x0 + ((i + 0.5) * (x1 - x0)) / n, y + 0.5, z);
    return;
  }
  for (let i = 0; i <= Math.round((x1 - x0) / 0.16); i++) m.cano(cor, [Math.min(x1, x0 + i * 0.16), y, z], [Math.min(x1, x0 + i * 0.16), y + 1, z], 0.014, 0.014, 5);
}

function andares(o: Obra, m: Moradia): void {
  const c = m.cores;
  const f = o.fora;
  for (const { x, larg, piso, andares: n } of m.corpos) {
    for (let i = 0; i < n; i++) {
      const y = LAJE + (piso + i) * MORADA.andar;
      f.por(new BoxGeometry(larg, MORADA.andar - 0.2, L.prof), c.fora, x, y + (MORADA.andar - 0.2) / 2, 0);
      f.por(new BoxGeometry(larg + 0.16, 0.2, L.prof + 0.16), c.detalhe, x, y + MORADA.andar - 0.1, 0);
    }
  }
}

function coluna(m: Montagem, x: number, y0: number, alto: number, cor: string, friso: string): void {
  m.por(new CylinderGeometry(0.19, 0.21, alto, 18), cor, x, y0 + alto / 2, F + 0.22);
  for (const y of [y0 + 0.08, y0 + alto - 0.08]) m.por(new BoxGeometry(0.5, 0.16, 0.48), friso, x, y, F + 0.2);
}

/** O que só cada uma tem. */
const ENFEITES: Partial<Record<Moradia['id'], (o: Obra, m: Moradia) => void>> = {
  esquina: ({ fora }, m) => telhado(fora, true, { x: 0, larg: TOTAL, base: LAJE, fora: m.cores.fora }),
  sobrado: ({ fora }, m) => {
    const c = m.cores;
    telhado(fora, true, { x: 5.6, larg: 10.8, base: LAJE + 3, fora: c.fora });
    for (const x of [2.2, 9]) janela(fora, x, LAJE + 1.5, 1.6, 1.25, c.detalhe);
    // Porta da sacada e a própria sacada.
    janela(fora, 5.6, LAJE + 1.15, 1.9, 2.1, c.detalhe);
    fora.por(new BoxGeometry(3.4, 0.14, 0.44), c.detalhe, 5.6, LAJE + 0.02, F + 0.22);
    guarda(fora, 3.95, 7.25, LAJE + 0.08, c.grade, false, F + 0.38);
    // Terraço em cima da garagem, com varal e vasos.
    guarda(fora, -11.1, 0.1, LAJE, c.grade);
    for (const x of [-9.5, -3.5]) fora.cano('#8f999e', [x, LAJE, -2], [x, LAJE + 1.9, -2], 0.03);
    fora.cano('#dfe3e4', [-9.5, LAJE + 1.8, -2], [-3.5, LAJE + 1.8, -2], 0.01);
    ['#c92f2a', '#f4f4f0', '#1769d2', '#f2b705', '#1f8a4c'].forEach((cor, i) => fora.por(new BoxGeometry(0.62, 0.75, 0.02), cor, -8.7 + i * 1.1, LAJE + 1.42, -2));
    for (const x of [-10.6, -0.5]) vaso(fora, x, LAJE, 4.4);
  },
  casarao: ({ fora }, m) => {
    const c = m.cores;
    const y = LAJE;
    // Vidro de ponta a ponta e um painel de ripas de madeira.
    janela(fora, 1.1, y + 1.45, 6.4, 2, c.grade, 4);
    janela(fora, 9.3, y + 1.45, 2.4, 2, c.grade, 2);
    for (let i = 0; i < 16; i++) fora.por(new BoxGeometry(0.1, 2.7, 0.1), i % 2 ? '#8a6a4a' : '#9c7a56', 5.2 + i * 0.16, y + 1.4, F + 0.04);
    fora.por(new BoxGeometry(15.6, 0.45, L.prof + 0.5), c.fora, 3.4, y + 3.1, 0).por(new BoxGeometry(15.62, 0.08, L.prof + 0.52), c.barra, 3.4, y + 2.9, 0);
    // Varanda em cima da garagem: churrasqueira, mesa e guarda-sol.
    guarda(fora, -11.1, -4.25, y, c.grade, true);
    fora.por(new BoxGeometry(1.2, 1.1, 0.9), '#b5593f', -10.3, y + 0.55, -3.6).por(new BoxGeometry(1.3, 0.1, 1), '#6d757c', -10.3, y + 1.15, -3.6)
      .por(new BoxGeometry(0.7, 1.7, 0.7), '#b5593f', -10.3, y + 2, -3.7).por(new BoxGeometry(0.8, 0.5, 0.05), '#1d2023', -10.3, y + 0.75, -3.13);
    fora.cano('#dfe3e4', [-7.2, y, 1.2], [-7.2, y + 2.3, 1.2], 0.03).por(new CylinderGeometry(0.05, 1.5, 0.5, 8), '#e0702a', -7.2, y + 2.35, 1.2);
    fora.por(new CylinderGeometry(0.6, 0.6, 0.05, 20), '#f4f4f0', -7.2, y + 0.75, 1.2);
    for (const a of [0.5, 2.6, 4.7]) fora.por(new BoxGeometry(0.42, 0.45, 0.42), '#8a6a4a', -7.2 + Math.cos(a) * 1.05, y + 0.22, 1.2 + Math.sin(a) * 1.05);
    for (const x of [-10.7, -4.7]) vaso(fora, x, y, 4.5);
  },
  mansao: ({ fora }, m) => {
    const c = m.cores;
    const y = LAJE;
    for (const x of [-9.2, -6.4, -3.6, -0.8]) janela(fora, x, y + 1.45, 1.5, 1.8, c.barra);
    for (const x of [2, 9.2]) for (const k of [0, 1]) janela(fora, x, y + 1.45 + k * 3, 1.5, 1.8, c.barra);
    janela(fora, 5.6, y + 1.3, 2.6, 2.2, c.barra, 3);
    janela(fora, 5.6, y + 4.45, 2.6, 1.8, c.barra, 3);
    // Pórtico: colunas de ponta a ponta, sacada e o frontão.
    for (const x of [-11, 0.35, 3.2, 8, 11]) coluna(fora, x, 0, L.alt + 0.1, c.fora, c.barra);
    for (const x of [3.2, 8]) coluna(fora, x, y, 5.8, c.fora, c.barra);
    fora.por(new BoxGeometry(6, 0.16, 0.5), c.detalhe, 5.6, y + 0.05, F + 0.24);
    guarda(fora, 3.45, 7.75, y + 0.12, c.grade, false, F + 0.4);
    fora.por(new CylinderGeometry(1, 1, 0.5, 3, 1).rotateX(-PI / 2).scale(6.2 / Math.sqrt(3), 1.5 / 1.5, 1), c.detalhe, 5.6, y + 6.5, F + 0.2)
      .por(new CylinderGeometry(0.36, 0.36, 0.1, 20).rotateX(PI / 2), c.barra, 5.6, y + 6.45, F + 0.46);
    // Terraço com piscina, espreguiçadeiras e palmeiras em vaso.
    const t = y + 3;
    guarda(fora, -11.1, 0.1, t, c.grade);
    fora.por(new BoxGeometry(6.4, 0.5, 4), c.detalhe, -5.6, t + 0.25, -1.6).por(new BoxGeometry(5.9, 0.04, 3.5), '#39b3cf', -5.6, t + 0.5, -1.6);
    for (const x of [-8, -6.2, -4.4]) {
      fora.por(new BoxGeometry(0.62, 0.1, 1.3), '#fffaf0', x, t + 0.34, 2.6).por(new BoxGeometry(0.62, 0.1, 0.7).rotateX(0.8), '#fffaf0', x, t + 0.56, 1.75);
      for (const a of [-0.25, 0.25]) for (const b of [2.1, 3.1]) fora.cano('#b9975b', [x + a, t, b], [x + a, t + 0.3, b], 0.02, 0.02, 4);
    }
    for (const x of [-10.5, -0.6]) vaso(fora, x, t, 4.3, 1.5);
  },
  palacio: ({ fora }, m) => {
    const c = m.cores;
    const y = LAJE;
    for (let i = 0; i < 8; i++) janela(fora, -9.45 + i * 2.7, y + 1.4, 1.7, 2.2, c.barra, 1);
    for (let i = 0; i < 5; i++) janela(fora, -5.6 + i * 2.8, y + 4.4, 2, 2.1, c.barra, 1);
    for (const x of [-11, 0.35, 3, 8.2, 11]) coluna(fora, x, 0, L.alt + 0.1, c.fora, c.barra);
    for (const k of [0, 2.85]) fora.por(new BoxGeometry(TOTAL + 0.3, 0.14, 0.5), c.barra, 0, y + k, F + 0.15);
    // Platibanda dourada, com as pontas de coroa.
    const t = y + 6;
    fora.por(new BoxGeometry(15.3, 0.5, L.prof + 0.3), c.fora, 0, t + 0.2, 0).por(new BoxGeometry(15.4, 0.12, L.prof + 0.4), c.barra, 0, t + 0.48, 0);
    for (let i = 0; i < 9; i++) fora.por(new CylinderGeometry(0, 0.3, i % 2 ? 0.7 : 1.1, 6), c.barra, -7 + i * 1.75, t + (i % 2 ? 0.88 : 1.08), F - 0.1);
    for (const s of [-1, 1]) {
      guarda(fora, s > 0 ? 7.6 : -11.1, s > 0 ? 11.1 : -7.6, y + 3, c.grade);
      vaso(fora, s * 9.4, y + 3, 3.6, 1.5);
    }
    motoDeOuro(fora, 0, t + 0.5, 1.6);
  },
};

function vaso(m: Montagem, x: number, y: number, z: number, alto = 1): void {
  m.por(new CylinderGeometry(0.3, 0.22, 0.5, 12), '#8d8478', x, y + 0.25, z);
  for (let i = 0; i < 8; i++) {
    const a = i * 0.8;
    m.cano(i % 2 ? '#3f8f4a' : '#57a85a', [x, y + 0.45, z], [x + Math.cos(a) * 0.5, y + 0.45 + alto * (0.7 + (i % 3) * 0.15), z + Math.sin(a) * 0.5], 0.03, 0.09, 4);
  }
}

/** A estátua do telhado: uma moto dourada, no grau. */
function motoDeOuro(m: Montagem, x: number, y: number, z: number): void {
  const e = new Montagem();
  const [ouro, claro] = ['#d1a33c', '#f0c75e'];
  for (const k of [-1, 1]) {
    e.por(new TorusGeometry(0.62, 0.14, 8, 22), ouro, k * 1.15, 0, 0).por(new CylinderGeometry(0.16, 0.16, 0.3, 10).rotateX(PI / 2), claro, k * 1.15, 0, 0);
    for (let i = 0; i < 5; i++) e.cano(claro, [k * 1.15, 0, 0], [k * 1.15 + Math.cos(i * 1.257) * 0.56, Math.sin(i * 1.257) * 0.56, 0], 0.04, 0.04, 5);
  }
  e.cano(ouro, [1.15, 0, 0.13], [0.62, 1.35, 0.13], 0.07).cano(ouro, [1.15, 0, -0.13], [0.62, 1.35, -0.13], 0.07).cano(claro, [0.58, 1.4, -0.6], [0.58, 1.4, 0.6], 0.05);
  e.cano(ouro, [-1.15, 0, 0], [-0.1, 0.2, 0], 0.1).cano(ouro, [0.7, 1.1, 0], [-0.1, 0.2, 0], 0.1);
  e.por(new BoxGeometry(0.72, 0.6, 0.4), ouro, 0.05, 0.32, 0).por(new SphereGeometry(0.44, 14, 10).scale(1.2, 0.68, 0.72), claro, 0.25, 0.95, 0);
  e.por(new BoxGeometry(1.15, 0.16, 0.38).rotateZ(-0.12), ouro, -0.66, 0.84, 0).por(new SphereGeometry(0.2, 12, 8), claro, 0.86, 1.1, 0);
  e.cano(claro, [0.1, 0.05, 0.28], [-1.3, 0.28, 0.32], 0.07, 0.11, 8);
  const g = e.montar().translate(1.15, 0, 0).rotateZ(0.62).translate(-0.9, 0.76, 0);
  m.por(new CylinderGeometry(1.15, 1.35, 0.5, 20), '#1d1f22', x, y + 0.25, z).por(new CylinderGeometry(1.18, 1.18, 0.07, 20), ouro, x, y + 0.5, z).por(g, '', x, y + 0.52, z);
}

export function montarMorada(o: Obra, m: Moradia): void {
  interior(o, m);
  garagem(o, m);
  andares(o, m);
  ENFEITES[m.id]?.(o, m);
}

/** De longe: volumes, garagem escura, porta, janelas e telhado. */
export function montarMoradaDeLonge(m: Montagem, casa: Moradia): void {
  const c = casa.cores;
  const entrada = LOCAIS.casa.entrada;
  m.por(new BoxGeometry(TOTAL, LAJE, L.prof), c.fora, 0, LAJE / 2, 0);
  m.por(new BoxGeometry(G1 - G0, L.alt - 0.65, 0.05), '#4f5457', MEIO, (L.alt - 0.65) / 2, F + 0.03);
  m.por(new BoxGeometry(entrada, CASA_VISUAL.vao, 0.05), '#8b6f52', MORADA.casa, CASA_VISUAL.vao / 2, F + 0.03);
  const [j0, j1] = CASA_VISUAL.janela.x;
  const [b, t] = CASA_VISUAL.janela.y;
  for (const s of [-1, 1]) m.por(new BoxGeometry(j1 - j0, t - b, 0.05), '#7d6a55', MORADA.casa + (s * (j0 + j1)) / 2, (b + t) / 2, F + 0.03);
  for (const { x, larg, piso, andares: n } of casa.corpos) {
    const alto = n * MORADA.andar;
    const y = LAJE + piso * MORADA.andar;
    m.por(new BoxGeometry(larg, alto, L.prof), c.fora, x, y + alto / 2, 0);
    const quantas = Math.round(larg / 3.2);
    for (let i = 0; i < quantas; i++) m.por(new BoxGeometry(1.7, 1.7, 0.05), VIDRO, x - larg / 2 + ((i + 0.5) * larg) / quantas, y + 1.45, F + 0.03);
  }
  if (casa.id === 'esquina') telhado(m, false, { x: 0, larg: TOTAL, base: LAJE, fora: c.fora });
  else if (casa.id === 'sobrado') telhado(m, false, { x: 5.6, larg: 10.8, base: LAJE + 3, fora: c.fora });
  else if (casa.id === 'palacio') m.por(new BoxGeometry(15.4, 0.55, L.prof + 0.3), c.barra, 0, LAJE + 6.3, 0);
}
