import { RONCO_GRAVADO as RG, SOM as S, type Motor, type Ronco } from '../config/ajustes';
import { CHUVA } from '../config/clima';
import { AJUSTES, type Ajustes } from '../config/opcoes';
import type { Cambio } from '../vehicles/cambio';
import { EfeitosSonoros } from './efeitos-sonoros';
import { MusicaDaVitoria } from './musica-da-vitoria';
import { SomDoBaile } from './som-do-baile';
import { RoncoGravado } from './ronco-gravado';
import { VozMotor } from './voz-motor';

/** Sons feitos por código com Web Audio. */
export class Audio {
  ligado = true;
  private contexto: AudioContext | null = null;
  private saida: GainNode | null = null;
  /** Um volume para cada tipo de som, todos ligados no geral. */
  private grupos: Record<'motores' | 'efeitos' | 'ambiente', GainNode> | null = null;
  private volumes: Pick<Ajustes, 'volume' | 'volumeMotor' | 'volumeEfeitos' | 'volumeAmbiente'> = {
    volume: AJUSTES.volume.padrao, volumeMotor: 1, volumeEfeitos: 1, volumeAmbiente: 1,
  };
  /** Pneu, vento, passos, moedas... Só existe depois do primeiro `acordar`. */
  efeitos: EfeitosSonoros | null = null;
  /** A música do baile funk. */
  baile: SomDoBaile | null = null;
  /** A música do golpe bem-sucedido. */
  vitoria: MusicaDaVitoria | null = null;
  private motor: VozMotor | null = null;
  /** Gravações de cada tipo de motor, criadas quando o jogador usa uma moto dele. */
  private readonly roncos = new Map<Ronco, RoncoGravado>();
  private pausado = false;
  private sono: ReturnType<typeof setTimeout> | undefined;
  private outro: VozMotor | null = null;
  private agua: { volume: GainNode; filtro: BiquadFilterNode } | null = null;
  private alarme: { tom: OscillatorNode; volume: GainNode } | null = null;
  private vigiando = false;

  /** O navegador só libera som depois de um clique ou tecla: chame a partir de um. */
  acordar(): void {
    this.pausado = false;
    if (!this.contexto) {
      this.contexto = new AudioContext();
      this.saida = this.contexto.createGain();
      this.saida.connect(this.contexto.destination);
      const grupo = (): GainNode => {
        const g = this.contexto!.createGain();
        g.connect(this.saida!);
        return g;
      };
      this.grupos = { motores: grupo(), efeitos: grupo(), ambiente: grupo() };
      this.motor = new VozMotor(this.contexto, this.grupos.motores);
      this.outro = new VozMotor(this.contexto, this.grupos.motores);
      this.efeitos = new EfeitosSonoros(this.contexto, this.grupos.efeitos, this.grupos.ambiente);
      this.baile = new SomDoBaile(this.contexto, this.grupos.ambiente);
      this.vitoria = new MusicaDaVitoria(this.contexto, this.grupos.ambiente);
    }
    this.aplicarVolumes();
    this.vigiar();
    this.retomar();
    this.vitoria?.voltar();
  }

  /** Liga o som de novo. Fora de um toque, ou no meio de uma ligação, o navegador pode recusar: fica para o próximo toque. */
  private retomar(): void {
    this.contexto?.resume().catch(() => undefined);
  }

  /**
   * No iPhone, uma ligação, a Siri ou a troca de aplicativo deixam o som parado mesmo com o jogo de volta, e só um
   * toque o libera. Enquanto o jogo está andando, qualquer toque, clique ou tecla confere isso.
   */
  private vigiar(): void {
    if (this.vigiando || typeof document === 'undefined') return;
    this.vigiando = true;
    const conferir = (): void => {
      if (!this.pausado && this.contexto && this.contexto.state !== 'running') this.retomar();
    };
    for (const evento of ['touchend', 'pointerup', 'keydown']) document.addEventListener(evento, conferir, { capture: true, passive: true });
  }

  /** O jogo saiu da tela: desliga na hora. Escondida, a página pode ser congelada antes de qualquer espera. */
  adormecer(): void {
    clearTimeout(this.sono);
    this.pausado = true;
    this.efeitos?.calar();
    this.baile?.calar();
    this.vitoria?.calar();
    this.aplicarVolumes();
    this.contexto?.suspend().catch(() => undefined);
  }

