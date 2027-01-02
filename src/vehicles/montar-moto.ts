import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Float32BufferAttribute, Matrix4, Quaternion, Shape,
  SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import type { IdPecaMoto } from '../config/dano';
import { deFabrica, type Equipamentos } from '../config/equipamentos';
import { DESENHO, MOTO_VISUAL } from '../config/motos-visual';
import { raioPneu, type Corte, type FormaMoto, type PecaMoto, type TintaMoto, type V3 } from '../config/motos';
import { limitar } from '../core/matematica';
import { montarEquipamentos, montarRetrovisor } from './acessorios';
import { direcaoDaForma, MANOPLA } from './garfo';

/** Monta as peças de uma moto a partir da ficha dela. O desenho do jogador e o do trânsito usam as mesmas. */

export type TintaPeca = TintaMoto | 'pisca' | 'pneu' | 'disco' | 'placa';
export interface PecaPronta {
  tinta: TintaPeca;
  geometria: BufferGeometry;
  /** Peça que pode cair em uma batida. Sem isto, é parte do resto da moto. */
  peca?: IdPecaMoto;
}
/** `fixa` é presa ao quadro; `frente` vira com o guidão. */
export interface MotoMontada {
  fixa: PecaPronta[];
  frente: PecaPronta[];
}

const CIMA = new Vector3(0, 1, 0);

/**
 * Quanto um ponto acompanha a roda quando a suspensão trabalha: 0 é preso ao corpo da moto e 1 é preso ao eixo. No meio
 * do caminho, a peça estica ou encolhe, como a mola e a sanfona.
 */
type Segue = (x: number, y: number, z: number) => number;
/** Peças de `frente` inteiras abaixo desta altura são do pé do garfo: refletor, guarda-pó e para-lama rente ao pneu (m). */
const PE_DO_GARFO = 0.74;

/** Cortes que sobram em cada casco das motos do trânsito. */
const CORTES_DE_LONGE = 4;

/** Tira os cortes que menos fazem falta: os que já ficam perto da linha entre os vizinhos. */
function simplificar(cortes: readonly Corte[], maximo: number): Corte[] {
  const lista = [...cortes];
  const falta = (i: number): number => {
    const [a, b, c] = [lista[i - 1]!, lista[i]!, lista[i + 1]!];
    const t = (b[0] - a[0]) / (c[0] - a[0] || 1);
    return [1, 2, 3, 4].reduce((s, k) => s + Math.abs((b[k] ?? 0) - ((a[k] ?? 0) + ((c[k] ?? 0) - (a[k] ?? 0)) * t)), 0);
  };
  while (lista.length > maximo) {
    let pior = 1;
    for (let i = 2; i < lista.length - 1; i++) if (falta(i) < falta(pior)) pior = i;
    lista.splice(pior, 1);
  }
  return lista;
}

/** As abas do tanque e as tampas do meio. O que fica todo para trás é a rabeta, que é presa ao banco. */
const ehAba = (perfil: readonly (readonly [z: number, ...resto: unknown[]])[]): boolean => (perfil[0]![0] + perfil.at(-1)![0]) / 2 > -0.4;

/** Pinta e guarda peças. Em `leve` (trânsito) as formas têm menos faces. */
export class Bancada {
  readonly pecas: PecaPronta[] = [];
  /** Roda que a peça acompanha, e quanto: positivo no atributo `mola` é a da frente; negativo, a de trás. */
  private segue: Segue | null = null;
  /** Enquanto estiver definida, tudo que for posto faz parte desta peça solta. */
  private solta: IdPecaMoto | undefined;

  constructor(readonly leve: boolean) {}

  private faces(n: number): number {
    return this.leve ? Math.max(4, Math.ceil(n * 0.45)) : n;
  }

  por(tinta: TintaPeca, geometria: BufferGeometry, [x, y, z]: V3 = [0, 0, 0]): this {
    // Para juntar tudo em uma malha, todas precisam de índice.
    if (!geometria.index) geometria.setIndex(Array.from({ length: geometria.getAttribute('position').count }, (_, i) => i));
    geometria.translate(x, y, z);
    if (this.segue && !this.leve) {
      const pos = geometria.getAttribute('position');
      const pesos = Array.from({ length: pos.count }, (_, i) => this.segue!(pos.getX(i), pos.getY(i), pos.getZ(i)));
      geometria.setAttribute('mola', new Float32BufferAttribute(pesos, 1));
    }
    this.pecas.push({ tinta, geometria, ...(this.solta && { peca: this.solta }) });
    return this;
  }

  /** O que `montar` puser se mexe com a suspensão. No trânsito, as peças são presas. */
  movel(segue: Segue, montar: () => void): this {
    const antes = this.segue;
    this.segue = segue;
    montar();
    this.segue = antes;
    return this;
  }

