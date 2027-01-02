import { BAILE } from '../config/baile';
import { BATIDAO, comporBatidao } from './batidao';

/** Segundos até tentar de novo, se o navegador não deixou a música começar. */
const TENTAR = 2;

/**
 * A música saindo das caixas: mais baixa e abafada de longe. Toca o arquivo de `BAILE.musica` aos poucos, sem abrir
 * a música inteira na memória; sem arquivo, ou se ele falhar, toca o batidão feito por código.
 */
export class SomDoBaile {
  private readonly volume: GainNode;
  private readonly filtro: BiquadFilterNode;
  private arquivo: HTMLAudioElement | null = null;
  private tentarEm = 0;
  private som: AudioBuffer | null = null;
  private fonte: AudioBufferSourceNode | null = null;
  private inicio = 0;

  constructor(private readonly c: AudioContext, saida: AudioNode) {
    this.filtro = c.createBiquadFilter();
    this.filtro.type = 'lowpass';
    this.volume = c.createGain();
    this.volume.gain.value = 0;
    this.filtro.connect(this.volume).connect(saida);
  }

  /** Quantas batidas já tocaram, para a dança. Null: ainda não começou. */
  get batida(): number | null {
    if (this.c.state !== 'running') return null;
    if (this.fonte) return Math.max(0, ((this.c.currentTime - this.inicio) * BATIDAO.bpm) / 60);
    const a = this.arquivo;
    return a && !a.paused && a.currentTime > 0 ? Math.max(0, ((a.currentTime - BAILE.primeiraBatida) * BAILE.bpm) / 60) : null;
  }

  /** `distancia` até as caixas; null quando não há baile. Chame a cada quadro. */
  atualizar(distancia: number | null): void {
    const perto = distancia === null ? 0 : Math.max(0, 1 - distancia / BAILE.alcance);
    const t = this.c.currentTime;
    this.volume.gain.setTargetAtTime(perto ** 2 * BAILE.volume, t, 0.15);
    const [longe, colado] = BAILE.abafado;
    this.filtro.frequency.setTargetAtTime(longe * (colado / longe) ** (perto ** 1.5), t, 0.15);
    if (perto > 0) this.tocar();
    else this.parar();
  }

  /** O jogo parou: a música espera no mesmo ponto. */
  calar(): void {
    this.volume.gain.setTargetAtTime(0, this.c.currentTime, 0.04);
    this.arquivo?.pause();
  }

  private tocar(): void {
    if (this.fonte) return;
    if (!this.arquivo && !this.som) this.preparar();
    if (this.arquivo) {
      if (!this.arquivo.paused || this.c.currentTime < this.tentarEm) return;
      this.tentarEm = this.c.currentTime + TENTAR;
      this.arquivo.play().catch(() => undefined); // recusado ou interrompido: tenta de novo daqui a pouco
      return;
    }
    this.fonte = this.c.createBufferSource();
    this.fonte.buffer = this.som;
    this.fonte.loop = true;
    this.fonte.connect(this.filtro);
    this.inicio = this.c.currentTime + 0.05;
    this.fonte.start(this.inicio);
  }

  private parar(): void {
    this.arquivo?.pause();
    this.tentarEm = 0;
    this.fonte?.stop(this.c.currentTime + 0.8);
    this.fonte = null;
  }

  private preparar(): void {
    if (!BAILE.musica) {
      this.compor();
      return;
    }
    const a = new Audio(`${import.meta.env.BASE_URL}assets/sons/${BAILE.musica}`);
    a.loop = true;
    a.preload = 'auto';
    a.addEventListener('error', () => {
      if (this.arquivo !== a) return;
      console.warn(`${BAILE.musica} não abriu. Tocando o batidão do jogo.`);
      this.arquivo = null;
      this.compor();
    });
    this.c.createMediaElementSource(a).connect(this.filtro);
    this.arquivo = a;
  }

  private compor(): void {
    const taxa = 22050;
    const dados = comporBatidao(taxa);
    this.som = this.c.createBuffer(1, dados.length, taxa);
    this.som.copyToChannel(dados, 0);
  }
}
