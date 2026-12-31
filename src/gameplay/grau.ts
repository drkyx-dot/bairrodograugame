import { GRAU as G, type FichaMoto } from '../config/ajustes';

/** Regras do grau, sem desenho nem colisão, para poder testar. */
export interface EstadoGrau {
  /** Ângulo da frente: 0 = roda no chão. */
  th: number;
  /** Velocidade desse ângulo (rad/s). */
  giro: number;
  /** Duração e pontos do grau atual. Só valem ao pousar. */
  tempo: number;
  pontos: number;
  emPe: boolean;
}

export interface ComandoGrau {
  gas: number;
  puxar: number;
  freioTraseiro: number;
  freioDianteiro: number;
  /** Guidão, de -1 a 1. */
  guidao: number;
  umaMao: boolean;
  /** Verdadeiro só no passo em que o botão foi apertado. */
  alternarEmPe: boolean;
  velocidade: number;
  noChao: boolean;
}

export type EventoGrau =
  | { tipo: 'virou'; perdidos: number }
  | { tipo: 'pousou'; tempo: number; pontos: number; giro: number }
  | null;

export const grauInicial = (): EstadoGrau => ({ th: 0, giro: 0, tempo: 0, pontos: 0, emPe: false });

export const frenteNoAr = (e: EstadoGrau): boolean => e.th > G.anguloNoAr;
const pontuando = (e: EstadoGrau): boolean => e.th > G.anguloPontua;

export const combo = (tempo: number): number => Math.min(G.comboMaximo, 1 + Math.floor(tempo / G.segundosPorCombo));

/** Manobras sendo feitas agora e o multiplicador delas. */
export function manobras(e: EstadoGrau, c: Pick<ComandoGrau, 'guidao' | 'umaMao'>): { nomes: string[]; bonus: number } {
  const nomes: string[] = [];
  let bonus = 1;
  if (!pontuando(e)) return { nomes, bonus };
  const somar = (ativa: boolean, nome: string, valor: number): void => {
    if (!ativa) return;
    nomes.push(nome);
    bonus *= valor;
  };
  somar(e.th > G.anguloRL, 'RL', G.bonusRL);
  somar(e.emPe, 'Em pé', G.bonusEmPe);
  somar(c.umaMao, 'Uma mão', G.bonusUmaMao);
  somar(Math.abs(c.guidao) > G.guidaoCurva, 'Curva', G.bonusCurva);
  return { nomes, bonus };
}

/** Avança um passo da física. Altera `e` e devolve o que aconteceu. */
export function moverGrau(e: EstadoGrau, c: ComandoGrau, moto: FichaMoto, dt: number): EventoGrau {
  const noAr = frenteNoAr(e);
  if (c.alternarEmPe && pontuando(e)) e.emPe = !e.emPe;

  const erro = e.th - G.equilibrio;
  const instavel = G.gravidade * (Math.abs(erro) < moto.folga ? G.forcaNaFolga : 1) * (e.emPe ? G.instavelEmPe : 1);
  let aceleracao = instavel * Math.sin(erro);
  if (noAr || c.velocidade > G.velMinima) aceleracao += c.gas * G.gas * moto.levanta + c.puxar * G.puxar;
  aceleracao -= c.freioTraseiro * G.freioTraseiro;
  if (noAr) aceleracao -= c.freioDianteiro * G.freioDianteiro;

  e.giro = (e.giro + aceleracao * dt) * Math.exp(-G.amortecimento * dt);
  e.th += e.giro * dt;

  if (e.th > G.tombo) {
    const perdidos = e.pontos;
    Object.assign(e, { tempo: 0, pontos: 0, emPe: false });
    return { tipo: 'virou', perdidos };
  }
  if (e.th <= 0) {
    const pouso = { tipo: 'pousou', tempo: e.tempo, pontos: e.pontos, giro: -e.giro } as const;
    Object.assign(e, { th: 0, giro: 0, tempo: 0, pontos: 0, emPe: false });
    return noAr || pouso.tempo > 0 ? { ...pouso, pontos: pouso.tempo >= G.tempoMinimo ? pouso.pontos : 0 } : null;
  }
  if (pontuando(e) && c.velocidade > G.velMinima && c.noChao) {
    e.tempo += dt;
    e.pontos += dt * (G.pontosBase + c.velocidade) * G.pontosFator * combo(e.tempo) * manobras(e, c).bonus;
  }
  return null;
}
