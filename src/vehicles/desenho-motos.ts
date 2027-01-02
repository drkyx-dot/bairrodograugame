import {
  BufferAttribute, BufferGeometry, Color, CylinderGeometry, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial,
  Quaternion, SphereGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FORMA_POLICIA, formaDaRua, FORMAS, FORMAS_DA_RUA, raioPneu, type FormaMoto, type FormaRua } from '../config/motos';
import { JUNTAS, TRONCO } from '../config/corpo';
import { ACABAMENTO } from '../config/motos-visual';
import { FOLGA_DA_VISTA, LEVEZA } from '../config/qualidade';
import { tubo } from '../player/corpo';
import { ModeloPersonagem, numeroDaTinta, type Aparencia, type NomeTinta } from '../player/modelo';
import type { PoseMotoNpc } from '../world/vida-tipos';
import { podeAparecer } from '../world/visao';
import { lampejo, Pecas } from './desenho-carros';
import { apoiosDaForma, direcaoDaForma, girarComGuidao, type Apoios, type Direcao } from './garfo';
import { MaterialTransito } from './material-moto';
import { montarMoto, montarRoda, type PecaPronta, type TintaPeca } from './montar-moto';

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

/** Cor das peças que não são pintadas. */
const CORES_PECAS: Readonly<Record<Exclude<TintaPeca, 'tinta' | 'detalhe'>, string>> = {
  ouro: '#d9a02a', cinza: '#9aa2a8', queimado: '#4a3a63', filete: '#d4d9db', protetor: '#b4bcc0', garfo: '#24282c',
  preto: COR.preto, metal: COR.metal, motor: COR.motor, farol: COR.farol, lanterna: COR.lanterna, vidro: '#8fa6b0', aro: '#d4d9db',
  pisca: '#ff9a2e', pneu: '#1b1d1f', disco: '#8f979b', placa: COR.placa,
};

/** Separa o que leva a cor da moto do resto, que já sai colorido. */
function separar(pecas: readonly PecaPronta[], detalhe: string, tinta: Pecas, resto: Pecas): void {
  for (const p of pecas) {
    if (p.tinta === 'tinta') tinta.por(p.geometria, COR.branco);
    else resto.por(p.geometria, p.tinta === 'detalhe' ? detalhe : CORES_PECAS[p.tinta], 0, 0, 0, ACABAMENTO[p.tinta]);
  }
}

function geometriaRoda(f: FormaMoto, qual: 0 | 1): BufferGeometry {
  const p = new Pecas();
  separar(montarRoda(f, qual, true), f.detalhe, p, p);
  return p.montar();
}

interface Juntas {
  apoios: Apoios;
  /** Do alto da cintura para o pescoço, no eixo do tronco inclinado. */
  tronco: Matrix4;
  /** Corpo do piloto com a moto reta e quanto cada ponto anda com o guidão virado (`ESTERCO_REF`). */
  corpo: BufferGeometry;
  desvio: Float32Array;
  /** Só do policial: quanto cada ponto anda com o braço do cassetete em cada posição de `GOLPES`. */
  golpes: readonly Float32Array[];
}

/**
 * Posições do braço direito do policial: onde fica a mão e para onde o cassetete aponta (no espaço da moto; -X é a
 * direita de quem pilota). Na ordem: empunhado, erguido, no meio da descida e batendo.
 */
const GOLPES = [
  { mao: [-0.5, 1.06, 0.14], aponta: [-0.3, 0.9, 0.3] },
  { mao: [-0.46, 1.8, -0.1], aponta: [-0.25, 0.75, -0.6] },
  { mao: [-0.76, 1.5, 0.12], aponta: [-0.8, 0.58, 0.15] },
  { mao: [-0.7, 1.08, 0.22], aponta: [-0.93, -0.3, 0.22] },
] as const;
/** Cassetete guardado: preso no baú da direita. */
const GUARDADO = { mao: [-0.385, 0.6, -0.5], aponta: [0, 0.35, -0.94] } as const;
const CASSETETE = { raio: 0.025, comp: 0.66, punho: 0.1 } as const;

