import {
  BoxGeometry, ConeGeometry, CylinderGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshStandardMaterial,
  type BufferGeometry, type Material,
} from 'three';
import { CIDADE } from '../config/cidade';
import { FIACAO, PRACA_MOVEIS as PM } from '../config/natureza';
import { QUEBRA, type TipoLeve } from '../config/soltos';
import type { Quadra } from './cidade-dados';
import { marcarDonos } from './esconder';
import { geometriaPoste, geometriaPronta } from './mobiliario';
import { MATERIAL_FOLHAS } from './folhagem';
import { geometriaDaEspecie, MATERIAL_CORES_INSTANCIADO, Montagem } from './natureza';
import { compartilhar } from './nivel';
import { chaveDe, objetosDaQuadra, type CoisaDaRua } from './soltos-dados';

const caixa = (l: number, a: number, p: number): BoxGeometry => new BoxGeometry(l, a, p);
const tubo = (cima: number, baixo: number, alt: number, lados: number, aberto = false): CylinderGeometry =>
  new CylinderGeometry(cima, baixo, alt, lados, 1, aberto);

/** Desenho de cada objeto leve, com a base em y = 0. */
const DESENHOS: Readonly<Record<Exclude<TipoLeve, 'guardasol'>, () => BufferGeometry>> = {
  // Latão de rua, com tampa e duas cintas.
  lixeira: () =>
    new Montagem().por(tubo(0.24, 0.21, 0.76, 10), '#2f7f86', 0, 0.38, 0).por(tubo(0.255, 0.255, 0.05, 10), '#245f66', 0, 0.3, 0)
      .por(tubo(0.255, 0.255, 0.05, 10), '#245f66', 0, 0.58, 0).por(tubo(0.17, 0.265, 0.1, 10), '#f2b705', 0, 0.81, 0)
      .por(caixa(0.14, 0.05, 0.05), '#245f66', 0, 0.88, 0).montar(),
  saco: () =>
    new Montagem().por(new IcosahedronGeometry(0.27, 1).scale(1, 0.86, 1), '#26292e', 0, 0.21, 0)
      .por(new ConeGeometry(0.1, 0.2, 6), '#1c1f23', 0.02, 0.45, 0).por(tubo(0.05, 0.05, 0.04, 6), '#d9d3c4', 0.02, 0.43, 0).montar(),
  caixote: () => {
    const m = new Montagem();
    for (const y of [0.06, 0.17, 0.28]) {
      for (const z of [-0.19, 0.19]) m.por(caixa(0.56, 0.085, 0.02), '#c99a5c', 0, y, z);
      for (const x of [-0.27, 0.27]) m.por(caixa(0.02, 0.085, 0.36), '#b98648', x, y, 0);
    }
    m.por(caixa(0.54, 0.02, 0.36), '#a87840', 0, 0.02, 0);
    for (const x of [-0.25, 0.25]) for (const z of [-0.17, 0.17]) m.por(caixa(0.04, 0.33, 0.04), '#8f6434', x, 0.165, z);
    // Laranjas da feira.
    for (let i = 0; i < 6; i++) m.por(new IcosahedronGeometry(0.075, 0), i % 2 ? '#ef8a24' : '#f6a93b', -0.16 + (i % 3) * 0.16, 0.24, i < 3 ? -0.08 : 0.08);
    return m.montar();
  },
  cone: () =>
    new Montagem().por(caixa(0.36, 0.04, 0.36), '#2b2f33', 0, 0.02, 0).por(new ConeGeometry(0.15, 0.62, 10), '#f26a1b', 0, 0.34, 0)
      .por(new ConeGeometry(0.108, 0.16, 10, 1, true), '#fff8ec', 0, 0.39, 0).montar(),
  // Cadeira de plástico de bar.
  cadeira: () => {
    const m = new Montagem();
    const cor = '#f3efe4';
    m.por(caixa(0.46, 0.04, 0.44), cor, 0, 0.44, 0);
    for (const x of [-0.2, 0.2]) {
      m.cano(cor, [x, 0.44, 0.18], [x * 1.18, 0, 0.23], 0.028, 0.022, 5).cano(cor, [x, 0.84, -0.27], [x * 1.18, 0, -0.2], 0.028, 0.022, 5);
      m.por(caixa(0.045, 0.03, 0.42), cor, x * 1.12, 0.64, 0);
    }
    for (const y of [0.56, 0.68, 0.8]) m.por(caixa(0.42, 0.08, 0.025), cor, 0, y, -0.225 - (y - 0.44) * 0.11);
    return m.montar();
  },
  mesa: () => {
    const m = new Montagem();
    m.por(caixa(0.8, 0.035, 0.8), '#e5322d', 0, 0.72, 0).por(caixa(0.7, 0.05, 0.7), '#c42823', 0, 0.68, 0);
    for (const x of [-0.31, 0.31]) for (const z of [-0.31, 0.31]) m.cano('#e5322d', [x, 0.68, z], [x * 1.12, 0, z * 1.12], 0.03, 0.024, 5);
    m.por(tubo(0.035, 0.035, 0.2, 6), '#7a4a1e', 0.12, 0.83, -0.1).por(tubo(0.03, 0.026, 0.1, 6), '#dfeef0', -0.14, 0.78, 0.1);
    return m.montar();
  },
  // Cavalete de calçada, com uma lousa em cada face.
  placa: () => {
    const m = new Montagem();
    for (const s of [-1, 1]) {
      const g = (l: number, a: number, p: number, y: number, z: number): BufferGeometry => caixa(l, a, p).translate(0, y, z).rotateX(-s * 0.2).translate(0, 0, s * 0.18);
      m.por(g(0.58, 0.88, 0.03, 0.46, 0), '#8a5a35').por(g(0.48, 0.64, 0.02, 0.54, s * 0.012), '#2c4a43');
      for (let i = 0; i < 3; i++) m.por(g(0.34 - i * 0.07, 0.04, 0.01, 0.72 - i * 0.14, s * 0.026), i ? '#f5f0e4' : '#f2b705');
    }
    return m.montar();
  },
  vaso: () => {
    const m = new Montagem().por(tubo(0.23, 0.16, 0.36, 10), '#c4623f', 0, 0.18, 0).por(tubo(0.25, 0.25, 0.06, 10), '#b0532f', 0, 0.36, 0)
      .por(tubo(0.21, 0.21, 0.02, 10), '#4a3222', 0, 0.39, 0);
    for (let i = 0; i < 8; i++) {
      const a = i * 0.785;
      m.por(new ConeGeometry(0.06, 0.46, 4).translate(0, 0.23, 0).rotateX(0.5 + (i % 2) * 0.3).rotateY(a), i % 2 ? '#3f8a3e' : '#63ad4c', 0, 0.38, 0);
    }
    return m.montar();
  },
  banco: () => {
    const y = PM.bancoAltura;
    const m = new Montagem().por(caixa(1.8, 0.07, 0.46), '#8a5a35', 0, y - 0.035, 0);
    for (const x of [-0.65, 0.65]) m.por(caixa(0.16, y - 0.07, 0.36), '#b9b1a3', x, (y - 0.07) / 2, 0);
    return m.montar();
  },
};
const geometriaLeve = (tipo: Exclude<TipoLeve, 'guardasol'>): BufferGeometry => geometriaPronta(`leve-${tipo}`, DESENHOS[tipo]);

