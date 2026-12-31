import RAPIER from '@dimforge/rapier3d-compat';
import { Matrix4, Quaternion, Vector3 } from 'three';
import { QUEDA as Q } from '../config/ajustes';
import { GRUPO_BONECO, GRUPO_PILOTO, SO_VEICULOS } from '../core/fisica';
import type { ModeloPersonagem } from '../player/modelo';
import type { Ponto } from '../player/personagem';

interface Osso {
  corpo: RAPIER.RigidBody;
  colisor: RAPIER.Collider;
  /** Ainda atravessa os carros: está passando por cima do que a moto acertou. */
  passando: boolean;
  posAntes: Vector3;
  rotAntes: Quaternion;
  pos: Vector3;
  rot: Quaternion;
}

const UM = new Vector3(1, 1, 1);
/** Tempo mínimo (em passos) até o corpo voltar a bater nos carros depois de passar por cima de um. */
const PASSOS_PASSANDO = 15;
const EIXO_X = { x: 1, y: 0, z: 0 };

/** Quem voa bate nos carros? `depois`: só quando já passou por cima do que a moto acertou. */
export type BateEmCarros = 'sempre' | 'depois' | 'nunca';

/** Velocidade (m/s) para a frente e para cima de quem é jogado em uma batida a `v` m/s. */
export function vooDaBatida(v: number): { frente: number; cima: number } {
  const forca = Math.abs(v);
  const t = Math.min(1, Math.max(0, (forca - Q.vooDevagar) / (Q.vooDepressa - Q.vooDevagar)));
  return {
    frente: forca * (Q.vooFrenteMinima + (Q.vooFrenteMaxima - Q.vooFrenteMinima) * t),
    cima: Math.min(Q.vooCimaMaximo, Q.vooCima + forca * Q.vooCimaVelocidade),
  };
}

/** Boneco mole: cada parte do corpo vira um corpo físico, ligado aos outros por juntas. */
export class Ragdoll {
  private readonly ossos: Osso[] = [];
  private pousou = false;
  private subindo = true;
  private passos = 0;