/** Usa o corpo e a pose do piloto do jogador, para mãos e pés caírem no guidão e nas pedaleiras. */
function juntasDoPiloto(modelo: ModeloPersonagem, apoios: Apoios, roupa: Aparencia, comGolpes = false): Juntas {
  const posar = (esterco: number, g?: (typeof GOLPES)[number]): BufferGeometry => {
    modelo.posarNaMoto({ assento: apoios.assento, mao: (lado) => (g && lado === -1 ? g.mao : apoios.mao(lado, esterco)), pe: apoios.pedaleira, emPe: 0, maoSolta: 0, grau: 0 });
    return modelo.copiarPose(roupa);
  };
  const golpes = comGolpes ? GOLPES.map((g) => posar(0, g)) : [];
  const [direita, esquerda, corpo] = [posar(ESTERCO_REF), posar(-ESTERCO_REF), posar(0)];
  const reto = corpo.getAttribute('position').array;
  const aoBater = golpes.map((g) => Float32Array.from(g.getAttribute('position').array, (v, i) => v - reto[i]!));
  const [a, b] = [direita.getAttribute('position').array, esquerda.getAttribute('position').array];
  // Metade da diferença entre os dois lados, como nas peças do guidão.
  const desvio = Float32Array.from(a, (v, i) => (v - b[i]!) / 2);
  for (const g of [direita, esquerda, ...golpes]) g.dispose();
  return { apoios, tronco: modelo.partes[0]?.grupo.matrixWorld.clone() ?? new Matrix4(), corpo, desvio, golpes: aoBater };
}

/** Geometria pronta do piloto: as peças do corpo que interessam, mais as que não se mexem com o guidão. */
function comDesvio(pecas: { g: BufferGeometry; desvio: Float32Array | null; golpes?: readonly Float32Array[] }[]): BufferGeometry {
  const unida = mergeGeometries(pecas.map((p) => p.g));
  const formas = 1 + Math.max(0, ...pecas.map((p) => p.golpes?.length ?? 0));
  unida.morphAttributes['position'] = Array.from({ length: formas }, (_, f) => {
    const todos = new Float32Array(unida.getAttribute('position').count * 3);
    let de = 0;
    for (const { g, desvio, golpes } of pecas) {
      const meu = f === 0 ? desvio : golpes?.[f - 1];
      if (meu) todos.set(meu, de);
      de += g.getAttribute('position').count * 3;
    }
    return new BufferAttribute(todos, 3);
  });
  unida.morphTargetsRelative = true;
  return unida;
}

/** Recorta do corpo os triângulos das tintas pedidas e pinta cada um. Sem cor na lista, a tinta fica de fora. */
function vestir(j: Juntas, cores: Partial<Record<NomeTinta, string>>): { g: BufferGeometry; desvio: Float32Array; golpes: Float32Array[] } {
  const { corpo, desvio, golpes } = j;
  const [pos, normal, tinta, sombra] = ['position', 'normal', 'tinta', 'sombra'].map((n) => corpo.getAttribute(n)) as
    [BufferAttribute, BufferAttribute, BufferAttribute, BufferAttribute];
  const porNumero = new Map(Object.entries(cores).map(([nome, c]) => [numeroDaTinta(nome as NomeTinta), new Color(c)]));
  const saida = { pos: [] as number[], normal: [] as number[], cor: [] as number[], desvio: [] as number[], golpes: golpes.map(() => [] as number[]) };
  const indice = corpo.index!;
  for (let k = 0; k < indice.count; k++) {
    const i = indice.getX(k);
    const c = porNumero.get(tinta.getX(i));
    if (!c) continue;
    saida.pos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
    saida.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i));
    const s = sombra.getX(i);
    saida.cor.push(c.r * s, c.g * s, c.b * s, 0.9);
    saida.desvio.push(desvio[i * 3]!, desvio[i * 3 + 1]!, desvio[i * 3 + 2]!);
    golpes.forEach((d, n) => saida.golpes[n]!.push(d[i * 3]!, d[i * 3 + 1]!, d[i * 3 + 2]!));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(saida.pos), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(saida.normal), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(saida.cor), 4));
  return { g, desvio: new Float32Array(saida.desvio), golpes: saida.golpes.map((d) => new Float32Array(d)) };
}