  /**
   * Diz que desenho a última peça posta leva. `onde` devolve o lugar no desenho a partir da textura (u, v) ou do ponto
   * dentro da peça (x e y de -1 a 1). No trânsito, as peças são lisas.
   */
  desenhar(qual: keyof typeof DESENHO, onde: (u: number, v: number, x: number, y: number) => readonly [number, number]): this {
    if (this.leve) return this;
    const { geometria: g } = this.pecas.at(-1)!;
    const [pos, uv] = [g.getAttribute('position'), g.getAttribute('uv')];
    g.computeBoundingBox();
    const { min, max } = g.boundingBox!;
    const dentro = (v: number, a: number, b: number): number => ((v - a) / (b - a || 1)) * 2 - 1;
    const dados = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) {
      const [a, b] = onde(uv?.getX(i) ?? 0, uv?.getY(i) ?? 0, dentro(pos.getX(i), min.x, max.x), dentro(pos.getY(i), min.y, max.y));
      dados.set([a, b, DESENHO[qual], 1], i * 4);
    }
    g.setAttribute('desenho', new Float32BufferAttribute(dados, 4));
    return this;
  }

  /** Guarda o lugar de cada ponto na moto, visto de lado: é com ele que as faixas e as letras são pintadas. */
  grafismo(qual: 'tanque' | 'bico'): this {
    const pos = this.pecas.at(-1)!.geometria.getAttribute('position');
    return this.anotar(qual, pos.count, (i) => [pos.getZ(i), pos.getY(i)]);
  }

  /** Costura em losangos na última peça posta. */
  costurar(): this {
    const pos = this.pecas.at(-1)!.geometria.getAttribute('position');
    return this.anotar('costura', pos.count, (i) => [pos.getX(i), pos.getZ(i)]);
  }

  private anotar(qual: keyof typeof DESENHO, quantos: number, onde: (i: number) => readonly [number, number]): this {
    if (this.leve) return this;
    const dados = new Float32Array(quantos * 4);
    for (let i = 0; i < quantos; i++) dados.set([...onde(i), DESENHO[qual], 1], i * 4);
    this.pecas.at(-1)!.geometria.setAttribute('desenho', new Float32BufferAttribute(dados, 4));
    return this;
  }

  /** O que `montar` puser vira a peça `id`, que pode cair. */
  soltavel(id: IdPecaMoto | undefined, montar: () => void): this {
    this.solta = id;
    montar();
    this.solta = undefined;
    return this;
  }

  bloco(tinta: TintaPeca, onde: V3, [l, a, p]: V3, giro = 0): this {
    return this.por(tinta, new BoxGeometry(l, a, p).rotateX(giro), onde);
  }

  bola(tinta: TintaPeca, onde: V3, [l, a, p]: V3): this {
    return this.por(tinta, new SphereGeometry(1, this.faces(16), this.faces(10)).scale(l, a, p), onde);
  }

  /** Cilindro de `a` até `b`. */
  tubo(tinta: TintaPeca, a: V3, b: V3, raio: number, raioFim = raio, faces = 10): this {
    const de = new Vector3(...a);
    const ate = new Vector3(...b);
    const d = ate.clone().sub(de);
    const g = new CylinderGeometry(raioFim, raio, d.length(), this.faces(faces));
    const giro = new Quaternion().setFromUnitVectors(CIMA, d.normalize());
    return this.por(tinta, g.applyMatrix4(new Matrix4().compose(de.add(ate).multiplyScalar(0.5), giro, new Vector3(1, 1, 1))));
  }

  /** Cano curvo que passa pelos pontos. */
  cano(tinta: TintaPeca, pontos: readonly V3[], raio: number): this {
    if (pontos.length === 2) return this.tubo(tinta, pontos[0]!, pontos[1]!, raio);
    const curva = new CatmullRomCurve3(pontos.map((p) => new Vector3(...p)), false, 'centripetal');
    return this.por(tinta, new TubeGeometry(curva, (pontos.length - 1) * (this.leve ? (pontos.length > 3 ? 1 : 2) : 5), raio, this.leve ? 4 : 8));
  }

  /** Disco deitado de lado, com o eixo atravessando a moto. */
  disco(tinta: TintaPeca, onde: V3, raio: number, largura: number, faces = 18): this {
    return this.por(tinta, new CylinderGeometry(raio, raio, largura, this.faces(faces)).rotateZ(Math.PI / 2), onde);
  }

  /** Forma cheia que passa pelos cortes, de um z ao outro. */
  casco(tinta: TintaPeca, cortes: readonly Corte[], quina = 2, sinal = 1): this {
    const partes = this.leve ? 1 : 4;
    const voltas = this.leve ? 8 : 18;
    // Da frente para trás ou de trás para a frente: as faces ficam para fora do mesmo jeito.
    const todos = this.leve ? simplificar(cortes, CORTES_DE_LONGE) : [...cortes];
    const lista = todos[0]![0] > todos.at(-1)![0] ? todos.reverse() : todos;
    const de = (i: number, k: number): number => lista[Math.max(0, Math.min(lista.length - 1, i))]![k] ?? 0;
    const suave = (i: number, t: number, k: number): number => {
      const [a, b, c, d] = [de(i - 1, k), de(i, k), de(i + 1, k), de(i + 2, k)];
      const v = 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
      // A curva não pode passar muito dos cortes, senão a ponta afina para dentro.
      const folga = Math.abs(c - b) * 0.1;
      return Math.max(Math.min(b, c) - folga, Math.min(Math.max(b, c) + folga, v));
    };
    const pontos: number[] = [];
    const indices: number[] = [];
    let aneis = 0;
    const anel = (i: number, t: number): void => {
      const [z, y, l, a, x] = [0, 1, 2, 3, 4].map((k) => (k === 0 ? de(i, 0) + (de(i + 1, 0) - de(i, 0)) * t : suave(i, t, k)));
      for (let v = 0; v < voltas; v++) {
        const w = ((v + 0.5) / voltas) * Math.PI * 2;
        const [c, s] = [Math.cos(w), Math.sin(w)];
        const forma = (n: number): number => Math.sign(n) * Math.abs(n) ** (2 / quina);
        pontos.push(sinal * x! + forma(c) * l!, y! + forma(s) * a!, z!);
      }
      aneis++;
    };
    for (let i = 0; i < lista.length - 1; i++) for (let p = 0; p < partes; p++) anel(i, p / partes);
    anel(lista.length - 2, 1);
    for (let r = 0; r < aneis - 1; r++) {
      for (let v = 0; v < voltas; v++) {
        const [a, b] = [r * voltas + v, r * voltas + ((v + 1) % voltas)];
        indices.push(a, b, a + voltas, b, b + voltas, a + voltas);
      }
    }
    // Tampas das pontas, com pontos próprios para a quina ficar viva.
    for (const [r, vira] of [[0, true], [aneis - 1, false]] as const) {
      const inicio = pontos.length / 3;
      for (let v = 0; v < voltas; v++) pontos.push(...pontos.slice((r * voltas + v) * 3, (r * voltas + v) * 3 + 3));
      for (let v = 1; v < voltas - 1; v++) indices.push(...(vira ? [inicio, inicio + v + 1, inicio + v] : [inicio, inicio + v, inicio + v + 1]));
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pontos, 3));
    g.setIndex(indices);
    g.computeVertexNormals();
    return this.por(tinta, g);
  }

  /** Chapa recortada, vista de lado. Pontos [z, y]. */
  placa(tinta: TintaPeca, perfil: readonly (readonly [number, number])[], x: number, grossura = 0.02, abre = 0, tomba = 0, canto: number = MOTO_VISUAL.cantoDaChapa): this {
    const forma = new Shape();
    if (this.leve) perfil.forEach(([z, y], i) => (i ? forma.lineTo(z, y) : forma.moveTo(z, y)));
    else {
      // De perto, as pontas da chapa são curvas, como plástico moldado.
      perfil.forEach(([z, y], i) => {
        const vizinho = (k: number): readonly [number, number] => {
          const [vz, vy] = perfil[(i + k + perfil.length) % perfil.length]!;
          const d = Math.hypot(vz - z, vy - y) || 1;
          const t = Math.min(canto, d * 0.4) / d;
          return [z + (vz - z) * t, y + (vy - y) * t];
        };
        const [de, ate] = [vizinho(-1), vizinho(1)];
        if (i) forma.lineTo(...de);
        else forma.moveTo(...de);
        forma.quadraticCurveTo(z, y, ...ate);
      });
    }
    forma.closePath();
    const quina = Math.min(0.01, grossura * 0.45);
    let g: BufferGeometry = new ExtrudeGeometry(forma, {
      depth: grossura - (this.leve ? 0 : quina * 2), bevelEnabled: !this.leve, bevelThickness: quina, bevelSize: quina, bevelSegments: 3, curveSegments: 4,
    });
    if (!this.leve) g = toCreasedNormals(g, 0.7);
    g.translate(0, 0, -(grossura - (this.leve ? 0 : quina * 2)) / 2).rotateY(-Math.PI / 2);
    const cz = perfil.reduce((s, p) => s + p[0], 0) / perfil.length;
    const cy = perfil.reduce((s, p) => s + p[1], 0) / perfil.length;
    const lado = Math.sign(x) || 1;
    g.translate(0, -cy, -cz).rotateZ(lado * tomba).rotateY(lado * abre);
    return this.por(tinta, g, [x, cy, cz]);
  }

  /** Chapa que acompanha a curva da roda, de um ângulo ao outro (0 é em cima, positivo para a frente). */
  arco(tinta: TintaPeca, onde: V3, raio: number, largura: number, de: number, ate: number, grossura = 0.012): this {
    const forma = new Shape();
    const [a, b] = [Math.PI / 2 - de, Math.PI / 2 - ate];
    forma.absarc(0, 0, raio + grossura, a, b, true);
    forma.absarc(0, 0, raio, b, a, false);
    forma.closePath();
    const g = new ExtrudeGeometry(forma, { depth: largura, bevelEnabled: false, curveSegments: this.leve ? 4 : 12 });
    return this.por(tinta, g.translate(0, 0, -largura / 2).rotateY(-Math.PI / 2), onde);
  }

  peca(p: PecaMoto): this {
    if (p.fino && this.leve) return this;
    for (const s of p.esp ? [1, -1] : [1]) {
      const e = ([x, y, z]: V3): V3 => [x * s, y, z];
      // Tampas e abas dos lados caem; protetor de mão, farol, chapa do motor e rabeta, não.
      const perfil = 'placa' in p ? p.placa : 'casco' in p ? p.casco : [];
      const aba = p.esp && !p.frente && p.t !== 'farol' && p.t !== 'metal' && perfil.length > 0 && ehAba(perfil);
      if (aba) this.solta = s > 0 ? 'abaE' : 'abaD';
      if ('casco' in p) this.casco(p.t, p.casco, p.quina, s);
      else if ('placa' in p) this.placa(p.t, p.placa, p.x * s, p.grossura, p.abre, p.tomba, p.canto);
      else if ('cano' in p) this.cano(p.t, p.cano.map(e), p.raio);
      else if ('disco' in p) this.disco(p.t, e(p.disco), p.raio, p.larg);
      else if ('bola' in p) this.bola(p.t, e(p.bola), p.tam);
      else this.bloco(p.t, e(p.bloco), p.tam, p.giro);
      if (p.grafismo) this.grafismo(p.grafismo);
      if (p.costura) this.costurar();
      if (p.t === 'farol') this.desenhar('farol', (_u, _v, x, y) => [x, y]);
      if (p.t === 'lanterna') this.desenhar('lanterna', (_u, _v, x, y) => [x, y]);
      this.solta = undefined;
    }
    return this;
  }
}

