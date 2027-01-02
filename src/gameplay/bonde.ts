import type RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { CIDADE as C } from '../config/cidade';
import { CARROS, TIPO_VIATURA } from '../config/carros';
import { CAMISAS_DO_BONDE, LADRAO, MORRO as M, MOTOS_DO_BONDE, ROLE as R, VOLTAS_DO_MORRO } from '../config/morro';
import type { NivelQualidade } from '../config/qualidade';
import { diferencaAngulo, suavizar } from '../core/matematica';
import { ModeloPersonagem } from '../player/modelo';
import { naGradeDeRuas } from '../world/fora-dados';
import type { Solidos } from '../world/solidos';
import type { Ponto2, Trafego, Unidade } from '../world/trafego';
import type { Movel, PoseCarro, PoseMotoNpc } from '../world/vida-tipos';
import { GenteDoMorro, type QuemChega } from './gente-do-morro';
import { Vigia, type Amizade, type EventoVigia } from './morro';
import { Passeio, Piloto, Ronda, type Obstaculo } from './piloto';

export interface JogadorNaRua extends QuemChega { angulo: number; grau?: number; caido?: boolean }

interface Contexto {
  mundo: RAPIER.World;
  cena: Object3D;
  prepararMateriais: (o: Object3D) => void;
  avisar: (t: string) => void;
  qualidade: () => NivelQualidade;
  trafego: Trafego;
  solidos: Solidos;
  altura: (x: number, z: number) => number;
  criarCorpo: (p: Ponto2, ehMoto: boolean, tipo: number) => RAPIER.RigidBody;
  levarCorpo: (c: RAPIER.RigidBody, p: Ponto2) => void;
  tirarDoTransito: (u: Unidade) => void;
  /** O dono desce e fica na calçada; a polícia não liga isso ao jogador. */
  donoDesce: (p: Ponto2, camisa: string) => void;
}

/** Alguém do bonde, ou da polícia atrás dele, rodando por fora do trânsito. */
interface NaRua { piloto: Piloto; policial: boolean; tipo: number; corpo: RAPIER.RigidBody | null }
type TipoDeRole = 'grau' | 'fuga' | 'roubo';
interface Roubo {
  fase: 'indo' | 'descendo' | 'andando' | 'feito' | 'desistiu';
  alvo: Unidade;
  moto: NaRua;
  t: number;
  ladrao: { x: number; z: number; angulo: number; v: number } | null;
}
interface Role { tipo: TipoDeRole; t: number; roubo: Roubo | null; policiaEm: number; juntos: number; avisou: boolean }

const COM_CORPO = 60;

/** O bonde: quem vigia e quem roda no morro, e os rolês que aparecem sozinhos pela cidade. */
export class Bonde {
  readonly vigia = new Vigia();
  readonly gente: GenteDoMorro;
  readonly naRua: NaRua[] = [];
  readonly rondas: { ronda: Ronda; corpo: RAPIER.RigidBody | null }[];
  role: Role | null = null;
  private espera: number = R.primeiro;
  private readonly ladrao: ModeloPersonagem;
  private raspou = 0;
  private readonly obstaculos: Obstaculo[] = [];
  /** Som do tiro: de onde veio, em metros. */
  aoAtirar: (distancia: number) => void = () => undefined;

  constructor(private readonly d: Contexto, readonly amizade: Amizade, private readonly sorteio: () => number = Math.random) {
    this.gente = new GenteDoMorro(d.mundo, d.cena, d.prepararMateriais, d.altura);
    this.rondas = VOLTAS_DO_MORRO.map((v, i) => ({
      ronda: new Ronda(v, MOTOS_DO_BONDE[i % MOTOS_DO_BONDE.length]!, CAMISAS_DO_BONDE[i % CAMISAS_DO_BONDE.length]!, 5.5 + i * 0.6), corpo: null,
    }));
    this.ladrao = new ModeloPersonagem(LADRAO);
    d.prepararMateriais(this.ladrao.raiz);
    this.ladrao.raiz.visible = false;
    d.cena.add(this.ladrao.raiz);
  }

