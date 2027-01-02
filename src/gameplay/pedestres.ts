import { CIDADE as C } from '../config/cidade';
import { PEDESTRES as P, REACAO as R } from '../config/pedestres';
import { diferencaAngulo, misturar, suavizar } from '../core/matematica';
import type { Solidos } from '../world/solidos';
import type { Movel } from '../world/vida-tipos';

/**
 * Gente a pé, sem Three.js nem física. As calçadas formam uma grade: em cada rua há duas linhas, uma de cada lado.
 * A linha 2a fica antes da rua a, e a 2a + 1, depois dela. Entre uma linha ímpar e a seguinte há um quarteirão;
 * entre uma par e a seguinte, uma rua para atravessar na faixa.
 */
const PRIMEIRA = 1;
const ULTIMA = C.quadras * 2;
const DX = [0, 1, 0, -1] as const;
const DZ = [1, 0, -1, 0] as const;

export const linhaDaCalcada = (i: number): number => Math.floor(i / 2) * C.passo + (i % 2 ? P.linha : -P.linha);
const naBeirada = (i: number): boolean => i < PRIMEIRA || i > ULTIMA;
/** O trecho que sai de (i, j) nesse sentido passa por cima de uma rua? */
export const atravessaRua = (i: number, j: number, d: number): boolean => {
  const de = DX[d] ? i : j;
  return Math.min(de, de + DX[d]! + DZ[d]!) % 2 === 0;
};

export type EstadoPedestre = 'andando' | 'esperando' | 'conversando' | 'vendo' | 'pulando' | 'assustado' | 'caido' | 'ligando';

export interface Pedestre {
  /** Número da vaga: diz qual morador ele é. */
  readonly id: number;
  x: number;
  z: number;
  angulo: number;
  v: number;
  estado: EstadoPedestre;
  /** Tempo no estado atual. */
  t: number;
  /** De onde saiu, na grade das calçadas, e para que lado vai. */
  i: number;
  j: number;
  d: number;
  passo: number;
  correndo: number;
  /** Filma o grau com o celular, em vez de torcer. */
  filma: boolean;
  /** Com quem conversa. */
  par: Pedestre | null;
  /** Aonde olhar quando está parado. */
  olhar: { x: number; z: number };
  pulo: { x: number; z: number };
  perigo: number;
  /** Para onde voltar quando o susto ou o grau passar. */
  volta: 'andando' | 'conversando';
  /** Tempo até completar a ligação. Zero: não vai ligar. */
  ligacao: number;
  /** Tempo tentando andar sem sair do lugar. */
  preso: number;
}

export interface Ameaca {
  x: number;
  z: number;
  angulo: number;
  velocidade: number;
  modo: 'pe' | 'moto' | 'carro';
  /** Segundos de grau até agora. */
  grau: number;
  /** Meia largura e meio comprimento do veículo. */
  larg: number;
  comp: number;
}

export type EventoPedestre = { tipo: 'atingido'; quem: Pedestre; forca: number } | { tipo: 'ligou' | 'torceu'; quem: Pedestre };

export class Pedestres {
  readonly todos: Pedestre[] = [];
  private livres: number[] = [];
  private criados = 0;

  constructor(private readonly solidos: Pick<Solidos, 'empurrar' | 'linhaLivre'>, private readonly sorteio: () => number) {}

  /** `meta`: quantos devem existir agora. */
  passo(dt: number, j: Ameaca, veiculos: readonly Movel[], meta: number): EventoPedestre[] {
    this.reciclar(j, meta, P.nascerMin, false);
    const eventos: EventoPedestre[] = [];
    for (const p of this.todos) this.mover(p, dt, j, veiculos, eventos);
    this.separar(j);
    return eventos;
  }

  /** Enche as calçadas de uma vez, no carregamento. */
  preencher(foco: { x: number; z: number }, meta: number): void {
    for (let k = 0; k < 300; k++) this.reciclar(foco, meta, 14, true);
  }

  remover(p: Pedestre): void {
    const k = this.todos.indexOf(p);
    if (k < 0) return;
    this.todos.splice(k, 1);
    this.livres.push(p.id);
    if (p.par) this.separarPar(p);
  }

  /** O jogador buzinou: quem está na rua corre, quem está na calçada olha. */
  buzina(x: number, z: number): void {
    for (const p of this.todos) {
      if (Math.hypot(p.x - x, p.z - z) > R.buzinaLonge) continue;
      if (this.noAsfalto(p)) p.correndo = Math.max(p.correndo, 2.5);
      else if (p.estado === 'andando' || p.estado === 'conversando') this.parar(p, 'assustado', { x, z }, R.susto - R.buzinaOlha);
    }
  }

