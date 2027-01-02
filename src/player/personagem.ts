import RAPIER from '@dimforge/rapier3d-compat';
import { PERSONAGEM as P } from '../config/ajustes';
import { moverComControlador, SEM_LEVES } from '../core/fisica';
import { misturar, misturarAngulo } from '../core/matematica';
import { estadoInicial, moverAPe, type ComandoAPe, type EstadoMovimento } from './movimento';

export interface Ponto {
  x: number;
  y: number;
  z: number;
}

export interface Pose extends Ponto {
  angulo: number;
}

const GRAUS = Math.PI / 180;
/** Distância dos pés até o centro da cápsula, contando a folga. */
const centroDe = (agachado: boolean): number => (agachado ? P.alturaAgachado : P.altura) / 2 + P.folgaColisao;
const CENTRO = centroDe(false);
const SEM_ROTACAO = { x: 0, y: 0, z: 0, w: 1 };

/** Corpo físico do personagem: uma cápsula que desliza nas paredes e sobe degraus. */
export class Personagem {
  readonly colisor: RAPIER.Collider;
  estado: EstadoMovimento;
  /** Velocidade horizontal real: menor que a pedida quando empurra uma parede. */
  velReal = 0;

  private readonly corpo: RAPIER.RigidBody;
  private readonly controlador: RAPIER.KinematicCharacterController;
  /** Tamanho da cápsula agora. */
  private baixo = false;
  private atual: Pose;
  private anterior: Pose;

  constructor(
    private readonly mundo: RAPIER.World,
    private readonly inicio: Pose,
  ) {
    this.estado = estadoInicial(inicio.angulo);
    this.atual = { ...inicio };
    this.anterior = { ...inicio };

    this.corpo = mundo.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(inicio.x, inicio.y + CENTRO, inicio.z),
    );
    this.colisor = mundo.createCollider(RAPIER.ColliderDesc.capsule(P.altura / 2 - P.raio, P.raio), this.corpo);

    this.controlador = mundo.createCharacterController(P.folgaColisao);
    this.controlador.enableAutostep(P.degrauMaximo, P.degrauLarguraMinima, false);
    this.controlador.setMaxSlopeClimbAngle(P.subidaMaximaGraus * GRAUS);
    this.controlador.setMinSlopeSlideAngle(P.escorregaGraus * GRAUS);
  }

  /** Um passo da física. Chame antes de `mundo.step()`. */
  passo(comando: ComandoAPe, dt: number): void {
    this.anterior = this.atual;
    const desejo = moverAPe(this.estado, comando, dt, !this.baixo || this.cabeEmPe());
    this.medir(this.estado.agachado);

    // Subindo no pulo, não pode grudar no chão.
    if (this.estado.velVertical > 0) this.controlador.disableSnapToGround();
    else this.controlador.enableSnapToGround(P.grudaNoChao);

    const feito = moverComControlador(this.controlador, this.colisor, desejo);
    this.estado.noChao = this.estado.velVertical <= 0 && this.controlador.computedGrounded();
    // Bateu a cabeça: para de subir.
    if (desejo.y > 0 && feito.y < desejo.y * 0.5) this.estado.velVertical = 0;

    this.velReal = Math.hypot(feito.x, feito.z) / dt;
    this.atual = {
      x: this.atual.x + feito.x,
      y: this.atual.y + feito.y,
      z: this.atual.z + feito.z,
      angulo: this.estado.angulo,
    };
    if (this.atual.y < P.alturaDeResgate) this.voltarAoInicio();
    this.corpo.setNextKinematicTranslation({ x: this.atual.x, y: this.atual.y + centroDe(this.baixo), z: this.atual.z });
  }

  /** Coloca o personagem em outro lugar, parado. */
  teleportar(pose: Pose): void {
    this.estado = estadoInicial(pose.angulo);
    this.medir(false);
    this.velReal = 0;
    this.atual = { ...pose };
    this.anterior = { ...pose };
    const centro = { x: pose.x, y: pose.y + CENTRO, z: pose.z };
    this.corpo.setTranslation(centro, true);
    this.corpo.setNextKinematicTranslation(centro);
  }

  /** Cabe de pé aqui? Procura algo em cima da cabeça dele agachado. */
  private cabeEmPe(): boolean {
    const { x, y, z } = this.atual;
    return !this.mundo.castShape(
      { x, y: y + P.alturaAgachado - P.raio, z }, SEM_ROTACAO, { x: 0, y: 1, z: 0 }, new RAPIER.Ball(P.raio * 0.9), 0,
      P.altura - P.alturaAgachado, true, undefined, SEM_LEVES, this.colisor,
    );
  }

  /** Encolhe ou estica a cápsula, com os pés no mesmo lugar. */
  private medir(baixo: boolean): void {
    if (baixo === this.baixo) return;
    this.baixo = baixo;
    this.colisor.setHalfHeight((baixo ? P.alturaAgachado : P.altura) / 2 - P.raio);
    this.corpo.setTranslation({ x: this.atual.x, y: this.atual.y + centroDe(baixo), z: this.atual.z }, true);
    this.mundo.propagateModifiedBodyPositionsToColliders();
  }

  /** Desligado enquanto pilota: não colide com nada. */
  ligarColisao(ligada: boolean): void {
    this.colisor.setEnabled(ligada);
  }

  /** Posição dos pés agora. */
  get posicao(): Readonly<Pose> {
    return this.atual;
  }

  /** Posição para desenhar, entre o passo anterior e o atual. */
  interpolar(alfa: number): Pose {
    const { anterior: a, atual: b } = this;
    return {
      x: misturar(a.x, b.x, alfa),
      y: misturar(a.y, b.y, alfa),
      z: misturar(a.z, b.z, alfa),
      angulo: misturarAngulo(a.angulo, b.angulo, alfa),
    };
  }

  private voltarAoInicio(): void {
    this.estado = estadoInicial(this.inicio.angulo);
    this.medir(false);
    this.atual = { ...this.inicio };
    this.anterior = { ...this.inicio };
  }
}
