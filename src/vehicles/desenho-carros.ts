import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, ExtrudeGeometry, Group,
  InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARROS, type FichaCarro } from '../config/carros';
import { CARRO_VISUAL, FEITIO, type NomeFeitio } from '../config/carros-visual';
import { AMASSADO_CARRO, type IdPecaCarro } from '../config/dano';
import { FOLGA_DA_VISTA } from '../config/qualidade';
import type { PoseCarro } from '../world/vida-tipos';
import { temDano } from '../gameplay/dano';
import { comModeloLeve } from '../world/leveza';
import { podeAparecer } from '../world/visao';
import { semTrechos, type Trecho } from './amassar';
import { CarrosAmassados, chapasDe, TRINCA, type Carroceria } from './carros-amassados';
import { MaterialLataria, MaterialPecasCarro } from './material-carro';
import { aro, barra, chaparia, cubo, moldar, moldarGeometria, pneu, raioDaRoda, superficie, type Curvas } from './molde-carro';

type V = readonly [number, number, number];
type Forma = FichaCarro['forma'];

/** Desenho de cada forma. As posições em Z vão da traseira (-) para a frente (+). */
interface Tracado {
  /** Altura onde começam os vidros. */
  cintura: number;
  /** Contorno de cima da parte baixa, da traseira para a frente: [z, y]. */
  perfil: readonly (readonly [number, number])[];
  /** Colunas da cabine: Z na cintura e Z no teto. */
  colunas: readonly (readonly [number, number])[];
  /** O que há entre uma coluna e a próxima. */
  laterais: readonly ('vidro' | 'chapa')[];
  /** Quanto o teto é mais estreito que a carroceria, de cada lado. */
  afinaTeto: number;
  /** Curvatura do teto (m). */
  abaulado: number;
  /** Onde o motorista senta. */
  motoristaZ: number;
  /** Emendas das portas e posição das maçanetas. */
  portas: readonly number[];
  farol: 'redondo' | 'quadrado';
}

const TRACADOS: Readonly<Record<Forma, Tracado>> = {
  hatch: {
    cintura: 0.9,
    perfil: [[-1.77, 0.42], [-1.8, 0.62], [-1.74, 0.9], [0.8, 0.9], [1.5, 0.81], [1.74, 0.7], [1.8, 0.42]],
    colunas: [[-1.68, -1.3], [-0.55, -0.55], [0.8, 0.22]],
    laterais: ['vidro', 'vidro'],
    afinaTeto: 0.17, abaulado: 0.05, motoristaZ: -0.12, portas: [-0.55, 0.62], farol: 'quadrado',
  },
  seda: {
    cintura: 0.92,
    perfil: [[-2.0, 0.42], [-2.05, 0.7], [-1.98, 0.92], [0.92, 0.92], [1.8, 0.82], [2.0, 0.7], [2.05, 0.42]],
    colunas: [[-1.36, -0.86], [-0.2, -0.2], [0.92, 0.38]],
    laterais: ['vidro', 'vidro'],
    afinaTeto: 0.18, abaulado: 0.05, motoristaZ: 0.1, portas: [-1.0, -0.2, 0.76], farol: 'quadrado',
  },
  perua: {
    cintura: 0.92,
    perfil: [[-2.03, 0.42], [-2.07, 0.65], [-2.03, 0.92], [0.92, 0.92], [1.82, 0.83], [2.02, 0.71], [2.07, 0.42]],
    colunas: [[-1.99, -1.78], [-1.02, -1.02], [-0.18, -0.18], [0.92, 0.38]],
    laterais: ['vidro', 'vidro', 'vidro'],
    afinaTeto: 0.16, abaulado: 0.04, motoristaZ: 0.1, portas: [-1.02, -0.18, 0.76], farol: 'redondo',
  },
  picape: {
    cintura: 1.03,
    perfil: [[-2.12, 0.5], [-2.15, 0.74], [-0.62, 0.74], [-0.6, 1.03], [0.98, 1.03], [1.92, 0.96], [2.11, 0.84], [2.15, 0.5]],
    colunas: [[-0.54, -0.44], [0.98, 0.5]],
    laterais: ['vidro'],
    afinaTeto: 0.17, abaulado: 0.05, motoristaZ: 0.08, portas: [-0.46, 0.8], farol: 'redondo',
  },
  furgao: {
    cintura: 1.12,
    perfil: [[-2.06, 0.42], [-2.1, 0.7], [-2.08, 1.12], [1.62, 1.12], [1.93, 0.99], [2.07, 0.8], [2.1, 0.42]],
    colunas: [[-2.04, -1.94], [-0.72, -0.72], [0.46, 0.46], [1.62, 1.16]],
    laterais: ['chapa', 'chapa', 'vidro'],
    afinaTeto: 0.12, abaulado: 0.13, motoristaZ: 0.86, portas: [-0.72, 0.46, 1.42], farol: 'redondo',
  },
  viatura: {
    cintura: 0.93,
    perfil: [[-2.05, 0.42], [-2.1, 0.72], [-2.02, 0.93], [0.98, 0.93], [1.84, 0.84], [2.05, 0.71], [2.1, 0.42]],
    colunas: [[-1.42, -0.94], [-0.18, -0.18], [0.98, 0.44]],
    laterais: ['vidro', 'vidro'],
    afinaTeto: 0.18, abaulado: 0.05, motoristaZ: 0.14, portas: [-0.94, -0.18, 0.82], farol: 'quadrado',
  },
};

/** Altura do fundo da carroceria e raio extra das caixas de roda. */
const FUNDO = 0.25;
const FOLGA_RODA = 0.05;
const LARGURA_PNEU = 0.19;
/** A carroceria balança em volta desta altura. */
const PIVO = 0.38;
const COR = {
  plastico: '#23272b', escuro: '#15181b', cromado: '#c3c9cc', vidro: '#2f4a56', farol: '#fff3cf', pisca: '#f08a24',
  lanterna: '#a3201b', banco: '#6f5f50', placa: '#dfe3e4', madeira: '#9a6236', emenda: '#2b2f33',
  liga: '#c9cfd2', azul: '#1b2f66', amarelo: '#f2c230',
} as const;
const ALFA_VIDRO = FEITIO.vidro;
/** Cores que já dizem do que a peça é feita. */
const FEITIO_DA_COR: Readonly<Record<string, NomeFeitio>> = {
  [COR.cromado]: 'cromado', [COR.farol]: 'farol', [COR.pisca]: 'lente', [COR.lanterna]: 'lente', [COR.placa]: 'placa', [COR.azul]: 'pintado', [COR.liga]: 'pintado', [COR.amarelo]: 'pintado',
};

