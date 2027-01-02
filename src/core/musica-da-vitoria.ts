import { MUSICA_DO_GOLPE as M } from '../config/golpes';

/** A música da comemoração do golpe: começa em `M.comeca`, repete dali e para quando a tela do resultado fecha. */
export class MusicaDaVitoria {
  private readonly volume: GainNode;
  private arquivo: HTMLAudioElement | null = null;
  private buscando = false;
  private destravada = false;
  private quer = false;
  private esperando = false;
  private parada: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly c: AudioContext, saida: AudioNode) {
    this.volume = c.createGain();
    this.volume.gain.value = 0;
    this.volume.connect(saida);
  }

  get tocando(): boolean {
    return this.quer;
  }

  /**
   * Busca o arquivo antes da hora. Chame em toques da pessoa: celulares só deixam tocar sozinho depois o que já
   * começou uma vez dentro de um toque.
   */
  preparar(): void {
    if (this.arquivo) this.destravar(this.arquivo);
    else if (!this.buscando) void this.buscar();
  }

  tocar(): void {
    clearTimeout(this.parada);
    this.quer = true;
    this.esperando = false;
    if (this.arquivo) this.comecar(this.arquivo);
    else this.preparar(); // ainda chegando: começa assim que der
  }

  /** Some em um instante, sem estalo. */
  parar(): void {
    if (!this.quer) return;
    this.quer = this.esperando = false;
    this.volume.gain.setTargetAtTime(0, this.c.currentTime, M.some / 4);
    clearTimeout(this.parada);
    this.parada = setTimeout(() => this.arquivo?.pause(), M.some * 1000);
  }

  /** O jogo parou: a música espera no mesmo ponto. */
  calar(): void {
    if (!this.quer) return;
    this.esperando = true;
    this.arquivo?.pause();
  }

  /** O jogo voltou. */
  voltar(): void {
    if (!this.esperando) return;
    this.esperando = false;
    this.arquivo?.play().catch(() => undefined);
  }

  /** Lê o arquivo inteiro para a memória: assim ele começa no meio na hora, mesmo que o servidor só o mande do início. */
  private async buscar(): Promise<void> {
    this.buscando = true;
    try {
      const r = await fetch(`${import.meta.env.BASE_URL}assets/sons/${M.arquivo}`);
      if (!r.ok) throw new Error(`resposta ${r.status}`);
      const a = new Audio(URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/mpeg' })));
      a.preload = 'auto';
      a.addEventListener('ended', () => {
        if (this.quer) this.comecar(a);
      });
      this.c.createMediaElementSource(a).connect(this.volume);
      this.arquivo = a;
      if (this.quer && !this.esperando) this.comecar(a);
    } catch (erro) {
      // Sem a música, a comemoração segue com a risada e o som de conquista. Tenta de novo na próxima ligação.
      console.warn(`${M.arquivo} não abriu.`, erro);
    } finally {
      this.buscando = false;
    }
  }

  private comecar(a: HTMLAudioElement): void {
    a.currentTime = M.comeca;
    this.volume.gain.setTargetAtTime(M.volume, this.c.currentTime, 0.02);
    a.play().catch(() => undefined); // interrompida por quem fechou a tela na mesma hora
  }

  private destravar(a: HTMLAudioElement): void {
    if (this.destravada || this.quer) return;
    this.destravada = true;
    // Em silêncio: o volume só abre em `comecar`.
    a.play().then(() => {
      if (!this.quer) a.pause();
    }, () => (this.destravada = false));
  }
}
