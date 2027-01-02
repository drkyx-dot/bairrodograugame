import RAPIER from '@dimforge/rapier3d-compat';
import { Euler, Quaternion, Vector3 } from 'three';
import { MOTO as M, QUEDA, type FichaMoto } from '../config/ajustes';
import { GRUPO_MOTO_CAIDA, GRUPO_VEICULO, moverComControlador, SEM_LEVES, SO_CENARIO } from '../core/fisica';
import { limitar, misturar, misturarAngulo, suavizar } from '../core/matematica';
import { EFEITO } from '../config/dano';
import { SEM_DESGASTE, type Batida, type Desgaste } from '../gameplay/dano';
import { frenteNoAr, grauInicial, moverGrau, type EstadoGrau, type EventoGrau } from '../gameplay/grau';
import type { Ponto, Pose } from '../player/personagem';
import { SUSPENSAO } from '../config/suspensao';
import { Suspensao } from './suspensao';
import { pilotar, SEM_COMANDO, type ComandoMoto, type EstadoPilotagem } from './pilotar';

export interface PoseMoto extends Pose {
  /** Ângulo do grau. */
  th: number;
  /** Inclinação lateral. */
  rolagem: number;
  /** Inclinação do chão, positiva subindo. */
  ladeira: number;
  /** Quanto as rodas já giraram (rad). */
  rodas: number;
  guidao: number;
  /** Quanto o guidão e a roda da frente estão virados (rad, positivo para a direita). */
  esterco: number;
  /** Quanto a roda da frente e a de trás entraram na suspensão (m); negativo, esticaram. */
  garfo?: number;
  balanca?: number;
  /** Moto caída: posição e giro livres no espaço, em vez dos ângulos acima. */
  solta?: { pos: Vector3; rot: Quaternion };
}

/** Onde e com que força a moto bateu. Além do lado, guarda em quem foi, para o outro amassar também. */
export interface GolpeNaMoto extends Batida {
  ponto: Ponto;
  /** Para onde foi empurrado quem levou a batida (no mundo, sem altura). */
  empurra: { x: number; z: number };
  quem: RAPIER.Collider | null;
}

export type EventoMoto = EventoGrau | { tipo: 'bateu'; perdidos: number };

const GRAUS = Math.PI / 180;
const CENTRO = M.altura / 2 + M.folgaColisao;
const PARA_BAIXO = { x: 0, y: -1, z: 0 };
/** Abaixo disto na vertical, a superfície batida é parede, não rampa. */
const NORMAL_PAREDE = 0.5;

/** Corpo físico da moto. Os pés da pose ficam no chão, no meio entre as rodas. */
export class Moto {
  readonly colisor: RAPIER.Collider;
  grau: EstadoGrau = grauInicial();
  caida = false;
  noChao = false;
  /** Velocidade no instante da última queda. */
  velocidadeNaQueda = 0;

  /** Corpo solto que substitui o normal enquanto a moto está caída. */
  private tombada: RAPIER.RigidBody | null = null;
  private readonly corpo: RAPIER.RigidBody;
  private readonly controlador: RAPIER.KinematicCharacterController;
  private direcao: EstadoPilotagem;
  private velVertical = 0;
  /** Velocidade de subida suavizada: diferencia uma rampa de um meio-fio. */
  private subida = 0;
  private atual: PoseMoto;
  private anterior: PoseMoto;
  /** Quanto o pneu agarra: 1 no seco, menos na chuva. */
  aderencia = 1;
  /** Como ela anda batida. */
  desgaste: Desgaste = SEM_DESGASTE;
  /** A batida que derrubou a moto por último. */
  golpe: GolpeNaMoto | null = null;
  /** Para que lado ela tombou: 1 esquerda (+X), -1 direita. */
  tombou = 1;
  /** Quem está em cima: 0 ninguém, 1 o piloto. Só muda a altura das molas. */
  peso = 1;
  private readonly suspensao = new Suspensao();
  /** Ficha e comando já com o desgaste, refeitos só quando algo muda. */
  private gasta: { de: FichaMoto; desgaste: Desgaste; ficha: FichaMoto } | null = null;
  private readonly puxado: { -readonly [K in keyof ComandoMoto]: ComandoMoto[K] } = { ...SEM_COMANDO };