type Traco = readonly [number, number, number, number];
/** Largura e traços [x0, y0, x1, y1] de cada letra de POLÍCIA, para altura 1. */
const LETRAS: readonly (readonly [number, readonly Traco[]])[] = [
  [0.6, [[0, 0, 0.18, 1], [0.18, 0.84, 0.6, 1], [0.18, 0.36, 0.6, 0.52], [0.43, 0.52, 0.6, 0.84]]],
  [0.64, [[0, 0, 0.18, 1], [0.46, 0, 0.64, 1], [0.18, 0.84, 0.46, 1], [0.18, 0, 0.46, 0.16]]],
  [0.54, [[0, 0, 0.18, 1], [0.18, 0, 0.54, 0.16]]],
  [0.18, [[0, 0, 0.18, 1], [0.04, 1.08, 0.24, 1.22]]],
  [0.58, [[0, 0, 0.18, 1], [0.18, 0.84, 0.58, 1], [0.18, 0, 0.58, 0.16]]],
  [0.18, [[0, 0, 0.18, 1]]],
  [0.64, [[0, 0, 0.18, 1], [0.46, 0, 0.64, 1], [0.18, 0.84, 0.46, 1], [0.18, 0.4, 0.46, 0.55]]],
];
const ENTRE_LETRAS = 0.16;

/** Giroflex: dois lampejos vermelhos e depois dois azuis. `agora` em milissegundos. */
export function lampejo(agora: number, cor: 'vermelho' | 'azul'): boolean {
  const t = (((agora + (cor === 'azul' ? 300 : 0)) % 600) + 600) % 600;
  return t < 90 || (t > 150 && t < 240);
}

/** Junta peças em uma geometria só, com cor RGBA por vértice (o alfa deixa o vidro transparente). */
export class Pecas {
  private readonly opacas: BufferGeometry[] = [];
  private readonly vidros: BufferGeometry[] = [];
  private solta: string | undefined;
  private readonly marcadas: { peca: string; lugar: number }[] = [];

  /** Com `feitios`, o alfa de cada peça opaca diz o acabamento dela (ver `FEITIO`). */
  constructor(private readonly feitios = false) {}

  /** O que `montar` puser faz parte da peça `id`, que pode cair. Só peças opacas. */
  soltavel(id: IdPecaCarro | typeof TRINCA, montar: () => void): this {
    this.solta = id;
    montar();
    this.solta = undefined;
    return this;
  }

  /** Onde cada peça que pode cair ficou na geometria montada. */
  trechos(): Trecho[] {
    let de = 0;
    const inicio = this.opacas.map((g) => {
      const aqui = de;
      de += g.getAttribute('position').count;
      return aqui;
    });
    return this.marcadas.map(({ peca, lugar }) => (
      { peca, de: inicio[lugar]!, quantos: this.opacas[lugar]!.getAttribute('position').count, indiceDe: 0, indices: 0 }
    ));
  }

  por(geometria: BufferGeometry, cor: string, x = 0, y = 0, z = 0, alfa = 1): this {
    const vidro = alfa < 1;
    const g = geometria.index ? geometria.toNonIndexed() : geometria;
    g.deleteAttribute('uv');
    const c = new Color(cor);
    if (this.feitios && alfa === 1) alfa = FEITIO[FEITIO_DA_COR[cor] ?? 'fosco'];
    const n = g.getAttribute('position').count;
    const cores = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) cores.set([c.r, c.g, c.b, alfa], i * 4);
    g.setAttribute('color', new BufferAttribute(cores, 4));
    if (this.solta) this.marcadas.push({ peca: this.solta, lugar: this.opacas.length });
    (vidro ? this.vidros : this.opacas).push(g.translate(x, y, z));
    return this;
  }

  caixa(cor: string, larg: number, alt: number, prof: number, x: number, y: number, z: number): this {
    // No carro as peças compridas precisam de dobras para acompanhar a curva da chapa.
    const partes = (v: number): number => (this.feitios ? Math.max(1, Math.round(v / 0.45)) : 1);
    return this.por(new BoxGeometry(larg, alt, prof, partes(larg), partes(alt * 2), partes(prof)), cor, x, y, z);
  }

  cano(cor: string, a: V, b: V, raio: number, lados = 5): this {
    const de = new Vector3(...a);
    const direcao = new Vector3(...b).sub(de);
    const g = new CylinderGeometry(raio, raio, direcao.length(), lados);
    g.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), direcao.clone().normalize()));
    const meio = de.addScaledVector(direcao, 0.5);
    return this.por(g, cor, meio.x, meio.y, meio.z);
  }

  /**
   * Escreve POLÍCIA com retângulos finos, sem textura. `lugar` recebe o ponto na folha (x para a
   * direita de quem lê, y para cima) e devolve o ponto no veículo.
   */
  policia(cor: string, altura: number, lugar: (x: number, y: number) => V): this {
    const largura = LETRAS.reduce((soma, [l]) => soma + l + ENTRE_LETRAS, -ENTRE_LETRAS);
    const pontos: number[] = [];
    let inicio = -largura / 2;
    for (const [larg, tracos] of LETRAS) {
      for (const [x0, y0, x1, y1] of tracos) {
        const v = (x: number, y: number): V => lugar((inicio + x) * altura, (y - 0.5) * altura);
        const [a, b, c, d] = [v(x0, y0), v(x1, y0), v(x1, y1), v(x0, y1)];
        pontos.push(...a, ...b, ...c, ...a, ...c, ...d);
      }
      inicio += larg + ENTRE_LETRAS;
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
    g.computeVertexNormals();
    return this.por(g, cor);
  }

  /** O vidro vai por último: assim ele se mistura com os bancos já desenhados atrás dele. */
  montar(): BufferGeometry {
    return mergeGeometries([...this.opacas, ...this.vidros]);
  }
}

