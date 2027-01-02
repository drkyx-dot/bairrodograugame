import { CONES, PORTOES, PROVA as P, VAGA } from '../config/prova';

/** Como está quem faz a prova neste passo. Posição no mundo. */
export interface Candidato {
  x: number;
  z: number;
  angulo: number;
  velocidade: number;
  /** Quanto a frente da moto está levantada (rad). */
  grau: number;
  naMoto: boolean;
}

export type EventoProva =
  | { tipo: 'falta'; motivo: string; faltas: number }
  | { tipo: 'aprovado'; faltas: number }
  | { tipo: 'reprovado'; motivo: string };

export interface ConeDaProva {
  x: number;
  z: number;
  /** Para onde caiu (rad) e há quanto tempo (s); null = de pé. */
  caiu: { rumo: number; t: number } | null;
}

/** Prova prática de moto no pátio da autoescola. Sem tela nem física. */
export class Prova {
  ativa = false;
  tempo = 0;
  faltas = 0;
  readonly cones: ConeDaProva[];
  private etapa = 0;
  private parado = 0;
  private antes: { x: number; z: number } | null = null;

  /** `centro`: meio da quadra da autoescola, no mundo. */
  constructor(private readonly centro: { x: number; z: number }) {
    this.cones = CONES.map(([x, z]) => ({ x: centro.x + x, z: centro.z + z, caiu: null }));
  }

  get largada(): { x: number; z: number; angulo: number } {
    return { x: this.centro.x + P.largada.x, z: this.centro.z + P.largada.z, angulo: P.largada.angulo };
  }

  comecar(): void {
    this.ativa = true;
    this.tempo = P.tempo;
    this.faltas = this.etapa = this.parado = 0;
    this.antes = null;
    for (const c of this.cones) c.caiu = null;
  }

  parar(): void {
    this.ativa = false;
  }

  /** O próximo ponto do percurso, no mundo. */
  get destino(): { x: number; z: number } | null {
    if (!this.ativa) return null;
    const p = PORTOES[this.etapa] ?? VAGA;
    return { x: this.centro.x + p.x, z: this.centro.z + p.z };
  }

  get objetivo(): string {
    const texto = PORTOES[this.etapa]?.texto ?? 'Pare dentro da vaga, no fim do pátio';
    return `${texto}. Faltas: ${this.faltas} de ${P.faltas}`;
  }

  passo(dt: number, eu: Candidato): EventoProva | null {
    const perto = Math.abs(eu.x - this.centro.x) < P.patio + 2 && Math.abs(eu.z - this.centro.z) < P.patio + 2;
    for (const c of this.cones) if (c.caiu) {
      c.caiu.t += dt;
      // Fora da prova, alguém põe o cone de volta no lugar.
      if (!this.ativa && c.caiu.t > P.conesVoltam && Math.hypot(c.x - eu.x, c.z - eu.z) > 4) c.caiu = null;
    }
    if (!this.ativa) {
      if (perto && eu.velocidade > 0.5) for (const c of this.cones) if (!c.caiu) this.encostou(eu, c);
      return null;
    }
    if (!eu.naMoto) return this.reprovar('Caiu ou desceu da moto');
    if (eu.grau > P.grau) return this.reprovar('Grau na prova? Emocionado demais');
    if (Math.max(Math.abs(eu.x - this.centro.x), Math.abs(eu.z - this.centro.z)) > P.patio + P.fuga) return this.reprovar('Fugiu da prova');
    this.tempo -= dt;
    if (this.tempo <= 0) return this.reprovar('O tempo acabou');

    let evento: EventoProva | null = null;
    for (const c of this.cones) if (!c.caiu && this.encostou(eu, c)) evento = this.faltar('Derrubou um cone') ?? evento;
    if (!this.ativa) return evento;

    const aqui = { x: eu.x - this.centro.x, z: eu.z - this.centro.z };
    const antes = this.antes ?? aqui;
    this.antes = aqui;
    const portao = PORTOES[this.etapa];
    if (!portao) return this.estacionar(dt, aqui, eu) ?? evento;
    const [s, k] = [Math.sin(portao.rumo), Math.cos(portao.rumo)];
    const ao = (p: { x: number; z: number }): number => (p.x - portao.x) * s + (p.z - portao.z) * k;
    if (ao(antes) >= 0 || ao(aqui) < 0) return evento;
    const lado = Math.abs((aqui.x - portao.x) * k - (aqui.z - portao.z) * s);
    if (lado > portao.larg / 2 + portao.folga) return evento;
    // Passou por fora: perde um ponto, mas a prova segue.
    this.etapa++;
    return lado > portao.larg / 2 ? this.faltar('Passou do lado errado') : evento;
  }

  private estacionar(dt: number, p: { x: number; z: number }, eu: Candidato): EventoProva | null {
    const dentro = Math.abs(p.x - VAGA.x) < VAGA.larg / 2 - 0.3 && Math.abs(p.z - VAGA.z) < VAGA.comp / 2 - 0.5;
    this.parado = dentro && eu.velocidade < P.parado ? this.parado + dt : 0;
    if (this.parado < P.tempoParado) return null;
    this.ativa = false;
    return { tipo: 'aprovado', faltas: this.faltas };
  }

  /** A moto é um risco no chão, da roda de trás à da frente. */
  private encostou(eu: Candidato, c: ConeDaProva): boolean {
    const [dx, dz] = [c.x - eu.x, c.z - eu.z];
    if (Math.abs(dx) > 2 || Math.abs(dz) > 2) return false;
    const [s, k] = [Math.sin(eu.angulo), Math.cos(eu.angulo)];
    const ao = Math.max(-P.meiaMoto, Math.min(P.meiaMoto, dx * s + dz * k));
    const [fx, fz] = [dx - s * ao, dz - k * ao];
    if (Math.hypot(fx, fz) > P.cone) return false;
    c.caiu = { rumo: Math.atan2(fx + s * eu.velocidade * 0.3, fz + k * eu.velocidade * 0.3), t: 0 };
    return true;
  }

  private faltar(motivo: string): EventoProva {
    this.faltas++;
    return this.faltas > P.faltas ? this.reprovar('Faltas demais') : { tipo: 'falta', motivo, faltas: this.faltas };
  }

  private reprovar(motivo: string): EventoProva {
    this.ativa = false;
    return { tipo: 'reprovado', motivo };
  }
}