/** Pano do guarda-sol, branco para receber a cor de cada um, e o cabo com as duas cadeiras. */
const geometriaPano = (): BufferGeometry =>
  geometriaPronta('guardasol-pano', () => new Montagem().por(new ConeGeometry(1.25, 0.5, 8, 1, true), '#ffffff', 0, 2.05, 0).montar());
const geometriaCabo = (): BufferGeometry =>
  geometriaPronta('guardasol-cabo', () => {
    const m = new Montagem().cano('#f4f1e6', [0, 0, 0], [0, 2.1, 0], 0.03);
    for (const s of [-1, 1]) {
      m.por(caixa(0.5, 0.06, 0.5), '#f4f1e6', s * 0.75, 0.24, 0.3).por(caixa(0.5, 0.5, 0.05).rotateX(0.35), '#2f7f86', s * 0.75, 0.46, -0.02);
    }
    return m.montar();
  });
const MATERIAL_PANO = compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: 2 }));

export interface ParteDoModelo {
  geometria: BufferGeometry;
  material: Material;
  /** Recebe a cor de cada cópia. */
  colorida?: boolean;
}

/** Malhas de cada tipo de coisa, na mesma origem em que ela é desenhada parada. */
export function partesDoModelo(tipo: CoisaDaRua['tipo']): ParteDoModelo[] {
  if (tipo === 'guardasol') {
    return [{ geometria: geometriaPano(), material: MATERIAL_PANO, colorida: true }, { geometria: geometriaCabo(), material: MATERIAL_CORES_INSTANCIADO }];
  }
  if (tipo === 'poste') return [{ geometria: geometriaPronta('poste-caido', geometriaPosteCaido), material: MATERIAL_CORES_INSTANCIADO }];
  if (tipo === 'comum' || tipo === 'ipe-amarelo' || tipo === 'ipe-rosa' || tipo === 'palmeira') {
    return [{ geometria: geometriaDaEspecie(tipo, 'perto'), material: MATERIAL_FOLHAS }];
  }
  return [{ geometria: geometriaLeve(tipo), material: MATERIAL_CORES_INSTANCIADO }];
}

