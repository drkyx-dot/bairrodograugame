import {
  BoxGeometry, CatmullRomCurve3, TubeGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CylinderGeometry, Euler, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  BRACO_CORPO as B, CABECA as H, CONTORNO, CORTA_VENTO as CV, DOBRAS as D, FEMININO as F, JUNTAS as J, MALHA_CORPO, PERNA_CORPO as P, SAPATO, TRONCO as T, type Anel,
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

/** Largura, frente e trás do contorno em uma altura, com passagem macia entre as linhas da tabela. */
function contorno(y: number): readonly [number, number, number] {
  const k = Math.max(0, CONTORNO.findIndex((c, i) => i > 0 && y >= c[0]) - 1);
  const i = y < CONTORNO.at(-1)![0] ? CONTORNO.length - 2 : k;
  const [a, b] = [CONTORNO[i]!, CONTORNO[i + 1]!];
  const t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  const [p, n] = [CONTORNO[Math.max(0, i - 1)]!, CONTORNO[Math.min(CONTORNO.length - 1, i + 2)]!];
  const c = (q: 1 | 2 | 3): number =>
    0.5 * (2 * a[q] + (b[q] - p[q]) * t + (2 * p[q] - 5 * a[q] + 4 * b[q] - n[q]) * t * t + (3 * a[q] - p[q] - 3 * b[q] + n[q]) * t ** 3);
  return [c(1), c(2), c(3)];
}

/** Ponto da superfície da cabeça, medido do centro dela. `a`: volta (0 = rosto); `f`: do topo (0) ao queixo (pi). */
export function pontoDaCabeca(a: number, f: number, folga = 0, rosto = true): [number, number, number] {
  const y = Math.cos(f) * H.alt;
  const [larg, frente, tras] = contorno(y);
  const r = Math.sin(f);
  // O rosto é mais chato que um ovo; atrás, a cabeça é redonda.
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const e = c > 0 ? 0.88 : 1;
  let x = Math.sign(s) * Math.abs(s) ** (c > 0 ? 0.94 : 1) * r * H.larg * larg;
  let z = Math.sign(c) * Math.abs(c) ** e * r * H.prof * (c > 0 ? frente : tras);
  const inteiro = Math.hypot(x, z) || 1;
  x *= 1 + folga / Math.max(0.03, inteiro);
  z *= 1 + folga / Math.max(0.03, inteiro);
  const alto = y + folga * Math.cos(f);
  if (!rosto || c <= 0) return [x, alto, z];
  const lado = Math.abs(x);
  // Órbitas, arco da sobrancelha, maçãs do rosto.
  z -= 0.009 * monte(lado, 0.034, 0.017) * monte(y, 0.009, 0.013);
  z += 0.0045 * monte(lado, 0.033, 0.026) * monte(y, 0.033, 0.01);
  z += 0.0055 * monte(lado, 0.056, 0.02) * monte(y, -0.026, 0.019);
  z -= 0.003 * monte(lado, 0.06, 0.02) * monte(y, -0.07, 0.022);
  // Olho: leve volume da pálpebra.
  z += 0.0042 * monte(lado, 0.035, 0.0125) * monte(y, 0.0075, 0.0085);
  // Nariz: dorso, ponta e asas.
  z += (0.006 + 0.016 * subida(0.018, -0.026, y)) * monte(x, 0, 0.0125) * subida(-0.043, -0.032, y) * subida(0.034, 0.008, y);
  z += 0.0125 * monte(lado, 0.0135, 0.0085) * monte(y, -0.0315, 0.0085);
  // Lábios, o vão embaixo deles e o queixo.
  z += 0.0075 * monte(x, 0, 0.03) * monte(y, -0.0655, 0.0125);
  z -= 0.003 * monte(x, 0, 0.026) * monte(y, -0.0885, 0.008);
  z += 0.005 * monte(x, 0, 0.024) * monte(y, -0.112, 0.016);
  return [x, alto, z];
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
export function cabeloRente(folga: number, redonda = false): BufferGeometry {
  // A curva da testa precisa de mais pontos para não serrilhar.
  const fino = redonda ? 2 : 1;
  return cascaDaCabeca(folga, M.cabeloLados * fino, M.cabeloAneis * fino, false, (a, y) => {
    const volta = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
    // Testa redonda: o cabelo puxado para trás desce em curva até a frente da orelha.
    if (redonda) {
      const curva = 0.088 - 0.03 * subida(0.1, 0.8, volta) - 0.075 * subida(0.75, 1.45, volta) - 0.075 * subida(1.5, 2.2, volta);
      return subida(curva - 0.01, curva + 0.014, y);
    }
    const linha = 0.073 - 0.062 * subida(0.85, 1.1, volta) - 0.062 * subida(1.55, 2.1, volta);
    return subida(linha - 0.008, linha + 0.012, y);
  });
}

/**
 * Mecha colada na cabeça, da testa à nuca: serve de trança nagô, moicano e topete. `lado`: quanto fica para o lado (rad);
 * `de` e `ate`: começo e fim da volta por cima (0 = frente, meia volta = atrás). Altura no corpo de pé, a partir do chão.
 */
export function mecha(lado: number, de: number, ate: number, passos: number, meia: number, altura: (t: number) => number): BufferGeometry {
  const gomos = 6;
  const pos: number[] = [];
  const indice: number[] = [];
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const b = de + (ate - de) * t;
    for (let j = 0; j <= gomos; j++) {
      const u = (j / gomos) * 2 - 1;
      const c = lado + (u * meia) / 0.11;
      const [dx, dy, dz] = [Math.sin(c), Math.cos(c) * Math.sin(b), Math.cos(c) * Math.cos(b)];
      const sobe = i === 0 || i === passos ? 0 : altura(t) * Math.sqrt(1 - u * u);
      const [x, y, z] = pontoDaCabeca(Math.atan2(dx, dz), Math.acos(Math.min(1, Math.max(-1, dy))), -0.004 + sobe, false);
      pos.push(x, y + J.cintura + H.y, z + H.z);
      if (!i || !j) continue;
      const k = pos.length / 3 - 1;
      const w = gomos + 1;
      indice.push(k - w - 1, k - 1, k - w, k - w, k - 1, k);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

/** Cachos soltos por toda a cabeça, menos no rosto. */
export function cachos(quantos: number, raio: number): BufferGeometry {
  const pecas: BufferGeometry[] = [];
  const sorte = (k: number): number => { const v = Math.sin(k * 78.23) * 43758.5453; return v - Math.floor(v); };
  for (let k = 0; k < quantos; k++) {
    // Espiral que espalha os pontos por igual, do topo para baixo.
    const f = Math.acos(1 - (1.42 * (k + 0.5)) / quantos);
    const a = Math.atan2(Math.sin(k * 2.39996), Math.cos(k * 2.39996));
    const y = Math.cos(f) * H.alt;
    const volta = Math.abs(a);
    const linha = 0.088 - 0.06 * subida(0.85, 1.1, volta) - 0.085 * subida(1.55, 2.1, volta);
    if (y < linha) continue;
    const r = raio * (0.85 + sorte(k) * 0.35);
    const [x, h, z] = pontoDaCabeca(a, f, 0.012, false);
    pecas.push(new SphereGeometry(r, 7, 5).scale(1, 0.9, 1).rotateZ(sorte(k + 9) * 3).translate(x, h + J.cintura + H.y, z + H.z));
  }
  const g = mergeGeometries(pecas);
  for (const p of pecas) p.dispose();
  return g;
}

/** Uma mecha enrolada que segue um caminho. `solta`: raio do cacho (m). */
function molinha(caminho: readonly Vector3[], voltas: number, solta: number, grossa: number, fase: number, lados = 5, passos = voltas * 7): BufferGeometry {
  const curva = new CatmullRomCurve3([...caminho]);
  const pontos: Vector3[] = [];
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const a = fase + t * voltas * Math.PI * 2;
    // Nasce colada na cabeça e vai abrindo.
    const r = solta * Math.min(1, 0.25 + t * 3);
    pontos.push(curva.getPoint(t).add(new Vector3(Math.cos(a) * r, Math.sin(a * 0.5) * r * 0.3, Math.sin(a) * r)));
  }
  return new TubeGeometry(new CatmullRomCurve3(pontos), passos, grossa, lados);
}
const acaso = (k: number): number => { const v = Math.sin(k * 78.23) * 43758.5453; return v - Math.floor(v); };

/** O alto dos cachos longos: presos no topo da cabeça, caindo para todos os lados. Altura a partir do chão. */
export function cachosPresos(): BufferGeometry {
  const pecas: BufferGeometry[] = [];
  const [y0, z0] = [J.cintura + H.y + 0.13, -0.035];
  for (let k = 0; k < 34; k++) {
    const a = k * 2.39996;
    const longe = 0.03 + 0.045 * Math.sqrt((k + 0.5) / 34);
    const alto = 0.044 - 0.02 * (k / 34) + acaso(k) * 0.012;
    const em = (r: number, y: number): Vector3 => new Vector3(Math.sin(a) * longe * r, y0 + y, z0 + Math.cos(a) * longe * r * 0.85);
    pecas.push(molinha([em(0.15, 0), em(0.5, alto), em(1, alto * 0.75), em(1.3, alto * 0.1 - 0.02)], 2.5, 0.0095, 0.0062, k, 5, 16));
  }
  return fundir(pecas);
}

/** O comprimento dos cachos, do alto da cabeça até os ombros, pelos lados e por trás. Aparece também com capacete. */
function cachosCaidos(quantos: number, lados: number): BufferGeometry {
  const pecas: BufferGeometry[] = [];
  const yc = J.cintura + H.y;
  for (let k = 0; k < quantos; k++) {
    const a = Math.PI * (0.44 + (k / (quantos - 1)) * 1.12);
    const camada = (k * 7) % 4;
    const s = acaso(k + 3);
    const desce = 0.21 + 0.07 * s - 0.05 * Math.abs(Math.cos(a)) * (Math.cos(a) > 0 ? 1 : 0);
    const em = (r: number, y: number): Vector3 => new Vector3(Math.sin(a) * r, yc + y, Math.cos(a) * r * 1.02 - 0.006);
    const r = 0.098 + camada * 0.01;
    pecas.push(molinha([em(0.094, 0.07), em(r + 0.008, 0.02), em(r + 0.028, -desce * 0.45), em(r + 0.034 + s * 0.012, -desce)], 6, 0.0105, 0.0062, k * 1.7, lados, lados > 4 ? 36 : 22));
  }
  return fundir(pecas);
}

function fundir(pecas: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(pecas);
  for (const p of pecas) p.dispose();
  return g;
}

/** Remodela uma peça pronta para o corpo feminino. O lugar antigo de cada ponto fica em `molde`: é por ele que a roupa é pintada. */
function feminilizar(g: BufferGeometry, rosto: boolean): void {
  const [pos, ossos, pesos] = [g.getAttribute('position'), g.getAttribute('skinIndex'), g.getAttribute('skinWeight')];
  g.setAttribute('molde', pos.clone());
  const sino = (y: number, [meio, largo]: readonly [number, number]): number => monte(y, meio, largo);
  const yc = J.cintura + H.y;
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const lado = x < 0 ? -1 : 1;
    let [nx, ny, nz] = [0, 0, 0];
    for (let k = 0; k < 4; k++) {
      const w = pesos.getComponent(i, k);
      if (!w) continue;
      const osso = ossos.getComponent(i, k);
      let [px, py, pz] = [x, y, z];
      if (osso === OSSOS.tronco) {
        const [alto, cintura, quadril] = [subida(F.peito.de, F.peito.ate, y), sino(y, F.cintura.em), sino(y, F.quadril.em)];
        px = x * (1 - F.cintura.largura * cintura + F.quadril.largura * quadril - F.peito.largura * alto);
        pz = z * (1 - F.cintura.fundo * cintura + F.quadril.fundo * quadril - F.peito.fundo * alto);
        if (z > 0) pz *= 1 - F.ventre * subida(0.95, 0.85, y);
        pz += F.busto.frente * monte(Math.abs(x), F.busto.lado[0], F.busto.lado[1]) * sino(y, F.busto.em) * subida(0, 0.07, z);
      } else if (osso === OSSOS.cabeca) {
        // Só do meio do rosto para baixo; o resto fica igual, para chapéus e capacetes servirem.
        const baixo = subida(0.005, -0.115, y - yc) * subida(yc - 0.2, yc - 0.13, y);
        const { tamanho, largura } = F.cabeca;
        px = x * tamanho * (rosto ? largura * (1 - F.maxilar * baixo) : 1);
        pz = H.z + (z - H.z) * tamanho - (rosto ? F.queixo * baixo * subida(0.03, 0.09, z) : 0);
        py = F.cabeca.topo + (y - F.cabeca.topo) * tamanho;
      } else if (osso < OSSOS.quadril[0]) {
        const meio = (osso % 2 ? 1 : -1) * J.ombro[0];
        const grossura = osso >= OSSOS.mao[0] ? F.mao : F.braco;
        px = (meio / J.ombro[0]) * F.ombro + (x - meio) * grossura;
        pz = z * grossura;
      } else {
        const meio = (osso % 2 ? 1 : -1) * J.quadril[0];
        const k2 = osso >= OSSOS.pe[0] ? F.pe : F.joelho + (F.coxa - F.joelho) * subida(0.5, 0.8, y);
        px = meio + (x - meio) * k2;
        pz = z * k2;
      }
      nx += px * w;
      ny += py * w;
      nz += pz * w;
    }
    pos.setXYZ(i, lado * Math.abs(nx), ny, nz);
  }
  g.computeVertexNormals();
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
  const aberta = molde === 'vento-aberto';
  const vento = molde === 'corta-vento' || aberta;
  const grosso = molde === 'moletom' || molde === 'jaqueta' || vento;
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
  const pele = molde === 'regata' || aberta ? T.corpo : T.corpo.slice(5);
  por(tubo(pele, { lados: M.tronco }), 'pele', (v) => (v.y > 1.44 ? pescoco(v) : pesoCamisa(v)), (v) => 1 - 0.35 * subida(1.5, 1.55, v.y) - 0.3 * (molde === 'regata' ? 0 : subida(1.5, 1.47, v.y)) - (aberta ? 0.3 * subida(1.07, 1.1, v.y) : 0));

  const perfil: readonly Anel[] = aberta ? CV.aberta.tronco : vento ? CV.tronco : grosso ? T.camisa.map(([y, l, q, z = 0]) => [y, l + 0.01, q + 0.01, z] as const) : T.camisa;
  const dobras = vento ? CV.dobras : grosso ? D.grosso : D.camisa;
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
  } else if (aberta) {
    // Camiseta curta por baixo, umbigo e o casaco aberto por cima.
    const corte = T.camisa.filter(([y]) => y >= CV.aberta.camiseta && y < 1.47).map(([y, l, q, z = 0]) => [y, l - 0.008, q - 0.004, z] as const);
    const camiseta = tubo(corte, { lados: M.tronco, dobras: D.camisa, semente: 1.3, quina: 2.2, comeco: 'barra' });
    const pontos = camiseta.getAttribute('position');
    for (let k = 0; k < pontos.count; k++) {
      const [y, z] = [pontos.getY(k), pontos.getZ(k)];
      pontos.setY(k, y - CV.aberta.decote * subida(1.38, 1.46, y) * subida(-0.02, 0.06, z));
    }
    camiseta.computeVertexNormals();
    por(camiseta, 'branco', pesoCamisa, sombraTronco);
    if (!longe) dura(new SphereGeometry(0.0045, 8, 6), 'labio', OSSOS.tronco, 0, 1.062, 0.1015, [0, 0, 0], [0.8, 1.3, 0.35]);
    por(casacoAberto(perfil, dobras), 'camisa', pesoCamisa, sombraTronco);
  } else {
    por(tubo(perfil, { lados: M.tronco, dobras, semente: 1.3, quina: 2.25, comeco: 'barra' }), 'camisa', pesoCamisa, sombraTronco);
  }
  /** Gola e punhos da mesma cor da camisa. */
  const lisa = molde === 'lisa' || molde === 'social';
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
  } else if (vento) {
    if (!longe) por(gorro(aberta ? 0.68 : undefined), 'camisa', noTronco, (v) => 1 - 0.3 * subida(1.47, 1.43, v.y) * subida(-0.02, 0.06, v.z));
    if (!longe && !aberta) gola('branco', 0.009);
  } else if (molde === 'social') {
    // Gola aberta, tira dos botões e botões.
    dura(new CylinderGeometry(0.078, 0.098, 0.05, 20, 2, true, Math.PI * 0.22, Math.PI * 1.56), 'camisa', OSSOS.tronco, 0, 1.482, -0.006);
    dura(new TorusGeometry(0.078, 0.0065, 6, 22, Math.PI * 1.56).rotateX(Math.PI / 2).rotateY(Math.PI * 1.28), 'camisa', OSSOS.tronco, 0, 1.507, -0.006);
    por(pedacoDaFrente(perfil, 0.92, 1.4, 0.085, 0.0035), 'camisa', noTronco);
    if (!longe) {
      const fina = afinar(perfil, 0.01);
      for (let y = 0.97; y < 1.39; y += 0.085) {
        const anel = fina.find(([v]) => v >= y)!;
        dura(new CylinderGeometry(0.0052, 0.0052, 0.003, 8).rotateX(Math.PI / 2), 'branco', OSSOS.tronco, 0, y, anel[3] + anel[2] + 0.0085);
      }
    }
  } else if (molde !== 'regata' && !longe) gola(lisa ? 'camisa' : 'faixa', 0.0115);
  if (f.corrente) {
    // Segue a superfície da roupa, dos lados do pescoço até o meio do peito.
    const grossa = f.corrente === 'grossa';
    const r = grossa ? 0.0085 : f.corrente === 'delicada' ? 0.0022 : 0.0042;
    const fina = afinar(molde === 'regata' ? T.corpo : aberta ? T.camisa : perfil, 0.008);
    const naFrente = (x: number, y: number): number => {
      const [, l, q, z] = fina.find(([v]) => v >= y) ?? fina.at(-1)!;
      return z + q * (1 - Math.min(0.96, Math.abs(x) / l) ** 2.25) ** (1 / 2.25) + (aberta ? D.camisa : dobras) * 1.1;
    };
    const fundo = grossa ? 1.318 : 1.335;
    const pontos: Vector3[] = [];
    for (let k = -8; k <= 8; k++) {
      const t = k / 8;
      const [x, y] = [0.094 * Math.sin((t * Math.PI) / 2), fundo + (1.468 - fundo) * Math.abs(t) ** 2.1];
      pontos.push(new Vector3(x, y, naFrente(x, y) + r * 0.7));
    }
    por(new TubeGeometry(new CatmullRomCurve3(pontos), longe ? 10 : 40, r, 6), 'corrente', noTronco);
    const raio = grossa ? 0.027 : f.corrente === 'delicada' ? 0.01 : 0.016;
    dura(new CylinderGeometry(raio, raio, 0.008, 22), 'corrente', OSSOS.tronco, 0, fundo - raio * 0.9, naFrente(0, fundo - raio) + 0.007, [Math.PI / 2 - 0.08, 0, 0]);
  }

  // --- Cintura da calça ---
  por(tubo(T.quadril, { lados: M.tronco, dobras: D.calca * 0.6, semente: 4, comeco: 'fechado', folga: f.barra === 'moletom' ? 0.004 : 0 }), 'bermuda', (v) => {
    const i = v.x < 0 ? 0 : 1;
    const w = 0.5 * subida(0.93, 0.82, v.y) * subida(0, 0.06, Math.abs(v.x));
    return [[OSSOS.tronco, 1 - w], [OSSOS.quadril[i], w]];
  }, (v) => 1 - (f.barra === 'skinny' ? 0.16 : 0.45) * subida(0.89, 0.8, v.y) * subida(0.1, 0, Math.abs(v.x)) - 0.3 * subida(0.93, 0.98, v.y));

  if (f.barra === 'skinny' && !longe) {
    dura(new CylinderGeometry(0.007, 0.007, 0.004, 12).rotateX(Math.PI / 2), 'branco', OSSOS.tronco, 0, 1.012, 0.112);
  }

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
      const manga = curto ? B.curta : vento ? CV.manga : grosso ? B.grossa : B.comprida;
      por(noOmbro(tubo(manga, { lados: M.braco + 1, comeco: 'fechado', fim: 'barra', dobras, semente: 2 + i * 1.7 })), 'camisa', pesoBraco, sombraBraco);
      // Barra da manga, de outra cor.
      const [y, l, q] = manga.at(-1)!;
      if (molde !== 'jaqueta' && !vento && !longe) {
        const alta = curto ? 0.022 : 0.03;
        const [, l2, q2] = afinar(manga, 0.005).find(([v]) => v <= y + alta)!;
        por(noOmbro(tubo([[y + alta, l2 + 0.003, q2 + 0.003], [y - 0.002, l + 0.003, q + 0.003]], { lados: M.braco + 1, fim: 'barra' })), lisa ? 'camisa' : 'faixa', pesoBraco);
      }
    }
    if (vento && lado > 0 && !longe) {
      // Relógio, por cima do punho.
      const y = altoOmbro - 0.505;
      por(tubo([[y + 0.011, 0.034, 0.039], [y - 0.011, 0.033, 0.038]], { lados: 14, comeco: 'barra', fim: 'barra' }).translate(lado * meioOmbro, 0, 0), 'visor', [[OSSOS.mao[i], 0.6], [OSSOS.cotovelo[i], 0.4]]);
      dura(new CylinderGeometry(0.019, 0.02, 0.012, 16), 'frisoCasco', OSSOS.mao[i], lado * (meioOmbro + 0.036), y, 0, [0, 0, Math.PI / 2]);
      dura(new CylinderGeometry(0.0155, 0.0155, 0.014, 16), 'visor', OSSOS.mao[i], lado * (meioOmbro + 0.0365), y, 0, [0, 0, Math.PI / 2]);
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
    const justa = f.barra === 'skinny';
    por(naPerna(tubo(bermuda ? P.pele : P.pele.slice(justa ? 5 : 6), { lados: M.perna })), bermuda ? 'perna' : 'pele', pesoPerna, (v) => 1 - (bermuda ? 0.45 * subida(0.47, 0.54, v.y) : 0.2));
    // Na calça comprida, o pano de baixo é da mesma cor.
    por(naPerna(tubo(calca, { lados: M.perna + 2, fim: 'barra', dobras: f.barra === 'jeans' || justa ? D.jeans * (justa ? 0.6 : 1) : D.calca, semente: 3 + i * 2.1 })), bermuda ? 'bermuda' : 'perna', pesoPerna, sombraPerna);
    if ((f.barra === 'jeans' || justa) && !longe) {
      // Barra dobrada e bolso de trás.
      por(naPerna(tubo(justa ? [[-0.708, 0.0485, 0.0535, -0.004], [-0.748, 0.0485, 0.0535, -0.003]] : [[-0.772, 0.0615, 0.0675], [-0.802, 0.0625, 0.0695]], { lados: M.perna + 2, comeco: 'barra', fim: 'barra' })), 'perna', pesoPerna, () => 1.12);
      if (!justa) por(new BoxGeometry(0.085, 0.09, 0.008, 2, 2, 1).rotateX(0.08).translate(lado * 0.088, vento ? 0.858 : 0.9, vento ? -0.121 : -0.124), 'bermuda', [[OSSOS.tronco, 0.6], [OSSOS.quadril[i], 0.4]], () => 0.86);
    }
    if (f.barra === 'cargo') {
      // Bolso com tampa na lateral da coxa.
      const bolso = (l: number, a: number, q: number, x: number, y: number): void =>
        por(new BoxGeometry(l, a, q, 1, 2, 2).translate(lado * (meioQuadril + x), altoQuadril + y, 0), 'perna', pesoPerna, () => (a > 0.1 ? 0.92 : 1.08));
      bolso(0.022, 0.14, 0.112, 0.086, -0.25);
      if (!longe) bolso(0.027, 0.045, 0.118, 0.0875, -0.19);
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
  por(cascaDaCabeca(0, M.cabecaLados, M.cabecaAneis, true), 'pele', naCabeca, (v) => 1 - 0.16 * monte(Math.abs(v.x), 0.034, 0.02) * monte(v.y - yc, 0.012, 0.013) - 0.34 * subida(-0.108, -0.137, v.y - yc));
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
    // Orelha: aba, borda e lóbulo.
    const ox = s * 0.099;
    const giro = s * -0.38;
    dura(new SphereGeometry(0.027, M.miudos + 2, 8), 'pele', OSSOS.cabeca, ox, yc - 0.004, -0.008, [0.12, giro, 0], [0.34, 1.16, 0.74]);
    dura(new TorusGeometry(0.0208, 0.0046, 6, M.miudos + 8, Math.PI * 1.5), 'pele', OSSOS.cabeca, ox + s * 0.0048, yc + 0.001, -0.0105, [0, Math.PI / 2 + giro, 0], [0.78, 1.2, 1]);
    dura(new SphereGeometry(0.0085, 8, 6), 'pele', OSSOS.cabeca, ox + s * 0.003, yc - 0.03, 0, [0, giro, 0], [0.55, 1, 0.9]);
  }
  // No degradê, o cabelo de perto da pele é pintado (ver `MaterialPessoa`).
  if (f.corte !== 'degrade') por(cabeloRente(['raspado', 'moicano', 'nago'].includes(f.corte) ? 0.002 : 0.006, f.corte === 'cachos-longos'), 'cabelo', naCabeca);
  if (f.corte === 'trancas') {
    for (let k = 0; k < 9; k++) {
      const a = Math.PI * (0.55 + (k / 8) * 0.9);
      const [x, z] = [Math.sin(a) * 0.112, Math.cos(a) * 0.116];
      for (let g = 0; g < 7; g++) dura(new SphereGeometry(0.0165, 5, 4), 'cabelo', OSSOS.cabeca, x * (1 + g * 0.012), yc + 0.0 - g * 0.024, z - 0.002 - g * 0.001, [0, a, 0], [1, 1.15, 0.9]);
      dura(new CylinderGeometry(0.0125, 0.0125, 0.016, 8), 'friso', OSSOS.cabeca, x * 1.08, yc - 0.165, z - 0.009);
    }
  } else if (f.corte === 'nago') {
    // As pontas das tranças, na nuca.
    for (let k = -2; k <= 2; k++) {
      for (let g = 0; g < 5; g++) dura(new SphereGeometry(0.0105, 6, 4), 'cabelo', OSSOS.cabeca, k * 0.027, yc - 0.045 - g * 0.0165, -0.1 + Math.abs(k) * 0.011 - g * 0.002, [0, 0, 0], [1, 1.15, 0.95]);
    }
  } else if (f.corte === 'dreads') {
    // Duas camadas de mechas grossas, dos lados para trás.
    for (let k = 0; k < 17; k++) {
      const dentro = k % 2;
      const a = Math.PI * (0.52 + (k / 16) * 0.96);
      const comprido = 0.085 + 0.065 * Math.abs(Math.sin(k * 2.7 + 0.4));
      const r = 0.108 + dentro * 0.011;
      dura(new CapsuleGeometry(0.0108, comprido, 2, 7), 'cabelo', OSSOS.cabeca, Math.sin(a) * r, yc + 0.035 - comprido / 2, Math.cos(a) * (r + 0.006) - 0.002, [Math.cos(a) * -0.16 + Math.sin(k * 5.1) * 0.07, 0, Math.sin(a) * 0.16 + Math.sin(k * 3.3) * 0.09]);
    }
  } else if (f.corte === 'cacheado') {
    // Os cachos de baixo aparecem até com chapéu.
    for (let k = 0; k < 15; k++) {
      const a = Math.PI * (0.56 + (k / 14) * 0.88);
      dura(new SphereGeometry(0.019, 7, 5), 'cabelo', OSSOS.cabeca, Math.sin(a) * 0.101, yc - 0.018 - (k % 3) * 0.017, Math.cos(a) * 0.103 + 0.004);
    }
  } else if (f.corte === 'cachos-longos') {
    // Cheio por baixo, cachos por cima. As pontas acompanham as costas.
    const naNuca = (v: Vector3): Pesos => {
      const w = subida(yc - 0.27, yc - 0.1, v.y);
      return [[OSSOS.tronco, 1 - w], [OSSOS.cabeca, w]];
    };
    por(tubo([[yc + 0.08, 0.085, 0.05, -0.045], [yc, 0.112, 0.06, -0.06], [yc - 0.09, 0.118, 0.052, -0.078], [yc - 0.17, 0.1, 0.036, -0.088], [yc - 0.21, 0.05, 0.016, -0.088]], { lados: 18, dobras: 0.006, comeco: 'fechado', fim: 'fechado' }), 'cabelo', naNuca);
    const perto = detalhe === 'completo';
    por(cachosCaidos(perto ? 52 : 26, perto ? 5 : 3), 'cabelo', naNuca, (v) => 0.72 + 0.28 * subida(0.1, 0.135, Math.hypot(v.x, v.z)));
  } else if (f.corte === 'rabo') {
    por(tubo([[yc + 0.05, 0.016, 0.014, -0.118], [yc + 0.03, 0.03, 0.026, -0.14], [yc - 0.05, 0.036, 0.029, -0.166], [yc - 0.14, 0.032, 0.025, -0.18], [yc - 0.22, 0.015, 0.012, -0.184]], { lados: 14, dobras: 0.0025, comeco: 'fechado', fim: 'fechado' }), 'cabelo', naCabeca);
    dura(new TorusGeometry(0.02, 0.0065, 6, 14), 'visor', OSSOS.cabeca, 0, yc + 0.042, -0.122, [Math.PI / 2 - 0.6, 0, 0]);
  } else if (f.corte === 'comprido') {
    por(tubo([[yc + 0.06, 0.09, 0.05, -0.05], [yc - 0.02, 0.116, 0.062, -0.065], [yc - 0.1, 0.112, 0.052, -0.083], [yc - 0.19, 0.088, 0.032, -0.092], [yc - 0.22, 0.05, 0.016, -0.09]], { lados: 20, dobras: 0.003, comeco: 'fechado', fim: 'fechado' }), 'cabelo', (v) => {
      const w = subida(yc - 0.23, yc - 0.1, v.y);
      return [[OSSOS.tronco, 1 - w], [OSSOS.cabeca, w]];
    });
  }
  if (f.brinco === 'argola') for (const s of [-1, 1]) dura(new TorusGeometry(0.021, 0.0021, 6, 22), 'brinco', OSSOS.cabeca, s * 0.108, yc - 0.055, 0.002, [0, s * 0.95, 0]);
  else if (f.brinco) for (const s of [-1, 1]) dura(new SphereGeometry(0.0058, 8, 6), 'brinco', OSSOS.cabeca, s * 0.1055, yc - 0.033, 0.003);
  if (f.oculos) {
    for (const s of [-1, 1]) {
      const z = noRosto(0.037, 0.004) + 0.006;
      if (f.oculos === 'redondo') {
        dura(new CylinderGeometry(0.025, 0.025, 0.005, 22).rotateX(Math.PI / 2), 'oculos', OSSOS.cabeca, s * 0.037, yc + 0.001, z + 0.003, [0, s * 0.24, 0]);
        dura(new TorusGeometry(0.0252, 0.0026, 6, 24), 'branco', OSSOS.cabeca, s * 0.037, yc + 0.001, z + 0.004, [0, s * 0.24, 0]);
      } else if (f.oculos === 'lupa') {
        // Lente baixa e curva, com aro de metal.
        dura(new SphereGeometry(0.033, 16, 8), 'oculos', OSSOS.cabeca, s * 0.037, yc + 0.004, z, [0, s * 0.34, s * 0.16], [1.06, 0.55, 0.3]);
        dura(new TorusGeometry(0.0335, 0.0032, 6, 24), 'branco', OSSOS.cabeca, s * 0.037, yc + 0.004, z + 0.001, [0, s * 0.34, s * 0.16], [1.06, 0.55, 1]);
      } else dura(new SphereGeometry(0.031, 14, 8), 'oculos', OSSOS.cabeca, s * 0.037, yc + 0.003, z, [0, s * 0.28, s * -0.06], [1, 0.66, 0.24]);
// Haste: da lente à orelha, por fora da têmpora.
      const haste = new CatmullRomCurve3([new Vector3(s * 0.066, yc + 0.009, noRosto(0.066, 0.009) + 0.006), new Vector3(s * 0.096, yc + 0.01, 0.07), new Vector3(s * 0.106, yc + 0.01, 0.03), new Vector3(s * 0.107, yc + 0.008, -0.008)]);
      por(new TubeGeometry(haste, 10, 0.0026, 5), 'oculos', naCabeca);
    }
    dura(new CapsuleGeometry(0.003, 0.016, 2, 6), 'oculos', OSSOS.cabeca, 0, yc + 0.01, noRosto(0, 0.01) + 0.006, [0, 0, Math.PI / 2]);
  }

  return unir();

  function unir(): BufferGeometry {
    if (f.corpo === 'feminino') for (const g of prontas) feminilizar(g, g.getAttribute('tinta').getX(0) !== tintas.indexOf('cabelo'));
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
    const baixa = [[-0.078, 0.02, 0.011, 0.012], [-0.066, 0.036, 0.012, 0.012], [0, 0.04, 0.012, 0.012], [0.09, 0.051, 0.012, 0.012], [0.14, 0.045, 0.012, 0.012], [0.163, 0.02, 0.011, 0.012]] as const;
    if (f.calcado === 'slide') {
      // Meia branca e uma tira larga por cima.
      por(deitado(SAPATO.pe, { lados: 14 }), 'branco', firme);
      por(tubo([[0.05, 0.029, 0.031, -0.01], [0.085, 0.033, 0.039, -0.006], [0.14, 0.034, 0.039, -0.005], [0.2, 0.039, 0.044, -0.005]], { lados: 14, fim: 'barra' }).translate(x0, 0, 0), 'branco', [[osso, 0.5], [OSSOS.joelho[i], 0.5]]);
      por(deitado(baixa, { lados: 14, quina: 3.5 }), 'sola', firme);
      por(deitado([[0.022, 0.043, 0.036, 0.046], [0.055, 0.047, 0.032, 0.044], [0.095, 0.05, 0.024, 0.039]], { lados: 16, quina: 2.4, comeco: 'barra', fim: 'barra' }), 'tenis', firme);
      return;
    }
    if (f.calcado === 'chinelo') {
      por(deitado(SAPATO.pe, { lados: 14 }), 'pele', firme);
      por(tubo([[0.13, 0.03, 0.035, -0.006], [0.085, 0.031, 0.037, -0.006], [0.05, 0.028, 0.03, -0.01]], { lados: 12 }).translate(x0, 0, 0), 'pele', firme);
      // Dedos do pé: o dedão fica do lado de dentro.
      [[-0.029, 0.0135, 0.137], [-0.009, 0.0095, 0.143], [0.008, 0.009, 0.138], [0.022, 0.0083, 0.13], [0.034, 0.0078, 0.12]].forEach(([x, r, z]) =>
        dura(new SphereGeometry(r!, 8, 6), 'pele', osso, x0 + lado * (x! + 0.011), 0.035, z!, [0, 0, 0], [1, 0.85, 1.5]));
      por(deitado(baixa, { lados: 14, quina: 3.5 }), 'sola', firme);
      for (const s of [-1, 1]) dura(new CapsuleGeometry(0.006, 0.1, 3, 7), 'tenis', osso, x0 + lado * 0.004 + s * 0.022, 0.055, 0.073, [Math.PI / 2 + 0.22, 0, s * 0.42]);
      return;
    }
    por(deitado(SAPATO.cabedal, { lados: M.sapato, quina: 2.3 }), 'tenis', firme);
    por(deitado(SAPATO.sola, { lados: M.sapato + 2, quina: 4 }), 'sola', firme);
    const alto = f.calcado === 'cano-alto';
    const topo = alto ? 0.19 : 0.112;
    por(tubo([[0.07, 0.039, 0.052, -0.012], [0.1, 0.038, 0.046, -0.014], [topo, 0.04, 0.046, -0.012]], { lados: longe ? 6 : 14, fim: 'barra' }).translate(x0, 0, 0), 'tenis', firme);
    if (longe) return;
    if (!alto && f.barra !== 'skinny') por(tubo([[0.09, 0.033, 0.039, -0.006], [0.15, 0.034, 0.039, -0.005], [0.175, 0.036, 0.041, -0.004]], { lados: 12, fim: 'barra' }).translate(x0, 0, 0), 'faixa', firme);
    // Cadarço e biqueira.
    for (let k = 0; k < M.cadarco; k++) dura(new CapsuleGeometry(0.0032, 0.036 - k * 0.002, 1, 5), 'sola', osso, x0 + lado * (0.004 + k * 0.0015), 0.098 - k * 0.0115, 0.034 + k * 0.022, [0, k % 2 ? 0.22 : -0.22, Math.PI / 2]);
    dura(new SphereGeometry(0.044, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2), 'sola', osso, x0 + lado * 0.012, 0.026, 0.128, [0, lado * 0.09, 0], [0.98, 0.58, 0.98]);
  }
}

