import { Group, type Object3D } from 'three';
import { CARREGAMENTO } from '../config/cidade';
import { LARGURA_QUADRA, type Quadra } from './cidade-dados';
import { congelar, descartar, type Nivel } from './nivel';

export interface Raios {
  raioPerto: number;
  raioLonge: number;
}

/** Distância de um ponto até a beirada da quadra (0 se estiver dentro). */
export function distanciaQuadra(q: Pick<Quadra, 'x' | 'z'>, x: number, z: number): number {
  const m = LARGURA_QUADRA / 2;
  return Math.hypot(Math.max(0, Math.abs(x - q.x) - m), Math.max(0, Math.abs(z - q.z) - m));
}

/** Decide o nível de detalhe. Para piorar o nível atual, exige passar um pouco do limite. */
export function escolherNivel(distancia: number, atual: Nivel | null, r: Raios): Nivel | null {
  const folga = CARREGAMENTO.folga;
  if (distancia <= r.raioPerto + (atual === 'perto' ? folga : 0)) return 'perto';
  if (distancia <= r.raioLonge + (atual !== null ? folga : 0)) return 'longe';
  return null;
}

/** Uma quadra é construída em partes, uma por quadro, para o jogo não engasgar. */
export type Parte = () => Object3D;

interface Vaga {
  quadra: Quadra;
  mostrando: Nivel | null;
  prontos: Map<Nivel, Object3D>;
  obra: { nivel: Nivel; grupo: Group; faltam: Parte[]; fim: Iterator<void> | null } | null;
}

/** Mantém na cena só as quadras próximas, com mais detalhe perto do jogador. */
export class CarregadorQuadras {
  readonly grupo = new Group();
  private readonly vagas: Vaga[];

  constructor(
    quadras: readonly Quadra[],
    /** Lista as partes do desenho de uma quadra, com coordenadas relativas ao centro dela. */
    private readonly planejar: (quadra: Quadra, nivel: Nivel) => readonly Parte[],
    /** Último passo da obra, com todas as partes no grupo. Cada pedaço conta como uma parte. */
    private readonly acabar?: (grupo: Group) => Iterator<void>,
  ) {
    // As quadras não se mexem: cada uma é congelada ao ficar pronta.
    congelar(this.grupo);
    this.vagas = quadras.map((quadra) => ({ quadra, mostrando: null, prontos: new Map(), obra: null }));
  }

  /**
   * Troca níveis e constrói no máximo `limite` partes por chamada, da quadra mais próxima para a
   * mais distante. Depois da primeira, só começa outra parte se ainda couber no `orcamento` (ms).
   * Devolve quantas quadras ainda faltam.
   */
  atualizar(x: number, z: number, raios: Raios, limite = 1, orcamento = Infinity): number {
    const fila: { vaga: Vaga; nivel: Nivel; distancia: number }[] = [];
    for (const vaga of this.vagas) {
      const distancia = distanciaQuadra(vaga.quadra, x, z);
      const nivel = escolherNivel(distancia, vaga.mostrando, raios);
      // Mudou de ideia no meio da obra (o jogador voltou): joga fora.
      if (vaga.obra && (vaga.obra.nivel !== nivel || vaga.prontos.has(nivel))) {
        descartar(vaga.obra.grupo);
        vaga.obra = null;
      }
      if (nivel === null) {
        this.mostrar(vaga, null);
        for (const n of [...vaga.prontos.keys()]) this.apagar(vaga, n);
        continue;
      }
      if (vaga.prontos.has(nivel)) this.mostrar(vaga, nivel);
      else fila.push({ vaga, nivel, distancia });
      if (nivel === 'longe' && distancia > raios.raioPerto + CARREGAMENTO.guardarAlem) this.apagar(vaga, 'perto');
    }
    // Quem não tem nada desenhado vem antes de quem só vai melhorar.
    fila.sort((a, b) => Number(a.vaga.mostrando !== null) - Number(b.vaga.mostrando !== null) || a.distancia - b.distancia);
    const inicio = performance.now();
    let feitas = 0;
    const cabeMais = (): boolean => feitas < limite && (feitas === 0 || performance.now() - inicio < orcamento);
    let terminadas = 0;
    for (const { vaga, nivel } of fila) {
      if (!cabeMais()) break;
      vaga.obra ??= { nivel, grupo: new Group(), faltam: [...this.planejar(vaga.quadra, nivel)], fim: null };
      const { grupo, faltam } = vaga.obra;
      while (faltam.length > 0 && cabeMais()) {
        grupo.add(faltam.shift()!());
        feitas++;
      }
      if (faltam.length > 0) break;
      if (this.acabar) {
        vaga.obra.fim ??= this.acabar(grupo);
        let acabou = false;
        while (!acabou && cabeMais()) {
          acabou = vaga.obra.fim.next().done === true;
          feitas++;
        }
        if (!acabou) break;
      }
      grupo.position.set(vaga.quadra.x, 0, vaga.quadra.z);
      grupo.visible = false;
      vaga.obra = null;
      vaga.prontos.set(nivel, grupo);
      this.grupo.add(grupo);
      congelar(grupo);
      this.mostrar(vaga, nivel);
      terminadas++;
    }
    return fila.length - terminadas;
  }

  /** Quantas quadras estão visíveis em cada nível. */
  contar(): Record<Nivel, number> {
    const n = { perto: 0, longe: 0 };
    for (const v of this.vagas) if (v.mostrando) n[v.mostrando]++;
    return n;
  }

  private mostrar(vaga: Vaga, nivel: Nivel | null): void {
    if (vaga.mostrando === nivel) return;
    vaga.mostrando = nivel;
    for (const [n, objeto] of vaga.prontos) objeto.visible = n === nivel;
  }

  private apagar(vaga: Vaga, nivel: Nivel): void {
    const objeto = vaga.prontos.get(nivel);
    if (!objeto || vaga.mostrando === nivel) return;
    this.grupo.remove(objeto);
    descartar(objeto);
    vaga.prontos.delete(nivel);
  }
}