/** Roda com pneu, aro, cubo e disco, centrada na origem. `qual` 0 é a da frente. */
export function montarRoda(f: FormaMoto, qual: 0 | 1, leve = false): PecaPronta[] {
  const b = new Bancada(leve);
  const pneu = f.pneus[qual];
  const raio = raioPneu(pneu);
  const larg = pneu[0] / 1000;
  const alto = (larg * pneu[1]) / 100;
  const aro = raio - alto;
  const toro = (r: number, tubo: number, largura: number, lados: number): BufferGeometry =>
    new TorusGeometry(r, tubo, leve ? 5 : lados, leve ? 16 : 36).rotateY(Math.PI / 2).scale(largura / (tubo * 2), 1, 1);
  // Aro alto de trilha leva pneu de tacos.
  b.por('pneu', toro(raio - alto / 2, alto / 2, larg, 14)).desenhar(f.tacos || f.pneus[0][2] >= 21 ? 'trilha' : 'pneu', (u, v) => [u, v]);
  b.por('aro', toro(aro - 0.004, 0.012, larg * 0.8, 8));
  const tambor = qual === 0 ? f.discos === 0 : f.discos === 0 || f.motor.tipo === 'deitado';
  b.disco('aro', [0, 0, 0], tambor ? 0.068 : 0.036, larg * 0.7 + 0.04, 16);
  if (f.roda === 'raios') {
    const n = leve ? 6 : 24;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // Raios cruzados, saindo ora de um lado do cubo, ora do outro.
      const c = a + (i % 4 < 2 ? 0.35 : -0.35) * (leve ? 0 : 1);
      const x = (i % 2 ? 1 : -1) * larg * 0.28;
      b.tubo(f.corRaios ?? 'aro', [x, Math.cos(c) * 0.035, Math.sin(c) * 0.035], [0, Math.cos(a) * aro, Math.sin(a) * aro], leve ? 0.007 : 0.0032, undefined, 5);
    }
  } else if (f.roda === 'cheia') {
    // Disco liso, com o rebaixo do meio e os parafusos.
    b.disco('aro', [0, 0, 0], aro, larg * 0.34, 48).disco('aro', [0, 0, 0], aro * 0.42, larg * 0.5, 32);
    if (!leve) for (let i = 0; i < 5; i++) b.disco('motor', [0, Math.cos((i / 5) * Math.PI * 2) * 0.062, Math.sin((i / 5) * Math.PI * 2) * 0.062], 0.008, larg * 0.52, 8);
  } else {
    const n = f.paus ?? 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      // Cada pau abre em Y até o aro.
      for (const s of leve ? [0] : [-1, 1]) {
        const c = a + (s * 0.62) / n;
        b.tubo('aro', [0, Math.cos(a) * 0.03, Math.sin(a) * 0.03], [0, Math.cos(c) * aro, Math.sin(c) * aro], 0.017, 0.012, 6);
      }
    }
  }
  if (tambor) return b.pecas;
  const grande = f.discos === 2 ? 0.155 : f.motor.tipo === 'deitado' ? 0.105 : 0.13;
  const r = qual === 0 ? grande : 0.11;
  for (const s of qual === 0 && f.discos === 2 ? [1, -1] : [1]) {
    // Na frente, à esquerda; atrás, do lado contrário ao da corrente.
    const x = (qual === 0 ? s : -1) * (larg * 0.35 + 0.025);
    b.por('disco', new TorusGeometry(r - 0.02, 0.02, leve ? 4 : 8, leve ? 14 : 32).rotateY(Math.PI / 2).scale(0.12, 1, 1), [x, 0, 0]).desenhar('disco', (u, v) => [u, v]);
    if (!leve) b.disco('motor', [x, 0, 0], r * 0.5, 0.006, 10);
  }
  return b.pecas;
}

