import { DESTRAVAR } from '../config/destravar';
import { SONS as S } from '../config/efeitos';
import { HELICOPTERO } from '../config/helicoptero';
import type { Piso } from '../world/piso';

/** Sons curtos e contínuos feitos por código: pneu, vento, passos, dinheiro, bichos... */
export class EfeitosSonoros {
  private readonly chiado: AudioBuffer;
  private readonly continuos = new Map<string, { volume: GainNode; filtro: BiquadFilterNode }>();
  private proximoBicho = 2;
  private proximoAlarme = 0;
  private helice: GainNode | null = null;

  constructor(
    private readonly c: BaseAudioContext,
    private readonly saida: AudioNode,
    private readonly saidaAmbiente: AudioNode,
  ) {
    this.chiado = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const dados = this.chiado.getChannelData(0);
    for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
  }

  /** Pneu escorregando: agudo no asfalto, chiado grave na terra. `forca` de 0 a 1. */
  derrapar(forca: number, piso: Piso): void {
    const solto = piso === 'terra' || piso === 'areia';
    this.continuo('derrapada', 'bandpass', solto ? 420 : 1150 + forca * 250, solto ? 0.8 : 7, forca * S.derrapada * (solto ? 0.7 : 1), this.saida);
  }

  vento(velocidade: number): void {
    const k = Math.min(1, Math.abs(velocidade) / S.velVento);
    this.continuo('vento', 'bandpass', 260 + k * 700, 0.5, k * k * S.vento, this.saidaAmbiente);
  }

  /** Metal raspando no chão. */
  raspar(forca: number): void {
    this.continuo('raspada', 'bandpass', 3100, 2.5, forca * S.raspada, this.saida);
  }

  passo(piso: Piso, correndo: boolean): void {
    const [freq, dura] = piso === 'areia' ? [700, 0.11] : piso === 'terra' ? [520, 0.08] : [1500, 0.045];
    this.sopro(freq * (0.85 + Math.random() * 0.3), 0.9, dura, S.passo * (correndo ? 1 : 0.6));
  }

  marcha(): void {
    this.sopro(2300, 2, 0.03, S.marcha);
    this.tom('triangle', 170, 90, 0.06, S.marcha);
  }