/** Sólido de 8 cantos: 4 embaixo e 4 em cima, na mesma ordem em volta. */
function bloco(baixo: readonly V[], cima: readonly V[]): BufferGeometry {
  const p = [...baixo, ...cima].map((v) => new Vector3(...v));
  const centro = p.reduce((s, v) => s.add(v), new Vector3()).divideScalar(p.length);
  const pontos: number[] = [];
  for (const face of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
    const [a, b, c, d] = face.map((i) => p[i] ?? centro) as [Vector3, Vector3, Vector3, Vector3];
    const normal = c.clone().sub(a).cross(d.clone().sub(b));
    const paraFora = normal.dot(a.clone().add(c).multiplyScalar(0.5).sub(centro)) > 0;
    for (const v of paraFora ? [a, b, c, a, c, d] : [a, c, b, a, d, c]) pontos.push(v.x, v.y, v.z);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pontos), 3));
  g.computeVertexNormals();
  return g;
}

/** Parte de baixo: o contorno de lado, com as caixas de roda recortadas, esticado na largura. */
function parteBaixa(f: FichaCarro, t: Tracado): BufferGeometry {
  const forma = new Shape();
  const tras = t.perfil[0]?.[0] ?? 0;
  const frente = t.perfil.at(-1)?.[0] ?? 0;
  forma.moveTo(tras + 0.04, FUNDO);
  for (const [z, y] of t.perfil) forma.lineTo(z, y);
  forma.lineTo(frente - 0.04, FUNDO);
  const raio = f.raioRoda + FOLGA_RODA;
  const inicio = Math.asin((FUNDO - f.raioRoda) / raio);
  for (const eixo of [f.eixo, -f.eixo]) {
    const passos = 8;
    for (let k = 0; k <= passos; k++) {
      const a = inicio + (k / passos) * (Math.PI - 2 * inicio);
      forma.lineTo(eixo + Math.cos(a) * raio, f.raioRoda + Math.sin(a) * raio);
    }
  }
  forma.closePath();
  const canto = 0.07;
  const g = new ExtrudeGeometry(forma, {
    depth: f.larg - 2 * canto, bevelEnabled: true, bevelThickness: canto, bevelSize: canto * 0.8,
    bevelOffset: -canto * 0.8, bevelSegments: 2, steps: 1,
  });
  g.deleteAttribute('uv');
  g.rotateY(-Math.PI / 2).translate(f.larg / 2 - canto, 0, 0);
  return g;
}