  /** Nasce na pose em que o modelo está agora, com a velocidade da moto. */
  constructor(
    private readonly mundo: RAPIER.World,
    private readonly modelo: ModeloPersonagem,
    velocidade: Ponto,
    eixoGiro: Ponto,
    carros: BateEmCarros = 'nunca',
  ) {
    const giro = Math.min(Q.giroMaximo, Q.giro + Math.hypot(velocidade.x, velocidade.z) * Q.giroVelocidade);
    modelo.raiz.updateWorldMatrix(true, true);
    for (const parte of modelo.partes) {
      const pos = new Vector3();
      const rot = new Quaternion();
      parte.grupo.matrixWorld.decompose(pos, rot, new Vector3());
      const corpo = mundo.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic()
          .setTranslation(pos.x, pos.y, pos.z)
          .setRotation({ x: rot.x, y: rot.y, z: rot.z, w: rot.w })
          .setLinvel(velocidade.x, velocidade.y, velocidade.z)
          .setAngvel({ x: eixoGiro.x * giro, y: 0, z: eixoGiro.z * giro })
          .setAngularDamping(Q.amortecimentoGiro)
          .setCcdEnabled(true),
      );
      const colisor = mundo.createCollider(
        RAPIER.ColliderDesc.capsule(parte.meiaAltura, parte.raio)
          .setTranslation(0, parte.centroY, 0)
          .setFriction(Q.atritoCorpo)
          .setCollisionGroups(carros === 'sempre' ? GRUPO_PILOTO : GRUPO_BONECO),
        corpo,
      );
      this.ossos.push({ corpo, colisor, passando: carros === 'depois', posAntes: pos.clone(), rotAntes: rot.clone(), pos, rot });
    }
    modelo.partes.forEach((parte, i) => {
      if (parte.pai === null) return;
      const osso = this.ossos[i];
      const pai = this.ossos[parte.pai];
      if (!osso || !pai) return;
      // A junta fica na origem do membro; aqui, vista pelo osso pai.
      const noPai = osso.pos.clone().sub(pai.pos).applyQuaternion(pai.rot.clone().invert());
      const origem = { x: 0, y: 0, z: 0 };
      if (!parte.dobra) {
        mundo.createImpulseJoint(RAPIER.JointData.spherical(noPai, origem), pai.corpo, osso.corpo, true);
        return;
      }
      // Joelho e cotovelo só dobram para um lado.
      const dados = RAPIER.JointData.revolute(noPai, origem, EIXO_X);
      dados.limitsEnabled = true;
      dados.limits = [parte.dobra[0], parte.dobra[1]];
      mundo.createImpulseJoint(dados, pai.corpo, osso.corpo, true);
    });
  }

  /** Guarda as posições. Chame depois de `mundo.step()`. */
  registrar(): void {
    for (const o of this.ossos) {
      o.posAntes.copy(o.pos);
      o.rotAntes.copy(o.rot);
      const p = o.corpo.translation();
      const r = o.corpo.rotation();
      o.pos.set(p.x, p.y, p.z);
      o.rot.set(r.x, r.y, r.z, r.w);
      if (o.passando) this.conferirPassagem(o);
    }
    this.passos++;
    this.conferirPouso();
  }

  /** Cada parte volta a bater nos carros assim que sai de dentro do que foi atropelado. */
  private conferirPassagem(o: Osso): void {
    const c = o.colisor;
    const dentro = this.mundo.intersectionWithShape(c.translation(), c.rotation(), c.shape, undefined, SO_VEICULOS);
    // Nos primeiros passos ele ainda não chegou no carro.
    if (dentro || this.passos < PASSOS_PASSANDO) return;
    o.passando = false;
    c.setCollisionGroups(GRUPO_PILOTO);
  }

  /** Depois de bater no chão, o corpo rola perdendo velocidade. */
  private conferirPouso(): void {
    const cintura = this.ossos[0]?.corpo;
    if (!cintura || this.pousou) return;
    const { y } = cintura.linvel();
    if (y < -0.5) this.subindo = false;
    if (this.subindo || y < -0.5) return;
    // Descia e parou de descer: encostou.
    this.pousou = true;
    for (const o of this.ossos) o.corpo.setLinearDamping(Q.arrastoChao);
  }

  /** Altura mais baixa e velocidade mais alta entre as partes (usado nos testes). */
  medir(): { maisBaixo: number; maisRapido: number; maiorVao: number } {
    let maisBaixo = Infinity;
    let maisRapido = 0;
    let maiorVao = 0;
    const cintura = this.ossos[0]?.pos ?? new Vector3();
    for (const o of this.ossos) {
      const v = o.corpo.linvel();
      maisBaixo = Math.min(maisBaixo, o.pos.y);
      maisRapido = Math.max(maisRapido, Math.hypot(v.x, v.y, v.z));
      maiorVao = Math.max(maiorVao, o.pos.distanceTo(cintura));
    }
    return { maisBaixo, maisRapido, maiorVao };
  }

  /** Posição da cintura, para a câmera seguir. */
  centro(alfa: number): Ponto {
    const o = this.ossos[0];
    return o ? o.posAntes.clone().lerp(o.pos, alfa) : { x: 0, y: 0, z: 0 };
  }

  /** Copia a física para o modelo, que deve estar solto na cena. */
  aplicar(alfa: number): void {
    const { raiz, partes } = this.modelo;
    raiz.updateWorldMatrix(true, false);
    const mundos: Matrix4[] = [];
    partes.forEach((parte, i) => {
      const o = this.ossos[i];
      if (!o) return;
      const m = new Matrix4().compose(
        o.posAntes.clone().lerp(o.pos, alfa), o.rotAntes.clone().slerp(o.rot, alfa), UM,
      );
      mundos.push(m);
      // O modelo é encaixado (cotovelo dentro do ombro): converte para o espaço do grupo de cima.
      const acima = parte.encaixe === null ? raiz.matrixWorld : mundos[parte.encaixe];
      if (!acima) return;
      new Matrix4().copy(acima).invert().multiply(m)
        .decompose(parte.grupo.position, parte.grupo.quaternion, new Vector3());
    });
  }

  remover(): void {
    // Remover o corpo também remove colisores e juntas dele.
    for (const o of this.ossos) this.mundo.removeRigidBody(o.corpo);
    this.ossos.length = 0;
  }
}
