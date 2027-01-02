import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh } from 'three';
import { CIDADE } from '../config/cidade';
import { AVENIDA as AV, CORES_FORA, ESTRADA as E, ROTATORIA } from '../config/mundo';
import { CAPIM as K, PRACA_MOVEIS as PM } from '../config/natureza';
import { QUALIDADE, type NivelQualidade } from '../config/qualidade';
import { criarSorteio, LARGURA_LOTES, PRACA, type Caixa, type Planta } from './cidade-dados';
import { ALCANCE_CAPIM, MaterialFolhagem } from './folhagem';
import { noQuadro } from './folhas-textura';
import { alturaNaSerra, FIM_ESTRADA, naSerra, pertoDaEstrada } from './relevo';

const CLARO = new Color('#8fab55');
const ESCURO = new Color('#587f3d');
const CIDADE_VERDE = new Color(CORES_FORA.grama);
/** O capim aparado é quase todo sombra de contato: sem isto, viraria um tufo preto. */
const CLAREIA_APARADO = 1.65;

/** Cor do mato em um ponto da serra e dos arredores, em manchas largas. */
export const corDoMato = (x: number, z: number, saida: Color): Color =>
  saida.copy(ESCURO).lerp(CLARO, 0.5 + 0.5 * Math.sin(x * 0.047 + 2) * Math.cos(z * 0.039) + 0.2 * Math.sin(x * 0.13) * Math.sin(z * 0.11));

/** Calçadas e canteiros da avenida, entre os colisores de fora. */
export const ehCalcadaDaAvenida = (c: Caixa): boolean => c.x >= AV.canteiroInicio && c.z <= AV.largoInicio && c.z >= -6 && c.y < 0 && c.alt <= 1;
export const ehCanteiro = (c: Caixa): boolean => c.x < AV.centro;

export interface Touceira {
  y: number;
  /** Tamanho mínimo e máximo. */
  tamanho: readonly [number, number];
  /** Chance de nascer capim aqui (0 a 1). */
  chance: number;
}

/** Diz se nasce capim em um ponto do mundo: serra, canteiros da avenida, rotatórias e praças. */
export function ondeNasceCapim(planta: Planta): (x: number, z: number, cor: Color) => Touceira | null {
  const canteiros = planta.fora.colisores.filter((c) => ehCalcadaDaAvenida(c) && ehCanteiro(c));
  const pracas = planta.quadras.filter((q) => q.tipo === 'praca');
  const ilhas = [{ x: AV.centro, z: AV.rotatoriaZ }, FIM_ESTRADA];
  const naCidade = (y: number): Touceira => ({ y, tamanho: K.naCidade, chance: 1 });
  return (x, z, cor) => {
    if (ilhas.some((i) => Math.hypot(x - i.x, z - i.z) < ROTATORIA.ilha - 0.5)) {
      cor.copy(CIDADE_VERDE).multiplyScalar(CLAREIA_APARADO);
      return naCidade(0.39);
    }
    if (naSerra(x, z)) {
      if (z > -7 || x < E.x0 + 1 || x > E.x1 - 1 || z < E.z0 + 1) return null;
      const { distancia } = pertoDaEstrada(x, z);
      if (distancia < E.meiaPista + 1.3) return null;
      const y = alturaNaSerra(x, z);
      const inclina = Math.hypot(alturaNaSerra(x + 1, z) - y, alturaNaSerra(x, z + 1) - y);
      corDoMato(x, z, cor);
      // Na terra da beira da estrada e no barranco só nasce um ou outro.
      const chance = Math.min(Math.max(0.06, (distancia - 7.5) / 4), Math.max(0.06, 1.3 - inclina * 2));
      return { y, tamanho: K.naSerra, chance: Math.min(1, chance) };
    }
    if (canteiros.some((c) => Math.abs(x - c.x) < c.larg / 2 - 0.4 && Math.abs(z - c.z) < c.prof / 2 - 0.4)) {
      cor.copy(CIDADE_VERDE).multiplyScalar(CLAREIA_APARADO);
      return naCidade(CIDADE.calcada + 0.015);
    }
    for (const q of pracas) {
      const [dx, dz] = [Math.abs(x - q.x), Math.abs(z - q.z)];
      if (Math.max(dx, dz) > LARGURA_LOTES / 2 - 0.2) continue;
      const caminho = PRACA.larguraCaminho / 2 + 0.35;
      if (dx < caminho || dz < caminho || Math.hypot(dx, dz) < PRACA.raioFonte + 3) return null;
      if (Math.hypot(dx - PM.canteiro, dz - PM.canteiro) < PM.canteiroRaio + 0.2) return null;
      cor.copy(CIDADE_VERDE).multiplyScalar(CLAREIA_APARADO);
      return naCidade(CIDADE.calcada + 0.03);
    }
    return null;
  };
}