/** Constrói um tipo de carro. A lataria recebe a cor de cada carro; os detalhes têm cor própria. */
function construir(f: FichaCarro, malha: number = CARRO_VISUAL.malha): Carroceria {
  const t = TRACADOS[f.forma];
  const chapas: BufferGeometry[] = [parteBaixa(f, t)];
  const d = new Pecas(true);
  const curvas: Curvas = { cintura: t.cintura, capoDe: (t.perfil.at(-4) ?? [0])[0] };
  const meia = f.larg / 2;
  const base = meia - 0.06;
  const topo = meia - t.afinaTeto;
  const yTeto = f.alt - t.abaulado - 0.04;
  const y0 = t.cintura - 0.03;
  const primeira = t.colunas[0] ?? [0, 0];
  const ultima = t.colunas.at(-1) ?? [0, 0];

  // Ponto da lateral da cabine: `a` 0 na cintura e 1 no teto; `dentro` afasta para o interior.
  const ponto = (lado: number, coluna: readonly [number, number], a: number, dz = 0, dentro = 0): V => [
    lado * (base + (topo - base) * a - dentro), y0 + (yTeto - y0) * a, coluna[0] + (coluna[1] - coluna[0]) * a + dz,
  ];
  for (const lado of [-1, 1]) {
    t.colunas.forEach((c, i) => {
      const ponta = i === 0 || i === t.colunas.length - 1;
      const g = ponta ? 0.045 : 0.035;
      const anel = (a: number): V[] => [
        ponto(lado, c, a, -g), ponto(lado, c, a, g), ponto(lado, c, a, g, 0.06), ponto(lado, c, a, -g, 0.06),
      ];
      chapas.push(bloco(anel(0), anel(1)));
    });
    t.laterais.forEach((tipo, i) => {
      const a = t.colunas[i];
      const b = t.colunas[i + 1];
      if (!a || !b) return;
      const recuo = tipo === 'vidro' ? 0.02 : 0.004;
      const anel = (h: number): V[] => [
        ponto(lado, a, h, 0, recuo), ponto(lado, b, h, 0, recuo), ponto(lado, b, h, 0, recuo + 0.02), ponto(lado, a, h, 0, recuo + 0.02),
      ];
      const g = bloco(anel(0), anel(1));
      if (tipo === 'vidro') d.por(g, COR.vidro, 0, 0, 0, ALFA_VIDRO);
      else chapas.push(g);
    });
  }
  // Vidros da frente e de trás.
  for (const [coluna, s] of [[ultima, 1], [primeira, -1]] as const) {
    const curvo = CARRO_VISUAL.vidroCurvo * (s > 0 ? 1 : 0.3);
    d.por(superficie(6, 2, (u, v) => {
      const a = 0.05 + 0.95 * v;
      const [x, y, z] = ponto(1, coluna, a, 0, 0.03);
      const k = (u * 2 - 1) * s;
      return [x * k, y, z + s * curvo * (1 - k * k) * (1 - a * 0.5)];
    }), COR.vidro, 0, 0, 0, ALFA_VIDRO);
    // Moldura de borracha embaixo do vidro.
    const [x, y, z] = ponto(1, coluna, 0.05);
    d.por(superficie(6, 1, (u, v) => {
      const k = (u * 2 - 1) * s;
      return [(x - 0.02) * k, y - 0.03 + v * 0.05, z + s * (0.012 + (1 - v) * 0.03 + curvo * (1 - k * k))];
    }), COR.plastico);
  }
  // Teto: uma casca abaulada que desce até a calha, em cima das colunas.
  const [zt, zf] = [primeira[1] - 0.07, ultima[1] + 0.07];
  chapas.push(superficie(8, 7, (u, v) => {
    const [a, b] = [u * 2 - 1, 1 - v * 2];
    const x = Math.sign(a) * Math.abs(a) ** 0.8;
    const z = Math.sign(b) * Math.abs(b) ** 0.75;
    const alto = (1 - Math.abs(x) ** 3.2) * (1 - Math.abs(z) ** 4);
    // Em planta, os cantos também são redondos, e o meio avança junto com os vidros.
    const avanco = CARRO_VISUAL.vidroCurvo * (z > 0 ? 0.5 : 0.15) * (1 - x * x) * z;
    return [x * (topo + 0.02), yTeto - 0.03 + alto ** 0.5 * (f.alt - yTeto + 0.03), (zt + zf) / 2 + (z * (zf - zt)) / 2 + avanco];
  }));
  // O forro fecha a casca por baixo; sem ele o teto não faria sombra.
  chapas.push(superficie(1, 1, (u, v) => [(u * 2 - 1) * (topo + 0.02), yTeto - 0.03, zt + v * (zf - zt)]));

  // Miolo escuro: tampa o vão das caixas de roda e o fundo.
  d.caixa(COR.escuro, f.larg - 0.46, 0.42, f.comp - 0.5, 0, FUNDO + 0.21 - 0.03, 0);

  // Interior: assoalho escuro na cintura, painel, bancos e volante.
  const zPainel = ultima[0] - 0.2;
  const comprimento = ultima[0] - primeira[0] - 0.12;
  d.caixa(COR.escuro, base * 2 - 0.12, 0.02, comprimento, 0, t.cintura + 0.006, (ultima[0] + primeira[0]) / 2);
  d.caixa(COR.plastico, base * 2 - 0.16, 0.07, 0.24, 0, t.cintura + 0.04, zPainel);
  for (const lado of [-1, 1]) {
    d.caixa(COR.banco, 0.46, 0.26, 0.11, lado * 0.36, t.cintura + 0.12, t.motoristaZ - 0.2);
    d.caixa(COR.banco, 0.24, 0.12, 0.08, lado * 0.36, t.cintura + 0.32, t.motoristaZ - 0.21);
  }
  if (t.laterais.length > 1 && f.forma !== 'furgao') {
    d.caixa(COR.banco, base * 2 - 0.3, 0.22, 0.12, 0, t.cintura + 0.1, t.motoristaZ - 0.98);
  }
  d.por(new TorusGeometry(0.15, 0.016, 4, 12).rotateX(-0.45), COR.escuro, 0.36, t.cintura + 0.13, t.motoristaZ + 0.38);

  // Para-choques: são eles que chegam ao comprimento da ficha.
  const larguraPonta = f.larg * 0.95;
  const metal = f.forma === 'seda' || f.forma === 'perua' || f.forma === 'furgao' ? COR.cromado : COR.plastico;
  const profundidade = f.comp / 2 - Math.abs(t.perfil.at(-1)?.[0] ?? 0) + 0.06;
  for (const s of [-1, 1]) {
    // Alma do para-choque: aparece quando a capa cai.
    d.por(new PlaneGeometry(larguraPonta - 0.3, 0.07).rotateY(s > 0 ? 0 : Math.PI), COR.escuro, 0, 0.42, s * (f.comp / 2 - profundidade + 0.03));
    d.soltavel(s > 0 ? 'parachoqueF' : 'parachoqueT', () => {
      const [fora, dentro] = [f.comp / 2, f.comp / 2 - profundidade];
      const corte = [[dentro, 0.34], [fora - 0.03, 0.345], [fora, 0.385], [fora, 0.445], [fora - 0.025, 0.485], [dentro, 0.49]] as const;
      d.por(barra(corte.map(([z, y]) => [s * z, y] as const), larguraPonta, 8), metal);
      for (const lado of [-1, 1]) d.caixa(metal, 0.05, 0.12, 0.26, lado * (meia - 0.05), 0.42, s * (f.comp / 2 - 0.17));
    });
    d.caixa(COR.placa, 0.38, 0.12, 0.012, 0, s > 0 ? 0.42 : 0.6, s * (f.comp / 2 + (s > 0 ? 0.008 : -0.035)));
  }

  // Frente: grade, faróis e piscas.
  const zFrente = f.comp / 2 - 0.045;
  const yFarol = f.forma === 'furgao' ? 0.76 : f.forma === 'picape' ? 0.72 : 0.61;
  const furgao = f.forma === 'furgao';
  if (!furgao) {
    d.caixa(COR.plastico, f.larg * 0.8, 0.17, 0.05, 0, yFarol, zFrente - 0.02);
    for (let k = -1; k <= 1; k++) d.caixa(COR.cromado, f.larg * 0.42, 0.012, 0.02, 0, yFarol + k * 0.045, zFrente + 0.008);
  } else {
    for (let k = 0; k < 3; k++) d.caixa(COR.plastico, 0.56, 0.025, 0.03, 0, 0.58 + k * 0.05, zFrente);
  }
  for (const lado of [-1, 1]) {
    const x = lado * f.larg * (furgao ? 0.35 : 0.33);
    // Buraco escuro atrás do farol, para quando ele cai.
    d.por(new PlaneGeometry(0.18, 0.13), COR.escuro, x, yFarol, zFrente + 0.009);
    d.soltavel(lado > 0 ? 'farolE' : 'farolD', () => {
      if (t.farol === 'redondo') {
        d.por(new CylinderGeometry(0.115, 0.115, 0.05, 11).rotateX(Math.PI / 2), COR.cromado, x, yFarol, zFrente - 0.008);
        d.por(new CylinderGeometry(0.09, 0.09, 0.03, 11).rotateX(Math.PI / 2), COR.farol, x, yFarol, zFrente + 0.012);
      } else {
        d.caixa(COR.cromado, 0.32, 0.17, 0.04, x, yFarol, zFrente - 0.004);
        d.caixa(COR.farol, 0.28, 0.13, 0.03, x, yFarol, zFrente + 0.01);
      }
    });
    d.caixa(COR.pisca, 0.1, 0.05, 0.03, x, yFarol - (furgao ? 0.18 : 0.115), zFrente + 0.005);
    // Lente apagada; a luz de freio acesa é outra malha, um pouco à frente.
    const l = lanterna(f, lado);
    d.caixa(COR.lanterna, l.larg, l.alt, 0.04, l.x, l.y, l.z + 0.014);
    d.caixa(COR.pisca, l.larg, 0.05, 0.04, l.x, l.y - l.alt / 2 - 0.025, l.z + 0.014);

    // Lado: emendas das portas, maçanetas, friso, caixa de ar e retrovisor.
    const altura = t.cintura - 0.4;
    for (const z of t.portas) {
      // Junto à roda a emenda para em cima da caixa de roda.
      const naRoda = Math.abs(Math.abs(z) - f.eixo) < f.raioRoda + FOLGA_RODA + 0.02;
      const embaixo = naRoda ? f.raioRoda * 2 + 0.09 : 0.36;
      d.caixa(COR.emenda, 0.022, t.cintura - 0.05 - embaixo, 0.012, lado * (meia + 0.001), (t.cintura - 0.05 + embaixo) / 2, z);
    }
    t.portas.slice(0, -1).forEach((z) => {
      d.caixa(COR.cromado, 0.03, 0.026, 0.13, lado * (meia + 0.01), t.cintura - 0.13, z + 0.15);
    });
    const entreRodas = 2 * (f.eixo - f.raioRoda - FOLGA_RODA) - 0.06;
    d.caixa(COR.plastico, 0.02, 0.09, entreRodas, lado * (meia - 0.004), FUNDO + 0.08, 0);
    if (f.forma !== 'viatura') d.caixa(f.forma === 'perua' ? COR.madeira : COR.plastico, 0.016, f.forma === 'perua' ? 0.15 : 0.03, entreRodas,
      lado * (meia + 0.001), FUNDO + altura * 0.72, 0);
    const zEspelho = ultima[0] - 0.16;
    d.soltavel(lado > 0 ? 'retrovisorE' : 'retrovisorD', () => {
      d.cano(COR.plastico, [lado * (base - 0.02), t.cintura + 0.04, zEspelho], [lado * (meia + 0.07), t.cintura + 0.1, zEspelho], 0.014, 4);
      d.caixa(COR.plastico, 0.15, 0.11, 0.05, lado * (meia + 0.08), t.cintura + 0.12, zEspelho);
    });
  }
  // Limpadores.
  for (const x of [-0.12, 0.42]) {
    d.cano(COR.escuro, [x, t.cintura + 0.045, ultima[0] + 0.015], [x - 0.34, t.cintura + 0.1, ultima[0] - 0.005], 0.008, 3);
  }

  if (f.forma === 'viatura') pintarViatura(f, t, d);
  if (f.forma === 'picape') montarCacamba(f, t, chapas, d);
  if (f.forma === 'perua') {
    for (const lado of [-1, 1]) d.cano(COR.cromado, [lado * 0.5, f.alt - 0.012, -1.5], [lado * 0.5, f.alt - 0.012, 0.1], 0.012, 4);
  }
  if (furgao) {
    // Faixa clara nas laterais e portas traseiras.
    for (const lado of [-1, 1]) d.caixa('#f5f0e4', 0.012, 0.1, 3.0, lado * (meia + 0.001), 0.98, -0.42);
    d.caixa(COR.emenda, 0.012, 0.62, 0.01, 0, 0.88, -f.comp / 2 + 0.012);
  }
  // Trincas do para-brisa, saindo de um ponto: riscos finos um pouco à frente do vidro.
  const noVidro = (x: number, a: number): V => {
    const [, y, z] = ponto(1, ultima, a);
    return [x, y, z + 0.012];
  };
  d.soltavel(TRINCA, () => {
    for (let k = 0; k < 9; k++) {
      const giro = (k / 9) * Math.PI * 2 + (k % 3) * 0.2;
      const longe = 0.2 + (k % 4) * 0.09;
      const [cx, ca] = [0.22, 0.52];
      const fim = (r: number, g: number): V => noVidro(cx + Math.cos(g) * r, Math.min(0.96, Math.max(0.1, ca + Math.sin(g) * r * 1.9)));
      d.cano('#eef4f5', noVidro(cx, ca), fim(longe, giro), 0.0035, 3);
      if (k % 2 === 0) d.cano('#eef4f5', fim(longe * 0.55, giro), fim(longe * 0.5, giro + 0.7), 0.003, 3);
    }
  });

  // Capô: chapa solta por cima da carroceria, com o vão do motor escuro embaixo.
  const dobra = t.perfil.at(-4) ?? [0, 0];
  const bico = t.perfil.at(-3) ?? [0, 0];
  const noCapo = (a: number, meiaLarg: number, alto: number): V[] => {
    const [z, y] = [dobra[0] + (bico[0] - dobra[0]) * a, dobra[1] + (bico[1] - dobra[1]) * a + alto];
    return [[-meiaLarg, y, z], [meiaLarg, y, z]];
  };
  const tampa = (de: number, ate: number, baixo: number, alto: number): BufferGeometry => {
    const l = meia - 0.13;
    const volta = (h: number): V[] => {
      const [a, b] = noCapo(de, l, h);
      const [e, c] = noCapo(ate, l * 0.97, h);
      return [a!, b!, c!, e!];
    };
    return bloco(volta(baixo), volta(alto));
  };
  const [fundoDe, fundoAte] = [noCapo(0.12, 0, 0.004)[0]!, noCapo(0.93, 0, 0.004)[0]!];
  const [descida, avanco] = [fundoDe[1] - fundoAte[1], fundoAte[2] - fundoDe[2]];
  d.por(
    new PlaneGeometry(2 * (meia - 0.2), Math.hypot(descida, avanco)).rotateX(-Math.PI / 2 + Math.atan2(descida, avanco)),
    COR.escuro, 0, (fundoDe[1] + fundoAte[1]) / 2, (fundoDe[2] + fundoAte[2]) / 2,
  );
  chapas.splice(0, chapas.length, ...chapas.map((g) => chaparia(g, f, curvas, malha)));
  const nosDetalhes = d.trechos();
  const antes = chapas.reduce((n, g) => n + g.getAttribute('position').count, 0);
  const capo = chaparia(tampa(0.06, 0.99, -0.006, 0.014), f, curvas, malha);
  chapas.push(capo);
  const naLataria: Trecho[] = [{ peca: 'capo', de: antes, quantos: capo.getAttribute('position').count, indiceDe: 0, indices: 0 }];
  const detalhes = moldarGeometria(d.montar(), f, curvas);
  return { lataria: mergeGeometries(chapas), detalhes, naLataria, nosDetalhes, capo: { y: dobra[1], z: dobra[0] } };
}