  /** Cala o jogo; os cliques dos menus continuam. Depois de um instante parado, desliga tudo. */
  pausar(): void {
    this.pausado = true;
    this.efeitos?.calar();
    this.baile?.calar();
    this.vitoria?.calar();
    this.aplicarVolumes();
    this.dormirLogo();
  }

  private dormirLogo(): void {
    clearTimeout(this.sono);
    this.sono = setTimeout(() => {
      if (this.pausado) this.contexto?.suspend().catch(() => undefined);
    }, 500);
  }

  /** Som curto dos menus, inclusive para provar o volume. */
  clique(): void {
    if (!this.contexto) return;
    this.retomar();
    this.efeitos?.clique();
    if (this.pausado) this.dormirLogo();
  }

  alternar(): boolean {
    this.ligado = !this.ligado;
    this.aplicarVolumes();
    return this.ligado;
  }

  ajustarVolumes(a: Ajustes): void {
    this.volumes = a;
    this.aplicarVolumes();
  }

  private aplicarVolumes(): void {
    if (!this.contexto || !this.saida || !this.grupos) return;
    const t = this.contexto.currentTime;
    const v = this.volumes;
    this.saida.gain.setTargetAtTime(this.ligado ? v.volume : 0, t, 0.03);
    this.grupos.motores.gain.setTargetAtTime(this.pausado ? 0 : v.volumeMotor, t, 0.03);
    this.grupos.efeitos.gain.setTargetAtTime(v.volumeEfeitos, t, 0.03);
    this.grupos.ambiente.gain.setTargetAtTime(this.pausado ? 0 : v.volumeAmbiente, t, 0.03);
  }

  /** Som do veículo do jogador, a cada quadro. */
  atualizarMotor(ligado: boolean, motor: Motor, cambio: Cambio, gas: number, ronco = { tom: 1, volume: 1 }): void {
    if (!this.motor || !this.contexto || !this.grupos) return;
    if (!ligado) {
      this.motor.calar();
      for (const r of this.roncos.values()) r.calar();
      return;
    }
    // Na troca de marcha, o acelerador fecha por um instante.
    const forca = cambio.trocando > 0 ? 0 : gas;
    const volume = (S.volumeParado + forca * S.volumeGas) * ronco.volume;
    const qual = motor.ronco;
    for (const [nome, r] of this.roncos) if (nome !== qual) r.calar();
    if (qual) {
      let gravado = this.roncos.get(qual);
      if (!gravado) this.roncos.set(qual, (gravado = new RoncoGravado(this.contexto, this.grupos.motores, qual)));
      void gravado.carregar();
      if (gravado.pronto) {
        this.motor.calar();
        gravado.tocar(cambio.giro, forca, volume, ronco.tom * (RG.ccDaGravacao[qual] / motor.cc) ** RG.grave);
        return;
      }
    }
    this.motor.tocar(motor, cambio.giro, cambio.marcha, forca, volume, ronco.tom);
  }

  /** A moto do trânsito mais próxima. */
  atualizarOutro(o: { motor: Motor; giro: number; marcha: number; distancia: number } | null): void {
    if (!this.outro) return;
    const perto = o ? Math.max(0, 1 - o.distancia / S.alcanceOutros) ** 2 : 0;
    if (o && perto > 0) this.outro.tocar(o.motor, o.giro, o.marcha, 0.4, S.volumeOutros * perto);
    else this.outro.calar();
  }

  /** Ruído contínuo de chuva; `forca` de 0 a 1. Coberto, fica abafado. */
  chuva(forca: number, coberto: boolean): void {
    if (!this.contexto || !this.grupos || (forca === 0 && !this.agua)) return;
    const c = this.contexto;
    if (!this.agua) {
      const fonte = c.createBufferSource();
      const buffer = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
      const dados = buffer.getChannelData(0);
      // Chiado com estalinhos de gota por cima.
      for (let i = 0; i < dados.length; i++) dados[i] = (Math.random() * 2 - 1) * (Math.random() < 0.004 ? 1 : 0.34);
      fonte.buffer = buffer;
      fonte.loop = true;
      const filtro = c.createBiquadFilter();
      filtro.type = 'lowpass';
      const volume = c.createGain();
      volume.gain.value = 0;
      fonte.connect(filtro).connect(volume).connect(this.grupos.ambiente);
      fonte.start();
      this.agua = { volume, filtro };
    }
    this.agua.volume.gain.setTargetAtTime(forca * CHUVA.volume, c.currentTime, 0.4);
    this.agua.filtro.frequency.setTargetAtTime(coberto ? 700 : 5200, c.currentTime, 0.25);
  }