/** Duas folhas de capim cruzadas, com a base em y = 0. */
function geometriaTouceira(): BufferGeometry {
  const pos: number[] = [];
  const nor: number[] = [];
  const cor: number[] = [];
  const uv: number[] = [];
  for (const giro of [0, Math.PI / 2]) {
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const) {
      const x = (u - 0.5) * K.largura;
      pos.push(x * Math.cos(giro), v * K.altura, x * Math.sin(giro));
      // Luz de chão: o capim clareia e escurece junto com a grama em que nasce.
      nor.push(0, 1, 0);
      const tom = 1.3 + v * 0.3;
      cor.push(tom, tom, tom * 0.92);
      uv.push(...noQuadro('capim', u, v));
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('color', new Float32BufferAttribute(cor, 3));
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  return g;
}

/** Quadrados por lado que cobrem um alcance. */
const ladoDaGrade = (alcance: number): number => (alcance > 0 ? Math.ceil(alcance / K.quadrado) * 2 + 1 : 0);

/**
 * Capim só em volta do jogador. O mundo é dividido em quadrados; cada um tem um lugar fixo na lista, e quem ficou
 * para trás dá lugar a quem aparece na frente. A mesma touceira nasce sempre no mesmo ponto.
 */
export class Grama {
  readonly malha: InstancedMesh;
  private readonly donos: (string | null)[];
  private readonly quantas: Uint8Array;
  private readonly cor = new Color();
  private vivas = 0;
  private lado = 0;
  private readonly material: MaterialFolhagem;

  constructor(private readonly nasce: ReturnType<typeof ondeNasceCapim>) {
    const quadrados = ladoDaGrade(Math.max(...Object.values(K.alcance))) ** 2;
    this.material = new MaterialFolhagem(true);
    this.malha = new InstancedMesh(geometriaTouceira(), this.material, quadrados * K.touceiras);
    this.malha.instanceColor = new InstancedBufferAttribute(new Float32Array(quadrados * K.touceiras * 3), 3);
    this.malha.instanceMatrix.array.fill(0);
    this.malha.instanceMatrix.setUsage(DynamicDrawUsage);
    this.malha.instanceColor.setUsage(DynamicDrawUsage);
    this.malha.name = 'capim';
    this.malha.receiveShadow = true;
    this.malha.frustumCulled = false;
    this.malha.visible = false;
    this.malha.count = 0;
    this.donos = Array.from({ length: quadrados }, () => null);
    this.quantas = new Uint8Array(quadrados);
  }

  /** Touceiras plantadas agora. */
  get total(): number {
    return this.vivas;
  }

  atualizar(x: number, z: number, nivel: NivelQualidade, limite: number = K.porQuadro): void {
    const alcance = K.alcance[nivel];
    const lado = ladoDaGrade(alcance);
    if (lado !== this.lado) {
      this.lado = lado;
      this.donos.fill(null);
      this.quantas.fill(0);
      this.vivas = 0;
      this.malha.instanceMatrix.array.fill(0);
      this.malha.instanceMatrix.addUpdateRange(0, this.malha.instanceMatrix.array.length);
      this.malha.instanceMatrix.needsUpdate = true;
      this.malha.count = lado * lado * K.touceiras;
      ALCANCE_CAPIM.value = Math.max(1, alcance);
      // Sem sombra de contato, a base do capim não escurece sozinha.
      this.material.color.setScalar(QUALIDADE[nivel].contato ? 1 : K.semContato);
    }
    if (!lado) {
      this.malha.visible = false;
      return;
    }
    const meia = (lado - 1) / 2;
    const [cx, cz] = [Math.floor(x / K.quadrado), Math.floor(z / K.quadrado)];
    let restam = limite;
    for (let i = cx - meia; i <= cx + meia && restam > 0; i++) {
      for (let j = cz - meia; j <= cz + meia && restam > 0; j++) {
        const lugar = (((i % lado) + lado) % lado) * lado + (((j % lado) + lado) % lado);
        const dono = `${i},${j}`;
        if (this.donos[lugar] === dono) continue;
        this.donos[lugar] = dono;
        // Quadrado sem capim, que continua sem capim, não custa nada.
        if (this.plantar(lugar, i, j)) restam--;
      }
    }
    this.malha.visible = this.vivas > 0;
  }

  /** Devolve se mexeu na lista. */
  private plantar(lugar: number, i: number, j: number): boolean {
    const antes = this.quantas[lugar]!;
    const sorteio = criarSorteio((Math.imul(i, 73856093) ^ Math.imul(j, 19349663)) >>> 0);
    const inicio = lugar * K.touceiras;
    const m = this.malha.instanceMatrix.array;
    const c = this.malha.instanceColor!.array;
    let n = 0;
    for (let k = 0; k < K.touceiras; k++) {
      const x = (i + sorteio()) * K.quadrado;
      const z = (j + sorteio()) * K.quadrado;
      const [sorte, giro, tamanho, claro] = [sorteio(), sorteio() * Math.PI, sorteio(), 0.85 + sorteio() * 0.35];
      const t = this.nasce(x, z, this.cor);
      if (!t || sorte > t.chance) continue;
      const s = t.tamanho[0] + (t.tamanho[1] - t.tamanho[0]) * tamanho;
      const [co, se] = [Math.cos(giro) * s, Math.sin(giro) * s];
      m.set([co, 0, -se, 0, 0, s, 0, 0, se, 0, co, 0, x, t.y - 0.02, z, 1], (inicio + n) * 16);
      c.set([this.cor.r * claro, this.cor.g * claro, this.cor.b * claro], (inicio + n) * 3);
      n++;
    }
    if (!n && !antes) return false;
    m.fill(0, (inicio + n) * 16, (inicio + K.touceiras) * 16);
    this.malha.instanceMatrix.addUpdateRange(inicio * 16, K.touceiras * 16);
    this.malha.instanceMatrix.needsUpdate = true;
    this.malha.instanceColor!.addUpdateRange(inicio * 3, K.touceiras * 3);
    this.malha.instanceColor!.needsUpdate = true;
    this.vivas += n - antes;
    this.quantas[lugar] = n;
    return true;
  }
}