  /** `calmo`: ninguém atrás do jogador. */
  passo(dt: number, j: JogadorNaRua, calmo: boolean): EventoVigia | null {
    this.amizade.passo(dt);
    this.passoRondas(j, dt);
    this.raspou -= dt;
    if (this.gente.raspou(j) && this.raspou <= 0) {
      this.raspou = 8;
      this.amizade.perder(M.perde.esbarrar, 'Quase atropelou o pessoal!');
    }
    if (this.role) this.passoRole(this.role, j, dt);
    else if (calmo && naGradeDeRuas(j.x, j.z) && (this.espera -= dt) <= 0) {
      const r = this.sorteio();
      const { grau, fuga } = R.chances;
      if (!this.comecar(r < grau ? 'grau' : r < grau + fuga ? 'fuga' : 'roubo', j)) this.espera = 3;
    }
    return this.vigiar(dt, j);
  }

  private vigiar(dt: number, j: JogadorNaRua): EventoVigia | null {
    const { amizade: a, vigia } = this;
    const e = vigia.passo(dt, j, a.liberado, j.caido === true);
    if (e === 'avisou') this.d.avisar(a.desconfianca > 0 ? 'Estão desconfiados de você: não suba agora' : 'Ei! Você não é conhecido aqui. Faça amizade pelo app Bonde, no celular');
    else if (e === 'entrou') this.d.avisar(a.desconfianca > 0 ? 'Desconfiaram de você! SAIA DO MORRO!' : 'Você não pode subir! DÊ MEIA-VOLTA!');
    else if (e === 'bem-vindo') this.d.avisar(a.situacao === 'cria' ? 'Salve, cria! O morro é seu' : 'Salve! Pode subir de boa. O bar fica lá no alto');
    else if (e === 'atirou') {
      this.gente.atirar({ ...j, y: this.d.altura(j.x, j.z) });
      this.aoAtirar(Math.min(...this.gente.pessoas.filter((p) => p.m.papel === 'guarda').map((p) => Math.hypot(p.m.x - j.x, p.m.z - j.z))));
    }
    return e;
  }

  private passoRondas(j: JogadorNaRua, dt: number): void {
    const aqui = j.x < 70;
    for (const [i, r] of this.rondas.entries()) {
      // Longe do morro ninguém vê: ficam onde estão.
      if (!aqui) {
        r.corpo = this.semCorpo(r.corpo);
        continue;
      }
      r.ronda.passo(dt, [j, ...this.rondas.filter((_, k) => k !== i).map((o) => o.ronda.atual)]);
      r.corpo = this.corpoDe(r.corpo, r.ronda.atual, true, 0, j);
    }
  }

  /** Começa um rolê longe dos olhos dele. Falso se agora não dá. */
  comecar(tipo: TipoDeRole, j: JogadorNaRua): boolean {
    this.role = null;
    const novo: Role = { tipo, t: 0, roubo: null, policiaEm: Infinity, juntos: 0, avisou: false };
    const cor = (i: number): string => MOTOS_DO_BONDE[i % MOTOS_DO_BONDE.length]!;
    const camisa = (): string => CAMISAS_DO_BONDE[Math.floor(this.sorteio() * CAMISAS_DO_BONDE.length)]!;
    const sorteada = Math.floor(this.sorteio() * 3);
    if (tipo === 'roubo') {
      const lugar = this.alvoDoRoubo(j);
      if (!lugar) return false;
      const piloto = new Piloto(lugar.passeio, true, cor(sorteada), camisa(), R.vel.carro, false, this.sorteio);
      const moto: NaRua = { piloto, policial: false, tipo: 0, corpo: null };
      this.naRua.push(moto);
      novo.roubo = { fase: 'indo', alvo: lugar.alvo, moto, t: 0, ladrao: null };
      this.role = novo;
      return true;
    }
    for (let k = 0; k < 8; k++) {
      const passeio = new Passeio(j, this.sorteio);
      if (!this.escondido(passeio.ponto(0), j)) continue;
      if (tipo === 'grau') {
        const quantas = 2 + Math.floor(this.sorteio() * 2);
        for (let i = 0; i < quantas; i++) {
          this.naRua.push({ piloto: new Piloto(passeio, true, cor(sorteada + i), camisa(), R.vel.grau, true, this.sorteio, (quantas - 1 - i) * R.fila), policial: false, tipo: 0, corpo: null });
        }
      } else {
        this.naRua.push({ piloto: new Piloto(passeio, true, cor(sorteada), camisa(), R.vel.fuga, true, this.sorteio, R.policiaAtras), policial: false, tipo: 0, corpo: null });
        for (const i of [0, 1]) this.porPolicia(passeio, i === 0, i * -9, 1);
      }
      this.role = novo;
      return true;
    }
    return false;
  }

