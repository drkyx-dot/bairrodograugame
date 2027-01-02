import type RAPIER from '@dimforge/rapier3d-compat';
import { Group, type Object3D } from 'three';
import { BLITZ as B } from '../config/blitz';
import { CIDADE as C } from '../config/cidade';
import { diferencaAngulo, suavizar } from '../core/matematica';
import type { ModeloPersonagem } from '../player/modelo';
import type { Ponto2 } from '../world/trafego';
import { Cones, type ReservaDePoliciais } from './bloqueio';
import { Abordagem } from './revista';

/** Lugar de uma blitz da lista, no meio do quarteirão. */
export function lugarDaBlitz(i: number): Ponto2 {
  const l = B.lugares[i % B.lugares.length]!;
  const [rua, meio] = [l.rua * C.passo, (l.quarteirao + 0.5) * C.passo];
  return l.eixo === 'z' ? { x: rua, z: meio, angulo: 0 } : { x: meio, z: rua, angulo: Math.PI / 2 };
}

interface Guarda {
  modelo: ModeloPersonagem;
  /** Posto dele: `lado` atravessa a rua, `ao` segue por ela. */
  posto: { lado: number; ao: number };
  lado: number;
  ao: number;
  angulo: number;
  v: number;
}

interface Passando { x: number; z: number; angulo: number; velocidade: number; modo: 'pe' | 'moto' | 'carro'; larg: number }

/** Uma blitz montada: duas viaturas encostadas, cones no meio, cavaletes e um guarda de cada lado. O trânsito continua passando. */
export class Blitz {
  readonly abordagem = new Abordagem();
  /** Somem quando elas saem atrás de quem fugiu. */
  viaturas: Ponto2[];
  private readonly grupo = new Group();
  private readonly cones: Cones;
  private readonly guardas: Guarda[];
  private t = 0;
  /** Tempo desde que o jogador parou; null se ninguém está sendo revistado. */
  private vindo: number | null = null;

  constructor(
    private readonly mundo: RAPIER.World, private readonly cena: Object3D, prepararMateriais: (o: Object3D) => void,
    readonly lugar: Ponto2, private corpos: RAPIER.RigidBody[], private readonly reserva: ReservaDePoliciais,
  ) {
    this.viaturas = Blitz.posicoes(lugar);
    this.cones = new Cones(mundo, this.grupo);
    for (const ao of [-10, -7, -4, 4, 7, 10]) {
      const p = this.em(0, ao);
      this.cones.por(p.x, p.z, 'cone');
    }
    for (const s of [-1, 1]) {
      const p = this.em(s * 5.1, s * -10.6);
      this.cones.por(p.x, p.z, 'cavalete', lugar.angulo);
    }
    // Quem vai para +ao anda pelo lado -lado: o guarda de cada mão fica na beira dela.
    this.guardas = [-1, 1].map((s) => {
      const modelo = reserva.pegar();
      modelo.reiniciarPose();
      this.grupo.add(modelo.raiz);
      return { modelo, posto: { lado: s * 4.9, ao: 0 }, lado: s * 4.9, ao: 0, angulo: lugar.angulo + (s < 0 ? Math.PI : 0), v: 0 };
    });
    prepararMateriais(this.grupo);
    cena.add(this.grupo);
  }

  static posicoes(l: Ponto2): Ponto2[] {
    return [-1, 1].map((s) => {
      const [lado, ao] = [s * 4.95, s * -6.2];
      return {
        x: l.x + Math.cos(l.angulo) * lado + Math.sin(l.angulo) * ao, z: l.z - Math.sin(l.angulo) * lado + Math.cos(l.angulo) * ao,
        angulo: l.angulo + (s < 0 ? 0 : Math.PI),
      };
    });
  }

  private em(lado: number, ao: number): { x: number; z: number } {
    const { x, z, angulo } = this.lugar;
    return { x: x + Math.cos(angulo) * lado + Math.sin(angulo) * ao, z: z - Math.sin(angulo) * lado + Math.cos(angulo) * ao };
  }

  local(p: { x: number; z: number }): { lado: number; ao: number } {
    const [s, k] = [Math.sin(this.lugar.angulo), Math.cos(this.lugar.angulo)];
    const [dx, dz] = [p.x - this.lugar.x, p.z - this.lugar.z];
    return { lado: dx * k - dz * s, ao: dx * s + dz * k };
  }