function montarCacamba(f: FichaCarro, t: Tracado, chapas: BufferGeometry[], d: Pecas): void {
  const fundo = 0.74;
  const alto = t.cintura + 0.01;
  const comeco = -0.6;
  const fim = -f.comp / 2 + 0.05;
  const meia = f.larg / 2;
  const chapa = (l: number, p: number, x: number, z: number): void => {
    const g = new BoxGeometry(l, alto - fundo + 0.06, p).toNonIndexed();
    g.deleteAttribute('uv');
    chapas.push(g.translate(x, (alto + fundo - 0.06) / 2, z));
  };
  for (const lado of [-1, 1]) {
    chapa(0.07, comeco - fim - 0.02, lado * (meia - 0.075), (comeco + fim) / 2);
    // Borracha na borda de cima.
    d.caixa(COR.plastico, 0.09, 0.025, comeco - fim, lado * (meia - 0.075), alto + 0.008, (comeco + fim) / 2);
  }
  chapa(f.larg - 0.16, 0.06, 0, fim + 0.03);
  d.caixa(COR.plastico, f.larg - 0.22, 0.02, comeco - fim - 0.08, 0, fundo + 0.012, (comeco + fim) / 2 + 0.02);
  for (let k = -1.5; k <= 1.5; k++) d.caixa(COR.escuro, 0.05, 0.02, comeco - fim - 0.12, k * 0.36, fundo + 0.03, (comeco + fim) / 2 + 0.02);
  // Santantônio atrás da cabine e estepe na caçamba.
  for (const lado of [-1, 1]) {
    d.cano(COR.plastico, [lado * 0.6, fundo, comeco - 0.12], [lado * 0.55, f.alt - 0.06, comeco - 0.12], 0.028);
  }
  d.cano(COR.plastico, [-0.55, f.alt - 0.06, comeco - 0.12], [0.55, f.alt - 0.06, comeco - 0.12], 0.028);
  d.por(new TorusGeometry(0.22, 0.09, 5, 11).rotateX(Math.PI / 2), COR.escuro, 0.3, fundo + 0.12, comeco - 0.5);
}