export function montarMoto(f: FormaMoto, escape: string, leve = false, equipamentos: Equipamentos = deFabrica()): MotoMontada {
  const o = new Bancada(leve);
  const v = new Bancada(leve);
  const meio = f.entreEixos / 2;
  const [rF, rT] = [raioPneu(f.pneus[0]), raioPneu(f.pneus[1])];
  const tan = -direcaoDaForma(f).eixo.z / direcaoDaForma(f).eixo.y;
  /** Ponto do eixo do garfo nesta altura. */
  const noGarfo = (y: number, x = 0): V3 => [x, y, meio - (y - rF) * tan];
  const { guidao: g, motor: m, banco } = f;
  const mesa = g.tipo === 'semi' ? g.alto + 0.02 : g.alto - 0.07;
  const meiaTras = f.pneus[1][0] / 2000 + 0.03;
  const giro = [m.y + 0.02, -0.2] as const;
  /** Presos à balança, que gira no quadro; na scooter, o motor inteiro é a balança. */
  const eixoDaBalanca = m.tipo === 'balanca' ? m.z + 0.2 : giro[1];
  const balanca: Segue = (_x, _y, z) => -Math.max(0, (eixoDaBalanca - z) / (eixoDaBalanca + meio));

  for (const s of [1, -1]) {
    montarGarfo(v, f, s, noGarfo, mesa, rF);
    // Guidão: do meio sobe até as manoplas, ou sai direto do garfo nas esportivas.
    const ponta: V3 = [s * g.larg, g.alto, g.z];
    const dentro: V3 = [s * (g.larg - MANOPLA.comprimento), g.alto, g.z + MANOPLA.avanco];
    if (g.tipo === 'semi') v.tubo('metal', noGarfo(g.alto, s * f.tubo[1]), dentro, 0.014);
    else {
      const [, y, z] = noGarfo(mesa);
      v.cano('metal', [[0, y + 0.03, z - 0.01], [s * 0.1, y + 0.03, z - 0.01], [s * 0.19, g.alto - 0.01, dentro[2] + 0.02], dentro], 0.012);
    }
    v.tubo('preto', dentro, ponta, 0.018);
    if (!leve) {
      v.disco('metal', [s * (g.larg + 0.005), g.alto, g.z - 0.002], 0.02, 0.014, 10);
      v.tubo('metal', [dentro[0], g.alto - 0.005, dentro[2] + 0.045], [s * (g.larg - 0.02), g.alto - 0.015, g.z + 0.06], 0.006);
      v.bloco('preto', [dentro[0] - s * 0.015, g.alto, dentro[2] + 0.015], [0.04, 0.035, 0.05]);
    }
    // Retrovisores.
    const e = f.espelho;
    const base: V3 = e.carenagem ? [s * 0.15, e.alto - 0.12, 0.46] : [dentro[0], g.alto, dentro[2] + 0.02];
    const espelho: V3 = [s * e.lado, e.alto - 0.04, base[2] + (e.carenagem ? -0.04 : 0.02)];
    const dono = e.carenagem ? o : v;
    const naPonta = equipamentos.retrovisor === 'ponta';
    (naPonta ? v : dono).soltavel(s > 0 ? 'retrovisorE' : 'retrovisorD', () =>
      montarRetrovisor(naPonta ? v : dono, equipamentos.retrovisor, s, base, espelho, ponta, e.gota === true));
    // Piscas.
    const [, py, pz] = noGarfo(mesa - 0.08);
    const largo = Math.max(0.17, f.tubo[1] + 0.07);
    if (!e.carenagem) {
      v.soltavel(s > 0 ? 'piscaFE' : 'piscaFD', () =>
        v.tubo('preto', [s * f.tubo[1], py, pz], [s * largo, py, pz + 0.05], 0.007).bola('pisca', [s * (largo + 0.015), py, pz + 0.055], [0.034, 0.018, 0.018]));
    }
    const [ly, lz] = f.placa;
    o.soltavel(s > 0 ? 'piscaTE' : 'piscaTD', () =>
      o.tubo('preto', [0, ly + 0.09, lz + 0.03], [s * 0.12, ly + 0.09, lz], 0.007).bola('pisca', [s * 0.145, ly + 0.09, lz - 0.005], [0.034, 0.018, 0.018]));
    // Balança e amortecedores.
    if (f.suspensao !== 'cardan' && m.tipo !== 'balanca') {
      const grosso = f.suspensao === 'mono' ? 0.028 : 0.018;
      o.movel(balanca, () => o.tubo(f.suspensao === 'mono' ? 'motor' : 'preto', [s * 0.08, ...giro], [s * meiaTras, rT, -meio], grosso));
    }
    if (f.suspensao === 'dupla') {
      const [de, ate]: [V3, V3] = [[s * (meiaTras + 0.025), rT + 0.05, -meio + 0.07], [s * 0.12, banco.alto - 0.12, -meio + 0.19]];
      // Embaixo anda com a balança; em cima é presa embaixo do banco.
      const pe = -balanca(...de);
      o.movel((_x, y) => -pe * limitar((ate[1] - y) / (ate[1] - de[1]), 0, 1), () => mola(o, de, ate, 0.026));
    }
    // Pedaleiras.
    const [fx, fy, fz] = f.pedaleira;
    if (f.automatica) continue;
    o.tubo('preto', [s * 0.08, fy + 0.02, fz], [s * (fx + 0.06), fy, fz], 0.013);
    if (!leve && f.quadro !== 'custom') o.tubo('preto', [s * 0.1, fy + 0.1, fz - 0.26], [s * (fx + 0.02), fy + 0.12, fz - 0.28], 0.011);
  }
  if (f.suspensao !== 'dupla') {
    const [de, ate]: [V3, V3] = [[0, m.y + 0.04, -0.34], [0, banco.alto - 0.13, -0.22]];
    const pe = -balanca(...de);
    o.movel((_x, y) => -pe * limitar((ate[1] - y) / (ate[1] - de[1]), 0, 1), () => mola(o, de, ate, 0.036));
  }
  if (f.suspensao === 'cardan') {
    // Um braço só, com o eixo de transmissão dentro, do lado que não tem escape.
    const s = f.escape.esquerda ? -1 : 1;
    o.movel(balanca, () => o.tubo('motor', [s * 0.09, ...giro], [s * (meiaTras + 0.01), rT, -meio], 0.05, 0.045).disco('motor', [s * (meiaTras - 0.01), rT, -meio], 0.085, 0.09));
  } else if (!f.automatica) {
    // Corrente do lado esquerdo.
    const x = meiaTras - 0.012;
    const comprida = meio - 0.14;
    o.movel(balanca, () => {
      if (!leve) for (const y of [0.045, -0.045]) o.tubo('motor', [x, m.y + y * 0.7, -0.14], [x, rT + y * 1.6, -meio], 0.007, undefined, 6).desenhar('corrente', (_u, v) => [v * comprida, 0]);
      else o.tubo('motor', [x, m.y, -0.14], [x, rT, -meio], 0.014);
      o.disco('motor', [x, rT, -meio], 0.08, 0.008);
      if (f.motor.tipo === 'deitado' || f.discos === 0) o.placa('preto', [[-0.16, m.y + 0.07], [-meio, rT + 0.1], [-meio - 0.05, rT + 0.05], [-0.16, m.y - 0.01]], x + 0.012, 0.012);
    });
  }

  montarQuadro(o, f, noGarfo(mesa - 0.1), giro);
  if (m.tipo === 'balanca') o.movel(balanca, () => {
    montarMotor(o, f);
    montarEscape(o, f, escape);
  });
  else {
    montarMotor(o, f);
    montarEscape(o, f, escape);
  }

  // Painel, com os mostradores virados para o piloto.
  const guia = g.tipo === 'semi' || f.espelho.carenagem ? o : v;
  const [, , pz] = noGarfo(g.alto);
  guia.bloco('preto', [0, g.alto + 0.035, pz + 0.05], [0.15, 0.025, 0.09], -0.6);
  if (!leve) guia.bloco('farol', [0, g.alto + 0.0465, pz + 0.042], [0.128, 0.003, 0.071], -0.6).desenhar('painel', (u, v) => [1 - 2 * u, 1 - 2 * v]);

  for (const p of f.pecas) {
    if (p.balanca) o.movel(balanca, () => o.peca(p));
    else if (p.frente && topoDa(p) < PE_DO_GARFO) v.movel(() => 1, () => v.peca(p));
    else (p.frente ? v : o).peca(p);
  }

  const [ty, tz, larg] = f.lanterna;
  o.bloco('lanterna', [0, ty, tz], [larg * 2, 0.045, 0.03]).desenhar('lanterna', (_u, _v, x, y) => [x, y]);
  const [ly, lz] = f.placa;
  o.tubo('preto', [0, ty - 0.02, tz + 0.06], [0, ly + 0.05, lz + 0.02], 0.016, undefined, 6)
    .soltavel('placa', () => o.bloco('placa', [0, ly, lz], [0.187, 0.136, 0.008], 0.25).desenhar('placa', (_u, _v, x, y) => [-x, y]));
  if (!leve) montarMiudezas(o, v, f, noGarfo, rF, balanca);
  if (!leve && m.tipo !== 'boxer' && !f.automatica) montarMecanica(o, v, f, noGarfo, balanca);
  montarEquipamentos(o, v, f, equipamentos, noGarfo, mesa);
  return { fixa: o.pecas, frente: v.pecas };
}

/** Altura do ponto mais alto de uma peça da ficha. */
function topoDa(p: PecaMoto): number {
  if ('casco' in p) return Math.max(...p.casco.map((c) => c[1] + c[3]));
  if ('placa' in p) return Math.max(...p.placa.map(([, y]) => y));
  if ('cano' in p) return Math.max(...p.cano.map(([, y]) => y));
  if ('disco' in p) return p.disco[1] + p.raio;
  if ('bola' in p) return p.bola[1] + p.tam[1];
  return p.bloco[1] + p.tam[1] / 2;
}

/** Cabos, parafusos, descanso e pinça de trás: o que se vê de perto. */
function montarMiudezas(o: Bancada, v: Bancada, f: FormaMoto, noGarfo: (y: number, x?: number) => V3, rF: number, balanca: Segue): void {
  const { guidao: g, motor: m } = f;
  const meio = f.entreEixos / 2;
  const punho = (s: number): V3 => [s * (g.larg - MANOPLA.comprimento - 0.015), g.alto, g.z + MANOPLA.avanco + 0.02];
  const lado = Math.max(f.tubo[1], f.pneus[0][0] / 2000 + 0.035);
  const naFrente = noGarfo(g.alto - 0.16);
  // Mangueira do freio da frente (mão direita) até a pinça, e cabo da embreagem, que entra pelo quadro.
  const [dx, dy, dz] = punho(-1);
  // A ponta de baixo é presa à pinça, que sobe com a roda.
  v.movel((_x, y) => limitar((naFrente[1] - y) / (naFrente[1] - rF - 0.13), 0, 1), () => v.cano('preto', [[dx, dy, dz], [-lado * 0.9, dy + 0.02, dz + 0.1], [0, naFrente[1], naFrente[2] + 0.07], noGarfo(rF + 0.24, lado + 0.03), [lado * 0.85, rF + 0.13, meio - 0.12]], 0.0045));
  const [ex, ey, ez] = punho(1);
  v.cano('preto', [[ex, ey, ez], [lado * 0.8, ey + 0.015, ez + 0.09], [0.03, naFrente[1] - 0.02, naFrente[2] + 0.04], [0.02, naFrente[1] - 0.1, naFrente[2] - 0.06]], 0.0045);
  // Parafusos em volta das tampas do motor.
  const meia = m.larg / 2;
  for (const s of f.automatica ? [] : [1, -1]) {
    const [raio, z] = s > 0 ? [0.071, m.z + 0.05] : [0.083, m.z - 0.03];
    const x = s * meia * (0.82 + 0.18) + s * 0.002;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      o.disco('metal', [x, m.y + Math.sin(a) * raio, z + Math.cos(a) * raio], 0.0065, 0.008, 6);
    }
    o.disco(s > 0 ? 'motor' : 'metal', [x, m.y, z], 0.03, 0.006, 20);
  }
  // Descanso lateral recolhido, do lado esquerdo.
  const [, py, pz] = f.pedaleira;
  if (!f.automatica && f.quadro !== 'custom') o.tubo('preto', [0.1, py - 0.05, pz + 0.06], [0.13, py - 0.07, pz - 0.2], 0.009).bloco('preto', [0.135, py - 0.07, pz - 0.215], [0.03, 0.012, 0.045]);
  if (f.discos > 0 && f.motor.tipo !== 'deitado') {
    const larg = f.pneus[1][0] / 1000;
    const rT = raioPneu(f.pneus[1]);
    o.movel(balanca, () => o.bloco('motor', [-(larg * 0.35 + 0.03), rT + 0.075, -meio + 0.07], [0.04, 0.045, 0.085], 0.5));
  }
}

