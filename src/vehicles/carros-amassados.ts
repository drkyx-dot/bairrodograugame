import {
  BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Mesh, MeshStandardMaterial, Vector3, type Matrix4,
} from 'three';
import { AMASSADO_CARRO as A, PECAS_CARRO } from '../config/dano';
import { carroInteiro, marcar, type DanoCarro, type Marca } from '../gameplay/dano';
import { compartilhar } from '../world/nivel';
import { dividirTriangulos, queda, recortar, type Trecho } from './amassar';

/** Um tipo de carro inteiro, com o lugar das peças que podem cair. */
export interface Carroceria {
  lataria: BufferGeometry;
  detalhes: BufferGeometry;
  naLataria: readonly Trecho[];
  nosDetalhes: readonly Trecho[];
  /** Dobradiça do capô. */
  capo: { y: number; z: number };
}

/** Trincas do para-brisa: ficam na geometria de todos, escondidas até a batida. */
export const TRINCA = 'trinca';

/** Junta o trecho todo em um ponto dentro do carro: some sem mudar a geometria. */
function esconderTrecho(pos: Float32Array, t: Pick<Trecho, 'de' | 'quantos'>): void {
  for (let i = t.de * 3; i < (t.de + t.quantos) * 3; i += 3) {
    pos[i] = pos[i + 2] = 0;
    pos[i + 1] = 0.5;
  }
}

/** Empurra cada vértice conforme as marcas, com rugas de chapa dobrada e um limite. */
export function amassarLataria(pos: Float32Array, quantos: number, marcas: readonly Marca[]): void {
  for (let i = 0; i < quantos * 3; i += 3) {
    const [x, y, z] = [pos[i]!, pos[i + 1]!, pos[i + 2]!];
    let [dx, dy, dz] = [0, 0, 0];
    for (const m of marcas) {
      const w = queda(Math.hypot(x - m.x, (y - m.y) * 0.85, z - m.z), m.raio);
      if (w === 0) continue;
      const t = A.tamanhoRuga;
      const ruga = 1 + A.rugas * Math.sin(x / t + y * 2) * Math.sin(y / t + 1) * Math.cos(z / t + x);
      const forca = m.fundo * w * ruga;
      dx += m.dx * forca;
      dz += m.dz * forca;
      // A chapa que não cabe mais sobe, em cima, e desce, embaixo.
      dy += (y - 0.62) * forca * 0.55;
    }
    const tamanho = Math.hypot(dx, dy, dz);
    if (tamanho === 0) continue;
    const k = Math.min(1, A.limite / tamanho);
    pos[i] = x + dx * k;
    pos[i + 1] = y + dy * k;
    pos[i + 2] = z + dz * k;
  }
}

/** Geometria de partida já dividida em pedaços pequenos, que aceitam o amassado. */
interface Chapa {
  pos: Float32Array;
  cor: Float32Array | null;
  trechos: Trecho[];
}

function preparar(g: BufferGeometry, trechos: readonly Trecho[], comCor: boolean): Chapa {
  const { pos, cor, inicio } = dividirTriangulos(g.getAttribute('position').array, comCor ? g.getAttribute('color').array : null, A.malha);
  return {
    pos, cor,
    trechos: trechos.map((t) => {
      const de = inicio[t.de / 3]!;
      return { ...t, de, quantos: inicio[(t.de + t.quantos) / 3]! - de };
    }),
  };
}

interface Vaga {
  dano: DanoCarro | null;
  versao: number;
  tipo: number;
  /** Quadro em que foi desenhada pela última vez. */
  quadro: number;
  lataria: InstancedMesh;
  detalhes: InstancedMesh;
}

/**
 * Os poucos carros amassados que aparecem ao mesmo tempo. Cada um usa uma vaga com malha própria, de tamanho fixo,
 * criada no carregamento: na batida só mudam os números dela. As malhas são "instanciadas" com um carro só, para
 * usarem o mesmo shader dos carros inteiros.
 */
export class CarrosAmassados {
  readonly grupo = new Group();
  private readonly chapas: { lataria: Chapa; detalhes: Chapa }[];
  private readonly vagas: Vaga[] = [];
  private quadro = 0;
  /** Material das peças soltas, com a cor em cada vértice. */
  private readonly solta: MeshStandardMaterial;
  private readonly amostra: Mesh;
  private readonly recortes = new Map<string, { geometria: BufferGeometry; tamanho: Vector3; centro: Vector3 }>();