/** Meias medidas e lugar de cada lente do giroflex: vermelha à direita (-X), azul à esquerda (+X). */
const GIROFLEX = { x: 0.31, larg: 0.44, alt: 0.1, prof: 0.2, z: -0.22 } as const;

/** Faixas, letreiro e giroflex. Polícia inventada: sem brasão e sem cidade. */
function pintarViatura(f: FichaCarro, t: Tracado, d: Pecas): void {
  const meia = f.larg / 2;
  for (const lado of [-1, 1]) {
    d.caixa(COR.azul, 0.01, 0.13, 3.5, lado * (meia + 0.001), 0.775, 0);
    d.caixa(COR.amarelo, 0.01, 0.035, 3.5, lado * (meia + 0.0015), 0.725, 0);
    // Na porta da frente, entre as emendas. Quem olha pelo lado +X vê a frente (+Z) à esquerda.
    d.policia(COR.azul, 0.2, (x, y) => [lado * (meia + 0.009), 0.545 + y, 0.32 - lado * x]);
  }
  // No capô, para ser lido por quem está na frente.
  const [z0, y0] = t.perfil[3] ?? [0, 0];
  const [z1, y1] = t.perfil[4] ?? [0, 0];
  const queda = (y1 - y0) / (z1 - z0);
  d.soltavel('capo', () => d.policia(COR.azul, 0.24, (x, y) => {
    const z = (z0 + z1) / 2 + 0.02 - y;
    return [x, y0 + (z - z0) * queda + 0.02, z];
  }));
  // Quebra-mato, antena e farol de busca.
  for (const lado of [-1, 1]) {
    d.cano(COR.escuro, [lado * 0.34, 0.34, f.comp / 2 + 0.005], [lado * 0.3, 0.74, f.comp / 2 + 0.005], 0.022, 6);
  }
  for (const y of [0.5, 0.72]) d.cano(COR.escuro, [-0.33, y, f.comp / 2 + 0.005], [0.33, y, f.comp / 2 + 0.005], 0.018, 6);
  d.cano(COR.escuro, [-0.45, f.alt - 0.02, -0.62], [-0.45, f.alt + 0.5, -0.78], 0.007, 3);
  d.por(new CylinderGeometry(0.06, 0.05, 0.08, 9).rotateX(Math.PI / 2), COR.cromado, meia - 0.02, t.cintura + 0.16, 0.9);
  d.por(new CylinderGeometry(0.05, 0.05, 0.01, 9).rotateX(Math.PI / 2), COR.farol, meia - 0.02, t.cintura + 0.16, 0.944);
  // Base e lentes apagadas; acesas, outra malha aparece por cima delas.
  d.caixa(COR.escuro, 1.12, 0.035, 0.24, 0, f.alt + 0.012, GIROFLEX.z);
  d.caixa(COR.cromado, 0.16, 0.09, 0.2, 0, f.alt + 0.07, GIROFLEX.z);
  d.caixa('#8c1a16', GIROFLEX.larg, GIROFLEX.alt, GIROFLEX.prof, -GIROFLEX.x, f.alt + 0.08, GIROFLEX.z);
  d.caixa('#1a3390', GIROFLEX.larg, GIROFLEX.alt, GIROFLEX.prof, GIROFLEX.x, f.alt + 0.08, GIROFLEX.z);
}

/** Lugar e tamanho da lanterna traseira. */
function lanterna(f: FichaCarro, lado: number): { x: number; y: number; z: number; larg: number; alt: number } {
  const emPe = f.forma === 'hatch' || f.forma === 'picape' || f.forma === 'furgao';
  const larg = emPe ? 0.13 : 0.3;
  return {
    x: lado * (f.larg * 0.465 - larg / 2 - 0.02), y: f.forma === 'furgao' ? 0.78 : 0.7, z: -f.comp / 2 + 0.022,
    larg, alt: emPe ? 0.2 : 0.12,
  };
}

const carrocerias = new Map<FichaCarro, Carroceria>();
function carroceriaDe(f: FichaCarro): Carroceria {
  let c = carrocerias.get(f);
  if (!c) carrocerias.set(f, (c = construir(f)));
  return c;
}

/** Lataria com menos dobras, para a qualidade de celular. Só é montada se alguém usar. */
const latariasLeves = new Map<FichaCarro, BufferGeometry>();
function latariaLeve(f: FichaCarro): BufferGeometry {
  let g = latariasLeves.get(f);
  if (!g) latariasLeves.set(f, (g = construir(f, CARRO_VISUAL.malhaLeve).lataria));
  return g;
}

