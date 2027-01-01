import {
  BufferAttribute, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Line3, Matrix4, Mesh, MeshStandardMaterial,
  SphereGeometry, Vector3, type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FORMA_POLICIA, formaDaRua, FORMAS, FORMAS_DA_RUA, raioPneu, type FormaMoto, type FormaRua } from '../config/motos';
import { FOLGA_DA_VISTA, LEVEZA } from '../config/qualidade';
import { ModeloPersonagem } from '../player/modelo';
import type { PoseMotoNpc } from '../world/vida-tipos';
import { podeAparecer } from '../world/visao';
import { lampejo, Pecas } from './desenho-carros';
import { apoiosDaForma, direcaoDaForma, girarComGuidao, type Apoios, type Direcao } from './garfo';
import { montarMoto, montarRoda, type PecaPronta, type TintaPeca } from './montar-moto';

type V = [number, number, number];

const COR = {
  preto: '#24282c', metal: '#b4bcc0', motor: '#5a6167', farol: '#fff3cf', lanterna: '#d4241c', placa: '#dfe3e4',
  pele: '#a8693f', calca: '#29384f', tenis: '#f4f4f0', visor: '#16252b', branco: '#f1f1ec',
  farda: '#1b2f66', fardaEscura: '#14204a', colete: '#e9e23a', refletivo: '#d5dadc', bota: '#17191c',
} as const;
/** Capacetes dos civis: cada camisa combina sempre com a mesma cor. */
const CAPACETES = ['#f1f1ec', '#1f2326', '#e5322d', '#1769d2', '#f2b705', '#8d9599'] as const;

/** Cor do capacete de um civil, sempre a mesma para a mesma camisa. */
export function corCapacete(camisa: string): string {
  let soma = 0;
  for (let i = 0; i < camisa.length; i++) soma = (soma * 31 + camisa.charCodeAt(i)) >>> 0;
  return CAPACETES[soma % CAPACETES.length] ?? COR.branco;
}

/** Centro das lentes do giroflex, atrás do baú: vermelha à direita (-X), azul à esquerda (+X). */
const GIROFLEX = { x: 0.13, y: 1.31, z: -0.88, lado: 0.09, alt: 0.1 } as const;

/** Esterço em que o desenho virado é exato; nos outros, ele é proporcional. */
const ESTERCO_REF = 0.4;

/**
 * Prepara a geometria para virar com o guidão. `quanto` diz, para cada ponto, se ele fica parado (0) ou
 * vira por inteiro (1). A placa de vídeo soma o deslocamento conforme o esterço de cada moto.
 */
function virarComGuidao(g: BufferGeometry, d: Direcao, quanto: (p: Vector3, indice: number) => number): BufferGeometry {
  const pos = g.getAttribute('position');
  const desvio = new Float32Array(pos.count * 3);
  const p = new Vector3();
  const [a, b] = [new Vector3(), new Vector3()];
  for (let i = 0; i < pos.count; i++) {
    const peso = quanto(p.fromBufferAttribute(pos, i), i);
    if (peso <= 0) continue;
    // Metade da diferença entre os dois lados: serve igual para a direita e para a esquerda.
    girarComGuidao(a.copy(p), ESTERCO_REF, d);
    girarComGuidao(b.copy(p), -ESTERCO_REF, d);
    a.sub(b).multiplyScalar(peso / 2).toArray(desvio, i * 3);
  }
  g.morphAttributes['position'] = [new BufferAttribute(desvio, 3)];
  g.morphTargetsRelative = true;
  return g;
}

/** Junta a parte fixa com a que vira. */
function juntarFrente(fixa: Pecas, frente: Pecas, d: Direcao): BufferGeometry {
  const a = fixa.montar();
  const limite = a.getAttribute('position').count;
  return virarComGuidao(mergeGeometries([a, frente.montar()]), d, (_, i) => (i >= limite ? 1 : 0));
}