  private escondido(p: { x: number; z: number }, j: { x: number; z: number }): boolean {
    const d = Math.hypot(p.x - j.x, p.z - j.z);
    return d > R.nasceMin && d < R.nasceMax && (d > 115 || !this.d.solidos.linhaLivre(p.x, p.z, j.x, j.z, true));
  }

  private porPolicia(passeio: Passeio, ehMoto: boolean, comeco: number, trecho: number): void {
    const piloto = new Piloto(passeio, ehMoto, '#f1f1ec', '', R.vel.policia, false, this.sorteio, comeco);
    piloto.trecho = trecho;
    this.naRua.push({ piloto, policial: true, tipo: TIPO_VIATURA, corpo: null });
  }

  /** Um carro do trânsito perto dele, com rua livre atrás para a moto chegar. */
  private alvoDoRoubo(j: JogadorNaRua): { alvo: Unidade; passeio: Passeio } | null {
    const { alcanceMin, alcanceMax } = R.roubo;
    for (const u of this.d.trafego.unidades) {
      const d = Math.hypot(u.atual.x - j.x, u.atual.z - j.z);
      if (u.ehMoto || u.ehPolicia || u.naRota || u.cruzando || d < alcanceMin || d > alcanceMax) continue;
      const [dx, dz] = [Math.round(Math.sin((u.sentido * Math.PI) / 2)), Math.round(Math.cos((u.sentido * Math.PI) / 2))];
      const esquina = (k: number): { x: number; z: number } => ({ x: (u.i + dx * k) * C.passo, z: (u.j + dz * k) * C.passo });
      const atras = esquina(-1);
      if (!naGradeDeRuas(atras.x, atras.z) || !this.escondido(atras, j)) continue;
      return { alvo: u, passeio: new Passeio(j, this.sorteio, [atras, esquina(0), esquina(1)]) };
    }
    return null;
  }

  private passoRole(r: Role, j: JogadorNaRua, dt: number): void {
    r.t += dt;
    const bonde = this.naRua.filter((n) => !n.policial);
    for (const [i, n] of this.naRua.entries()) {
      const antes = this.naRua[i - 1];
      let limite = Infinity;
      // Cada um segue o da frente; a polícia fica perto, sem nunca alcançar.
      if (antes && !(r.roubo && !n.policial)) {
        const d = Math.hypot(antes.piloto.atual.x - n.piloto.atual.x, antes.piloto.atual.z - n.piloto.atual.z);
        limite = Math.max(0, antes.piloto.v + (d - (n.policial && !antes.policial ? R.policiaAtras : R.fila)) * 0.9);
      }
      n.piloto.passo(dt, this.naFrenteDe(n, j), limite);
      n.corpo = this.corpoDe(n.corpo, n.piloto.atual, n.piloto.ehMoto, n.tipo, j);
    }
    if (r.roubo) this.passoRoubo(r, r.roubo, j, dt);
    if (r.t > r.policiaEm && bonde[0]) this.chegarPolicia(r, bonde[0], j);

    const perto = Math.min(Infinity, ...bonde.map((n) => Math.hypot(n.piloto.atual.x - j.x, n.piloto.atual.z - j.z)));
    if (!r.avisou && perto < 55) {
      r.avisou = true;
      if (r.tipo === 'grau') this.d.avisar('O Bonde do Varal está dando grau por aqui. Empine junto para fazer amizade!');
      else if (r.tipo === 'fuga') this.d.avisar('O bonde está fugindo da polícia! Saia da frente');
    }
    if (r.tipo === 'grau' && (j.grau ?? 0) > 0.6 && perto < R.juntoAte && r.juntos < M.ganha.grauMaximo) {
      if (r.juntos === 0) this.d.avisar('O bonde curtiu o seu grau! A amizade está subindo');
      const ganho = Math.min(M.ganha.grau * dt, M.ganha.grauMaximo - r.juntos);
      r.juntos += ganho;
      this.amizade.ganhar(ganho);
    }
    const longe = this.naRua.every((n) => Math.hypot(n.piloto.atual.x - j.x, n.piloto.atual.z - j.z) > R.some);
    if (this.naRua.length === 0 || (longe && (r.t > R.dura || perto > 190)) || r.t > R.limite && longe) this.acabar();
  }