  /** O guarda da mão em que o jogador vem. */
  private get daVez(): Guarda {
    return this.guardas[this.abordagem.sentido > 0 ? 0 : 1]!;
  }

  /** `revistar`: o guarda chegou ao lado dele, e a conversa pode começar. */
  passo(dt: number, j: Passando, procurado: boolean): 'mandou' | 'parou' | 'fugiu' | 'revistar' | null {
    this.t += dt;
    this.cones.passo(j, j.modo === 'carro' ? 1.9 : 0.9);
    const eu = this.local(j);
    const rumo = j.velocidade * Math.cos(j.angulo - this.lugar.angulo);
    let evento: ReturnType<Blitz['passo']> = this.abordagem.passo({ ...eu, rumo, velocidade: j.velocidade, dirigindo: j.modo !== 'pe', procurado }, C.meiaRua, dt);
    if (evento === 'parou') this.vindo = 0;
    for (const g of this.guardas) {
      let alvo = { ...g.posto };
      let olhar = this.lugar.angulo + (g.posto.lado < 0 ? Math.PI : 0);
      if (this.vindo !== null && g === this.daVez) {
        // Para do lado de fora da rua, perto da mão dele.
        alvo = { lado: eu.lado + Math.sign(g.posto.lado) * (j.larg / 2 + 0.75), ao: eu.ao + 0.25 * this.abordagem.sentido };
      } else if (j.modo !== 'pe' && j.velocidade > 4 && Math.abs(eu.ao - g.ao) < 5 + j.velocidade * 0.6 && Math.abs(eu.lado - g.lado) < 1.9) {
        // Veio por cima dele: pula para a calçada.
        alvo.lado = Math.sign(g.posto.lado) * 8.3;
      }
      const [dl, da] = [alvo.lado - g.lado, alvo.ao - g.ao];
      const d = Math.hypot(dl, da);
      const anda = Math.min(d, (Math.abs(alvo.lado) > 8 ? 6.5 : B.anda) * dt);
      if (d > 0.02) {
        g.lado += (dl / d) * anda;
        g.ao += (da / d) * anda;
      }
      g.v = anda / dt;
      if (g.v > 0.3) olhar = this.lugar.angulo + Math.atan2(dl, da);
      else if (this.abordagem.fase === 'mandando' || this.vindo !== null) {
        const p = this.em(g.lado, g.ao);
        if (g === this.daVez) olhar = Math.atan2(j.x - p.x, j.z - p.z);
      }
      g.angulo += diferencaAngulo(g.angulo, olhar) * suavizar(9, dt);
      if (this.vindo !== null && g === this.daVez) {
        this.vindo += dt;
        if (d < 0.15 || this.vindo > B.chega) evento ??= 'revistar';
      }
    }
    return evento;
  }

  liberar(): void {
    this.vindo = null;
    this.abordagem.liberar();
  }

  /** As viaturas saem atrás de quem fugiu: devolve onde elas estavam. */
  partir(): Ponto2[] {
    const de = this.viaturas;
    this.viaturas = [];
    for (const c of this.corpos) this.mundo.removeRigidBody(c);
    this.corpos = [];
    return de;
  }

  desenhar(dt: number, animar: boolean): void {
    this.cones.desenhar();
    for (const g of this.guardas) {
      const p = this.em(g.lado, g.ao);
      g.modelo.raiz.position.set(p.x, Math.abs(g.lado) > C.meiaRua ? C.calcada : 0, p.z);
      g.modelo.raiz.rotation.y = g.angulo;
      const revista = this.vindo !== null && g === this.daVez;
      // Durante a conversa o jogo está parado, mas quem fala gesticula.
      if (!animar && !revista) continue;
      if (!animar) this.t += dt;
      g.modelo.animar(animar ? g.v : 0, true, dt);
      if (revista && g.v < 0.3) g.modelo.gesto(Math.sin(this.t * 0.9) > -0.2 ? 'falar' : 'ouvir', this.t);
      else if (this.abordagem.fase === 'mandando' && g === this.daVez) g.modelo.mandarParar(this.t);
      g.modelo.viverRosto(dt);
    }
  }

  remover(): void {
    this.partir();
    this.cones.remover();
    for (const g of this.guardas) this.reserva.devolver(g.modelo);
    this.cena.remove(this.grupo);
  }
}
