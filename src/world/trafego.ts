import { CIDADE as C } from '../config/cidade';
import { CARROS, TIPO_VIATURA } from '../config/carros';
import { PATRULHA } from '../config/policia';
import { TRAFEGO as T } from '../config/vida';
import { diferencaAngulo, limitar, misturar, misturarAngulo } from '../core/matematica';
import { estercoDoGiro } from '../vehicles/direcao';
import { criarSorteio, sortearItem } from './cidade-dados';
import { aFrente, naRota, rota, velocidadeNaCurva } from './rota';
import type { Movel } from './vida-tipos';

/**
 * Trânsito sem Three.js nem Rapier. As ruas formam uma grade: cada cruzamento é um nó [i, j].
 * Sentidos: 0 = +Z, 1 = +X, 2 = -Z, 3 = -X (ângulo = sentido * 90°). Mão direita, como no Brasil.
 */
export type Classe = 'carro' | 'moto' | 'viatura' | 'patrulha';
type Sentido = 0 | 1 | 2 | 3;

export interface Ponto2 {
  x: number;
  z: number;
  angulo: number;
}

const TRECHO = C.passo - 2 * T.parada;
const RABISCO = 0.4; // distância entre pontos guardados da trilha
const DX = [0, 1, 0, -1] as const;
const DZ = [1, 0, -1, 0] as const;
const virar = (d: Sentido, giro: number): Sentido => ((d + giro + 4) % 4) as Sentido;

/** Um veículo, ou um grupo de motos da polícia que anda junto. */
export class Unidade {
  v = 0;
  /** Distância percorrida no trecho reto ou no cruzamento atual. */
  s = 0;
  cruzando = false;
  proxima: Sentido = 0;
  temVez = false;
  /** Anda na volta da avenida e da estrada, fora da grade de ruas; `s` conta a volta toda. */
  naRota = false;
  /** Tempo restante parado de susto. */
  susto = 0;
  bloqueado = 0;
  parado = 0;
  buzina = 0;
  freando = false;
  rodas = 0;
  rolagem = 0;
  /** Guidão das motos (rad, positivo para a direita). */
  esterco = 0;
  velCruzeiro: number = T.velMinima;
  atual: Ponto2 = { x: 0, z: 0, angulo: 0 };
  anterior: Ponto2 = { x: 0, z: 0, angulo: 0 };
  /** Por onde passou, do mais novo ao mais velho: as motos de trás seguem isto. */
  readonly trilha: Ponto2[] = [];
  /** Diferença para o caminho ideal, que some aos poucos (volta suave ao trânsito). */
  readonly ajuste: Ponto2 = { x: 0, z: 0, angulo: 0 };

  constructor(
    readonly id: number,
    readonly classe: Classe,
    /** Índice em CARROS; sem uso nas motos. */
    readonly tipo: number,
    readonly cor: string,
    readonly camisa: string,
    readonly membros: number,
    public i: number,
    public j: number,
    public sentido: Sentido,
  ) {}

  get ehMoto(): boolean {
    return this.classe === 'moto' || this.classe === 'patrulha';
  }

  get ehPolicia(): boolean {
    return this.classe === 'viatura' || this.classe === 'patrulha';
  }

  get meioComprimento(): number {
    return this.ehMoto ? 1 : (CARROS[this.tipo]?.comp ?? 4) / 2;
  }

  /** Quanto o grupo se estende para trás do centro da primeira moto. */
  get atras(): number {
    return this.meioComprimento + (this.membros - 1) * PATRULHA.espacoGrupo;
  }

  /** Posição de cada integrante, interpolada. O primeiro é o próprio veículo. */
  pose(membro: number, alfa: number): Ponto2 {
    if (membro === 0) {
      return {
        x: misturar(this.anterior.x, this.atual.x, alfa),
        z: misturar(this.anterior.z, this.atual.z, alfa),
        angulo: misturarAngulo(this.anterior.angulo, this.atual.angulo, alfa),
      };
    }
    // A trilha começa na posição mais recente guardada; desconta o que já andou depois dela.
    const base = this.pose(0, alfa);
    const ponta = this.trilha[0] ?? base;
    const resto = Math.hypot(base.x - ponta.x, base.z - ponta.z);
    const k = Math.max(0, (membro * PATRULHA.espacoGrupo - resto) / RABISCO);
    const a = this.trilha[Math.min(Math.floor(k), this.trilha.length - 1)] ?? base;
    const b = this.trilha[Math.min(Math.floor(k) + 1, this.trilha.length - 1)] ?? a;
    const t = k - Math.floor(k);
    const angulo = misturarAngulo(a.angulo, b.angulo, t);
    // Em zigue-zague, cada uma um pouco para um lado.
    const lado = membro % 2 ? 0.55 : -0.35;
    return {
      x: misturar(a.x, b.x, t) + Math.cos(angulo) * lado,
      z: misturar(a.z, b.z, t) - Math.sin(angulo) * lado,
      angulo,
    };
  }
}

