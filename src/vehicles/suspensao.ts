import { SUSPENSAO as S } from '../config/suspensao';
import { limitar, suavizar } from '../core/matematica';

/** O que mexe com as molas em um passo da física. */
export interface Estrada {
  /** Altura do chão embaixo de cada roda, como ela é desenhada (m). */
  frente: number;
  tras: number;
  velocidade: number;
  /** Força da curva (m/s²). */
  curva: number;
  /** Ângulo do grau (rad). */
  th: number;
  noChao: boolean;
  /** Quem está em cima: 0 ninguém, 1 o piloto. */
  peso: number;
  /** Distância entre as rodas (m). */
  entreEixos: number;
}

/** Uma roda: a altura do corpo da moto em cima dela e a velocidade dessa altura. */
interface Mola { chao: number; corpo: number; v: number; afunda: number }

/** As duas molas da moto. Lê a física e não devolve nada a ela: muda só o desenho. */
export class Suspensao {
  private readonly rodas: readonly [Mola, Mola] = [{ chao: 0, corpo: 0, v: 0, afunda: 0 }, { chao: 0, corpo: 0, v: 0, afunda: 0 }];
  private nova = true;
  private velAntes = 0;
  private aceleracao = 0;
  private andou = 0;

  /** Quanto cada roda entrou (m); negativo, esticou. */
  get frente(): number {
    return this.rodas[0].afunda;
  }

  get tras(): number {
    return this.rodas[1].afunda;
  }

  /** Mudou de lugar: as molas param onde estão. */
  reiniciar(): void {
    this.nova = true;
  }

  passo(dt: number, e: Estrada, curso: readonly [number, number]): void {
    if (this.nova) this.velAntes = e.velocidade;
    const forca = limitar((e.velocidade - this.velAntes) / dt, -S.forcaMaxima, S.forcaMaxima);
    this.velAntes = e.velocidade;
    // No ar, motor e freio não empurram o chão.
    this.aceleracao += ((e.noChao ? forca : 0) - this.aceleracao) * suavizar(S.passaPeso, dt);
    this.andou += e.velocidade * dt;

    const a = this.aceleracao;
    // De ré, freio e motor trocam de sentido junto com a moto: o peso segue a aceleração do mesmo jeito.
    const { frente, tras } = a < 0 ? S.freando : S.acelerando;
    const igual = S.curva * (Math.hypot(1, e.curva / 9.8) - 1) + S.semPiloto * (1 - e.peso);
    const noAr = limitar(e.th / S.grau.total, 0, 1);
    const naFrente = Math.abs(a) * frente + igual;
    const querFrente = (naFrente + (-S.estica - naFrente) * noAr) * curso[0];
    const querTras = (Math.abs(a) * tras + igual + S.grau.tras * noAr) * curso[1];

    const onda = S.asfalto.alto * Math.min(1, Math.abs(e.velocidade) / S.asfalto.velocidade);
    this.mola(0, dt, e.frente + onda * ondula(this.andou), querFrente, e.noChao, curso[0]);
    // A roda de trás passa pelo mesmo lugar um pouco depois.
    this.mola(1, dt, e.tras + onda * ondula(this.andou - e.entreEixos), querTras, e.noChao, curso[1]);
    this.nova = false;
  }

  private mola(qual: 0 | 1, dt: number, chao: number, quer: number, noChao: boolean, curso: number): void {
    const r = this.rodas[qual];
    if (this.nova || Math.abs(chao - r.chao) > S.mudouDeLugar) {
      r.chao = chao;
      r.v = 0;
      r.afunda = limitar(quer, -curso * S.estica, curso);
      r.corpo = chao - r.afunda;
      return;
    }
    const subiu = (chao - r.chao) / dt;
    r.chao = chao;
    if (!noChao) {
      // No ar as rodas pendem, e o corpo cai junto com a moto.
      r.afunda += (-curso * S.estica - r.afunda) * suavizar(9, dt);
      r.v = subiu;
      r.corpo = chao - r.afunda;
      return;
    }
    const nome = qual === 0 ? 'frente' : 'tras';
    const w = S.frequencia[nome];
    const fim = Math.max(0, r.afunda - curso * S.batente.de);
    const empurra = w * w * (r.afunda - quer + fim * S.batente.dureza);
    const segura = 2 * S.amortecedor[nome] * w * (limitar(subiu, -S.tranco, S.tranco) - r.v);
    r.v += (empurra + segura) * dt;
    r.corpo += r.v * dt;
    const afunda = chao - r.corpo;
    r.afunda = limitar(afunda, -curso * S.estica, curso);
    if (r.afunda !== afunda) {
      // Chegou ao fim do curso: o corpo passa a andar junto com a roda.
      r.corpo = chao - r.afunda;
      r.v = limitar(subiu, -S.tranco, S.tranco);
    }
  }
}

/** Ondulação do asfalto a esta distância andada, de -1 a 1, sem repetir à vista. */
const ondula = (d: number): number => Math.sin(d * 1.7) * Math.sin(d * 0.61 + 1) * 0.65 + Math.sin(d * 4.3 + 2) * 0.35;