  /** Barulho de batida: quem está perto corre para longe. */
  espantar(x: number, z: number): void {
    for (const p of this.todos) {
      if (p.estado === 'caido' || p.estado === 'ligando' || Math.hypot(p.x - x, p.z - z) > R.medoLonge) continue;
      if (p.par) this.separarPar(p);
      p.correndo = R.medoTempo;
      p.estado = 'andando';
      p.t = 0;
      // Está indo na direção da batida: dá meia-volta.
      if (!this.noAsfalto(p) && (x - p.x) * DX[p.d]! + (z - p.z) * DZ[p.d]! > 0) this.darMeiaVolta(p);
    }
  }

  /** Levantou-se depois de cair. */
  levantou(p: Pedestre, x: number, z: number, angulo: number): void {
    Object.assign(p, { x, z, angulo, v: 0, estado: 'ligando', t: 0, ligacao: R.ligar });
  }

  noAsfalto(p: { x: number; z: number }): boolean {
    return Math.min(Math.abs(p.x - Math.round(p.x / C.passo) * C.passo), Math.abs(p.z - Math.round(p.z / C.passo) * C.passo)) < C.meiaRua;
  }

  // ---------- por dentro ----------

  private mover(p: Pedestre, dt: number, j: Ameaca, veiculos: readonly Movel[], eventos: EventoPedestre[]): void {
    p.t += dt;
    p.correndo = Math.max(0, p.correndo - dt);
    if (p.estado === 'caido') return;
    if (this.foiAtingido(p, j, dt)) {
      if (p.par) this.separarPar(p);
      p.estado = 'caido';
      p.t = 0;
      eventos.push({ tipo: 'atingido', quem: p, forca: j.velocidade });
      return;
    }
    if (p.estado === 'pulando') {
      p.v = R.puloVel * (1 - (p.t / R.puloTempo) * 0.6);
      p.x += p.pulo.x * p.v * dt;
      p.z += p.pulo.z * p.v * dt;
      this.solidos.empurrar(p, P.raio);
      if (p.t > R.puloTempo) this.parar(p, 'assustado', j, 0);
      return;
    }
    this.verPerigo(p, j, dt);
    if ((p.estado as EstadoPedestre) === 'pulando') return;

    if (p.estado === 'ligando') {
      this.ficar(p, p.olhar, dt);
      p.olhar.x = j.x;
      p.olhar.z = j.z;
      if (p.ligacao > 0 && (p.ligacao -= dt) <= 0) eventos.push({ tipo: 'ligou', quem: p });
      if (p.ligacao <= 0 && p.t > R.ligar + 2) this.seguir(p);
      return;
    }
    // Um bom grau para a calçada.
    const d = Math.hypot(j.x - p.x, j.z - p.z);
    const bonito = j.modo === 'moto' && j.grau > R.grauTempo && d < R.grauLonge;
    if (bonito && !this.noAsfalto(p) && (p.estado === 'andando' || p.estado === 'conversando' || p.estado === 'esperando') && p.correndo <= 0) {
      this.parar(p, 'vendo', j, 0);
      eventos.push({ tipo: 'torceu', quem: p });
    }
    if (p.estado === 'vendo') {
      if (bonito) p.t = 0;
      p.olhar.x = j.x;
      p.olhar.z = j.z;
      this.ficar(p, p.olhar, dt);
      if (p.t > R.grauSobra) this.seguir(p);
      return;
    }
    if (p.estado === 'assustado') {
      this.ficar(p, p.olhar, dt);
      if (p.t > R.susto) this.seguir(p);
      return;
    }
    if (p.estado === 'conversando') {
      if (p.par) this.ficar(p, p.par, dt);
      else this.seguir(p);
      return;
    }
    this.andar(p, dt, veiculos);
  }

