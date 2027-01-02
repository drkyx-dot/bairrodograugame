import { BLITZ as B, FALAS_BLITZ as F, ITENS, type ItemIlegal } from '../config/blitz';
import { DELEGACIA, type TipoCrime } from '../config/policia';

export const NOME_DA_BLITZ = 'Blitz do bairro';
const SEM_CNH = 'Dirigir sem CNH';
const SEM_CAPACETE = 'Pilotar sem capacete';
/** Tudo que pode estar escrito em uma multa da blitz. */
export const MOTIVOS_DA_BLITZ: readonly string[] = [SEM_CNH, SEM_CAPACETE, ...Object.values(ITENS).map((i) => i.nome)];

/** O que o policial vê quando para alguém. */
export interface SituacaoRevista {
  cnh: boolean;
  /** Já levou o aviso por falta de CNH em outra blitz. */
  avisado: boolean;
  semCapacete: boolean;
  /** O veículo é roubado. */
  roubado: boolean;
  itens: readonly ItemIlegal[];
}

export interface Revista {
  falas: string[];
  multas: { nome: string; valor: number }[];
  /** Levou o primeiro aviso agora. */
  avisou: boolean;
  /** Vai para a delegacia: por quê. */
  preso: TipoCrime | null;
  /** Ficam com a mochila dele. */
  toma: boolean;
}

/** Decide o resultado da revista e o que cada um fala. Sem tela. */
export function revistar(s: SituacaoRevista, sorteio: () => number = Math.random): Revista {
  const um = (l: readonly string[]): string => l[Math.min(l.length - 1, Math.floor(sorteio() * l.length))]!;
  const r: Revista = { falas: [um(F.ola)], multas: [], avisou: false, preso: null, toma: false };
  if (s.roubado) {
    r.falas.push(...F.roubada);
    return { ...r, preso: 'receptacao', toma: true };
  }
  if (s.cnh) r.falas.push(...F.cnh);
  else if (!s.avisado) {
    r.falas.push(...F.aviso);
    r.avisou = true;
  } else {
    r.falas.push(...F.semCnh);
    r.multas.push({ nome: SEM_CNH, valor: DELEGACIA.multaSemCnh });
  }
  if (s.semCapacete) {
    r.falas.push(...F.capacete);
    r.multas.push({ nome: SEM_CAPACETE, valor: B.multas.semCapacete });
  }
  if (s.itens.length === 0) r.falas.push(...F.limpa);
  else {
    r.toma = true;
    r.falas.push(...F.mochila);
    for (const i of s.itens) r.falas.push(ITENS[i].pergunta, `> ${ITENS[i].resposta}`);
    if (s.itens.length >= B.itensParaPrender) {
      r.falas.push(...F.preso);
      // Na delegacia a conta é uma só: as multas daqui não se somam às de lá.
      return { ...r, multas: [], preso: 'itemIlegal' };
    }
    r.falas.push(...F.toma);
    r.multas.push({ nome: ITENS[s.itens[0]!].nome, valor: B.multas.porItem });
  }
  r.falas.push(um(r.multas.length ? F.multado : F.livre));
  return r;
}

export interface QuemPassa {
  /** Posição ao longo da rua, a partir do meio da blitz, e para o lado (m). */
  ao: number;
  lado: number;
  /** Velocidade ao longo da rua, com sinal, e total (m/s). */
  rumo: number;
  velocidade: number;
  dirigindo: boolean;
  /** Já tem polícia atrás dele. */
  procurado: boolean;
}

/** Quem manda parar, quem parou e quem passou direto. Sem tela. */
export class Abordagem {
  fase: 'livre' | 'mandando' | 'revista' | 'liberado' = 'livre';
  /** Para que lado da rua ele ia quando mandaram parar: 1 ou -1. */
  sentido = 1;
  private t = 0;

  passo(p: QuemPassa, meiaRua: number, dt: number): 'mandou' | 'parou' | 'fugiu' | null {
    this.t += dt;
    const naRua = Math.abs(p.lado) < meiaRua + 1.5;
    if (this.fase === 'livre') {
      const vindo = p.ao * p.rumo < 0 && Math.abs(p.rumo) > 1;
      if (!p.dirigindo || p.procurado || !naRua || !vindo || Math.abs(p.ao) > B.manda) return null;
      this.sentido = Math.sign(p.rumo);
      this.fase = 'mandando';
      return 'mandou';
    }
    if (this.fase === 'mandando') {
      if (!p.dirigindo || p.procurado || Math.abs(p.lado) > meiaRua + 9 || p.ao * this.sentido < -B.manda - 14) {
        this.fase = 'livre';
        return null;
      }
      if (Math.abs(p.ao) < B.zona && p.velocidade < B.parado) {
        this.fase = 'revista';
        return 'parou';
      }
      if (p.ao * this.sentido > B.fuga) {
        this.liberar();
        return 'fugiu';
      }
      return null;
    }
    if (this.fase === 'liberado' && this.t > B.descanso && Math.abs(p.ao) > B.manda + 10) this.fase = 'livre';
    return null;
  }

  liberar(): void {
    this.fase = 'liberado';
    this.t = 0;
  }
}
