import {
  BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CylinderGeometry, Euler, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BRACO_CORPO as B, CABECA as H, DOBRAS as D, JUNTAS as J, MALHA_CORPO, PERNA_CORPO as P, SAPATO, TRONCO as T, type Anel,
} from '../config/corpo';
import { compartilhar } from '../world/nivel';
import type { Forma, NomeTinta } from './modelo';

/** Ossos, na ordem do esqueleto. Os de cada lado vêm em pares: direita (-X) e esquerda (+X). */
export const OSSOS = {
  tronco: 0, cabeca: 1, ombro: [2, 3], cotovelo: [4, 5], mao: [6, 7], quadril: [8, 9], joelho: [10, 11], pe: [12, 13],
} as const;
type Malha = Readonly<Record<keyof (typeof MALHA_CORPO)['completo'], number>>;
/** Detalhe do corpo que está sendo montado. */
let M: Malha = MALHA_CORPO.completo;
type Pesos = readonly (readonly [osso: number, peso: number])[];

const subida = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const monte = (v: number, meio: number, largura: number): number => Math.exp(-(((v - meio) / largura) ** 2));

/** Passa uma curva macia pelos anéis, em intervalos curtos. */
export function afinar(aneis: readonly Anel[], passo: number): [number, number, number, number][] {
  const saida: [number, number, number, number][] = [];
  const em = (i: number, k: number): number => aneis[Math.min(aneis.length - 1, Math.max(0, i))]![k] ?? 0;
  for (let i = 0; i < aneis.length - 1; i++) {
    const n = Math.max(1, Math.round(Math.abs(em(i + 1, 0) - em(i, 0)) / passo));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const c = (k: number): number => {
        const [a, b, d, e] = [em(i - 1, k), em(i, k), em(i + 1, k), em(i + 2, k)];
        return 0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t ** 3);
      };
      saida.push([em(i, 0) + (em(i + 1, 0) - em(i, 0)) * t, Math.max(0.004, c(1)), Math.max(0.004, c(2)), c(3)]);
    }
  }
  const u = aneis.length - 1;
  saida.push([em(u, 0), em(u, 1), em(u, 2), em(u, 3)]);
  return saida;
}

interface Tubo {
  lados: number;
  passo?: number;
  /** Dobras do pano (m) e o que faz uma peça sair diferente da outra. */
  dobras?: number;
  semente?: number;
  /** 2 = oval; maior = mais quadrado. */
  quina?: number;
  /** Folga para fora (m). */
  folga?: number;
  /** Fecha a ponta do começo, a do fim, ou vira a barra para dentro no fim. */
  comeco?: 'aberto' | 'fechado' | 'barra';
  fim?: 'aberto' | 'fechado' | 'barra';
}