/** Os braços acompanham as mãos: o ombro fica parado e a mão vai por inteiro. */
function virarBracos(g: BufferGeometry, j: Juntas, d: Direcao): BufferGeometry {
  const linha = new Line3();
  const perto = new Vector3();
  return virarComGuidao(g, d, (p) => {
    let peso = 0;
    for (const m of j.membros) {
      const [ombro, cotovelo, mao] = [m.ombro, m.cotovelo, j.apoios.mao(m.lado)].map((v) => new Vector3(...v)) as [Vector3, Vector3, Vector3];
      for (const [de, ate, raio, inicio] of [[ombro, cotovelo, 0.068, 0], [cotovelo, mao, 0.06, 0.5]] as const) {
        linha.set(de, ate);
        const t = linha.closestPointToPointParameter(p, true);
        if (linha.at(t, perto).distanceTo(p) < raio) peso = Math.max(peso, inicio + t / 2);
      }
    }
    return peso;
  });
}

/** Cor das peças que não são pintadas. */
const CORES_PECAS: Readonly<Record<Exclude<TintaPeca, 'tinta' | 'detalhe'>, string>> = {
  preto: COR.preto, metal: COR.metal, motor: COR.motor, farol: COR.farol, lanterna: COR.lanterna, vidro: '#8fa6b0', aro: '#d4d9db',
  pisca: '#ff9a2e', pneu: '#1b1d1f', disco: '#8f979b', placa: COR.placa,
};

/** Separa o que leva a cor da moto do resto, que já sai colorido. */
function separar(pecas: readonly PecaPronta[], detalhe: string, tinta: Pecas, resto: Pecas): void {
  for (const p of pecas) {
    if (p.tinta === 'tinta') tinta.por(p.geometria, COR.branco);
    else resto.por(p.geometria, p.tinta === 'detalhe' ? detalhe : CORES_PECAS[p.tinta]);
  }
}

function geometriaRoda(f: FormaMoto, qual: 0 | 1): BufferGeometry {
  const p = new Pecas();
  separar(montarRoda(f, qual, true), f.detalhe, p, p);
  return p.montar();
}

interface Juntas {
  apoios: Apoios;
  cintura: Vector3;
  /** Do alto da cintura para o pescoço, no eixo do tronco inclinado. */
  tronco: Matrix4;
  membros: { lado: number; ombro: V; cotovelo: V; quadril: V; joelho: V }[];
}

/** Usa a mesma pose do piloto do jogador, para mãos e pés caírem no guidão e nas pedaleiras. */
function juntasDoPiloto(modelo: ModeloPersonagem, apoios: Apoios): Juntas {
  modelo.posarNaMoto({ assento: apoios.assento, mao: (lado) => apoios.mao(lado), pe: apoios.pedaleira, emPe: 0, maoSolta: 0, grau: 0 });
  modelo.raiz.updateMatrixWorld(true);
  const lugar = (i: number): V => {
    const parte = modelo.partes[i];
    if (!parte) throw new Error('O modelo do personagem mudou: parte não encontrada.');
    return new Vector3().setFromMatrixPosition(parte.grupo.matrixWorld).toArray() as V;
  };
  const tronco = modelo.partes[0]?.grupo.matrixWorld.clone() ?? new Matrix4();
  // Partes: 0 tronco; depois ombro, cotovelo, quadril e joelho de cada lado.
  const membros = ([[-1, 1], [1, 5]] as const).map(([lado, i]) => ({
    lado, ombro: lugar(i), cotovelo: lugar(i + 1), quadril: lugar(i + 2), joelho: lugar(i + 3),
  }));
  return { apoios, cintura: new Vector3(...lugar(0)), tronco, membros };
}

interface Roupa {
  tronco: Pecas;
  corTronco: string;
  /** Sem isto, o capacete é desenhado à parte. */
  capacete?: Pecas;
  corCapacete: string;
  resto: Pecas;
  calca: string;
  sapato: string;
  bracoInteiro: boolean;
}