/** Casaco aberto na frente: dá a volta pelas costas e vira para dentro nas duas beiras e na barra. */
function casacoAberto(perfil: readonly Anel[], dobras: number): BufferGeometry {
  const aneis = afinar(perfil, M.passo);
  const [y0, y1] = [aneis[0]![0], aneis.at(-1)![0]];
  const pos: number[] = [];
  const indice: number[] = [];
  const e = 2 / 2.25;
  const n = M.tronco;
  // Duas colunas a mais de cada lado: a virada do pano.
  const colunas = n + 4;
  const linhas = [[aneis[0]!, 0.012], ...aneis.map((a) => [a, 0] as const)] as readonly (readonly [readonly [number, number, number, number], number])[];
  linhas.forEach(([[y, l, p, f], dentro], i) => {
    const abre = CV.aberta.abre[0] + (CV.aberta.abre[1] - CV.aberta.abre[0]) * ((y - y0) / (y1 - y0));
    const beira = Math.min(1, Math.max(0, i - 1) / 3, (linhas.length - 1 - i) / 3);
    for (let j = 0; j <= colunas; j++) {
      const c = Math.min(n, Math.max(0, j - 2));
      const vira = j < 2 ? 2 - j : j > n + 2 ? j - n - 2 : 0;
      const a = abre + (c / n) * (Math.PI * 2 - abre * 2) + (j < 2 ? 1 : -1) * (vira === 2 ? 0.16 : 0);
      const dobra = beira * dobras * (0.55 * Math.sin(y * 58 + 1.9 * Math.sin(a + 1.3) + 1.3) + 0.45 * Math.sin(y * 27 - a * 2 + 3) + 0.3 * Math.sin(a * 5 + y * 9));
      const fora = dobra - dentro - (vira ? 0.009 : 0) + (c === 0 || c === n ? 0.004 : 0);
      const [co, s] = [Math.cos(a), Math.sin(a)];
      pos.push(Math.sign(s) * Math.abs(s) ** e * (l + fora), y, f + Math.sign(co) * Math.abs(co) ** e * (p + fora));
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

/** Capuz caído nas costas: dá a volta no pescoço, aberto na frente, e engorda atrás. */
function gorro(volta = 0.86): BufferGeometry {
  const [voltas, gomos] = [M.tronco, 10];
  const pos: number[] = [];
  const indice: number[] = [];
  for (let i = 0; i <= voltas; i++) {
    const a = (i / voltas) * 2 - 1;
    const u = Math.PI + a * Math.PI * volta;
    const atras = subida(-0.35, 1, -Math.cos(u));
    const desce = subida(0.55, 1, Math.abs(a));
    const ponta = subida(1, 0.62, Math.abs(a));
    // Centro do gomo e meio tamanho: para fora e para cima.
    const raio = 0.088 + 0.03 * atras;
    const [cx, cz] = [Math.sin(u) * raio * 1.06, Math.cos(u) * raio * (1 - 0.05 * atras) - 0.012 + 0.012 * desce];
    const cy = 1.48 - 0.05 * atras - 0.05 * desce;
    const [fora, alto] = [(0.017 + 0.03 * atras) * (0.28 + 0.72 * ponta), (0.036 + 0.046 * atras) * (0.45 + 0.55 * ponta)];
    for (let k = 0; k < gomos; k++) {
      const b = (k / gomos) * Math.PI * 2;
      const ruga = 1 + 0.06 * Math.sin(u * 9 + b * 2) * atras;
      const d = Math.cos(b) * fora * ruga;
      // A parte de cima deita para fora.
      const e = Math.sin(b) * alto * ruga;
      pos.push(cx + Math.sin(u) * (d + e * 0.28), cy + e, cz + Math.cos(u) * (d + e * 0.28));
      if (!i) continue;
      const [p, q] = [(i - 1) * gomos + k, (i - 1) * gomos + ((k + 1) % gomos)];
      indice.push(p, p + gomos, q, q, p + gomos, q + gomos);
    }
  }
  for (const [de, vira] of [[0, 1], [voltas * gomos, 0]] as const) {
    for (let k = 1; k < gomos - 1; k++) indice.push(de, de + k + (vira ? 0 : 1), de + k + (vira ? 1 : 0));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
}

/** Volume do cabelo crespo, com a frente reta e os lados baixos. Altura a partir do chão. */
export function topoCrespo(): BufferGeometry {
  const [lados, aneis] = [60, 22];
  const pos: number[] = [];
  const indice: number[] = [];
  const sorte = (n: number): number => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  for (let i = 0; i <= aneis; i++) {
    for (let j = 0; j < lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      const volta = Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
      // Onde o volume acaba: alto na testa, um pouco mais baixo atrás.
      const fim = 1.02 + 0.13 * subida(0.75, 1.05, volta) + 0.14 * subida(1.7, 2.7, volta);
      const f = Math.max(0.001, (i / aneis) * fim);
      const borda = subida(1.04, 0.6, i / aneis);
      const cacho = i > 0 && i < aneis ? (sorte(i * 61 + j) - 0.5) * 0.0085 : 0;
      const [x, y, z] = pontoDaCabeca(a, f, -0.003 + borda * (0.019 + cacho), false);
      pos.push(x * (1 + 0.03 * borda), y + J.cintura + H.y, z + H.z);
    }
  }
  for (let i = 0; i < aneis; i++) {
    for (let j = 0; j < lados; j++) {
      const [a, b] = [i * lados + j, i * lados + ((j + 1) % lados)];
      indice.push(a, a + lados, b, b, a + lados, b + lados);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setIndex(indice);
  g.computeVertexNormals();
  return g;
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
