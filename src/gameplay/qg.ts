import { QG as K } from '../config/golpes';

/** Quanto a pessoa já sabe da "profissão": sobe a cada ligação bem-sucedida. */
export function maestria(golpes: number): { nivel: number; nome: string; faltam: number | null; premio: [number, number] } {
  let nivel = 0;
  while (nivel + 1 < K.maestria.length && golpes >= K.maestria[nivel + 1]!.golpes) nivel++;
  const t = nivel / (K.maestria.length - 1);
  const proxima = K.maestria[nivel + 1];
  return {
    nivel,
    nome: K.maestria[nivel]!.nome,
    faltam: proxima ? proxima.golpes - golpes : null,
    premio: [
      Math.round(K.pisoInicial + (K.pisoFinal - K.pisoInicial) * t),
      Math.round(K.tetoInicial + (K.tetoFinal - K.tetoInicial) * t),
    ],
  };
}

/** Histórias mais difíceis chegam mais perto do teto. */
export function premioDaHistoria(dificuldade: 1 | 2 | 3, golpes: number): [number, number] {
  const [piso, teto] = maestria(golpes).premio;
  const cem = (v: number): number => Math.round(v / 100) * 100;
  return [cem(piso), cem(piso + (teto - piso) * (K.partePorDificuldade[dificuldade] ?? 1))];
}

export type RespostaQg = 'ligar' | 'avisar' | 'invadido' | 'fechado';

/** O telefone precisa esfriar entre uma ligação e outra; insistir pode trazer a Polícia Federal. */
export class Qg {
  /** Segundos até o telefone esfriar. */
  quente = 0;
  /** Segundos até o QG reabrir depois de uma invasão. */
  fechado = 0;
  private insistindo = 0;

  constructor(private readonly sorteio: () => number) {}

  passo(dt: number): void {
    this.quente = Math.max(0, this.quente - dt);
    this.fechado = Math.max(0, this.fechado - dt);
    this.insistindo = Math.max(0, this.insistindo - dt);
  }

  /** O jogador pediu para ligar. Com o telefone quente, o primeiro pedido só avisa. */
  tentar(): RespostaQg {
    if (this.fechado > 0) return 'fechado';
    if (this.quente === 0) return 'ligar';
    if (this.insistindo === 0) {
      this.insistindo = K.tempoInsistir;
      return 'avisar';
    }
    this.insistindo = 0;
    if (this.sorteio() >= K.chanceInvasao) return 'ligar';
    this.fechado = K.fechado;
    this.quente = 0;
    return 'invadido';
  }

  /** Terminou uma ligação: o telefone esquenta. */
  ligou(): void {
    this.quente += K.esfriar;
  }
}

export const relogio = (s: number): string => `${Math.floor(Math.ceil(s) / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`;