const capaceteNaOrigem = (): BufferGeometry => new SphereGeometry(0.17, 12, 9).scale(0.95, 1.02, 1.1);
const lugarDaCabeca = (j: Juntas): Vector3 => new Vector3(0, 0.72, 0).applyMatrix4(j.tronco);

function vestirPiloto(j: Juntas, r: Roupa): void {
  const noTronco = (g: BufferGeometry, x: number, y: number, z: number): BufferGeometry => g.translate(x, y, z).applyMatrix4(j.tronco);
  r.tronco.por(noTronco(new CylinderGeometry(0.19, 0.155, 0.46, 9).scale(1.1, 1, 0.68), 0, 0.27, 0), r.corTronco);
  r.resto.por(noTronco(new SphereGeometry(0.17, 9, 6).scale(1, 0.75, 0.8), 0, 0.02, 0), r.calca);
  r.resto.por(noTronco(new CylinderGeometry(0.055, 0.06, 0.12, 6), 0, 0.55, 0), COR.pele);
  // O capacete olha para a frente, mesmo com o tronco inclinado.
  const cabeca = lugarDaCabeca(j);
  r.capacete?.por(capaceteNaOrigem(), r.corCapacete, cabeca.x, cabeca.y, cabeca.z);
  // Viseira: um pedaço da mesma esfera, um pouco maior, virado para a frente.
  const viseira = new SphereGeometry(0.176, 10, 3, Math.PI / 2 - 1.15, 2.3, 1.2, 0.62).scale(0.95, 1.02, 1.1);
  r.resto.por(viseira, COR.visor, cabeca.x, cabeca.y, cabeca.z);
  for (const m of j.membros) {
    const mao = j.apoios.mao(m.lado);
    const pe = j.apoios.pedaleira(m.lado);
    r.tronco.cano(r.corTronco, m.ombro, m.cotovelo, 0.06, 6);
    if (r.bracoInteiro) r.tronco.cano(r.corTronco, m.cotovelo, mao, 0.048, 6);
    else r.resto.cano(COR.pele, m.cotovelo, mao, 0.042, 6);
    r.resto.por(new SphereGeometry(0.052, 6, 4), r.bracoInteiro ? COR.bota : COR.pele, ...mao);
    r.resto.cano(r.calca, m.quadril, m.joelho, 0.082, 7).cano(r.calca, m.joelho, [pe[0], pe[1] + 0.08, pe[2]], 0.058, 6);
    r.resto.por(new SphereGeometry(0.075, 6, 4), r.calca, ...m.joelho);
    r.resto.caixa(r.sapato, 0.1, 0.1, 0.26, pe[0], pe[1] + 0.05, pe[2] + 0.05);
  }
}

/** Farda, colete refletivo, capacete branco, baús e giroflex apagado: tudo em uma peça só. */
function geometriaPolicial(j: Juntas): BufferGeometry {
  const p = new Pecas();
  vestirPiloto(j, {
    tronco: p, corTronco: COR.farda, capacete: p, corCapacete: COR.branco, resto: p, calca: COR.fardaEscura,
    sapato: COR.bota, bracoInteiro: true,
  });
  const cinta = (alt: number, y: number, folga: number, cor: string): void => {
    const largura = (h: number): number => 0.155 + (0.035 * (h - 0.04)) / 0.46 + folga;
    const g = new CylinderGeometry(largura(y + alt / 2), largura(y - alt / 2), alt, 9).scale(1.1, 1, 0.68);
    p.por(g.translate(0, y, 0).applyMatrix4(j.tronco), cor);
  };
  cinta(0.36, 0.3, 0.014, COR.colete);
  cinta(0.045, 0.22, 0.02, COR.refletivo);
  cinta(0.045, 0.36, 0.02, COR.refletivo);
  // Faixa azul no capacete.
  const cabeca = new Vector3(0, 0.72, 0).applyMatrix4(j.tronco);
  const faixa = new CylinderGeometry(0.175, 0.175, 0.05, 12, 1, true, 0.45, 2.4).rotateZ(Math.PI / 2).scale(1, 1.02, 1.1);
  p.por(faixa, COR.farda, cabeca.x, cabeca.y, cabeca.z);

  // Baús laterais e traseiro.
  for (const s of [-1, 1]) {
    p.caixa(COR.branco, 0.17, 0.3, 0.44, s * 0.27, 0.66, -0.68).caixa(COR.farda, 0.176, 0.06, 0.446, s * 0.27, 0.72, -0.68);
    p.cano(COR.preto, [s * 0.09, 0.8, -0.6], [s * 0.2, 0.78, -0.6], 0.016, 3);
  }
  p.caixa(COR.branco, 0.42, 0.27, 0.3, 0, 1.07, -0.8).caixa(COR.farda, 0.426, 0.035, 0.306, 0, 1.17, -0.8);
  p.caixa(COR.preto, 0.24, 0.06, 0.24, 0, 0.92, -0.76);
  // Lido por quem vem atrás: dali, a direita é o -X.
  p.policia(COR.farda, 0.085, (x, y) => [-x, 1.065 + y, -0.954]);
  const g = GIROFLEX;
  p.caixa(COR.preto, 0.4, 0.03, 0.12, 0, g.y - 0.075, g.z + 0.02);
  for (const [s, cor] of [[-1, '#8c1a16'], [1, '#1a3390']] as const) {
    p.por(new CylinderGeometry(g.lado / 2, g.lado / 2, g.alt, 8), cor, s * g.x, g.y - 0.01, g.z + 0.02);
  }
  return p.montar();
}