/** Passos curtos que adiantam os modelos no carregamento, para a tela não travar quando o trânsito for criado. */
export const passosDosCarros = (): (() => unknown)[] =>
  CARROS.flatMap((f) => [() => carroceriaDe(f), () => chapasDe(carroceriaDe(f))]);

/** Roda de raio 1: a largura é real, o raio vem da escala. `simples`: menos faces, para celular. */
function geometriaRoda(simples: boolean): BufferGeometry {
  const p = new Pecas(true);
  const deitar = (g: BufferGeometry): BufferGeometry => g.rotateZ(Math.PI / 2);
  if (simples) {
    p.por(deitar(new CylinderGeometry(0.97, 0.97, LARGURA_PNEU, 12)), '#1e2124');
    p.por(deitar(new CylinderGeometry(0.64, 0.64, LARGURA_PNEU + 0.012, 8)), '#b9c0c4');
    for (const s of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        const furo = new PlaneGeometry(0.24, 0.2).rotateY((s * Math.PI) / 2).rotateX(-a);
        p.por(furo, '#3a4046', s * (LARGURA_PNEU / 2 + 0.01), Math.cos(a) * 0.4, Math.sin(a) * 0.4);
      }
    }
    return p.montar();
  }
  p.por(pneu(LARGURA_PNEU, 18), '#1b1d1f');
  for (const s of [-1, 1]) {
    p.por(aro(LARGURA_PNEU, 14, s), COR.liga);
    // Disco escuro lá no fundo, e os raios por cima.
    p.por(deitar(new CylinderGeometry(0.57, 0.57, 0.004, 12)), '#22262a', s * LARGURA_PNEU * 0.18);
    for (let k = 0; k < 5; k++) p.por(raioDaRoda(LARGURA_PNEU, s, (k / 5) * Math.PI * 2), COR.liga);
    p.por(cubo(LARGURA_PNEU, s), COR.liga);
  }
  return p.montar();
}

/** Meio corpo visível acima da cintura do carro. A origem fica na cintura, no lugar do banco. */
function geometriaMotorista(policial: boolean): BufferGeometry {
  const pele = '#a8693f';
  const camisa = policial ? COR.azul : '#e8dcc3';
  const p = new Pecas();
  p.por(new CylinderGeometry(0.15, 0.14, 0.2, 8).scale(1.15, 1, 0.7), camisa, 0, 0.08, -0.05);
  p.por(new CylinderGeometry(0.045, 0.05, 0.07, 6), pele, 0, 0.2, -0.04);
  p.por(new SphereGeometry(0.085, 10, 7).scale(0.92, 1.1, 1), pele, 0, 0.285, -0.03);
  p.por(new SphereGeometry(0.09, 10, 5, 0, Math.PI * 2, 0, Math.PI * 0.5).scale(0.95, 1, 1), policial ? '#14204a' : '#2a1c14', 0, 0.3, -0.045);
  if (policial) {
    p.caixa('#14204a', 0.15, 0.015, 0.09, 0, 0.315, 0.07); // aba do quepe
    p.por(new CylinderGeometry(0.158, 0.15, 0.13, 8).scale(1.15, 1, 0.74), COR.amarelo, 0, 0.09, -0.05); // colete
  }
  for (const s of [-1, 1]) p.cano(camisa, [s * 0.17, 0.12, -0.03], [s * 0.15, 0.03, 0.16], 0.042).cano(pele, [s * 0.15, 0.03, 0.16], [s * 0.11, 0.15, 0.36], 0.032);
  return p.montar();
}

