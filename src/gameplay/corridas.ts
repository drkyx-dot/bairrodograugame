import { CORRIDA as K, PASSAGEIROS, type Passageiro } from '../config/corridas';
import type { Planta } from '../world/cidade-dados';
import { pelasRuas, pontosDeRua, type PontoEntrega } from './entregas';

export type EventoCorrida =
  | { tipo: 'embarcou'; quem: Passageiro }
  | { tipo: 'chegou'; quem: Passageiro; valor: number; nota: number; onde: PontoEntrega }
  | { tipo: 'desistiu'; quem: Passageiro };

export interface MotoristaCorrida {
  x: number;
  z: number;
  velocidade: number;
  modo: 'pe' | 'moto' | 'carro' | 'queda';
}

/** App de passageiros: busca alguém na calçada e leva até o destino. Sem tela. */
export class Corridas {
  /** Só há chamadas depois que o jogador fica disponível, no celular. */
  ativa = false;
  levando = false;
  passageiro: Passageiro = PASSAGEIROS[0]!;
  destino: PontoEntrega;
  /** Segundos que faltam; negativo é atraso. */
  tempo = 0;
  nota = 5;
  private pagamento = 0;
  private emocao = 0;
  private readonly pontos: PontoEntrega[];

  constructor(planta: Planta, private readonly sorteio: () => number, livre: (x: number, z: number) => boolean) {
    this.pontos = pontosDeRua(planta).map((p) => p.ponto).filter((p) => livre(p.x, p.z));
    this.destino = this.pontos[0]!;
  }

  ligar(sim: boolean, eu: { x: number; z: number }): void {
    this.ativa = sim;
    this.novaChamada(eu);
  }

  passo(dt: number, eu: MotoristaCorrida): EventoCorrida | null {
    if (!this.ativa) return null;
    const { passageiro: quem } = this;
    // Caiu ou largou o veículo no meio do caminho: o passageiro vai a pé.
    if (this.levando && (eu.modo === 'pe' || eu.modo === 'queda')) {
      this.novaChamada(eu);
      return { tipo: 'desistiu', quem };
    }
    if (this.levando) this.tempo -= dt;
    const d = Math.hypot(eu.x - this.destino.x, eu.z - this.destino.z);
    if (d > K.alcance || eu.velocidade > K.velParada || eu.modo === 'pe' || eu.modo === 'queda') return null;
    if (!this.levando) {
      const de = this.destino;
      this.destino = this.sortear(de, K.levarMinima, K.levarMaxima);
      const longe = pelasRuas(de, this.destino);
      this.tempo = longe / K.velocidade + K.folga;
      this.pagamento = K.fixo + longe * K.porMetro;
      this.levando = true;
      return { tipo: 'embarcou', quem };
    }
    const nota = this.notaAgora;
    const gorjeta = this.pagamento * K.gorjeta * ((nota - 1) / 4);
    const valor = Math.floor(this.pagamento + gorjeta + this.emocao);
    const onde = this.destino;
    this.novaChamada(eu);
    return { tipo: 'chegou', quem, valor, nota, onde };
  }

  /** Bateu com o passageiro a bordo. */
  bateu(): void {
    if (this.levando) this.nota -= K.notaBatida;
  }

  /** Pousou um grau com ele na garupa. Devolve a gorjeta ganha. */
  deuGrau(): number {
    if (!this.levando) return 0;
    this.emocao += K.emocao;
    return K.emocao;
  }

  get notaAgora(): number {
    const atraso = Math.max(0, -this.tempo) * K.notaPorAtraso;
    return Math.max(K.notaMinima, Math.round((this.nota - atraso) * 10) / 10);
  }

  private novaChamada(eu: { x: number; z: number }): void {
    const outros = PASSAGEIROS.filter((p) => p !== this.passageiro);
    this.passageiro = outros[Math.floor(this.sorteio() * outros.length)] ?? this.passageiro;
    this.levando = false;
    this.nota = 5;
    this.tempo = this.pagamento = this.emocao = 0;
    this.destino = this.sortear(eu, K.buscarMinima, K.buscarMaxima);
  }

  private sortear(de: { x: number; z: number }, minima: number, maxima: number): PontoEntrega {
    const boas = this.pontos.filter((p) => pelasRuas(p, de) > minima && pelasRuas(p, de) < maxima);
    const opcoes = boas.length ? boas : this.pontos;
    return opcoes[Math.floor(this.sorteio() * opcoes.length)]!;
  }
}
