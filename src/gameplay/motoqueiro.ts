import type RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { LOOP, QUEDA } from '../config/ajustes';
import { ATROPELO as A } from '../config/policia';
import { diferencaAngulo, suavizar } from '../core/matematica';
import { ModeloPersonagem, type Aparencia } from '../player/modelo';
import type { Pose } from '../player/personagem';
import { corCapacete } from '../vehicles/desenho-motos';
import { lugarParaLevantar } from '../vehicles/levantar';
import type { ModeloMoto } from '../vehicles/modelo-moto';
import type { Moto } from '../vehicles/moto';
import { Ragdoll, vooDaBatida } from '../vehicles/ragdoll';
import type { Solidos } from '../world/solidos';
import type { Batida } from './dano';

/** Moto que ficou sem dono na rua. O jogador pode pegar antes de ele voltar. */
export interface MotoSolta {
  moto: Moto;
  modelo: ModeloMoto;
  cor: string;
  /** Ainda está lá, sem ninguém em cima? */
  livre(): boolean;
  /** Tira a moto da rua: o dono subiu nela. */
  recolher(): void;
  /** Amassa pela batida que derrubou o dono. */
  amassar(b: Batida): void;
}

export const FARDA: Aparencia = {
  camisa: '#1b2f66', faixa: '#e9e23a', calca: '#14204a', perna: '#14204a', braco: '#1b2f66', tenis: '#17191c',
  bone: '#14204a', friso: '#e9e23a', capacete: '#f1f1ec',
};

interface Contexto {
  mundo: RAPIER.World;
  cena: Object3D;
  prepararMateriais: (o: Object3D) => void;
  solidos: Solidos;
}

/** Motoqueiro derrubado: voa, cai, levanta e volta para a moto. Se ela sumiu, chama a polícia. */
export class Motoqueiro {
  fase: 'caindo' | 'levantando' | 'andando' | 'ligando' = 'caindo';
  /** Segundos até completar a ligação (só civis). */
  ligacao: number;
  readonly modelo: ModeloPersonagem;
  private ragdoll: Ragdoll | null;
  private tempo = 0;
  private velocidade = 0;
  private lugar: Pose;

  constructor(
    private readonly c: Contexto,
    readonly solta: MotoSolta,
    readonly policial: boolean,
    readonly camisa: string,
    /** Velocidade com que é jogado (m/s). */
    v: { x: number; z: number },
    /** Força da batida (m/s): decide a altura do voo. */
    batida = Math.hypot(v.x, v.z),
  ) {
    const { moto, modelo: modeloMoto } = solta;
    this.lugar = { ...moto.posicao };
    this.ligacao = policial ? 0 : A.ligar;
    this.modelo = new ModeloPersonagem(policial ? FARDA : { camisa, perna: '#29384f', capacete: corCapacete(camisa) });
    this.modelo.usarCapacete(true);
    c.prepararMateriais(this.modelo.raiz);
    // Nasce sentado na moto, na pose exata, e só então se solta.
    modeloMoto.atualizar(moto.posicao);
    modeloMoto.assento.add(this.modelo.raiz);
    const { mao, pedaleira, assento } = modeloMoto.apoios;
    this.modelo.posarNaMoto({ assento, mao: (lado) => mao(lado), pe: pedaleira, emPe: 0, maoSolta: 0, grau: 0 });
    c.cena.attach(this.modelo.raiz);
    const forca = Math.hypot(v.x, v.z);
    const n = forca || 1;
    this.ragdoll = new Ragdoll(
      c.mundo, this.modelo, { x: v.x, y: vooDaBatida(batida).cima, z: v.z }, { x: v.z / n, y: 0, z: -v.x / n },
    );
    moto.arremessar({ x: v.x * 0.7, z: v.z * 0.7 });
  }

  get posicao(): { x: number; z: number } {
    return this.ragdoll?.centro(1) ?? this.lugar;
  }

  /** Antes de `mundo.step()`. Avisa quando ele termina de ligar ou alcança a moto. */
  passo(dt: number, jogador: { x: number; z: number }): 'ligou' | 'remontou' | null {
    this.tempo += dt;
    if (this.fase === 'caindo') {
      const parou = this.tempo > QUEDA.duracaoMinima && (this.ragdoll?.medir().maisRapido ?? 0) < QUEDA.parou;
      if (parou || this.tempo > QUEDA.duracao) this.levantar();
      return null;
    }
    if (this.fase === 'levantando') {
      if (this.tempo < QUEDA.levantar) return null;
      this.modelo.reiniciarPose();
      this.fase = 'andando';
    }
    const { moto } = this.solta;
    const livre = this.solta.livre();
    const dx = moto.posicao.x - this.lugar.x;
    const dz = moto.posicao.z - this.lugar.z;
    const d = Math.hypot(dx, dz);
    const busca = livre && d < 40;
    this.fase = busca && d > 1.2 ? 'andando' : 'ligando';
    const anda = this.fase === 'andando';
    this.velocidade += ((anda ? A.andar : 0) - this.velocidade) * suavizar(7, dt);
    const alvo = anda ? Math.atan2(dx, dz) : Math.atan2(jogador.x - this.lugar.x, jogador.z - this.lugar.z);
    this.lugar.angulo += diferencaAngulo(this.lugar.angulo, alvo) * suavizar(7, dt);
    this.lugar.x += Math.sin(this.lugar.angulo) * this.velocidade * dt;
    this.lugar.z += Math.cos(this.lugar.angulo) * this.velocidade * dt;
    this.c.solidos.empurrar(this.lugar, 0.35);
    if (this.ligacao > 0 && (this.ligacao -= dt) <= 0) return 'ligou';
    // O civil termina a ligação antes de ir embora.
    return busca && d <= 1.2 && this.ligacao <= 0 && this.velocidade < 1.2 ? 'remontou' : null;
  }

  /** Depois de `mundo.step()`. */
  registrar(): void {
    this.ragdoll?.registrar();
  }

  desenhar(alfa: number, dt: number, animar: boolean, altura: (x: number, z: number) => number): void {
    if (this.ragdoll) {
      this.ragdoll.aplicar(alfa);
      return;
    }
    if (this.fase === 'levantando') {
      if (animar) this.modelo.levantar(Math.min(1, (this.tempo + alfa * LOOP.passo) / QUEDA.levantar));
      return;
    }
    const { raiz } = this.modelo;
    raiz.position.set(this.lugar.x, altura(this.lugar.x, this.lugar.z), this.lugar.z);
    raiz.rotation.set(0, this.lugar.angulo, 0);
    if (!animar) return;
    this.modelo.animar(this.velocidade, true, dt);
    if (this.fase === 'ligando' && this.velocidade < 0.3) this.modelo.telefonar();
  }

  remover(): void {
    this.ragdoll?.remover();
    this.ragdoll = null;
    this.c.cena.remove(this.modelo.raiz);
    this.modelo.descartar();
  }

  private levantar(): void {
    if (!this.ragdoll) return;
    this.ragdoll.aplicar(1);
    const centro = this.ragdoll.centro(1);
    const { deCostas, angulo, recuo } = this.modelo.deitado();
    this.lugar = lugarParaLevantar(this.c.mundo, centro, angulo, recuo, []) ?? { ...centro, y: this.solta.moto.posicao.y, angulo };
    this.modelo.comecarLevantar(deCostas, this.lugar);
    this.ragdoll.remover();
    this.ragdoll = null;
    this.fase = 'levantando';
    this.tempo = 0;
  }
}