/** O cassetete: nasce preso no baú e vai para a mão quando começa a perseguição. */
function cassetete(): { g: BufferGeometry; desvio: null; golpes: Float32Array[] } {
  const { raio, comp, punho } = CASSETETE;
  const em = (mao: readonly number[], aponta: readonly number[]): BufferGeometry => {
    const gira = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(...(aponta as [number, number, number])).normalize());
    const lugar = new Matrix4().compose(new Vector3(...(mao as [number, number, number])), gira, new Vector3(1, 1, 1));
    const p = new Pecas();
    p.por(new CylinderGeometry(raio, raio * 0.85, comp, 7).translate(0, comp / 2 - punho, 0).applyMatrix4(lugar), COR.preto);
    p.por(new CylinderGeometry(raio * 1.5, raio * 1.5, 0.02, 7).translate(0, 0.06, 0).applyMatrix4(lugar), COR.metal);
    return p.montar();
  };
  const g = em(GUARDADO.mao, GUARDADO.aponta);
  const base = g.getAttribute('position').array;
  const golpes = GOLPES.map(({ mao, aponta }) => Float32Array.from(em(mao, aponta).getAttribute('position').array, (v, i) => v - base[i]!));
  return { g, desvio: null, golpes };
}

const ROUPA_CIVIL: Aparencia = { molde: 'camiseta', barra: 'jeans', calcado: 'tenis' };
const ROUPA_POLICIAL: Aparencia = { molde: 'comprida', barra: 'jeans', calcado: 'cano-alto' };

/** Um pouco ovalado, com o queixo mais estreito que o alto. */
const capaceteNaOrigem = (): BufferGeometry => {
  const g = new SphereGeometry(0.17, 16, 11).scale(0.95, 1.02, 1.1);
  const pos = g.getAttribute('position');
  for (let i = 0; i < pos.count; i++) if (pos.getY(i) < -0.04) pos.setX(i, pos.getX(i) * (1 + (pos.getY(i) + 0.04) * 1.1));
  g.computeVertexNormals();
  return g;
};
const lugarDaCabeca = (j: Juntas): Vector3 => new Vector3(0, 0.72, 0).applyMatrix4(j.tronco);

/** Viseira com moldura e a entrada de ar do queixo. O capacete olha para a frente, mesmo com o tronco inclinado. */
function viseira(p: Pecas, j: Juntas): void {
  const c = lugarDaCabeca(j);
  const faixa = (raio: number, largo: number, de: number, alt: number): BufferGeometry =>
    new SphereGeometry(raio, 12, 3, Math.PI / 2 - largo, largo * 2, de, alt).scale(0.95, 1.02, 1.1);
  p.por(faixa(0.1735, 1.22, 1.14, 0.7), COR.preto, c.x, c.y, c.z, ACABAMENTO.preto);
  p.por(faixa(0.177, 1.15, 1.19, 0.6), COR.visor, c.x, c.y, c.z, 0.5);
  p.caixa(COR.preto, 0.075, 0.03, 0.02, c.x, c.y - 0.1, c.z + 0.155);
}

