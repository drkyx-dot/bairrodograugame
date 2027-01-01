import { AUTOMATICO as A, NIVEIS_QUALIDADE, type NivelQualidade } from '../config/qualidade';

/** O que a medição precisa saber de cada quadro de jogo. */
export interface QuadroMedido {
  /** Duração do quadro e quanto dela o jogo passou fazendo conta (s). */
  dt: number;
  trabalho: number;
  /** Duração pretendida (s). */
  alvo: number;
  /** A resolução adaptável já teve de baixar? Já chegou ao mínimo? */
  baixou: boolean;
  noMinimo: boolean;
}

/**
 * Escolhe o nível de qualidade no celular enquanto a pessoa joga. Começa no mais leve; sobrando tempo, experimenta o
 * seguinte e volta atrás se ficar lento. Cada decisão é tomada uma vez só: nada de ficar subindo e descendo.
 * Nunca roda quando a pessoa escolheu a qualidade nas opções.
 */
export class NivelAutomatico {
  private tempo = 0;
  private quadros = 0;
  private trabalho = 0;
  private descanso: number = A.aquecer;
  private ruins = 0;
  private boas = 0;
  private aprovadas = 0;
  /** Acabou de subir: qualquer lentidão desfaz. */
  private emProva = false;

  /** `decidido`: já experimentou subir neste aparelho; dali em diante só desce, se ficar lento demais. */
  constructor(public nivel: NivelQualidade, public decidido: boolean) {}

  /** Chame a cada quadro de jogo. Devolve o nível a usar quando for hora de trocar; senão, null. */
  passo({ dt, trabalho, alvo, baixou, noMinimo }: QuadroMedido): NivelQualidade | null {
    if (dt <= 0 || dt > A.quadroIgnorado) return null;
    if (this.descanso > 0) {
      this.descanso -= dt;
      return null;
    }
    this.tempo += dt;
    this.trabalho += trabalho;
    this.quadros++;
    if (this.tempo < A.janela) return null;
    const media = this.tempo / this.quadros;
    const ocupado = this.trabalho / this.quadros / alvo;
    this.tempo = this.quadros = this.trabalho = 0;
    const lento = media > alvo * A.lento;
    const folgado = media < alvo * A.bom && ocupado < A.ocupado && !baixou;

    this.ruins = lento && (this.emProva || noMinimo) ? this.ruins + 1 : 0;
    this.boas = folgado ? this.boas + 1 : 0;
    if (this.ruins >= A.janelasParaDescer) return this.mudar(-1);
    if (this.emProva) {
      // Passou na prova mesmo sem sobrar muito: basta não ficar lento.
      if (!lento && ++this.aprovadas >= A.janelasDeProva) {
        this.emProva = false;
        this.decidido = true;
      }
      return null;
    }
    // Em 30 FPS a pessoa quer poupar bateria: não pesa mais.
    if (!this.decidido && this.boas >= A.janelasParaSubir && alvo < A.alvoMaximoParaSubir) return this.mudar(1);
    return null;
  }

  /** Desce um nível já, sem medir: o vídeo caiu. Devolve false se já está no mais leve. */
  rebaixar(): boolean {
    return this.nivel !== NIVEIS_QUALIDADE[0] && this.mudar(-1) !== null;
  }

  private mudar(passo: 1 | -1): NivelQualidade | null {
    this.ruins = this.boas = this.aprovadas = 0;
    const i = NIVEIS_QUALIDADE.indexOf(this.nivel) + passo;
    const novo = NIVEIS_QUALIDADE[i];
    if (!novo || i > NIVEIS_QUALIDADE.indexOf(A.maximo)) {
      this.decidido = true;
      return null;
    }
    this.nivel = novo;
    this.emProva = passo > 0;
    if (passo < 0) this.decidido = true;
    this.descanso = A.acomodar;
    return novo;
  }
}
