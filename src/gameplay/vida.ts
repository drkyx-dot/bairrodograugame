import RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { MOTO_DA_POLICIA, type Motor } from '../config/ajustes';
import { CARROS, TIPO_VIATURA, type FichaCarro } from '../config/carros';
import { ATROPELADO, DANO_CARRO, PECAS_CARRO } from '../config/dano';
import { CIDADE as C } from '../config/cidade';
import { LOCAIS } from '../config/locais';
import { BLITZ, POLICIAIS_DA_BLITZ } from '../config/blitz';
import { DESTRAVAR } from '../config/destravar';
import { HELICOPTERO } from '../config/helicoptero';
import { ATROPELO, BLOQUEIO, CASSETETE, PATRULHA, POLICIA as P, RENDICAO, type TipoCrime } from '../config/policia';
import type { NivelQualidade } from '../config/qualidade';
import { PEDESTRES } from '../config/pedestres';
import { CARRO as K, ESTACIONADOS, QUANTIDADE } from '../config/vida';
import type { Audio } from '../core/audio';
import { GRUPO_VEICULO, SO_CENARIO } from '../core/fisica';
import { diferencaAngulo, suavizar } from '../core/matematica';
import { ModeloPersonagem } from '../player/modelo';
import type { Pose } from '../player/personagem';
import { Carro, CARRO_SOLTO } from '../vehicles/carro';
import { DesenhoCarros } from '../vehicles/desenho-carros';
import { DesenhoMotos } from '../vehicles/desenho-motos';
import { criarSorteio, doLocal, ENTRADAS_AUTOESCOLA, INICIO_MOTO_CIDADE, LADO, sortearItem, type Planta } from '../world/cidade-dados';
import { alturaFora, naGradeDeRuas } from '../world/fora-dados';
import { projetarNaMalha } from '../world/malha';
import { criarFachosDeFarol } from '../world/brilhos';
import { FaroisNoChao } from '../world/luzes';
import { SombrasNoChao } from '../world/sombra-chao';
import { Solidos } from '../world/solidos';
import { CORES_MOTO, Trafego, type Classe, type Metas, type Ponto2, type Unidade } from '../world/trafego';
import { chaveDe, type Batedor } from '../world/soltos-dados';
import type { CarroDeSom, Movel, PoseCarro, PoseMotoNpc } from '../world/vida-tipos';
import { Perseguidor, projetarNaRua } from './perseguidor';
import { MOTOS } from '../config/economia';
import { formaDaRua } from '../config/motos';
import { bater, carroInteiro, estrago, marcar, type DanoCarro } from './dano';
import { Bloqueio, lugarDoBloqueio, ReservaDePoliciais } from './bloqueio';
import { Blitz, lugarDaBlitz } from './blitz';
import { Bonde } from './bonde';
import { Amizade, dentroDoMorro, type EventoVigia } from './morro';
import { MORRO, PORTA_DO_MORRO } from '../config/morro';
import { FAVELA } from '../config/mundo';
import type { Progresso } from '../core/save';
import { Cassetete } from './cassetete';
import { Helicoptero } from './helicoptero';
import { Motoqueiro, type MotoSolta } from './motoqueiro';
import { Pedestres, type Pedestre } from './pedestres';
import { PedestresVisual } from './pedestres-visual';
import { enxerga, Procurado, type EventoPolicia } from './procurado';

/** O que a rua precisa saber de quem joga. */
export interface Jogador {
  x: number;
  z: number;
  angulo: number;
  /** m/s, sem direção. */
  velocidade: number;
  modo: 'pe' | 'moto' | 'carro';
  semCapacete: boolean;
  /** Segundos de grau até agora. */
  grau?: number;
  /** O carro que está dirigindo. */
  ficha?: FichaCarro;
  /** No chão ou se levantando: ninguém bate nele. */
  caido?: boolean;
}

/** Um veículo que o jogador pode pegar. */
export type Pegavel =
  | { tipo: 'moto'; unidade: Unidade }
  | { tipo: 'transito'; unidade: Unidade }
  | { tipo: 'estacionado'; vaga: Vaga }
  | { tipo: 'largado'; carro: Carro };

interface Vaga extends Ponto2 {
  tipo: number;
  cor: string;
  corpo: RAPIER.RigidBody;
  ehMoto: boolean;
  /** Tem o marcador em cima: dá para destravar. */
  marcada: boolean;
  /** O alarme tocou: tempo até deixar tentar de novo (s). */
  espera: number;
}

/** Veículo com o alarme tocando. */
interface Alarme { vaga: Vaga; t: number; ligacao: number }

interface EmPerseguicao {
  p: Perseguidor;
  classe: 'viatura' | 'patrulha';
  corpo: RAPIER.RigidBody;
  /** Tempo tentando voltar ao trânsito depois que a perseguição acabou. */
  sobrando: number;
  /** Só os de moto. */
  cassetete: Cassetete | null;
}

/** Frações repetidas em ordem: de cada 10 unidades, quais interceptam. */
const ORDEM = [0.05, 0.55, 0.25, 0.75, 0.15, 0.65, 0.35, 0.85, 0.45, 0.95] as const;

/** Quem perdeu o veículo: vai para a calçada e liga para a polícia. */
interface Vitima {
  /** Null: não foi o jogador. */
  crime: TipoCrime | null;
  x: number;
  z: number;
  angulo: number;
  destino: { x: number; z: number };
  velocidade: number;
  /** Tempo até completar a ligação. */
  ligacao: number;
  tempo: number;
  modelo: ModeloPersonagem;
}

interface Dependencias {
  mundo: RAPIER.World;
  cena: Object3D;
  planta: Planta;
  prepararMateriais: (o: Object3D) => void;
  audio: Pick<Audio, 'buzina' | 'sirene'>;
  avisar: (texto: string) => void;
  qualidade: () => NivelQualidade;
  /** Quanta gente há na rua agora, de 0 a 1: de noite e na chuva, menos. */
  movimento?: () => number;
  /** De 0 (dia) a 1 (noite), e a câmera: para o helicóptero. */
  noite?: () => number;
  camera?: Object3D;
  /** Onde fica guardada a amizade com o morro. Sem isto, não há bonde. */
  carreira?: { progresso: Progresso; mudou: boolean };
}

/** Motor de uma moto do trânsito: o do modelo dela. */
export function motorDaRua(cor: string, policia: boolean): Motor {
  if (policia) return MOTO_DA_POLICIA.motor;
  return (MOTOS.find((m) => m.estilo === formaDaRua(cor)) ?? MOTOS[0]).motor;
}

const VISTA = 230;
const COM_CORPO = 60;
const poseVazia = (): PoseCarro => ({
  x: 0, y: 0, z: 0, angulo: 0, ladeira: 0, rolagem: 0, arfagem: 0, rodas: 0, esterco: 0, tipo: 0, cor: '#ffffff',
  freando: false, motorista: false, sirene: false,
});
const poseMotoVazia = (): PoseMotoNpc => ({
  x: 0, y: 0, z: 0, angulo: 0, ladeira: 0, rolagem: 0, rodas: 0, esterco: 0, cor: '#ffffff', camisa: '#ffffff', piloto: 'civil', sirene: false,
});
const rotacao = (a: number): RAPIER.Rotation => ({ x: 0, y: Math.sin(a / 2), z: 0, w: Math.cos(a / 2) });

/** Peça de um carro que se soltou, com o lugar e a velocidade dela. */
export interface PecaDoCarro {
  malha: Object3D;
  tamanho: { x: number; y: number; z: number };
  posicao: { x: number; y: number; z: number };
  angulo: number;
  /** Velocidade do carro (m/s) e força da batida. */
  velocidade: { x: number; z: number };
  forca: number;
  /** Para fora do carro, no mundo. */
  fora: { x: number; z: number };
}

/** Um carro que levou uma batida. */
interface CarroBatido {
  dano: DanoCarro;
  tipo: number;
  cor: string;
  pose: { x: number; y: number; z: number; angulo: number };
  velocidade: { x: number; z: number };
}

/** Trânsito, carros parados, vítimas e polícia: liga as regras à física e ao desenho. */
export class Vida {
  readonly procurado = new Procurado();
  readonly trafego = new Trafego(C.semente + 40);
  readonly solidos: Solidos;
  readonly perseguidores: EmPerseguicao[] = [];
  readonly largados: Carro[] = [];
  readonly vitimas: Vitima[] = [];
  readonly motoqueiros: Motoqueiro[] = [];
  readonly pedestres: Pedestres;
  private readonly corposDosPedestres: PedestresVisual;
  /** Alguém na calçada começou a torcer pelo grau. */
  aoTorcer: (distancia: number) => void = () => undefined;
  /** Trânsito perto do jogador, para quem vai atravessar. */
  private readonly naFaixa: Movel[] = [];
  readonly bloqueios: Bloqueio[] = [];
  readonly blitzes: Blitz[] = [];
  /** Carro parado que não é de ninguém do trânsito: o do som, no baile. */
  carroDeSom: CarroDeSom | null = null;
  /** Gente e carro que saem do baile: o trânsito espera por eles. */
  doBaile: readonly Movel[] = [];
  /** Em que lugar da lista está cada blitz, e há quanto tempo. */
  private readonly rodizio = Array.from({ length: BLITZ.quantas }, (_, i) => ({ lugar: i * 2, t: 0 }));
  /** O guarda chegou ao lado do jogador: a sessão faz a revista e depois chama `liberarBlitz`. */
  aoRevistar: (quem: (typeof POLICIAIS_DA_BLITZ)[number]) => void = () => undefined;
  /** Blitz que está com o jogador parado. */
  private revistando: Blitz | null = null;
  readonly alarmes: Alarme[] = [];
  heli: Helicoptero | null = null;
  /** O pessoal do morro e os rolês dele pela cidade. */
  readonly bonde: Bonde | null;
  /** O que os vigias do morro fizeram neste passo. */
  doMorro: EventoVigia | null = null;
  private readonly derrubadosDoBonde = new WeakSet<Motoqueiro>();
  private avisouAbrigo = false;
  /** Põe na rua, solta, a moto de quem foi derrubado. A sessão cuida dela. */
  soltarMoto: ((pose: Pose, cor: string, policial: boolean) => MotoSolta) | null = null;
  /** Avisado quando o jogador derruba alguém, com a força da batida (m/s). */
  aoDerrubar: (forca: number) => void = () => undefined;
  /** Chamado quando uma peça de um carro se solta. */
  aoSoltarPeca: (p: PecaDoCarro) => void = () => undefined;
  /** Um policial acertou o jogador com o cassetete: para que lado ele é empurrado. */
  aoErguerCassetete: () => void = () => undefined;
  aoBaterComCassetete: (dir: { x: number; z: number }) => void = () => undefined;
  /** O jogador se rendeu: a polícia espera parada, e um policial chega andando. */
  private rendido: { modelo: ModeloPersonagem; x: number; z: number; angulo: number; falta: number; v: number; t: number } | null = null;
  private avisouCassetete = false;
  /** Dano dos carros que não são do jogador: trânsito, vagas, viaturas. Some junto com eles. */
  private readonly danos = new WeakMap<object, DanoCarro>();
  private proximoBloqueio = 0;
  private readonly reserva: ReservaDePoliciais;
  private vagas: Vaga[] = [];
  private readonly corpos = new Map<Unidade, RAPIER.RigidBody[]>();
  private readonly desenhoCarros = new DesenhoCarros(QUANTIDADE.alta.carros + ESTACIONADOS.quantidade + 34);
  private readonly desenhoMotos = new DesenhoMotos(QUANTIDADE.alta.motos + 24);
  private readonly farois = new FaroisNoChao(70, criarFachosDeFarol(70));
  private readonly sombras = new SombrasNoChao(140);
  private readonly posesCarros: PoseCarro[] = [];
  private readonly posesMotos: PoseMotoNpc[] = [];
  private visto = false;
  /** O jogador no último passo, para quem o segue com os olhos. */
  private ultimo: Jogador = { x: 1e4, z: 1e4, angulo: 0, velocidade: 0, modo: 'pe', semCapacete: false };
  private proximaVisao = 0;
  private proximaConversao = 0;
  private relogio = 0;
  private readonly batedor: Batedor = { x: 0, y: 0, z: 0, angulo: 0, velocidade: 0, larg: 0, comp: 0, tipo: 'carro' };

