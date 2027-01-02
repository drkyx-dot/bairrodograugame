import {
  BoxGeometry, CanvasTexture, CircleGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry, type BufferGeometry, type Material,
} from 'three';
import { CIDADE } from '../config/cidade';
import { FIACAO as F, PISO_FOLGA, PISO_TEXTURA, PRACA_MOVEIS as PM } from '../config/natureza';
import { CAMPO, criarSorteio, LARGURA_LOTES, PRACA, type Quadra } from './cidade-dados';
import { marcarDonos } from './esconder';
import { MATERIAL_CORES, MATERIAL_CORES_INSTANCIADO, Montagem } from './natureza';
import { fracaoDaTextura } from './leveza';
import { compartilhar, type Nivel } from './nivel';
import { MaterialSolo } from './solo-material';
import { chaveDe } from './soltos-dados';

/** Guarda o que é igual em todas as quadras, criado só na primeira vez. */
const prontos = new Map<string, BufferGeometry | MeshStandardMaterial>();
export function geometriaPronta(nome: string, criar: () => BufferGeometry): BufferGeometry {
  let g = prontos.get(nome) as BufferGeometry | undefined;
  if (!g) prontos.set(nome, (g = compartilhar(criar())));
  return g;
}
function materialPronto(nome: string, criar: () => MeshStandardMaterial): MeshStandardMaterial {
  let m = prontos.get(nome) as MeshStandardMaterial | undefined;
  if (!m) prontos.set(nome, (m = compartilhar(criar())));
  return m;
}

function malha(geometria: BufferGeometry, material: Material, nome: string, sombra: boolean): Mesh {
  const m = new Mesh(geometria, material);
  m.name = nome;
  m.castShadow = sombra;
  m.receiveShadow = true;
  return m;
}

const caixa = (l: number, a: number, p: number): BoxGeometry => new BoxGeometry(l, a, p);

// ---------- Postes ----------

/** Poste com a luminária para +X; girado meia volta quando a rua fica do outro lado. */
export function geometriaPoste(perto: boolean): BufferGeometry {
  const m = new Montagem();
  const h = F.alturaPoste;
  const concreto = '#aaa59b';
  m.cano(concreto, [0, 0, 0], [0, h, 0], 0.17, 0.1, perto ? 8 : 4);
  m.por(caixa(2.1, 0.12, 0.12), '#7a6a58', 0, 7.25, 0);
  if (!perto) return m.montar();
  m.cano('#8d8980', [0, 6.4, 0], [1.6, 6.85, 0], 0.035).por(caixa(0.62, 0.11, 0.24), '#6f767a', 1.8, 6.87, 0);
  m.por(caixa(0.5, 0.05, 0.18), '#fff3c9', 1.8, 6.8, 0);
  for (const c of F.cabos) {
    if (c.y > 7) m.cano('#7b3f2a', [c.x, 7.28, 0], [c.x, c.y, 0], 0.045, 0.03);
    else m.cano('#55585b', [0, c.y, 0], [c.x, c.y, 0], 0.03);
  }
  // Faixa de lambe-lambe e caixa de ligação.
  m.por(caixa(0.24, 0.36, 0.14), '#6d7478', 0, 4.6, 0.17);
  m.por(new CylinderGeometry(0.162, 0.17, 0.5, 8, 1, true), '#e9dfc5', 0, 1.7, 0);
  return m.montar();
}

function geometriaTransformador(): BufferGeometry {
  const m = new Montagem();
  m.por(new CylinderGeometry(0.27, 0.27, 0.8, 12), '#7f888b', -0.45, 6.55, 0);
  m.por(new CylinderGeometry(0.29, 0.29, 0.06, 12), '#686f72', -0.45, 6.97, 0).por(caixa(0.3, 0.1, 0.1), '#55585b', -0.2, 6.5, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.047;
    m.por(caixa(0.06, 0.55, 0.06), '#737b7e', -0.45 + Math.cos(a) * 0.29, 6.52, Math.sin(a) * 0.29);
  }
  for (const z of [-0.12, 0.12]) m.cano('#7b3f2a', [-0.45, 7, z], [-0.45, 7.2, z], 0.035, 0.02);
  return m.montar();
}