/** Malhas de um modelo, com o piloto na medida dele. */
interface Conjunto {
  pintura: InstancedMesh;
  mecanica: InstancedMesh;
  rodaFrente: InstancedMesh;
  rodaTras: InstancedMesh;
  /** Pernas e braços; na moto da polícia, o policial inteiro. */
  piloto: InstancedMesh;
  /** Só nas dos civis. */
  camisa: InstancedMesh | null;
  cabeca: Vector3;
  direcao: Direcao;
  eixo: number;
  raioTras: number;
}

/** Geometrias e medidas de um modelo, antes de virar malha. */
interface Moldes {
  pintura: BufferGeometry;
  mecanica: BufferGeometry;
  rodas: readonly [BufferGeometry, BufferGeometry];
  piloto: BufferGeometry;
  camisa: BufferGeometry | null;
  cabeca: Vector3;
  direcao: Direcao;
}
const moldes = new Map<string, Moldes>();
function moldesDe(id: string, f: FormaMoto, policia: boolean): Moldes {
  const pronto = moldes.get(id);
  if (pronto) return pronto;
  const boneco = new ModeloPersonagem();
  const [tinta1, resto1, tinta2, resto2] = [new Pecas(), new Pecas(), new Pecas(), new Pecas()];
  const { fixa, frente } = montarMoto(f, 'original', true);
  separar(fixa, f.detalhe, tinta1, resto1);
  separar(frente, f.detalhe, tinta2, resto2);
  const direcao = direcaoDaForma(f);
  const juntas = juntasDoPiloto(boneco, apoiosDaForma(f));
  boneco.descartar();
  const camisa = new Pecas();
  const civil = new Pecas();
  if (!policia) {
    vestirPiloto(juntas, {
      tronco: camisa, corTronco: COR.branco, corCapacete: COR.branco, resto: civil, calca: COR.calca, sapato: COR.tenis, bracoInteiro: false,
    });
  }
  const corpo = policia ? geometriaPolicial(juntas) : civil.montar();
  const m: Moldes = {
    pintura: juntarFrente(tinta1, tinta2, direcao), mecanica: juntarFrente(resto1, resto2, direcao),
    rodas: [geometriaRoda(f, 0), geometriaRoda(f, 1)], piloto: virarBracos(corpo, juntas, direcao),
    camisa: policia ? null : virarBracos(camisa.montar(), juntas, direcao), cabeca: lugarDaCabeca(juntas), direcao,
  };
  moldes.set(id, m);
  return m;
}