  constructor(private readonly d: Dependencias) {
    this.solidos = new Solidos(d.planta);
    this.pedestres = new Pedestres(this.solidos, Math.random);
    this.corposDosPedestres = new PedestresVisual(d.mundo, d.cena, d.prepararMateriais, (x, z) => this.alturaChao(x, z));
    this.reserva = new ReservaDePoliciais(d.prepararMateriais, Math.max(...P.bloqueios) * 2 + 2);
    // O mapa de caminhos é montado no primeiro uso: melhor agora que no meio de uma fuga.
    projetarNaMalha(INICIO_MOTO_CIDADE);
    for (const grupo of [this.desenhoCarros.grupo, this.desenhoMotos.grupo]) {
      d.prepararMateriais(grupo);
      d.cena.add(grupo);
    }
    d.cena.add(this.farois.malha, this.sombras.malha);
    this.criarVagas();
    this.bonde = d.carreira ? new Bonde({
      ...d, trafego: this.trafego, solidos: this.solidos, altura: (x, z) => this.alturaChao(x, z),
      criarCorpo: (p, ehMoto, tipo) => this.criarCorpo(p, ehMoto, tipo), levarCorpo: (c, p) => this.levarCorpo(c, p),
      tirarDoTransito: (u) => this.tirarDoTransito(u),
      donoDesce: (p, camisa) => this.criarVitima({ ...p, y: alturaFora(p.x, p.z) }, camisa, 1.7, null),
    }, new Amizade(d.carreira, d.avisar)) : null;
  }

  preencher(x: number, z: number): void {
    this.trafego.preencher({ x, z }, [], this.metas());
    this.corposDosPedestres.preparar(PEDESTRES.quantidade[this.d.qualidade()]);
    this.pedestres.preencher({ x, z }, this.metaDePedestres());
  }

  /** Antes de `mundo.step()`. */
  passo(j: Jogador, parados: readonly Movel[], dt: number, antes: Jogador = j): EventoPolicia | null {
    this.relogio += dt;
    this.ultimo = j;
    this.atropelar(antes, dt);
    const moveis = this.listarMoveis(j, this.doBaile.length ? [...parados, ...this.doBaile] : parados);
    for (const u of this.trafego.passo(dt, j, moveis, this.metas())) {
      this.d.audio.buzina(Math.hypot(u.atual.x - j.x, u.atual.z - j.z), u.ehMoto);
    }
    this.passoPedestres(j, antes, moveis, dt);
    this.moverCorpos(j);
    for (const c of this.largados) c.passo(CARRO_SOLTO, dt);
    this.passoVitimas(j, dt);
    this.passoMotoqueiros(j, dt);
    this.doMorro = this.bonde?.passo(dt, j, this.procurado.nivel === 0) ?? null;
    if (this.rendido) {
      this.passoRendicao(j, dt);
      return null;
    }
    this.passoPolicia(j, dt);
    this.passoBloqueios(j, dt);
    this.passoBlitz(j, dt);
    this.passoAlarmes(dt);
    this.passoHelicoptero(j, dt);
    return this.reagirPolicia(j, dt);
  }

  /** Depois de `mundo.step()`. */
  registrar(j: Jogador): void {
    for (const m of this.motoqueiros) m.registrar();
    this.corposDosPedestres.registrar();
    for (const c of this.largados) c.registrar();
    for (let k = this.largados.length - 1; k >= 0; k--) {
      const c = this.largados[k]!;
      const longe = Math.hypot(c.posicao.x - j.x, c.posicao.z - j.z);
      if (longe < K.largadosSumir && (this.largados.length <= K.largadosMaximo || longe < 40)) continue;
      c.remover();
      this.largados.splice(k, 1);
    }
  }

  /** Tem carro ou moto do trânsito a menos desta distância? */
  transitoPerto(x: number, z: number, raio: number): boolean {
    return this.trafego.unidades.some(({ atual }) => Math.hypot(atual.x - x, atual.z - z) < raio);
  }

  /** Veículo mais próximo que dá para pegar a pé. */
  procurar(x: number, z: number): Pegavel | null {
    let melhor: Pegavel | null = null;
    let menor = Infinity;
    const testar = (p: Ponto2, larg: number, comp: number, alcance: number, criar: () => Pegavel): void => {
      const dx = x - p.x;
      const dz = z - p.z;
      const s = Math.sin(p.angulo);
      const k = Math.cos(p.angulo);
      const d = Math.hypot(Math.max(0, Math.abs(dx * k - dz * s) - larg / 2), Math.max(0, Math.abs(dx * s + dz * k) - comp / 2));
      if (d < alcance && d < menor) {
        menor = d;
        melhor = criar();
      }
    };
    for (const u of this.trafego.unidades) {
      // Só dá para pegar quem está parado ou quase; viatura, não.
      if (u.ehPolicia || u.v > 3.5) continue;
      if (u.ehMoto) testar(u.atual, 0.5, 1.8, 1.7, () => ({ tipo: 'moto', unidade: u }));
      else testar(u.atual, CARROS[u.tipo]!.larg, CARROS[u.tipo]!.comp, K.distanciaEntrar, () => ({ tipo: 'transito', unidade: u }));
    }
    for (const vaga of this.vagas) {
      if (!vaga.marcada || vaga.espera > 0) continue;
      if (vaga.ehMoto) testar(vaga, 0.5, 1.8, 1.7, () => ({ tipo: 'estacionado', vaga }));
      else testar(vaga, CARROS[vaga.tipo]!.larg, CARROS[vaga.tipo]!.comp, K.distanciaEntrar, () => ({ tipo: 'estacionado', vaga }));
    }
    for (const carro of this.largados) {
      testar(carro.posicao, carro.ficha.larg, carro.ficha.comp, K.distanciaEntrar, () => ({ tipo: 'largado', carro }));
    }
    return melhor;
  }

  /** Tira a moto do trânsito; o dono desce e vai ligar para a polícia. */
  pegarMoto(u: Unidade): { pose: Pose; cor: string } {
    const pose = { ...u.atual, y: alturaFora(u.atual.x, u.atual.z) };
    this.tirarDoTransito(u);
    this.criarVitima(pose, u.camisa, 1.1, 'rouboMoto');
    return { pose, cor: u.cor };
  }

  /** Destravou uma moto parada: ela sai da vaga. */
  pegarMotoParada(vaga: Vaga): { pose: Pose; cor: string } {
    this.tirarVaga(vaga);
    return { pose: { x: vaga.x, y: 0, z: vaga.z, angulo: vaga.angulo }, cor: vaga.cor };
  }

  private tirarVaga(vaga: Vaga): void {
    this.d.mundo.removeRigidBody(vaga.corpo);
    this.vagas = this.vagas.filter((v) => v !== vaga);
  }

  /** Errou a fechadura: o alarme toca, todo mundo olha e alguém liga para a polícia. */
  dispararAlarme(vaga: Vaga): void {
    vaga.espera = DESTRAVAR.espera;
    this.alarmes.push({ vaga, t: 0, ligacao: DESTRAVAR.alarme.ligacao });
    this.pedestres.buzina(vaga.x, vaga.z);
  }

  /** Distância do alarme mais perto, ou null. */
  alarmeMaisPerto(j: { x: number; z: number }): number | null {
    return this.alarmes.length ? Math.min(...this.alarmes.map(({ vaga }) => Math.hypot(vaga.x - j.x, vaga.z - j.z))) : null;
  }

  /** Veículos parados com o marcador, perto de alguém. */
  marcados(j: { x: number; z: number }): { x: number; y: number; z: number }[] {
    return this.vagas.filter((v) => v.marcada && v.espera <= 0 && Math.hypot(v.x - j.x, v.z - j.z) < DESTRAVAR.mostra)
      .map((v) => ({ x: v.x, z: v.z, y: (v.ehMoto ? 1.15 : CARROS[v.tipo]!.alt) + DESTRAVAR.altura }));
  }

  private passoAlarmes(dt: number): void {
    for (const v of this.vagas) v.espera = Math.max(0, v.espera - dt);
    for (const a of [...this.alarmes]) {
      a.t += dt;
      if (a.ligacao > 0 && (a.ligacao -= dt) <= 0) {
        this.procurado.denunciar('tentativa');
        this.d.avisar('Um vizinho ouviu o alarme e chamou a polícia!');
      }
      if (a.t > DESTRAVAR.alarme.duracao) this.alarmes.splice(this.alarmes.indexOf(a), 1);
    }
  }

