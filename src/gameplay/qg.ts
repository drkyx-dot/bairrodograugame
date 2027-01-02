import { QG as K, type Historia } from '../config/golpes';

/** Quanto a pessoa já sabe da "profissão": sobe a cada ligação bem-sucedida. */
export function maestria(golpes: number): { nivel: number; nome: string; faltam: number | null } {
  let nivel = 0;
  while (nivel + 1 < K.maestria.length && golpes >= K.maestria[nivel + 1]!.golpes) nivel++;
  const proxima = K.maestria[nivel + 1];
  return { nivel, nome: K.maestria[nivel]!.nome, faltam: proxima ? proxima.golpes - golpes : null };
}

/** Quantas ligações faltam dar certo para este golpe aparecer liberado na grade. Zero = já pode. */
export const faltamPara = (h: Historia, golpes: number): number => Math.max(0, (K.maestria[h.nivel]?.golpes ?? 0) - golpes);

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