  /** Estouro no escapamento ao soltar o acelerador em giro alto. */
  estouro(): void {
    const vezes = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < vezes; i++) this.sopro(330 + Math.random() * 260, 0.9, 0.07, S.estouro * (0.5 + Math.random() * 0.5), 0.08 + i * (0.06 + Math.random() * 0.07));
  }

  dinheiro(): void {
    [988, 1319, 1760].forEach((f, i) => this.tom('sine', f, f, 0.22, S.dinheiro, i * 0.07));
  }

  aviso(): void {
    this.tom('sine', 660, 780, 0.12, S.aviso);
  }

  /** Subiu uma estrela de procurado. */
  estrela(): void {
    [440, 349, 440].forEach((f, i) => this.tom('square', f, f, 0.1, S.estrela * 0.5, i * 0.12));
  }

  /** Passo do tutorial, missão ou desafio cumprido. */
  conquista(): void {
    [523, 659, 784, 1047].forEach((f, i) => this.tom('triangle', f, f, 0.24, S.dinheiro, i * 0.08));
  }

  /** Preso: pancada grave e um acorde que desce devagar. */
  preso(): void {
    this.tom('sine', 95, 34, 1.6, S.preso);
    this.sopro(180, 0.7, 0.5, S.preso * 0.8);
    [220, 261.6, 311.1].forEach((f) => this.tom('triangle', f, f * 0.84, 3.4, S.preso * 0.3, 0.9));
  }

  /** Tiro no morro: estalo seco e o eco. `perto` de 0 a 1. */
  tiro(perto: number): void {
    this.sopro(1900 + Math.random() * 500, 0.5, 0.06, S.tiro * perto);
    this.tom('triangle', 190, 45, 0.11, S.tiro * perto);
    this.sopro(480, 0.6, 0.32, S.tiro * perto * 0.3, 0.09);
  }

  /** Obturador do radar. */
  radar(): void {
    this.sopro(5200, 1.5, 0.03, S.radar);
    this.sopro(3600, 1.5, 0.05, S.radar, 0.07);
    this.tom('sine', 2600, 6200, 0.5, S.radar * 0.12, 0.1);
  }

  /** Mensagem nova no celular. */
  mensagem(): void {
    [1175, 1568].forEach((f, i) => this.tom('sine', f, f, 0.14, S.aviso, i * 0.13));
  }

  /** Cassetete cortando o ar. */
  golpe(): void {
    this.sopro(1400, 0.8, 0.12, S.marcha * 1.5);
  }

  /** Pino da fechadura: um estalo de metal; aberta, o trinco inteiro. */
  fechadura(som: 'certo' | 'errou' | 'abriu'): void {
    if (som === 'errou') {
      this.tom('square', 150, 90, 0.16, S.aviso * 0.5);
      return;
    }
    this.sopro(3200, 4, 0.04, S.marcha * 2);
    this.tom('triangle', 900, 620, 0.07, S.marcha * 1.4);
    if (som === 'abriu') this.sopro(700, 1.5, 0.12, S.capacete, 0.09);
  }

  /** Alarme de veículo a tantos metros. Chame a cada quadro enquanto ele toca. */
  alarme(distancia: number, dt: number): void {
    this.proximoAlarme -= dt;
    if (this.proximoAlarme > 0) return;
    this.proximoAlarme = 0.42;
    const { alcance, volume } = DESTRAVAR.alarme;
    const forca = Math.max(0, 1 - distancia / alcance) ** 2 * volume;
    this.tom('square', 780, 1040, 0.17, forca);
    this.tom('square', 1040, 760, 0.17, forca, 0.19);
  }

  /** Pás do helicóptero: sopros graves, muitas vezes por segundo. `forca` de 0 a 1. */
  helicoptero(forca: number): void {
    if (!this.helice) {
      if (forca <= 0) return;
      const fonte = this.c.createBufferSource();
      fonte.buffer = this.chiado;
      fonte.loop = true;
      const filtro = this.c.createBiquadFilter();
      filtro.type = 'lowpass';
      filtro.frequency.value = 380;
      const corte = this.c.createGain();
      corte.gain.value = 0.55;
      const onda = this.c.createOscillator();
      onda.type = 'sawtooth';
      onda.frequency.value = HELICOPTERO.som.batidas;
      const quanto = this.c.createGain();
      quanto.gain.value = 0.5;
      onda.connect(quanto).connect(corte.gain);
      this.helice = this.c.createGain();
      this.helice.gain.value = 0;
      fonte.connect(filtro).connect(corte).connect(this.helice).connect(this.saida);
      fonte.start();
      onda.start();
    }
    this.helice.gain.setTargetAtTime(forca * HELICOPTERO.som.volume, this.c.currentTime, 0.12);
  }

  clique(): void {
    this.tom('sine', 520, 430, 0.05, S.clique);
  }

  /** Telefone chamando do outro lado. */
  chamando(): void {
    this.tom('sine', 425, 425, 0.9, S.aviso * 0.6);
  }

  /** Risada de desenho animado: HA HA HA. */
  risada(): void {
    for (let i = 0; i < 6; i++) this.tom('sawtooth', 330 - i * 14, 210 - i * 10, 0.11, S.aviso * 0.5, 0.15 + i * 0.16);
  }

  /** "Uhuu!" de quem vê o grau da calçada; `perto` de 0 a 1. */
  torcida(perto: number): void {
    const f = 380 + Math.random() * 160;
    const forca = S.aviso * 0.7 * Math.max(0.15, perto);
    this.tom('triangle', f, f * 1.7, 0.2, forca);
    this.tom('triangle', f * 1.7, f * 1.45, 0.45, forca, 0.16);
  }

  capacete(): void {
    this.sopro(900, 1.2, 0.06, S.capacete);
    this.sopro(2100, 3, 0.03, S.capacete * 0.7, 0.09);
  }

  /** Passarinhos de dia e grilos de noite; com chuva, silêncio. Chame a cada quadro. */
  ambiente(noite: number, chuva: number, dt: number): void {
    this.proximoBicho -= dt;
    if (this.proximoBicho > 0) return;
    const forca = 1 - Math.min(1, chuva * 1.5);
    if (noite > 0.6) {
      this.proximoBicho = 0.7 + Math.random() * 0.5;
      const tom = 4100 + Math.random() * 300;
      for (let i = 0; i < 3; i++) this.tom('sine', tom, tom, 0.035, S.grilo * forca, i * 0.055, this.saidaAmbiente);
      return;
    }
    this.proximoBicho = 1.6 + Math.random() * 5;
    if (noite > 0.25) return;
    const base = 2300 + Math.random() * 1500;
    const notas = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < notas; i++) {
      this.tom('sine', base * (1 + Math.random() * 0.25), base * (0.8 + Math.random() * 0.4), 0.09, S.passarinho * forca, i * 0.13, this.saidaAmbiente);
    }
  }

  calar(): void {
    for (const { volume } of this.continuos.values()) volume.gain.setTargetAtTime(0, this.c.currentTime, 0.04);
    this.helice?.gain.setTargetAtTime(0, this.c.currentTime, 0.04);
  }

  private continuo(nome: string, tipo: BiquadFilterType, freq: number, q: number, forca: number, saida: AudioNode): void {
    let s = this.continuos.get(nome);
    // Só cria o som quando ele aparece pela primeira vez.
    if (!s) {
      if (forca <= 0) return;
      const fonte = this.c.createBufferSource();
      fonte.buffer = this.chiado;
      fonte.loop = true;
      const filtro = this.c.createBiquadFilter();
      filtro.type = tipo;
      const volume = this.c.createGain();
      volume.gain.value = 0;
      fonte.connect(filtro).connect(volume).connect(saida);
      fonte.start();
      s = { volume, filtro };
      this.continuos.set(nome, s);
    }
    const t = this.c.currentTime;
    s.filtro.Q.value = q;
    s.filtro.frequency.setTargetAtTime(freq, t, 0.05);
    s.volume.gain.setTargetAtTime(forca, t, 0.05);
  }

  /** Um sopro de ruído filtrado que some em `dura` segundos. */
  private sopro(freq: number, q: number, dura: number, forca: number, espera = 0): void {
    if (forca <= 0) return;
    const t = this.c.currentTime + espera;
    const fonte = this.c.createBufferSource();
    fonte.buffer = this.chiado;
    const filtro = this.c.createBiquadFilter();
    filtro.type = 'bandpass';
    filtro.frequency.value = freq;
    filtro.Q.value = q;
    fonte.connect(filtro).connect(this.envelope(t, dura, forca, this.saida));
    fonte.start(t, Math.random());
    fonte.stop(t + dura + 0.05);
  }

  private tom(tipo: OscillatorType, de: number, ate: number, dura: number, forca: number, espera = 0, saida = this.saida): void {
    if (forca <= 0) return;
    const t = this.c.currentTime + espera;
    const o = this.c.createOscillator();
    o.type = tipo;
    o.frequency.setValueAtTime(de, t);
    o.frequency.exponentialRampToValueAtTime(ate, t + dura);
    o.connect(this.envelope(t, dura, forca, saida));
    o.start(t);
    o.stop(t + dura + 0.05);
  }

  private envelope(t: number, dura: number, forca: number, saida: AudioNode): GainNode {
    const g = this.c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(forca, t + Math.min(0.01, dura * 0.3));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dura);
    g.connect(saida);
    return g;
  }
}