/** Cabos de um poste até o próximo, com a barriga de cada um. */
function geometriaFios(): BufferGeometry {
  const m = new Montagem();
  const vao = CIDADE.entrePostes;
  for (const c of F.cabos) {
    const ponto = (t: number): [number, number, number] => [c.x, c.y - 4 * c.barriga * t * (1 - t), vao * t];
    for (let k = 0; k < F.trechos; k++) {
      m.cano('#26272a', ponto(k / F.trechos), ponto((k + 1) / F.trechos), F.raioCabo, F.raioCabo, 3);
    }
  }
  return m.montar();
}

export function criarPostes(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  grupo.name = 'postes';
  const perto = nivel === 'perto';
  const instanciar = (geometria: BufferGeometry, nome: string, lista: Quadra['postes'], girar: boolean): void => {
    if (!lista.length) return;
    const im = new InstancedMesh(geometria, MATERIAL_CORES_INSTANCIADO, lista.length);
    const m = new Matrix4();
    lista.forEach((p, i) => {
      m.makeRotationY(girar && p.lado < 0 ? Math.PI : 0).setPosition(p.x - quadra.x, 0, p.z - quadra.z);
      im.setMatrixAt(i, m);
    });
    im.name = nome;
    // Os fios vão até o poste seguinte: caindo um dos dois, somem.
    marcarDonos(im, lista.map((p) => (nome === 'fios' ? [chaveDe(p.x, p.z), chaveDe(p.x, p.z + CIDADE.entrePostes)] : [chaveDe(p.x, p.z)])));
    im.castShadow = im.receiveShadow = perto;
    im.computeBoundingSphere();
    grupo.add(im);
  };
  instanciar(geometriaPronta(`poste-${nivel}`, () => geometriaPoste(perto)), 'poste', quadra.postes, true);
  if (perto) {
    instanciar(geometriaPronta('fios', geometriaFios), 'fios', quadra.postes.filter((p) => p.temFio), false);
    const numero = (p: Quadra['postes'][number]): number => Math.round(p.z / CIDADE.entrePostes) + Math.round(p.x / CIDADE.passo) * 3;
    instanciar(
      geometriaPronta('transformador', geometriaTransformador), 'transformador',
      quadra.postes.filter((p) => numero(p) % F.transformadorACada === 0), true,
    );
  }
  return grupo;
}

// ---------- Pisos pintados ----------

/**
 * Piso pintado em uma textura só: linhas e chão não são superfícies sobrepostas, então nada treme.
 * `desenhar` trabalha em metros, com a origem no centro. Fora do navegador (testes), fica só a cor.
 */
export function materialPiso(nome: string, cor: string, desenhar: (c: CanvasRenderingContext2D, sorteio: () => number) => void): MeshStandardMaterial {
  return materialPronto(nome, () => {
    const material = new MaterialSolo('piso', { color: cor, roughness: 0.95 });
    if (typeof document === 'undefined') return material;
    const tela = document.createElement('canvas');
    const lado = PISO_TEXTURA * fracaoDaTextura();
    tela.width = tela.height = lado;
    const c = tela.getContext('2d');
    if (!c) return material;
    const k = lado / LARGURA_LOTES;
    c.setTransform(k, 0, 0, k, lado / 2, lado / 2);
    desenhar(c, criarSorteio(nome.length * 131));
    const textura = new CanvasTexture(tela);
    textura.colorSpace = SRGBColorSpace;
    textura.anisotropy = 8;
    material.map = textura;
    material.color.set('#ffffff');
    return material;
  });
}