/** O que enche o meio das motos de corrente: tampas do motor, pedais, chapas, para-barro e mangueiras. A de motor boxer traz isto na ficha. */
function montarMecanica(o: Bancada, v: Bancada, f: FormaMoto, noGarfo: (y: number, x?: number) => V3, balanca: Segue): void {
  const { motor: m, guidao: g, pedaleira: [fx, fy, fz] } = f;
  const { tipo, y, z } = m;
  const meio = f.entreEixos / 2;
  const meia = m.larg / 2;
  const [rF, rT] = [raioPneu(f.pneus[0]), raioPneu(f.pneus[1])];
  const larg = f.pneus[1][0] / 1000;
  const emLinha = tipo === 'dois' || tipo === 'tres' || tipo === 'quatro';

  // Tampa do pinhão, à esquerda, e a da embreagem, à direita, com a boca do óleo.
  o.casco('motor', [[z - 0.06, y + 0.005, 0.016, 0.05, meia * 0.86], [z - 0.13, y + 0.015, 0.026, 0.066, meia * 0.84], [z - 0.2, y + 0.02, 0.014, 0.045, meia * 0.72]], 3.5)
    .casco('cinza', [[z + 0.1, y - 0.005, 0.012, 0.05, meia * 0.94], [z + 0.03, y, 0.03, 0.088, meia * 0.94], [z - 0.07, y + 0.005, 0.03, 0.084, meia * 0.94], [z - 0.13, y + 0.01, 0.012, 0.045, meia * 0.9]], 2.8, -1)
    .disco('preto', [-(meia + 0.02), y + 0.055, z + 0.065], 0.016, 0.02, 10)
    .disco('motor', [-(meia + 0.014), y, z - 0.02], 0.05, 0.016, 24);
  // Nervuras do cárter e bujão do óleo.
  for (let i = 0; i < 4; i++) o.bloco('motor', [0, y - 0.1, z + 0.1 - i * 0.055], [meia * 1.45, 0.022, 0.008]);
  o.disco('metal', [0, y - 0.112, z - 0.02], 0.012, 0.03, 8);

  if (tipo === 'um') {
    // Cabeçote: tampa das válvulas, vela com o cabo, admissão e o corpo do carburador.
    const alto = y + 0.335;
    const frente = z + 0.14;
    o.casco('motor', [[frente + 0.075, alto - 0.022, m.larg * 0.24, 0.022], [frente + 0.045, alto - 0.006, m.larg * 0.33, 0.034], [frente - 0.045, alto + 0.014, m.larg * 0.33, 0.034], [frente - 0.075, alto + 0.008, m.larg * 0.24, 0.022]], 4);
    for (const s of [1, -1]) o.disco('cinza', [s * m.larg * 0.34, alto + 0.004, frente], 0.026, 0.018, 14);
    o.tubo('metal', [m.larg * 0.36, alto - 0.05, frente + 0.01], [m.larg * 0.5, alto - 0.036, frente + 0.012], 0.009)
      .cano('preto', [[m.larg * 0.5, alto - 0.036, frente + 0.012], [m.larg * 0.56, alto + 0.01, frente - 0.02], [0.05, alto + 0.05, frente - 0.1]], 0.0055)
      .casco('cinza', [[z - 0.02, y + 0.25, 0.034, 0.036], [z - 0.055, y + 0.255, 0.042, 0.05], [z - 0.1, y + 0.258, 0.036, 0.04]], 3.5)
      .bola('motor', [0, y + 0.205, z - 0.06], [0.032, 0.03, 0.032])
      .tubo('preto', [0, y + 0.258, z - 0.1], [0, y + 0.265, z - 0.2], 0.036, 0.045, 14);
    // Motor de partida atrás do cilindro e o suporte que prende o motor ao quadro.
    o.disco('cinza', [0, y + 0.12, z - 0.075], 0.032, meia * 1.2, 14);
    o.placa('preto', [[z + 0.2, y + 0.06], [z + 0.14, y + 0.03], [z + 0.14, y - 0.03], [z + 0.19, y - 0.05]], 0.05, 0.008, 0, 0, 0.01).placa('preto', [[z + 0.2, y + 0.06], [z + 0.14, y + 0.03], [z + 0.14, y - 0.03], [z + 0.19, y - 0.05]], -0.05, 0.008, 0, 0, 0.01);
  } else if (emLinha) {
    // Bloco cheio, com a tampa do comando, os corpos de injeção e o cárter fundo.
    const alto = y + 0.3;
    const frente = z + 0.165;
    o.casco('motor', [[frente + 0.085, alto - 0.055, m.larg * 0.4, 0.05], [frente + 0.05, alto - 0.03, m.larg * 0.49, 0.075], [frente - 0.06, alto - 0.01, m.larg * 0.49, 0.075], [frente - 0.1, alto - 0.03, m.larg * 0.42, 0.05]], 5)
      .casco('preto', [[frente + 0.06, alto + 0.03, m.larg * 0.4, 0.018], [frente, alto + 0.045, m.larg * 0.45, 0.028], [frente - 0.07, alto + 0.05, m.larg * 0.42, 0.018]], 4)
      .casco('motor', [[z + 0.13, y - 0.11, meia * 0.5, 0.03], [z + 0.06, y - 0.135, meia * 0.62, 0.05], [z - 0.07, y - 0.135, meia * 0.6, 0.05], [z - 0.14, y - 0.11, meia * 0.45, 0.03]], 4);
    const n = tipo === 'dois' ? 2 : tipo === 'tres' ? 3 : 4;
    for (let i = 0; i < n; i++) o.tubo('preto', [((i + 0.5) / n - 0.5) * m.larg * 0.8, alto - 0.03, frente - 0.08], [((i + 0.5) / n - 0.5) * m.larg * 0.7, alto + 0.01, frente - 0.19], 0.024, 0.03);
    // Mangueiras do radiador, filtro de óleo e bomba de água.
    if (!m.ar) o.cano('preto', [[-meia * 0.8, y + 0.2, z + 0.3], [-meia * 1.02, y + 0.17, z + 0.23], [-meia * 0.98, y + 0.05, z + 0.13]], 0.015)
      .cano('preto', [[meia * 0.8, y + 0.02, z + 0.32], [meia * 1.02, y + 0.01, z + 0.24], [meia * 0.96, y + 0.03, z + 0.12]], 0.015)
      .disco('cinza', [meia * 0.94, y + 0.02, z + 0.12], 0.034, 0.03, 16);
    o.casco('preto', [[z + 0.22, y - 0.07, 0.036, 0.036], [z + 0.15, y - 0.07, 0.036, 0.036]], 2);
    if (!m.ar) for (const s of [1, -1]) o.bloco('preto', [s * m.larg * 0.49, y + 0.12, z + 0.312], [0.02, 0.245, 0.045], -0.25);
  }

  // Pedal do câmbio à esquerda e o do freio à direita, com a borracha na ponta.
  const ponta = fz + 0.17;
  for (const s of [1, -1]) {
    const de: V3 = s > 0 ? [meia * 0.95, y - 0.05, z - 0.1] : [-0.11, fy - 0.01, fz - 0.02];
    o.cano(s > 0 ? 'metal' : 'motor', [de, [s * (fx - 0.04), fy - 0.005, fz + 0.08], [s * (fx - 0.01), fy + 0.015, ponta]], 0.0065)
      .tubo('preto', [s * (fx - 0.02), fy + 0.015, ponta], [s * (fx + 0.045), fy + 0.015, ponta], 0.0095);
    // Chapa que segura as pedaleiras do piloto e da garupa.
    if (!baixa(f)) o.placa('motor', [[fz + 0.05, fy + 0.05], [fz - 0.03, fy - 0.02], [fz - 0.27, fy + 0.08], [fz - 0.27, fy + 0.12], [fz - 0.06, fy + 0.12]], s * 0.105, 0.01, 0, 0, 0.012);
    // Borracha das pedaleiras.
    o.tubo('preto', [s * (fx - 0.03), fy + 0.003, fz], [s * (fx + 0.05), fy, fz], 0.017);
    // Eixo de trás: esticador da corrente e porca.
    const x = s * (larg / 2 + 0.03);
    o.movel(balanca, () => o.bloco('cinza', [x, rT, -meio + 0.01], [0.022, 0.05, 0.1]).disco('metal', [x + s * 0.014, rT, -meio], 0.016, 0.014, 6));
    const lado = s * Math.max(f.tubo[1], f.pneus[0][0] / 2000 + 0.035);
    v.movel(() => 1, () => v.disco('metal', [lado + s * f.tubo[0] * 1.3, rF, meio], 0.013, 0.014, 6));
  }
  // Protetor de cima da corrente, nas que têm a corrente à mostra.
  if (tipo !== 'deitado' && f.discos > 0) {
    const x = larg / 2 + 0.018 + 0.016;
    o.movel(balanca, () => o.placa('preto', [[-0.2, y + 0.075], [-meio + 0.1, rT + 0.105], [-meio - 0.02, rT + 0.1], [-meio - 0.02, rT + 0.085], [-0.2, y + 0.045]], x, 0.016, 0, 0, 0.008));
  }
  // Para-barro justo em cima da roda de trás, preso na balança.
  o.movel(balanca, () => {
    o.arco('preto', [0, rT, -meio], rT + 0.02, larg + 0.02, -0.15, 1.1, 0.008);
    for (const s of [1, -1]) {
      o.arco('preto', [s * (larg / 2 + 0.008), rT, -meio], rT - 0.025, 0.006, -0.1, 1.08, 0.05)
        .tubo('preto', [s * (larg / 2 + 0.014), rT * 1.72, -meio + rT * 0.72], [s * (larg / 2 + 0.02), rT + 0.06, -meio + rT * 0.72], 0.008);
    }
  });
  // Suporte da placa: uma chapa que desce da rabeta.
  const [ty, tz] = f.lanterna;
  const [ly, lz] = f.placa;
  const [dy, dz] = [ty - 0.02 - ly - 0.03, tz + 0.05 - lz - 0.015];
  o.bloco('preto', [0, (ty - 0.02 + ly + 0.03) / 2, (tz + 0.05 + lz + 0.015) / 2], [0.1, Math.hypot(dy, dz), 0.016], Math.atan2(dz, dy));

  // Reservatório do freio e comandos do punho.
  const dentro = g.larg - MANOPLA.comprimento - 0.03;
  const zp = g.z + MANOPLA.avanco;
  v.bloco('preto', [-dentro + 0.02, g.alto + 0.035, zp + 0.03], [0.055, 0.03, 0.04], 0.15).bloco('motor', [-dentro + 0.02, g.alto + 0.053, zp + 0.033], [0.05, 0.006, 0.036], 0.15);
  for (const [s, tinta] of [[1, 'pisca'], [-1, 'lanterna']] as const) v.bloco(tinta, [s * (dentro - 0.002), g.alto + 0.012, zp - 0.012], [0.01, 0.01, 0.006]);
  // Buzina embaixo da mesa do garfo.
  if (!f.espelho.carenagem) {
    const [, by, bz] = noGarfo(g.alto - 0.3);
    o.casco('preto', [[bz - 0.05, by, 0.03, 0.03], [bz - 0.03, by, 0.036, 0.036]], 2).casco('metal', [[bz - 0.03, by, 0.022, 0.022], [bz - 0.026, by, 0.02, 0.02]], 2);
  }
}