  pegarCarro(alvo: Exclude<Pegavel, { tipo: 'moto' }>): Carro {
    if (alvo.tipo === 'largado') {
      this.largados.splice(this.largados.indexOf(alvo.carro), 1);
      return alvo.carro;
    }
    if (alvo.tipo === 'estacionado') {
      const { vaga } = alvo;
      this.tirarVaga(vaga);
      return this.comDano(vaga, new Carro(this.d.mundo, { x: vaga.x, y: 0, z: vaga.z, angulo: vaga.angulo }, vaga.tipo, vaga.cor));
    }
    const u = alvo.unidade;
    const pose = { ...u.atual, y: alturaFora(u.atual.x, u.atual.z) };
    this.tirarDoTransito(u);
    this.criarVitima(pose, u.camisa, 1.7, 'rouboCarro');
    return this.comDano(u, new Carro(this.d.mundo, pose, u.tipo, u.cor, u.v));
  }

  /** O carro que o jogador pega continua com os amassados que já tinha. */
  private comDano(dono: object, carro: Carro): Carro {
    const dano = this.danos.get(dono);
    if (dano) carro.dano = dano;
    return carro;
  }

  /** Um carro da rua levou uma batida: descobre qual é pelo corpo físico. `empurra` aponta para dentro dele. */
  amassar(colisor: RAPIER.Collider | null, ponto: { x: number; y: number; z: number }, empurra: { x: number; z: number }, forca: number): void {
    const corpo = colisor?.parent()?.handle;
    if (corpo === undefined || forca < DANO_CARRO.minimo) return;
    const alvo = this.donoDoCorpo(corpo);
    if (alvo) this.baterCarro(alvo, ponto, empurra, forca);
  }

  private donoDoCorpo(corpo: number): CarroBatido | null {
    const eh = (c: RAPIER.RigidBody): boolean => c.handle === corpo;
    const novo = (dono: object, p: Ponto2, tipo: number, cor: string, v = 0): CarroBatido => {
      let dano = this.danos.get(dono);
      if (!dano) this.danos.set(dono, (dano = carroInteiro()));
      return {
        dano, tipo, cor, pose: { x: p.x, y: this.alturaRua(p.x, p.z), z: p.z, angulo: p.angulo },
        velocidade: { x: Math.sin(p.angulo) * v, z: Math.cos(p.angulo) * v },
      };
    };
    for (const [u, corpos] of this.corpos) if (!u.ehMoto && corpos.some(eh)) return novo(u, u.atual, u.tipo, u.cor, u.v);
    const vaga = this.vagas.find((v) => !v.ehMoto && eh(v.corpo));
    if (vaga) return novo(vaga, vaga, vaga.tipo, vaga.cor);
    const branca = CARROS[TIPO_VIATURA]!.cores[0]!;
    const viatura = this.perseguidores.find((e) => e.classe === 'viatura' && eh(e.corpo));
    if (viatura) return novo(viatura, viatura.p.atual, TIPO_VIATURA, branca, viatura.p.v);
    for (const b of this.bloqueios) {
      const v = b.viaturas[b.corpos.findIndex(eh)];
      if (v) return novo(v, v, TIPO_VIATURA, branca);
    }
    const largado = this.largados.find((c) => c.colisor.parent()?.handle === corpo);
    return largado ? { dano: largado.dano, tipo: largado.tipo, cor: largado.cor, pose: largado.posicao, velocidade: { x: 0, z: 0 } } : null;
  }

  /** Fora da calçada: o chão embaixo dos carros. */
  private alturaRua(x: number, z: number): number {
    return naGradeDeRuas(x, z) ? 0 : alturaFora(x, z);
  }

  /** Amassa um carro no ponto da batida e solta as peças que caíram. */
  baterCarro(c: CarroBatido, ponto: { x: number; y: number; z: number }, empurra: { x: number; z: number }, forca: number): void {
    const { dano, pose, tipo, cor } = c;
    const s = Math.sin(pose.angulo);
    const k = Math.cos(pose.angulo);
    const noCarro = (x: number, z: number): { x: number; z: number } => ({ x: x * k - z * s, z: x * s + z * k });
    const p = noCarro(ponto.x - pose.x, ponto.z - pose.z);
    const d = noCarro(empurra.x, empurra.z);
    const quanto = estrago(forca, DANO_CARRO);
    const caiu = bater(dano, { forca, frente: -d.z, lado: -d.x }, DANO_CARRO, PECAS_CARRO, Math.random);
    if (forca > DANO_CARRO.amassa) marcar(dano, quanto, { x: p.x, y: ponto.y - pose.y, z: p.z, dx: d.x, dz: d.z });
    for (const id of caiu) {
      const peca = this.desenhoCarros.soltarPeca(tipo, id, cor);
      if (!peca) continue;
      const { x, y, z } = peca.centro;
      this.aoSoltarPeca({
        malha: peca.malha, tamanho: peca.tamanho, angulo: pose.angulo, forca, velocidade: c.velocidade,
        posicao: { x: pose.x + x * k + z * s, y: pose.y + y, z: pose.z + z * k - x * s }, fora: { x: -empurra.x, z: -empurra.z },
      });
    }
  }

  /**
   * Alguém da rua acertou em cheio quem está em `p`? Só conta quem vem de frente para ele e depressa. Devolve a
   * velocidade de quem bateu e a força, já descontando a de quem levou.
   */
  quemAtropela(p: { x: number; z: number }, v: { x: number; z: number }, meiaLargura: number, dt: number): { x: number; z: number; forca: number; corpo: RAPIER.Collider | null } | null {
    const testar = (a: Ponto2, vel: number, ehMoto: boolean, tipo: number, corpo?: RAPIER.RigidBody): ReturnType<Vida['quemAtropela']> => {
      if (vel < ATROPELADO.minimo) return null;
      const s = Math.sin(a.angulo);
      const k = Math.cos(a.angulo);
      const [dx, dz] = [p.x - a.x, p.z - a.z];
      const [larg, comp] = ehMoto ? [0.35, 0.95] : [CARROS[tipo]!.larg / 2, CARROS[tipo]!.comp / 2];
      const frente = dx * s + dz * k;
      const forca = vel - (v.x * s + v.z * k);
      if (forca < ATROPELADO.minimo || Math.abs(dx * k - dz * s) > larg + meiaLargura || frente < comp - 0.6) return null;
      if (frente > comp + meiaLargura + ATROPELADO.folga + forca * dt) return null;
      return { x: s * vel, z: k * vel, forca, corpo: ehMoto ? null : corpo?.collider(0) ?? null };
    };
    for (const u of this.trafego.unidades) {
      if (Math.abs(u.atual.x - p.x) > 16 || Math.abs(u.atual.z - p.z) > 16) continue;
      for (let m = 0; m < u.membros; m++) {
        const r = testar(u.pose(m, 1), u.v, u.ehMoto, u.tipo, this.corpos.get(u)?.[m]);
        if (r) return r;
      }
    }
    for (const { piloto: o, tipo, corpo } of this.bonde?.naRua ?? []) {
      const r = testar(o.atual, o.v, o.ehMoto, tipo, corpo ?? undefined);
      if (r) return r;
    }
    for (const e of this.perseguidores) {
      const r = testar(e.p.atual, e.p.v, e.p.ehMoto, TIPO_VIATURA, e.corpo);
      if (r) return r;
    }
    return null;
  }

  /** Carro apreendido: some da rua. */
  recolherCarro(c: Carro): void {
    const k = this.largados.indexOf(c);
    if (k < 0) return;
    this.largados.splice(k, 1);
    c.remover();
  }

  largarCarro(c: Carro): void {
    this.largados.push(c);
  }

  /** Mostra quem passa a até `raio` metros do jogador, para mexer nas coisas soltas. O objeto entregue é reaproveitado. */
  passando(j: { x: number; z: number }, raio: number, ver: (b: Batedor) => void): void {
    const b = this.batedor;
    const mostrar = (p: Ponto2, v: number, ehMoto: boolean, tipo: number): void => {
      if (v < 0.5 || Math.abs(p.x - j.x) > raio || Math.abs(p.z - j.z) > raio) return;
      const ficha = CARROS[tipo]!;
      Object.assign(b, {
        x: p.x, y: this.alturaChao(p.x, p.z), z: p.z, angulo: p.angulo, velocidade: v,
        larg: ehMoto ? 0.6 : ficha.larg, comp: ehMoto ? 1.9 : ficha.comp, tipo: ehMoto ? 'moto' : 'carro',
      });
      ver(b);
    };
    for (const u of this.trafego.unidades) {
      if (u.membros === 1) mostrar(u.atual, u.v, u.ehMoto, u.tipo);
      else for (let k = 0; k < u.membros; k++) mostrar(u.pose(k, 1), u.v, u.ehMoto, u.tipo);
    }
    for (const { p } of this.perseguidores) mostrar(p.atual, p.v, p.ehMoto, TIPO_VIATURA);
  }

  /** Quem está muito perto de uma batida para de susto. */
  assustar(x: number, z: number): void {
    for (const u of this.trafego.unidades) {
      if (Math.hypot(u.atual.x - x, u.atual.z - z) < 5.5) this.trafego.assustar(u);
    }
  }

  /** Carros do trânsito passando raspando pela moto em `p`. Devolve o id de cada um. */
  finas(p: Ponto2, espaco: number): number[] {
    const saida: number[] = [];
    for (const u of this.trafego.unidades) {
      if (u.ehMoto) continue;
      const dx = p.x - u.atual.x;
      const dz = p.z - u.atual.z;
      const s = Math.sin(u.atual.angulo);
      const k = Math.cos(u.atual.angulo);
      const vao = Math.abs(dx * k - dz * s) - CARROS[u.tipo]!.larg / 2 - 0.35;
      if (Math.abs(dx * s + dz * k) < CARROS[u.tipo]!.comp / 2 && vao > 0 && vao < espaco) saida.push(u.id);
    }
    return saida;
  }

  /** Alguma polícia enxerga o jogador agora. */
  get policiaVendo(): boolean {
    return this.visto;
  }

  /** Segundos até a próxima denúncia, ou null. */
  get ligacao(): number | null {
    const ativas = [...this.vitimas, ...this.motoqueiros, ...this.pedestres.todos, ...this.alarmes].filter((v) => v.ligacao > 0).map((v) => v.ligacao);
    return ativas.length ? Math.min(...ativas) : null;
  }