/** Superfície que passa pelos anéis, na vertical. */
export function tubo(aneis: readonly Anel[], o: Tubo): BufferGeometry {
  const lista = afinar(aneis, o.passo ?? M.passo);
  const virar = (a: readonly [number, number, number, number], sentido: number): [number, number, number, number][] =>
    [[a[0], a[1] - 0.007, a[2] - 0.007, a[3]], [a[0] + 0.025 * sentido, a[1] - 0.01, a[2] - 0.01, a[3]]];
  const rumo = Math.sign(lista.at(-1)![0] - lista[0]![0]);
  const miolo = lista.length;
  const antes = o.comeco === 'barra' ? virar(lista[0]!, rumo).reverse() : [];
  const todos = [...antes, ...lista, ...(o.fim === 'barra' ? virar(lista.at(-1)!, -rumo) : [])];
  const n = o.lados;
  const pos: number[] = [];
  const indice: number[] = [];
  const s = o.semente ?? 0;
  const e = 2 / (o.quina ?? 2);
  todos.forEach(([y, l, p, f], i) => {
    const k = i - antes.length;
    // As dobras somem nas pontas, para as peças encaixarem.
    const beira = o.dobras ? o.dobras * Math.min(1, Math.max(0, Math.min(k, miolo - 1 - k)) / 3) : 0;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * Math.PI * 2;
      const dobra = beira * (0.55 * Math.sin(y * 58 + 1.9 * Math.sin(a + s) + s) + 0.45 * Math.sin(y * 27 - a * 2 + s * 2.3) + 0.3 * Math.sin(a * 5 + y * 9 + s));
      const [c, q] = [Math.cos(a), Math.sin(a)];
      const fora = (o.folga ?? 0) + dobra;
      pos.push(Math.sign(q) * Math.abs(q) ** e * (l + fora), y, f + Math.sign(c) * Math.abs(c) ** e * (p + fora));
    }
  });
  const face = (a: number, b: number, c: number): void => void (rumo > 0 ? indice.push(a, b, c) : indice.push(a, c, b));
  for (let i = 0; i < todos.length - 1; i++) {
    for (let j = 0; j < n; j++) {
      const [a, b] = [i * n + j, i * n + ((j + 1) % n)];
      face(a, b, a + n);
      face(b, b + n, a + n);
    }
  }
  const tampa = (i: number, sentido: number): void => {
    const centro = pos.length / 3;
    pos.push(0, todos[i]![0], todos[i]![3]);
    for (let j = 0; j < n; j++) {
      const [a, b] = [i * n + j, i * n + ((j + 1) % n)];
      if (sentido > 0) face(a, b, centro);
      else face(b, a, centro);
    }
  };
  if (o.comeco === 'fechado') tampa(0, -1);
  if (o.fim === 'fechado') tampa(todos.length - 1, 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

/** Ponto da superfície da cabeça, medido do centro dela. `a`: volta (0 = rosto); `f`: do topo (0) ao queixo (pi). */
export function pontoDaCabeca(a: number, f: number, folga = 0, rosto = true): [number, number, number] {
  const [dx, dy, dz] = [Math.sin(f) * Math.sin(a), Math.cos(f), Math.sin(f) * Math.cos(a)];
  const baixo = subida(0.1, -0.95, dy);
  // O queixo estreita, a nuca recolhe e a testa fica um pouco reta.
  let x = dx * (H.larg + folga) * (1 - 0.17 * baixo) * (1 + 0.05 * monte(dy, 0.25, 0.35));
  const y = dy * (H.alt + folga);
  let z = dz * (H.prof + folga) * (dz > 0 ? 0.97 - 0.1 * baixo : 1 - 0.42 * baixo) + baixo * 0.018;
  if (!rosto || dz <= 0) return [x, y, z];
  const lado = Math.abs(x);
  z -= 0.011 * monte(lado, 0.038, 0.019) * monte(y, 0.004, 0.014);
  z += 0.005 * monte(lado, 0.034, 0.03) * monte(y, 0.03, 0.009);
  z += 0.005 * monte(lado, 0.052, 0.022) * monte(y, -0.028, 0.02);
  // Nariz: cresce da testa até a ponta; as asas ficam dos lados dela.
  z += (0.007 + 0.017 * subida(0.014, -0.03, y)) * monte(x, 0, 0.0115) * subida(-0.046, -0.036, y) * subida(0.03, 0.008, y);
  z += 0.009 * monte(lado, 0.013, 0.008) * monte(y, -0.034, 0.008);
  z += 0.006 * monte(x, 0, 0.026) * monte(y, -0.066, 0.016);
  z += 0.008 * monte(x, 0, 0.026) * monte(y, -0.112, 0.018);
  x *= 1 + 0.03 * monte(y, -0.03, 0.03);
  return [x, y, z];
}

/** Casca em volta da cabeça. Os lados se concentram no rosto, que tem mais detalhe. */
function cascaDaCabeca(folga: number, lados: number, aneis: number, rosto: boolean, fica?: (a: number, y: number) => number): BufferGeometry {
  const pos: number[] = [];
  const some: number[] = [];
  const indice: number[] = [];
  for (let i = 0; i <= aneis; i++) {
    for (let j = 0; j < lados; j++) {
      const u = (j / lados) * Math.PI * 2;
      const a = rosto ? u - 0.5 * Math.sin(u) : u;
      const f = Math.min(Math.PI - 0.001, Math.max(0.001, (i / aneis) * Math.PI));
      const k = fica ? fica(a, Math.cos(f) * H.alt) : 1;
      const [x, y, z] = pontoDaCabeca(a, f, fica ? -0.006 + (folga + 0.006) * k : folga, rosto);
      pos.push(x, y + J.cintura + H.y, z + H.z);
      some.push(k);
    }
  }
  for (let i = 0; i < aneis; i++) {
    for (let j = 0; j < lados; j++) {
      const [a, b] = [i * lados + j, i * lados + ((j + 1) % lados)];
      if (some[a]! + some[b]! + some[a + lados]! + some[b + lados]! <= 0) continue;
      indice.push(a, a + lados, b, b, a + lados, b + lados);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

/** Cabelo rente à cabeça, com testa, costeletas e nuca livres. Altura no corpo de pé, a partir do chão. */
export function cabeloRente(folga: number): BufferGeometry {
  return cascaDaCabeca(folga, M.cabeloLados, M.cabeloAneis, false, (a, y) => {
    const volta = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    const linha = 0.07 - 0.062 * subida(0.75, 1.15, volta) - 0.062 * subida(1.55, 2.1, volta);
    return subida(linha - 0.008, linha + 0.012, y);
  });
}

/** Tudo o que se vê do corpo, em uma peça só presa ao esqueleto. */
export function montarCorpo(f: Forma, tintas: readonly NomeTinta[], detalhe: keyof typeof MALHA_CORPO = 'completo'): BufferGeometry {
  M = MALHA_CORPO[detalhe];
  const longe = detalhe === 'longe';
  const prontas: BufferGeometry[] = [];
  const p = new Vector3();
  const por = (g: BufferGeometry, tinta: NomeTinta, pesos: Pesos | ((v: Vector3) => Pesos), sombra?: (v: Vector3) => number): void => {
    g.deleteAttribute('uv');
    if (!g.index) throw new Error('Peça sem índice.');
    const pos = g.getAttribute('position');
    const n = pos.count;
    const [ossos, forcas] = [new Uint8Array(n * 4), new Float32Array(n * 4)];
    const escuro = new Float32Array(n).fill(1);
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i);
      const lista = typeof pesos === 'function' ? pesos(p) : pesos;
      const soma = lista.reduce((s, [, w]) => s + w, 0) || 1;
      lista.forEach(([osso, w], k) => {
        ossos[i * 4 + k] = osso;
        forcas[i * 4 + k] = w / soma;
      });
      if (sombra) escuro[i] = sombra(p);
    }
    g.setAttribute('skinIndex', new BufferAttribute(ossos, 4));
    g.setAttribute('skinWeight', new BufferAttribute(forcas, 4));
    g.setAttribute('sombra', new BufferAttribute(escuro, 1));
    g.setAttribute('tinta', new BufferAttribute(new Float32Array(n).fill(tintas.indexOf(tinta)), 1));
    prontas.push(g);
  };
  /** Peça dura, presa a um osso só. */
  const dura = (g: BufferGeometry, tinta: NomeTinta, osso: number, x: number, y: number, z: number, giro: readonly [number, number, number] = [0, 0, 0], escala: readonly [number, number, number] = [1, 1, 1]): void =>
    por(g.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...giro)), new Vector3(...escala))), tinta, [[osso, 1]]);

  const { molde } = f;
  const grosso = molde === 'moletom' || molde === 'jaqueta';
  const comprida = grosso || molde === 'comprida';
  const [meioOmbro, altoOmbro] = [J.ombro[0], J.cintura + J.ombro[1]];

  // --- Tronco ---
  const noTronco: Pesos = [[OSSOS.tronco, 1]];
  /** Perto do ombro, o pano acompanha um pouco o braço. */
  const pesoCamisa = (v: Vector3): Pesos => {
    const i = v.x < 0 ? 0 : 1;
    const w = 0.45 * subida(0.12, 0.2, Math.abs(v.x)) * subida(1.22, 1.34, v.y);
    return [[OSSOS.tronco, 1 - w], [OSSOS.ombro[i], w]];
  };
  const sombraTronco = (v: Vector3): number => 1 - 0.38 * subida(0.13, 0.19, Math.abs(v.x)) * monte(v.y, 1.24, 0.09) - 0.2 * subida(1.0, 0.92, v.y);
  const pescoco = (v: Vector3): Pesos => {
    const w = subida(1.45, 1.55, v.y);
    return [[OSSOS.tronco, 1 - w], [OSSOS.cabeca, w]];
  };
  const pele = molde === 'regata' ? T.corpo : T.corpo.slice(5);
  por(tubo(pele, { lados: M.tronco }), 'pele', (v) => (v.y > 1.44 ? pescoco(v) : pesoCamisa(v)), (v) => 1 - 0.35 * subida(1.5, 1.55, v.y) - 0.3 * (molde === 'regata' ? 0 : subida(1.5, 1.47, v.y)));

  const perfil: readonly Anel[] = grosso ? T.camisa.map(([y, l, q, z = 0]) => [y, l + 0.01, q + 0.01, z] as const) : T.camisa;
  const dobras = grosso ? D.grosso : D.camisa;
  /** Faixa de outra cor, colada por fora da camisa, entre duas alturas. */
  const faixa = (de: number, ate: number, tinta: NomeTinta, folga = 0.0022): void => {
    const fina = afinar(perfil, 0.006).filter(([y]) => y >= de - 0.004 && y <= ate + 0.004);
    const g = tubo(fina, { lados: M.tronco, passo: 1, folga: folga + 0.001 });
    // As mesmas dobras da camisa, para uma não atravessar a outra.
    const base = tubo(perfil, { lados: M.tronco, dobras, semente: 1.3, quina: 2.25 });
    encostar(g, base, M.tronco, folga);
    por(g, tinta, pesoCamisa, sombraTronco);
  };
  if (molde === 'regata') {
    const corte = T.camisa.filter(([y]) => y < 1.3).map(([y, l, q, z = 0]) => [y, l - 0.006, q - 0.006, z] as const);
    por(tubo(corte, { lados: M.tronco, dobras: D.camisa, semente: 1.3, comeco: 'barra' }), 'camisa', pesoCamisa, sombraTronco);
    // Alças: sobem do peito, passam pelo ombro e descem nas costas.
    for (const s of [-1, 1]) por(alca(s), 'camisa', pesoCamisa);
    por(tubo([[1.272, 0.187, 0.1265, 0.008], [1.284, 0.187, 0.1265, 0.008]], { lados: M.tronco }), 'faixa', pesoCamisa, sombraTronco);
  } else {
    por(tubo(perfil, { lados: M.tronco, dobras, semente: 1.3, quina: 2.25, comeco: 'barra' }), 'camisa', pesoCamisa, sombraTronco);
  }
  if (molde === 'faixa') faixa(1.1, 1.29, 'faixa');
  if (molde === 'camiseta' && !longe) faixa(1.17, 1.225, 'faixa');
  if (molde === 'time') faixa(1.09, 1.29, 'faixa');
  if (molde === 'listrada') for (const y of [0.98, 1.06, 1.14, 1.22, 1.3]) faixa(y, y + 0.034, 'faixa');
  const gola = (tinta: NomeTinta, grossura: number): void =>
    por(new TorusGeometry(0.071, grossura, 5, 18).rotateX(Math.PI / 2 + 0.1).scale(1, 1, 0.94).translate(0, 1.475, -0.004), tinta, noTronco);
  if (molde === 'time') {
    const risco = (l: number, a: number, x: number, y: number): void => dura(new BoxGeometry(l, a, 0.012), 'camisa', OSSOS.tronco, x, 1.19 + y, -0.122, [0.06, 0, 0]);
    risco(0.026, 0.14, 0.055, 0);
    for (const s of [-1, 1]) {
      risco(0.024, 0.14, -0.045 + s * 0.032, 0);
      risco(0.088, 0.024, -0.045, s * 0.058);
    }
    dura(new CylinderGeometry(0.022, 0.022, 0.008, 6).rotateX(Math.PI / 2), 'camisa', OSSOS.tronco, 0.085, 1.25, 0.127, [0, 0.35, 0]);
  }
  if (molde === 'moletom') {
    dura(new TorusGeometry(0.088, 0.032, 8, 20), 'camisa', OSSOS.tronco, 0, 1.475, -0.016, [Math.PI / 2 + 0.35, 0, 0]);
    dura(new SphereGeometry(0.112, 16, 12), 'camisa', OSSOS.tronco, 0, 1.39, -0.1, [0.15, 0, 0], [1.05, 0.95, 0.55]);
    for (const s of [-1, 1]) dura(new CylinderGeometry(0.0045, 0.0045, 0.14, 6), 'faixa', OSSOS.tronco, s * 0.038, 1.36, 0.133, [-0.13, 0, s * 0.05]);
    // Bolso canguru.
    por(pedacoDaFrente(perfil, 1.0, 1.13, 0.62, 0.012), 'camisa', noTronco);
    faixa(0.915, 0.965, 'faixa', 0.003);
  } else if (molde === 'jaqueta') {
    por(pedacoDaFrente(perfil, 0.93, 1.44, 0.27, 0.004), 'faixa', noTronco);
    for (const s of [-1, 1]) {
      por(pedacoDaFrente(perfil, 0.925, 1.45, 0.06, 0.01, s * 0.31), 'camisa', noTronco);
      por(pedacoDaFrente(perfil, 0.93, 1.45, 0.014, 0.0135, s * 0.265), 'corrente', noTronco);
      dura(new BoxGeometry(0.06, 0.008, 0.006), 'corrente', OSSOS.tronco, s * 0.125, 1.08, 0.108, [0, s * 0.75, s * 0.5]);
    }
    dura(new CylinderGeometry(0.08, 0.096, 0.07, 20, 2, true, Math.PI * 0.17, Math.PI * 1.66), 'camisa', OSSOS.tronco, 0, 1.49, -0.006);
    dura(new TorusGeometry(0.08, 0.009, 6, 22, Math.PI * 1.66).rotateX(Math.PI / 2).rotateY(Math.PI * 1.33), 'camisa', OSSOS.tronco, 0, 1.525, -0.006);
  } else if (molde !== 'regata' && !longe) gola('faixa', 0.0115);
  if (f.corrente) {
    const solta = grosso ? 0.014 : 0;
    dura(new TorusGeometry(0.088, 0.0055, 6, 30), 'corrente', OSSOS.tronco, 0, 1.4, 0.046 + solta, [Math.PI / 2 + 0.68, 0, 0], [1, 1.12, 1]);
    dura(new CylinderGeometry(0.018, 0.018, 0.007, 16), 'corrente', OSSOS.tronco, 0, 1.325, 0.139 + solta, [Math.PI / 2 - 0.1, 0, 0]);
  }

  // --- Cintura da calça ---
  por(tubo(T.quadril, { lados: M.tronco, dobras: D.calca * 0.6, semente: 4, comeco: 'fechado', folga: f.barra === 'moletom' ? 0.004 : 0 }), 'bermuda', (v) => {
    const i = v.x < 0 ? 0 : 1;
    const w = 0.5 * subida(0.93, 0.82, v.y) * subida(0, 0.06, Math.abs(v.x));
    return [[OSSOS.tronco, 1 - w], [OSSOS.quadril[i], w]];
  }, (v) => 1 - 0.45 * subida(0.89, 0.8, v.y) * subida(0.1, 0, Math.abs(v.x)) - 0.3 * subida(0.93, 0.98, v.y));

  for (const lado of [-1, 1] as const) {
    const i = lado < 0 ? 0 : 1;
    // --- Braço ---
    const pesoBraco = (v: Vector3): Pesos => {
      const y = v.y - altoOmbro;
      const ombro = subida(0.055, -0.07, y + (Math.abs(v.x) - meioOmbro) * -0.6);
      const cotovelo = subida(-0.215, -0.325, y);
      const mao = subida(-0.38, -0.515, y);
      return [[OSSOS.tronco, 1 - ombro], [OSSOS.ombro[i], ombro * (1 - cotovelo)], [OSSOS.cotovelo[i], cotovelo * (1 - mao)], [OSSOS.mao[i], cotovelo * mao]];
    };
    /** No alto, o ombro cai para dentro do tronco. */
    const noOmbro = (g: BufferGeometry): BufferGeometry => {
      const pos = g.getAttribute('position');
      for (let k = 0; k < pos.count; k++) {
        const y = pos.getY(k);
        pos.setX(k, pos.getX(k) + lado * (meioOmbro - 0.062 * subida(-0.05, 0.06, y)));
        pos.setY(k, y + altoOmbro);
      }
      g.computeVertexNormals();
      return g;
    };
    const sombraBraco = (v: Vector3): number => 1 - 0.35 * subida(0.02, -0.04, (v.x - lado * meioOmbro) * lado) * subida(1.12, 1.25, v.y);
    const curto = molde !== 'regata' && !comprida;
    const pelado = comprida ? B.pele.slice(9) : curto ? B.pele.slice(4) : B.pele;
    const tintaPele: NomeTinta = comprida ? 'pele' : 'braco';
    por(noOmbro(tubo(pelado, { lados: M.braco, comeco: molde === 'regata' ? 'fechado' : 'aberto' })), tintaPele, pesoBraco, (v) => sombraBraco(v) * (curto ? 1 - 0.4 * subida(1.13, 1.19, v.y) : 1));
    if (molde !== 'regata') {
      const manga = curto ? B.curta : grosso ? B.grossa : B.comprida;
      por(noOmbro(tubo(manga, { lados: M.braco + 1, comeco: 'fechado', fim: 'barra', dobras, semente: 2 + i * 1.7 })), 'camisa', pesoBraco, sombraBraco);
      // Barra da manga, de outra cor.
      const [y, l, q] = manga.at(-1)!;
      if (molde !== 'jaqueta' && !longe) {
        const alta = curto ? 0.022 : 0.03;
        const [, l2, q2] = afinar(manga, 0.005).find(([v]) => v <= y + alta)!;
        por(noOmbro(tubo([[y + alta, l2 + 0.003, q2 + 0.003], [y - 0.002, l + 0.003, q + 0.003]], { lados: M.braco + 1, fim: 'barra' })), 'faixa', pesoBraco);
      }
    }
    mao(lado, i);

    // --- Perna ---
    const [meioQuadril, altoQuadril] = J.quadril;
    const pesoPerna = (v: Vector3): Pesos => {
      const y = v.y - altoQuadril;
      const coxa = subida(0.075, -0.09, y);
      const joelho = subida(-0.345, -0.5, y);
      const pe = subida(-0.77, -0.85, y);
      return [[OSSOS.tronco, 1 - coxa], [OSSOS.quadril[i], coxa * (1 - joelho)], [OSSOS.joelho[i], joelho * (1 - pe)], [OSSOS.pe[i], joelho * pe]];
    };
    const naPerna = (g: BufferGeometry): BufferGeometry => g.translate(lado * meioQuadril, altoQuadril, 0);
    const sombraPerna = (v: Vector3): number => 1 - 0.4 * subida(0.06, 0.01, Math.abs(v.x)) * subida(0.55, 0.85, v.y);
    const calca = P[f.barra];
    const bermuda = f.barra === 'bermuda';
    por(naPerna(tubo(bermuda ? P.pele : P.pele.slice(6), { lados: M.perna })), bermuda ? 'perna' : 'pele', pesoPerna, (v) => 1 - (bermuda ? 0.45 * subida(0.47, 0.54, v.y) : 0.2));
    // Na calça comprida, o pano de baixo é da mesma cor.
    por(naPerna(tubo(calca, { lados: M.perna + 2, fim: 'barra', dobras: f.barra === 'jeans' ? D.jeans : D.calca, semente: 3 + i * 2.1 })), bermuda ? 'bermuda' : 'perna', pesoPerna, sombraPerna);
    if (f.barra === 'jeans' && !longe) {
      // Barra dobrada e bolso de trás.
      por(naPerna(tubo([[-0.772, 0.0615, 0.0675], [-0.802, 0.0625, 0.0695]], { lados: M.perna + 2, comeco: 'barra', fim: 'barra' })), 'perna', pesoPerna, () => 1.12);
      por(new BoxGeometry(0.085, 0.09, 0.008, 2, 2, 1).rotateX(0.08).translate(lado * 0.088, 0.9, -0.124), 'bermuda', [[OSSOS.tronco, 0.6], [OSSOS.quadril[i], 0.4]], () => 0.86);
    }
    if (f.barra === 'moletom') {
      const fina = tubo(calca.slice(1), { lados: M.perna + 2, dobras: D.calca, semente: 3 + i * 2.1, folga: 0.0025 });
      por(naPerna(soLado(fina, lado, 0.022)), 'faixa', pesoPerna);
    }
    pe(lado, i);
  }

  // --- Cabeça ---
  if (longe) return unir();
  const naCabeca: Pesos = [[OSSOS.cabeca, 1]];
  const yc = J.cintura + H.y;
  por(cascaDaCabeca(0, M.cabecaLados, M.cabecaAneis, true), 'pele', naCabeca, (v) => 1 - 0.3 * monte(Math.abs(v.x), 0.036, 0.018) * monte(v.y - yc, 0.008, 0.013) - 0.3 * subida(-0.11, -0.136, v.y - yc));
  const noRosto = (x: number, y: number): number => {
    // Acha a superfície do rosto em cima daquele ponto.
    let [a, fi] = [Math.asin(Math.min(0.9, Math.abs(x) / H.larg)), Math.acos(y / H.alt)];
    for (let k = 0; k < 6; k++) {
      const [px, py] = pontoDaCabeca(a, fi);
      a += (Math.abs(x) - px) / H.larg;
      fi -= (y - py) / H.alt;
    }
    return pontoDaCabeca(a, fi)[2] + H.z;
  };
  for (const s of [-1, 1]) {
    const z = noRosto(0.037, 0.004);
    dura(new SphereGeometry(0.0145, M.miudos, 6), 'branco', OSSOS.cabeca, s * 0.037, yc + 0.003, z - 0.0055, [0, s * 0.18, 0], [1.1, 0.78, 0.8]);
    dura(new SphereGeometry(0.0072, M.miudos, 4), 'olhos', OSSOS.cabeca, s * 0.0365, yc + 0.003, z + 0.0025, [0, s * 0.1, 0], [1, 1, 0.5]);
    // Pálpebra de cima e de baixo.
    dura(new SphereGeometry(0.016, M.miudos + 1, 4, 0, Math.PI * 2, 0, Math.PI * 0.37), 'pele', OSSOS.cabeca, s * 0.037, yc + 0.0025, z - 0.006, [0.12, s * 0.18, 0], [1.1, 0.85, 0.85]);
    dura(new SphereGeometry(0.016, M.miudos + 1, 3, 0, Math.PI * 2, Math.PI * 0.7, Math.PI * 0.3), 'pele', OSSOS.cabeca, s * 0.037, yc + 0.0025, z - 0.006, [0, s * 0.18, 0], [1.1, 0.85, 0.85]);
    dura(new CapsuleGeometry(0.0038, 0.03, 2, 6), 'cabelo', OSSOS.cabeca, s * 0.039, yc + 0.0275, noRosto(0.039, 0.0275) - 0.0008, [0, s * 0.35, Math.PI / 2 - s * 0.1], [1, 1, 0.7]);
    // Orelha: aba, borda e lóbulo.
    const ox = s * 0.1015;
    dura(new SphereGeometry(0.027, M.miudos, 6), 'pele', OSSOS.cabeca, ox, yc - 0.006, -0.004, [0, s * -0.35, 0], [0.32, 1.12, 0.72]);
    dura(new TorusGeometry(0.0205, 0.0052, 5, 9, Math.PI * 1.45), 'pele', OSSOS.cabeca, ox + s * 0.006, yc - 0.001, -0.006, [0, Math.PI / 2 - s * 0.35, 0], [0.85, 1.25, 1]);
  }
  const boca = noRosto(0, -0.066);
  dura(new CapsuleGeometry(0.0062, 0.03, 2, M.miudos), 'labio', OSSOS.cabeca, 0, yc - 0.0615, boca - 0.0005, [0, 0, Math.PI / 2], [0.8, 1, 0.9]);
  dura(new CapsuleGeometry(0.0072, 0.024, 2, M.miudos), 'labio', OSSOS.cabeca, 0, yc - 0.0715, boca - 0.0005, [0, 0, Math.PI / 2], [0.85, 1, 0.95]);
  dura(new CapsuleGeometry(0.0014, 0.038, 1, 4), 'olhos', OSSOS.cabeca, 0, yc - 0.0662, boca + 0.004, [0, 0, Math.PI / 2]);
  por(cabeloRente(f.corte === 'raspado' ? 0.002 : 0.006), 'cabelo', naCabeca);
  if (f.corte === 'trancas') {
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.55 + (k / 8) * 0.9);
      const [x, z] = [Math.sin(a) * 0.112, Math.cos(a) * 0.116];
      for (let g = 0; g < 7; g++) dura(new SphereGeometry(0.0165, 5, 4), 'cabelo', OSSOS.cabeca, x * (1 + g * 0.012), yc + 0.0 - g * 0.024, z - 0.002 - g * 0.001, [0, a, 0], [1, 1.15, 0.9]);
      dura(new CylinderGeometry(0.0125, 0.0125, 0.016, 8), 'friso', OSSOS.cabeca, x * 1.08, yc - 0.165, z - 0.009);
    }
  } else if (f.corte === 'comprido') {
    por(tubo([[yc + 0.06, 0.09, 0.05, -0.05], [yc - 0.02, 0.116, 0.062, -0.065], [yc - 0.1, 0.112, 0.052, -0.083], [yc - 0.19, 0.088, 0.032, -0.092], [yc - 0.22, 0.05, 0.016, -0.09]], { lados: 20, dobras: 0.003, comeco: 'fechado', fim: 'fechado' }), 'cabelo', (v) => {
      const w = subida(yc - 0.23, yc - 0.1, v.y);
      return [[OSSOS.tronco, 1 - w], [OSSOS.cabeca, w]];
    });
  }
  if (f.oculos) {
    for (const s of [-1, 1]) {
      dura(new SphereGeometry(0.031, 14, 8), 'oculos', OSSOS.cabeca, s * 0.037, yc + 0.003, noRosto(0.037, 0.004) + 0.006, [0, s * 0.28, s * -0.06], [1, 0.66, 0.24]);
      dura(new BoxGeometry(0.004, 0.008, 0.125), 'oculos', OSSOS.cabeca, s * 0.0985, yc + 0.01, 0.06, [0, s * -0.2, 0]);
    }
    dura(new CapsuleGeometry(0.003, 0.016, 2, 6), 'oculos', OSSOS.cabeca, 0, yc + 0.01, noRosto(0, 0.01) + 0.006, [0, 0, Math.PI / 2]);
  }

  return unir();

  function unir(): BufferGeometry {
    const unida = mergeGeometries(prontas);
    for (const g of prontas) g.dispose();
    return compartilhar(unida);
  }

  /** Palma, quatro dedos meio fechados e polegar. A palma olha para o corpo. */
  function mao(lado: -1 | 1, i: 0 | 1): void {
    const osso = OSSOS.mao[i];
    const y0 = altoOmbro - J.braco - J.punho;
    const x0 = lado * meioOmbro;
    por(tubo([[0.012, 0.018, 0.027], [-0.012, 0.0175, 0.031], [-0.045, 0.0155, 0.04], [-0.075, 0.0125, 0.0405], [-0.088, 0.008, 0.036]], { lados: M.miudos + 2, passo: 0.022, quina: 2.5, fim: 'fechado' }).translate(x0, y0, 0), 'pele', [[osso, 1]]);
    if (longe) {
      // Mão fechada em volta da manopla.
      por(new SphereGeometry(1, 6, 5).scale(0.026, 0.036, 0.042).translate(x0 - lado * 0.014, y0 - 0.088, 0), 'pele', [[osso, 1]]);
      return;
    }
    /** Dedo de três partes que vai se fechando para dentro. */
    const dedo = (x: number, y: number, z: number, grossura: number, partes: readonly number[], fecha: number, abre: number, rumo: number): void => {
      let angulo = fecha * 0.5;
      const lugar = new Vector3(x, y, z);
      for (const comprimento of partes) {
        const d = new Vector3(-lado * Math.sin(angulo) * Math.cos(rumo), -Math.cos(angulo), abre + Math.sin(angulo) * Math.sin(rumo)).normalize();
        const meio = lugar.clone().addScaledVector(d, comprimento / 2);
        const q = new Quaternion().setFromUnitVectors(new Vector3(0, -1, 0), d);
        por(new CapsuleGeometry(grossura, comprimento, 1, M.dedos).applyMatrix4(new Matrix4().compose(meio, q, new Vector3(1, 1, 1))), 'pele', [[osso, 1]]);
        lugar.addScaledVector(d, comprimento);
        angulo += fecha;
        grossura *= 0.93;
      }
    };
    [[0.03, 0.03, 0.0084], [0.0105, 0.034, 0.0088], [-0.0095, 0.031, 0.0084], [-0.0285, 0.024, 0.0074]].forEach(([z, c, g]) =>
      dedo(x0, y0 - 0.083, z!, g!, [c!, c! * 0.66, c! * 0.5], 0.42, z! * 1.2, 0));
    dedo(x0 - lado * 0.004, y0 - 0.026, 0.03, 0.0098, [0.032, 0.026], 0.3, 0.75, 0.4);
  }

  function pe(lado: -1 | 1, i: 0 | 1): void {
    const osso = OSSOS.pe[i];
    const x0 = lado * J.quadril[0];
    /** Deita o tubo: o que era altura vira comprimento. */
    const deitado = (aneis: readonly (readonly [number, number, number, number])[], o: Tubo): BufferGeometry => {
      const g = tubo(aneis.map(([z, l, a, y]) => [z, l, a, -y] as const), { comeco: 'fechado', fim: 'fechado', passo: 0.026, ...o });
      // O pé é mais cheio do lado de fora e aponta um pouco para fora.
      return g.rotateX(Math.PI / 2).rotateY(lado * 0.09).translate(x0, 0, 0);
    };
    const firme: Pesos = [[osso, 1]];
    if (f.calcado === 'chinelo') {
      por(deitado(SAPATO.pe, { lados: 14 }), 'pele', firme);
      por(tubo([[0.13, 0.03, 0.035, -0.006], [0.085, 0.031, 0.037, -0.006], [0.05, 0.028, 0.03, -0.01]], { lados: 12 }).translate(x0, 0, 0), 'pele', firme);
      // Dedos do pé: o dedão fica do lado de dentro.
      [[-0.029, 0.0135, 0.137], [-0.009, 0.0095, 0.143], [0.008, 0.009, 0.138], [0.022, 0.0083, 0.13], [0.034, 0.0078, 0.12]].forEach(([x, r, z]) =>
        dura(new SphereGeometry(r!, 8, 6), 'pele', osso, x0 + lado * (x! + 0.011), 0.035, z!, [0, 0, 0], [1, 0.85, 1.5]));
      por(deitado([[-0.078, 0.02, 0.011, 0.012], [-0.066, 0.036, 0.012, 0.012], [0, 0.04, 0.012, 0.012], [0.09, 0.051, 0.012, 0.012], [0.14, 0.045, 0.012, 0.012], [0.163, 0.02, 0.011, 0.012]], { lados: 14, quina: 3.5 }), 'sola', firme);
      for (const s of [-1, 1]) dura(new CapsuleGeometry(0.006, 0.1, 3, 7), 'tenis', osso, x0 + lado * 0.004 + s * 0.022, 0.055, 0.073, [Math.PI / 2 + 0.22, 0, s * 0.42]);
      return;
    }
    por(deitado(SAPATO.cabedal, { lados: M.sapato, quina: 2.3 }), 'tenis', firme);
    por(deitado(SAPATO.sola, { lados: M.sapato + 2, quina: 4 }), 'sola', firme);
    const alto = f.calcado === 'cano-alto';
    const topo = alto ? 0.19 : 0.112;
    por(tubo([[0.07, 0.039, 0.052, -0.012], [0.1, 0.038, 0.046, -0.014], [topo, 0.04, 0.046, -0.012]], { lados: longe ? 6 : 14, fim: 'barra' }).translate(x0, 0, 0), 'tenis', firme);
    if (longe) return;
    if (!alto) por(tubo([[0.09, 0.033, 0.039, -0.006], [0.15, 0.034, 0.039, -0.005], [0.175, 0.036, 0.041, -0.004]], { lados: 12, fim: 'barra' }).translate(x0, 0, 0), 'faixa', firme);
    // Cadarço e biqueira.
    for (let k = 0; k < M.cadarco; k++) dura(new CapsuleGeometry(0.0032, 0.036 - k * 0.002, 1, 5), 'sola', osso, x0 + lado * (0.004 + k * 0.0015), 0.098 - k * 0.0115, 0.034 + k * 0.022, [0, k % 2 ? 0.22 : -0.22, Math.PI / 2]);
    dura(new SphereGeometry(0.044, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), 'sola', osso, x0 + lado * 0.012, 0.026, 0.128, [0, lado * 0.09, 0], [0.98, 0.58, 0.98]);
  }
}

