import { RESOLUCAO as R } from '../config/qualidade';

/**
 * Resolução que se adapta ao computador. Se os quadros demoram de forma sustentada, desenha com menos pixels, aos
 * poucos; se sobra tempo por bastante tempo, tenta devolver um passo. Para não ficar indo e voltando, cada tentativa
 * de subir que dá errado dobra a espera até a próxima. E, se nem no mínimo melhorou, o gargalo não é a placa de
 * vídeo: devolve a nitidez toda.
 */
export class ResolucaoAdaptavel {
  /** De `R.minima` a 1. */
  escala = 1;
  private tempo = 0;
  private quadros = 0;
  private lento = 0;
  private folgado = 0;
  private descanso = 0;
  /** Duração média quando começou a baixar. */
  private antesDeBaixar = 0;
  private esperaParaSubir: number = R.esperaParaSubir;
  /** Tempo desde que subiu, enquanto ainda pode dar errado. */
  private aposta = Infinity;

  /** Chame a cada quadro de jogo, com a duração real dele (s). Devolve true quando a escala mudou. */
  passo(dt: number): boolean {
    // Travada isolada (carregamento, troca de aba) não diz nada sobre a placa de vídeo.
    if (dt <= 0 || dt > R.quadroIgnorado) return false;
    if (this.descanso > 0) {
      this.descanso -= dt;
      return false;
    }
    this.tempo += dt;
    this.quadros++;
    if (this.tempo < R.janela) return false;
    const media = this.tempo / this.quadros;
    const janela = this.tempo;
    this.tempo = this.quadros = 0;
    this.aposta += janela;
    this.lento = media > R.quadroLento ? this.lento + janela : 0;
    this.folgado = media < R.quadroBom ? this.folgado + janela : 0;

    if (this.lento >= R.esperaParaBaixar) return this.baixar(media);
    if (this.folgado >= R.esperaParaSubir) this.antesDeBaixar = 0;
    if (this.folgado >= this.esperaParaSubir && this.escala < 1) {
      this.aposta = 0;
      return this.mudar(this.escala + R.passo);
    }
    return false;
  }

  private baixar(media: number): boolean {
    // Tinha acabado de subir e ficou lento: a escala anterior era a certa.
    if (this.aposta < R.esperaParaSubir) this.esperaParaSubir = Math.min(this.esperaParaSubir * 2, R.esperaMaxima);
    this.aposta = Infinity;
    if (this.antesDeBaixar === 0) this.antesDeBaixar = media;
    if (this.escala > R.minima) return this.mudar(this.escala - R.passo);
    if (media < this.antesDeBaixar * R.melhoraMinima) {
      this.lento = 0;
      return false;
    }
    this.antesDeBaixar = 0;
    this.descanso = R.esperaMaxima;
    return this.mudar(1);
  }

  private mudar(escala: number): boolean {
    // Arredonda para não acumular erro de soma.
    this.escala = Math.round(Math.min(1, Math.max(R.minima, escala)) * 100) / 100;
    this.lento = this.folgado = 0;
    // O quadro em que a tela muda de tamanho demora mais: não conta.
    this.descanso = Math.max(this.descanso, R.acomodar);
    return true;
  }
}
