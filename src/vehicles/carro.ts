import RAPIER from '@dimforge/rapier3d-compat';
import { CARRO as K } from '../config/vida';
import { CARROS, type FichaCarro } from '../config/carros';
import { carroInteiro, forcaDoCarro, type DanoCarro } from '../gameplay/dano';
import { GRUPO_VEICULO, SO_CENARIO } from '../core/fisica';
import { limitar, misturar, misturarAngulo, suavizar } from '../core/matematica';
import type { Ponto, Pose } from '../player/personagem';
import type { PoseCarro } from '../world/vida-tipos';

export interface ComandoCarro {
  gas: number;
  freio: number;
  freioMao: number;
  /** -1 esquerda, 1 direita. */
  volante: number;
}

export const CARRO_SOLTO: ComandoCarro = { gas: 0, freio: 0, freioMao: 0, volante: 0 };

/**
 * Carro dirigível. O Rapier cuida das batidas; a direção é arcade: a cada passo o código
 * escolhe a velocidade no chão, e a altura segue o piso. O carro não capota.
 */
export class Carro {
  readonly ficha: FichaCarro;
  readonly colisor: RAPIER.Collider;
  /** Velocidade para a frente (negativa em ré). */
  velocidade = 0;
  private readonly corpo: RAPIER.RigidBody;
  private volante = 0;
  private rodas = 0;
  private rolagem = 0;
  private arfagem = 0;
  /** Quanto o pneu agarra: 1 no seco, menos na chuva. */
  aderencia = 1;
  private ladeira = 0;
  /** Inclinação já aplicada na caixa de colisão. */
  private ladeiraCaixa = 0;
  private freando = false;
  private pedida = { x: 0, z: 0 };
  /** Amassados e peças perdidas. */
  dano: DanoCarro = carroInteiro();
  /** O que a última batida tirou da velocidade (m/s, no mundo). */
  private tranco = { x: 0, z: 0 };
  private atual: Pose;
  private anterior: Pose;