/** Cola os pontos de uma faixa na superfície com dobras que está embaixo, com uma folga. */
function encostar(faixa: BufferGeometry, base: BufferGeometry, lados: number, folga: number): void {
  const [a, b] = [faixa.getAttribute('position'), base.getAttribute('position')];
  const linhas = Math.floor(b.count / lados);
  for (let i = 0; i < a.count; i++) {
    const j = i % lados;
    const y = a.getY(i);
    let k = 0;
    while (k < linhas - 2 && b.getY((k + 1) * lados + j) < y) k++;
    const [p, q] = [k * lados + j, (k + 1) * lados + j];
    const t = Math.min(1, Math.max(0, (y - b.getY(p)) / (b.getY(q) - b.getY(p) || 1)));
    const [x, z] = [b.getX(p) + (b.getX(q) - b.getX(p)) * t, b.getZ(p) + (b.getZ(q) - b.getZ(p)) * t];
    const d = Math.hypot(x, z) || 1;
    a.setXYZ(i, x * (1 + folga / d), y, z * (1 + folga / d));
  }
  faixa.computeVertexNormals();
}

/** Pedaço da frente da camisa, por fora dela: bolso, abertura e zíper. `meia` e `centro` em radianos da volta. */
function pedacoDaFrente(perfil: readonly Anel[], de: number, ate: number, meia: number, folga: number, centro = 0): BufferGeometry {
  const aneis = afinar(perfil, 0.02).filter(([y]) => y >= de && y <= ate);
  const colunas = 6;
  const pos: number[] = [];
  const indice: number[] = [];
  const e = 2 / 2.25;
  aneis.forEach(([y, l, p, f], i) => {
    for (let j = 0; j <= colunas; j++) {
      const a = centro + ((j / colunas) * 2 - 1) * meia;
      const beira = j === 0 || j === colunas || i === 0 || i === aneis.length - 1 ? -0.002 : folga;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      pos.push(Math.sign(s) * Math.abs(s) ** e * (l + beira), y, f + c ** e * (p + beira));
      if (!i || !j) continue;
      const k = pos.length / 3 - 1;
      const w = colunas + 1;
      indice.push(k - w - 1, k - w, k - 1, k - w, k, k - 1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

/** Só a tira de fora de uma perna. */
function soLado(g: BufferGeometry, lado: number, meia: number): BufferGeometry {
  const pos = g.getAttribute('position');
  const velho = g.index!;
  const novo: number[] = [];
  const serve = (i: number): boolean => pos.getX(i) * lado > 0 && Math.abs(pos.getZ(i)) < meia;
  for (let k = 0; k < velho.count; k += 3) {
    const t = [velho.getX(k), velho.getX(k + 1), velho.getX(k + 2)];
    if (t.every(serve)) novo.push(...t);
  }
  g.setIndex(novo);
  return g;
}

/** Alça da regata, colada no ombro. */
function alca(s: number): BufferGeometry {
  const caminho: [number, number, number][] = [
    [0.105, 1.27, 0.118], [0.1, 1.33, 0.116], [0.095, 1.385, 0.09], [0.093, 1.425, 0.04], [0.093, 1.437, -0.01], [0.095, 1.42, -0.06], [0.1, 1.37, -0.099], [0.108, 1.27, -0.11],
  ];
  const pos: number[] = [];
  const indice: number[] = [];
  caminho.forEach(([x, y, z], i) => {
    const pontas = [-0.03, -0.015, 0.015, 0.03];
    pontas.forEach((d, j) => pos.push(s * (x + d), y + (d < 0 ? 0.012 : -0.012) * (Math.abs(d) / 0.03) * subida(1.36, 1.42, y) + (j % 3 ? 0.004 : 0), z + (j % 3 ? 0.004 : 0) * Math.sign(z)));
    if (!i) return;
    for (let j = 0; j < 3; j++) {
      const [a, b] = [(i - 1) * 4 + j, i * 4 + j];
      if (s > 0) indice.push(a, a + 1, b, a + 1, b + 1, b);
      else indice.push(a, b, a + 1, a + 1, b, b + 1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}