/** Manchas e grãos espalhados por uma área. */
export function salpicar(
  c: CanvasRenderingContext2D, sorteio: () => number, quantos: number, tamanho: number, cores: readonly string[],
  larg: number, prof: number,
): void {
  for (let i = 0; i < quantos; i++) {
    c.fillStyle = cores[i % cores.length] ?? '#000';
    c.beginPath();
    const r = tamanho * (0.4 + sorteio());
    c.ellipse((sorteio() - 0.5) * larg, (sorteio() - 0.5) * prof, r, r * (0.4 + sorteio() * 0.6), sorteio() * 3, 0, 7);
    c.fill();
  }
}

function pintarCampo(c: CanvasRenderingContext2D, s: () => number): void {
  const L = LARGURA_LOTES;
  c.fillStyle = '#c0814c';
  c.fillRect(-L / 2, -L / 2, L, L);
  salpicar(c, s, 260, 1.6, ['rgba(150,92,50,.13)', 'rgba(226,170,116,.13)'], L, L);
  salpicar(c, s, 9000, 0.05, ['rgba(110,66,36,.35)', 'rgba(240,196,150,.35)'], L, L);
  // Tufos de grama nas beiradas.
  for (let i = 0; i < 2600; i++) {
    const borda = L / 2 - s() * s() * 4;
    const p = (s() - 0.5) * L;
    const [x, y] = [[borda, p], [-borda, p], [p, borda], [p, -borda]][i % 4] ?? [0, 0];
    c.fillStyle = i % 3 ? 'rgba(92,140,66,.55)' : 'rgba(132,170,84,.5)';
    c.fillRect(x ?? 0, y ?? 0, 0.1 + s() * 0.14, 0.1 + s() * 0.14);
  }
  // Quadra de cimento pintada.
  const { larg, prof } = CAMPO;
  c.fillStyle = '#a7a196';
  c.fillRect(-larg / 2 - 0.9, -prof / 2 - 0.9, larg + 1.8, prof + 1.8);
  c.fillStyle = '#2f9468';
  c.fillRect(-larg / 2, -prof / 2, larg, prof);
  c.save();
  c.beginPath();
  c.rect(-larg / 2, -prof / 2, larg, prof);
  c.clip();
  salpicar(c, s, 200, 1.1, ['rgba(255,255,255,.035)', 'rgba(10,50,30,.06)'], larg, prof);
  salpicar(c, s, 4000, 0.035, ['rgba(255,255,255,.12)', 'rgba(20,50,35,.2)'], larg, prof);
  c.strokeStyle = '#f4f2ea';
  c.lineWidth = 0.12;
  c.strokeRect(-larg / 2 + 0.06, -prof / 2 + 0.06, larg - 0.12, prof - 0.12);
  c.beginPath();
  c.moveTo(0, -prof / 2);
  c.lineTo(0, prof / 2);
  c.moveTo(3, 0);
  c.arc(0, 0, 3, 0, Math.PI * 2);
  for (const lado of [-1, 1]) {
    // Área do gol: arco de 6 m a partir de cada trave.
    const x = (lado * larg) / 2;
    c.moveTo(x, -6);
    c.lineTo(x - lado * 1.5, -6);
    c.quadraticCurveTo(x - lado * 6, -6, x - lado * 6, -1.5);
    c.lineTo(x - lado * 6, 1.5);
    c.quadraticCurveTo(x - lado * 6, 6, x - lado * 1.5, 6);
    c.lineTo(x, 6);
  }
  c.stroke();
  c.fillStyle = '#f4f2ea';
  for (const x of [0, larg / 2 - 6, 6 - larg / 2]) {
    c.beginPath();
    c.arc(x, 0, 0.14, 0, 7);
    c.fill();
  }
  c.restore();
}