  /** Moto de outra pessoa mais perto do jogador, para o som. Cada cor soa com um motor. */
  motoMaisPerto(j: { x: number; z: number }): { motor: Motor; giro: number; marcha: number; distancia: number } | null {
    let menor = 60;
    let saida = null;
    const testar = (p: Ponto2, v: number, motor: Motor): void => {
      const distancia = Math.hypot(p.x - j.x, p.z - j.z);
      if (distancia >= menor) return;
      menor = distancia;
      const marcha = Math.min(motor.marchas, 1 + Math.floor(v / 5));
      saida = { motor, distancia, marcha, giro: v < 0.5 ? 0.1 : 0.3 + ((v % 5) / 5) * 0.5 };
    };
    for (const u of this.trafego.unidades) if (u.ehMoto) testar(u.atual, u.v, motorDaRua(u.cor, u.ehPolicia));
    for (const { p } of this.perseguidores) if (p.ehMoto) testar(p.atual, p.v, MOTO_DA_POLICIA.motor);
    for (const { quem, policial } of this.bonde?.motos() ?? []) testar(quem.atual, quem.v, motorDaRua(quem.cor, policial));
    return saida;
  }

  /** Policiais em perseguição, para o mapa. */
  policiaNoMapa(): { x: number; z: number }[] {
    return [...this.perseguidores.map((e) => e.p.atual), ...(this.heli ? [this.heli.voo] : [])];
  }

  desenhar(alfa: number, foco: { x: number; z: number }, dirigindo: Carro | null, animar: boolean, dt: number): void {
    let nc = 0;
    let nm = 0;
    const perto = (x: number, z: number): boolean => (x - foco.x) ** 2 + (z - foco.z) ** 2 < VISTA * VISTA;
    const carro = (): PoseCarro => (this.posesCarros[nc++] ??= poseVazia());
    const moto = (): PoseMotoNpc => {
      const m = (this.posesMotos[nm++] ??= poseMotoVazia());
      m.grau = 0;
      return m;
    };
    for (const u of this.trafego.unidades) {
      if (!perto(u.atual.x, u.atual.z)) continue;
      if (u.ehMoto) {
        for (let k = 0; k < u.membros; k++) {
          const m = moto();
          Object.assign(m, u.pose(k, alfa));
          m.rolagem = u.rolagem;
          m.rodas = u.rodas;
          m.esterco = u.esterco;
          m.cor = u.cor;
          m.camisa = u.camisa;
          m.piloto = u.classe === 'patrulha' ? 'policial' : 'civil';
          m.sirene = false;
          m.golpe = null;
        }
        continue;
      }
      const c = carro();
      Object.assign(c, u.pose(0, alfa));
      c.rolagem = -u.rolagem * 0.12;
      c.arfagem = u.freando && u.v > 1 ? 0.025 : 0;
      c.rodas = u.rodas;
      c.esterco = diferencaAngulo(u.anterior.angulo, u.atual.angulo) * 12;
      c.tipo = u.tipo;
      c.cor = u.cor;
      c.freando = u.freando;
      c.motorista = true;
      c.sirene = false;
      c.dano = this.danos.get(u) ?? null;
    }
    for (const v of this.vagas) {
      if (!perto(v.x, v.z)) continue;
      // Com o alarme tocando, as luzes piscam.
      const pisca = this.alarmes.some((a) => a.vaga === v && a.t % 0.84 < 0.42);
      if (v.ehMoto) {
        // Descansa no pezinho, um pouco de lado.
        Object.assign(moto(), {
          x: v.x, z: v.z, angulo: v.angulo, cor: v.cor, rolagem: -0.13, rodas: 0, esterco: -0.45, camisa: '#ffffff', piloto: 'ninguem', sirene: false, golpe: null,
        });
        continue;
      }
      Object.assign(carro(), {
        x: v.x, z: v.z, angulo: v.angulo, tipo: v.tipo, cor: v.cor,
        rolagem: 0, arfagem: 0, rodas: 0, esterco: 0, freando: pisca, motorista: false, sirene: false, dano: this.danos.get(v) ?? null,
      });
    }
    for (const e of this.perseguidores) {
      const { p, classe } = e;
      const sirene = this.procurado.nivel > 0 || this.rendido !== null;
      if (classe === 'patrulha') {
        const m = moto();
        Object.assign(m, p.pose(alfa));
        Object.assign(m, { rolagem: p.rolagem, rodas: p.rodas, cor: '#f1f1ec', piloto: 'policial', sirene, esterco: p.esterco, golpe: sirene ? e.cassetete?.braco ?? null : null });
      } else {
        const c = carro();
        Object.assign(c, p.pose(alfa));
        Object.assign(c, {
          rolagem: -p.rolagem * 0.12, arfagem: 0, rodas: p.rodas, tipo: TIPO_VIATURA, cor: CARROS[TIPO_VIATURA]!.cores[0]!,
          esterco: diferencaAngulo(p.anterior.angulo, p.atual.angulo) * 8, freando: p.freando, motorista: true, sirene,
          dano: this.danos.get(e) ?? null,
        });
      }
    }
    this.bonde?.desenhar(alfa, foco, this.ultimo, animar ? dt : 0, perto, carro, moto);
    // No bairro, o trânsito anda sempre no nível da rua; fora dele, acompanha o terreno.
    for (let k = 0; k < nc; k++) this.apoiar(this.posesCarros[k]!, 1.3);
    for (let k = 0; k < nm; k++) {
      const p = this.posesMotos[k]!;
      this.apoiar(p, 0.65);
      if (!p.grau) continue;
      // Empinada em volta da roda de trás, que continua no chão.
      p.ladeira += p.grau;
      p.y += Math.sin(p.grau) * 0.68;
    }
    for (const p of this.perseguidores) {
      const alto = this.alturaChao(p.p.atual.x, p.p.atual.z);
      if (alto === 0) continue;
      for (const lista of [this.posesCarros, this.posesMotos]) {
        const pose = lista.find((q) => Math.hypot(q.x - p.p.atual.x, q.z - p.p.atual.z) < 1);
        if (pose) pose.y = alto;
      }
    }
    if (this.heli && this.d.camera) this.heli.desenhar(animar ? dt : 0, (x, z) => this.alturaChao(x, z), this.d.noite?.() ?? 0, this.d.camera);
    for (const b of [...this.bloqueios, ...this.blitzes]) {
      b.desenhar(dt, animar);
      for (const v of b.viaturas) {
        Object.assign(carro(), {
          x: v.x, y: 0, z: v.z, angulo: v.angulo, tipo: TIPO_VIATURA, cor: CARROS[TIPO_VIATURA]!.cores[0]!,
          rolagem: 0, arfagem: 0, rodas: 0, esterco: 0.3, freando: false, motorista: false, sirene: true,
          dano: this.danos.get(v) ?? null,
        });
      }
    }
    if (this.carroDeSom && perto(this.carroDeSom.x, this.carroDeSom.z)) {
      const { x, z } = this.carroDeSom;
      Object.assign(carro(), {
        y: this.alturaChao(x, z), ladeira: 0, rolagem: 0, arfagem: 0, rodas: 0, esterco: 0, freando: false, motorista: false, sirene: false, dano: null, ...this.carroDeSom,
      });
    }
    for (const m of this.motoqueiros) m.desenhar(alfa, dt, animar, (x, z) => this.alturaChao(x, z));
    for (const c of this.largados) c.preencherPose(carro(), alfa, false);
    if (dirigindo) dirigindo.preencherPose(carro(), alfa, true);

    this.desenhoCarros.atualizar(this.cortar(this.posesCarros, nc), this.relogio * 1000);
    this.desenhoMotos.atualizar(this.cortar(this.posesMotos, nm), this.relogio * 1000);

    this.farois.atualizar(this.cortar(this.posesCarros, nc), this.cortar(this.posesMotos, nm));
    this.sombras.atualizar(this.cortar(this.posesCarros, nc), this.cortar(this.posesMotos, nm));

    if (this.rendido) {
      const { modelo, x, z, angulo, v, t } = this.rendido;
      modelo.raiz.position.set(x, this.alturaChao(x, z), z);
      modelo.raiz.rotation.y = angulo;
      if (animar) {
        modelo.animar(v, true, dt);
        modelo.mandarParar(t);
      }
    }

    this.corposDosPedestres.desenhar(this.pedestres, foco, alfa, dt, animar);

    for (const v of this.vitimas) {
      v.modelo.raiz.position.set(v.x, this.alturaChao(v.x, v.z), v.z);
      v.modelo.raiz.rotation.y = v.angulo;
      if (!animar) continue;
      v.modelo.animar(v.velocidade, true, dt);
      if (v.velocidade < 0.3) v.modelo.telefonar();
    }
  }

  /** Fim de perseguição por prisão: todos voltam à patrulha. */
  encerrarPerseguicao(): void {
    this.procurado.encerrar();
    if (this.rendido) this.reserva.devolver(this.rendido.modelo);
    this.rendido = null;
    for (const v of [...this.vitimas, ...this.motoqueiros, ...this.pedestres.todos, ...this.alarmes]) v.ligacao = 0;
  }

  /**
   * Começa a prisão: quem está mais perto desce e chega a pé por trás. `longeDe`: coisas em que ele não pode pisar.
   * Devolve para onde o jogador fica virado (de costas para o policial).
   */
  renderJogador(em: { x: number; z: number }, longeDe: readonly { x: number; z: number }[]): number {
    const perto = this.perseguidores.map((e) => e.p.atual).sort((a, b) => Math.hypot(a.x - em.x, a.z - em.z) - Math.hypot(b.x - em.x, b.z - em.z))[0];
    const preferido = perto ? Math.atan2(perto.x - em.x, perto.z - em.z) : 0;
    const livre = (a: number, d: number): boolean => {
      const p = { x: em.x + Math.sin(a) * d, z: em.z + Math.cos(a) * d };
      return longeDe.every((o) => Math.hypot(o.x - p.x, o.z - p.z) > 1.1) && !this.solidos.empurrar(p, 0.35);
    };
    const lado = [0, 1, -1, 2, -2, 3, -3, 4].map((k) => preferido + (k * Math.PI) / 4)
      .find((a) => [RENDICAO.policialAte, 2.4, RENDICAO.policialDe].every((d) => livre(a, d))) ?? preferido;
    const modelo = this.reserva.pegar();
    modelo.reiniciarPose();
    this.d.cena.add(modelo.raiz);
    this.rendido = {
      modelo, x: em.x + Math.sin(lado) * RENDICAO.policialDe, z: em.z + Math.cos(lado) * RENDICAO.policialDe, angulo: lado + Math.PI,
      falta: RENDICAO.policialDe - RENDICAO.policialAte, v: 0, t: 0,
    };
    for (const e of this.perseguidores) e.cassetete?.cancelar();
    return lado + Math.PI;
  }