/** Passos curtos que adiantam os modelos no carregamento, para a tela não travar quando o trânsito for criado. */
export const passosDasMotos = (): (() => unknown)[] => [
  ...FORMAS_DA_RUA.map((id) => () => moldesDe(id, FORMAS[id], false)), () => moldesDe('policia', FORMAS[FORMA_POLICIA], true),
];

/** Motos do trânsito e da polícia, com piloto, em malhas instanciadas. */
export class DesenhoMotos {
  readonly grupo = new Group();
  private readonly malhas: InstancedMesh[] = [];
  private readonly daRua: Readonly<Record<FormaRua, Conjunto>>;
  private readonly daPolicia: Conjunto;
  private readonly capacetes: InstancedMesh;
  private readonly vermelhas: InstancedMesh;
  private readonly azuis: InstancedMesh;
  private readonly cores = new Map<string, Color>();
  private readonly coresCapacete = new Map<string, Color>();

  /** Leva o esterço da moto sendo desenhada para `setMorphAt`. */
  private readonly virado = Object.assign(new Mesh(), { morphTargetInfluences: [0] });
  // Reaproveitados a cada quadro, para não criar lixo de memória.
  private readonly moto = new Matrix4();
  private readonly m = new Matrix4();
  private readonly n = new Matrix4();

