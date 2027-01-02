import { RONCO_GRAVADO as B, RONCOS, type Ronco } from '../config/ajustes';

/** Explosões por segundo neste giro. */
export function fogoDoMotor(ronco: Ronco, giro: number): number {
  const { rpmLento, rpmMaximo, voltas } = RONCOS[ronco];
  const parte = (giro - B.giroLento) / (1 - B.giroLento);
  return (rpmLento + (rpmMaximo - rpmLento) * Math.min(1, Math.max(0, parte))) / 60 / voltas;
}

/** Quanto toca de cada gravação: só as duas vizinhas do giro atual, passando de uma para a outra sem buraco. */
export function misturaDoRonco(ronco: Ronco, fogo: number): number[] {
  const notas = RONCOS[ronco].gravacoes.map((g) => g.fogo);
  const acima = notas.findIndex((n) => n >= fogo);
  return notas.map((_, i) => {
    if (acima <= 0) return i === (acima === 0 ? 0 : notas.length - 1) ? 1 : 0;
    if (i !== acima && i !== acima - 1) return 0;
    const baixa = notas[acima - 1]!;
    const parte = Math.log(fogo / baixa) / Math.log(notas[acima]! / baixa);
    return i === acima ? Math.sin((parte * Math.PI) / 2) : Math.cos((parte * Math.PI) / 2);
  });
}

/** Ronco feito de gravações de um motor de verdade, uma para cada faixa de giro. */
export class RoncoGravado {
  private vozes: { fonte: AudioBufferSourceNode; volume: GainNode; fogo: number }[] = [];
  private pedido = false;
  private readonly filtro: BiquadFilterNode;
  private readonly volume: GainNode;
  private readonly estalo: AudioBuffer;
  private gasAntes = 0;
  private proximoEstalo = 0;

  constructor(private readonly c: BaseAudioContext, private readonly saida: AudioNode, private readonly qual: Ronco) {
    this.filtro = c.createBiquadFilter();
    this.filtro.type = 'lowpass';
    this.volume = c.createGain();
    this.volume.gain.value = 0;
    this.filtro.connect(this.volume).connect(saida);
    this.estalo = c.createBuffer(1, Math.floor(c.sampleRate * 0.09), c.sampleRate);
    const dados = this.estalo.getChannelData(0);
    for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * Math.exp((-i / c.sampleRate) * 55);
  }

  /** Falso enquanto as gravações não chegam (ou se não chegarem): até lá, toca o motor feito por código. */
  get pronto(): boolean {
    return this.vozes.length > 0;
  }

  /** Baixa as gravações na primeira vez que o motor é usado. */
  async carregar(): Promise<void> {
    if (this.pedido) return;
    this.pedido = true;
    try {
      const { gravacoes } = RONCOS[this.qual];
      const sons = await Promise.all(gravacoes.map(async (g) => {
        const r = await fetch(`${import.meta.env.BASE_URL}assets/sons/${g.arquivo}`);
        if (!r.ok) throw new Error(`${g.arquivo}: ${r.status}`);
        return this.c.decodeAudioData(await r.arrayBuffer());
      }));
      const inicio = this.c.currentTime + 0.05;
      this.vozes = sons.map((som, i) => {
        const { fogo, explosoes } = gravacoes[i]!;
        const fonte = this.c.createBufferSource();
        fonte.buffer = som;
        fonte.loop = true;
        // O arquivo tem uma sobra repetida de cada lado, então o laço fecha sem estalo.
        fonte.loopStart = B.sobra;
        fonte.loopEnd = B.sobra + explosoes / fogo;
        const volume = this.c.createGain();
        volume.gain.value = 0;
        fonte.connect(volume).connect(this.filtro);
        // Todas começam juntas e mudam de velocidade juntas: as explosões continuam casadas entre elas.
        fonte.start(inicio, B.sobra);
        return { fonte, volume, fogo };
      });
    } catch (erro) {
      console.warn('Ronco gravado não carregou; fica o som feito por código.', erro);
    }
  }

  /** `volume` já inclui o do escapamento. `gas` de 0 a 1. */
  tocar(giro: number, gas: number, volume: number, tom: number): void {
    const t = this.c.currentTime;
    const banco = RONCOS[this.qual];
    const fogo = fogoDoMotor(this.qual, giro);
    const partes = misturaDoRonco(this.qual, fogo);
    this.vozes.forEach((v, i) => {
      v.fonte.playbackRate.setTargetAtTime((fogo * tom) / v.fogo, t, B.resposta);
      v.volume.gain.setTargetAtTime(partes[i]!, t, B.resposta);
    });
    // Sem acelerar, o escape fica abafado; com gás, abre e encorpa.
    this.filtro.frequency.setTargetAtTime(banco.abafado + gas * banco.abreGas + giro * banco.abreGiro, t, 0.06);
    this.volume.gain.setTargetAtTime(volume * banco.volume, t, 0.045);
    if (this.gasAntes > 0.5 && gas < 0.1 && giro > B.giroEstalo && t > this.proximoEstalo) this.estalar(volume * banco.volume);
    this.gasAntes = gas;
  }

  /** Estalos surdos no escape, quando o acelerador fecha com o giro alto. */
  private estalar(volume: number): void {
    const t = this.c.currentTime;
    this.proximoEstalo = t + B.esperaEstalo;
    const quantos = 1 + Math.floor(Math.random() * B.maximoEstalos);
    for (let i = 0; i < quantos; i++) {
      const fonte = this.c.createBufferSource();
      fonte.buffer = this.estalo;
      const corpo = this.c.createBiquadFilter();
      corpo.type = 'bandpass';
      corpo.frequency.value = 190 + Math.random() * 130;
      corpo.Q.value = 0.9;
      const forca = this.c.createGain();
      forca.gain.value = volume * B.volumeEstalo * (0.6 + Math.random() * 0.4);
      fonte.connect(corpo).connect(forca).connect(this.saida);
      fonte.start(t + 0.05 + i * (0.07 + Math.random() * 0.07));
    }
  }

  calar(): void {
    this.gasAntes = 0;
    this.volume.gain.setTargetAtTime(0, this.c.currentTime, 0.05);
  }
}