  /** O trânsito e o jogador, no caminho deste piloto. O vetor é reaproveitado. */
  private naFrenteDe({ piloto }: NaRua, j: JogadorNaRua): Obstaculo[] {
    const lista = this.obstaculos;
    lista.length = 0;
    const { x, z } = piloto.atual;
    for (const u of this.d.trafego.unidades) {
      if (Math.abs(u.atual.x - x) < 45 && Math.abs(u.atual.z - z) < 45 && !(this.role?.roubo?.fase === 'indo' && u === this.role.roubo.alvo)) lista.push({ x: u.atual.x, z: u.atual.z, raio: u.ehMoto ? 0.6 : 1.5 });
    }
    lista.push({ x: j.x, z: j.z, raio: j.modo === 'carro' ? 1.5 : 0.7 });
    return lista;
  }

  private passoRoubo(r: Role, q: Roubo, j: JogadorNaRua, dt: number): void {
    if (q.fase === 'feito' || q.fase === 'desistiu') return;
    q.t += dt;
    const { alvo, moto: { piloto } } = q;
    // O jogador levou o carro antes, derrubou a moto, ou demorou demais.
    if (!this.d.trafego.unidades.includes(alvo) || !this.naRua.includes(q.moto) || (q.fase === 'indo' && q.t > R.roubo.desiste)) {
      q.fase = 'desistiu';
      q.ladrao = null;
      piloto.parar = false;
      return;
    }
    // O motorista vê a moto colar nele e para.
    alvo.susto = 1;
    const p = piloto.atual;
    const [s, k] = [Math.sin(alvo.atual.angulo), Math.cos(alvo.atual.angulo)];
    const atras = (alvo.atual.x - p.x) * s + (alvo.atual.z - p.z) * k;
    if (q.fase === 'indo') {
      piloto.parar = piloto.trecho >= 2 && atras < R.roubo.encosta + (CARROS[alvo.tipo]?.comp ?? 4) / 2 + piloto.v ** 2 / (2 * R.freada);
      if (!piloto.parar || piloto.v > 0.2) return;
      q.fase = 'descendo';
      q.t = 0;
      if (Math.hypot(p.x - j.x, p.z - j.z) < 70) this.d.avisar('O bonde está roubando um carro ali!');
      return;
    }
    if (q.fase === 'descendo') {
      if (q.t < R.roubo.desce) return;
      q.fase = 'andando';
      q.ladrao = { x: p.x + k * 0.8 - s * 0.5, z: p.z - s * 0.8 - k * 0.5, angulo: p.angulo, v: 0 };
      return;
    }
    // Corre até a porta do motorista, do lado esquerdo.
    const l = q.ladrao!;
    const fora = (CARROS[alvo.tipo]?.larg ?? 1.8) / 2 + 0.45;
    const porta = { x: alvo.atual.x + k * fora + s * 0.3, z: alvo.atual.z - s * fora + k * 0.3 };
    const d = Math.hypot(porta.x - l.x, porta.z - l.z);
    l.v += (R.roubo.anda - l.v) * suavizar(6, dt);
    l.angulo += diferencaAngulo(l.angulo, Math.atan2(porta.x - l.x, porta.z - l.z)) * suavizar(12, dt);
    l.x += ((porta.x - l.x) / (d || 1)) * Math.min(d, l.v * dt);
    l.z += ((porta.z - l.z) / (d || 1)) * Math.min(d, l.v * dt);
    if (d > 0.25) return;
    q.fase = 'feito';
    q.ladrao = null;
    const pose = { ...alvo.atual };
    this.d.tirarDoTransito(alvo);
    this.d.donoDesce(pose, alvo.camisa);
    const carro = new Piloto(piloto.passeio, false, alvo.cor, '#1d2023', R.vel.carro, false, this.sorteio);
    Object.assign(carro.atual, pose);
    Object.assign(carro.anterior, pose);
    carro.v = 0;
    carro.trecho = piloto.trecho;
    this.naRua.unshift({ piloto: carro, policial: false, tipo: alvo.tipo, corpo: null });
    piloto.parar = false;
    r.t = 0;
    if (this.sorteio() < R.roubo.policia) r.policiaEm = R.roubo.denuncia;
  }

