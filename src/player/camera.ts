import RAPIER from '@dimforge/rapier3d-compat';
import type { PerspectiveCamera } from 'three';
import { CAMERA as C, CAMERA_MOTO as CM, MOTO } from '../config/ajustes';
import { CARRO } from '../config/vida';
import { diferencaAngulo, limitar, misturar, suavizar } from '../core/matematica';
import { SO_CENARIO } from '../core/fisica';
import type { Ponto } from './personagem';

const SEM_ROTACAO = { x: 0, y: 0, z: 0, w: 1 };

/** O que a câmera precisa saber da moto que está seguindo. */
export interface AlvoMoto {
  angulo: number;
  velocidade: number;
  th: number;
  /** Seguindo um carro em vez de uma moto. */
  carro?: boolean;
}

const MODOS_MOTO = 3;
const MODO_LADO = 1;
const MODO_CAPACETE = 2;

/** Câmera em terceira pessoa que se aproxima quando há uma parede no caminho. */
export class CameraTerceiraPessoa {
  angulo: number;
  inclinacao: number = C.inclinacaoInicial;
  /** Distância usada no último quadro, já contando as paredes. */
  distancia: number = C.distancias[0];

  /** Preferências do jogador: campo de visão (graus) e força do tremor (0 a 1). */
  visao: number = C.campoDeVisao;
  forcaTremor = 1;