  constructor(
    private readonly mundo: RAPIER.World,
    private readonly inicio: Pose,
    /** Pode ser trocada na oficina. */
    public ficha: FichaMoto,
  ) {
    this.direcao = { angulo: inicio.angulo, velocidade: 0, guidao: 0, esterco: 0, inclinacao: 0 };
    this.atual = this.poseParada(inicio);
    this.anterior = this.atual;
    this.corpo = mundo.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(inicio.x, inicio.y + CENTRO, inicio.z),
    );
    this.colisor = mundo.createCollider(
      RAPIER.ColliderDesc.capsule(M.altura / 2 - M.raio, M.raio).setCollisionGroups(GRUPO_VEICULO),
      this.corpo,
    );
    this.controlador = mundo.createCharacterController(M.folgaColisao);
    this.controlador.enableAutostep(M.degrauMaximo, M.degrauLarguraMinima, false);
    this.controlador.setMaxSlopeClimbAngle(M.subidaMaximaGraus * GRAUS);
  }

  get posicao(): Readonly<PoseMoto> {
    return this.atual;
  }

  get velocidade(): number {
    return this.direcao.velocidade;
  }

  get guidao(): number {
    return this.direcao.guidao;
  }

  /** Um passo da física. Chame antes de `mundo.step()`. */
  passo(comando: ComandoMoto, dt: number): EventoMoto {
    this.anterior = this.atual;
    const d = this.direcao;
    let evento: EventoMoto = null;

    if (this.caida) {
      if (this.atual.y < M.alturaDeResgate) this.colocar(this.inicio);
      return null;
    }
    evento = moverGrau(
      this.grau,
      {
        gas: comando.gas, puxar: comando.puxar, freioTraseiro: comando.freioTraseiro,
        freioDianteiro: comando.freio, guidao: d.guidao, umaMao: comando.umaMao,
        alternarEmPe: comando.alternarEmPe, velocidade: d.velocidade, noChao: this.noChao,
      },
      this.ficha, dt,
    );
    pilotar(d, this.puxar(comando), this.fichaGasta(), frenteNoAr(this.grau), this.noChao, dt, this.aderencia);

    const impacto = this.mover(dt);
    if (evento?.tipo === 'virou') this.cair(false);
    else if (impacto > M.impactoQueda) {
      evento = { tipo: 'bateu', perdidos: this.grau.pontos };
      this.cair(true);
    }
    if (this.atual.y < M.alturaDeResgate) this.colocar(this.inicio);
    return evento;
  }

  /** Moto inteira usa a própria ficha, sem conta nenhuma. */
  private fichaGasta(): FichaMoto {
    const { ficha, desgaste } = this;
    if (desgaste.velocidade === 1) return ficha;
    if (this.gasta?.de !== ficha || this.gasta.desgaste !== desgaste) {
      const v = desgaste.velocidade;
      this.gasta = { de: ficha, desgaste, ficha: { ...ficha, velMaxima: ficha.velMaxima * v, aceleracao: ficha.aceleracao * v } };
    }
    return this.gasta.ficha;
  }

  /** Garfo torto: o guidão foge de leve para um lado, menos devagar. */
  private puxar(c: ComandoMoto): ComandoMoto {
    const { puxa } = this.desgaste;
    if (puxa === 0) return c;
    const quanto = puxa * limitar(this.direcao.velocidade / EFEITO.puxaVelocidade, 0, 1);
    return Object.assign(this.puxado, c, { guidao: limitar(c.guidao + quanto, -1, 1) });
  }

  /** Lê a física da moto caída. Chame depois de `mundo.step()`. */
  registrar(): void {
    if (!this.tombada) return;
    this.atual = this.lerTombada(this.tombada);
  }

  /** Derrubada por uma batida de fora: sai com a velocidade `v` e tomba. */
  arremessar(v: { x: number; z: number }): void {
    this.golpe = null;
    this.grau = grauInicial();
    this.cair(true);
    this.tombada?.setLinvel({ x: v.x, y: 1.4, z: v.z }, true);
  }

  /** Esbarrão que não derruba: perde parte da velocidade. */
  esbarrar(parte: number): void {
    this.direcao.velocidade *= 1 - parte;
  }

  /** Batida forte em algo que saiu do caminho antes do contato: cai para a frente. */
  derrubar(): EventoMoto {
    if (this.caida) return null;
    const perdidos = this.grau.pontos;
    this.golpe = null;
    this.cair(true);
    return { tipo: 'bateu', perdidos };
  }

  /** Levanta a moto caída no lugar onde está: ela volta para a vertical aos poucos. */
  erguer(): void {
    const { solta } = this.atual;
    if (!solta) return;
    // Lado para onde ela está deitada.
    const lado = new Vector3(1, 0, 0).applyQuaternion(solta.rot).y;
    const { x, y, z, angulo } = this.atual;
    this.colocar({ x, y, z, angulo });
    this.direcao.inclinacao = lado > 0 ? 1.1 : -1.1;
  }

  /** Põe a moto em pé e parada em um lugar. */
  colocar(pose: Pose): void {
    this.caida = false;
    if (this.tombada) this.mundo.removeRigidBody(this.tombada);
    this.tombada = null;
    this.colisor.setEnabled(true);
    this.grau = grauInicial();
    this.direcao = { angulo: pose.angulo, velocidade: 0, guidao: 0, esterco: 0, inclinacao: 0 };
    this.velVertical = this.subida = 0;
    this.suspensao.reiniciar();
    this.atual = this.poseParada(pose);
    this.anterior = this.atual;
    const centro = { x: pose.x, y: pose.y + CENTRO, z: pose.z };
    this.corpo.setTranslation(centro, true);
    this.corpo.setNextKinematicTranslation(centro);
  }

  remover(): void {
    if (this.tombada) this.mundo.removeRigidBody(this.tombada);
    this.tombada = null;
    this.mundo.removeCharacterController(this.controlador);
    this.mundo.removeRigidBody(this.corpo);
  }

  voltarAoInicio(): void {
    this.colocar(this.inicio);
  }

  interpolar(alfa: number): PoseMoto {
    const { anterior: a, atual: b } = this;
    const m = (k: Exclude<keyof PoseMoto, 'solta'>): number => misturar(a[k] ?? 0, b[k] ?? 0, alfa);
    return {
      x: m('x'), y: m('y'), z: m('z'), angulo: misturarAngulo(a.angulo, b.angulo, alfa),
      th: m('th'), rolagem: m('rolagem'), ladeira: m('ladeira'), rodas: m('rodas'), guidao: m('guidao'), esterco: m('esterco'),
      garfo: m('garfo'), balanca: m('balanca'),
      ...(b.solta && {
        solta: {
          pos: (a.solta ?? b.solta).pos.clone().lerp(b.solta.pos, alfa),
          rot: (a.solta ?? b.solta).rot.clone().slerp(b.solta.rot, alfa),
        },
      }),
    };
  }

  private cair(bateu: boolean): void {
    this.caida = true;
    this.velocidadeNaQueda = this.direcao.velocidade;
    this.soltar(bateu);
    this.grau = grauInicial();
  }

  /** Entre-eixos e roda desta moto. */
  private get medidas(): NonNullable<FichaMoto['medidas']> {
    return this.ficha.medidas ?? { eixo: M.eixo, raio: M.raioRoda };
  }

  /** Troca o corpo normal por um solto, na mesma pose e com a velocidade da queda. */
  private soltar(bateu: boolean): void {
    const p = this.atual;
    const v = this.direcao.velocidade;
    const base = new Quaternion()
      .setFromEuler(new Euler(-p.ladeira, p.angulo, 0, 'YXZ'))
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), p.rolagem));
    const rot = base.clone().multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -p.th));
    // O grau gira em volta do eixo da roda de trás.
    const { eixo: meio, raio } = this.medidas;
    const eixo = new Vector3(0, raio, -meio);
    const pos = eixo.clone().applyQuaternion(base).sub(eixo.applyQuaternion(rot)).add(new Vector3(p.x, p.y, p.z));
    const frente = { x: Math.sin(p.angulo), z: Math.cos(p.angulo) };
    const vel = v * (bateu ? QUEDA.motoQuica : QUEDA.motoSegue);
    // Ao bater, a traseira sobe; ao virar, continua indo para trás. Sempre tomba para um lado.
    const capota = (bateu ? 1 : -0.4) * QUEDA.motoCapota * Math.min(1, Math.abs(v) / 12);
    const lado = p.rolagem < 0 ? -1 : 1;
    // Giro positivo em volta da frente levanta o lado esquerdo (+X): ela cai sobre o direito.
    this.tombou = -lado;
    const giro = {
      x: frente.z * capota + frente.x * QUEDA.motoTomba * lado,
      y: QUEDA.motoRoda * lado,
      z: -frente.x * capota + frente.z * QUEDA.motoTomba * lado,
    };
    const corpo = this.mundo.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(pos.x, pos.y + 0.03, pos.z)
        .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w })
        .setLinvel(frente.x * vel, bateu ? 1.2 + Math.abs(v) * 0.08 : 0.4, frente.z * vel)
        .setAngvel(giro)
        .setAngularDamping(0.7)
        .setLinearDamping(0.15)
        .setCcdEnabled(true),
    );
    const roda = (z: number): RAPIER.ColliderDesc =>
      RAPIER.ColliderDesc.cylinder(0.05, raio)
        .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 }).setTranslation(0, raio, z);
    const formas = [
      roda(meio), roda(-meio),
      RAPIER.ColliderDesc.cuboid(0.13, 0.26, 0.5).setTranslation(0, 0.68, -0.15),
      // Guidão: impede que ela fique deitada rente ao chão.
      RAPIER.ColliderDesc.cuboid(0.42, 0.04, 0.05).setTranslation(0, 1.12, 0.29),
    ];
    for (const forma of formas) {
      this.mundo.createCollider(
        forma.setFriction(QUEDA.motoAtrito).setRestitution(0.15).setDensity(300).setCollisionGroups(GRUPO_MOTO_CAIDA), corpo,
      );
    }
    this.colisor.setEnabled(false);
    this.direcao.velocidade = 0;
    this.tombada = corpo;
    this.atual = this.lerTombada(corpo);
    this.anterior = this.atual;
  }

  private lerTombada(corpo: RAPIER.RigidBody): PoseMoto {
    const t = corpo.translation();
    const r = corpo.rotation();
    const pos = new Vector3(t.x, t.y, t.z);
    const rot = new Quaternion(r.x, r.y, r.z, r.w);
    const meio = new Vector3(0, 0.6, 0).applyQuaternion(rot).add(pos);
    const frente = new Vector3(0, 0, 1).applyQuaternion(rot);
    // Deitada, a roda da frente cai para o lado do chão.
    const deitada = new Vector3(1, 0, 0).applyQuaternion(rot).y;
    const esterco = this.atual.esterco + (deitada * QUEDA.motoEsterco - this.atual.esterco) * 0.12;
    const chao = this.mundo.castRay(new RAPIER.Ray(meio, PARA_BAIXO), 6, false, undefined, SO_CENARIO);
    return {
      ...this.poseParada({
        x: meio.x, y: chao ? meio.y - chao.timeOfImpact : meio.y - 0.6, z: meio.z, angulo: Math.atan2(frente.x, frente.z),
      }),
      rodas: this.atual.rodas,
      // Sem peso em cima, as molas voltam devagar ao normal.
      garfo: (this.atual.garfo ?? 0) * 0.9,
      balanca: (this.atual.balanca ?? 0) * 0.9,
      esterco,
      solta: { pos, rot },
    };
  }

  private poseParada(p: Pose): PoseMoto {
    return { x: p.x, y: p.y, z: p.z, angulo: p.angulo, th: 0, rolagem: 0, ladeira: 0, rodas: 0, guidao: 0, esterco: 0 };
  }

  /** Move, resolve colisões e devolve a força do impacto (m/s contra a parede). */
  private mover(dt: number): number {
    const d = this.direcao;
    const frente = { x: Math.sin(d.angulo), y: 0, z: Math.cos(d.angulo) };
    this.velVertical = this.noChao ? 0 : this.velVertical - M.gravidade * dt;
    const desejo = { x: frente.x * d.velocidade * dt, y: this.velVertical * dt, z: frente.z * d.velocidade * dt };

    let impacto = 0;
    let golpe: GolpeNaMoto | null = null;
    // Contra outro veículo, vale a velocidade de um em relação ao outro.
    const bater = (n: Ponto, contraQuem: RAPIER.Collider | null): void => {
      const o = contraQuem?.parent()?.linvel() ?? { x: 0, z: 0 };
      const contra = -(n.x * (frente.x * d.velocidade - o.x) + n.z * (frente.z * d.velocidade - o.z));
      if (contra <= impacto) return;
      impacto = contra;
      const ao = n.x * frente.x + n.z * frente.z;
      const { x: px, y: py, z: pz } = this.atual;
      golpe = {
        forca: contra, frente: -ao, lado: -(n.x * frente.z - n.z * frente.x), quem: contraQuem, empurra: { x: -n.x, z: -n.z },
        ponto: { x: px + frente.x * M.alcanceRoda * -ao, y: py + M.alturaSonda, z: pz + frente.z * M.alcanceRoda * -ao },
      };
    };

    // A cápsula só cobre o meio da moto; este raio protege a ponta da roda.
    const s = d.velocidade < 0 ? -1 : 1;
    const { x, y, z } = this.atual;
    const batida = this.mundo.castRayAndGetNormal(
      new RAPIER.Ray({ x, y: y + M.alturaSonda, z }, { x: frente.x * s, y: 0, z: frente.z * s }),
      M.alcanceRoda + Math.abs(d.velocidade) * dt, true, undefined, SEM_LEVES, this.colisor,
    );
    if (batida && Math.abs(batida.normal.y) < NORMAL_PAREDE) {
      const n = batida.normal;
      const deFrente = Math.abs(n.x * frente.x + n.z * frente.z);
      const invadiu = (M.alcanceRoda + Math.abs(d.velocidade) * dt - batida.timeOfImpact) * deFrente;
      // Empurra para fora da parede; a parte do movimento ao longo dela continua.
      const empurrao = Math.min(invadiu, Math.abs(d.velocidade) * dt * deFrente + 0.1);
      desejo.x += n.x * empurrao;
      desejo.z += n.z * empurrao;
      bater(n, batida.collider);
    }

    // Subindo uma rampa depressa, solta do chão para poder saltar no fim dela.
    if (this.velVertical > 0 || this.subida > M.subidaParaSaltar) this.controlador.disableSnapToGround();
    else this.controlador.enableSnapToGround(M.grudaNoChao);
    const feito = moverComControlador(this.controlador, this.colisor, desejo);
    const estavaNoChao = this.noChao;
    this.noChao = this.velVertical <= 0 && this.controlador.computedGrounded();

    for (let i = 0; i < this.controlador.numComputedCollisions(); i++) {
      const c = this.controlador.computedCollision(i);
      if (c && Math.abs(c.normal1.y) < NORMAL_PAREDE && this.ehParede(c.normal1)) bater(c.normal1, c.collider);
    }
    if (impacto > M.impactoQueda) this.golpe = golpe;
    if (impacto > 0 && impacto <= M.impactoQueda) d.velocidade *= Math.max(0, 1 - impacto * 0.25) * 0.98;

    // Fim da rampa: a subida vira salto.
    const taxa = feito.y / dt;
    if (estavaNoChao && this.subida > M.subidaParaSaltar && (!this.noChao || taxa < this.subida * 0.3)) {
      this.velVertical = this.subida * M.forcaSalto;
      this.noChao = false;
      this.subida = 0;
    } else {
      this.subida = estavaNoChao ? this.subida + (taxa - this.subida) * suavizar(10, dt) : 0;
    }

    const nova = { x: x + feito.x, y: y + feito.y, z: z + feito.z };
    const ladeira = this.medirLadeira(nova, frente, dt);
    this.passoMolas(nova.y, ladeira, d.angulo - this.atual.angulo, dt);
    this.atual = {
      ...nova,
      angulo: d.angulo,
      th: this.grau.th,
      rolagem: d.inclinacao,
      ladeira,
      rodas: this.atual.rodas + (d.velocidade / this.medidas.raio) * dt,
      guidao: d.guidao,
      esterco: d.esterco,
      garfo: this.suspensao.frente,
      balanca: this.suspensao.tras,
    };
    this.corpo.setNextKinematicTranslation({ x: nova.x, y: nova.y + CENTRO, z: nova.z });
    return impacto;
  }

  /** As molas leem o chão como a moto é desenhada nele; nada do que fazem volta para a física. */
  private passoMolas(y: number, ladeira: number, virou: number, dt: number): void {
    const { eixo, curso = SUSPENSAO.curso.rua } = this.medidas;
    const v = this.direcao.velocidade;
    const sobe = Math.sin(ladeira) * eixo;
    this.suspensao.passo(dt, {
      frente: y + sobe, tras: y - sobe, velocidade: v, curva: (Math.atan2(Math.sin(virou), Math.cos(virou)) / dt) * v,
      th: this.grau.th, noChao: this.noChao, peso: this.peso, entreEixos: eixo * 2,
    }, curso);
  }

  /** Um meio-fio baixo tem lateral vertical, mas a moto sobe nele: só conta o que é alto. */
  private ehParede(n: Ponto): boolean {
    const { x, y, z } = this.atual;
    const comprimento = Math.hypot(n.x, n.z);
    if (comprimento < 1e-3) return false;
    const raio = new RAPIER.Ray(
      { x, y: y + M.degrauMaximo + 0.05, z }, { x: -n.x / comprimento, y: 0, z: -n.z / comprimento },
    );
    return this.mundo.castRay(raio, M.raio + 0.6, true, undefined, SEM_LEVES, this.colisor) !== null;
  }

  /** Compara a altura do chão sob cada roda. No ar, o nariz acompanha a trajetória. */
  private medirLadeira(p: Ponto, frente: Ponto, dt: number): number {
    const { eixo } = this.medidas;
    const altura = (lado: number): number | null => {
      const origem = { x: p.x + frente.x * eixo * lado, y: p.y + 0.8, z: p.z + frente.z * eixo * lado };
      const chao = this.mundo.castRay(new RAPIER.Ray(origem, PARA_BAIXO), 1.6, false, undefined, SO_CENARIO);
      return chao ? origem.y - chao.timeOfImpact : null;
    };
    const [a, b] = this.noChao ? [altura(1), altura(-1)] : [null, null];
    const alvo =
      a !== null && b !== null
        ? Math.atan2(a - b, eixo * 2)
        : limitar(Math.atan2(this.velVertical, Math.max(4, Math.abs(this.velocidade))) * 0.6, -0.5, 0.5);
    return this.atual.ladeira + (alvo - this.atual.ladeira) * suavizar(M.suavidadeChao, dt);
  }
}

