import RAPIER from '@dimforge/rapier3d-compat';
import { ConeGeometry, BoxGeometry, Group, Mesh, type BufferGeometry, type Object3D } from 'three';
import { TIPO_VIATURA } from '../config/carros';
import { CIDADE as C } from '../config/cidade';
import { BLOQUEIO as B } from '../config/policia';
import { GRUPO_BONECO } from '../core/fisica';
import { ModeloPersonagem } from '../player/modelo';
import { MATERIAL_CORES, Montagem } from '../world/natureza';
import { compartilhar } from '../world/nivel';
import type { Solidos } from '../world/solidos';
import type { Ponto2 } from '../world/trafego';
import { FARDA } from './motoqueiro';

/** Escolhe o meio de um quarteirão à frente de quem foge, longe da vista. Null se nenhum serve. */
export function lugarDoBloqueio(
  j: { x: number; z: number; angulo: number; velocidade: number }, ocupados: readonly { x: number; z: number }[], solidos: Solidos,
): Ponto2 | null {
  let melhor: (Ponto2 & { custo: number }) | null = null;
  for (let a = 0; a <= C.quadras; a++) {
    for (let b = 0; b < C.quadras; b++) {
      const rua = a * C.passo;
      const meio = (b + 0.5) * C.passo;
      for (const p of [{ x: rua, z: meio, angulo: 0 }, { x: meio, z: rua, angulo: Math.PI / 2 }]) {
        const dx = p.x - j.x;
        const dz = p.z - j.z;
        const d = Math.hypot(dx, dz);
        if (d < B.minimo || d > B.maximo) continue;
        // 1 = bem à frente. Parado, qualquer lado serve.
        const frente = j.velocidade > 3 ? (dx * Math.sin(j.angulo) + dz * Math.cos(j.angulo)) / d : 0.5;
        if (frente < 0.3 || ocupados.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < 50)) continue;
        // De longe pode aparecer na mesma rua; de perto, só escondido.
        if (d < 110 && solidos.linhaLivre(p.x, p.z, j.x, j.z, true)) continue;
        const custo = d - frente * 60;
        if (custo < (melhor?.custo ?? Infinity)) melhor = { ...p, custo };
      }
    }
  }
  return melhor && { x: melhor.x, z: melhor.z, angulo: melhor.angulo };
}

let cone: BufferGeometry | null = null;
let cavalete: BufferGeometry | null = null;
export function geometrias(): { cone: BufferGeometry; cavalete: BufferGeometry } {
  cone ??= compartilhar(
    new Montagem().por(new BoxGeometry(0.36, 0.04, 0.36), '#2b2f33', 0, 0.02, 0).por(new ConeGeometry(0.15, 0.62, 10), '#f26a1b', 0, 0.34, 0)
      .por(new ConeGeometry(0.108, 0.16, 10, 1, true), '#fff8ec', 0, 0.39, 0).montar(),
  );
  if (!cavalete) {
    const m = new Montagem();
    for (let i = 0; i < 6; i++) {
      for (const y of [0.62, 0.95]) m.por(new BoxGeometry(0.34, 0.18, 0.04), (i + (y > 0.8 ? 1 : 0)) % 2 ? '#fff8ec' : '#e5322d', -0.85 + i * 0.34, y, 0);
    }
    for (const s of [-0.8, 0.8]) for (const z of [-0.25, 0.25]) m.cano('#4f5a60', [s, 0, z], [s, 1.05, 0], 0.022);
    cavalete = compartilhar(m.montar());
  }
  return { cone, cavalete };
}

/** Cones e cavaletes de verdade: quem passa por cima joga longe. */
export class Cones {
  private readonly lista: { corpo: RAPIER.RigidBody; malha: Mesh }[] = [];

  constructor(private readonly mundo: RAPIER.World, private readonly grupo: Group) {}

