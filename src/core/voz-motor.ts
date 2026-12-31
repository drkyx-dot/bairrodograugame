import { SOM as S, type Motor } from '../config/ajustes';

/** Nota do motor (Hz): quanto maior a cilindrada e a marcha, mais grave. */
export function notaDoMotor(motor: Motor, giro: number, marcha: number): number {
  const base = S.nota * (110 / motor.cc) ** S.gravePorCilindrada;
  return base * (S.notaLenta + giro * S.notaFaixa) * (1 - S.gravePorMarcha * (marcha - 1));
}

/** Um motor soando. Feito só com osciladores e ruído; o timbre depende do número de cilindros. */
export class VozMotor {
  private readonly ondas: Map<number, PeriodicWave>;
  private readonly principal: OscillatorNode;
  private readonly batida: OscillatorNode;
  private readonly grave: OscillatorNode;
  private readonly forcaGrave: GainNode;
  private readonly forcaBatida: GainNode;
  private readonly ruido: GainNode;
  private readonly corpoRuido: BiquadFilterNode;
  private readonly ressonancia: BiquadFilterNode;
  private readonly filtro: BiquadFilterNode;
  private readonly volume: GainNode;
  private cilindros = 0;

  constructor(private readonly c: BaseAudioContext, saida: AudioNode) {
    // Um cilindro: pulso seco e cheio de harmônicos. Quatro: som liso, que grita no alto.
    const criar = (partes: number[]): PeriodicWave =>
      c.createPeriodicWave(new Float32Array(partes.length + 1), new Float32Array([0, ...partes]));
    this.ondas = new Map([
      [1, criar([1, 0.85, 0.62, 0.5, 0.4, 0.3, 0.24, 0.18, 0.13, 0.1])],
      [2, criar([0.75, 1, 0.35, 0.6, 0.18, 0.34, 0.1, 0.2, 0.06, 0.12])],
      [4, criar([0.45, 0.6, 0.2, 1, 0.12, 0.3, 0.1, 0.7, 0.05, 0.15, 0.05, 0.4])],
    ]);
    const ganho = (valor: number): GainNode => {
      const g = c.createGain();
      g.gain.value = valor;
      return g;
    };
    this.principal = c.createOscillator();
    this.grave = c.createOscillator();
    this.grave.type = 'triangle';
    // Mexe no volume devagar: é o "pó-pó-pó" da marcha lenta.
    this.batida = c.createOscillator();
    this.volume = ganho(0);
    this.forcaBatida = ganho(0);
    this.forcaGrave = ganho(0.4);
    this.ruido = ganho(0);

    const amostras = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const dados = amostras.getChannelData(0);
    for (let i = 0; i < dados.length; i++) dados[i] = Math.random() * 2 - 1;
    const chiado = c.createBufferSource();
    chiado.buffer = amostras;
    chiado.loop = true;
    this.corpoRuido = c.createBiquadFilter();
    this.corpoRuido.type = 'bandpass';
    this.corpoRuido.Q.value = 0.8;

    const saturar = c.createWaveShaper();
    saturar.curve = Float32Array.from({ length: 257 }, (_, i) => Math.tanh(((i - 128) / 128) * 2.2));
    this.ressonancia = c.createBiquadFilter();
    this.ressonancia.type = 'peaking';
    this.ressonancia.Q.value = 1.4;
    this.ressonancia.gain.value = 7;
    this.filtro = c.createBiquadFilter();
    this.filtro.type = 'lowpass';
    const pulso = ganho(0.7);
    this.batida.connect(this.forcaBatida).connect(pulso.gain);

    this.principal.connect(saturar);
    this.grave.connect(this.forcaGrave).connect(saturar);
    chiado.connect(this.corpoRuido).connect(this.ruido).connect(saturar);
    saturar.connect(this.ressonancia).connect(this.filtro).connect(pulso).connect(this.volume).connect(saida);
    for (const fonte of [this.principal, this.grave, this.batida, chiado]) fonte.start();
  }

  /** `volume` já inclui a distância. `gas` de 0 a 1. */
  tocar(motor: Motor, giro: number, marcha: number, gas: number, volume: number, tom = 1): void {
    const t = this.c.currentTime;
    if (motor.cilindros !== this.cilindros) {
      this.cilindros = motor.cilindros;
      this.principal.setPeriodicWave(this.ondas.get(motor.cilindros) ?? this.ondas.get(1)!);
    }
    const nota = notaDoMotor(motor, giro, marcha) * tom;
    const tamanho = (110 / motor.cc) ** S.gravePorCilindrada;
    const p = (a: AudioParam, valor: number, tempo = 0.035): void => void a.setTargetAtTime(valor, t, tempo);
    p(this.principal.frequency, nota);
    p(this.grave.frequency, nota / 2);
    p(this.batida.frequency, nota / 4);
    p(this.forcaGrave.gain, 0.25 + (1 - tamanho) * 0.9);
    // Motor de poucos cilindros treme mais, e só em giro baixo.
    p(this.forcaBatida.gain, (0.42 / motor.cilindros) * Math.max(0, 1 - giro * 1.7));
    p(this.ressonancia.frequency, 200 + 150 * tamanho + giro * 160);
    p(this.filtro.frequency, (500 + giro * 1500 + gas * 1300) * (motor.cilindros === 4 ? 1.5 : 0.65 + tamanho * 0.5));
    p(this.corpoRuido.frequency, 500 * tamanho + giro * 1400);
    p(this.ruido.gain, 0.05 + gas * 0.22 + giro * 0.1);
    p(this.volume.gain, volume, 0.045);
  }

  calar(): void {
    this.volume.gain.setTargetAtTime(0, this.c.currentTime, 0.05);
  }
}