  private passoRendicao(j: Jogador, dt: number): void {
    const r = this.rendido!;
    r.t += dt;
    r.v = r.falta > 0 ? RENDICAO.policialAnda : 0;
    const anda = Math.min(r.falta, r.v * dt);
    r.falta -= anda;
    r.x += Math.sin(r.angulo) * anda;
    r.z += Math.cos(r.angulo) * anda;
    for (const { p } of this.perseguidores) p.parar();
    this.d.audio.sirene(Math.max(0, 1 - this.distanciaPolicia(j) / 110) ** 2 * 0.5);
  }

  /** Um policial de moto por vez tenta emparelhar com o jogador e bater. */
  private escolherCassetete(j: Jogador, nivel: number): EmPerseguicao | null {
    if (nivel === 0 || j.caido || j.modo === 'carro' || j.velocidade < CASSETETE.velMinima) return null;
    const ativo = this.perseguidores.find((e) => e.cassetete?.golpe);
    const longe = (e: EmPerseguicao): number => Math.hypot(e.p.atual.x - j.x, e.p.atual.z - j.z);
    return ativo ?? this.perseguidores.filter((o) => o.cassetete?.pronto && longe(o) < CASSETETE.chega).sort((a, b) => longe(a) - longe(b))[0] ?? null;
  }

  private baterNoJogador(e: EmPerseguicao, j: Jogador, nivel: number, dt: number): void {
    const { p, cassetete: k } = e;
    if (!k) return;
    const liberado = nivel > 0 && !j.caido && j.modo !== 'carro' && j.velocidade >= CASSETETE.velMinima;
    const r = k.passo(dt, { ...p.atual, v: p.v }, { x: j.x, z: j.z, angulo: j.angulo, v: j.velocidade }, nivel, liberado);
    if (r === 'ergueu') this.aoErguerCassetete();
    if (r === 'ergueu' && !this.avisouCassetete) {
      this.avisouCassetete = true;
      this.d.avisar('Cassetete! Acelere ou desvie');
    }
    if (r !== 'acertou') return;
    for (const o of this.perseguidores) o.cassetete?.cancelar(CASSETETE.descanso);
    // `cancelar` interrompe o braço de todos; o de quem bateu termina o movimento.
    k.golpe = { t: CASSETETE.aviso + CASSETETE.impacto, bateu: true };
    const d = Math.hypot(j.x - p.atual.x, j.z - p.atual.z) || 1;
    this.aoBaterComCassetete({ x: (j.x - p.atual.x) / d, z: (j.z - p.atual.z) / d });
  }

  // ---------- por dentro ----------

  /** Reaproveita o mesmo vetor: guarda as poses extras para o próximo quadro. */
  private cortar<T>(poses: T[], n: number): T[] {
    return poses.length === n ? poses : poses.slice(0, n);
  }

  private metas(): Metas {
    const q = this.d.qualidade();
    return {
      carro: QUANTIDADE[q].carros, moto: QUANTIDADE[q].motos, viatura: PATRULHA[q].carros, patrulha: PATRULHA[q].grupos,
    };
  }

  /** Altura e inclinação do chão embaixo de um veículo do trânsito. `eixo`: do meio até as rodas. */
  private apoiar(p: PoseCarro | PoseMotoNpc, eixo: number): void {
    if (naGradeDeRuas(p.x, p.z)) {
      p.y = p.ladeira = 0;
      return;
    }
    const s = Math.sin(p.angulo) * eixo;
    const k = Math.cos(p.angulo) * eixo;
    const frente = alturaFora(p.x + s, p.z + k);
    const tras = alturaFora(p.x - s, p.z - k);
    p.y = (frente + tras) / 2;
    p.ladeira = Math.atan2(frente - tras, eixo * 2);
  }

  alturaChao(x: number, z: number): number {
    if (!naGradeDeRuas(x, z)) return alturaFora(x, z);
    const rua = projetarNaRua({ x, z });
    const naQuadra = Math.min(
      Math.abs(x - Math.round(x / C.passo) * C.passo), Math.abs(z - Math.round(z / C.passo) * C.passo),
    ) > C.meiaRua;
    return naQuadra && rua ? C.calcada : 0;
  }

  private listarMoveis(j: Jogador, parados: readonly Movel[]): Movel[] {
    const lista: Movel[] = [...parados];
    const comprido = (p: Ponto2, v: number): void => {
      const s = Math.sin(p.angulo);
      const k = Math.cos(p.angulo);
      for (const lado of [1.2, -1.2]) {
        lista.push({ x: p.x + s * lado, z: p.z + k * lado, vx: s * v, vz: k * v, raio: 0.95, tipo: 'veiculo' });
      }
    };
    if (j.modo === 'carro') comprido(j, j.velocidade);
    else {
      lista.push({
        x: j.x, z: j.z, vx: Math.sin(j.angulo) * j.velocidade, vz: Math.cos(j.angulo) * j.velocidade,
        raio: j.modo === 'pe' ? 0.4 : 0.6, tipo: j.modo === 'pe' ? 'pessoa' : 'veiculo',
      });
    }
    for (const c of this.largados) comprido(c.posicao, Math.abs(c.velocidade));
    for (const { p, classe } of this.perseguidores) {
      if (classe === 'viatura') comprido(p.atual, p.v);
      else lista.push({ x: p.atual.x, z: p.atual.z, vx: Math.sin(p.atual.angulo) * p.v, vz: Math.cos(p.atual.angulo) * p.v, raio: 0.6, tipo: 'veiculo' });
    }
    this.bonde?.moveis(lista);
    for (const b of this.bloqueios) for (const v of b.viaturas) comprido(v, 0);
    for (const { posicao } of this.motoqueiros) lista.push({ ...posicao, vx: 0, vz: 0, raio: 0.45, tipo: 'pessoa' });
    // Na calçada eles não atrapalham ninguém: só conta quem está no asfalto.
    for (const p of this.pedestres.todos) {
      if (this.pedestres.noAsfalto(p)) lista.push({ x: p.x, z: p.z, vx: 0, vz: 0, raio: p.estado === 'caido' ? 0.7 : 0.4, tipo: 'pessoa' });
    }
    for (const v of this.vitimas) lista.push({ x: v.x, z: v.z, vx: 0, vz: 0, raio: 0.35, tipo: 'pessoa' });
    return lista;
  }

  private criarCorpo(p: Ponto2, ehMoto: boolean, tipo: number, fixo = false): RAPIER.RigidBody {
    const ficha = CARROS[tipo]!;
    const [l, a, c] = ehMoto ? [0.35, 0.65, 0.95] : [ficha.larg / 2, ficha.alt / 2 - 0.1, ficha.comp / 2];
    const desc = fixo ? RAPIER.RigidBodyDesc.fixed() : RAPIER.RigidBodyDesc.kinematicPositionBased();
    const corpo = this.d.mundo.createRigidBody(
      desc.setTranslation(p.x, a + 0.2 + alturaFora(p.x, p.z), p.z).setRotation(rotacao(p.angulo)).setUserData({ base: a + 0.2 }),
    );
    this.d.mundo.createCollider(RAPIER.ColliderDesc.cuboid(l, a, c).setFriction(0.1).setCollisionGroups(GRUPO_VEICULO), corpo);
    return corpo;
  }

  private levarCorpo(corpo: RAPIER.RigidBody, p: Ponto2): void {
    // Cada corpo guarda a própria altura acima do chão.
    const base = (corpo.userData as { base: number }).base;
    corpo.setNextKinematicTranslation({ x: p.x, y: base + alturaFora(p.x, p.z), z: p.z });
    corpo.setNextKinematicRotation(rotacao(p.angulo));
  }

  /** Só quem está perto do jogador ganha corpo físico. */
  private moverCorpos(j: Jogador): void {
    const vivos = new Set(this.trafego.unidades);
    for (const [u, corpos] of this.corpos) {
      if (vivos.has(u) && Math.hypot(u.atual.x - j.x, u.atual.z - j.z) < COM_CORPO + 15) continue;
      for (const c of corpos) this.d.mundo.removeRigidBody(c);
      this.corpos.delete(u);
    }
    for (const u of this.trafego.unidades) {
      let corpos = this.corpos.get(u);
      if (!corpos) {
        if (Math.hypot(u.atual.x - j.x, u.atual.z - j.z) > COM_CORPO) continue;
        corpos = Array.from({ length: u.membros }, (_, k) => this.criarCorpo(u.pose(k, 1), u.ehMoto, u.tipo));
        this.corpos.set(u, corpos);
      }
      corpos.forEach((c, k) => this.levarCorpo(c, u.pose(k, 1)));
    }
  }

  private tirarDoTransito(u: Unidade): void {
    this.trafego.remover(u);
    for (const c of this.corpos.get(u) ?? []) this.d.mundo.removeRigidBody(c);
    this.corpos.delete(u);
  }