export const sentidoValido = (i: number, j: number, d: Sentido): boolean => {
  const a = i + DX[d];
  const b = j + DZ[d];
  return a >= 0 && a <= C.quadras && b >= 0 && b <= C.quadras;
};

/** Ponto no trecho reto que sai do nó (i, j), a `s` metros da saída do cruzamento. */
function noTrecho(i: number, j: number, d: Sentido, s: number, p: Ponto2): Ponto2 {
  const angulo = (d * Math.PI) / 2;
  p.x = i * C.passo + DX[d] * (T.parada + s) - DZ[d] * T.faixa;
  p.z = j * C.passo + DZ[d] * (T.parada + s) + DX[d] * T.faixa;
  p.angulo = angulo;
  return p;
}

/** Curva dentro do cruzamento, no espaço do nó: pontos a cada 1/16 e comprimento. */
interface Curva {
  pontos: Ponto2[];
  comprimento: number;
}
const curvas = new Map<number, Curva>();
function curva(de: Sentido, para: Sentido): Curva {
  const chave = de * 4 + para;
  const pronta = curvas.get(chave);
  if (pronta) return pronta;
  const a = { x: -DX[de] * T.parada - DZ[de] * T.faixa, z: -DZ[de] * T.parada + DX[de] * T.faixa };
  const b = { x: DX[para] * T.parada - DZ[para] * T.faixa, z: DZ[para] * T.parada + DX[para] * T.faixa };
  // Onde as duas mãos se encontram; em frente, basta o meio.
  const m =
    de === para
      ? { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
      : { x: DX[de] === 0 ? a.x : b.x, z: DX[de] === 0 ? b.z : a.z };
  const pontos: Ponto2[] = [];
  let comprimento = 0;
  const partes = 16;
  for (let k = 0; k <= partes; k++) {
    const t = k / partes;
    const u = 1 - t;
    const x = u * u * a.x + 2 * u * t * m.x + t * t * b.x;
    const z = u * u * a.z + 2 * u * t * m.z + t * t * b.z;
    const dx = 2 * u * (m.x - a.x) + 2 * t * (b.x - m.x);
    const dz = 2 * u * (m.z - a.z) + 2 * t * (b.z - m.z);
    const antes = pontos.at(-1);
    if (antes) comprimento += Math.hypot(x - antes.x, z - antes.z);
    pontos.push({ x, z, angulo: Math.atan2(dx, dz) });
  }
  const nova = { pontos, comprimento };
  curvas.set(chave, nova);
  return nova;
}

function naCurva(i: number, j: number, c: Curva, s: number, p: Ponto2): Ponto2 {
  const k = limitar((s / c.comprimento) * (c.pontos.length - 1), 0, c.pontos.length - 1.0001);
  const a = c.pontos[Math.floor(k)]!;
  const b = c.pontos[Math.floor(k) + 1]!;
  const t = k - Math.floor(k);
  p.x = i * C.passo + misturar(a.x, b.x, t);
  p.z = j * C.passo + misturar(a.z, b.z, t);
  p.angulo = misturarAngulo(a.angulo, b.angulo, t);
  return p;
}

const conflitos = new Map<number, boolean>();
/** Dois movimentos no mesmo cruzamento se atrapalham? */
export function conflitam(de1: Sentido, para1: Sentido, de2: Sentido, para2: Sentido): boolean {
  const chave = ((de1 * 4 + para1) * 4 + de2) * 4 + para2;
  let r = conflitos.get(chave);
  if (r === undefined) {
    const a = curva(de1, para1).pontos;
    const b = curva(de2, para2).pontos;
    r = a.some((p) => b.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 2.6));
    conflitos.set(chave, r);
  }
  return r;
}