const RODAS = [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const;

/** Desenha todos os carros da rua com poucos comandos: uma malha instanciada por tipo de peça. */
export class DesenhoCarros {
  readonly grupo = new Group();
  private readonly latarias: InstancedMesh[] = [];
  private readonly detalhes: InstancedMesh[] = [];
  private readonly rodas: InstancedMesh;
  private readonly freios: InstancedMesh;
  private readonly azuis: InstancedMesh;
  private readonly motoristas: InstancedMesh;
  private readonly policiais: InstancedMesh;
  private readonly amassados: CarrosAmassados;
  private readonly quantos: number[] = CARROS.map(() => 0);
  private readonly cores = new Map<string, Color>();

  // Reaproveitados a cada quadro, para não criar lixo de memória.
  private readonly carro = new Matrix4();
  private readonly corpo = new Matrix4();
  private readonly m = new Matrix4();
  private readonly n = new Matrix4();

  constructor(private readonly maximo: number) {
    this.grupo.name = 'carros';
    const pintura = new MaterialLataria();
    const pecas = new MaterialPecasCarro(true);
    const opaco = new MaterialPecasCarro(false);
    const luz = new MeshStandardMaterial({ color: '#8a0c06', emissive: '#ff0a04', emissiveIntensity: 1.1 });
    const criar = (nome: string, g: BufferGeometry, material: MeshStandardMaterial, n: number, sombra: boolean): InstancedMesh => {
      const malha = new InstancedMesh(g, material, n);
      malha.name = nome;
      malha.count = 0;
      malha.visible = false;
      malha.castShadow = sombra;
      malha.receiveShadow = true;
      // Os carros se espalham em volta do jogador: testar a visão do conjunto não ajudaria.
      malha.frustumCulled = false;
      malha.instanceMatrix.setUsage(DynamicDrawUsage);
      this.grupo.add(malha);
      return malha;
    };
    const branco = new Color('#ffffff');
    const tipos = CARROS.map(carroceriaDe);
    // As trincas do vidro ficam só nos amassados.
    this.amassados = new CarrosAmassados(tipos, pintura, pecas);
    this.grupo.add(this.amassados.grupo);
    for (const [i, f] of CARROS.entries()) {
      const g = tipos[i]!;
      const lataria = comModeloLeve(criar(`lataria-${f.forma}`, g.lataria, pintura, maximo, true), (simples) => (simples ? latariaLeve(f) : g.lataria));
      for (let i = 0; i < maximo; i++) lataria.setColorAt(i, branco);
      lataria.instanceColor?.setUsage(DynamicDrawUsage);
      this.latarias.push(lataria);
      this.detalhes.push(criar(`detalhes-${f.forma}`, semTrechos(g.detalhes, g.nosDetalhes.filter((t) => t.peca === TRINCA)), pecas, maximo, false));
    }
    const rodas = [geometriaRoda(false), geometriaRoda(true)] as const;
    this.rodas = comModeloLeve(criar('rodas', rodas[0], opaco, maximo * 4, true), (simples) => rodas[simples ? 1 : 0]);
    this.motoristas = criar('motoristas', geometriaMotorista(false), opaco, maximo, false);
    this.policiais = criar('policiais', geometriaMotorista(true), opaco, maximo, false);
    this.freios = criar('freios', new BoxGeometry(1, 1, 1), luz, maximo * 3, false);
    const azul = new MeshStandardMaterial({ color: '#06106a', emissive: '#1040ff', emissiveIntensity: 2 });
    this.azuis = criar('sirene-azul', new BoxGeometry(1, 1, 1), azul, maximo, false);
  }

  /** `agora` (ms) só serve para o pisca do giroflex. */
  atualizar(poses: readonly PoseCarro[], agora = performance.now()): void {
    const { carro, corpo, m, n, quantos } = this;
    quantos.fill(0);
    let rodas = 0;
    let freios = 0;
    let motoristas = 0;
    let policiais = 0;
    let azuis = 0;
    const vermelhoAceso = lampejo(agora, 'vermelho');
    const azulAceso = lampejo(agora, 'azul');
    const total = Math.min(poses.length, this.maximo);
    this.amassados.comecarQuadro();
    // De trás para a frente: o carro do jogador é o último da lista e tem a primeira vaga entre os amassados.
    for (let i = total - 1; i >= 0; i--) {
      const p = poses[i];
      const f = p && CARROS[p.tipo];
      const lataria = p && this.latarias[p.tipo];
      const detalhes = p && this.detalhes[p.tipo];
      if (!p || !f || !lataria || !detalhes || !podeAparecer(p, FOLGA_DA_VISTA)) continue;

      carro.makeRotationY(p.angulo).multiply(m.makeRotationX(-p.ladeira)).setPosition(p.x, p.y, p.z);
      // A carroceria balança em volta do pivô; as rodas ficam no chão.
      corpo.makeTranslation(0, PIVO, 0).multiply(m.makeRotationX(p.arfagem)).multiply(m.makeRotationZ(p.rolagem));
      corpo.multiply(m.makeTranslation(0, -PIVO, 0)).premultiply(carro);
      const dano = p.dano && temDano(p.dano) ? p.dano : null;
      if (!dano || !this.amassados.desenhar(dano, p.tipo, corpo, this.cor(p.cor))) {
        const k = quantos[p.tipo] ?? 0;
        quantos[p.tipo] = k + 1;
        lataria.setMatrixAt(k, corpo);
        lataria.setColorAt(k, this.cor(p.cor));
        detalhes.setMatrixAt(k, corpo);
      }

      const x = f.larg / 2 - LARGURA_PNEU / 2 - 0.012;
      for (const [lado, frente] of RODAS) {
        m.makeRotationY(frente > 0 ? p.esterco : 0).multiply(n.makeRotationX(p.rodas));
        m.multiply(n.makeScale(1, f.raioRoda, f.raioRoda)).setPosition(lado * x, f.raioRoda, frente * f.eixo);
        this.rodas.setMatrixAt(rodas++, m.premultiply(carro));
      }
      // Traseira muito amassada: a luz de freio não acende mais.
      if (p.freando && (dano?.regioes.tras ?? 0) < AMASSADO_CARRO.lanterna) {
        for (const l of LANTERNAS[p.tipo] ?? []) {
          m.makeScale(l.larg, l.alt, 0.012).setPosition(l.x, l.y, l.z - 0.012);
          this.freios.setMatrixAt(freios++, m.premultiply(corpo));
        }
      }
      if (p.motorista) {
        const t = TRACADOS[f.forma];
        // O volante fica à esquerda de quem dirige, que é o +X.
        m.makeTranslation(0.36, t.cintura, t.motoristaZ);
        m.premultiply(corpo);
        if (f.forma === 'viatura') this.policiais.setMatrixAt(policiais++, m);
        else this.motoristas.setMatrixAt(motoristas++, m);
      }
      if (p.sirene && f.forma === 'viatura' && (vermelhoAceso || azulAceso)) {
        const g = GIROFLEX;
        m.makeScale(g.larg + 0.012, g.alt + 0.012, g.prof + 0.012);
        m.setPosition(vermelhoAceso ? -g.x : g.x, f.alt + 0.08, g.z).premultiply(corpo);
        if (vermelhoAceso) this.freios.setMatrixAt(freios++, m);
        else this.azuis.setMatrixAt(azuis++, m);
      }
    }
    for (let t = 0; t < this.latarias.length; t++) {
      this.mostrar(this.latarias[t], quantos[t] ?? 0);
      this.mostrar(this.detalhes[t], quantos[t] ?? 0);
    }
    this.amassados.terminarQuadro();
    this.mostrar(this.rodas, rodas);
    this.mostrar(this.freios, freios);
    this.mostrar(this.motoristas, motoristas);
    this.mostrar(this.policiais, policiais);
    this.mostrar(this.azuis, azuis);
  }

  /** Peça de um carro deste tipo e cor, pronta para voar. O centro é no espaço do carro. */
  soltarPeca(tipo: number, id: string, cor: string): ReturnType<CarrosAmassados['soltarPeca']> {
    return this.amassados.soltarPeca(tipo, id, cor);
  }

  private mostrar(malha: InstancedMesh | undefined, quantos: number): void {
    if (!malha) return;
    malha.count = quantos;
    malha.visible = quantos > 0;
    if (quantos === 0) return;
    // Só manda para a placa de vídeo a parte da lista em uso.
    for (const lista of [malha.instanceMatrix, malha.instanceColor]) {
      if (!lista) continue;
      lista.clearUpdateRanges();
      lista.addUpdateRange(0, quantos * lista.itemSize);
      lista.needsUpdate = true;
    }
  }

  private cor(texto: string): Color {
    let cor = this.cores.get(texto);
    if (!cor) this.cores.set(texto, (cor = new Color(texto)));
    return cor;
  }
}

/** Lanternas de cada tipo, calculadas uma vez. */
const LANTERNAS = CARROS.map((f) => {
  const t = TRACADOS[f.forma];
  return [-1, 1].map((lado) => {
    const l = lanterna(f, lado);
    const [x, y, z] = moldar([l.x, l.y, l.z], f, { cintura: t.cintura, capoDe: (t.perfil.at(-4) ?? [0])[0] });
    return { ...l, x, y, z };
  });
});