  private andar(p: Pedestre, dt: number, veiculos: readonly Movel[]): void {
    const fim = this.fimDoTrecho(p);
    const falta = (fim.x - p.x) * DX[p.d]! + (fim.z - p.z) * DZ[p.d]!;
    if (falta < 0.35) {
      p.i += DX[p.d]!;
      p.j += DZ[p.d]!;
      this.escolherRumo(p);
      return;
    }
    // Antes de descer o meio-fio, espera a rua ficar livre.
    const rua = atravessaRua(p.i, p.j, p.d);
    if (rua && !this.noAsfalto(p) && falta > P.linha) {
      const noMeioFio = falta - (P.linha + C.meiaRua) < 0.5;
      if (noMeioFio && !this.ruaLivre(p, fim, veiculos)) {
        if (p.estado !== 'esperando') this.mudar(p, 'esperando');
        this.ficar(p, { x: p.x + DX[p.d]!, z: p.z + DZ[p.d]! }, dt);
        if (p.t > P.esperaMaxima) this.escolherRumo(p, true);
        return;
      }
    }
    if (p.estado !== 'andando') this.mudar(p, 'andando');
    const vel = p.correndo > 0 ? P.correr : rua ? p.passo * P.atravessar : p.passo;
    p.v += (vel - p.v) * suavizar(6, dt);
    // Mira um pouco à frente, na linha dele: se saiu do caminho, volta aos poucos.
    const aoX = DX[p.d]! !== 0;
    const mira = Math.min(falta, 1.8);
    const alvo = aoX ? { x: p.x + DX[p.d]! * mira, z: fim.z } : { x: fim.x, z: p.z + DZ[p.d]! * mira };
    const rumo = Math.atan2(alvo.x - p.x, alvo.z - p.z);
    p.angulo += diferencaAngulo(p.angulo, rumo) * suavizar(7, dt);
    const [x, z] = [p.x, p.z];
    p.x += Math.sin(rumo) * p.v * dt;
    p.z += Math.cos(rumo) * p.v * dt;
    this.solidos.empurrar(p, P.raio);
    const andou = (p.x - x) * DX[p.d]! + (p.z - z) * DZ[p.d]!;
    p.preso = andou < p.v * dt * 0.25 ? p.preso + dt : 0;
    if (p.preso > 1.2) {
      p.preso = 0;
      if (!this.noAsfalto(p)) this.darMeiaVolta(p);
    }
  }

  /** Parado, virando o corpo para `para`. */
  private ficar(p: Pedestre, para: { x: number; z: number }, dt: number): void {
    p.v += (0 - p.v) * suavizar(10, dt);
    p.angulo += diferencaAngulo(p.angulo, Math.atan2(para.x - p.x, para.z - p.z)) * suavizar(6, dt);
  }

  /** Ponto em que termina o trecho de agora, já na mão direita de quem anda. */
  private fimDoTrecho(p: Pedestre): { x: number; z: number } {
    const d = p.d;
    return {
      x: linhaDaCalcada(p.i + DX[d]!) - DZ[d]! * P.direita,
      z: linhaDaCalcada(p.j + DZ[d]!) + DX[d]! * P.direita,
    };
  }

  private rumos(p: Pedestre): number[] {
    return [0, 1, 2, 3].filter((d) => !naBeirada(p.i + DX[d]!) && !naBeirada(p.j + DZ[d]!));
  }

  /** Na esquina: segue, vira ou atravessa. Só volta por onde veio se não houver outro jeito. */
  private escolherRumo(p: Pedestre, semAtravessar = false): void {
    const opcoes = this.rumos(p).filter((d) => d !== (p.d + 2) % 4 || semAtravessar);
    const ruas = semAtravessar ? [] : opcoes.filter((d) => atravessaRua(p.i, p.j, d));
    const calcadas = opcoes.filter((d) => !atravessaRua(p.i, p.j, d));
    const lista = ruas.length && (!calcadas.length || this.sorteio() < P.chanceAtravessar) ? ruas : calcadas;
    p.d = lista[Math.floor(this.sorteio() * lista.length)] ?? (p.d + 2) % 4;
    this.mudar(p, 'andando');
  }

  private darMeiaVolta(p: Pedestre): void {
    p.i += DX[p.d]!;
    p.j += DZ[p.d]!;
    p.d = (p.d + 2) % 4;
    this.mudar(p, 'andando');
  }

  private ruaLivre(p: Pedestre, fim: { x: number; z: number }, veiculos: readonly Movel[]): boolean {
    for (const m of veiculos) {
      if (Math.abs(m.x - p.x) > 60 || Math.abs(m.z - p.z) > 60) continue;
      const anda = Math.hypot(m.vx, m.vz) > 0.5;
      for (let t = 0; t <= (anda ? P.olharCarros : 0); t += 0.4) {
        if (distanciaAoTrecho(m.x + m.vx * t, m.z + m.vz * t, p, fim) < m.raio + (anda ? P.folgaCarros : 0.4)) return false;
      }
    }
    return true;
  }