  /** Denunciaram o roubo: a polícia aparece atrás, onde o jogador não vê. */
  private chegarPolicia(r: Role, lider: NaRua, j: JogadorNaRua): void {
    const { passeio, trecho } = lider.piloto;
    for (let n = trecho - 1; n >= Math.max(1, trecho - 3); n--) {
      const [a, b] = [passeio.ponto(n - 1), passeio.ponto(n)];
      if (!this.escondido(a, j)) continue;
      const piloto = new Piloto(new Passeio(a, this.sorteio, [a, b]), false, '#f1f1ec', '', R.vel.policia, false, this.sorteio);
      // Dali em diante segue o mesmo passeio de quem foge.
      const novo = new Piloto(passeio, false, '#f1f1ec', '', R.vel.policia, false, this.sorteio);
      Object.assign(novo.atual, piloto.atual);
      Object.assign(novo.anterior, piloto.atual);
      novo.trecho = n;
      this.naRua.push({ piloto: novo, policial: true, tipo: TIPO_VIATURA, corpo: null });
      r.policiaEm = Infinity;
      return;
    }
    if (r.t > R.roubo.denuncia + 12) r.policiaEm = Infinity;
  }

  acabar(): void {
    for (const n of this.naRua) this.semCorpo(n.corpo);
    this.naRua.length = 0;
    this.role = null;
    this.ladrao.raiz.visible = false;
    this.espera = R.esperaMin + this.sorteio() * (R.esperaMax - R.esperaMin);
  }

  /** Alguém foi derrubado: sai daqui e vira um corpo mole. */
  tirar(quem: Piloto | Ronda): void {
    const n = this.naRua.find((o) => o.piloto === quem);
    if (n) {
      this.semCorpo(n.corpo);
      this.naRua.splice(this.naRua.indexOf(n), 1);
      return;
    }
    const r = this.rondas.find((o) => o.ronda === quem);
    if (!r) return;
    this.semCorpo(r.corpo);
    this.rondas.splice(this.rondas.indexOf(r), 1);
  }

  /** Motos que podem ser atingidas, ou atingir. */
  *motos(): Generator<{ quem: Piloto | Ronda; policial: boolean }> {
    for (const { piloto, policial } of this.naRua) if (piloto.ehMoto) yield { quem: piloto, policial };
    for (const { ronda } of this.rondas) yield { quem: ronda, policial: false };
  }

  /** Para o trânsito e os pedestres abrirem caminho. */
  moveis(lista: Movel[]): void {
    for (const { piloto: { atual: p, v, ehMoto } } of this.naRua) {
      const [s, k] = [Math.sin(p.angulo), Math.cos(p.angulo)];
      for (const a of ehMoto ? [0] : [1.2, -1.2]) lista.push({ x: p.x + s * a, z: p.z + k * a, vx: s * v, vz: k * v, raio: ehMoto ? 0.6 : 0.95, tipo: 'veiculo' });
    }
  }