  por(x: number, z: number, tipo: 'cone' | 'cavalete', angulo = 0): void {
    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, 0.02, z).setAngularDamping(1)
      .setRotation({ x: 0, y: Math.sin(angulo / 2), z: 0, w: Math.cos(angulo / 2) });
    const corpo = this.mundo.createRigidBody(desc);
    const forma = tipo === 'cone'
      ? RAPIER.ColliderDesc.cylinder(0.3, 0.17).setTranslation(0, 0.3, 0).setDensity(40)
      : RAPIER.ColliderDesc.cuboid(1, 0.52, 0.25).setTranslation(0, 0.52, 0).setDensity(30);
    this.mundo.createCollider(forma.setFriction(0.8).setCollisionGroups(GRUPO_BONECO), corpo);
    const malha = new Mesh(geometrias()[tipo], MATERIAL_CORES);
    malha.castShadow = true;
    this.grupo.add(malha);
    this.lista.push({ corpo, malha });
  }

  passo(j: { x: number; z: number; angulo: number; velocidade: number }, raio: number): void {
    for (const { corpo } of this.lista) {
      const p = corpo.translation();
      const d = Math.hypot(p.x - j.x, p.z - j.z) || 1;
      if (d > raio || j.velocidade < 1.5 || Math.hypot(corpo.linvel().x, corpo.linvel().z) > j.velocidade * 0.6) continue;
      const v = j.velocidade * 1.1;
      corpo.setLinvel({ x: Math.sin(j.angulo) * v + ((p.x - j.x) / d) * 2, y: 2 + v * 0.15, z: Math.cos(j.angulo) * v + ((p.z - j.z) / d) * 2 }, true);
      corpo.setAngvel({ x: Math.cos(j.angulo) * 7, y: 2, z: -Math.sin(j.angulo) * 7 }, true);
    }
  }

  desenhar(): void {
    for (const { corpo, malha } of this.lista) {
      const p = corpo.translation();
      const r = corpo.rotation();
      malha.position.set(p.x, p.y, p.z);
      malha.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  remover(): void {
    for (const c of this.lista) {
      this.mundo.removeRigidBody(c.corpo);
      c.malha.removeFromParent();
    }
    this.lista.length = 0;
  }
}

/** Policiais dos bloqueios. Montar um boneco demora, então são feitos no carregamento e reaproveitados. */
export class ReservaDePoliciais {
  private readonly livres: ModeloPersonagem[] = [];

  constructor(private readonly prepararMateriais: (o: Object3D) => void, quantos: number) {
    geometrias();
    for (let k = 0; k < quantos; k++) this.livres.push(this.montar());
  }

  pegar(): ModeloPersonagem {
    return this.livres.pop() ?? this.montar();
  }

  devolver(modelo: ModeloPersonagem): void {
    modelo.raiz.removeFromParent();
    this.livres.push(modelo);
  }

  private montar(): ModeloPersonagem {
    const modelo = new ModeloPersonagem(FARDA);
    this.prepararMateriais(modelo.raiz);
    return modelo;
  }
}

/** Duas viaturas atravessadas na rua, cones que voam, cavaletes e dois policiais mandando parar. */
export class Bloqueio {
  idade = 0;
  readonly viaturas: readonly Ponto2[];
  private readonly grupo = new Group();
  /** `lado`: distância ao meio da rua; ele se afasta de quem vem para cima. */
  private readonly policiais: { modelo: ModeloPersonagem; lado: number; ao: number; alvo: number; v: number }[] = [];
  private readonly cones: Cones;

  constructor(
    private readonly mundo: RAPIER.World,
    private readonly cena: Object3D,
    prepararMateriais: (o: Object3D) => void,
    readonly lugar: Ponto2,
    /** Um por viatura, na mesma ordem. */
    readonly corpos: RAPIER.RigidBody[],
    private readonly reserva: ReservaDePoliciais,
  ) {
    this.viaturas = Bloqueio.posicoes(lugar);
    this.cones = new Cones(mundo, this.grupo);
    const s = Math.sin(lugar.angulo);
    const k = Math.cos(lugar.angulo);
    /** `lado` atravessa a rua, `ao` segue por ela. */
    const em = (lado: number, ao: number): { x: number; z: number } => ({ x: lugar.x + k * lado + s * ao, z: lugar.z - s * lado + k * ao });
    for (const sentido of [-1, 1]) {
      for (let i = 0; i < B.cones / 2; i++) {
        const p = em(-3.6 + i * 3.6, sentido * 7.5);
        this.cones.por(p.x, p.z, 'cone');
      }
      const c = em(sentido * 4.6, sentido * 4.2);
      this.cones.por(c.x, c.z, 'cavalete', lugar.angulo);
      const modelo = reserva.pegar();
      modelo.raiz.rotation.y = lugar.angulo + (sentido > 0 ? 0 : Math.PI);
      this.policiais.push({ modelo, lado: sentido * 7.1, ao: sentido * 2.6, alvo: 7.1, v: 0 });
      this.grupo.add(modelo.raiz);
    }
    prepararMateriais(this.grupo);
    cena.add(this.grupo);
  }

  static posicoes(l: Ponto2): Ponto2[] {
    return [-1, 1].map((s) => ({
      x: l.x + Math.cos(l.angulo) * 2.75 * s + Math.sin(l.angulo) * 0.7 * s,
      z: l.z - Math.sin(l.angulo) * 2.75 * s + Math.cos(l.angulo) * 0.7 * s,
      angulo: l.angulo + Math.PI / 2 + 0.16 * s,
    }));
  }

  static readonly tipo = TIPO_VIATURA;

  /** Quem passa por cima de um cone joga ele longe. */
  passo(dt: number, j: { x: number; z: number; angulo: number; velocidade: number }, raio: number): void {
    this.idade += dt;
    this.desviar(j, dt);
    this.cones.passo(j, raio);
  }

  /** Quem está na calçada pula para o lado livre quando alguém vem rápido. */
  private desviar(j: { x: number; z: number; velocidade: number }, dt: number): void {
    const { x, z, angulo } = this.lugar;
    const s = Math.sin(angulo);
    const k = Math.cos(angulo);
    const meuLado = (j.x - x) * k - (j.z - z) * s;
    const meuAo = (j.x - x) * s + (j.z - z) * k;
    for (const p of this.policiais) {
      const sinal = Math.sign(p.lado);
      const perigo = j.velocidade > 2 && Math.abs(meuAo - p.ao) < 4 + j.velocidade * 0.7 && Math.abs(meuLado - p.lado) < 1.6;
      if (perigo) p.alvo = meuLado * sinal > 7.4 ? 5.7 : 9.1;
      const antes = p.lado;
      const falta = p.alvo * sinal - p.lado;
      p.lado += Math.sign(falta) * Math.min(Math.abs(falta), 6 * dt);
      p.v = Math.abs(p.lado - antes) / dt;
    }
  }

  desenhar(dt: number, animar: boolean): void {
    this.cones.desenhar();
    const { x, z, angulo } = this.lugar;
    for (const { modelo, lado, ao, v } of this.policiais) {
      const y = Math.abs(lado) > C.meiaRua ? C.calcada : 0;
      modelo.raiz.position.set(x + Math.cos(angulo) * lado + Math.sin(angulo) * ao, y, z - Math.sin(angulo) * lado + Math.cos(angulo) * ao);
      if (!animar) continue;
      modelo.animar(v, true, dt);
      modelo.mandarParar(this.idade);
    }
  }

  remover(): void {
    for (const c of this.corpos) this.mundo.removeRigidBody(c);
    this.cones.remover();
    for (const p of this.policiais) this.reserva.devolver(p.modelo);
    this.cena.remove(this.grupo);
  }
}