  constructor(
    private readonly mundo: RAPIER.World,
    inicio: Pose,
    readonly tipo: number,
    readonly cor: string,
    velocidade = 0,
  ) {
    const ficha = CARROS[tipo];
    if (!ficha) throw new Error(`Tipo de carro desconhecido: ${tipo}`);
    this.ficha = ficha;
    this.velocidade = velocidade;
    this.atual = { ...inicio };
    this.anterior = { ...inicio };
    this.pedida = { x: Math.sin(inicio.angulo) * velocidade, z: Math.cos(inicio.angulo) * velocidade };
    this.corpo = mundo.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(inicio.x, inicio.y, inicio.z)
        .setRotation({ x: 0, y: Math.sin(inicio.angulo / 2), z: 0, w: Math.cos(inicio.angulo / 2) })
        .setLinvel(this.pedida.x, 0, this.pedida.z)
        .enabledRotations(false, true, false)
        .setGravityScale(0)
        .setCanSleep(false)
        .setCcdEnabled(true),
    );
    // A caixa começa acima do meio-fio, para ele não funcionar como parede.
    const meiaAltura = (ficha.alt - K.vao) / 2;
    this.colisor = mundo.createCollider(
      RAPIER.ColliderDesc.roundCuboid(ficha.larg / 2 - 0.12, meiaAltura - 0.12, ficha.comp / 2 - 0.12, 0.12)
        .setTranslation(0, K.vao + meiaAltura, 0)
        .setFriction(0.1)
        .setRestitution(0.1)
        .setDensity(150)
        .setCollisionGroups(GRUPO_VEICULO),
      this.corpo,
    );
  }

  get posicao(): Readonly<Pose> {
    return this.atual;
  }

  /** Um passo. Chame antes de `mundo.step()`. */
  passo(c: ComandoCarro, dt: number): void {
    const s = Math.sin(this.atual.angulo);
    const k = Math.cos(this.atual.angulo);
    const v = this.corpo.linvel();
    let frente = v.x * s + v.z * k;
    let lado = v.x * k - v.z * s;
    this.volante += (c.volante - this.volante) * suavizar(K.volante, dt);

    const antes = frente;
    // Batido, ele perde força, mas continua andando.
    const forca = forcaDoCarro(this.dano);
    frente += (c.gas * this.ficha.aceleracao * forca * (1 - frente / (this.ficha.velMaxima * forca)) - frente * K.resistencia) * dt;
    if (c.freio) frente = frente > 0.5 ? Math.max(0, frente - c.freio * K.freio * this.aderencia * dt) : Math.max(-K.velRe, frente - c.freio * K.re * dt);
    if (c.freioMao) frente = Math.sign(frente) * Math.max(0, Math.abs(frente) - K.freioMao * dt);
    if (!c.gas && !c.freio && Math.abs(frente) < 0.5) frente *= Math.exp(-6 * dt);
    this.freando = (c.freio > 0 && antes > 0.5) || c.freioMao > 0;
    lado *= Math.exp(-(c.freioMao ? K.aderenciaFreioMao : K.aderencia) * this.aderencia ** 3 * dt);

    const giro =
      -this.volante * Math.min(K.giroMaximo, K.giroVelocidade / Math.max(Math.abs(frente), 4)) * limitar(frente / 6, -1, 1) *
      (c.freioMao ? K.giroFreioMao : 1);
    this.corpo.setAngvel({ x: 0, y: giro, z: 0 }, true);

    // Suspensão simples: a altura persegue o chão embaixo das rodas.
    const chao = this.alturaChao(s, k);
    // A caixa acompanha a ladeira: sem isso, o bico bateria no começo de toda subida.
    if (Math.abs(this.ladeira - this.ladeiraCaixa) > 0.01) {
      this.ladeiraCaixa = this.ladeira;
      this.colisor.setRotationWrtParent({ x: Math.sin(-this.ladeira / 2), y: 0, z: 0, w: Math.cos(this.ladeira / 2) });
    }
    const subir = (chao - this.atual.y) * suavizar(K.suspensao, dt) / dt;
    this.pedida = { x: s * frente + k * lado, z: k * frente - s * lado };
    this.corpo.setLinvel({ x: this.pedida.x, y: limitar(subir, -8, 5), z: this.pedida.z }, true);

    this.velocidade = frente;
    this.rodas += (frente / this.ficha.raioRoda) * dt;
    const m = suavizar(8, dt);
    this.rolagem += (limitar(giro * frente * 0.006, -0.09, 0.09) - this.rolagem) * m;
    this.arfagem += (limitar((-(frente - antes) / dt) * 0.005, -0.06, 0.08) - this.arfagem) * m;
  }

  /** Lê o resultado da física. Chame depois de `mundo.step()`. Devolve a força da batida (m/s). */
  registrar(): number {
    this.anterior = this.atual;
    const p = this.corpo.translation();
    const r = this.corpo.rotation();
    this.atual = { x: p.x, y: p.y, z: p.z, angulo: 2 * Math.atan2(r.y, r.w) };
    const v = this.corpo.linvel();
    this.tranco.x = v.x - this.pedida.x;
    this.tranco.z = v.z - this.pedida.z;
    return Math.hypot(this.tranco.x, this.tranco.z);
  }

  /** Onde a última batida pegou, para onde ela empurra este carro e em quem foi. Chame logo depois de `registrar`. */
  ondeBateu(): { ponto: Ponto; empurra: { x: number; z: number }; quem: RAPIER.Collider | null } {
    const forca = Math.hypot(this.tranco.x, this.tranco.z) || 1;
    const empurra = { x: this.tranco.x / forca, z: this.tranco.z / forca };
    const { x, y, z, angulo } = this.atual;
    const toques: { x: number; y: number; z: number; lado: number; outro: RAPIER.Collider }[] = [];
    this.mundo.contactPairsWith(this.colisor, (outro) => {
      this.mundo.contactPair(this.colisor, outro, (m) => {
        for (let i = 0; i < m.numSolverContacts(); i++) {
          const p = m.solverContactPoint(i);
          if (p) toques.push({ x: p.x, y: p.y, z: p.z, lado: -((p.x - x) * empurra.x + (p.z - z) * empurra.z), outro });
        }
      });
    });
    // Do lado de onde veio o tranco. Batida reta toca nos dois cantos: vale o meio deles.
    const primeiro = toques.reduce<(typeof toques)[number] | null>((a, b) => (b.lado > (a?.lado ?? 0) ? b : a), null);
    if (primeiro) {
      const juntos = toques.filter((c) => c.outro === primeiro.outro && c.lado > primeiro.lado - 0.3);
      const media = (eixo: 'x' | 'y' | 'z'): number => juntos.reduce((soma, c) => soma + c[eixo], 0) / juntos.length;
      return { ponto: { x: media('x'), y: limitar(media('y'), y + 0.4, y + 0.85), z: media('z') }, empurra, quem: primeiro.outro };
    }
    // Sem contato guardado (tronco que já caiu): a beirada do carro daquele lado.
    const [s, k] = [Math.sin(angulo), Math.cos(angulo)];
    const lx = -(empurra.x * k - empurra.z * s);
    const lz = -(empurra.x * s + empurra.z * k);
    const t = Math.min(this.ficha.larg / 2 / Math.max(1e-3, Math.abs(lx)), this.ficha.comp / 2 / Math.max(1e-3, Math.abs(lz)));
    return { ponto: { x: x + (lx * k + lz * s) * t, y: y + 0.6, z: z + (lz * k - lx * s) * t }, empurra, quem: null };
  }

  /**
   * Derrubou algo que estava preso no chão: segue com esta parte da velocidade. Chame entre `passo` e `mundo.step()`;
   * o que ele perdeu sai em `registrar` como força da batida.
   */
  perderVelocidade(sobra: number): void {
    const v = this.corpo.linvel();
    this.corpo.setLinvel({ x: v.x * sobra, y: v.y, z: v.z * sobra }, true);
  }

  /** Põe parado em outro lugar. */
  colocar(pose: Pose): void {
    this.atual = { ...pose };
    this.anterior = { ...pose };
    this.velocidade = this.volante = 0;
    this.corpo.setTranslation({ x: pose.x, y: pose.y, z: pose.z }, true);
    this.corpo.setRotation({ x: 0, y: Math.sin(pose.angulo / 2), z: 0, w: Math.cos(pose.angulo / 2) }, true);
    this.corpo.setLinvel({ x: 0, y: 0, z: 0 }, true);
  }

  interpolar(alfa: number): Pose {
    const { anterior: a, atual: b } = this;
    return {
      x: misturar(a.x, b.x, alfa), y: misturar(a.y, b.y, alfa), z: misturar(a.z, b.z, alfa),
      angulo: misturarAngulo(a.angulo, b.angulo, alfa),
    };
  }

  preencherPose(p: PoseCarro, alfa: number, motorista: boolean): void {
    Object.assign(p, this.interpolar(alfa));
    p.ladeira = this.ladeira;
    p.rolagem = this.rolagem;
    p.arfagem = this.arfagem;
    p.rodas = this.rodas;
    p.esterco = -this.volante * 0.5;
    p.tipo = this.tipo;
    p.cor = this.cor;
    p.freando = this.freando;
    p.motorista = motorista;
    p.sirene = false;
    p.dano = this.dano;
  }

  remover(): void {
    this.mundo.removeRigidBody(this.corpo);
  }

  private alturaChao(s: number, k: number): number {
    let soma = 0;
    let n = 0;
    // Altura na frente menos atrás, só quando as quatro rodas acham o chão.
    let desnivel = 0;
    for (const lado of [-1, 1]) {
      for (const eixo of [-1, 1]) {
        const a = lado * (this.ficha.larg / 2 - 0.15);
        const b = eixo * this.ficha.eixo;
        const origem = { x: this.atual.x + k * a + s * b, y: this.atual.y + 0.6, z: this.atual.z - s * a + k * b };
        const t = this.mundo.castRay(new RAPIER.Ray(origem, { x: 0, y: -1, z: 0 }), 3, false, undefined, SO_CENARIO);
        if (!t) continue;
        soma += origem.y - t.timeOfImpact;
        desnivel += (eixo * (origem.y - t.timeOfImpact)) / 2;
        n++;
      }
    }
    const alvo = n === 4 ? Math.atan2(desnivel, 2 * this.ficha.eixo) : 0;
    // Meio-fio não é ladeira: só conta inclinação de verdade.
    this.ladeira += ((Math.abs(alvo) > 0.07 || Math.abs(this.ladeira) > 0.07 ? alvo : 0) - this.ladeira) * 0.2;
    return n ? soma / n : this.atual.y - 0.3;
  }
}