  /** Distância da polícia que corre atrás do bonde, para a sirene. */
  sirene(j: { x: number; z: number }): number {
    return Math.min(Infinity, ...this.naRua.filter((n) => n.policial).map(({ piloto: { atual: p } }) => Math.hypot(p.x - j.x, p.z - j.z)));
  }

  private corpoDe(c: RAPIER.RigidBody | null, p: Ponto2, ehMoto: boolean, tipo: number, j: { x: number; z: number }): RAPIER.RigidBody | null {
    const d = Math.hypot(p.x - j.x, p.z - j.z);
    if (d > COM_CORPO + 15) return this.semCorpo(c);
    if (!c && d > COM_CORPO) return null;
    const corpo = c ?? this.d.criarCorpo(p, ehMoto, tipo);
    this.d.levarCorpo(corpo, p);
    return corpo;
  }

  private semCorpo(c: RAPIER.RigidBody | null): null {
    if (c) this.d.mundo.removeRigidBody(c);
    return null;
  }

  /** Preenche as poses de quem está à vista e anima quem fica parado. */
  desenhar(
    alfa: number, foco: { x: number; z: number }, j: QuemChega, dt: number, perto: (x: number, z: number) => boolean,
    carro: () => PoseCarro, moto: () => PoseMotoNpc,
  ): void {
    for (const { piloto: n, policial, tipo } of this.naRua) {
      if (!perto(n.atual.x, n.atual.z)) continue;
      if (n.ehMoto) {
        Object.assign(moto(), n.pose(alfa), {
          rolagem: n.rolagem, rodas: n.rodas, esterco: n.esterco, cor: n.cor, camisa: n.camisa, piloto: policial ? 'policial' : 'civil', sirene: policial, golpe: null, grau: n.grau,
        });
      } else {
        Object.assign(carro(), n.pose(alfa), {
          rolagem: -n.rolagem * 0.12, arfagem: 0, rodas: n.rodas, esterco: -n.esterco, tipo, cor: n.cor, freando: n.freando, motorista: true, sirene: policial, dano: null,
        });
      }
    }
    if (foco.x < 110) {
      for (const { ronda: n } of this.rondas) {
        Object.assign(moto(), n.pose(alfa), {
          rolagem: n.rolagem, rodas: n.rodas, esterco: n.esterco, cor: n.cor, camisa: n.camisa, piloto: 'civil', sirene: false, golpe: null, grau: 0,
        });
      }
    }
    this.desenharLadrao(alfa, foco, dt);
    this.gente.desenhar(j, foco, this.vigia.mirando, this.amizade.liberado, this.d.qualidade(), dt);
  }

  /** Na garupa até a moto parar; depois, correndo até o carro. */
  private desenharLadrao(alfa: number, foco: { x: number; z: number }, dt: number): void {
    const { raiz } = this.ladrao;
    const q = this.role?.roubo;
    raiz.visible = q !== null && q !== undefined && q.fase !== 'feito' && this.naRua.includes(q.moto) && Math.hypot(q.moto.piloto.atual.x - foco.x, q.moto.piloto.atual.z - foco.z) < 110;
    if (!raiz.visible || !q) return;
    if (q.ladrao) {
      const { x, z, angulo, v } = q.ladrao;
      raiz.position.set(x, this.d.altura(x, z), z);
      raiz.rotation.y = angulo;
      if (dt > 0) this.ladrao.animar(v, true, dt);
      return;
    }
    const p = q.moto.piloto.pose(alfa);
    raiz.position.set(p.x, 0, p.z);
    raiz.rotation.y = p.angulo;
    this.ladrao.posarNaMoto({
      assento: { y: 0.98, z: -0.5, tronco: 0.24 }, emPe: 0, maoSolta: 0, grau: 0,
      mao: (lado) => [lado * 0.17, 1.14, -0.16], pe: (lado) => [lado * 0.21, 0.42, -0.36],
    });
  }
}