  constructor(private readonly maximo: number) {
    this.grupo.name = 'motos';
    const cores = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1 });
    const tinta = new MeshStandardMaterial({ roughness: 0.45 });
    // Rodas e capacetes não viram com o guidão. Com material próprio, o Three.js não troca de shader no meio do quadro.
    const coresRodas = cores.clone();
    const tintaCapacete = tinta.clone();
    const tecido = new MeshStandardMaterial({ roughness: 0.85 });
    const luz = (color: string, emissive: string): MeshStandardMaterial =>
      new MeshStandardMaterial({ color, emissive, emissiveIntensity: 2 });

    const montar = (id: string, f: FormaMoto, policia: boolean): Conjunto => {
      const g = moldesDe(id, f, policia);
      return {
        pintura: this.criar(`pintura-${id}`, g.pintura, tinta, maximo, true, true),
        mecanica: this.criar(`mecanica-${id}`, g.mecanica, cores, maximo, true),
        rodaFrente: this.criar(`roda-frente-${id}`, g.rodas[0], coresRodas, maximo, true),
        rodaTras: this.criar(`roda-tras-${id}`, g.rodas[1], coresRodas, maximo, true),
        piloto: this.criar(`piloto-${id}`, g.piloto, cores, maximo, true),
        camisa: g.camisa && this.criar(`camisa-${id}`, g.camisa, tecido, maximo, true, true),
        cabeca: g.cabeca, direcao: g.direcao, eixo: f.entreEixos / 2, raioTras: raioPneu(f.pneus[1]),
      };
    };
    this.daRua = Object.fromEntries(FORMAS_DA_RUA.map((id) => [id, montar(id, FORMAS[id], false)])) as Record<FormaRua, Conjunto>;
    this.daPolicia = montar('policia', FORMAS[FORMA_POLICIA], true);
    this.capacetes = this.criar('capacetes', capaceteNaOrigem(), tintaCapacete, maximo, true, true);
    const lente = new CylinderGeometry(GIROFLEX.lado / 2 + 0.006, GIROFLEX.lado / 2 + 0.006, GIROFLEX.alt + 0.01, 8);
    this.vermelhas = this.criar('sirene-vermelha', lente, luz('#6a0804', '#ff0a04'), maximo, false);
    this.azuis = this.criar('sirene-azul', lente, luz('#06106a', '#1040ff'), maximo, false);
  }

  /** `agora` (ms) só serve para o pisca do giroflex. */
  atualizar(poses: readonly PoseMotoNpc[], agora = performance.now()): void {
    const { moto, m, n } = this;
    for (const malha of this.malhas) malha.count = 0;
    const vermelho = lampejo(agora, 'vermelho');
    const azul = lampejo(agora, 'azul');
    const total = Math.min(poses.length, this.maximo);
    for (let i = 0; i < total; i++) {
      const p = poses[i];
      if (!p || !podeAparecer(p, FOLGA_DA_VISTA, LEVEZA.alcanceMoto)) continue;
      moto.makeRotationY(p.angulo).multiply(m.makeRotationX(-p.ladeira)).multiply(m.makeRotationZ(p.rolagem)).setPosition(p.x, p.y, p.z);
      this.virado.morphTargetInfluences[0] = p.esterco / ESTERCO_REF;
      const c = p.piloto === 'civil' ? this.daRua[formaDaRua(p.cor)] : this.daPolicia;
      this.por(c.pintura, moto, this.cor(p.cor));
      this.por(c.mecanica, moto);
      m.makeRotationX(p.rodas).setPosition(0, c.raioTras, -c.eixo).premultiply(moto);
      this.por(c.rodaTras, m);
      // A da frente rola no próprio eixo e vira em volta do garfo.
      n.makeRotationAxis(c.direcao.eixo, -p.esterco).multiply(m.makeRotationX(p.rodas)).setPosition(c.direcao.pivo).premultiply(moto);
      this.por(c.rodaFrente, n);
      this.por(c.piloto, moto);
      if (c.camisa) {
        this.por(c.camisa, moto, this.cor(p.camisa));
        this.por(this.capacetes, n.makeTranslation(c.cabeca).premultiply(moto), this.corCapacete(p.camisa));
        continue;
      }
      if (!p.sirene) continue;
      const g = GIROFLEX;
      if (vermelho) this.por(this.vermelhas, n.makeTranslation(-g.x, g.y - 0.01, g.z + 0.02).premultiply(moto));
      if (azul) this.por(this.azuis, n.makeTranslation(g.x, g.y - 0.01, g.z + 0.02).premultiply(moto));
    }
    for (const malha of this.malhas) {
      malha.visible = malha.count > 0;
      if (!malha.visible) continue;
      // Só manda para a placa de vídeo a parte da lista em uso.
      for (const lista of [malha.instanceMatrix, malha.instanceColor]) {
        if (!lista) continue;
        lista.clearUpdateRanges();
        lista.addUpdateRange(0, malha.count * lista.itemSize);
        lista.needsUpdate = true;
      }
      if (malha.morphTexture) malha.morphTexture.needsUpdate = true;
    }
  }

  private por(malha: InstancedMesh, matriz: Matrix4, cor?: Color): void {
    malha.setMatrixAt(malha.count, matriz);
    if (malha.morphTexture) malha.setMorphAt(malha.count, this.virado);
    if (cor) malha.setColorAt(malha.count, cor);
    malha.count++;
  }

  private criar(
    nome: string, g: BufferGeometry, material: MeshStandardMaterial, n: number, sombra: boolean, colorida = false,
  ): InstancedMesh {
    const malha = new InstancedMesh(g, material, n);
    malha.name = nome;
    // Cria a tabela de esterços com espaço para todas, antes de zerar a contagem.
    if (g.morphAttributes['position']) malha.setMorphAt(0, this.virado);
    malha.count = 0;
    malha.visible = false;
    malha.castShadow = sombra;
    malha.receiveShadow = true;
    malha.frustumCulled = false;
    malha.instanceMatrix.setUsage(DynamicDrawUsage);
    if (colorida) {
      const branco = new Color('#ffffff');
      for (let i = 0; i < n; i++) malha.setColorAt(i, branco);
      malha.instanceColor?.setUsage(DynamicDrawUsage);
    }
    this.malhas.push(malha);
    this.grupo.add(malha);
    return malha;
  }

  private cor(texto: string): Color {
    let cor = this.cores.get(texto);
    if (!cor) this.cores.set(texto, (cor = new Color(texto)));
    return cor;
  }

  private corCapacete(camisa: string): Color {
    let cor = this.coresCapacete.get(camisa);
    if (!cor) this.coresCapacete.set(camisa, (cor = new Color(corCapacete(camisa))));
    return cor;
  }
}
