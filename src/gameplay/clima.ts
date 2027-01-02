import {
  CHUVA, HORA_FIXA, MOMENTOS, NEVOA as N, RELOGIO as R, type MomentoDoDia, type OpcaoClima, type OpcaoHora,
} from '../config/clima';
import { SONO } from '../config/locais';
import { limitar, misturar } from '../core/matematica';

const suave = (a: number, b: number, x: number): number => {
  const t = limitar((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** 0 de dia, 1 de noite, com passagem suave. Acende os postes e as janelas. */
export const quantoNoite = (hora: number): number =>
  Math.max(suave(R.acender[0], R.acender[1], hora), 1 - suave(R.apagar[0], R.apagar[1], hora));

/** De onde vem a luz: o sol de dia, a lua de noite. `forca` some na troca de um para o outro. */
export function direcaoDaLuz(hora: number): { x: number; y: number; z: number; forca: number; lua: boolean } {
  const dia = R.por - R.nascer;
  const lua = hora < R.nascer || hora > R.por;
  const t = lua ? (((hora - R.por + 24) % 24) / (24 - dia)) : (hora - R.nascer) / dia;
  const a = Math.PI * limitar(t, 0, 1);
  const [c, s] = [-Math.cos(a), Math.sin(a)];
  // Nasce no morro da estrada e se põe do lado da avenida, passando um pouco para o norte.
  const v = { x: c * 0.81 + s * 0.12, y: s * 0.92, z: -c * 0.59 - s * 0.2 };
  // Rente ao chão as sombras seriam infinitas: a luz nunca fica mais baixa que isto.
  const y = Math.max(0.16, v.y);
  const n = Math.hypot(v.x, y, v.z);
  return { x: v.x / n, y: y / n, z: v.z / n, forca: suave(0, 0.2, s), lua };
}

/** Os dois momentos em volta da hora e quanto já passou de um para o outro. */
export function momento(hora: number): { de: MomentoDoDia; ate: MomentoDoDia; t: number } {
  const k = Math.max(1, MOMENTOS.findIndex((m) => m.hora >= hora));
  const de = MOMENTOS[k - 1]!;
  const ate = MOMENTOS[k]!;
  return { de, ate, t: limitar((hora - de.hora) / (ate.hora - de.hora), 0, 1) };
}

/** Bruma rasteira de 0 a 1. `manha` é a sorteada para hoje. */
export function brumaDaHora(hora: number, manha: number, chuva: number, molhado: number): number {
  const [nasce, cheia, mingua, some] = N.manha;
  const cedo = manha * suave(nasce, cheia, hora) * (1 - suave(mingua, some, hora));
  // Com a chuva parando, a água do chão vira vapor.
  const vapor = Math.max(N.chovendo * chuva, N.molhado * molhado);
  return Math.min(1, Math.max(cedo, N.noite * quantoNoite(hora)) + vapor * (1 - cedo));
}

/** Relógio do bairro e tempo: decide a hora, a chuva e o quanto o chão está molhado. */
export class Clima {
  hora: number = R.inicio;
  /** 0 = seco, 1 = chuva forte. */
  chuva = 0;
  /** 0 = chão seco, 1 = encharcado. */
  molhado = 0;
  opcaoHora: OpcaoHora = 'passa';
  opcaoClima: OpcaoClima = 'varia';
  private chovendo = false;
  /** Bruma sorteada para a manhã de hoje. */
  private manha: number;
  private brumaAgora = 0;
  private falta: number;
  private proximoTrovao = 8;

  constructor(private readonly sorteio: () => number) {
    this.falta = this.entre(CHUVA.seco);
    this.manha = this.entre(N.sorteio);
    this.brumaAgora = this.alvoDaBruma;
  }

  /** Bruma rasteira agora, de 0 a 1. */
  get bruma(): number {
    return this.brumaAgora;
  }

  private get alvoDaBruma(): number {
    return this.opcaoClima === 'neblina' ? N.fixa : brumaDaHora(this.hora, this.manha, this.chuva, this.molhado);
  }

  escolherHora(o: OpcaoHora): void {
    this.opcaoHora = o;
    if (o !== 'passa') this.hora = HORA_FIXA[o];
  }

  /** Uma soneca: de dia, acorda à noite; de noite, acorda de manhã. A chuva de antes já passou. */
  dormir(): 'manha' | 'noite' {
    const acorda = this.hora >= SONO.dia[0] && this.hora < SONO.dia[1] ? 'noite' : 'manha';
    this.hora = SONO[acorda];
    if (this.opcaoClima === 'varia') {
      this.chovendo = false;
      this.chuva = this.molhado = 0;
      this.falta = this.entre(CHUVA.seco);
    }
    return acorda;
  }

  /** Freio e curva que sobram no chão molhado (1 = normal). */
  get aderencia(): number {
    return 1 - CHUVA.perdeAderencia * this.molhado;
  }

  /** "16:05" */
  get relogio(): string {
    const minutos = Math.floor(this.hora * 60 + 1e-6) % 1440;
    return `${String(Math.floor(minutos / 60)).padStart(2, '0')}:${String(Math.floor(minutos / 5) * 5 % 60).padStart(2, '0')}`;
  }

  /** Devolve o que mudou agora, para avisar e tocar. */
  passo(dt: number): 'comecou' | 'parou' | 'trovao' | null {
    if (this.opcaoHora === 'passa') {
      const antes = this.hora;
      this.hora = (this.hora + dt / R.segundosPorHora) % 24;
      if (this.hora < antes) this.manha = this.entre(N.sorteio);
    }
    let evento: 'comecou' | 'parou' | 'trovao' | null = null;
    let quer = this.opcaoClima === 'chuva';
    if (this.opcaoClima === 'varia') {
      this.falta -= dt;
      if (this.falta <= 0) {
        quer = !this.chovendo;
        this.falta = this.entre(quer ? CHUVA.chovendo : CHUVA.seco);
      } else quer = this.chovendo;
    }
    if (quer !== this.chovendo) {
      this.chovendo = quer;
      evento = quer ? 'comecou' : 'parou';
    }
    this.chuva = limitar(this.chuva + (quer ? dt : -dt) / CHUVA.virar, 0, 1);
    this.molhado = limitar(this.molhado + (this.chuva > 0.25 ? dt / CHUVA.molhar : -dt / CHUVA.secar), 0, 1);
    // Muda devagar mesmo quando a hora ou o tempo é trocado no menu.
    this.brumaAgora += (this.alvoDaBruma - this.brumaAgora) * Math.min(1, dt / 4);
    if (this.chuva > 0.7 && (this.proximoTrovao -= dt) <= 0) {
      this.proximoTrovao = this.entre(CHUVA.trovao);
      evento ??= 'trovao';
    }
    return evento;
  }

  private entre([a, b]: readonly [number, number]): number {
    return misturar(a, b, this.sorteio());
  }
}