function pintarPraca(c: CanvasRenderingContext2D, s: () => number): void {
  const L = LARGURA_LOTES;
  c.fillStyle = '#6ea64e';
  c.fillRect(-L / 2, -L / 2, L, L);
  salpicar(c, s, 320, 1.5, ['rgba(60,116,48,.14)', 'rgba(170,204,104,.13)'], L, L);
  salpicar(c, s, 16000, 0.05, ['rgba(48,98,40,.35)', 'rgba(176,212,112,.35)'], L, L);
  // Caminhos de pedra portuguesa: claros, com ondas escuras.
  const meio = PRACA.larguraCaminho / 2;
  const raio = PRACA.raioFonte + 2.6;
  const caminho = (): void => {
    c.beginPath();
    c.rect(-L / 2, -meio, L, meio * 2);
    c.rect(-meio, -L / 2, meio * 2, L);
    c.moveTo(raio, 0);
    c.arc(0, 0, raio, 0, Math.PI * 2);
  };
  c.strokeStyle = '#a99c88';
  c.lineWidth = 0.4;
  caminho();
  c.stroke();
  c.fillStyle = '#e2d8c4';
  c.fill();
  c.save();
  caminho();
  c.clip();
  c.strokeStyle = 'rgba(70,64,60,.72)';
  c.lineWidth = 0.32;
  for (const deitado of [true, false]) {
    for (const lado of [-1, 1]) {
      for (const base of [-1, 0, 1]) {
        c.beginPath();
        for (let t = raio + 0.4; t < L / 2 + 0.2; t += 0.1) {
          const onda = base * 1.25 + Math.sin(t * 2.1) * 0.36;
          const [x, y] = deitado ? [t * lado, onda] : [onda, t * lado];
          c.lineTo(x, y);
        }
        c.stroke();
      }
    }
  }
  for (const r of [PRACA.raioFonte + 0.9, PRACA.raioFonte + 1.9]) {
    c.beginPath();
    c.arc(0, 0, r, 0, 7);
    c.stroke();
  }
  salpicar(c, s, 9000, 0.03, ['rgba(120,108,92,.3)', 'rgba(255,255,255,.3)'], L, L);
  c.restore();
}

export function criarPiso(material: MeshStandardMaterial, nivel: Nivel): Mesh {
  const geometria = geometriaPronta('piso', () => new PlaneGeometry(LARGURA_LOTES, LARGURA_LOTES).rotateX(-Math.PI / 2));
  const piso = malha(geometria, material, 'piso', false);
  piso.position.y = CIDADE.calcada + PISO_FOLGA[nivel];
  return piso;
}

// ---------- Campinho ----------