interface Cruzamento {
  ativos: Unidade[];
  fila: Unidade[];
}

export type Metas = Readonly<Record<Classe, number>>;

export const CORES_MOTO = ['#1769d2', '#24282c', '#e5322d', '#f4f4f0', '#1f8a4c', '#7a2bbf', '#e07b1a'] as const;
const CAMISAS = ['#f2b705', '#fff8ec', '#7a2bbf', '#ff8f6b', '#2f7fc4', '#3b5b66', '#b9d48b', '#c92f2a'] as const;

export class Trafego {
  readonly unidades: Unidade[] = [];
  private readonly sorteio: () => number;
  private readonly cruzamentos = new Map<number, Cruzamento>();
  private proximoId = 1;
  private readonly tmp: Ponto2 = { x: 0, z: 0, angulo: 0 };

  constructor(semente: number) {
    this.sorteio = criarSorteio(semente);
  }

  /** Avança um passo. Devolve quem buzinou agora. */
  passo(dt: number, foco: { x: number; z: number }, moveis: readonly Movel[], metas: Metas): Unidade[] {
    this.reciclar(foco, moveis, metas);
    this.darVez();
    const buzinas: Unidade[] = [];
    for (const u of this.unidades) {
      this.mover(u, dt, moveis);
      if (u.bloqueado > T.buzinar && u.buzina <= 0 && !u.ehPolicia) {
        u.buzina = 3 + this.sorteio() * 4;
        buzinas.push(u);
      }
    }
    return buzinas;
  }

  /** Enche as ruas de uma vez, para a tela de carregamento. */
  preencher(foco: { x: number; z: number }, moveis: readonly Movel[], metas: Metas): void {
    for (let k = 0; k < 400; k++) this.reciclar(foco, moveis, metas, 22);
  }

  remover(u: Unidade): void {
    const k = this.unidades.indexOf(u);
    if (k >= 0) this.unidades.splice(k, 1);
    for (const c of this.cruzamentos.values()) {
      c.ativos = c.ativos.filter((o) => o !== u);
      c.fila = c.fila.filter((o) => o !== u);
    }
  }

  assustar(u: Unidade): void {
    u.susto = T.susto;
  }

  /** Trecho da volta (avenida e estrada) mais perto de `p`, andando para o mesmo lado. */
  private inserirNaRota(p: Ponto2, classe: Classe, cor: string, tipo: number, camisa?: string): Unidade | null {
    const { pontos, comprimento } = rota();
    let melhor = -1;
    let menor = 9;
    pontos.forEach((q, k) => {
      const custo = Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(diferencaAngulo(p.angulo, q.angulo)) * 3;
      if (custo < menor) [menor, melhor] = [custo, k];
    });
    const s = (melhor / pontos.length) * comprimento;
    if (melhor < 0 || !this.vagoNaRota(s, 7)) return null;
    return this.encaixar(this.criarNaRota(classe, s, 1, cor, tipo, camisa), p);
  }

  private vagoNaRota(s: number, espaco: number): boolean {
    return !this.unidades.some(
      (u) => u.naRota && (aFrente(s, u.s) < espaco + u.atras || aFrente(u.s, s) < espaco + u.meioComprimento),
    );
  }

  private criarNaRota(classe: Classe, s: number, membros: number, cor: string, tipo: number, camisa?: string): Unidade {
    const u = new Unidade(
      this.proximoId++, classe, tipo, cor, camisa ?? (sortearItem(this.sorteio, CAMISAS) as string), membros, -1, -1, 0,
    );
    u.naRota = true;
    u.s = s;
    // Na avenida todo mundo anda mais depressa.
    u.velCruzeiro = misturar(T.velMinima, T.velMaxima, this.sorteio()) * (u.ehPolicia ? 0.9 : T.expressa);
    u.v = u.velCruzeiro * 0.6;
    naRota(s, u.atual);
    Object.assign(u.anterior, u.atual);
    for (let k = 0; k < (membros * PATRULHA.espacoGrupo) / RABISCO + 2; k++) {
      u.trilha.push(naRota(s - k * RABISCO, { x: 0, z: 0, angulo: 0 }));
    }
    this.unidades.push(u);
    return u;
  }