  private criarVagas(): void {
    const sorteio = criarSorteio(C.semente + 90);
    const locais = this.d.planta.quadras.flatMap((q) => q.locais);
    const entradas = locais.filter((l) => !l.lar && l.tipo !== 'autoescola').map((l) => doLocal(l, 0, LOCAIS.prof / 2 + 5));
    // Trecho reservado ao lado do campinho: mudá-lo sortearia outros carros no bairro todo.
    entradas.push({ x: C.passo * 3 - 5.1, z: C.passo * 2 + 26.6 });
    for (let t = 0; t < 600 && this.vagas.length < ESTACIONADOS.quantidade; t++) {
      const rua = Math.floor(sorteio() * (C.quadras + 1)) * C.passo;
      const ao = Math.floor(sorteio() * C.quadras) * C.passo + 15 + sorteio() * (C.passo - 30);
      const lado = sorteio() < 0.5 ? 1 : -1;
      const p =
        sorteio() < 0.5
          ? { x: rua + lado * ESTACIONADOS.distanciaMeio, z: ao, angulo: lado < 0 ? 0 : Math.PI }
          : { x: ao, z: rua + lado * ESTACIONADOS.distanciaMeio, angulo: (lado * Math.PI) / 2 };
      const longe = (q: { x: number; z: number }, d: number): boolean => Math.hypot(q.x - p.x, q.z - p.z) > d;
      if (!this.vagas.every((v) => longe(v, 7)) || !entradas.every((e, i) => longe(e, i < entradas.length - 1 ? 13 : 9))) continue;
      let r = sorteio() * CARROS.reduce((s, c) => s + c.peso, 0);
      const tipo = Math.max(0, CARROS.findIndex((c) => (r -= c.peso) < 0));
      const cor = sortearItem(sorteio, CARROS[tipo]!.cores);
      this.vagas.push({ ...p, tipo, cor, corpo: this.criarCorpo(p, false, tipo, true), ehMoto: false, marcada: false, espera: 0 });
    }
    this.vagas.forEach((v, i) => (v.marcada = i % DESTRAVAR.cada === 0));
    // A autoescola chegou depois: só tira quem ficaria na frente dela, sem sortear os outros de novo.
    const livres = ENTRADAS_AUTOESCOLA;
    this.vagas = this.vagas.filter((v) => {
      if (livres.every((e) => Math.hypot(e.x - v.x, e.z - v.z) > 11)) return true;
      this.d.mundo.removeRigidBody(v.corpo);
      return false;
    });
    this.criarMotosParadas(entradas);
  }

  /** Motos de traseira para o meio-fio. Têm o próprio sorteio, para não mudar onde ficam os carros. */
  private criarMotosParadas(entradas: readonly { x: number; z: number }[]): void {
    const sorteio = criarSorteio(C.semente + 91);
    const blitz = BLITZ.lugares.map((_, i) => lugarDaBlitz(i));
    let motos = 0;
    for (let t = 0; t < 400 && motos < DESTRAVAR.motos; t++) {
      const rua = Math.floor(sorteio() * (C.quadras + 1)) * C.passo;
      const ao = Math.floor(sorteio() * C.quadras) * C.passo + 15 + sorteio() * (C.passo - 30);
      const lado = sorteio() < 0.5 ? 1 : -1;
      const torta = (sorteio() - 0.5) * 0.5;
      const p = sorteio() < 0.5
        ? { x: rua + lado * 5, z: ao, angulo: (-lado * Math.PI) / 2 + torta }
        : { x: ao, z: rua + lado * 5, angulo: (lado > 0 ? Math.PI : 0) + torta };
      const longe = (q: { x: number; z: number }, d: number): boolean => Math.hypot(q.x - p.x, q.z - p.z) > d;
      if (!this.vagas.every((v) => longe(v, 5)) || ![...entradas, ...ENTRADAS_AUTOESCOLA].every((e) => longe(e, 11)) || !blitz.every((b) => longe(b, 16))) continue;
      motos++;
      const cor = sortearItem<string>(sorteio, CORES_MOTO);
      this.vagas.push({ ...p, tipo: 0, cor, corpo: this.criarCorpo(p, true, 0, true), ehMoto: true, marcada: true, espera: 0 });
    }
  }

  /** O jogador buzinou. */
  buzinar(x: number, z: number): void {
    this.pedestres.buzina(x, z);
  }

  private metaDePedestres(): number {
    return Math.round(PEDESTRES.quantidade[this.d.qualidade()] * (this.d.movimento?.() ?? 1));
  }

  private passoPedestres(j: Jogador, antes: Jogador, moveis: readonly Movel[], dt: number): void {
    const { naFaixa: lista } = this;
    lista.length = 0;
    for (const m of moveis) if (m.tipo === 'veiculo') lista.push(m);
    for (const u of this.trafego.unidades) {
      const { x, z, angulo } = u.atual;
      if (Math.abs(x - j.x) > 130 || Math.abs(z - j.z) > 130) continue;
      lista.push({ x, z, vx: Math.sin(angulo) * u.v, vz: Math.cos(angulo) * u.v, raio: u.ehMoto ? 0.8 : 1.6, tipo: 'veiculo' });
    }
    const ameaca = {
      x: antes.x, z: antes.z, angulo: antes.angulo, velocidade: antes.caido ? 0 : antes.velocidade, modo: antes.modo, grau: j.grau ?? 0,
      larg: antes.modo === 'carro' ? (antes.ficha?.larg ?? 1.8) / 2 : 0.35, comp: antes.modo === 'carro' ? (antes.ficha?.comp ?? 4) / 2 : antes.modo === 'moto' ? 1 : 0.35,
    };
    for (const e of this.pedestres.passo(dt, ameaca, lista, this.metaDePedestres())) {
      if (e.tipo === 'atingido') this.derrubarPedestre(e.quem, ameaca, e.forca);
      else if (e.tipo === 'torceu') this.aoTorcer(Math.hypot(e.quem.x - j.x, e.quem.z - j.z));
      else {
        this.procurado.denunciar('atropelo');
        this.d.avisar('O pedestre ligou para a polícia! Fuja!');
      }
    }
    this.corposDosPedestres.passo(dt, this.pedestres);
  }

  private derrubarPedestre(p: Pedestre, j: { angulo: number }, forca: number): void {
    this.corposDosPedestres.derrubar(p, { x: Math.sin(j.angulo), z: Math.cos(j.angulo) }, forca);
    this.pedestres.espantar(p.x, p.z);
    this.assustar(p.x, p.z);
    this.d.avisar('Cuidado com o pedestre!');
    this.aoDerrubar(forca);
  }

  private criarVitima(p: Pose, camisa: string, lado: number, crime: TipoCrime | null): void {
    // Desce pela esquerda e procura a calçada mais próxima.
    const x = p.x + Math.cos(p.angulo) * lado;
    const z = p.z - Math.sin(p.angulo) * lado;
    const rua = projetarNaRua({ x, z });
    const fora = C.meiaRua + 1.3;
    const noEixoX = Math.abs(x - rua.x) > Math.abs(z - rua.z);
    const destino = noEixoX ? { x: rua.x + Math.sign(x - rua.x) * fora, z } : { x, z: rua.z + (Math.sign(z - rua.z) || 1) * fora };
    // Na rua da beirada só existe calçada do lado de dentro.
    if (naGradeDeRuas(rua.x, rua.z)) {
      if (destino.x < 0) destino.x = fora;
      if (destino.z < 0) destino.z = fora;
      if (destino.x > LADO) destino.x = LADO - fora;
      if (destino.z > LADO) destino.z = LADO - fora;
    }
    const modelo = new ModeloPersonagem({ camisa });
    this.d.prepararMateriais(modelo.raiz);
    this.d.cena.add(modelo.raiz);
    this.vitimas.push({ crime, x, z, angulo: p.angulo, destino, velocidade: 0, ligacao: crime ? P.tempoLigacao : 0, tempo: 0, modelo });
  }

  private passoVitimas(j: Jogador, dt: number): void {
    for (let k = this.vitimas.length - 1; k >= 0; k--) {
      const v = this.vitimas[k]!;
      v.tempo += dt;
      const dx = v.destino.x - v.x;
      const dz = v.destino.z - v.z;
      const d = Math.hypot(dx, dz);
      const chegou = d < 0.3 || v.tempo > 8;
      v.velocidade += ((chegou ? 0 : 3.2) - v.velocidade) * suavizar(8, dt);
      if (!chegou) {
        v.angulo += diferencaAngulo(v.angulo, Math.atan2(dx, dz)) * suavizar(8, dt);
        v.x += (dx / d) * v.velocidade * dt;
        v.z += (dz / d) * v.velocidade * dt;
        this.solidos.empurrar(v, 0.35);
      } else if (v.velocidade < 0.5) {
        v.angulo += diferencaAngulo(v.angulo, Math.atan2(j.x - v.x, j.z - v.z)) * suavizar(2, dt);
      }
      if (v.crime && v.ligacao > 0 && (v.ligacao -= dt) <= 0) {
        this.procurado.denunciar(v.crime);
        this.d.avisar('O dono ligou para a polícia! Fuja!');
      }
      if (v.ligacao <= 0 && Math.hypot(v.x - j.x, v.z - j.z) > 70) {
        this.d.cena.remove(v.modelo.raiz);
        v.modelo.descartar();
        this.vitimas.splice(k, 1);
      }
    }
  }

  private passoPolicia(j: Jogador, dt: number): void {
    const { nivel } = this.procurado;
    // No morro a polícia não sobe: fica na rua, na frente da entrada mais perto.
    const abrigo = this.noMorro(j);
    if (!abrigo || nivel === 0) this.avisouAbrigo = false;
    else if (!this.avisouAbrigo && this.bonde?.amizade.liberado) {
      this.avisouAbrigo = true;
      this.d.avisar('A polícia não sobe o morro. Espere aqui até desistirem');
    }
    const alvo = abrigo ? { x: PORTA_DO_MORRO.x + 2, z: [FAVELA.ladeiraZ, ...FAVELA.escadas].reduce((a, b) => (Math.abs(b - j.z) < Math.abs(a - j.z) ? b : a)), v: 0 }
      : { x: j.x, z: j.z, v: j.velocidade, angulo: j.angulo, carro: j.modo === 'carro', caido: j.caido ?? false };
    this.proximaConversao -= dt;
    if (nivel > 0 && !abrigo && this.perseguidores.length < (P.unidades[nivel] ?? 0) && this.proximaConversao <= 0) {
      this.proximaConversao = P.reforco[nivel] ?? 3;
      // Primeiro quem já está por perto; depois chegam reforços de fora da vista.
      if (!this.chamarMaisProxima(j, 110)) this.chegarReforco(j, P.reforcoMin, P.reforcoMax, false);
    }
    const lista = this.perseguidores.map((e) => e.p);
    const ataque = abrigo ? null : this.escolherCassetete(j, nivel);
    for (const e of [...this.perseguidores]) {
      if (nivel > 0) {
        e.sobrando = 0;
        e.p.intercepta = (ORDEM[this.perseguidores.indexOf(e) % ORDEM.length] ?? 1) < (P.interceptam[nivel] ?? 0);
        e.p.passo(dt, { ...alvo, ...(ataque === e ? { aoLado: 1 as const } : {}) }, nivel, this.solidos, lista);
        if (ataque === e) e.cassetete?.tentar(dt);
        this.baterNoJogador(e, j, nivel, dt);
      } else this.dispensar(e, j, dt, lista);
      // Quem foi dispensado agora já não tem corpo.
      if (this.perseguidores.includes(e)) this.levarCorpo(e.corpo, e.p.atual);
    }
    // A sirene da mais próxima, mais baixa de longe.
    const perto = Math.min(nivel > 0 ? this.distanciaPolicia(j) : Infinity, this.bonde?.sirene(j) ?? Infinity);
    this.d.audio.sirene(perto === Infinity ? 0 : Math.max(0, 1 - perto / 110) ** 2);
  }