function geometriaCampo(perto: boolean): BufferGeometry {
  const m = new Montagem();
  const cores = ['#e5322d', '#fff4e2', '#17a7a0'];
  for (const s of [-1, 1]) {
    for (let k = 0; k < CAMPO.degraus; k++) {
      const alt = CAMPO.degrauAlt * (k + 1);
      const z = s * (CAMPO.arquibancada + (k + 0.5) * CAMPO.degrauProf);
      m.por(caixa(CAMPO.arquibancadaLarg, alt, CAMPO.degrauProf), cores[k] ?? '#fff', 0, alt / 2, z);
      if (!perto) continue;
      // Quina gasta de cimento e corredores de subida.
      m.por(caixa(CAMPO.arquibancadaLarg + 0.02, 0.05, 0.07), '#b9b1a3', 0, alt - 0.012, z - s * (CAMPO.degrauProf / 2 - 0.02));
      for (const x of [-6.5, 6.5]) m.por(caixa(1.1, 0.02, CAMPO.degrauProf - 0.1), '#b9b1a3', x, alt + 0.01, z + s * 0.03);
    }
    const x = (s * CAMPO.larg) / 2;
    const { meioGol: g, alturaGol: h } = CAMPO;
    for (const z of [-g, g]) m.cano('#ffffff', [x, 0, z], [x, h, z], 0.06, 0.06, 8);
    m.cano('#ffffff', [x, h, -g - 0.06], [x, h, g + 0.06], 0.06, 0.06, 8);
    if (!perto) continue;
    // Rede: teto curto, fundo inclinado e laterais.
    const fundo = (t: number): [number, number] => (t < 0.25 ? [x + s * t * 2.4, h] : [x + s * (0.6 + (t - 0.25) * 0.55), h * (1 - (t - 0.25) / 0.75)]);
    const fio = '#e4e4de';
    for (let z = -g; z <= g + 0.01; z += 0.25) {
      for (const [a, b] of [[0, 0.25], [0.25, 1]] as const) m.cano(fio, [...fundo(a), z], [...fundo(b), z], 0.007, 0.007, 3);
    }
    for (let t = 0.125; t <= 1; t += 0.0825) {
      m.cano(fio, [...fundo(t), -g], [...fundo(t), g], 0.007, 0.007, 3);
      if (t > 0.25) for (const z of [-g, g]) m.cano(fio, [x, fundo(t)[1], z], [...fundo(t), z], 0.007, 0.007, 3);
    }
  }
  if (perto) {
    m.por(new IcosahedronGeometry(0.12, 2), '#f6f3ea', 0.6, 0.16, 0.9);
    // Bandeirinhas de festa entre as palmeiras.
    const festa = ['#e5322d', '#f2b705', '#17a7a0', '#ffffff', '#e86aa8'];
    for (const x of [-21, 21]) {
      const ponto = (t: number): [number, number, number] => [x, 4.7 - 4 * 0.9 * t * (1 - t), -20 + 40 * t];
      for (let k = 0; k < 64; k++) {
        const [, y, z] = ponto((k + 0.5) / 64);
        if (k % 4 === 0) m.cano('#eee6d6', ponto(k / 64), ponto((k + 4) / 64), 0.012, 0.012, 3);
        // Bandeira fina, com as duas pontas para baixo.
        m.por(caixa(0.012, 0.2, 0.3), festa[k % 5] ?? '#fff', x, y - 0.11, z);
        for (const l of [-1, 1]) m.por(caixa(0.012, 0.12, 0.1), festa[k % 5] ?? '#fff', x, y - 0.27, z + l * 0.1);
      }
    }
  }
  return m.montar();
}

export function criarCampo(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  grupo.name = `campo-${quadra.i}-${quadra.j}`;
  const perto = nivel === 'perto';
  const pecas = malha(geometriaPronta(`campo-${nivel}`, () => geometriaCampo(perto)), MATERIAL_CORES, 'campo', perto);
  pecas.position.y = CIDADE.calcada;
  grupo.add(criarPiso(materialPiso('piso-campo', '#c0814c', pintarCampo), nivel), pecas);
  return grupo;
}

// ---------- Praça ----------

