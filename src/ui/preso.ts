import './preso.css';
import RAPIER from '@dimforge/rapier3d-compat';
import type { PerspectiveCamera } from 'three';
import { RENDICAO as R } from '../config/policia';
import type { NivelQualidade } from '../config/qualidade';
import { SO_CENARIO } from '../core/fisica';
import { limitar } from '../core/matematica';
import type { Pose } from '../player/personagem';

const suave = (t: number): number => t * t * (3 - 2 * t);

/** A prisão em câmera lenta: a câmera chega perto girando, a cor some e a frase aparece. */
export class PresoUI {
  private readonly raiz = document.createElement('div');
  /** Ângulo de onde a câmera começou a olhar; null fora da cena. */
  private de: number | null = null;
  private sentido = 1;

  /** `eu`: o colisor do jogador, que não conta como parede. */
  constructor(pai: HTMLElement, private readonly tela: HTMLElement, private readonly eu: RAPIER.Collider) {
    this.raiz.id = 'preso';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'status');
    this.raiz.innerHTML = '<strong></strong>';
    this.chamar(false);
    pai.prepend(this.raiz);
  }

  /** O texto combina com quem está jogando. */
  chamar(feminino: boolean): void {
    this.raiz.querySelector('strong')!.textContent = feminino ? 'PERDEU EMOCIONADA' : 'PERDEU EMOCIONADO';
  }

  /** Chame a cada quadro. `cena` é null quando ninguém está se rendendo. */
  atualizar(cena: { lugar: Pose; t: number } | null, camera: PerspectiveCamera, mundo: RAPIER.World, qualidade: NivelQualidade): void {
    if (!cena) {
      if (this.de === null) return;
      this.de = null;
      this.raiz.hidden = true;
      this.tela.classList.remove('sem-cor');
      return;
    }
    const { lugar, t } = cena;
    const C = R.camera;
    if (this.de === null) {
      this.raiz.hidden = false;
      // No aparelho mais fraco o filtro pesaria: fica só a faixa.
      this.tela.classList.toggle('sem-cor', qualidade !== 'celular');
      [this.de, this.sentido] = this.escolherLado(lugar, mundo);
    }
    this.raiz.classList.toggle('visivel', t > C.frase);
    const k = suave(limitar(t, 0, 1));
    const a = this.de + this.sentido * C.giro * k;
    const mira = { x: lugar.x, y: lugar.y + C.mira - k * 0.18, z: lugar.z };
    const quer = C.de + (C.ate - C.de) * k;
    const d = Math.min(quer, this.livre(mira, a, quer, mundo));
    camera.position.set(mira.x + Math.sin(a) * d, lugar.y + C.altura, mira.z + Math.cos(a) * d);
    camera.lookAt(mira.x, mira.y, mira.z);
  }

  /** Começa de frente para ele, um pouco de lado, e gira para onde houver mais espaço. */
  private escolherLado(lugar: Pose, mundo: RAPIER.World): [number, number] {
    const C = R.camera;
    const mira = { x: lugar.x, y: lugar.y + C.mira, z: lugar.z };
    let melhor: [number, number] = [lugar.angulo, 1];
    let maior = -1;
    for (const de of [-0.4, 0.4, -1.2, 1.2, 2.4, -2.4]) {
      const sentido = de < 0 ? 1 : -1;
      const espaco = Math.min(...[0, 0.5, 1].map((f) => this.livre(mira, lugar.angulo + de + sentido * C.giro * f, C.de, mundo)));
      if (espaco <= maior + 0.3) continue;
      maior = espaco;
      melhor = [lugar.angulo + de, sentido];
    }
    return melhor;
  }

  private livre(de: { x: number; y: number; z: number }, a: number, ate: number, mundo: RAPIER.World): number {
    const raio = new RAPIER.Ray(de, { x: Math.sin(a), y: -0.05, z: Math.cos(a) });
    const bate = mundo.castRay(raio, ate + 0.3, true, undefined, SO_CENARIO, this.eu);
    return bate ? Math.max(0.9, bate.timeOfImpact - 0.3) : ate;
  }
}
