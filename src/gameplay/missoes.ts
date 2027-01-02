import { CIDADE as C } from '../config/cidade';
import { LARGURA_QUADRA, type Planta } from '../world/cidade-dados';
import {
  MISSAO as K, MISSOES, type ContaMissao, type EtapaMissao, type IdPersonagem, type LugarMissao, type Missao,
} from '../config/missoes';
import { MOTOS } from '../config/economia';
import { motoDeFabrica } from '../core/save';
import type { Carreira } from './carreira';

export interface PontoMissao {
  x: number;
  z: number;
  /** De costas para as casas, olhando a rua. */
  angulo: number;
}

/** Onde o jogador está e em quê. */
export interface JogadorMissao {
  x: number;
  z: number;
  velocidade: number;
  modo: 'pe' | 'moto' | 'carro' | 'queda';
}

export type EventoMissao =
  | { tipo: 'objetivo'; texto: string }
  | { tipo: 'conversa'; quem: IdPersonagem; falas: readonly string[] }
  | { tipo: 'policia'; estrelas: number }
  | { tipo: 'cumpriu'; missao: Missao }
  | { tipo: 'falhou'; missao: Missao; motivo: string };

const LADOS = { norte: [0, -1], sul: [0, 1], oeste: [-1, 0], leste: [1, 0] } as const;
const TEMPOS: ReadonlySet<ContaMissao> = new Set(['grauTempo', 'rlTempo', 'emPeTempo']);

/** Transforma o lugar da configuração em um ponto do bairro, desviando de árvores e postes. */
export function acharLugar(l: LugarMissao, planta: Planta, livre: (x: number, z: number) => boolean): PontoMissao {
  if ('esquina' in l) return { x: l.esquina[0] * C.passo, z: l.esquina[1] * C.passo, angulo: 0 };
  if ('local' in l) {
    const local = planta.quadras.flatMap((q) => q.locais).find((o) => o.tipo === l.local);
    if (!local) throw new Error(`O bairro não tem ${l.local}.`);
    return { x: local.ponto.x, z: local.ponto.z, angulo: local.giro };
  }
  const [dx, dz] = LADOS[l.lado];
  const [i, j] = l.quadra;
  // Um metro para dentro da calçada.
  const fora = LARGURA_QUADRA / 2 - 1.2;
  const em = (ao: number): PontoMissao => ({
    x: (i + 0.5) * C.passo + dx * fora + dz * ao, z: (j + 0.5) * C.passo + dz * fora + dx * ao, angulo: Math.atan2(dx, dz),
  });
  for (const d of [0, 1, -1, 2, -2, 3, -3]) {
    const p = em((l.ao ?? 0) + d);
    if (livre(p.x, p.z)) return p;
  }
  return em(l.ao ?? 0);
}

/** Uma missão por vez, e só depois que o jogador aceita no celular. Sem tela. */
export class Missoes {
  ativa: Missao | null = null;
  /** Tempo restante, se a etapa tem prazo. */
  tempo: number | null = null;
  aoEvento: (e: EventoMissao) => void = () => undefined;
  private indice = 0;
  private ponto = 0;
  private feito = 0;
  private conversando = false;

  constructor(
    private readonly planta: Planta,
    private readonly livre: (x: number, z: number) => boolean,
    /** Ids já cumpridos. */
    private readonly cumpridas: () => readonly string[],
  ) {}

  /** Quantas ainda faltam cumprir para abrir esta missão. */
  faltam(m: Missao): number {
    return this.cumprida(m) ? 0 : Math.max(0, m.requer - this.cumpridas().length);
  }

  cumprida(m: Missao): boolean {
    return this.cumpridas().includes(m.id);
  }

  iniciar(id: string): boolean {
    const missao = MISSOES.find((m) => m.id === id);
    if (!missao || this.ativa || this.faltam(missao) > 0) return false;
    this.ativa = missao;
    this.comecarEtapa(0);
    return true;
  }

  /** Larga a missão, sem punição. */
  desistir(): void {
    this.ativa = null;
    this.tempo = null;
    this.conversando = false;
  }

  passo(dt: number, eu: JogadorMissao): void {
    const etapa = this.etapa;
    if (!etapa || this.conversando) return;
    if (this.tempo !== null && (this.tempo -= dt) <= 0) {
      this.falhar('O tempo acabou');
      return;
    }
    const alvo = this.destino;
    if (!alvo) return;
    const d = Math.hypot(alvo.x - eu.x, alvo.z - eu.z);
    if (etapa.tipo === 'falar') {
      if (d > K.alcance || eu.velocidade > K.velConversa || eu.modo === 'queda') return;
      this.conversando = true;
      this.aoEvento({ tipo: 'conversa', quem: etapa.quem, falas: etapa.falas });
    } else if (etapa.tipo === 'ir') {
      if (d > (etapa.corrida ? K.alcanceCorrida : K.alcance) || (etapa.veiculo && etapa.veiculo !== eu.modo)) return;
      if (++this.ponto >= etapa.pontos.length) this.avancar();
    }
  }