  /** Lá dentro a polícia não entra nem enxerga. */
  private noMorro(j: { x: number; z: number }): boolean {
    return this.bonde !== null && dentroDoMorro(j);
  }

  /** Tira do trânsito a polícia mais próxima e põe atrás do jogador. */
  private chamarMaisProxima(j: Jogador, alcance: number): boolean {
    let melhor: Unidade | null = null;
    let menor = alcance;
    for (const u of this.trafego.unidades) {
      if (!u.ehPolicia) continue;
      const d = Math.hypot(u.atual.x - j.x, u.atual.z - j.z);
      if (d < menor) {
        menor = d;
        melhor = u;
      }
    }
    if (melhor) this.converter(melhor);
    return melhor !== null;
  }

  private converter(u: Unidade): void {
    const classe = u.classe as 'viatura' | 'patrulha';
    // Um grupo de motos vem inteiro.
    const poses = Array.from({ length: u.membros }, (_, k) => u.pose(k, 1));
    const { v } = u;
    this.tirarDoTransito(u);
    for (const pose of poses) this.porPerseguidor(pose, classe, v);
    const dano = this.danos.get(u);
    if (dano) this.danos.set(this.perseguidores.at(-1)!, dano);
  }

  private porPerseguidor(pose: Ponto2, classe: 'viatura' | 'patrulha', v: number): void {
    const corpo = this.criarCorpo(pose, classe === 'patrulha', TIPO_VIATURA);
    this.perseguidores.push({ p: new Perseguidor(classe === 'patrulha', pose, v), classe, corpo, sobrando: 0, cassetete: classe === 'patrulha' ? new Cassetete() : null });
  }

  /** Uma viatura ou duas motos surgem em uma rua a esta distância do jogador. */
  private chegarReforco(j: Jogador, minimo: number, maximo: number, aVista: boolean): boolean {
    for (let t = 0; t < 14; t++) {
      const a = Math.random() * Math.PI * 2;
      const d = minimo + Math.random() * (maximo - minimo);
      const p = projetarNaRua({ x: j.x + Math.sin(a) * d, z: j.z + Math.cos(a) * d });
      const longe = Math.hypot(p.x - j.x, p.z - j.z);
      if (longe < minimo * 0.9 || longe > maximo * 1.2) continue;
      if (!aVista && this.solidos.linhaLivre(p.x, p.z, j.x, j.z, true)) continue;
      const livre = (q: Ponto2): boolean => Math.hypot(q.x - p.x, q.z - p.z) > 8;
      if (!this.trafego.unidades.every((u) => livre(u.atual)) || !this.perseguidores.every((e) => livre(e.p.atual))) continue;
      // Olhando ao longo da rua, para o lado do jogador.
      const naRuaZ = Math.abs(p.x - Math.round(p.x / C.passo) * C.passo) < 0.01;
      const rumo = projetarNaMalha(p).angulo;
      const angulo = !naGradeDeRuas(p.x, p.z)
        ? rumo + (Math.sin(rumo) * (j.x - p.x) + Math.cos(rumo) * (j.z - p.z) < 0 ? Math.PI : 0)
        : naRuaZ ? (j.z > p.z ? 0 : Math.PI) : j.x > p.x ? Math.PI / 2 : -Math.PI / 2;
      if (Math.random() < 0.5) this.porPerseguidor({ ...p, angulo }, 'viatura', 8);
      else {
        for (const lado of [-1.2, 1.2]) {
          this.porPerseguidor({ x: p.x + Math.cos(angulo) * lado, z: p.z - Math.sin(angulo) * lado, angulo }, 'patrulha', 8);
        }
      }
      return true;
    }
    return false;
  }

  /** Invasão do QG: a Federal chega de uma vez, já perto da porta. */
  invadirQg(j: Jogador): void {
    this.procurado.denunciar('quadrilha');
    for (let k = 0; k < 3; k++) this.chegarReforco(j, 26, 60, true);
  }

  /** Bateu em um motoqueiro com força: ele cai, e a moto fica na rua. */
  private atropelar(j: Jogador, dt: number): void {
    if (j.modo === 'pe' || j.velocidade < ATROPELO.minimo || !this.soltarMoto || this.motoqueiros.length >= 8) return;
    const s = Math.sin(j.angulo);
    const k = Math.cos(j.angulo);
    // Meia largura e meio comprimento de quem bate.
    const larg = j.ficha ? j.ficha.larg / 2 : 0.35;
    const comp = j.ficha ? j.ficha.comp / 2 : 1;
    /** Diferença de velocidade se `p` está na frente do para-choque, ou 0. */
    const forca = (p: Ponto2, v: number): number => {
      const dx = p.x - j.x;
      const dz = p.z - j.z;
      const frente = dx * s + dz * k;
      const lado = dx * k - dz * s;
      const f = j.velocidade - v * Math.cos(p.angulo - j.angulo);
      // A moto atingida é comprida: de lado ou de frente, encosta em distâncias diferentes.
      const aoLongo = 0.35 + 0.7 * Math.abs(Math.cos(p.angulo - j.angulo));
      const atravessado = 0.3 + 0.65 * Math.abs(Math.sin(p.angulo - j.angulo));
      return frente > 0 && Math.abs(lado) < larg + atravessado && frente < comp + aoLongo + Math.max(0, f) * dt * 2 ? f : 0;
    };
    for (const u of [...this.trafego.unidades]) {
      if (!u.ehMoto || Math.hypot(u.atual.x - j.x, u.atual.z - j.z) > 16) continue;
      if (u.ehPolicia) {
        // O grupo inteiro reage; quem foi atingido cai logo abaixo.
        if (Array.from({ length: u.membros }, (_, m) => forca(u.pose(m, 1), u.v)).some((f) => f > ATROPELO.minimo)) this.converter(u);
        continue;
      }
      const f = forca(u.atual, u.v);
      if (f < ATROPELO.minimo) continue;
      this.tirarDoTransito(u);
      this.derrubar(u.atual, u.cor, u.camisa, false, u.v, j, f);
    }
    for (const { quem, policial } of [...(this.bonde?.motos() ?? [])]) {
      if (Math.hypot(quem.atual.x - j.x, quem.atual.z - j.z) > 16) continue;
      const f = forca(quem.atual, quem.v);
      if (f < ATROPELO.minimo) continue;
      this.bonde!.tirar(quem);
      this.derrubar(quem.atual, quem.cor, quem.camisa, policial, quem.v, j, f);
      if (policial) continue;
      this.derrubadosDoBonde.add(this.motoqueiros.at(-1)!);
      this.bonde!.amizade.perder(MORRO.perde.derrubar, 'Você derrubou alguém do bonde!');
    }
    for (const e of [...this.perseguidores]) {
      if (e.classe !== 'patrulha') continue;
      const f = forca(e.p.atual, e.p.v);
      if (f < ATROPELO.minimo) continue;
      this.d.mundo.removeRigidBody(e.corpo);
      this.perseguidores.splice(this.perseguidores.indexOf(e), 1);
      this.derrubar(e.p.atual, '#f1f1ec', '', true, e.p.v, j, f);
    }
  }

  private derrubar(p: Ponto2, cor: string, camisa: string, policial: boolean, v: number, j: Jogador, forca: number): void {
    if (!this.soltarMoto) return;
    const solta = this.soltarMoto({ ...p, y: this.alturaChao(p.x, p.z) }, cor, policial);
    const impulso = {
      x: Math.sin(p.angulo) * v * 0.45 + Math.sin(j.angulo) * j.velocidade * ATROPELO.empurra,
      z: Math.cos(p.angulo) * v * 0.45 + Math.cos(j.angulo) * j.velocidade * ATROPELO.empurra,
    };
    this.motoqueiros.push(new Motoqueiro({ ...this.d, solidos: this.solidos }, solta, policial, camisa, impulso, forca));
    // De que lado da moto dele a pancada veio.
    const de = j.angulo - p.angulo;
    solta.amassar({ forca, frente: -Math.cos(de), lado: -Math.sin(de) });
    this.assustar(p.x, p.z);
    this.pedestres.espantar(p.x, p.z);
    if (policial) {
      this.procurado.denunciar('policialCaido');
      this.d.avisar('Você derrubou um policial!');
    }
    this.aoDerrubar(forca);
  }

  private passoMotoqueiros(j: Jogador, dt: number): void {
    for (const m of [...this.motoqueiros]) {
      const { x, z } = m.posicao;
      const evento = m.passo(dt, j);
      let some = Math.hypot(x - j.x, z - j.z) > 90 && m.fase !== 'caindo';
      if (evento === 'ligou' && this.derrubadosDoBonde.has(m)) {
        // O bonde não chama a polícia: resolve na amizade.
        if (!m.solta.livre()) this.bonde?.amizade.perder(MORRO.perde.roubar, 'Você levou a moto do bonde!');
      } else if (evento === 'ligou') {
        // Se levaram a moto dele, o crime é outro.
        this.procurado.denunciar(m.solta.livre() ? 'atropelo' : 'rouboMoto');
        this.d.avisar('O motoqueiro ligou para a polícia! Fuja!');
      } else if (evento === 'remontou') {
        const { posicao } = m.solta.moto;
        const pose = { x: posicao.x, z: posicao.z, angulo: posicao.angulo };
        if (m.policial) {
          this.porPerseguidor(pose, 'patrulha', 0);
          some = true;
        } else some ||= this.trafego.inserir(pose, 'moto', m.solta.cor, 0, m.camisa) !== null;
        if (some) m.solta.recolher();
      }
      if (!some) continue;
      m.remover();
      this.motoqueiros.splice(this.motoqueiros.indexOf(m), 1);
    }
  }