  constructor(private readonly tipos: readonly Carroceria[], pintura: MeshStandardMaterial, pecas: MeshStandardMaterial) {
    this.grupo.name = 'carros-amassados';
    this.chapas = tipos.map((t) => ({ lataria: preparar(t.lataria, t.naLataria, false), detalhes: preparar(t.detalhes, t.nosDetalhes, true) }));
    const maior = (qual: 'lataria' | 'detalhes'): number => Math.max(...this.chapas.map((c) => c[qual].pos.length / 3));
    const tamanhos = { lataria: maior('lataria'), detalhes: maior('detalhes') };
    const criar = (qual: 'lataria' | 'detalhes', material: MeshStandardMaterial): InstancedMesh => {
      const g = new BufferGeometry();
      const n = tamanhos[qual];
      const lista = (itens: number): BufferAttribute => new BufferAttribute(new Float32Array(n * itens), itens).setUsage(DynamicDrawUsage);
      g.setAttribute('position', lista(3));
      g.setAttribute('normal', lista(3));
      if (qual === 'detalhes') g.setAttribute('color', lista(4));
      const malha = new InstancedMesh(g, material, 1);
      malha.name = `${qual}-amassada`;
      if (qual === 'lataria') malha.setColorAt(0, new Color('#ffffff'));
      malha.castShadow = qual === 'lataria';
      malha.receiveShadow = true;
      malha.frustumCulled = false;
      malha.count = 0;
      malha.visible = false;
      this.grupo.add(malha);
      return malha;
    };
    for (let i = 0; i < A.vagas; i++) {
      this.vagas.push({ dano: null, versao: -1, tipo: 0, quadro: -9, lataria: criar('lataria', pintura), detalhes: criar('detalhes', pecas) });
    }
    this.solta = compartilhar(new MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
    // Uma peça de amostra, pequena demais para se ver, desenhada nos primeiros quadros: deixa pronto o shader das peças.
    this.amostra = this.soltarPeca(0, 'capo', '#ffffff')!.malha;
    this.amostra.scale.setScalar(0.001);
    this.amostra.frustumCulled = false;
    this.amostra.name = 'amostra';
    this.grupo.add(this.amostra);
    this.ensaiar();
  }

  /** Faz uma batida de mentira em cada tipo no carregamento, para a primeira de verdade não travar o quadro. */
  private ensaiar(): void {
    const dano = carroInteiro();
    dano.regioes.frente = 0.5;
    marcar(dano, 1, { x: 0, y: 0.6, z: 1.8, dx: 0, dz: -1 });
    for (let tipo = 0; tipo < this.tipos.length; tipo++) {
      this.refazer(this.vagas[tipo % this.vagas.length]!, dano, tipo);
      for (const { id } of PECAS_CARRO) this.soltarPeca(tipo, id, '#ffffff');
    }
    for (const v of this.vagas) v.versao = -1;
  }

  comecarQuadro(): void {
    this.quadro++;
    this.amostra.visible = this.quadro < A.quadrosDaAmostra;
  }

  /** Desenha este carro amassado. Devolve falso se não há vaga: aí ele aparece inteiro. */
  desenhar(dano: DanoCarro, tipo: number, corpo: Matrix4, cor: Color): boolean {
    let vaga = this.vagas.find((v) => v.dano === dano);
    if (!vaga) {
      // A que está há mais tempo sem aparecer.
      const livre = this.vagas.reduce((a, b) => (b.quadro < a.quadro ? b : a));
      if (livre.quadro === this.quadro) return false;
      vaga = livre;
      vaga.dano = dano;
      vaga.versao = -1;
    }
    if (vaga.versao !== dano.versao || vaga.tipo !== tipo) this.refazer(vaga, dano, tipo);
    vaga.quadro = this.quadro;
    vaga.lataria.setMatrixAt(0, corpo);
    vaga.lataria.setColorAt(0, cor);
    vaga.lataria.instanceColor!.needsUpdate = true;
    vaga.detalhes.setMatrixAt(0, corpo);
    return true;
  }

  terminarQuadro(): void {
    for (const v of this.vagas) {
      const usada = v.quadro === this.quadro;
      for (const malha of [v.lataria, v.detalhes]) {
        malha.visible = usada;
        malha.count = usada ? 1 : 0;
        if (usada) malha.instanceMatrix.needsUpdate = true;
      }
    }
  }

  /** Malha de uma peça que caiu, com o meio dela no carro e o tamanho. */
  soltarPeca(tipo: number, id: string, cor: string): { malha: Mesh; centro: Vector3; tamanho: Vector3 } | null {
    const t = this.tipos[tipo];
    if (!t) return null;
    // Na cor do carro só vai o capô; as outras peças têm cor própria.
    const pintada = t.naLataria.some((x) => x.peca === id);
    const nome = `${tipo} ${id} ${pintada ? cor : ''}`;
    let r = this.recortes.get(nome);
    if (!r) {
      const trechos = (pintada ? t.naLataria : t.nosDetalhes).filter((x) => x.peca === id);
      if (trechos.length === 0) return null;
      r = recortar(pintada ? t.lataria : t.detalhes, trechos);
      if (pintada) {
        const c = new Color(cor);
        const n = r.geometria.getAttribute('position').count;
        const cores = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) cores.set([c.r, c.g, c.b, 1], i * 4);
        r.geometria.setAttribute('color', new BufferAttribute(cores, 4));
      }
      compartilhar(r.geometria);
      this.recortes.set(nome, r);
    }
    const malha = new Mesh(r.geometria, this.solta);
    malha.castShadow = true;
    return { malha, centro: r.centro, tamanho: r.tamanho };
  }

