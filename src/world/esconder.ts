import { InstancedMesh, Matrix4, Mesh, type BufferAttribute, type Object3D } from 'three';

/** Um pedaço de uma malha que junta várias coisas: de que vértice até qual vai cada uma. */
export interface PedacoDeMalha {
  chaves: readonly string[];
  inicio: number;
  quantos: number;
  /** Posições de antes de esconder. */
  guardado?: Float32Array;
}

/** Marca de quem é cada cópia de uma malha instanciada. Uma cópia pode ter dois donos: o fio some com qualquer dos postes. */
export function marcarDonos(malha: InstancedMesh, donos: readonly (readonly string[])[]): void {
  malha.userData['donos'] = donos;
}
export const donosDe = (malha: Object3D): readonly (readonly string[])[] | undefined => malha.userData['donos'];
/** O mesmo para uma malha comum, por faixa de vértices. */
export function marcarPedacos(malha: Mesh, pedacos: PedacoDeMalha[]): void {
  if (pedacos.length) malha.userData['pedacos'] = pedacos;
}

const NADA = new Matrix4().makeScale(0, 0, 0);

/**
 * Tira do desenho uma árvore, um poste ou um objeto que saiu do lugar, em todos os níveis de distância, sem refazer
 * as malhas em que ele foi juntado. Depois põe de volta igual.
 */
export class Ocultador {
  private readonly raizes: Object3D[] = [];
  private readonly fora = new Set<string>();
  /** Lugar de cada cópia escondida, por malha. */
  private readonly lugares = new WeakMap<InstancedMesh, Map<number, Matrix4>>();

  /** Avisa quem guarda a coisa de outro jeito, como a luz do poste. */
  aoMudar: ((chave: string, escondida: boolean) => void) | null = null;

  /** Onde procurar. */
  vigiar(raiz: Object3D): void {
    this.raizes.push(raiz);
  }

  esconder(chave: string): void {
    if (this.fora.has(chave)) return;
    this.fora.add(chave);
    for (const r of this.raizes) this.conferir(r, chave);
    this.aoMudar?.(chave, true);
  }

  mostrar(chave: string): void {
    if (!this.fora.delete(chave)) return;
    for (const r of this.raizes) this.conferir(r, chave);
    this.aoMudar?.(chave, false);
  }

  /** Quadra que acabou de ser montada: esconde nela o que já estava fora do lugar. */
  aplicar(grupo: Object3D): void {
    if (this.fora.size) this.conferir(grupo, null);
  }

  /** Cópia solta (não juntada) de uma coisa, para mexer nela. */
  achar(chave: string): { malha: InstancedMesh; indice: number } | null {
    for (const r of this.raizes) {
      let achado: { malha: InstancedMesh; indice: number } | null = null;
      r.traverseVisible((o) => {
        if (achado) return;
        const indice = donosDe(o)?.findIndex((d) => d.length === 1 && d[0] === chave) ?? -1;
        if (indice >= 0) achado = { malha: o as InstancedMesh, indice };
      });
      if (achado) return achado;
    }
    return null;
  }

  private conferir(raiz: Object3D, chave: string | null): void {
    raiz.traverse((o) => {
      const donos = donosDe(o);
      if (donos) {
        for (let i = 0; i < donos.length; i++) {
          if (chave === null || donos[i]!.includes(chave)) this.copia(o as InstancedMesh, i, donos[i]!.some((d) => this.fora.has(d)));
        }
      }
      const pedacos = o.userData['pedacos'] as PedacoDeMalha[] | undefined;
      if (pedacos) {
        for (const p of pedacos) {
          if (chave === null || p.chaves.includes(chave)) pedaco(o as Mesh, p, p.chaves.some((d) => this.fora.has(d)));
        }
      }
    });
  }

  private copia(malha: InstancedMesh, indice: number, esconder: boolean): void {
    let guardados = this.lugares.get(malha);
    if (!guardados) this.lugares.set(malha, (guardados = new Map()));
    const antes = guardados.get(indice);
    if (esconder === (antes !== undefined)) return;
    if (antes) {
      malha.setMatrixAt(indice, antes);
      guardados.delete(indice);
    } else {
      const m = new Matrix4();
      malha.getMatrixAt(indice, m);
      guardados.set(indice, m);
      malha.setMatrixAt(indice, NADA);
    }
    malha.instanceMatrix.needsUpdate = true;
  }
}

/** Junta todos os vértices do pedaço em um ponto só: os triângulos deixam de aparecer. */
function pedaco(malha: Mesh, p: PedacoDeMalha, esconder: boolean): void {
  if (esconder === (p.guardado !== undefined)) return;
  const pos = malha.geometry.getAttribute('position') as BufferAttribute;
  const de = p.inicio * 3;
  const ate = de + p.quantos * 3;
  if (p.guardado) {
    pos.array.set(p.guardado, de);
    delete p.guardado;
  } else {
    p.guardado = (pos.array as Float32Array).slice(de, ate);
    const [x, z] = [pos.array[de]!, pos.array[de + 2]!];
    for (let i = de; i < ate; i += 3) {
      pos.array[i] = x;
      pos.array[i + 1] = 0;
      pos.array[i + 2] = z;
    }
  }
  pos.addUpdateRange(de, ate - de);
  pos.needsUpdate = true;
}