  /** Começa na posição `p` e desliza até o caminho certo. */
  private encaixar(u: Unidade, p: Ponto2): Unidade {
    u.ajuste.x = p.x - u.atual.x;
    u.ajuste.z = p.z - u.atual.z;
    u.ajuste.angulo = diferencaAngulo(u.atual.angulo, p.angulo);
    Object.assign(u.atual, p);
    Object.assign(u.anterior, p);
    return u;
  }

  /** Devolve ao trânsito alguém que estava solto (fim de perseguição). Null se não couber ali. */
  inserir(p: Ponto2, classe: Classe, cor: string, tipo: number, camisa?: string): Unidade | null {
    let melhor: { i: number; j: number; d: Sentido; s: number; custo: number } | null = null;
    for (let i = 0; i <= C.quadras; i++) {
      for (let j = 0; j <= C.quadras; j++) {
        if (Math.hypot(i * C.passo - p.x, j * C.passo - p.z) > C.passo * 1.3) continue;
        for (const d of [0, 1, 2, 3] as const) {
          if (!sentidoValido(i, j, d)) continue;
          const s = limitar((p.x - i * C.passo) * DX[d] + (p.z - j * C.passo) * DZ[d] - T.parada, 0, TRECHO - 6);
          const q = noTrecho(i, j, d, s, this.tmp);
          const custo = Math.hypot(q.x - p.x, q.z - p.z) + Math.abs(diferencaAngulo(p.angulo, q.angulo)) * 4;
          if (custo < (melhor?.custo ?? 14) && this.vago(i, j, d, s, 7)) melhor = { i, j, d, s, custo };
        }
      }
    }
    if (!melhor) return this.inserirNaRota(p, classe, cor, tipo, camisa);
    return this.encaixar(this.criar(classe, melhor.i, melhor.j, melhor.d, melhor.s, 1, cor, tipo, camisa), p);
  }

  private criar(
    classe: Classe, i: number, j: number, d: Sentido, s: number, membros: number, cor: string, tipo: number,
    camisa = sortearItem(this.sorteio, CAMISAS) as string,
  ): Unidade {
    const u = new Unidade(this.proximoId++, classe, tipo, cor, camisa, membros, i, j, d);
    u.s = s;
    u.velCruzeiro = misturar(T.velMinima, T.velMaxima, this.sorteio()) * (u.ehPolicia ? 0.8 : 1);
    u.v = u.velCruzeiro * 0.6;
    this.escolherSaida(u);
    noTrecho(i, j, d, s, u.atual);
    Object.assign(u.anterior, u.atual);
    for (let k = 0; k < (membros * PATRULHA.espacoGrupo) / RABISCO + 2; k++) {
      u.trilha.push(noTrecho(i, j, d, s - k * RABISCO, { x: 0, z: 0, angulo: 0 }));
    }
    this.unidades.push(u);
    return u;
  }

  private vago(i: number, j: number, d: Sentido, s: number, espaco: number): boolean {
    return !this.unidades.some(
      (u) => !u.cruzando && u.i === i && u.j === j && u.sentido === d && u.s - u.atras < s + espaco && u.s + u.meioComprimento > s - espaco,
    );
  }