/** Cub: o motor fica pendurado, sem chapas dos lados. */
const baixa = (f: FormaMoto): boolean => f.quadro === 'baixo' || f.quadro === 'custom';

/** Amortecedor: haste por dentro e mola em volta. */
function mola(o: Bancada, a: V3, b: V3, raio: number): void {
  o.tubo('metal', a, b, raio * (o.leve ? 0.9 : 0.45));
  if (o.leve) return;
  const [de, ate] = [new Vector3(...a), new Vector3(...b)];
  const giro = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), ate.clone().sub(de).normalize());
  for (let i = 1; i <= 8; i++) {
    const p = de.clone().lerp(ate, 0.12 + (i / 9) * 0.76);
    o.por('detalhe', new TorusGeometry(raio, 0.005, 5, 14).applyQuaternion(giro), [p.x, p.y, p.z]);
  }
}

function montarGarfo(v: Bancada, f: FormaMoto, s: number, em: (y: number, x?: number) => V3, mesa: number, rF: number): void {
  const [r, lado] = f.tubo;
  const x = s * Math.max(lado, f.pneus[0][0] / 2000 + 0.035);
  const embaixo = em(rF, x);
  const cima = em(mesa, x);
  const corte = em(rF + (mesa - rF) * 0.45, x);
  /** Preso à roda. */
  const pe = (montar: () => void): Bancada => v.movel(() => 1, montar);
  /** Embaixo na roda e em cima no corpo: entra um no outro. */
  const estica = (de: number, ate: number, montar: () => void): Bancada => v.movel((_x, y) => limitar((ate - y) / (ate - de), 0, 1), montar);
  if (f.garfo === 'invertido') {
    // Tubo grosso em cima e haste fina embaixo.
    estica(rF, corte[1], () => v.tubo('metal', embaixo, corte, r * 0.8));
    v.tubo(f.corGarfo ?? 'motor', em(rF + 0.2, x), cima, r * 1.2);
    pe(() => v.tubo(f.corGarfo ? 'cinza' : 'preto', em(rF - 0.02, x), em(rF + 0.09, x), r * 1.15));
  } else if (f.garfo === 'coberto') {
    estica(rF, corte[1], () => v.tubo('preto', embaixo, corte, r));
    v.tubo('tinta', em(rF + 0.13, x), em(mesa - 0.06, x * 0.9), r * 1.45, r * 1.7);
  } else if (f.garfo === 'custom') {
    // Canos grossos cromados, com a capa larga em cima.
    estica(rF, mesa, () => v.tubo('metal', embaixo, cima, r * 1.1, undefined, 16));
    pe(() => v.tubo('cinza', em(rF - 0.03, x), em(rF + 0.3, x), r * 1.35, undefined, 16));
    v.tubo('metal', em(rF + 0.34, x), em(mesa - 0.02, x), r * 1.45, undefined, 16);
  } else {
    estica(rF, mesa, () => v.tubo('metal', embaixo, cima, r));
    pe(() => v.tubo('preto', em(rF - 0.02, x), corte, r * 1.32));
    if (f.garfo === 'sanfona') {
      if (v.leve) v.tubo('preto', corte, em(mesa - 0.19, x), r * 1.5);
      else estica(corte[1], mesa - 0.19, () => {
        for (let i = 0; i < 9; i++) v.tubo('preto', em(corte[1] + i * ((mesa - 0.19 - corte[1]) / 9), x), em(corte[1] + (i + 0.8) * ((mesa - 0.19 - corte[1]) / 9), x), r * 1.6, r * 1.3);
      });
    }
  }
  if (s < 0) {
    if (f.discos === 2) pe(() => v.bloco(f.corPinca ?? 'metal', [x * 0.8, rF + 0.09, embaixo[2] - 0.12], [0.04, 0.1, 0.055], -0.5));
    return;
  }
  if (f.discos) pe(() => v.bloco(f.corPinca ?? 'metal', [x * 0.8, rF + 0.09, embaixo[2] - 0.11], [0.04, 0.09, 0.05], -0.5));
  // Mesas que prendem os dois tubos e o para-lama, uma vez só.
  for (const y of [mesa, mesa - 0.17]) {
    const [, my, mz] = em(y);
    v.bloco('preto', [0, my, mz], [Math.abs(x) * 2 + 0.05, 0.028, 0.07], 0.4);
  }
  const larg = f.pneus[0][0] / 1000;
  const meio = f.entreEixos / 2;
  if (f.paralama === 'alto') {
    const topo = rF * 2;
    v.soltavel('paralama', () => v.casco('tinta', [
      // Longe do pneu, para a roda ter onde subir.
      [meio - 0.3, topo + 0.1, larg * 0.5, 0.016], [meio - 0.06, topo + 0.115, larg * 0.75, 0.022], [meio + 0.2, topo + 0.09, larg * 0.7, 0.018],
      [meio + 0.36, topo + 0.035, larg * 0.4, 0.01],
    ], 3));
  } else if (f.paralama !== 'nenhum') {
    const cobre = f.paralama === 'cobre';
    const cor = f.corParalama ?? 'tinta';
    pe(() => v.soltavel('paralama', () => {
      v.arco(cor, [0, rF, meio], rF + 0.016, larg + (cobre ? 0.05 : 0.025), cobre ? -1.5 : -1.15, cobre ? 0.7 : 0.4);
      for (const lado of [-1, 1]) {
        // Abas dos lados, que descem abraçando o pneu.
        v.arco(cor, [lado * (larg / 2 + (cobre ? 0.022 : 0.01)), rF, meio], rF - (cobre ? 0.05 : 0.03), 0.008, cobre ? -1.45 : -1.1, cobre ? 0.62 : 0.3, cobre ? 0.076 : 0.056);
        v.tubo(cor, [lado * (larg / 2 + 0.012), rF + rF * 0.98, meio - 0.06], [lado * Math.abs(x) * 0.95, rF + 0.2, em(rF + 0.2)[2]], 0.012, undefined, 6);
      }
    }));
  }
}