  private foiAtingido(p: Pedestre, j: Ameaca, dt: number): boolean {
    if (j.modo === 'pe' || j.velocidade < R.derruba) return false;
    const { frente, lado } = noVeiculo(p, j);
    return Math.abs(lado) < j.larg + P.raio && frente > -j.comp && frente < j.comp + P.raio + j.velocidade * dt;
  }

  /** Alguém vem rápido para cima dele? Depois de um instante, pula para o lado mais livre. */
  private verPerigo(p: Pedestre, j: Ameaca, dt: number): void {
    const { frente, lado } = noVeiculo(p, j);
    const vem = j.modo !== 'pe' && j.velocidade > R.perigoVel && frente > 0
      && frente - j.comp < j.velocidade * R.perigoTempo && Math.abs(lado) < j.larg + R.perigoLado;
    p.perigo = vem ? p.perigo + dt : 0;
    if (p.perigo < R.reflexo) return;
    p.perigo = 0;
    const s = Math.sin(j.angulo);
    const k = Math.cos(j.angulo);
    /** Para o lado, com um pouco para a frente ou para trás se houver um poste ou uma árvore no caminho. */
    const para = (sentido: number, ao: number): { x: number; z: number } => {
      const n = Math.hypot(1, ao);
      return { x: (k * sentido + s * ao) / n, z: (-s * sentido + k * ao) / n };
    };
    const livre = (v: { x: number; z: number }): boolean => [0.5, 0.9, 1.3].every((m) => !this.solidos.empurrar({ x: p.x + v.x * m, z: p.z + v.z * m }, P.raio));
    const perto = lado >= 0 ? 1 : -1;
    const opcoes = [para(perto, 0), para(-perto, 0), para(perto, 0.6), para(perto, -0.6), para(-perto, 0.6), para(-perto, -0.6)];
    // Já saiu da frente: não pula de volta para o outro lado.
    const salvo = Math.abs(lado) > j.larg + P.raio + 0.15;
    const pulo = opcoes.find((o, i) => livre(o) && !(salvo && [1, 4, 5].includes(i)));
    if (!pulo && salvo) return;
    p.pulo = pulo ?? opcoes[0]!;
    if (p.par) this.separarPar(p);
    p.angulo = Math.atan2(p.pulo.x, p.pulo.z);
    this.mudar(p, 'pulando');
  }

  private parar(p: Pedestre, estado: 'vendo' | 'assustado', olhar: { x: number; z: number }, t: number): void {
    p.volta = p.par ? 'conversando' : 'andando';
    this.mudar(p, estado);
    p.t = t;
    p.olhar = { x: olhar.x, z: olhar.z };
  }

  private seguir(p: Pedestre): void {
    this.mudar(p, p.volta === 'conversando' && p.par ? 'conversando' : 'andando');
  }

  private mudar(p: Pedestre, estado: EstadoPedestre): void {
    p.estado = estado;
    p.t = 0;
    p.preso = 0;
  }

  private separarPar(p: Pedestre): void {
    const outro = p.par;
    p.par = null;
    p.volta = 'andando';
    if (!outro) return;
    outro.par = null;
    outro.volta = 'andando';
  }

  /** Ninguém atravessa ninguém, nem o jogador a pé. */
  private separar(j: Ameaca): void {
    const { todos } = this;
    for (let a = 0; a < todos.length; a++) {
      const p = todos[a]!;
      if (p.estado === 'caido') continue;
      for (let b = a + 1; b < todos.length; b++) {
        const q = todos[b]!;
        const [dx, dz] = [q.x - p.x, q.z - p.z];
        if (q.estado === 'caido' || Math.abs(dx) > 0.55 || Math.abs(dz) > 0.55) continue;
        const d = Math.hypot(dx, dz);
        if (d >= 0.55 || d < 1e-4) continue;
        const k = ((0.55 - d) / d) * 0.25;
        p.x -= dx * k;
        p.z -= dz * k;
        q.x += dx * k;
        q.z += dz * k;
      }
      // Encostado devagar por um veículo, também é só empurrado.
      if (Math.abs(j.x - p.x) > 4 || Math.abs(j.z - p.z) > 4) continue;
      const meio = j.modo === 'pe' ? 0 : Math.max(0, j.comp - j.larg);
      const ao = Math.max(-meio, Math.min(meio, noVeiculo(p, j).frente));
      const [dx, dz] = [p.x - j.x - Math.sin(j.angulo) * ao, p.z - j.z - Math.cos(j.angulo) * ao];
      const d = Math.hypot(dx, dz);
      const perto = P.raio + j.larg;
      if (d >= perto || d < 1e-4) continue;
      p.x += (dx / d) * (perto - d);
      p.z += (dz / d) * (perto - d);
      this.solidos.empurrar(p, P.raio);
    }
  }

