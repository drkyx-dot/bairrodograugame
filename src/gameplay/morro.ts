import { FAVOR, MORRO as M, PORTA_DO_BAR, PORTA_DO_MORRO } from '../config/morro';
import { FAVELA as F } from '../config/mundo';
import type { Progresso } from '../core/save';
import type { Planta } from '../world/cidade-dados';
import { noMorro } from '../world/fora-dados';
import { pelasRuas, pontosDeRua, type PontoEntrega } from './entregas';

/** Regras do morro, sem tela: amizade, quem pode entrar, favores. */
interface Ponto { x: number; z: number }

const ENTRADAS = [F.ladeiraZ, ...F.escadas];
/** Já passou das casas da frente. */
export const dentroDoMorro = (p: Ponto): boolean => p.x < M.linha && noMorro(p.x, p.z);
/** Distância até a entrada mais perto. */
export const ateAEntrada = (p: Ponto): number => Math.min(...ENTRADAS.map((z) => Math.hypot(p.x - F.x0, p.z - z)));

export type Situacao = 'estranho' | 'desconfiado' | 'amigo' | 'cria';

/** Quanto o pessoal do morro gosta dele. O número fica no save; a desconfiança passa sozinha. */
export class Amizade {
  /** Segundos até esquecerem. */
  desconfianca = 0;

  constructor(private readonly c: { progresso: Progresso; mudou: boolean }, private readonly avisar: (t: string) => void) {}

  get valor(): number {
    return this.c.progresso.amizadeMorro;
  }

  get situacao(): Situacao {
    if (this.desconfianca > 0) return 'desconfiado';
    return this.valor >= M.cria ? 'cria' : this.valor >= M.amigo ? 'amigo' : 'estranho';
  }

  /** Pode entrar sem levar tiro. */
  get liberado(): boolean {
    return this.desconfianca <= 0 && this.valor >= M.amigo;
  }

  ganhar(quanto: number): void {
    const antes = this.valor;
    this.mudar(quanto);
    if (antes < M.amigo && this.valor >= M.amigo) this.avisar('O Bonde do Varal é seu amigo: pode subir o morro!');
    else if (antes < M.cria && this.valor >= M.cria) this.avisar('Agora você é cria do morro');
  }

  perder(quanto: number, motivo: string): void {
    this.mudar(-quanto);
    this.desconfianca = M.desconfianca;
    this.avisar(`${motivo} O morro está desconfiado de você`);
  }

  passo(dt: number): void {
    if (this.desconfianca <= 0) return;
    this.desconfianca = Math.max(0, this.desconfianca - dt);
    if (this.desconfianca === 0) this.avisar(this.liberado ? 'O morro esqueceu a treta: pode subir de novo' : 'O morro esqueceu a treta');
  }

  esquecer(): void {
    this.desconfianca = 0;
  }

  private mudar(quanto: number): void {
    this.c.progresso.amizadeMorro = Math.min(100, Math.max(0, this.valor + quanto));
    this.c.mudou = true;
  }
}

export type EventoVigia = 'avisou' | 'entrou' | 'atirou' | 'apagou' | 'bem-vindo';

/** Quem vigia o morro: avisa, mira e atira em quem entra sem amizade. */
export class Vigia {
  /** Há quanto tempo ele está dentro sem poder. */
  invadindo = 0;
  private limite: number = M.carencia;
  private avisado = false;
  private saudado = false;
  private proximoTiro = 0;

  /** Estão com ele na mira. */
  mirando = false;

  get atirando(): boolean {
    return this.invadindo >= this.limite;
  }

  passo(dt: number, eu: Ponto, liberado: boolean, caido: boolean): EventoVigia | null {
    const dentro = dentroDoMorro(eu);
    const longe = ateAEntrada(eu);
    if (!dentro && longe > M.porta * 1.6) this.avisado = this.saudado = false;
    this.mirando = !liberado && (dentro || longe < M.mira);
    if (liberado) {
      this.invadindo = 0;
      // Se desconfiarem com ele lá dentro, dá tempo de descer.
      this.limite = dentro ? M.carenciaDentro : M.carencia;
      if (!dentro || this.saudado) return null;
      this.saudado = true;
      return 'bem-vindo';
    }
    if (!dentro) {
      this.invadindo = Math.max(0, this.invadindo - dt * 2);
      if (this.invadindo === 0) this.limite = M.carencia;
      if (this.avisado || longe > M.porta || caido) return null;
      this.avisado = true;
      return 'avisou';
    }
    if (caido) return null;
    const antes = this.invadindo;
    this.invadindo += dt;
    if (antes === 0) return 'entrou';
    if (!this.atirando) return null;
    if (this.invadindo >= this.limite + M.tiroteio) {
      this.parar();
      return 'apagou';
    }
    this.proximoTiro -= dt;
    if (this.proximoTiro > 0) return null;
    this.proximoTiro = M.entreTiros;
    return 'atirou';
  }

  parar(): void {
    this.invadindo = this.proximoTiro = 0;
    this.limite = M.carencia;
    this.mirando = this.avisado = false;
  }
}

/** Favor pedido pelo celular: buscar uma coisa na cidade e trazer para o morro. */
export class Favor {
  ativa = false;
  levando = false;
  tempo = 0;
  destino: Ponto = PORTA_DO_MORRO;
  private coisa: (typeof FAVOR.coisas)[number] = FAVOR.coisas[0];
  private readonly comercios: PontoEntrega[];

  constructor(planta: Planta, private readonly sorteio: () => number) {
    this.comercios = pontosDeRua(planta).filter((p) => p.comercio).map((p) => p.ponto);
  }

  get objetivo(): string {
    return this.levando ? this.coisa.leva : this.coisa.pega;
  }

  ligar(sim: boolean): void {
    this.ativa = sim;
    this.levando = false;
    this.tempo = 0;
    if (!sim) return;
    const outras = FAVOR.coisas.filter((c) => c !== this.coisa);
    this.coisa = outras[Math.floor(this.sorteio() * outras.length)]!;
    const bons = this.comercios.filter((p) => pelasRuas(p, PORTA_DO_MORRO) > FAVOR.buscarMinima && pelasRuas(p, PORTA_DO_MORRO) < FAVOR.buscarMaxima);
    const lista = bons.length ? bons : this.comercios;
    this.destino = lista[Math.floor(this.sorteio() * lista.length)]!;
  }

  /** `liberado`: já pode subir, e a entrega é no bar. */
  passo(dt: number, eu: Ponto, liberado: boolean): 'pegou' | 'atrasou' | 'entregou' | null {
    if (!this.ativa) return null;
    if (this.levando) {
      this.tempo -= dt;
      this.destino = liberado ? PORTA_DO_BAR : PORTA_DO_MORRO;
    }
    if (Math.hypot(eu.x - this.destino.x, eu.z - this.destino.z) < FAVOR.alcance) {
      if (this.levando) {
        this.ligar(false);
        return 'entregou';
      }
      const fim = liberado ? PORTA_DO_BAR : PORTA_DO_MORRO;
      this.tempo = pelasRuas(this.destino, fim) / FAVOR.velocidade + FAVOR.folga;
      this.levando = true;
      this.destino = fim;
      return 'pegou';
    }
    if (!this.levando || this.tempo > 0) return null;
    this.ligar(false);
    return 'atrasou';
  }
}