function geometriaPraca(perto: boolean): BufferGeometry {
  const m = new Montagem();
  const pedra = '#ded2bd';
  const r = PRACA.raioFonte;
  const h = PRACA.alturaFonte;
  const lados = perto ? 40 : 16;
  m.por(new CylinderGeometry(r - 0.06, r, h - 0.1, lados, 1, true), pedra, 0, (h - 0.1) / 2, 0);
  m.por(new CylinderGeometry(r - 0.45, r - 0.45, 0.4, lados, 1, true).scale(-1, 1, 1), '#8fc4c9', 0, h - 0.25, 0);
  m.por(new TorusGeometry(r - 0.24, 0.23, perto ? 8 : 4, lados).rotateX(Math.PI / 2).scale(1, 0.45, 1), '#efe6d5', 0, h - 0.1, 0);
  // Coluna com duas taças.
  m.cano(pedra, [0, 0.3, 0], [0, 2.3, 0], 0.4, 0.2, 10);
  m.por(new CylinderGeometry(1.35, 0.3, 0.4, perto ? 24 : 10), '#efe6d5', 0, 1.45, 0);
  m.por(new CylinderGeometry(0.62, 0.18, 0.28, perto ? 18 : 8), '#efe6d5', 0, 2.35, 0);
  if (!perto) return m.montar();

  const sorteio = criarSorteio(99);
  const flores = ['#e5322d', '#f8c81c', '#ffffff', '#dd70b6', '#ff8f3a'];
  for (const a of [-1, 1]) {
    for (const b of [-1, 1]) {
      const x = a * PM.canteiro;
      const z = b * PM.canteiro;
      const raio = PM.canteiroRaio;
      m.por(new TorusGeometry(raio, 0.1, 6, 24).rotateX(Math.PI / 2), '#efe6d5', x, 0.1, z);
      m.por(new CylinderGeometry(raio, raio, 0.14, 24), '#5b3d28', x, 0.07, z);
      for (let k = 0; k < 46; k++) {
        const g = sorteio() * Math.PI * 2;
        const d = Math.sqrt(sorteio()) * (raio - 0.22);
        const [px, pz] = [x + Math.cos(g) * d, z + Math.sin(g) * d];
        const alto = 0.2 + sorteio() * 0.14;
        m.por(new IcosahedronGeometry(0.15, 0), k % 2 ? '#3f8a3e' : '#5aa347', px, alto, pz);
        m.por(new IcosahedronGeometry(0.075, 0), flores[(k + (a + 1) * 2 + b) % 5] ?? '#fff', px, alto + 0.15, pz);
      }
    }
  }
  return m.montar();
}

/** Superfície da água e os fios que caem das taças. */
function geometriaAgua(perto: boolean): BufferGeometry {
  const m = new Montagem();
  const cor = '#58c4d6';
  const espuma = '#e2f6f8';
  m.por(new CircleGeometry(PRACA.raioFonte - 0.44, perto ? 40 : 16).rotateX(-Math.PI / 2), cor, 0, PRACA.alturaFonte - 0.15, 0);
  m.por(new CircleGeometry(1.25, perto ? 24 : 10).rotateX(-Math.PI / 2), cor, 0, 1.665, 0);
  if (!perto) return m.montar();
  m.por(new CircleGeometry(0.56, 18).rotateX(-Math.PI / 2), cor, 0, 2.505, 0);
  const jorro = (raio: number, y: number, ate: number, quantos: number, longe: number): void => {
    for (let i = 0; i < quantos; i++) {
      const a = (i / quantos) * Math.PI * 2;
      const ponto = (t: number): [number, number, number] => {
        const d = raio + longe * t;
        return [Math.cos(a) * d, y + (ate - y) * t * t, Math.sin(a) * d];
      };
      for (let k = 0; k < 4; k++) m.cano(espuma, ponto(k / 4), ponto((k + 1) / 4), 0.014, 0.018, 4);
    }
  };
  jorro(1.33, 1.66, PRACA.alturaFonte - 0.15, 18, 0.55);
  jorro(0.6, 2.5, 1.67, 10, 0.3);
  m.cano(espuma, [0, 2.5, 0], [0, 3.05, 0], 0.05, 0.015, 6);
  return m.montar();
}

export function criarPraca(quadra: Quadra, nivel: Nivel): Group {
  const grupo = new Group();
  grupo.name = `praca-${quadra.i}-${quadra.j}`;
  const perto = nivel === 'perto';
  const pecas = malha(geometriaPronta(`praca-${nivel}`, () => geometriaPraca(perto)), MATERIAL_CORES, 'praca', perto);
  const agua = malha(
    geometriaPronta(`agua-${nivel}`, () => geometriaAgua(perto)),
    materialPronto('agua', () => new MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.1 })),
    'agua', false,
  );
  pecas.position.y = agua.position.y = CIDADE.calcada;
  grupo.add(criarPiso(materialPiso('piso-praca', '#6ea64e', pintarPraca), nivel), pecas, agua);
  return grupo;
}