function montarQuadro(o: Bancada, f: FormaMoto, cabeca: V3, giro: readonly [number, number]): void {
  const { motor: m, banco } = f;
  const [, cy, cz] = cabeca;
  const fim: [number, number] = [f.lanterna[0] - 0.07, f.lanterna[1] + 0.16];
  const largo = Math.max(0.09, m.larg / 2 + 0.015);
  const alto = banco.alto - 0.11;
  o.tubo('preto', [0, cy - 0.06, cz + 0.02], [0, cy + 0.1, cz - 0.05], 0.034);
  for (const s of [1, -1]) {
    // Parte de trás, que segura o banco, e as escoras dela. Na custom, o para-lama faz este serviço.
    if (f.quadro !== 'custom') o.tubo('preto', [s * 0.07, alto, -0.1], [s * 0.07, fim[0], fim[1]], 0.014).tubo('preto', [s * 0.08, ...giro], [s * 0.07, (alto + fim[0]) / 2, (fim[1] - 0.1) / 2], 0.013);
    if (f.quadro === 'perfil') {
      // Duas vigas largas de alumínio abraçando o motor.
      o.casco('motor', [[cz - 0.01, cy, 0.025, 0.05, 0.05], [cz - 0.14, cy - 0.06, 0.018, 0.06, largo - 0.04], [-0.05, alto - 0.06, 0.018, 0.065, largo - 0.05], [-0.2, giro[0] + 0.04, 0.022, 0.1, 0.1]], 4, s);
      continue;
    }
    if (f.quadro === 'trelica') {
      const cima = (t: number): V3 => [s * (0.05 + (largo - 0.05) * Math.min(1, t * 1.6)), cy + 0.02 + (alto - cy) * t, cz - (cz + 0.16) * t];
      const baixo = (t: number): V3 => [s * (0.05 + (largo - 0.05) * Math.min(1, t * 1.6)), cy - 0.1 + (giro[0] + 0.06 - cy + 0.1) * t, cz - (cz + 0.19) * t];
      o.tubo('preto', cima(0), cima(0.62), 0.016).tubo('preto', cima(0.62), cima(1), 0.016).tubo('preto', baixo(0), baixo(0.62), 0.016).tubo('preto', baixo(0.62), baixo(1), 0.016);
      if (!o.leve) for (const t of [0.12, 0.45, 0.78]) o.tubo('preto', baixo(t), cima(t + 0.17), 0.011).tubo('preto', cima(t + 0.17), baixo(t + 0.33), 0.011);
      continue;
    }
    if (f.quadro === 'baixo' || f.quadro === 'coberto') continue;
    // Berço: desce na frente do motor e volta por baixo.
    o.cano('preto', [[s * 0.02, cy - 0.04, cz], [s * 0.06, m.y + 0.05, m.z + 0.24], [s * 0.08, m.y - 0.13, m.z + 0.14], [s * 0.08, m.y - 0.14, m.z - 0.14], [s * 0.08, ...giro]], 0.014);
  }
  // Caixa do filtro e bateria: enche o vão embaixo do banco.
  if (f.quadro !== 'baixo' && f.quadro !== 'coberto') {
    o.casco('preto', [
      [0.06, alto - 0.03, 0.045, 0.05], [-0.1, alto - 0.08, 0.07, 0.1], [-0.27, alto - 0.07, 0.075, 0.09], [-0.44, alto + 0.01, 0.06, 0.035],
    ], 4);
  }
  if (f.quadro === 'tubo') o.tubo('preto', [0, cy + 0.02, cz - 0.02], [0, alto, -0.12], 0.022).tubo('preto', [0, alto, -0.12], [0, ...giro], 0.02);
}

function montarMotor(o: Bancada, f: FormaMoto): void {
  const { tipo, larg, y, z } = f.motor;
  const meia = larg / 2;
  const { leve } = o;
  if (tipo === 'balanca') {
    // Motor e câmbio em uma peça só, que balança junto com a roda de trás.
    const [meio, rT] = [f.entreEixos / 2, raioPneu(f.pneus[1])];
    const fora = f.pneus[1][0] / 2000 + 0.055;
    o.casco('motor', [[z + 0.24, y + 0.03, 0.06, 0.05], [z + 0.16, y + 0.01, 0.1, 0.085], [z + 0.04, y + 0.02, 0.1, 0.09], [z - 0.02, y + 0.04, 0.07, 0.05]], 4)
      .casco('motor', [[z + 0.2, y + 0.03, 0.02, 0.05, fora], [z + 0.1, y + 0.02, 0.038, 0.08, fora], [-meio + 0.06, rT + 0.005, 0.038, 0.08, fora], [-meio - 0.07, rT, 0.02, 0.045, fora]], 3.4)
      .casco('preto', [[z + 0.16, y + 0.03, 0.01, 0.03, fora + 0.034], [z + 0.06, y + 0.02, 0.012, 0.055, fora + 0.036], [-meio + 0.07, rT + 0.01, 0.012, 0.05, fora + 0.036], [-meio, rT, 0.008, 0.025, fora + 0.034]], 3.4)
      .tubo('motor', [-0.07, y + 0.02, z + 0.1], [-fora, rT, -meio], 0.022);
    return;
  }
  // Cárter e tampas redondas dos lados.
  o.casco('motor', [[z - 0.2, y + 0.02, meia * 0.6, 0.07], [z - 0.12, y, meia * 0.8, 0.105], [z + 0.06, y - 0.01, meia * 0.85, 0.11], [z + 0.15, y - 0.01, meia * 0.6, 0.075]], 4);
  for (const s of [1, -1]) o.disco(s > 0 ? 'metal' : 'motor', [s * meia * 0.82, y, z + (s > 0 ? 0.05 : -0.03)], s > 0 ? 0.082 : 0.095, meia * 0.36);
  /** Cilindro com aletas, da base até o cabeçote. */
  const cilindro = (a: V3, b: V3, l: number, p: number, aletas: number): void => {
    const [de, ate] = [new Vector3(...a), new Vector3(...b)];
    const rumo = ate.clone().sub(de).normalize();
    const giro = new Quaternion().setFromUnitVectors(CIMA, rumo);
    const chapa = (t: number, lx: number, alt: number, pz: number, tinta: TintaPeca): void => {
      const c = de.clone().lerp(ate, t);
      o.por(tinta, new BoxGeometry(lx, alt, pz).applyQuaternion(giro), [c.x, c.y, c.z]);
    };
    const tamanho = de.distanceTo(ate);
    chapa(0.45, l * 0.82, tamanho * 0.9, p * 0.8, 'motor');
    const n = leve ? 3 : aletas;
    for (let i = 0; i < n; i++) chapa(0.1 + (i / n) * 0.62, l, leve ? 0.014 : 0.007, p, tipo === 'boxer' ? 'metal' : 'cinza');
    chapa(0.88, l * 0.9, tamanho * 0.24, p * 0.95, 'motor');
    chapa(1.02, l * 0.7, 0.025, p * 0.7, 'metal');
  };
  if (tipo === 'deitado') {
    cilindro([0, y + 0.02, z + 0.1], [0, y + 0.07, z + 0.33], 0.15, 0.14, 8);
    return;
  }
  if (tipo === 'boxer') {
    const alto = y + 0.07;
    for (const s of [1, -1]) {
      cilindro([s * meia * 0.6, alto - 0.02, z + 0.03], [s * (meia + 0.12), alto, z + 0.03], 0.19, 0.19, 7);
      // Cabeçote: concha grande e arredondada na ponta do cilindro, com a tampa clara e os parafusos.
      const x = meia + 0.155;
      const concha = (tinta: TintaPeca, k: number, fora: number): void => void o.casco(tinta, [
        [z + 0.03 + 0.135 * k, alto + 0.004, 0.035, 0.045 * k, x - 0.01 + fora], [z + 0.03 + 0.1 * k, alto + 0.002, 0.06, 0.082 * k, x + fora],
        [z + 0.03, alto, 0.066, 0.096 * k, x + fora], [z + 0.03 - 0.1 * k, alto - 0.006, 0.06, 0.08 * k, x + fora], [z + 0.03 - 0.13 * k, alto - 0.01, 0.035, 0.045 * k, x - 0.01 + fora],
      ], 3, s);
      concha('motor', 1, 0);
      concha('cinza', 0.72, 0.008);
      if (!leve) for (const dz of [-0.085, 0.085]) for (const dy of [-0.05, 0.05]) o.disco('metal', [s * (x + 0.058), alto + dy, z + 0.03 + dz], 0.008, 0.014, 6);
    }
    return;
  }
  if (tipo === 'v2') {
    // Dois cilindros em V, um de cada lado do carburador, com as varetas cromadas.
    for (const k of [1, -1]) {
      const [de, ate]: [V3, V3] = [[0, y + 0.08, z + k * 0.05], [0, y + 0.33, z + k * 0.165]];
      cilindro(de, ate, larg * 0.62, 0.15, 11);
      o.casco('metal', [[ate[2] + 0.075, ate[1] + 0.02, larg * 0.22, 0.025], [ate[2], ate[1] + 0.035, larg * 0.32, 0.045], [ate[2] - 0.075, ate[1] + 0.02, larg * 0.22, 0.025]], 3.2);
      if (!leve) for (const dz of [-0.02, 0.02]) o.tubo('metal', [-larg * 0.34, de[1] - 0.02, de[2] + dz], [-larg * 0.34, ate[1], ate[2] + dz], 0.009);
    }
    o.casco('motor', [[z + 0.05, y + 0.24, 0.05, 0.05], [z - 0.05, y + 0.24, 0.05, 0.05]], 3);
    return;
  }
  if (tipo === 'um') {
    cilindro([0, y + 0.08, z + 0.05], [0, y + 0.31, z + 0.13], larg * 0.8, 0.16, 9);
    o.tubo('preto', [0, y + 0.24, z + 0.02], [0, y + 0.26, z - 0.16], 0.03, 0.05);
    return;
  }
  // Dois, três ou quatro cilindros em linha, com radiador na frente.
  cilindro([0, y + 0.08, z + 0.07], [0, y + 0.28, z + 0.16], larg * 0.94, 0.18, 5);
  if (!f.motor.ar) o.bloco('preto', [0, y + 0.12, z + 0.31], [larg * 0.95, 0.24, 0.035], -0.25);
  if (!leve && !f.motor.ar) for (let i = 0; i < 7; i++) o.bloco('motor', [0, y + 0.03 + i * 0.03, z + 0.333 - i * 0.0077], [larg * 0.88, 0.006, 0.04], -0.25);
  const n = tipo === 'dois' ? 2 : tipo === 'tres' ? 3 : 4;
  if (tipo !== 'quatro' && !leve && !f.motor.ar) {
    for (let i = 0; i < n; i++) {
      const x = ((i + 0.5) / n - 0.5) * larg * 0.75;
      o.cano('metal', [[x, y + 0.2, z + 0.2], [x, y + 0.04, z + 0.27], [x * 0.5 - 0.03, y - 0.13, z + 0.14]], 0.018);
    }
  }
}