/** Farda, colete refletivo, capacete branco, baús e giroflex apagado: tudo em uma peça só. */
function geometriaPolicial(j: Juntas): BufferGeometry {
  const p = new Pecas();
  viseira(p, j);
  const noCapacete = lugarDaCabeca(j);
  p.por(capaceteNaOrigem(), COR.branco, noCapacete.x, noCapacete.y, noCapacete.z, 0.5);
  // O colete segue o corte da camisa, um pouco por fora, com duas faixas que brilham.
  const cinta = (de: number, ate: number, folga: number, cor: string): void => {
    const aneis = TRONCO.camisa.filter(([y]) => y > de && y < ate);
    const em = (y: number): readonly [number, number, number, number] => {
      const k = Math.max(1, TRONCO.camisa.findIndex(([v]) => v >= y));
      const [a, b] = [TRONCO.camisa[k - 1]!, TRONCO.camisa[k]!];
      const t = (y - a[0]) / (b[0] - a[0]);
      return [y, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, (a[3] ?? 0) + ((b[3] ?? 0) - (a[3] ?? 0)) * t];
    };
    const g = tubo([em(de), ...aneis, em(ate)], { lados: 12, passo: 0.2, folga, quina: 2.25 });
    p.por(g.translate(0, -JUNTAS.cintura, 0).applyMatrix4(j.tronco), cor);
  };
  cinta(0.97, 1.41, 0.011, COR.colete);
  cinta(1.08, 1.125, 0.015, COR.refletivo);
  cinta(1.22, 1.265, 0.015, COR.refletivo);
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
  const corpo = vestir(j, {
    camisa: COR.farda, faixa: COR.farda, pele: COR.pele, braco: COR.farda, bermuda: COR.fardaEscura, perna: COR.fardaEscura, tenis: COR.bota, sola: COR.bota,
  });
  return comDesvio([{ g: p.montar(), desvio: null }, corpo, cassetete()]);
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
  const juntas = juntasDoPiloto(boneco, apoiosDaForma(f), policia ? ROUPA_POLICIAL : ROUPA_CIVIL, policia);
  boneco.descartar();
  const doCivil = (): BufferGeometry => {
    const fixo = new Pecas();
    viseira(fixo, juntas);
    const corpo = vestir(juntas, { pele: COR.pele, braco: COR.pele, bermuda: COR.calca, perna: COR.calca, tenis: COR.tenis, sola: COR.branco });
    return comDesvio([{ g: fixo.montar(), desvio: null }, corpo]);
  };
  const m: Moldes = {
    pintura: juntarFrente(tinta1, tinta2, direcao), mecanica: juntarFrente(resto1, resto2, direcao),
    rodas: [geometriaRoda(f, 0), geometriaRoda(f, 1)], piloto: policia ? geometriaPolicial(juntas) : doCivil(),
    camisa: policia ? null : comDesvio([vestir(juntas, { camisa: COR.branco })]), cabeca: lugarDaCabeca(juntas), direcao,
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
  /** O mesmo para o policial, que também tem as posições do cassetete. */
  private readonly batendo = Object.assign(new Mesh(), { morphTargetInfluences: [0, ...GOLPES.map(() => 0)] });
  // Reaproveitados a cada quadro, para não criar lixo de memória.
  private readonly moto = new Matrix4();
  private readonly m = new Matrix4();
  private readonly n = new Matrix4();

  constructor(private readonly maximo: number) {
    this.grupo.name = 'motos';
    const cores = new MaterialTransito();
    const tinta = new MeshStandardMaterial({ roughness: 0.27, metalness: 0.1 });
    // Rodas e capacetes não viram com o guidão. Com material próprio, o Three.js não troca de shader no meio do quadro.
    const coresRodas = new MaterialTransito();
    const tintaCapacete = tinta.clone();
    // O policial tem mais formas que o resto: outro shader, outro material.
    const coresPolicial = new MaterialTransito();
    const tecido = new MeshStandardMaterial({ roughness: 0.85, vertexColors: true });
    const luz = (color: string, emissive: string): MeshStandardMaterial =>
      new MeshStandardMaterial({ color, emissive, emissiveIntensity: 2 });

    const montar = (id: string, f: FormaMoto, policia: boolean): Conjunto => {
      const g = moldesDe(id, f, policia);
      return {
        pintura: this.criar(`pintura-${id}`, g.pintura, tinta, maximo, true, true),
        mecanica: this.criar(`mecanica-${id}`, g.mecanica, cores, maximo, true),
        rodaFrente: this.criar(`roda-frente-${id}`, g.rodas[0], coresRodas, maximo, true),
        rodaTras: this.criar(`roda-tras-${id}`, g.rodas[1], coresRodas, maximo, true),
        piloto: this.criar(`piloto-${id}`, g.piloto, policia ? coresPolicial : cores, maximo, true),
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
      const c = p.piloto === 'policial' ? this.daPolicia : this.daRua[formaDaRua(p.cor)];
      this.por(c.pintura, moto, this.cor(p.cor));
      this.por(c.mecanica, moto);
      m.makeRotationX(p.rodas).setPosition(0, c.raioTras, -c.eixo).premultiply(moto);
      this.por(c.rodaTras, m);
      // A da frente rola no próprio eixo e vira em volta do garfo.
      n.makeRotationAxis(c.direcao.eixo, -p.esterco).multiply(m.makeRotationX(p.rodas)).setPosition(c.direcao.pivo).premultiply(moto);
      this.por(c.rodaFrente, n);
      if (p.piloto === 'ninguem') continue;
      if (c === this.daPolicia) this.porPolicial(moto, p);
      else this.por(c.piloto, moto);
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

  private porPolicial(moto: Matrix4, p: PoseMotoNpc): void {
    const { piloto } = this.daPolicia;
    const formas = this.batendo.morphTargetInfluences;
    formas.fill(0);
    formas[0] = p.esterco / ESTERCO_REF;
    if (p.golpe) {
      const { erguido, meio, batendo } = p.golpe;
      formas[1] = 1 - erguido - meio - batendo;
      formas[2] = erguido;
      formas[3] = meio;
      formas[4] = batendo;
    }
    piloto.setMatrixAt(piloto.count, moto);
    piloto.setMorphAt(piloto.count, this.batendo);
    piloto.count++;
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
    const formas = g.morphAttributes['position']?.length ?? 0;
    if (formas) malha.setMorphAt(0, formas > 1 ? this.batendo : this.virado);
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