  private reciclar(foco: { x: number; z: number }, meta: number, minimo: number, aVista: boolean): void {
    for (const p of [...this.todos]) {
      const d = Math.hypot(p.x - foco.x, p.z - foco.z);
      if (d > P.sumir || (this.todos.length > meta && d > P.aVista && p.estado !== 'ligando')) this.remover(p);
    }
    if (this.todos.length >= meta) return;
    for (let tentativa = 0; tentativa < 4; tentativa++) {
      const a = this.sorteio() * Math.PI * 2;
      const longe = misturar(minimo, P.nascerMax, this.sorteio());
      const perto = { x: foco.x + Math.sin(a) * longe, z: foco.z + Math.cos(a) * longe };
      // O meio do quarteirão de alguma calçada perto dali.
      const coluna = Math.floor(perto.x / C.passo);
      const linha = Math.floor(perto.z / C.passo);
      if (coluna < 0 || linha < 0 || coluna >= C.quadras || linha >= C.quadras) continue;
      const d = Math.floor(this.sorteio() * 4);
      const lado = this.sorteio() < 0.5 ? 1 : 2;
      const [i, j] = DX[d] ? [coluna * 2 + (DX[d]! > 0 ? 1 : 2), linha * 2 + lado] : [coluna * 2 + lado, linha * 2 + (DZ[d]! > 0 ? 1 : 2)];
      const ao = 3 + this.sorteio() * (C.passo - 2 * P.linha - 6);
      const x = linhaDaCalcada(i) + DX[d]! * ao - DZ[d]! * P.direita;
      const z = linhaDaCalcada(j) + DZ[d]! * ao + DX[d]! * P.direita;
      const distancia = Math.hypot(x - foco.x, z - foco.z);
      if (distancia < minimo || distancia > P.nascerMax || this.todos.some((p) => Math.hypot(p.x - x, p.z - z) < 2.5)) continue;
      if (this.solidos.empurrar({ x, z }, P.raio)) continue;
      if (!aVista && distancia < P.aVista && this.solidos.linhaLivre(x, z, foco.x, foco.z, true)) continue;
      const p = this.nascer(x, z, i, j, d);
      if (this.sorteio() < P.conversando / 2 && this.todos.length < meta) this.porParaConversar(p);
      return;
    }
  }

  private nascer(x: number, z: number, i: number, j: number, d: number): Pedestre {
    // Sorteia entre as vagas livres, para as mesmas pessoas não voltarem sempre na mesma ordem.
    const id = this.livres.length ? this.livres.splice(Math.floor(this.sorteio() * this.livres.length), 1)[0]! : this.criados++;
    const p: Pedestre = {
      id, x, z, i, j, d, angulo: Math.atan2(DX[d]!, DZ[d]!), v: 0, estado: 'andando', t: 0, passo: misturar(P.andarMin, P.andarMax, this.sorteio()),
      correndo: 0, filma: this.sorteio() < R.filmam, par: null, olhar: { x, z }, pulo: { x: 0, z: 0 }, perigo: 0, volta: 'andando',
      ligacao: 0, preso: 0,
    };
    this.todos.push(p);
    return p;
  }

  private porParaConversar(p: Pedestre): void {
    const [x, z] = [p.x + DX[p.d]! * P.distanciaConversa, p.z + DZ[p.d]! * P.distanciaConversa];
    if (this.solidos.empurrar({ x, z }, P.raio)) return;
    const q = this.nascer(x, z, p.i, p.j, p.d);
    p.par = q;
    q.par = p;
    for (const o of [p, q]) {
      o.estado = o.volta = 'conversando';
      o.angulo = Math.atan2(o.par!.x - o.x, o.par!.z - o.z);
    }
  }
}

/** Onde `p` está para quem dirige: metros à frente e para o lado. */
function noVeiculo(p: { x: number; z: number }, j: Ameaca): { frente: number; lado: number } {
  const [dx, dz] = [p.x - j.x, p.z - j.z];
  const [s, k] = [Math.sin(j.angulo), Math.cos(j.angulo)];
  return { frente: dx * s + dz * k, lado: dx * k - dz * s };
}

function distanciaAoTrecho(x: number, z: number, a: { x: number; z: number }, b: { x: number; z: number }): number {
  const [dx, dz] = [b.x - a.x, b.z - a.z];
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - a.x - dx * t, z - a.z - dz * t);
}