  private refazer(v: Vaga, d: DanoCarro, tipo: number): void {
    v.versao = d.versao;
    v.tipo = tipo;
    const chapas = this.chapas[tipo]!;
    const { frente } = d.regioes;
    for (const qual of ['lataria', 'detalhes'] as const) {
      const { pos: origem, cor, trechos } = chapas[qual];
      const g = v[qual].geometry;
      const pos = g.getAttribute('position').array as Float32Array;
      const n = origem.length / 3;
      pos.set(origem);
      amassarLataria(pos, n, d.marcas);
      for (const t of trechos) {
        if (t.peca === TRINCA ? frente < A.trinca : d.caidas.includes(t.peca)) esconderTrecho(pos, t);
        else if (t.peca === 'capo') this.levantarCapo(pos, t, tipo, frente);
      }
      normaisRetas(pos, g.getAttribute('normal').array as Float32Array, n);
      if (cor) (g.getAttribute('color').array as Float32Array).set(cor);
      g.setDrawRange(0, n);
      for (const nome of Object.keys(g.attributes)) {
        const a = g.getAttribute(nome) as BufferAttribute;
        a.clearUpdateRanges();
        a.addUpdateRange(0, n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }

  /** O trinco solta e o capô fica entreaberto, girando na dobradiça junto do para-brisa. */
  private levantarCapo(pos: Float32Array, t: Trecho, tipo: number, frente: number): void {
    const limiar = PECAS_CARRO.find((p) => p.id === 'capo')!.limiar;
    const angulo = Math.min(1, Math.max(0, (frente - A.capoAbre) / (limiar - A.capoAbre))) * A.capoAngulo;
    if (angulo === 0) return;
    const { y, z } = this.tipos[tipo]!.capo;
    const [s, k] = [Math.sin(angulo), Math.cos(angulo)];
    for (let i = t.de * 3; i < (t.de + t.quantos) * 3; i += 3) {
      const [dy, dz] = [pos[i + 1]! - y, pos[i + 2]! - z];
      pos[i + 1] = y + dy * k + dz * s;
      pos[i + 2] = z + dz * k - dy * s;
    }
  }
}

/** Normais de chapa: cada triângulo reto, como na lataria original. */
function normaisRetas(pos: Float32Array, normais: Float32Array, vertices: number): void {
  for (let i = 0; i < vertices * 3; i += 9) {
    const [ax, ay, az] = [pos[i]!, pos[i + 1]!, pos[i + 2]!];
    const [bx, by, bz] = [pos[i + 3]! - ax, pos[i + 4]! - ay, pos[i + 5]! - az];
    const [cx, cy, cz] = [pos[i + 6]! - ax, pos[i + 7]! - ay, pos[i + 8]! - az];
    const [nx, ny, nz] = [by * cz - bz * cy, bz * cx - bx * cz, bx * cy - by * cx];
    const l = Math.hypot(nx, ny, nz) || 1;
    for (let v = 0; v < 9; v += 3) {
      normais[i + v] = nx / l;
      normais[i + v + 1] = ny / l;
      normais[i + v + 2] = nz / l;
    }
  }
}