  /** Some com quem ficou longe e cria novos fora da vista. */
  private reciclar(foco: { x: number; z: number }, moveis: readonly Movel[], metas: Metas, minimo: number = T.nascerMin): void {
    const conta: Record<Classe, number> = { carro: 0, moto: 0, viatura: 0, patrulha: 0 };
    for (const u of [...this.unidades]) {
      const d = Math.hypot(u.atual.x - foco.x, u.atual.z - foco.z);
      // Moto de polícia avulsa (sobrou de uma perseguição): não conta, e sai quando ninguém está perto.
      if (u.classe === 'patrulha' && u.membros < PATRULHA.grupoMinimo) {
        if (d > T.nascerMin) this.remover(u);
        continue;
      }
      const travado = Math.max(u.bloqueado, u.parado - 25) > T.desistir && d > 45;
      if (d > T.sumir || travado || (conta[u.classe] >= metas[u.classe] && d > T.nascerMin)) this.remover(u);
      else conta[u.classe]++;
    }
    const falta = (['patrulha', 'viatura', 'moto', 'carro'] as const).find((c) => conta[c] < metas[c]);
    if (!falta) return;
    const pertoDaRota = rota().pontos.some((p, k) => k % 20 === 0 && Math.hypot(p.x - foco.x, p.z - foco.z) < T.nascerMax);
    for (let tentativa = 0; tentativa < 6; tentativa++) {
      if (pertoDaRota && this.sorteio() < T.parteNaRota) {
        if (this.nascerNaRota(falta, foco, moveis, minimo)) return;
        continue;
      }
      const i = Math.floor(this.sorteio() * (C.quadras + 1));
      const j = Math.floor(this.sorteio() * (C.quadras + 1));
      const d = Math.floor(this.sorteio() * 4) as Sentido;
      if (!sentidoValido(i, j, d)) continue;
      const s = 12 + this.sorteio() * (TRECHO - 20);
      const p = noTrecho(i, j, d, s, this.tmp);
      const distancia = Math.hypot(p.x - foco.x, p.z - foco.z);
      if (distancia < minimo || distancia > T.nascerMax || !this.vago(i, j, d, s, 9)) continue;
      if (moveis.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 9)) continue;
      const { tipo, cor } = this.sortearVeiculo(falta);
      this.criar(falta, i, j, d, s, this.sortearMembros(falta), cor, tipo);
      return;
    }
  }

  private sortearMembros(classe: Classe): number {
    if (classe !== 'patrulha') return 1;
    return PATRULHA.grupoMinimo + Math.floor(this.sorteio() * (PATRULHA.grupoMaximo - PATRULHA.grupoMinimo + 1));
  }

  private nascerNaRota(falta: Classe, foco: { x: number; z: number }, moveis: readonly Movel[], minimo: number): boolean {
    const s = this.sorteio() * rota().comprimento;
    const p = naRota(s, this.tmp);
    const distancia = Math.hypot(p.x - foco.x, p.z - foco.z);
    if (distancia < minimo || distancia > T.nascerMax || !this.vagoNaRota(s, 12)) return false;
    if (moveis.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 9)) return false;
    const { tipo, cor } = this.sortearVeiculo(falta);
    this.criarNaRota(falta, s, this.sortearMembros(falta), cor, tipo);
    return true;
  }

  private sortearVeiculo(classe: Classe): { tipo: number; cor: string } {
    if (classe === 'viatura') return { tipo: TIPO_VIATURA, cor: CARROS[TIPO_VIATURA]?.cores[0] ?? '#ffffff' };
    if (classe === 'patrulha') return { tipo: 0, cor: '#f1f1ec' };
    if (classe === 'moto') return { tipo: 0, cor: sortearItem(this.sorteio, CORES_MOTO) };
    let r = this.sorteio() * CARROS.reduce((s, c) => s + c.peso, 0);
    const tipo = Math.max(0, CARROS.findIndex((c) => (r -= c.peso) < 0));
    return { tipo, cor: sortearItem(this.sorteio, CARROS[tipo]?.cores ?? ['#ffffff']) };
  }

  private escolherSaida(u: Unidade): void {
    const i = u.i + DX[u.sentido];
    const j = u.j + DZ[u.sentido];
    const opcoes = ([[0, 0.5], [-1, 0.27], [1, 0.23]] as const).filter(([g]) => sentidoValido(i, j, virar(u.sentido, g)));
    let r = this.sorteio() * opcoes.reduce((s, [, peso]) => s + peso, 0);
    const escolha = opcoes.find(([, peso]) => (r -= peso) < 0) ?? opcoes[0];
    u.proxima = virar(u.sentido, escolha?.[0] ?? 0);
  }

  private cruzamento(i: number, j: number): Cruzamento {
    const chave = i * 100 + j;
    let c = this.cruzamentos.get(chave);
    if (!c) this.cruzamentos.set(chave, (c = { ativos: [], fila: [] }));
    return c;
  }

  /** Quem chega primeiro passa primeiro; dois passam juntos se os caminhos não se cruzam. */
  private darVez(): void {
    for (const [chave, c] of this.cruzamentos) {
      if (c.fila.length === 0) continue;
      const i = Math.floor(chave / 100);
      const j = chave % 100;
      const naFrente: Unidade[] = [];
      for (const u of [...c.fila]) {
        const atrapalha = (o: Unidade): boolean =>
          // Da mesma rua, um atrás do outro: a distância entre eles já é cuidada em `mover`.
          o.sentido === u.sentido && !o.cruzando ? true : conflitam(o.sentido, o.proxima, u.sentido, u.proxima) && !this.mesmaOrigem(o, u);
        const saidaLivre = this.vagoNaSaida(i, j, u);
        if (saidaLivre && !c.ativos.some(atrapalha) && !naFrente.some(atrapalha)) {
          u.temVez = true;
          c.fila.splice(c.fila.indexOf(u), 1);
          c.ativos.push(u);
        } else if (saidaLivre) naFrente.push(u);
      }
    }
  }

  private mesmaOrigem(o: Unidade, u: Unidade): boolean {
    return o.cruzando && o.sentido === u.sentido && o.s - o.atras > 3;
  }

  /** Só entra no cruzamento se couber do outro lado: ninguém fecha a esquina. */
  private vagoNaSaida(i: number, j: number, u: Unidade): boolean {
    const precisa = u.meioComprimento + u.atras + T.folga;
    return !this.unidades.some(
      (o) => o !== u && !o.cruzando && o.i === i && o.j === j && o.sentido === u.proxima && o.s - o.atras < precisa && o.v < 3,
    );
  }

  /** Ponto do caminho a `d` metros à frente. */
  private adiante(u: Unidade, d: number, p: Ponto2): Ponto2 {
    let s = u.s + d;
    if (u.naRota) return naRota(s, p);
    let { i, j } = u;
    if (!u.cruzando) {
      if (s <= TRECHO) return noTrecho(i, j, u.sentido, s, p);
      s -= TRECHO;
      i += DX[u.sentido];
      j += DZ[u.sentido];
    }
    const c = curva(u.sentido, u.proxima);
    if (s <= c.comprimento) return naCurva(i, j, c, s, p);
    return noTrecho(i, j, u.proxima, s - c.comprimento, p);
  }

  private mover(u: Unidade, dt: number, moveis: readonly Movel[]): void {
    const metade = u.meioComprimento;
    const caminho = curva(u.sentido, u.proxima);
    const fim = u.naRota ? Infinity : u.cruzando ? caminho.comprimento : TRECHO;
    const resta = fim - u.s;
    // Espaço livre à frente do para-choque e velocidade do que está lá.
    let livre = Infinity;
    let velFrente = 0;
    const obstaculo = (espaco: number, vel: number): void => {
      if (espaco < livre) {
        livre = espaco;
        velFrente = Math.max(0, vel);
      }
    };

    for (const o of this.unidades) {
      if (o === u || o.naRota !== u.naRota) continue;
      if (u.naRota) {
        const d = aFrente(u.s, o.s);
        if (d < 80) obstaculo(d - o.atras - metade, o.v);
        continue;
      }
      if (o.cruzando === u.cruzando && o.i === u.i && o.j === u.j && o.sentido === u.sentido && o.s > u.s) {
        if (!u.cruzando || o.proxima === u.proxima || o.s < 7) obstaculo(o.s - u.s - o.atras - metade, o.v);
      } else if (!o.cruzando && (u.cruzando || u.temVez)) {
        // Quem já saiu para a rua em que vou entrar.
        const ni = u.cruzando ? u.i : u.i + DX[u.sentido];
        const nj = u.cruzando ? u.j : u.j + DZ[u.sentido];
        if (o.i === ni && o.j === nj && o.sentido === u.proxima) {
          obstaculo(resta + (u.cruzando ? 0 : caminho.comprimento) + o.s - o.atras - metade, o.v);
        }
      } else if (!u.cruzando && u.temVez && o.cruzando && o.sentido === u.sentido && o.i === u.i + DX[u.sentido] && o.j === u.j + DZ[u.sentido]) {
        obstaculo(resta + o.s - o.atras - metade, o.v);
      }
    }

    // Quem não segue as regras do trânsito: o jogador, a moto dele, polícia perseguindo, vítimas.
    let atrapalhado = false;
    const alcance = metade + 5 + u.v * 1.6;
    for (const m of moveis) {
      const dx = m.x - u.atual.x;
      const dz = m.z - u.atual.z;
      if (dx * dx + dz * dz > (alcance + 6) ** 2) continue;
      for (let d = metade * 0.5; d <= alcance; d += 1) {
        const p = this.adiante(u, d, this.tmp);
        if (Math.hypot(m.x - p.x, m.z - p.z) > m.raio + (u.ehMoto ? 0.6 : T.margemLateral)) continue;
        const vel = m.vx * Math.sin(p.angulo) + m.vz * Math.cos(p.angulo);
        const espaco = d - metade - m.raio * 0.5;
        if (espaco < livre) atrapalhado = vel < 1;
        obstaculo(espaco, vel);
        break;
      }
    }
    if (!u.naRota && !u.cruzando && !u.temVez) {
      obstaculo(resta - metade, 0);
      if (resta < T.pedirVez + u.v) {
        const c = this.cruzamento(u.i + DX[u.sentido], u.j + DZ[u.sentido]);
        if (!c.fila.includes(u)) c.fila.push(u);
      }
    }

    // Velocidade desejada: devagar nas curvas, já reduzindo antes de chegar.
    const naEsquina: number = u.sentido === u.proxima ? T.velCruzamento : T.velCurva;
    const v0 = u.naRota
      ? Math.min(u.velCruzeiro, velocidadeNaCurva(u.s, this.tmp), velocidadeNaCurva(u.s + u.v * 1.4, this.tmp) + 1)
      : u.cruzando ? naEsquina : Math.min(u.velCruzeiro, Math.sqrt(naEsquina ** 2 + 2 * 2.2 * Math.max(0, resta)));
    let a: number;
    if (u.susto > 0) {
      u.susto -= dt;
      a = -T.freadaMaxima;
    } else {
      // Modelo clássico de motorista: acelera se há espaço e freia conforme chega perto.
      const seguro = T.folga + u.v * T.tempoSeguro + (u.v * (u.v - velFrente)) / (2 * Math.sqrt(T.aceleracao * T.freada));
      const aperto = livre === Infinity ? 0 : Math.max(0, seguro) / Math.max(0.1, livre);
      a = T.aceleracao * (1 - (u.v / v0) ** 4 - aperto ** 2);
      if (livre < 0.4) a = -T.freadaMaxima;
    }
    a = limitar(a, -T.freadaMaxima, T.aceleracao);
    u.v = Math.max(0, u.v + a * dt);
    u.freando = a < -1 || u.v < 0.2;
    u.parado = u.v < 0.3 ? u.parado + dt : 0;
    u.bloqueado = atrapalhado && u.v < 0.3 ? u.bloqueado + dt : 0;
    u.buzina -= dt;

    u.s += u.v * dt;
    if (u.naRota) u.s %= rota().comprimento;
    if (u.s >= fim) {
      if (u.cruzando) {
        u.s -= fim;
        u.cruzando = false;
        u.sentido = u.proxima;
        this.escolherSaida(u);
      } else if (u.temVez) {
        u.s -= fim;
        u.cruzando = true;
        u.temVez = false;
        u.i += DX[u.sentido];
        u.j += DZ[u.sentido];
      } else {
        u.s = fim;
        u.v = 0;
      }
    }
    // Libera o cruzamento quando a traseira já saiu dele.
    if (!u.naRota && !u.cruzando && u.s > u.atras) {
      const c = this.cruzamentos.get(u.i * 100 + u.j);
      const k = c?.ativos.indexOf(u) ?? -1;
      if (c && k >= 0) c.ativos.splice(k, 1);
    }

    Object.assign(u.anterior, u.atual);
    this.adiante(u, 0, u.atual);
    const k = Math.exp(-1.8 * dt);
    u.ajuste.x *= k;
    u.ajuste.z *= k;
    u.ajuste.angulo *= k;
    u.atual.x += u.ajuste.x;
    u.atual.z += u.ajuste.z;
    u.atual.angulo += u.ajuste.angulo;
    u.rodas += (u.v * dt) / 0.31;
    const giro = diferencaAngulo(u.anterior.angulo, u.atual.angulo) / dt;
    u.rolagem += (limitar((-giro * u.v) / 9.8, -0.5, 0.5) - u.rolagem) * Math.min(1, 6 * dt);
    u.esterco += (estercoDoGiro(-giro, u.v) - u.esterco) * Math.min(1, 7 * dt);
    if (u.membros > 1) {
      const ponta = u.trilha[0];
      if (!ponta || Math.hypot(ponta.x - u.atual.x, ponta.z - u.atual.z) >= RABISCO) {
        // Reaproveita o ponto mais velho.
        const p = u.trilha.pop() ?? { x: 0, z: 0, angulo: 0 };
        u.trilha.unshift(Object.assign(p, u.atual));
      }
    }
  }
}
