import RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { CIDADE } from '../config/cidade';
import { MOTOS } from '../config/economia';
import { GARAGEM as G } from '../config/moradias';
import { GRUPO_VEICULO } from '../core/fisica';
import type { Progresso } from '../core/save';
import { ModeloMoto } from '../vehicles/modelo-moto';
import type { Lar } from '../world/cidade-dados';
import { visualDa } from './garagem';

/** Em que vaga fica cada moto guardada. Quem já tem vaga continua nela; a nova entra na primeira livre. */
export function arrumarVagas(antes: readonly (string | null)[], guardadas: readonly string[], vagas: number): (string | null)[] {
  const novas = Array.from({ length: vagas }, (_, i) => (antes[i] && guardadas.includes(antes[i]) ? antes[i] : null));
  for (const id of guardadas) {
    if (novas.includes(id)) continue;
    const livre = novas.indexOf(null);
    if (livre < 0) break; // prêmio além das vagas: continua dele, só não aparece
    novas[livre] = id;
  }
  return novas;
}

interface Parada {
  id: string;
  modelo: ModeloMoto;
  colisor: RAPIER.Collider;
}

/** As motos guardadas em casa: aparecem paradas nas vagas quando o jogador chega perto. */
export class GaragemVisivel {
  private lar: Lar | null = null;
  private lugares: (string | null)[] = [];
  private readonly paradas = new Map<number, Parada>();
  private espera = 0;

  constructor(private readonly mundo: RAPIER.World, private readonly cena: Object3D) {}

  /** `emUso`: onde está a moto do jogador; a vaga embaixo dela espera. */
  atualizar(lar: Lar | null, p: Progresso, eu: { x: number; z: number }, emUso: { x: number; z: number }, dt: number): void {
    if (lar !== this.lar) {
      this.esvaziar();
      this.lar = lar;
      this.lugares = [];
    }
    if (!lar) return;
    const d = Math.hypot(lar.espera.x - eu.x, lar.espera.z - eu.z);
    if (d > G.some) {
      this.esvaziar();
      return;
    }
    this.lugares = arrumarVagas(this.lugares, MOTOS.map((m) => m.id).filter((id) => id !== p.moto && p.garagem[id]), lar.vagas.length);
    for (const [i, parada] of this.paradas) if (this.lugares[i] !== parada.id) this.tirar(i);
    this.espera -= dt;
    if (d > G.aparece || this.espera > 0) return;
    for (const [i, id] of this.lugares.entries()) {
      const vaga = lar.vagas[i]!;
      if (!id || this.paradas.has(i) || Math.hypot(vaga.x - emUso.x, vaga.z - emUso.z) < 1.2) continue;
      // Uma por vez, para não travar.
      this.espera = G.entreMotos;
      this.por(i, id, p);
      return;
    }
  }

  /** A moto guardada ao alcance de quem está a pé. */
  perto(eu: { x: number; z: number }): { id: string; distancia: number } | null {
    let melhor: { id: string; distancia: number } | null = null;
    for (const [i, { id }] of this.paradas) {
      const vaga = this.lar!.vagas[i]!;
      const distancia = Math.hypot(vaga.x - eu.x, vaga.z - eu.z);
      if (distancia < G.usar && distancia < (melhor?.distancia ?? Infinity)) melhor = { id, distancia };
    }
    return melhor;
  }

  /** A escolhida sai e a que estava em uso fica na mesma vaga. */
  trocar(sai: string, entra: string): void {
    const i = this.lugares.indexOf(sai);
    if (i < 0) return;
    this.tirar(i);
    this.lugares[i] = entra;
    this.espera = 0;
  }

  get quantas(): number {
    return this.paradas.size;
  }

  private por(i: number, id: string, p: Progresso): void {
    const g = p.garagem[id]!;
    const modelo = new ModeloMoto(visualDa(id, g), null);
    modelo.aplicarDano(g.dano);
    const { x, z, angulo } = this.lar!.vagas[i]!;
    const y = CIDADE.calcada;
    modelo.atualizar({ x, y, z, angulo, th: 0, rolagem: -0.1, ladeira: 0, rodas: 0, guidao: 0, esterco: -0.4 });
    this.cena.add(modelo.raiz);
    const { larg, alt, comp } = G.corpo;
    const colisor = this.mundo.createCollider(
      RAPIER.ColliderDesc.cuboid(larg / 2, alt / 2, comp / 2).setTranslation(x, y + alt / 2, z)
        .setRotation({ x: 0, y: Math.sin(angulo / 2), z: 0, w: Math.cos(angulo / 2) }).setCollisionGroups(GRUPO_VEICULO),
    );
    this.paradas.set(i, { id, modelo, colisor });
  }

  private tirar(i: number): void {
    const parada = this.paradas.get(i);
    if (!parada) return;
    this.mundo.removeCollider(parada.colisor, false);
    parada.modelo.raiz.removeFromParent();
    parada.modelo.descartar();
    this.paradas.delete(i);
  }

  private esvaziar(): void {
    for (const i of [...this.paradas.keys()]) this.tirar(i);
  }
}
