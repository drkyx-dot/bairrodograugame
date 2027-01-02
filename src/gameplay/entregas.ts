import { CIDADE as C } from '../config/cidade';
import { ENTREGA as E } from '../config/economia';
import type { Planta } from '../world/cidade-dados';

export interface PontoEntrega {
  x: number;
  z: number;
  /** Virado para a rua. */
  angulo: number;
}

type Aqui = Pick<PontoEntrega, 'x' | 'z'>;

export type EventoEntrega =
  | { tipo: 'pegou' }
  | { tipo: 'entregou'; valor: number; gorjeta: number }
  | { tipo: 'atrasou' };

export const pelasRuas = (a: Aqui, b: Aqui): number => Math.abs(a.x - b.x) + Math.abs(a.z - b.z);

/** A calçada bem em frente à porta de cada casa e comércio (casa com toldo). */
export function pontosDeRua(planta: Planta): { ponto: PontoEntrega; comercio: boolean }[] {
  // Prédio da orla também recebe entrega e pede corrida, na portaria.
  const predios = planta.quadras.flatMap((q) => q.predios ?? []).map((p) => ({ ...p, toldo: null }));
  return [...planta.quadras.flatMap((q) => q.casas), ...predios].map((c) => {
    const meio = (v: number, dir: number): number => {
      const rua = (dir > 0 ? Math.ceil(v / C.passo) : Math.floor(v / C.passo)) * C.passo;
      return rua - dir * (C.meiaRua + 1);
    };
    const dx = Math.round(Math.sin(c.giro));
    const dz = Math.round(Math.cos(c.giro));
    return { ponto: { x: dx ? meio(c.x, dx) : c.x, z: dz ? meio(c.z, dz) : c.z, angulo: c.giro }, comercio: Boolean(c.toldo) };
  });
}

/** Entregas: busca no comércio (casa com toldo), leva a uma casa, com prazo. */
export class Entregas {
  /** Só há pedidos depois que o jogador pede, no celular. */
  ativa = false;
  levando = false;
  tempo = 0;
  pagamento = 0;
  destino: PontoEntrega;
  private readonly comercios: PontoEntrega[];
  private readonly casas: PontoEntrega[];

  constructor(planta: Planta, inicio: Aqui, private readonly sorteio: () => number) {
    const pontos = pontosDeRua(planta);
    this.comercios = pontos.filter((p) => p.comercio).map((p) => p.ponto);
    this.casas = pontos.filter((p) => !p.comercio).map((p) => p.ponto);
    this.destino = this.sortear(this.comercios, inicio);
  }

  passo(dt: number, eu: Aqui): EventoEntrega | null {
    if (!this.ativa) return null;
    if (this.levando) this.tempo -= dt;
    if (Math.hypot(eu.x - this.destino.x, eu.z - this.destino.z) < E.alcance) {
      if (!this.levando) {
        const de = this.destino;
        this.destino = this.sortear(this.casas, de);
        const d = pelasRuas(de, this.destino);
        this.tempo = d / E.velocidade + E.folga;
        this.pagamento = Math.floor(E.fixo + d * E.porMetro);
        this.levando = true;
        return { tipo: 'pegou' };
      }
      const gorjeta = Math.floor(this.tempo * E.gorjeta);
      const evento = { tipo: 'entregou', valor: this.pagamento + gorjeta, gorjeta } as const;
      this.novoPedido(eu);
      return evento;
    }
    if (!this.levando || this.tempo > 0) return null;
    this.novoPedido(eu);
    return { tipo: 'atrasou' };
  }

  /** Começa ou para de receber pedidos. */
  ligar(sim: boolean, eu: Aqui): void {
    this.ativa = sim;
    this.novoPedido(eu);
  }

  /** Caiu com o pedido: ele amassa e vale menos. `parte`: com baú, só uma parte do estrago. Devolve true se estava levando algo. */
  amassar(parte = 1): boolean {
    if (this.levando) this.pagamento = Math.floor(this.pagamento * (1 - E.estrago * parte));
    return this.levando;
  }

  private novoPedido(eu: Aqui): void {
    this.levando = false;
    this.tempo = this.pagamento = 0;
    this.destino = this.sortear(this.comercios, eu);
  }

  private sortear(lista: readonly PontoEntrega[], de: Aqui): PontoEntrega {
    const boas = lista.filter((p) => pelasRuas(p, de) > E.minima && pelasRuas(p, de) < E.maxima);
    const opcoes = boas.length ? boas : lista;
    const escolhida = opcoes[Math.floor(this.sorteio() * opcoes.length)];
    if (!escolhida) throw new Error('O bairro não tem casas para entregar.');
    return escolhida;
  }
}