  private modo = 0;
  private modoMoto = 0;
  /** Tempo em que o mouse manda, antes de voltar para trás da moto. */
  private livreAte = 0;
  private tremor = 0;
  private tempo = 0;
  private desvio = 0;
  private alturaSuave: number | null = null;
  private readonly bola = new RAPIER.Ball(C.raioColisao);

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly mundo: RAPIER.World,
    private readonly ignorar: RAPIER.Collider,
    angulo: number,
  ) {
    this.angulo = angulo;
  }

  girar(dx: number, dy: number): void {
    if (dx !== 0 || dy !== 0) this.livreAte = CM.esperaVoltar;
    this.angulo -= dx;
    this.inclinacao = limitar(this.inclinacao + dy, C.inclinacaoMin, C.inclinacaoMax);
  }

  trocarDistancia(): void {
    this.modo = (this.modo + 1) % C.distancias.length;
  }

  trocarModoMoto(): void {
    this.modoMoto = (this.modoMoto + 1) % MODOS_MOTO;
  }

  /** Sacode a câmera; `forca` vai de 0 a 1. */
  tremer(forca: number): void {
    this.tremor = Math.max(this.tremor, limitar(forca, 0, 1) * CM.tremor * this.forcaTremor);
  }

  /** Verdadeiro na visão de dentro do capacete. */
  primeiraPessoa(moto: AlvoMoto | null): boolean {
    return moto !== null && this.modoMoto === MODO_CAPACETE;
  }

  /** `pes` é a posição já interpolada de quem a câmera segue. */
  atualizar(pes: Ponto, dt: number, moto: AlvoMoto | null = null): void {
    this.tempo += dt;
    this.livreAte -= dt;
    this.tremor *= Math.exp(-CM.tremorSome * dt);
    const visao = this.visao + (moto ? Math.min(CM.visaoMaxima, Math.abs(moto.velocidade) * CM.visaoPorVel) : 0);
    if (Math.abs(this.camera.fov - visao) > 0.01) {
      this.camera.fov += (visao - this.camera.fov) * suavizar(6, dt);
      this.camera.updateProjectionMatrix();
    }
    if (moto && this.livreAte <= 0) {
      const k = suavizar(CM.velVoltar, dt);
      this.angulo += diferencaAngulo(this.angulo, moto.angulo) * k;
      this.inclinacao = misturar(this.inclinacao, C.inclinacaoInicial, k);
    }
    if (moto && this.modoMoto === MODO_CAPACETE) this.verDoCapacete(pes, moto);
    else this.seguir(pes, dt, moto);
    this.camera.position.y += Math.sin(this.tempo * 70) * this.tremor;
  }

  /** Olhos do piloto, girando com a moto em volta da roda de trás. */
  private verDoCapacete(pes: Ponto, moto: AlvoMoto): void {
    const s = Math.sin(this.angulo);
    const k = Math.cos(this.angulo);
    if (moto.carro) {
      // Câmera no capô.
      this.alturaSuave = pes.y;
      this.camera.position.set(pes.x + s * 0.9, pes.y + 1.25, pes.z + k * 0.9);
      this.camera.lookAt(pes.x + s * 10, pes.y + 1 - (this.inclinacao - C.inclinacaoInicial) * 9, pes.z + k * 10);
      return;
    }
    const alto = 1.38;
    const adiante = 0.62;
    const z = -MOTO.eixo + adiante * Math.cos(moto.th) - alto * Math.sin(moto.th);
    const y = MOTO.raioRoda + adiante * Math.sin(moto.th) + alto * Math.cos(moto.th);
    this.alturaSuave = pes.y;
    this.camera.position.set(pes.x + s * z, pes.y + y, pes.z + k * z);
    // Olha um pouco para cima no grau, sem perder a rua de vista.
    const olhar = moto.th * 0.3 - (this.inclinacao - C.inclinacaoInicial) - 0.06;
    this.camera.lookAt(
      this.camera.position.x + s, this.camera.position.y + Math.tan(limitar(olhar, -1.2, 1.2)), this.camera.position.z + k,
    );
  }

  private seguir(pes: Ponto, dt: number, moto: AlvoMoto | null): void {
    // Diferença grande é queda ou resgate: acompanha na hora, sem suavizar.
    if (this.alturaSuave === null || Math.abs(pes.y - this.alturaSuave) > 1.5) this.alturaSuave = pes.y;
    this.alturaSuave += (pes.y - this.alturaSuave) * suavizar(C.suavidadeVertical, dt);

    const alvo = { x: pes.x, y: this.alturaSuave + C.alturaAlvo, z: pes.z };
    const deLado = moto !== null && this.modoMoto === MODO_LADO;
    // De lado, a câmera fica à direita da moto.
    const giro = this.angulo + (deLado ? Math.PI / 2 : 0);
    const h = Math.cos(this.inclinacao);
    const tras = {
      x: -Math.sin(giro) * h,
      y: Math.sin(this.inclinacao),
      z: -Math.cos(giro) * h,
    };

    // Atrás da moto, desloca o olhar para o lado: dá para ver a frente subir.
    this.desvio += ((moto && !deLado && !moto.carro ? CM.desvioLateral : 0) - this.desvio) * suavizar(6, dt);
    if (Math.abs(this.desvio) > 0.01) {
      const lado = { x: Math.cos(giro), y: 0, z: -Math.sin(giro) };
      const cabe = this.distanciaLivre(alvo, lado, this.desvio);
      alvo.x += lado.x * cabe;
      alvo.z += lado.z * cabe;
    }

    const desejada = deLado
      ? CM.distanciaLado + (moto.carro ? 1.6 : 0)
      : moto
        ? (moto.carro ? CARRO.distanciaCamera : CM.distancia) + Math.abs(moto.velocidade) * CM.distanciaPorVel
        : (C.distancias[this.modo] ?? C.distancias[0]);
    const livre = this.distanciaLivre(alvo, tras, desejada);
    // Aproxima na hora (nunca atravessa a parede) e se afasta devagar.
    this.distancia =
      livre < this.distancia ? livre : this.distancia + (livre - this.distancia) * suavizar(C.velAfastar, dt);

    this.camera.position.set(
      alvo.x + tras.x * this.distancia,
      alvo.y + tras.y * this.distancia,
      alvo.z + tras.z * this.distancia,
    );
    this.camera.lookAt(alvo.x, alvo.y, alvo.z);
  }

  /** Lança uma bolinha do personagem para trás e vê até onde ela vai sem bater. */
  private distanciaLivre(origem: Ponto, direcao: Ponto, maxima: number): number {
    const batida = this.mundo.castShape(
      origem, SEM_ROTACAO, direcao, this.bola, 0, maxima, true,
      undefined, SO_CENARIO, this.ignorar,
    );
    return batida ? limitar(batida.time_of_impact, Math.min(C.distanciaMinima, maxima), maxima) : maxima;
  }
}