/** O poste com pontas de fio arrebentado. */
function geometriaPosteCaido(): BufferGeometry {
  const m = new Montagem().por(geometriaPoste(true), '');
  for (const c of FIACAO.cabos) {
    for (const s of [-1, 1]) {
      m.cano('#26272a', [c.x, c.y, 0], [c.x + s * 0.1, c.y - 0.5, s * 0.8], 0.018, 0.018, 3).cano('#26272a', [c.x + s * 0.1, c.y - 0.5, s * 0.8], [c.x, c.y - 1.4, s * 1.1], 0.018, 0.018, 3);
    }
  }
  return m.montar();
}

/** O que sobra no chão: toco de madeira com lascas, ou de concreto com os ferros à mostra. */
export function geometriaToco(poste: boolean): BufferGeometry {
  const h = QUEBRA.toco;
  const m = new Montagem();
  if (poste) m.cano('#aaa59b', [0, 0, 0], [0, h, 0], 0.2, 0.17, 8);
  else m.cano('#6d4c33', [0, 0, 0], [0, h, 0], 0.22, 0.17, 8).por(tubo(0.15, 0.15, 0.02, 8), '#d8b27c', 0, h, 0);
  for (let i = 0; i < 6; i++) {
    const a = i * 1.05;
    const [x, z] = [Math.cos(a) * 0.1, Math.sin(a) * 0.1];
    if (poste) m.cano('#7b4a34', [x, h - 0.02, z], [x * 1.5, h + 0.16 + (i % 3) * 0.05, z * 1.3], 0.012, 0.012, 4);
    else m.por(new ConeGeometry(0.05, 0.14 + (i % 3) * 0.07, 4), i % 2 ? '#d8b27c' : '#c39a62', x, h + 0.06 + (i % 3) * 0.03, z);
  }
  return m.montar();
}

/** Lixeiras, cadeiras, bancos e outros objetos da quadra, parados. Só de perto. */
export function criarObjetos(quadra: Quadra): Group {
  const grupo = new Group();
  grupo.name = 'objetos';
  const porTipo = new Map<TipoLeve, { x: number; z: number; giro: number }[]>();
  for (const o of objetosDaQuadra(quadra)) porTipo.set(o.tipo, [...(porTipo.get(o.tipo) ?? []), o]);
  const m = new Matrix4();
  for (const [tipo, lista] of porTipo) {
    if (tipo === 'guardasol') continue;
    const malha = new InstancedMesh(geometriaLeve(tipo), MATERIAL_CORES_INSTANCIADO, lista.length);
    lista.forEach((o, i) => malha.setMatrixAt(i, m.makeRotationY(o.giro).setPosition(o.x - quadra.x, CIDADE.calcada, o.z - quadra.z)));
    marcarDonos(malha, lista.map((o) => [chaveDe(o.x, o.z)]));
    malha.name = tipo;
    malha.castShadow = malha.receiveShadow = true;
    malha.computeBoundingSphere();
    grupo.add(malha);
  }
  return grupo;
}