function montarEscape(o: Bancada, f: FormaMoto, escape: string): void {
  const { cano, ponteira: [a, b], raio: [r0, r1], esquerda, ponta, par } = f.escape;
  const direita = esquerda ? 1 : -1;
  // Na rabeta, dois lados cairiam no mesmo lugar: a ponteira dupla abre um pouco.
  const meio = b[0] < 0.05 ? 0.075 : 0;
  const dois = escape === 'duplo' || par === true;
  for (const s of dois ? [direita, -direita] : [direita]) {
    const e = ([x, y, z]: V3): V3 => [s * (dois ? Math.max(x, meio) : x), y, z];
    const fino = Math.max(0.017, Math.min(0.024, r0 * 0.45));
    o.cano('metal', [...cano.map(e), e(a)], fino);
    o.soltavel(s === direita ? 'ponteira' : undefined, () => {
      if (escape === 'curto') {
        // Mais curta e grossa, com a boca aberta.
        const fim: V3 = [a[0] + (b[0] - a[0]) * 0.5, a[1] + (b[1] - a[1]) * 0.5, a[2] + (b[2] - a[2]) * 0.5];
        o.tubo('preto', e(a), e(fim), r0 * 0.9, r1 * 1.15, 16);
        const alem: V3 = [fim[0], fim[1] + 0.005, fim[2] - 0.03];
        o.tubo('metal', e(fim), e(alem), r1 * 0.95, undefined, 14);
        return;
      }
      const d = new Vector3(...b).sub(new Vector3(...a)).normalize();
      const em = (t: number): V3 => e([a[0] + d.x * t, a[1] + d.y * t, a[2] + d.z * t]);
      const total = new Vector3(...a).distanceTo(new Vector3(...b));
      if (escape === 'esportivo') {
        // Corpo sextavado de carbono, com a boca inclinada de metal e o anel queimado.
        const fim = Math.min(total, 0.46);
        o.tubo('metal', em(0), em(0.07), fino, r0 * 0.95, 6).tubo('preto', em(0.07), em(fim - 0.07), r0 * 1.02, r1 * 1.05, 6)
          .tubo('queimado', em(fim - 0.08), em(fim - 0.055), r1 * 1.08, undefined, 6).tubo('metal', em(fim - 0.06), em(fim), r1 * 1.02, r1 * 0.7, 6).tubo('preto', em(fim - 0.01), em(fim + 0.003), r1 * 0.5, undefined, 12);
        return;
      }
      if (escape === 'megafone') {
        // Cone que abre até a boca.
        const fim = Math.min(total, 0.5);
        o.tubo('metal', em(0), em(fim), fino * 1.05, r1 * 1.3, 20).tubo('cinza', em(fim - 0.012), em(fim + 0.004), r1 * 1.36, undefined, 20).tubo('preto', em(fim), em(fim + 0.006), r1 * 1.15, undefined, 20);
        return;
      }
      if (escape === 'gp') {
        // De corrida: curtinho, com a tela na boca.
        o.tubo('cinza', em(0), em(0.05), fino, r1 * 0.8, 18).tubo('motor', em(0.05), em(0.2), r1 * 0.86, r1, 18).tubo('ouro', em(0.2), em(0.222), r1 * 1.05, undefined, 18).tubo('preto', em(0.221), em(0.226), r1 * 0.85, undefined, 18);
        return;
      }
      if (escape === 'reto') {
        // Só o cano, cortado e queimado na ponta.
        const fim = Math.min(total, 0.3);
        o.tubo('metal', em(0), em(fim), fino, undefined, 12).tubo('queimado', em(fim - 0.07), em(fim + 0.002), fino * 1.12, undefined, 12).tubo('preto', em(fim), em(fim + 0.004), fino * 0.9, undefined, 12);
        return;
      }
      o.tubo('motor', em(0), em(0.06), fino, r0, 16).tubo('metal', em(0.06), em(total), r0, r1, 18);
      if (ponta) o.tubo(ponta, em(total * 0.78), em(total + 0.002), (r0 + (r1 - r0) * 0.78) * 1.03, r1 * 1.03, 18);
      o.tubo('preto', em(total), em(total + 0.012), r1 * 1.04, r1 * 0.95, 16);
      // Protetor de calor.
      if (!o.leve && !ponta) o.tubo('preto', e([a[0] + d.x * 0.1 + r0 * 0.35, a[1] + d.y * 0.1 + r0 * 0.3, a[2] + d.z * 0.1]), e([a[0] + d.x * total * 0.6 + r0 * 0.35, a[1] + d.y * total * 0.6 + r0 * 0.3, a[2] + d.z * total * 0.6]), r0 * 0.75);
    });
  }
}
