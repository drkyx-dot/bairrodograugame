import { BufferAttribute, InstancedMesh, Matrix4, Mesh, Vector3, type Box3, type BufferGeometry, type Material, type Object3D } from 'three';
import { LEVEZA as L } from '../config/qualidade';

/**
 * Cortes da qualidade de celular, feitos por cima dos mesmos objetos das outras qualidades: nada é refeito ao trocar
 * de nível, e nos outros níveis tudo volta a ser desenhado como antes.
 */
let ligada = false;

/** A qualidade de celular está valendo? */
export const leve = (): boolean => ligada;
export function ligarLeveza(sim: boolean): void {
  ligada = sim;
}

/** Fração do lado das texturas grandes, pela qualidade de quando o jogo abriu. */
let textura = 1;
export const fracaoDaTextura = (): number => textura;
export function usarTexturas(fracao: number): void {
  textura = fracao;
}

/** Guarda as duas versões do modelo de uma malha; `aliviar` escolhe entre elas. */
export function comModeloLeve<T extends Mesh>(malha: T, modelo: (leve: boolean) => BufferGeometry): T {
  malha.userData['modelo'] = modelo;
  return malha;
}

/**
 * Põe os triângulos grandes (paredes, lajes, telhados) no começo da lista da geometria e devolve quantos cantos eles
 * somam. O desenho completo continua igual; para a sombra bastam os grandes.
 */
export function separarGrandes(g: BufferGeometry, areaMinima: number): number {
  const pos = g.getAttribute('position');
  const antes = g.index;
  const n = antes?.count ?? pos.count;
  const saida = pos.count > 65535 ? new Uint32Array(n) : new Uint16Array(n);
  const canto = (i: number): number => (antes ? antes.getX(i) : i);
  const [a, b, c] = [new Vector3(), new Vector3(), new Vector3()];
  let grandes = 0;
  let pequenos = n;
  for (let i = 0; i < n; i += 3) {
    const [p, q, r] = [canto(i), canto(i + 1), canto(i + 2)];
    a.fromBufferAttribute(pos, p);
    b.fromBufferAttribute(pos, q).sub(a);
    c.fromBufferAttribute(pos, r).sub(a);
    // O produto vetorial mede o dobro da área.
    const onde = b.cross(c).length() >= areaMinima * 2 ? (grandes += 3) - 3 : (pequenos -= 3);
    saida[onde] = p;
    saida[onde + 1] = q;
    saida[onde + 2] = r;
  }
  g.setIndex(new BufferAttribute(saida, 1));
  return grandes;
}

/** Na qualidade de celular, só as partes grandes desta malha fazem sombra. A conta é feita na primeira sombra. */
function sombraSoDoGrande(malha: Mesh): void {
  let grandes = -1;
  malha.onBeforeShadow = () => {
    if (!ligada) return;
    if (grandes < 0) grandes = separarGrandes(malha.geometry, L.areaDaSombra);
    malha.geometry.setDrawRange(0, grandes);
  };
  malha.onAfterShadow = () => malha.geometry.setDrawRange(0, Infinity);
}

/** Aplica ou desfaz os cortes em um objeto e em tudo dentro dele. Pode chamar quantas vezes quiser. */
export function aliviar(raiz: Object3D): void {
  raiz.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const malha = o as Mesh;
    const dados = malha.userData as { modelo?: (leve: boolean) => BufferGeometry; faziaSombra?: boolean; aparado?: boolean };
    if (dados.modelo) malha.geometry = dados.modelo(ligada);
    if (L.semSombra.some((nome) => malha.name.startsWith(nome))) {
      dados.faziaSombra ??= malha.castShadow;
      malha.castShadow = dados.faziaSombra && !ligada;
    }
    if (ligada && !dados.aparado && malha.castShadow && L.sombraAparada.includes(malha.name)) {
      dados.aparado = true;
      sombraSoDoGrande(malha);
    }
  });
}

/** Coisas fixas do mundo que a neblina já cobriu: na qualidade de celular, nem são mandadas para a placa de vídeo. */
export class AlemDaNeblina {
  private readonly malhas: { malha: Mesh; caixa: Box3 }[] = [];
  private readonly espalhadas: InstancedMesh[] = [];
  private ultimo: { x: number; z: number; alcance: number } | null = null;

  /** Chame com tudo já no lugar final. */
  constructor(raiz: Object3D) {
    raiz.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const malha = o as Mesh;
      // Morros e casinhas distantes não usam neblina: aparecem sempre.
      if (!(malha.material as Material & { fog?: boolean }).fog) return;
      if (malha.userData['espalhada']) {
        this.espalhadas.push(malha as InstancedMesh);
        return;
      }
      const instanciada = malha instanceof InstancedMesh ? (malha as InstancedMesh) : null;
      if (!(instanciada ?? malha.geometry).boundingBox) (instanciada ?? malha.geometry).computeBoundingBox();
      this.malhas.push({ malha, caixa: (instanciada ?? malha.geometry).boundingBox!.clone().applyMatrix4(malha.matrixWorld) });
    });
  }

  /** `alcance`: fim da neblina (m). Infinity mostra tudo de novo. */
  atualizar(x: number, z: number, alcance: number): void {
    const u = this.ultimo;
    if (u && u.alcance === alcance && Math.hypot(u.x - x, u.z - z) < L.passoDaNeblina) return;
    this.ultimo = { x, z, alcance };
    const longe = alcance + L.passoDaNeblina;
    for (const { malha, caixa: { min, max } } of this.malhas) {
      malha.visible = Math.hypot(Math.max(0, min.x - x, x - max.x), Math.max(0, min.z - z, z - max.z)) < longe;
    }
    for (const malha of this.espalhadas) porPertoPrimeiro(malha, x, z, longe);
  }
}

/** Ordena as cópias para as de dentro do alcance ficarem no começo, e desenha só essas. */
function porPertoPrimeiro(malha: InstancedMesh, x: number, z: number, alcance: number): void {
  const total = malha.instanceMatrix.count;
  if (alcance === Infinity) {
    malha.count = total;
    return;
  }
  const [a, b] = [new Matrix4(), new Matrix4()];
  let dentro = 0;
  for (let i = 0; i < total; i++) {
    malha.getMatrixAt(i, a);
    if (Math.hypot(a.elements[12] - x, a.elements[14] - z) > alcance) continue;
    if (i !== dentro) {
      malha.getMatrixAt(dentro, b);
      malha.setMatrixAt(dentro, a);
      malha.setMatrixAt(i, b);
    }
    dentro++;
  }
  malha.count = dentro;
  malha.instanceMatrix.needsUpdate = true;
}