  /** Trovão: ronco grave que demora a sumir. */
  trovao(): void {
    if (!this.contexto || !this.grupos) return;
    const c = this.contexto;
    const buffer = c.createBuffer(1, c.sampleRate * 3.5, c.sampleRate);
    const dados = buffer.getChannelData(0);
    let v = 0;
    for (let i = 0; i < dados.length; i++) {
      const t = i / c.sampleRate;
      v = v * 0.985 + (Math.random() * 2 - 1) * 0.12;
      dados[i] = v * Math.min(1, t * 9) * Math.exp(-t * 1.25) * (1 + 0.6 * Math.sin(t * 11));
    }
    const fonte = c.createBufferSource();
    fonte.buffer = buffer;
    const volume = c.createGain();
    volume.gain.value = CHUVA.volumeTrovao;
    fonte.connect(volume).connect(this.grupos.ambiente);
    // O som chega depois do clarão.
    fonte.start(c.currentTime + 0.5 + Math.random() * 1.4);
  }

  /** Pancada de batida ou de pouso; `forca` vai de 0 a 1. */
  pancada(forca: number): void {
    if (!this.contexto || !this.grupos) return;
    const { sampleRate } = this.contexto;
    const amostras = Math.floor(sampleRate * (0.12 + forca * 0.35));
    const buffer = this.contexto.createBuffer(1, amostras, sampleRate);
    const dados = buffer.getChannelData(0);
    for (let i = 0; i < amostras; i++) dados[i] = (Math.random() * 2 - 1) * (1 - i / amostras) ** 3;
    const fonte = this.contexto.createBufferSource();
    fonte.buffer = buffer;
    const filtro = this.contexto.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 500 + forca * 3000;
    const volume = this.contexto.createGain();
    volume.gain.value = S.volumePancada * forca;
    fonte.connect(filtro).connect(volume).connect(this.grupos.efeitos);
    fonte.start();
  }

  /** Buzina de carro ou de moto, mais baixa de longe (metros). */
  buzina(distancia: number, moto: boolean): void {
    if (!this.contexto || !this.grupos || distancia > S.alcanceBuzina) return;
    const t = this.contexto.currentTime;
    const volume = this.contexto.createGain();
    volume.gain.setValueAtTime(0, t);
    volume.connect(this.grupos.efeitos);
    const forca = S.volumeBuzina * (1 - distancia / S.alcanceBuzina) ** 2;
    // Dois toques curtos.
    for (const inicio of [0, 0.22]) {
      volume.gain.setTargetAtTime(forca, t + inicio, 0.01);
      volume.gain.setTargetAtTime(0, t + inicio + 0.13, 0.015);
    }
    for (const freq of moto ? [520] : [370, 466]) {
      const tom = this.contexto.createOscillator();
      tom.type = 'square';
      tom.frequency.value = freq;
      tom.connect(volume);
      tom.start(t);
      tom.stop(t + 0.5);
    }
  }

  /** Sirene contínua; `forca` de 0 (desligada) a 1. Pode ser chamada a cada passo. */
  sirene(forca: number): void {
    if (!this.contexto || !this.grupos || (forca === 0 && !this.alarme)) return;
    if (!this.alarme) {
      const c = this.contexto;
      const tom = c.createOscillator();
      tom.type = 'triangle';
      tom.frequency.value = 800;
      // Um oscilador lento faz o tom subir e descer.
      const onda = c.createOscillator();
      onda.frequency.value = 0.45;
      const alcance = c.createGain();
      alcance.gain.value = 260;
      onda.connect(alcance).connect(tom.frequency);
      const volume = c.createGain();
      volume.gain.value = 0;
      tom.connect(volume).connect(this.grupos.efeitos);
      tom.start();
      onda.start();
      this.alarme = { tom, volume };
    }
    this.alarme.volume.gain.setTargetAtTime(forca * S.volumeSirene, this.contexto.currentTime, 0.15);
  }
}