  /** Com 3 estrelas ou mais, a polícia fecha ruas no caminho de quem foge. */
  private passoBloqueios(j: Jogador, dt: number): void {
    const { nivel } = this.procurado;
    this.proximoBloqueio -= dt;
    for (const b of [...this.bloqueios]) {
      const d = Math.hypot(b.lugar.x - j.x, b.lugar.z - j.z);
      b.passo(dt, j, j.modo === 'carro' ? 1.9 : 0.9);
      const fora = d > BLOQUEIO.sumir || (d > 70 && (nivel === 0 || b.idade > BLOQUEIO.duracao));
      if (!fora) continue;
      b.remover();
      this.bloqueios.splice(this.bloqueios.indexOf(b), 1);
      this.proximoBloqueio = BLOQUEIO.intervalo;
    }
    if (this.proximoBloqueio > 0 || this.noMorro(j) || this.bloqueios.length >= (P.bloqueios[nivel] ?? 0)) return;
    this.proximoBloqueio = 1.5;
    const lugar = lugarDoBloqueio(j, [...this.bloqueios, ...this.blitzes].map((b) => b.lugar), this.solidos);
    if (!lugar) return;
    // Procura um trecho sem carro estacionado no meio do caminho.
    const s = Math.sin(lugar.angulo);
    const k = Math.cos(lugar.angulo);
    const desvio = [0, 5, -5, 10, -10].find((a) =>
      this.vagas.every((v) => Math.hypot(v.x - lugar.x - s * a, v.z - lugar.z - k * a) > 8.5));
    if (desvio === undefined) return;
    lugar.x += s * desvio;
    lugar.z += k * desvio;
    for (const u of [...this.trafego.unidades]) if (Math.hypot(u.atual.x - lugar.x, u.atual.z - lugar.z) < 14) this.tirarDoTransito(u);
    const corpos = Bloqueio.posicoes(lugar).map((p) => this.criarCorpo(p, false, TIPO_VIATURA, true));
    this.bloqueios.push(new Bloqueio(this.d.mundo, this.d.cena, this.d.prepararMateriais, lugar, corpos, this.reserva));
  }

  /** Monta e desmonta as blitzes, e vê quem para e quem passa direto. */
  private passoBlitz(j: Jogador, dt: number): void {
    const { nivel } = this.procurado;
    for (const r of this.rodizio) {
      r.t += dt;
      const onde = lugarDaBlitz(r.lugar);
      if (r.t > BLITZ.muda && Math.hypot(onde.x - j.x, onde.z - j.z) > BLITZ.some) {
        const livres = BLITZ.lugares.map((_, i) => i).filter((i) => this.rodizio.every((o) => o.lugar !== i));
        r.lugar = livres[Math.floor(Math.random() * livres.length)] ?? r.lugar;
        r.t = 0;
      }
    }
    for (const b of [...this.blitzes]) {
      if (Math.hypot(b.lugar.x - j.x, b.lugar.z - j.z) < BLITZ.some) continue;
      b.remover();
      this.blitzes.splice(this.blitzes.indexOf(b), 1);
    }
    for (const r of this.rodizio) {
      const lugar = lugarDaBlitz(r.lugar);
      const d = Math.hypot(lugar.x - j.x, lugar.z - j.z);
      // Com a polícia atrás dele ninguém monta blitz; e ela nunca aparece do nada, na cara do jogador.
      if (d > BLITZ.monta || (d < 70 && this.relogio > 5) || nivel > 0 || this.blitzes.some((b) => Math.hypot(b.lugar.x - lugar.x, b.lugar.z - lugar.z) < 40)) continue;
      const [s, k] = [Math.sin(lugar.angulo), Math.cos(lugar.angulo)];
      const desvio = [0, 4, -4, 8, -8, 12, -12].find((a) => this.vagas.every((v) => Math.hypot(v.x - lugar.x - s * a, v.z - lugar.z - k * a) > 14));
      if (desvio === undefined) {
        r.lugar = (r.lugar + 1) % BLITZ.lugares.length;
        continue;
      }
      lugar.x += s * desvio;
      lugar.z += k * desvio;
      const corpos = Blitz.posicoes(lugar).map((p) => this.criarCorpo(p, false, TIPO_VIATURA, true));
      this.blitzes.push(new Blitz(this.d.mundo, this.d.cena, this.d.prepararMateriais, lugar, corpos, this.reserva));
    }
    const eu = { ...j, larg: j.modo === 'carro' ? j.ficha?.larg ?? 1.8 : 0.7 };
    for (const b of this.blitzes) {
      const evento = b.passo(dt, eu, nivel > 0);
      if (evento === 'mandou') this.d.avisar('Blitz! Pare ao lado do guarda');
      else if (evento === 'parou') this.revistando = b;
      else if (evento === 'revistar') this.aoRevistar(POLICIAIS_DA_BLITZ[this.blitzes.indexOf(b) % POLICIAIS_DA_BLITZ.length]!);
      else if (evento === 'fugiu') {
        this.procurado.denunciar('furouBlitz');
        this.d.avisar('Você furou a blitz! Estão atrás de você');
        for (const pose of b.partir()) this.porPerseguidor(pose, 'viatura', 4);
      }
    }
  }

  /** Está parado, sendo revistado. */
  get naRevista(): boolean {
    return this.revistando !== null;
  }

  liberarBlitz(): void {
    this.revistando?.liberar();
    this.revistando = null;
  }

  private passoHelicoptero(j: Jogador, dt: number): void {
    const chamado = this.procurado.nivel > HELICOPTERO.acimaDe;
    if (chamado && !this.heli) {
      this.heli = new Helicoptero(this.d.cena, this.d.prepararMateriais, j, Math.random() * Math.PI * 2);
      this.d.avisar('Helicóptero na área! Procure um teto ou a copa das árvores');
    }
    if (!this.heli) return;
    const { voo } = this.heli;
    voo.indo = !chamado;
    if (voo.passo(dt, j, this.heliVe(j))) return;
    this.heli.remover();
    this.heli = null;
  }

  private debaixoDeArvore(x: number, z: number): boolean {
    return this.d.planta.quadras.some((q) => Math.abs(q.x - x) < C.passo * 0.7 && Math.abs(q.z - z) < C.passo * 0.7
      && q.arvores.some((a) => Math.hypot(a.x - x, a.z - z) < HELICOPTERO.copa && !this.solidos.caiu(chaveDe(a.x, a.z))));
  }

  /** Nada entre ele e o jogador: teto e marquise escondem. */
  private heliVe(j: Jogador): boolean {
    const voo = this.heli?.voo;
    if (!voo || this.noMorro(j) || voo.longeDe(j) > HELICOPTERO.visao) return false;
    const y = this.alturaChao(j.x, j.z) + 1;
    const d = { x: voo.x - j.x, y: HELICOPTERO.altura, z: voo.z - j.z };
    const n = Math.hypot(d.x, d.y, d.z);
    if (this.debaixoDeArvore(j.x, j.z)) return false;
    return this.d.mundo.castRay(new RAPIER.Ray({ x: j.x, y, z: j.z }, { x: d.x / n, y: d.y / n, z: d.z / n }), n, true, undefined, SO_CENARIO) === null;
  }

  /** Perseguição acabou: volta ao trânsito, ou some se estiver longe. */
  private dispensar(e: EmPerseguicao, j: Jogador, dt: number, lista: readonly Perseguidor[]): void {
    e.sobrando += dt;
    const a = e.p.atual;
    const longe = Math.hypot(a.x - j.x, a.z - j.z) > 60;
    const voltou =
      e.sobrando > 1.5 && Math.floor(e.sobrando) !== Math.floor(e.sobrando - dt) &&
      this.trafego.inserir({ ...a }, e.classe as Classe, '#f1f1ec', e.classe === 'viatura' ? TIPO_VIATURA : 0);
    const dano = this.danos.get(e);
    if (voltou && dano) this.danos.set(voltou, dano);
    if (voltou || longe) {
      this.d.mundo.removeRigidBody(e.corpo);
      this.perseguidores.splice(this.perseguidores.indexOf(e), 1);
      return;
    }
    // Enquanto não cabe, segue devagar para a rua.
    const rua = projetarNaRua(a);
    e.p.passo(dt, { x: rua.x + Math.sin(a.angulo) * 8, z: rua.z + Math.cos(a.angulo) * 8, v: 0 }, 1, this.solidos, lista);
  }

  private distanciaPolicia(j: Jogador): number {
    return Math.min(
      Infinity, ...this.perseguidores.map(({ p }) => Math.hypot(p.atual.x - j.x, p.atual.z - j.z)),
      ...this.bloqueios.flatMap((b) => b.viaturas).map((v) => Math.hypot(v.x - j.x, v.z - j.z)),
    );
  }

  private reagirPolicia(j: Jogador, dt: number): EventoPolicia | null {
    this.proximaVisao -= dt;
    if (this.proximaVisao <= 0) {
      this.proximaVisao = 0.1;
      const alerta = this.procurado.nivel > 0;
      this.visto = !this.noMorro(j) && (
        // Quem está no bloqueio olha para os dois lados da rua.
        this.heliVe(j) ||
        // A blitz só repara em quem já é procurado: quem chega sem capacete leva a multa na revista.
        (alerta && this.blitzes.some((b) => b.viaturas.length > 0 && Math.hypot(b.lugar.x - j.x, b.lugar.z - j.z) < P.visao && this.solidos.linhaLivre(b.lugar.x, b.lugar.z, j.x, j.z, true))) ||
        this.bloqueios.some((b) => Math.hypot(b.lugar.x - j.x, b.lugar.z - j.z) < P.visao && this.solidos.linhaLivre(b.lugar.x, b.lugar.z, j.x, j.z, true)) ||
        this.perseguidores.some(({ p }) => enxerga(p.atual, j, this.solidos, alerta)) ||
        this.trafego.unidades.some((u) => u.ehPolicia && enxerga(u.atual, j, this.solidos, alerta)));
    }
    const evento = this.procurado.passo(
      { visto: this.visto, semCapacete: j.semCapacete && !this.blitzes.some((b) => b.abordagem.fase === 'mandando' || b.abordagem.fase === 'revista'), distancia: this.noMorro(j) ? Infinity : this.distanciaPolicia(j) - (j.modo === 'carro' ? P.folgaCarro : 0), velocidade: j.velocidade }, dt,
    );
    if (evento?.tipo === 'notou') this.d.avisar('A polícia viu você sem capacete!');
    if (evento?.tipo === 'subiu') this.d.avisar('A fuga chamou mais polícia!');
    if (evento?.tipo === 'despistou') this.d.avisar('Você despistou a polícia');
    return evento;
  }
}