  /** A conversa na tela terminou. */
  conversou(): void {
    if (!this.conversando) return;
    this.conversando = false;
    this.avancar();
  }

  /** O jogador fez algo que conta: um grau, uma fina, uma venda, uma fuga. */
  receber(o: string, valor: number): void {
    const e = this.etapa;
    if (e?.tipo === 'fugir' && o === 'fugas') this.avancar();
    if (e?.tipo !== 'contar' || e.o !== o) return;
    this.feito = TEMPOS.has(e.o) ? Math.max(this.feito, valor) : this.feito + valor;
    if (this.feito >= e.meta) this.avancar();
  }

  caiu(): void {
    const e = this.etapa;
    if (e?.tipo === 'ir' && e.semCair) this.falhar('Você caiu com a carga');
  }

  falhar(motivo: string): void {
    const missao = this.ativa;
    if (!missao) return;
    this.desistir();
    this.aoEvento({ tipo: 'falhou', missao, motivo });
  }

  get etapa(): EtapaMissao | null {
    return this.ativa?.etapas[this.indice] ?? null;
  }

  /** O próximo ponto do mapa, se a etapa tem um. */
  get destino(): PontoMissao | null {
    const e = this.etapa;
    const lugar = !e || e.tipo === 'fugir' ? undefined : e.tipo === 'ir' ? e.pontos[this.ponto] : e.onde;
    return lugar ? acharLugar(lugar, this.planta, this.livre) : null;
  }

  /** Quem está esperando na rua agora. Quem recebe uma entrega final também já aparece. */
  get esperando(): { quem: IdPersonagem; lugar: PontoMissao } | null {
    const e = this.etapa;
    const proxima = this.ativa?.etapas[this.indice + 1];
    const fala = e?.tipo === 'falar' ? e : e?.tipo === 'ir' && proxima?.tipo === 'falar' ? proxima : null;
    return fala && { quem: fala.quem, lugar: acharLugar(fala.onde, this.planta, this.livre) };
  }

  get objetivo(): string {
    const e = this.etapa;
    if (!e) return '';
    if (e.tipo === 'ir' && e.pontos.length > 1) return `${e.texto} (${this.ponto + 1} de ${e.pontos.length})`;
    if (e.tipo === 'contar' && !TEMPOS.has(e.o) && e.meta > 1) return `${e.texto} (${this.feito} de ${e.meta})`;
    return e.texto;
  }

  private avancar(): void {
    const missao = this.ativa;
    if (!missao) return;
    if (this.indice + 1 < missao.etapas.length) {
      this.comecarEtapa(this.indice + 1);
      return;
    }
    this.desistir();
    this.aoEvento({ tipo: 'cumpriu', missao });
  }

  private comecarEtapa(indice: number): void {
    this.indice = indice;
    this.ponto = this.feito = 0;
    this.conversando = false;
    const e = this.etapa;
    this.tempo = e?.tipo === 'ir' ? (e.prazo ?? null) : null;
    this.aoEvento({ tipo: 'objetivo', texto: e?.texto ?? '' });
    if (e?.tipo === 'fugir') this.aoEvento({ tipo: 'policia', estrelas: e.estrelas });
  }
}

/** Entrega o prêmio e marca como cumprida. Devolve o que foi ganho, para mostrar. */
export function premiar(c: Carreira, m: Missao): string {
  const p = c.progresso;
  const primeira = !p.missoes.includes(m.id);
  const ganhos: string[] = [];
  let dinheiro = primeira ? m.premio : Math.round(m.premio * K.repetir);
  if (primeira) {
    p.missoes.push(m.id);
    if (m.provaGratis && !p.cnh) ganhos.push('prova da CNH de graça');
    const moto = MOTOS.find((o) => o.id === m.moto);
    if (moto && p.garagem[moto.id]) dinheiro += Math.round(moto.preco / 2); // já tinha: vale metade em dinheiro
    else if (moto) {
      p.garagem[moto.id] = motoDeFabrica(moto.id);
      ganhos.push(`${moto.nome} na garagem`);
    }
  }
  c.dinheiro += dinheiro;
  return [`+R$ ${dinheiro.toLocaleString('pt-BR')}`, ...ganhos].join(', ');
}
