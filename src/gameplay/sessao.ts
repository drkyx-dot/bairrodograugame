import RAPIER from '@dimforge/rapier3d-compat';
import type { Object3D } from 'three';
import { APOIO, GRAU, LOOP, MOTO as M, PERSONAGEM as P, QUEDA, type FichaMoto } from '../config/ajustes';
import { CIDADE } from '../config/cidade';
import {
  CONSERTO, DANO_MOTO, PECA_VOA, PECAS_CARRO, PECAS_MOTO, REGIOES_DO_CARRO, REGIOES_DA_MOTO, TOMBO,
} from '../config/dano';
import { BLITZ, ITENS, PECA_SEM_NOTA } from '../config/blitz';
import { REAIS_POR_PONTO } from '../config/economia';
import { ESCORREGAR } from '../config/escorregar';
import type { PersonagemMissao } from '../config/missoes';
import { ATROPELO, CASSETETE, RENDICAO, type TipoCrime } from '../config/policia';
import { CASA, DESMANCHE, LOCAIS } from '../config/locais';
import { TOQUE } from '../config/toque';
import { CARRO as K, FINA } from '../config/vida';
import type { Audio } from '../core/audio';
import { SEM_LEVES } from '../core/fisica';
import { misturar, suavizar } from '../core/matematica';
import { porToque, tecla } from '../core/teclas';
import type { AlvoMoto, CameraTerceiraPessoa } from '../player/camera';
import type { ModeloPersonagem, PassoDeDanca } from '../player/modelo';
import { DANCAR } from '../config/dancas';
import { EFEITO_EQUIPAMENTO } from '../config/equipamentos';
import { moradiaDe, type IdMoradia } from '../config/moradias';
import { motoDaLoja, protecaoDe, temBau } from './garagem';
import type { ComandoAPe } from '../player/movimento';
import type { Personagem, Ponto, Pose } from '../player/personagem';
import { segundos, type DadosPainel } from '../ui/painel';
import type { Carro } from '../vehicles/carro';
import { FORMA_LIVRE, lugarParaLevantar } from '../vehicles/levantar';
import type { ModeloMoto } from '../vehicles/modelo-moto';
import type { EventoMoto, Moto } from '../vehicles/moto';
import { SEM_COMANDO, type ComandoMoto } from '../vehicles/pilotar';
import { Ragdoll, vooDaBatida, type BateEmCarros } from '../vehicles/ragdoll';
import { dentroDoLocal, doLocal, motoEm, type Local, type UsoDaCasa } from '../world/cidade-dados';
import type { Soltos } from '../world/soltos';
import type { Batedor } from '../world/soltos-dados';
import type { Movel } from '../world/vida-tipos';
import type { Carreira } from './carreira';
import {
  bater, cabeBasico, consertarBasico, consertarTudo, desgasteDaMoto, estadoGeral, orcamento, precisaOficina, semDano, somar, temDano,
  type Batida, type Dano,
} from './dano';
import type { Corridas, EventoCorrida } from './corridas';
import type { Entregas } from './entregas';
import type { ResultadoGolpe } from './golpes';
import type { Cena } from './efeitos';
import { frenteNoAr, manobras } from './grau';
import type { Missoes } from './missoes';
import type { Favor } from './morro';
import { FAVOR, MORRO } from '../config/morro';
import { fazerBoletim, type Boletim } from './procurado';
import type { Prova } from './prova';
import { Radares, totalDasMultas, type Multa, type Radar } from './radares';
import { Escorregao } from './escorregar';
import { Qg, relogio } from './qg';
import { NOME_DA_BLITZ, revistar, type Revista } from './revista';
import type { MotoSolta } from './motoqueiro';
import type { Jogador, Pegavel, Vida } from './vida';

export type Modo = 'pe' | 'moto' | 'queda' | 'carro';

interface MotoNaRua {
  moto: Moto;
  modelo: ModeloMoto;
  roubada: boolean;
  policial?: boolean;
  /** A do jogador aponta para o dano guardado na garagem. */
  dano: Dano;
  /** Caiu de alguém e ainda não foi pega pelo jogador. */
  deOutro?: boolean;
}

const maiuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const reais = (n: number): string => `R$ ${Math.floor(n).toLocaleString('pt-BR')}`;

/** Tudo o que o jogador pediu neste passo. */
export interface Comandos {
  aPe: ComandoAPe;
  moto: ComandoMoto;
  entrar: boolean;
  chamarMoto: boolean;
  buzina?: boolean;
  capacete: boolean;
  dancar?: boolean;
}

export interface Pecas {
  mundo: RAPIER.World;
  /** Liga a colisão das casas perto de quem se move. */
  casasDePerto?: { atualizar(x: number, z: number): void } | null;
  cena: Object3D;
  /** As motos guardadas em casa que estão à mostra. */
  garagem?: { perto(eu: { x: number; z: number }): { id: string; distancia: number } | null } | null;
  personagem: Personagem;
  moto: Moto;
  modeloPersonagem: ModeloPersonagem;
  modeloMoto: ModeloMoto;
  camera: CameraTerceiraPessoa;
  audio: Pick<Audio, 'pancada' | 'buzina'>;
  avisar: (texto: string) => void;
  /** Trânsito e polícia. Na pista de testes não há. */
  vida: Vida | null;
  /** Árvores, objetos e peças que se movem pela física. */
  soltos?: Soltos | null;
  /** Sem planta (pista de testes), não há entregas. */
  entregas: Entregas | null;
  corridas?: Corridas | null;
  missoes?: Missoes | null;
  /** Prova da CNH, no pátio da autoescola. */
  prova?: Prova | null;
  /** Hora do relógio do jogo, para escrever nas multas. */
  /** Favor pedido pelo pessoal do morro, e onde ele acorda se levar a pior lá. */
  favor?: Favor | null;
  hospital?: Pose | null;
  hora?: () => string;
  carreira: Carreira;
  locais: readonly Local[];
  /** Cria a moto que acabou de ser roubada, já na cena. */
  criarMoto: (pose: Pose, cor: string, policial: boolean) => { moto: Moto; modelo: ModeloMoto };
  /** Para onde a moto vai quando o jogador aperta R em cima dela. Sem isto, volta ao início. */
  lugarDeResgate?: (pose: Pose) => Pose;
}

/** Diferença de altura até a moto em que ainda dá para subir nela (m). */
const ALCANCE_SUBIR = 1;
/** O trânsito e a polícia só mexem nas coisas soltas a esta distância do jogador (m). */
const ALCANCE_DAS_COISAS = 70;
const SEM_ROTACAO = { x: 0, y: 0, z: 0, w: 1 };

/** Controla quem o jogador é agora: a pé, na moto ou caindo dela. */
export class Sessao {
  modo: Modo = 'pe';
  capacete = true;
  carro: Carro | null = null;
  /** Chamado quando o jogador usa o telefone do QG. */
  aoTelefonar: () => void = () => undefined;
  /** Chamado quando ele abre a oficina. */
  aoAbrirOficina: () => void = () => undefined;
  /** Chamado quando ele usa a cama ou o guarda-roupa de casa. */
  aoUsarCasa: (uso: UsoDaCasa) => void = () => undefined;
  /** Chamado quando ele apaga no morro e quando acorda no hospital. */
  aoApagar: () => void = () => undefined;
  aoAcordar: () => void = () => undefined;
  /** Chamado na placa de uma casa em que ele não mora. */
  aoVerCasa: (id: IdMoradia) => void = () => undefined;
  /** Chamado quando ele escolhe uma moto guardada na garagem. */
  aoTrocarNaGaragem: (id: string) => void = () => undefined;
  /** Chamado quando ele pede para escolher uma dança. */
  aoEscolherDanca: () => void = () => undefined;
  /** Batida da música do baile, se ele está perto dela. */
  batida: () => number | null = () => null;
  private danca: { passo: PassoDeDanca; t: number } | null = null;
  /** Chamado quando ele é preso, já com tudo resolvido: falta só mostrar. */
  aoPrender: (b: Boletim) => void = () => undefined;
  /** Chamado quando a polícia alcança e ele se rende, antes de ir para a delegacia. */
  aoRender: () => void = () => undefined;
  /** Chamado quando o guarda da blitz começa a conversa. `acabou` libera o jogador com o resultado da revista. */
  aoRevista: (quem: PersonagemMissao, falas: readonly string[], acabou: () => void) => void = (_q, _f, acabou) => acabou();
  /** Chamado quando ele começa a destravar um veículo parado. `acabou` recebe o resultado, ou null se ele desistiu. */
  aoDestravar: (tipo: 'moto' | 'carro', comMixa: boolean, acabou: (r: 'abriu' | 'alarme' | null) => void) => void = () => undefined;
  /** Quanto o chão está molhado, de 0 a 1: muda junto com a aderência. */
  molhado = 0;
  private readonly escorregao = new Escorregao();
  /** O guarda já está conversando com ele. */
  private conversando = false;
  /** Chamado quando um radar fotografa o jogador. */
  aoRadar: (r: Radar, m: Multa) => void = () => undefined;
  /** Chamado quando ele passa na prova da CNH. */
  aoAprovar: () => void = () => undefined;
  /** Chamado quando um passageiro sobe, chega ou desiste. */
  aoCorrida: (e: EventoCorrida) => void = () => undefined;
  /** Chamado em batidas e tombos, com o lugar e a força (0 a 1). */
  aoBater: (onde: Ponto, forca: number) => void = () => undefined;
  readonly qg = new Qg(Math.random);
  /** Queda provocada por ter batido em alguém, para tratar no próprio passo. */
  private batidaForte = 0;
  /** A moto do jogador é sempre a primeira; as outras foram roubadas. */
  readonly motos: MotoNaRua[];
  ativa: MotoNaRua;
  private gasCarro = 0;
  private readonly finas = new Map<number, number>();
  private readonly batedor: Batedor = { x: 0, y: 0, z: 0, angulo: 0, velocidade: 0, larg: 0, comp: 0, tipo: 'moto' };
  private ragdoll: Ragdoll | null = null;
  private tempoQueda = 0;
  /** Velocidade de quem foi atropelado: vale no lugar do voo normal. */
  private jogado: Ponto | null = null;
  private levantando: { lugar: Pose; de: Ponto; t: number } | null = null;
  private readonly radares: Radares | null;
  /** Empurrão do cassetete, para tratar no próprio passo. */
  private cassetada: { x: number; z: number } | null = null;
  /** Ajoelhado, antes de ir para a delegacia. `t` vai de 0 a 1. */
  /** Segundos desde que apagou no morro. */
  private apagado: number | null = null;
  private rendicao: { lugar: Pose; t: number; nivel: number; crimes: readonly TipoCrime[]; levou: 'carro' | 'moto' | null; carro: Carro | null; patio: boolean } | null = null;
  private comando: ComandoMoto = SEM_COMANDO;
  /** O que o jogador pediu por último, em qualquer veículo. */
  private pedido: ComandoMoto = SEM_COMANDO;
  private emPe = 0;
  /** Animações sobre a moto: pé no chão ao parar, corpo indo e vindo com a aceleração, e subir nela. */
  private pe = 0;
  private corpo = 0;
  private velAntes = 0;
  /** Já usou a oficina e ainda não saiu de perto dela. */
  private saiuDaOficina = false;
  private subindo: { t: number; lado: number } | null = null;
  private maoSolta = 0;

  constructor(private readonly p: Pecas) {
    const { progresso } = p.carreira;
    this.ativa = { moto: p.moto, modelo: p.modeloMoto, roubada: false, dano: progresso.garagem[progresso.moto]?.dano ?? semDano() };
    p.modeloMoto.ensaiarBatida();
    this.vestirDano(this.ativa);
    this.motos = [this.ativa];
    this.radares = p.vida ? new Radares() : null;
    if (p.vida) {
      p.vida.aoRevistar = (quem) => this.revista(quem);
      p.vida.aoBaterComCassetete = (dir) => (this.cassetada = dir);
      p.vida.soltarMoto = (pose, cor, policial) => this.soltarMoto(pose, cor, policial);
      p.vida.aoSoltarPeca = ({ malha, tamanho, posicao, angulo, velocidade, forca, fora }) => {
        const rotacao = { x: 0, y: Math.sin(angulo / 2), z: 0, w: Math.cos(angulo / 2) };
        this.voarPeca(malha, tamanho, { posicao, rotacao }, velocidade, fora, forca);
      };
      p.vida.aoDerrubar = (forca) => (this.batidaForte = Math.max(this.batidaForte, forca));
    }
  }

  get dinheiro(): number {
    return this.p.carreira.dinheiro;
  }

  set dinheiro(valor: number) {
    this.p.carreira.dinheiro = valor;
  }

  get entregas(): Entregas | null {
    return this.p.entregas;
  }

  /** Troca o desenho e a ficha da moto do jogador (oficina). `dano` é o guardado com ela na garagem. */
  trocarMoto(ficha: FichaMoto, modelo: ModeloMoto, dano: Dano = semDano()): void {
    const minha = this.motos[0]!;
    const montado = this.modo === 'moto' && this.ativa === minha;
    this.p.cena.add(modelo.raiz);
    if (montado) modelo.assento.add(this.p.modeloPersonagem.raiz);
    this.p.cena.remove(minha.modelo.raiz);
    minha.modelo.descartar();
    minha.modelo = modelo;
    minha.moto.ficha = ficha;
    minha.dano = dano;
    this.vestirDano(minha);
  }

  /** Põe a moto do jogador na plataforma da oficina e ele ao lado, se estiver a pé. */
  exporMoto(): void {
    const local = this.p.locais.find((l) => l.tipo === 'oficina');
    if (!local) return;
    this.motos[0]!.moto.colocar({ ...local.ponto, y: CIDADE.calcada, angulo: local.giro });
    if (this.modo !== 'pe') return;
    this.p.personagem.teleportar({ ...doLocal(local, 1.6, 1.4), y: CIDADE.calcada, angulo: local.giro + Math.PI });
  }

  /** Fica de frente para o espelho do guarda-roupa. */
  irAoEspelho(): void {
    const { casa } = this;
    if (!casa || this.modo !== 'pe') return;
    this.p.personagem.teleportar({ ...doLocal(casa.lar!, CASA.provador.x, CASA.provador.z), y: CIDADE.calcada, angulo: casa.giro });
  }

  /** Jogo novo: larga o que estiver fazendo e acorda em casa, com a moto na porta. */
  voltarParaCasa(inicio: Pose, moto: Pose): void {
    if (this.modo === 'carro' || (this.modo === 'moto' && this.ativa.roubada)) this.perderVeiculo();
    this.ragdoll?.remover();
    this.ragdoll = null;
    this.levantando = this.rendicao = null;
    this.apagado = null;
    this.p.vida?.bonde?.amizade.esquecer();
    this.conversando = false;
    this.p.vida?.liberarBlitz();
    this.p.prova?.parar();
    this.capacete = true;
    this.p.vida?.encerrarPerseguicao();
    this.descer(inicio);
    this.ativa = this.motos[0]!;
    if (this.ativa.moto.caida) this.ativa.moto.erguer();
    this.ativa.moto.colocar(moto);
  }

  /** A casa em que ele mora agora. */
  private get casa(): Local | undefined {
    return this.p.locais.find((l) => l.lar?.id === this.p.carreira.progresso.casa);
  }

  /** O que de casa está mais perto de quem está a pé: a moto em uso ganha se estiver mais perto. */
  private maisPertoQueAMoto(distancia: number): boolean {
    const moto = this.motoPerto();
    if (!moto) return true;
    const [a, b] = [this.p.personagem.posicao, moto.moto.posicao];
    return distancia < Math.hypot(a.x - b.x, a.z - b.z);
  }

  /** Placa de uma casa em que ele não mora. */
  private placaDeCasa(): IdMoradia | null {
    if (this.modo !== 'pe') return null;
    const { x, z } = this.p.personagem.posicao;
    for (const { lar, ponto } of this.p.locais) {
      if (!lar || lar.id === this.p.carreira.progresso.casa) continue;
      const d = Math.hypot(ponto.x - x, ponto.z - z);
      if (d < LOCAIS.alcance && this.maisPertoQueAMoto(d)) return lar.id;
    }
    return null;
  }

  private motoGuardada(): string | null {
    if (this.modo !== 'pe') return null;
    const perto = this.p.garagem?.perto(this.p.personagem.posicao);
    return perto && this.maisPertoQueAMoto(perto.distancia) ? perto.id : null;
  }

  /** Começa uma dança; qualquer movimento para. */
  dancar(passo: PassoDeDanca): void {
    const { estado } = this.p.personagem;
    if (this.modo !== 'pe' || !estado.noChao) return;
    estado.querAgachar = false;
    this.danca = { passo, t: 0 };
  }

  get dancando(): PassoDeDanca | null {
    return this.danca?.passo ?? null;
  }

  private passoDanca(c: Comandos, dt: number): void {
    if (c.dancar && this.modo === 'pe' && this.p.personagem.estado.noChao) this.aoEscolherDanca();
    if (!this.danca) return;
    this.danca.t += dt;
    const { aPe } = c;
    if (this.modo === 'pe' && !aPe.x && !aPe.y && !aPe.pular && !aPe.agachar && this.p.personagem.estado.noChao) return;
    this.danca = null;
    if (this.modo === 'pe') this.p.modeloPersonagem.reiniciarPose();
  }

  /** Cama ou guarda-roupa ao alcance. Se a moto estiver mais perto, a tecla é dela. */
  private usoDaCasa(): UsoDaCasa | null {
    if (this.modo !== 'pe') return null;
    const { x, z } = this.p.personagem.posicao;
    const longe = (p: { x: number; z: number }): number => Math.hypot(p.x - x, p.z - z);
    const uso = this.casa?.usos?.find((u) => longe(u) < CASA.alcance);
    if (!uso) return null;
    const moto = this.motoPerto();
    return moto && longe(moto.moto.posicao) < longe(uso) ? null : uso.id;
  }

  /** A prisão em câmera lenta: onde ele se ajoelhou e quanto já passou (0 a 1). Null fora dela. */
  get rendendo(): { lugar: Pose; t: number } | null {
    return this.rendicao;
  }

  /** Levou a pior no morro: de 0 a 1, quanto a tela já escureceu. Null com ele de pé. */
  get apagando(): number | null {
    return this.apagado === null ? null : Math.min(1, this.apagado / MORRO.escurece);
  }

  /** Velocidade do tempo: menor que 1 durante a rendição. */
  get ritmo(): number {
    return this.rendicao ? RENDICAO.lentidao : 1;
  }

  /** Quanto o chão agarra agora: 1 no seco. Quem muda é a chuva. */
  aderencia = 1;

  /** Um passo da física, incluindo o do mundo. */
  passo(pedidos: Comandos, dt: number): void {
    // Parado na blitz, ele espera o guarda terminar.
    const c: Comandos = this.p.vida?.naRevista
      ? { ...pedidos, moto: { ...SEM_COMANDO, freioTraseiro: 1 }, entrar: false, chamarMoto: false, capacete: false }
      : pedidos;
    const { mundo, personagem } = this.p;
    this.qg.passo(dt);
    if (c.entrar) this.alternarVeiculo();
    if (c.chamarMoto) this.chamarMoto();
    if (c.buzina) this.buzinar();
    // Reposicionamentos feitos acima precisam valer já neste passo.
    mundo.propagateModifiedBodyPositionsToColliders();

    if (c.capacete) this.alternarCapacete();
    this.passoDanca(c, dt);

    this.ativa.moto.aderencia = this.aderencia;
    if (this.carro) this.carro.aderencia = this.aderencia;
    const antes = this.jogador();
    this.comando = this.modo === 'moto' ? c.moto : SEM_COMANDO;
    this.pedido = c.moto;
    this.gasCarro = this.modo === 'carro' ? c.moto.gas : 0;
    const sobraDoCarro = this.baterNasCoisas(dt);
    for (const m of [...this.motos]) {
      m.moto.peso = m === this.ativa && this.modo === 'moto' ? 1 : 0;
      if (m === this.ativa) {
        const { grau } = m.moto;
        this.p.carreira.noGrau(grau.th, grau.emPe, dt);
        this.reagir(m.moto.passo(this.comando, dt));
        this.passoEscorregao(dt);
      }
      else m.moto.passo(SEM_COMANDO, dt);
    }
    if (this.modo === 'pe') personagem.passo(c.aPe, dt);
    this.carro?.passo(
      { gas: c.moto.gas, freio: c.moto.freio, freioMao: Math.max(c.moto.puxar, c.moto.freioTraseiro), volante: c.moto.guidao }, dt,
    );
    if (sobraDoCarro < 1) this.carro?.perderVelocidade(sobraDoCarro);
    const { vida } = this.p;
    const evento = vida?.passo(this.jogador(), this.parados(), dt, antes);
    this.sentirAtropelo();
    this.serAtropelado(dt);
    this.levarCassetada();
    const aqui = this.jogador();
    this.p.casasDePerto?.atualizar(aqui.x, aqui.z);
    mundo.step();
    this.p.soltos?.registrar(dt, aqui);
    this.ragdoll?.registrar();
    for (const m of this.motos) m.moto.registrar();
    if (this.carro) this.sentirBatida(this.carro.registrar(), this.carro);
    vida?.registrar(this.jogador());
    if (vida?.doMorro === 'apagou') this.apagar();
    if (evento?.tipo === 'preso') this.render(evento.nivel, evento.crimes);
    if (evento?.tipo === 'despistou') this.p.carreira.contar('fugas');
    this.passoProva(dt);
    this.passoRadares(dt);
    this.passoEntrega(dt);
    this.passoFavor(dt);
    this.passoCorrida(dt);
    this.p.missoes?.passo(dt, { ...this.jogador(), modo: this.modo });
    this.contarFinas(dt);
    this.limparMotos();

    if (this.modo === 'queda') this.passoQueda(dt);
  }

  /**
   * Antes de cada um andar, vê o que vai ser atingido: árvores, postes, lixeiras, cadeiras... O que quebra ou voa sai do
   * caminho já neste passo. Devolve que parte da velocidade sobra para o carro do jogador.
   */
  private baterNasCoisas(dt: number): number {
    const { soltos, vida, personagem } = this.p;
    if (!soltos) return 1;
    soltos.comecarPasso();
    let sobra = 1;
    if (this.modo === 'carro' && this.carro) {
      const r = soltos.bater(this.batedorDoCarro(this.carro), dt);
      sobra = r.sobra;
      // Tronco já conta como batida do carro, com tremor e barulho.
      if (r.forca > 0 && r.forca < 1) this.barulhoDeCoisa(r.forca);
    } else if (this.modo === 'moto') {
      const { moto } = this.ativa;
      const { x, y, z, angulo } = moto.posicao;
      Object.assign(this.batedor, { x, y, z, angulo, velocidade: moto.velocidade, larg: 0.6, comp: 2, tipo: 'moto' });
      const r = soltos.bater(this.batedor, dt);
      if (r.forca > 0) {
        this.barulhoDeCoisa(r.forca);
        if (r.derruba) this.reagir(moto.derrubar());
        else moto.esbarrar(1 - r.sobra);
      }
    } else if (this.modo === 'pe') {
      const { x, y, z, angulo } = personagem.posicao;
      Object.assign(this.batedor, { x, y, z, angulo, velocidade: personagem.velReal, larg: 0.5, comp: 0.5, tipo: 'pe' });
      soltos.bater(this.batedor, dt);
    }
    if (!vida) return sobra;
    for (const c of vida.largados) if (Math.abs(c.velocidade) > 0.3) {
      const r = soltos.bater(this.batedorDoCarro(c), dt);
      if (r.sobra < 1) c.perderVelocidade(r.sobra);
    }
    vida.passando(this.jogador(), ALCANCE_DAS_COISAS, (b) => soltos.bater(b, dt, true));
    return sobra;
  }

  private batedorDoCarro(c: Carro): Batedor {
    const { x, y, z, angulo } = c.posicao;
    return Object.assign(this.batedor, { x, y, z, angulo, velocidade: c.velocidade, larg: c.ficha.larg, comp: c.ficha.comp, tipo: 'carro' });
  }

  private barulhoDeCoisa(forca: number): void {
    this.p.camera.tremer(forca * 0.35);
    this.p.audio.pancada(forca * 0.7);
  }

  private passoCorrida(dt: number): void {
    const e = this.p.corridas?.passo(dt, { ...this.jogador(), modo: this.modo });
    if (!e) return;
    const { avisar } = this.p;
    if (e.tipo === 'embarcou') avisar(`${e.quem.nome}: "${e.quem.fala}"`);
    else if (e.tipo === 'desistiu') avisar(`${e.quem.nome} preferiu ir a pé`);
    else {
      this.dinheiro += e.valor;
      avisar(`Corrida paga: +${reais(e.valor)}, nota ${e.nota.toLocaleString('pt-BR')}`);
    }
    this.aoCorrida(e);
  }

  private passoEntrega(dt: number): void {
    const { entregas, avisar, carreira } = this.p;
    const evento = entregas?.passo(dt, this.jogador());
    if (evento?.tipo === 'pegou') avisar('Pegou o pedido! Leve até o marcador');
    else if (evento?.tipo === 'atrasou') avisar('O pedido esfriou. Pegue outro');
    else if (evento?.tipo === 'entregou') {
      this.dinheiro += evento.valor;
      avisar(`Entregue! +${reais(evento.valor)}${evento.gorjeta > 0 ? ` (gorjeta de ${reais(evento.gorjeta)})` : ''}`);
      carreira.contar('entregas');
    }
  }

  private passoFavor(dt: number): void {
    const { favor, vida, avisar } = this.p;
    const amizade = vida?.bonde?.amizade;
    const e = amizade && favor?.passo(dt, this.jogador(), amizade.liberado);
    if (!e) return;
    if (e === 'pegou') avisar('Pegou! Agora leve para o pessoal do morro');
    else if (e === 'atrasou') avisar('Demorou demais: o favor foi para outra pessoa');
    else {
      this.dinheiro += FAVOR.paga;
      avisar(`Favor feito! Amizade +${MORRO.ganha.favor} e +${reais(FAVOR.paga)}`);
      amizade.ganhar(MORRO.ganha.favor);
    }
  }

  /** Entrou no morro sem amizade: cai, a tela escurece e ele acorda na frente do hospital. */
  private apagar(): void {
    const { personagem, camera, audio, modeloPersonagem: boneco, vida, hospital } = this.p;
    if (!hospital || this.modo === 'queda') return;
    if (this.modo === 'carro' && this.carro) {
      const { carro } = this;
      const { x, y, z, angulo } = carro.posicao;
      this.descer(this.lugarLivre({ x, y, z, angulo }, carro.ficha.larg / 2 + 0.7) ?? { x, y, z, angulo });
      this.carro = null;
      vida?.largarCarro(carro);
    }
    const naMoto = this.modo === 'moto';
    const { moto } = this.ativa;
    const p = naMoto ? moto.posicao : personagem.posicao;
    const [s, k] = [Math.sin(p.angulo), Math.cos(p.angulo)];
    const v = (naMoto ? moto.velocidade : personagem.velReal) * 0.5;
    const jogado = { x: s * v - s * 1.2, y: 0.8, z: k * v - k * 1.2 };
    if (naMoto) {
      moto.arremessar({ x: s * v, z: k * v });
      this.jogado = jogado;
      this.derrubar(false);
    } else {
      personagem.ligarColisao(false);
      // Saindo do carro, o boneco ainda está onde ele embarcou: vai para o lugar antes de cair.
      boneco.raiz.position.set(p.x, p.y, p.z);
      boneco.raiz.rotation.set(0, p.angulo, 0);
      this.ragdoll = new Ragdoll(this.p.mundo, boneco, jogado, { x: k, y: 0, z: -s }, 'depois');
      this.modo = 'queda';
      this.tempoQueda = 0;
    }
    this.subindo = null;
    camera.tremer(0.9);
    audio.pancada(0.7);
    this.apagado = 0;
    this.aoApagar();
  }

  private acordarNoHospital(): void {
    const { hospital, vida, missoes, avisar } = this.p;
    this.apagado = null;
    if (!hospital) return;
    this.ragdoll?.remover();
    this.ragdoll = null;
    this.levantando = null;
    vida?.encerrarPerseguicao();
    vida?.bonde?.vigia.parar();
    vida?.bonde?.amizade.esquecer();
    if (this.ativa.roubada) this.ativa = this.motos[0]!;
    this.descer(hospital);
    // A moto dele espera na rua, ao lado da calçada.
    const { moto } = this.motos[0]!;
    if (moto.caida) moto.erguer();
    moto.colocar({ x: hospital.x - 0.2, y: hospital.y, z: hospital.z - 3.6, angulo: hospital.angulo });
    missoes?.falhar('Você foi parar no hospital');
    this.aoAcordar();
    avisar('Você acordou na frente do hospital. No morro, só com amizade');
  }

  private passoProva(dt: number): void {
    const { prova, avisar, carreira } = this.p;
    if (!prova) return;
    const e = prova.passo(dt, { ...this.jogador(), grau: this.ativa.moto.grau.th, naMoto: this.modo === 'moto' });
    if (e?.tipo === 'falta') avisar(`${e.motivo}! Falta ${e.faltas}`);
    else if (e?.tipo === 'reprovado') avisar(`Reprovado! ${e.motivo}. Tente de novo no balcão`);
    else if (e?.tipo === 'aprovado') {
      carreira.progresso.cnh = true;
      carreira.mudou = true;
      avisar(e.faltas === 0 ? 'Aprovado sem nenhuma falta! CNH na mão' : 'Aprovado! CNH na mão');
      this.aoAprovar();
    }
  }

  private passoRadares(dt: number): void {
    const dirigindo = this.modo === 'moto' || this.modo === 'carro';
    const r = this.radares?.passo(dt, { ...this.jogador(), dirigindo }, this.p.hora?.() ?? '00:00');
    if (!r) return;
    this.p.carreira.multar(r.multa);
    this.aoRadar(r.radar, r.multa);
  }

  private passoQueda(dt: number): void {
    if (this.apagado !== null) {
      this.apagado += dt;
      if (this.apagado >= MORRO.acorda) this.acordarNoHospital();
      return;
    }
    if (this.rendicao) {
      this.rendicao.t = Math.min(1, this.rendicao.t + dt / (RENDICAO.duracao * RENDICAO.lentidao));
      if (this.rendicao.t >= 1) this.prender();
      return;
    }
    if (this.levantando) {
      this.levantando.t += dt / QUEDA.levantar;
      if (this.levantando.t < 1) return;
      const { lugar } = this.levantando;
      this.levantando = null;
      this.descer(lugar);
      return;
    }
    this.tempoQueda += dt;
    const parou = this.tempoQueda > QUEDA.duracaoMinima && (this.ragdoll?.medir().maisRapido ?? 0) < QUEDA.parou;
    if (parou || this.tempoQueda > QUEDA.duracao) this.comecarLevantar();
  }

  /** Posição de quem joga, esteja a pé ou em um veículo. */
  jogador(): Jogador {
    const { personagem } = this.p;
    if (this.modo === 'carro' && this.carro) {
      return { ...this.carro.posicao, velocidade: Math.abs(this.carro.velocidade), modo: 'carro', semCapacete: false, ficha: this.carro.ficha };
    }
    if (this.modo === 'pe') {
      return { ...personagem.posicao, velocidade: personagem.velReal, modo: 'pe', semCapacete: false };
    }
    const { moto } = this.ativa;
    if (this.rendicao) return { ...this.rendicao.lugar, velocidade: 0, modo: 'pe', semCapacete: false, caido: true };
    if (this.modo === 'queda') {
      // Caído, conta onde o corpo está. Com velocidade, para a polícia esperar ele levantar.
      const { x, z } = this.levantando?.lugar ?? this.ragdoll?.centro(1) ?? moto.posicao;
      return { x, z, angulo: moto.posicao.angulo, velocidade: 5, modo: 'pe', semCapacete: false, caido: true };
    }
    return { ...moto.posicao, velocidade: Math.abs(moto.velocidade), modo: 'moto', semCapacete: !this.capacete, grau: moto.grau.tempo };
  }

  /** Resultado da ligação feita no QG. */
  receberGolpe(r: ResultadoGolpe): void {
    if (r.tipo !== 'desligou') this.qg.ligou();
    if (r.tipo === 'sucesso') {
      this.dinheiro += r.valor;
      this.p.avisar(`${r.perfeito ? 'Golpe perfeito' : 'Caiu na conversa'}! +${reais(r.valor)}`);
      this.p.carreira.contar('golpes');
    } else if (r.tipo === 'denuncia') {
      this.p.vida?.procurado.denunciar('golpe');
      this.p.avisar(`${r.nome} chamou a polícia! Fuja!`);
    }
  }

  /** Desenha o estado interpolado e devolve o ponto que a câmera deve seguir. */
  desenhar(alfa: number, dt: number, animar: boolean): { foco: Ponto; alvoMoto: AlvoMoto | null } {
    const { personagem, modeloPersonagem: boneco } = this.p;
    const { moto } = this.ativa;
    for (const m of this.motos) m.modelo.atualizar(m.moto.interpolar(alfa));
    const poseMoto = moto.interpolar(alfa);

    if (this.modo === 'carro' && this.carro) {
      const pose = this.carro.interpolar(alfa);
      return { foco: pose, alvoMoto: { angulo: pose.angulo, velocidade: this.carro.velocidade, th: 0, carro: true } };
    }

    if (this.modo === 'pe') {
      const pose = personagem.interpolar(alfa);
      boneco.raiz.position.set(pose.x, pose.y, pose.z);
      boneco.raiz.rotation.set(0, pose.angulo, 0);
      const { agachado, noChao } = personagem.estado;
      boneco.agachar(agachado);
      if (this.danca) boneco.reiniciarPose();
      if (animar || this.danca) boneco.animar(this.danca ? 0 : personagem.velReal, noChao, animar ? dt : 0);
      if (this.danca) boneco.dancar(this.danca.passo, this.batida() ?? (this.danca.t * DANCAR.bpm) / 60);
      return { foco: agachado ? { ...pose, y: pose.y - P.cameraAgachado } : pose, alvoMoto: null };
    }
    if (this.rendicao) {
      const { lugar, t } = this.rendicao;
      boneco.raiz.position.set(lugar.x, lugar.y, lugar.z);
      boneco.raiz.rotation.set(0, lugar.angulo, 0);
      // Ajoelha na primeira parte; no resto, só espera.
      if (animar) boneco.render(Math.min(1, t / RENDICAO.ajoelha));
      return { foco: lugar, alvoMoto: null };
    }
    if (this.ragdoll) {
      this.ragdoll.aplicar(alfa);
      const centro = this.ragdoll.centro(alfa);
      return { foco: { x: centro.x, y: centro.y - 0.5, z: centro.z }, alvoMoto: null };
    }
    if (this.levantando) {
      const { lugar, de, t } = this.levantando;
      if (animar) boneco.levantar(Math.min(1, t + (alfa * LOOP.passo) / QUEDA.levantar));
      const k = Math.min(1, t * 1.5);
      return { foco: { x: misturar(de.x, lugar.x, k), y: misturar(de.y - 0.5, lugar.y, k), z: misturar(de.z, lugar.z, k) }, alvoMoto: null };
    }
    if (animar) {
      const k = suavizar(9, dt);
      this.emPe += ((moto.grau.emPe ? 1 : 0) - this.emPe) * k;
      this.maoSolta += ((this.comando.umaMao && poseMoto.th > GRAU.anguloPontua ? 1 : 0) - this.maoSolta) * k;
      this.animarCorpo(poseMoto.th, dt);
    }
    if (this.pe > 0.001) {
      // Parado, a moto descansa um pouco de lado, em cima do pé.
      poseMoto.rolagem -= this.pe * APOIO.inclinacao;
      this.ativa.modelo.atualizar(poseMoto);
    }
    const { apoios } = this.ativa.modelo;
    boneco.posarNaMoto({
      assento: apoios.assento,
      mao: (lado) => apoios.mao(lado, poseMoto.esterco),
      pe: (lado) => {
        const a = apoios.pedaleira(lado);
        const b = apoios.banco(lado);
        const t = this.emPe;
        if (lado > 0 && this.pe > 0) {
          // Pé esquerdo no chão. No meio do caminho ele passa por fora da pedaleira.
          // Ele fica no chão mesmo com a moto afundando nas molas.
          const [x, alto, z] = APOIO.pe;
          const y = alto + this.ativa.modelo.desceu;
          return [a[0] + (x - a[0]) * Math.sin(this.pe * Math.PI * 0.5), misturar(a[1], y, this.pe), misturar(a[2], z, this.pe)];
        }
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      },
      emPe: this.emPe,
      maoSolta: this.maoSolta,
      grau: poseMoto.th,
      esterco: poseMoto.esterco,
      curva: poseMoto.rolagem,
      corpo: this.corpo,
      baixo: this.pe * APOIO.descer,
    });
    this.animarSubida(animar ? dt : 0);
    return { foco: poseMoto, alvoMoto: { angulo: poseMoto.angulo, velocidade: moto.velocidade, th: poseMoto.th } };
  }

  private animarCorpo(th: number, dt: number): void {
    const { moto } = this.ativa;
    const parada = Math.abs(moto.velocidade) < APOIO.velocidade && moto.noChao && th < GRAU.anguloNoAr && this.comando.gas === 0;
    this.pe += ((parada && !this.subindo ? 1 : 0) - this.pe) * suavizar(parada ? 7 : 12, dt);
    if (dt > 0) {
      const aceleracao = (moto.velocidade - this.velAntes) / dt;
      this.velAntes = moto.velocidade;
      // Freando, o corpo vai para a frente; acelerando, para trás.
      const alvo = Math.max(-1, Math.min(1, -aceleracao / APOIO.aceleracao));
      this.corpo += (alvo - this.corpo) * suavizar(6, dt);
    }
  }

  /** Ao subir, ele passa a perna por cima e senta, em vez de aparecer sentado. */
  private animarSubida(dt: number): void {
    if (!this.subindo) return;
    const { raiz } = this.p.modeloPersonagem;
    this.subindo.t = Math.min(1, this.subindo.t + dt / APOIO.subir);
    const { t, lado } = this.subindo;
    const falta = 1 - t * t * (3 - 2 * t);
    raiz.position.set(lado * 0.55 * falta, Math.sin(t * Math.PI) * 0.16, -0.12 * falta);
    raiz.rotation.set(0, 0, lado * -0.25 * falta);
    if (t >= 1) this.subindo = null;
  }

  /** O que está acontecendo com o jogador, para partículas e sons. */
  cena(): Cena {
    const { gas, freio, freioTraseiro, puxar, guidao } = this.pedido;
    const { moto } = this.ativa;
    const base = { modo: this.modo, gas, freio, freioTraseiro, guidao, th: 0, ladeira: 0, noChao: true, aceleracao: 0, caida: moto.caida ? moto.posicao : null };
    if (this.modo === 'carro' && this.carro) {
      return { ...base, ...this.carro.posicao, velocidade: this.carro.velocidade, freioTraseiro: Math.max(puxar, freioTraseiro) };
    }
    if (this.modo === 'moto') {
      const { x, y, z, angulo, ladeira } = moto.posicao;
      return {
        ...base, x, y, z, angulo, ladeira, velocidade: moto.velocidade, noChao: moto.noChao, th: moto.grau.th,
        guidao: frenteNoAr(moto.grau) ? 0 : moto.guidao, aceleracao: moto.ficha.aceleracao,
        ...(moto.ficha.medidas ? { eixo: moto.ficha.medidas.eixo } : {}),
      };
    }
    const { personagem } = this.p;
    if (this.modo === 'queda') return { ...base, ...moto.posicao, modo: 'queda', velocidade: 0 };
    return { ...base, ...personagem.posicao, velocidade: personagem.velReal, noChao: personagem.estado.noChao };
  }

  dadosPainel(): DadosPainel {
    const { moto } = this.ativa;
    const m = manobras(moto.grau, { guidao: moto.guidao, umaMao: this.comando.umaMao });
    const fazer = this.oQueFazer();
    return {
      dirigindo: this.modo === 'moto' || this.modo === 'carro',
      naMoto: this.modo === 'moto',
      velocidade: this.jogador().velocidade,
      dinheiro: this.dinheiro,
      capacete: this.capacete,
      cnh: this.p.carreira.progresso.cnh,
      procurado: this.p.vida?.procurado.nivel ?? 0,
      fuga: this.p.vida?.procurado.fuga ?? 0,
      prisao: this.p.vida?.procurado.prisao ?? 0,
      ligacao: this.p.vida?.ligacao ?? null,
      th: moto.grau.th,
      folga: moto.ficha.folga,
      tempo: moto.grau.tempo,
      pontos: moto.grau.pontos,
      manobras: m.nomes,
      bonus: m.bonus,
      recorde: this.p.carreira.progresso.estatisticas.grauTempo,
      trabalho: this.dadosTrabalho(),
      desafio: this.proximoDesafio(),
      dica: this.dica(fazer),
      acao: porToque() ? this.acaoDoToque(fazer) : '',
      estrago: this.modo === 'moto' || this.modo === 'carro' ? estadoGeral(this.danoAtual()) : 0,
    };
  }

  /** O trabalho aceito no celular, seja missão, entrega ou corrida. */
  private dadosTrabalho(): DadosPainel['trabalho'] {
    const { missoes, entregas, corridas } = this.p;
    const { x, z } = this.jogador();
    const ate = (p: { x: number; z: number } | null): number | null => p && Math.hypot(p.x - x, p.z - z);
    const { prova } = this.p;
    if (prova?.ativa) return { nome: 'Prova da CNH', objetivo: prova.objetivo, tempo: prova.tempo, distancia: null };
    if (missoes?.ativa) {
      return { nome: missoes.ativa.nome, objetivo: missoes.objetivo, tempo: missoes.tempo, distancia: ate(missoes.destino) };
    }
    if (entregas?.ativa) {
      const { levando, pagamento, tempo, destino } = entregas;
      const objetivo = levando ? `Entregue o pedido (${reais(pagamento)})` : 'Pegue o pedido no comércio';
      return { nome: 'Já Levo', objetivo, tempo: levando ? tempo : null, distancia: ate(destino) };
    }
    const { favor } = this.p;
    if (favor?.ativa) return { nome: 'Favor do Bonde', objetivo: favor.objetivo, tempo: favor.levando ? Math.max(0, favor.tempo) : null, distancia: ate(favor.destino) };
    if (corridas?.ativa) {
      const { levando, passageiro, tempo, destino, notaAgora } = corridas;
      const objetivo = levando
        ? `Leve ${passageiro.nome} ao destino. Nota ${notaAgora.toLocaleString('pt-BR')}`
        : `Busque ${passageiro.nome}, de moto ou carro, e pare ao lado`;
      return { nome: 'Monta Aí', objetivo, tempo: levando ? Math.max(0, tempo) : null, distancia: ate(destino) };
    }
    return null;
  }

  /** Uma missão pede que a polícia venha atrás do jogador. */
  provocarPolicia(estrelas: number): void {
    const procurado = this.p.vida?.procurado;
    while (procurado && procurado.nivel < estrelas) procurado.denunciar('desordem');
  }

  private proximoDesafio(): DadosPainel['desafio'] {
    const proximo = this.p.carreira.proximo;
    if (!proximo) return null;
    const { desafio, feito } = proximo;
    return { nome: desafio.nome, premio: desafio.premio, parte: feito / desafio.meta };
  }

  /** Acelerador atual, para o som do motor. */
  get gas(): number {
    return this.modo === 'carro' ? this.gasCarro : this.comando.gas;
  }

  private reagir(evento: EventoMoto, comoFoi = ''): void {
    if (!evento) return;
    const { camera, audio, avisar } = this.p;
    if (evento.tipo === 'pousou') {
      if (evento.giro > GRAU.pousoForte) {
        const forca = Math.min(1, evento.giro / 4);
        camera.tremer(forca);
        audio.pancada(forca * 0.6);
      }
      const anterior = this.p.carreira.progresso.estatisticas.grauTempo;
      if (evento.pontos <= 0) {
        this.p.carreira.caiu();
        return;
      }
      const recorde = evento.tempo > anterior;
      const primeiro = anterior === 0;
      avisar(
        `${recorde && !primeiro ? 'Recorde! ' : ''}Grau de ${segundos(evento.tempo)}: ` +
          `+${reais(evento.pontos * REAIS_POR_PONTO)}`,
      );
      this.p.carreira.pousou(evento.tempo, evento.pontos);
      const susto = this.p.corridas?.deuGrau() ?? 0;
      if (susto > 0) avisar(`O passageiro gritou, mas gostou: +${reais(susto)}`);
      return;
    }
    camera.tremer(1);
    audio.pancada(1);
    this.aoBater(this.ativa.moto.posicao, evento.tipo === 'bateu' ? 1 : 0.4);
    const aqui = this.ativa.moto.posicao;
    if (evento.tipo === 'bateu') this.p.vida?.assustar(aqui.x, aqui.z);
    const motivo = comoFoi || (evento.tipo === 'virou' ? 'Virou para trás!' : 'Bateu!');
    const perdeu = Math.floor(evento.perdidos);
    avisar(perdeu > 0 ? `${motivo} Perdeu ${perdeu.toLocaleString('pt-BR')} pontos` : motivo);
    this.p.carreira.caiu();
    if (this.modo !== 'moto') return;
    this.p.missoes?.caiu();
    const { progresso } = this.p.carreira;
    const bau = !this.ativa.roubada && temBau(progresso.garagem[progresso.moto]);
    if (this.p.entregas?.amassar(bau ? EFEITO_EQUIPAMENTO.bauGuarda : 1)) avisar(`${motivo} ${bau ? 'O baú protegeu, mas o pedido' : 'O pedido'} amassou e vale menos`);
    this.amassarNaQueda(evento.tipo === 'bateu');
    this.derrubar(evento.tipo === 'bateu');
    if (precisaOficina(this.ativa.dano)) avisar('Moto muito batida. Leve à oficina para consertar');
  }

  /** A batida amassa a frente (ou onde pegou), e o tombo em seguida raspa um dos lados. */
  private amassarNaQueda(bateu: boolean): void {
    const m = this.ativa;
    const { golpe, tombou, velocidadeNaQueda } = m.moto;
    const v = Math.abs(velocidadeNaQueda);
    if (!bateu) {
      this.danificar(m, { forca: v * TOMBO.virou, frente: -1, lado: tombou });
      return;
    }
    const batida = golpe ?? { forca: v * TOMBO.semParede, frente: 1, lado: 0 };
    if (golpe) this.p.vida?.amassar(golpe.quem, golpe.ponto, golpe.empurra, golpe.forca);
    this.danificar(m, batida, { forca: batida.forca * TOMBO.parte, frente: 0, lado: tombou });
  }

  /** Soma a batida ao dano desta moto: amassa, solta as peças e muda como ela anda. */
  private danificar(m: MotoNaRua, ...batidas: readonly Batida[]): void {
    // Slider e mata-cachorro seguram o estrago de lado, só na moto dele.
    const { progresso } = this.p.carreira;
    const segura = m === this.motos[0] ? protecaoDe(progresso.garagem[progresso.moto]) : 1;
    const quedas = batidas.map((x) => (Math.abs(x.lado) > Math.abs(x.frente) ? { ...x, forca: x.forca * segura } : x)).map((b) => ({ b, caiu: bater(m.dano, b, DANO_MOTO, PECAS_MOTO, Math.random) }));
    if (!temDano(m.dano)) return;
    // As peças saem de onde estavam, antes de sumirem do modelo.
    if (quedas.some(({ caiu }) => caiu.length > 0)) m.modelo.atualizar(m.moto.posicao);
    const { angulo } = m.moto.posicao;
    const v = m.moto.velocidadeNaQueda;
    const [s, k] = [Math.sin(angulo), Math.cos(angulo)];
    for (const { b, caiu } of quedas) {
      const fora = { x: s * b.frente + k * b.lado, z: k * b.frente - s * b.lado };
      for (const id of caiu) {
        const peca = m.modelo.soltarPeca(id);
        if (peca) this.voarPeca(peca.malha, peca.tamanho, peca, { x: s * v, z: k * v }, fora, b.forca);
      }
    }
    this.vestirDano(m, true);
    if (!m.roubada) this.p.carreira.mudou = true;
  }

  /** Mostra o dano no modelo e na forma de andar. */
  private vestirDano(m: MotoNaRua, aosPoucos = false): void {
    m.modelo.aplicarDano(m.dano, aosPoucos);
    m.moto.desgaste = desgasteDaMoto(m.dano);
  }

  private voarPeca(
    malha: Object3D, tamanho: { x: number; y: number; z: number },
    pose: { posicao: Ponto; rotacao: { x: number; y: number; z: number; w: number } },
    v: { x: number; z: number }, fora: { x: number; z: number }, forca: number,
  ): void {
    const { levaVelocidade: leva, espalha, sobe, sobePorForca, giro } = PECA_VOA;
    const acaso = (n: number): number => (Math.random() - 0.5) * 2 * n;
    this.p.soltos?.soltarPeca(
      malha, tamanho, pose,
      { x: v.x * leva + fora.x + acaso(espalha), y: sobe + forca * sobePorForca + acaso(0.8), z: v.z * leva + fora.z + acaso(espalha) },
      { x: acaso(giro), y: acaso(giro), z: acaso(giro) },
    );
  }

  /** O que há logo à frente é baixo, como um carro? Então quem vem depressa passa por cima. */
  private passaPorCima(v: number, { x, y, z, angulo }: Pose): BateEmCarros {
    if (v < QUEDA.passaPorCima) return 'sempre';
    let alto = 0;
    for (const d of [1, 1.5, 2, 2.6]) {
      const origem = { x: x + Math.sin(angulo) * d, y: y + 5, z: z + Math.cos(angulo) * d };
      const topo = this.p.mundo.castRay(
        new RAPIER.Ray(origem, { x: 0, y: -1, z: 0 }), 5, true, undefined, SEM_LEVES, undefined, undefined,
        (c) => this.motos.every((m) => m.moto.colisor.handle !== c.handle),
      );
      if (topo) alto = Math.max(alto, 5 - topo.timeOfImpact);
    }
    return alto < QUEDA.alturaPassa ? 'depois' : 'sempre';
  }

  /** Chão molhado: muito rápido na curva, ou com a traseira travada, a moto escapa e cai com ele. */
  private passoEscorregao(dt: number): void {
    const { moto } = this.ativa;
    if (this.modo !== 'moto') {
      this.escorregao.zerar();
      return;
    }
    const r = this.escorregao.passo({
      molhado: this.molhado, velocidade: moto.velocidade, guidao: moto.guidao, freio: this.comando.freioTraseiro, noChao: moto.noChao && moto.grau.th < GRAU.anguloNoAr,
    }, dt);
    if (r === 'avisa') this.p.avisar('A moto está escorregando! Alivie');
    if (r !== 'caiu') return;
    const { x, y, z, angulo } = moto.posicao;
    // Cai para o lado de dentro da curva e segue escorregando para a frente.
    const para = moto.guidao === 0 ? (Math.random() < 0.5 ? -1 : 1) : -Math.sign(moto.guidao);
    const [s, k] = [Math.sin(angulo), Math.cos(angulo)];
    const v = moto.velocidade * ESCORREGAR.leva;
    const dir = { x: k * para, z: -s * para };
    const perdidos = moto.grau.pontos;
    moto.arremessar({ x: s * v + dir.x, z: k * v + dir.z });
    moto.golpe = { forca: ESCORREGAR.forca, frente: 0, lado: para, quem: null, empurra: dir, ponto: { x, y: y + 0.4, z } };
    this.jogado = { x: s * v * 0.9 + dir.x * ESCORREGAR.lado, y: ESCORREGAR.sobe, z: k * v * 0.9 + dir.z * ESCORREGAR.lado };
    this.reagir({ tipo: 'bateu', perdidos }, 'Escorregou na chuva!');
  }

  /** Um veículo da rua acertou o jogador, na moto ou a pé: ele é jogado na direção em que o veículo ia. */
  private serAtropelado(dt: number): void {
    const { vida, personagem, camera, audio, avisar, modeloPersonagem: boneco } = this.p;
    if (!vida || (this.modo !== 'moto' && this.modo !== 'pe')) return;
    const naMoto = this.modo === 'moto';
    const { moto } = this.ativa;
    const p = naMoto ? moto.posicao : personagem.posicao;
    const v = naMoto ? moto.velocidade : personagem.velReal;
    const quem = vida.quemAtropela(p, { x: Math.sin(p.angulo) * v, z: Math.cos(p.angulo) * v }, naMoto ? 0.45 : 0.3, dt);
    if (!quem) return;
    const { forca } = quem;
    const n = Math.hypot(quem.x, quem.z) || 1;
    const dir = { x: quem.x / n, z: quem.z / n };
    const voo = vooDaBatida(forca);
    const jogado = { x: dir.x * voo.frente, y: voo.cima, z: dir.z * voo.frente };
    const ponto = { x: p.x, y: p.y + 0.6, z: p.z };
    vida.amassar(quem.corpo, ponto, { x: -dir.x, z: -dir.z }, forca * 0.6);
    if (naMoto) {
      const perdidos = moto.grau.pontos;
      moto.arremessar({ x: quem.x * 0.7, z: quem.z * 0.7 });
      const [s, k] = [Math.sin(p.angulo), Math.cos(p.angulo)];
      moto.golpe = { forca, frente: -(dir.x * s + dir.z * k), lado: -(dir.x * k - dir.z * s), quem: null, empurra: dir, ponto };
      this.jogado = jogado;
      this.reagir({ tipo: 'bateu', perdidos });
      return;
    }
    camera.tremer(1);
    audio.pancada(1);
    this.aoBater(p, Math.min(1, forca / 14));
    avisar('Você foi atropelado!');
    personagem.ligarColisao(false);
    this.ragdoll = new Ragdoll(this.p.mundo, boneco, jogado, { x: dir.z, y: 0, z: -dir.x }, 'depois');
    this.modo = 'queda';
    this.tempoQueda = 0;
  }

  /** O policial acertou: cai para o lado do empurrão, da moto ou a pé. */
  private levarCassetada(): void {
    const dir = this.cassetada;
    this.cassetada = null;
    if (!dir || (this.modo !== 'moto' && this.modo !== 'pe')) return;
    const { personagem, camera, audio, avisar, modeloPersonagem: boneco } = this.p;
    const naMoto = this.modo === 'moto';
    const { moto } = this.ativa;
    const p = naMoto ? moto.posicao : personagem.posicao;
    const v = (naMoto ? moto.velocidade : personagem.velReal) * 0.6;
    const [s, k] = [Math.sin(p.angulo), Math.cos(p.angulo)];
    const jogado = { x: s * v + dir.x * CASSETETE.empurra, y: CASSETETE.sobe, z: k * v + dir.z * CASSETETE.empurra };
    if (naMoto) {
      const perdidos = moto.grau.pontos;
      moto.arremessar({ x: s * v + dir.x, z: k * v + dir.z });
      moto.golpe = {
        forca: CASSETETE.forca, frente: 0, lado: -(dir.x * k - dir.z * s), quem: null, empurra: dir, ponto: { x: p.x, y: p.y + 0.6, z: p.z },
      };
      this.jogado = jogado;
      this.reagir({ tipo: 'bateu', perdidos }, 'Levou uma cassetada!');
      return;
    }
    camera.tremer(0.8);
    audio.pancada(0.8);
    this.aoBater(p, 0.4);
    avisar('Levou uma cassetada!');
    personagem.ligarColisao(false);
    this.ragdoll = new Ragdoll(this.p.mundo, boneco, jogado, { x: dir.z, y: 0, z: -dir.x }, 'depois');
    this.modo = 'queda';
    this.tempoQueda = 0;
  }

  private derrubar(paraFrente: boolean): void {
    const { mundo, cena, modeloPersonagem: boneco } = this.p;
    const { moto, modelo: modeloMoto } = this.ativa;
    this.subindo = null;
    // Usa a pose exata deste instante, e solta o boneco da moto sem ele sair do lugar.
    modeloMoto.atualizar(moto.posicao);
    cena.attach(boneco.raiz);
    const { angulo } = moto.posicao;
    const frente = { x: Math.sin(angulo), z: Math.cos(angulo) };
    const v = moto.velocidadeNaQueda;
    // Bateu: voa por cima do guidão, mais alto e mais longe quanto mais depressa vinha. Virou: cai para trás.
    const voo = paraFrente ? vooDaBatida(v) : { frente: v * QUEDA.segueVirou, cima: QUEDA.impulso + v * QUEDA.impulsoVelocidade };
    const giro = paraFrente ? 1 : -1;
    this.ragdoll = new Ragdoll(
      mundo, boneco, this.jogado ?? { x: frente.x * voo.frente, y: voo.cima, z: frente.z * voo.frente },
      // Eixo lateral da moto: positivo tomba para a frente.
      { x: frente.z * giro, y: 0, z: -frente.x * giro },
      this.jogado ? 'depois' : this.passaPorCima(Math.abs(v), moto.posicao),
    );
    this.jogado = null;
    this.modo = 'queda';
    this.tempoQueda = 0;
  }

  /** O corpo parou: começa a se levantar ali mesmo. */
  private comecarLevantar(): void {
    const { modeloPersonagem: boneco, lugarDeResgate } = this.p;
    if (!this.ragdoll) return;
    this.ragdoll.aplicar(1);
    const centro = this.ragdoll.centro(1);
    const { deCostas, angulo, recuo } = boneco.deitado();
    const meus = [this.p.personagem.colisor.handle];
    const lugar =
      lugarParaLevantar(this.p.mundo, centro, angulo, recuo, meus) ??
      lugarDeResgate?.({ ...centro, angulo }) ?? { ...this.ativa.moto.posicao, angulo };
    boneco.comecarLevantar(deCostas, lugar);
    this.ragdoll.remover();
    this.ragdoll = null;
    this.levantando = { lugar, de: centro, t: 0 };
  }

  private montarNaMoto(): void {
    const { personagem, modeloPersonagem: boneco } = this.p;
    const { modelo: modeloMoto } = this.ativa;
    this.modo = 'moto';
    this.emPe = this.maoSolta = this.pe = this.corpo = this.velAntes = 0;
    // Sobe pelo lado em que estava.
    const { x, z, angulo } = this.ativa.moto.posicao;
    const lado = (personagem.posicao.x - x) * Math.cos(angulo) - (personagem.posicao.z - z) * Math.sin(angulo);
    this.subindo = { t: 0, lado: lado < 0 ? -1 : 1 };
    personagem.ligarColisao(false);
    boneco.reiniciarPose();
    boneco.usarCapacete(this.capacete);
    modeloMoto.assento.add(boneco.raiz);
    boneco.raiz.position.set(0, 0, 0);
    boneco.raiz.rotation.set(0, 0, 0);
    boneco.raiz.scale.set(1, 1, 1);
  }

  private alternarVeiculo(): void {
    if (this.modo === 'pe') {
      if (this.p.personagem.estado.noChao) this.usarAPe();
    } else if (this.podeVender()) this.vender();
    else if (this.podeAbrirOficina()) this.abrirOficina();
    else if (this.podeConsertarAqui()) this.consertarAqui();
    else if (this.modo === 'moto') this.descerDaMoto();
    else if (this.modo === 'carro') this.descerDoCarro();
  }

  /** F a pé: telefone do QG, moto por perto ou veículo de alguém. */
  private usarAPe(): void {
    const { vida, avisar } = this.p;
    if (this.noLocal('qg')) {
      if (vida && vida.procurado.nivel > 0) avisar('Despiste a polícia antes de usar o QG');
      else this.usarTelefone();
      return;
    }
    if (this.podeAbrirOficina()) {
      this.abrirOficina();
      return;
    }
    if (this.noLocal('autoescola')) {
      this.comecarProva();
      return;
    }
    const uso = this.usoDaCasa();
    if (uso) {
      if (uso === 'cama' && (vida?.procurado.nivel ?? 0) > 0) avisar('Com a polícia atrás, ninguém dorme');
      else {
        this.esconderEmCasa();
        this.aoUsarCasa(uso);
      }
      return;
    }
    const placa = this.placaDeCasa();
    if (placa) {
      this.aoVerCasa(placa);
      return;
    }
    const guardada = this.motoGuardada();
    if (guardada) {
      this.aoTrocarNaGaragem(guardada);
      return;
    }
    const moto = this.motoPerto();
    if (moto) {
      this.ativa = moto;
      moto.moto.erguer();
      this.montarNaMoto();
      if (moto.deOutro) {
        moto.deOutro = false;
        if (moto.policial) vida?.procurado.denunciar('motoPolicia');
        avisar(moto.policial ? 'Você pegou a moto da polícia!' : 'Moto roubada! Leve ao desmanche');
      } else if (precisaOficina(moto.dano)) avisar('Moto muito batida. Leve à oficina para consertar');
      return;
    }
    const { x, z } = this.p.personagem.posicao;
    const alvo = vida?.procurar(x, z);
    if (!vida || !alvo) return;
    if (alvo.tipo === 'estacionado') {
      this.destravar();
      return;
    }
    // Com a polícia olhando, nem precisa de ligação.
    const flagrante = alvo.tipo !== 'largado' && vida.policiaVendo;
    if (alvo.tipo === 'moto') {
      const { pose, cor } = vida.pegarMoto(alvo.unidade);
      this.levarMoto(pose, cor);
      avisar('Moto roubada! Leve ao desmanche');
    } else {
      this.carro = vida.pegarCarro(alvo);
      this.modo = 'carro';
      this.p.personagem.ligarColisao(false);
      if (alvo.tipo !== 'largado') avisar('Carro roubado! O desmanche também compra');
    }
    if (flagrante) {
      vida.procurado.denunciar(alvo.tipo === 'moto' ? 'rouboMoto' : 'rouboCarro');
      avisar('A polícia viu o roubo! Fuja!');
    }
  }

  private levarMoto(pose: Pose, cor: string): void {
    this.ativa = { ...this.p.criarMoto(pose, cor, false), roubada: true, dano: semDano() };
    this.motos.push(this.ativa);
    this.montarNaMoto();
  }

  /** Veículo parado com o marcador, ao alcance de quem está a pé. */
  private parado(): Extract<Pegavel, { tipo: 'estacionado' }> | null {
    const { vida, personagem } = this.p;
    if (this.modo !== 'pe' || !vida || !personagem.estado.noChao || this.motoPerto()) return null;
    const alvo = vida.procurar(personagem.posicao.x, personagem.posicao.z);
    return alvo?.tipo === 'estacionado' ? alvo : null;
  }

  get podeDestravar(): boolean {
    return this.parado() !== null;
  }

  /** Começa o minigame da fechadura. */
  destravar(): void {
    const { vida, avisar, carreira } = this.p;
    const alvo = this.parado();
    if (!vida || !alvo) return;
    const { vaga } = alvo;
    this.aoDestravar(vaga.ehMoto ? 'moto' : 'carro', carreira.progresso.mochila.includes('mixa'), (r) => {
      if (r === null) return;
      if (carreira.guardar('mixa')) avisar('A chave mixa ficou na mochila: ajuda na próxima, mas cuidado com a blitz');
      const visto = vida.policiaVendo;
      if (r === 'alarme') {
        vida.dispararAlarme(vaga);
        avisar('O alarme tocou! Saia de perto');
      } else if (vaga.ehMoto) {
        const { pose, cor } = vida.pegarMotoParada(vaga);
        this.levarMoto(pose, cor);
        avisar('Destravou! Leve a moto ao desmanche');
      } else {
        this.carro = vida.pegarCarro(alvo);
        this.modo = 'carro';
        this.p.personagem.ligarColisao(false);
        avisar('Destravou! Leve o carro ao desmanche');
      }
      if (!visto) return;
      vida.procurado.denunciar(r === 'alarme' ? 'tentativa' : vaga.ehMoto ? 'rouboMoto' : 'rouboCarro');
      avisar('A polícia viu tudo! Fuja!');
    });
  }

  /** O guarda chegou: conversa, e no fim paga, perde o que for ilegal, segue viagem ou vai preso. */
  private revista(quem: PersonagemMissao): void {
    if (this.conversando) return;
    this.conversando = true;
    const { progresso } = this.p.carreira;
    const naMoto = this.modo === 'moto';
    const r = revistar({
      cnh: progresso.cnh, avisado: progresso.avisoCnh, semCapacete: naMoto && !this.capacete,
      roubado: naMoto ? this.ativa.roubada : this.modo === 'carro', itens: progresso.mochila,
    });
    this.aoRevista(quem, r.falas, () => this.fimDaRevista(r));
  }

  private fimDaRevista(r: Revista): void {
    const { carreira, vida, avisar } = this.p;
    this.conversando = false;
    vida?.liberarBlitz();
    if (r.avisou) {
      carreira.progresso.avisoCnh = true;
      carreira.mudou = true;
    }
    if (r.toma) carreira.tirar();
    if (r.preso) {
      this.render(0, [r.preso]);
      return;
    }
    if (this.modo === 'moto' && !this.capacete) this.alternarCapacete();
    const total = r.multas.reduce((s, m) => s + m.valor, 0);
    if (total === 0) return;
    if (total <= this.dinheiro) {
      this.dinheiro -= total;
      avisar(`Multa da blitz: ${reais(total)}`);
      return;
    }
    const hora = this.p.hora?.() ?? '00:00';
    for (const m of r.multas) carreira.multar({ onde: NOME_DA_BLITZ, velocidade: 0, limite: 0, valor: m.valor, hora, motivo: m.nome });
    avisar(`Sem dinheiro para a multa de ${reais(total)}: pague no celular, app CNH`);
  }

  /** Em casa, o que é ilegal fica escondido no armário. */
  private esconderEmCasa(): void {
    if (this.p.carreira.tirar()) this.p.avisar('Você escondeu em casa o que não pode aparecer na blitz');
  }

  /** O que o botão de ação faz agora, para o texto da tela. `fixo`: só um recado, não há o que apertar. */
  private oQueFazer(): { nome: string; detalhe?: string; fixo?: boolean; celular?: boolean } | null {
    const { vida, personagem } = this.p;
    if (this.podeVender()) return { nome: 'vender no desmanche' };
    if (this.podeAbrirOficina()) return { nome: 'abrir a oficina' };
    if (this.podeConsertarAqui()) {
      const preco = this.precoAqui();
      return preco <= this.dinheiro ? { nome: `consertar tudo (${reais(preco)})` } : { nome: 'desamassar de graça', detalhe: `tudo custa ${reais(preco)}` };
    }
    if (this.modo !== 'pe') return null;
    if (this.noLocal('qg')) {
      if (this.qg.fechado > 0) return { nome: `QG lacrado: reabre em ${relogio(this.qg.fechado)}`, fixo: true };
      return this.qg.quente > 0 ? { nome: 'usar o telefone', detalhe: `quente, esfria em ${relogio(this.qg.quente)}` } : { nome: 'usar o telefone do QG' };
    }
    if (this.noLocal('autoescola')) {
      const { progresso, taxaDaProva } = this.p.carreira;
      return progresso.cnh ? { nome: 'Sua CNH está em dia', fixo: true } : { nome: `fazer a prova da CNH (${taxaDaProva ? reais(taxaDaProva) : 'de graça'})` };
    }
    if (this.noLocal('delegacia') && !this.p.carreira.progresso.cnh) return { nome: 'CNH é na autoescola, no quarteirão ao lado', fixo: true };
    const uso = this.usoDaCasa();
    if (uso) return { nome: uso === 'cama' ? 'dormir' : 'trocar de roupa' };
    const placa = this.placaDeCasa();
    if (placa) {
      const { nome, preco } = moradiaDe(placa);
      return this.p.carreira.progresso.casas.includes(placa) ? { nome: `ver a sua ${nome}` } : { nome: `ver a ${nome}`, detalhe: `à venda por ${reais(preco)}` };
    }
    const guardada = this.motoGuardada();
    if (guardada) return { nome: `usar a ${motoDaLoja(guardada).nome}` };
    const moto = this.motoPerto();
    if (moto?.deOutro) return { nome: moto.policial ? 'pegar a moto da polícia' : 'roubar a moto caída' };
    if (moto) return { nome: moto.moto.caida ? 'levantar a moto e subir' : 'subir na moto' };
    const alvo = vida?.procurar(personagem.posicao.x, personagem.posicao.z);
    if (!alvo) return null;
    if (alvo.tipo === 'moto') return { nome: 'roubar a moto' };
    if (alvo.tipo === 'estacionado') return { nome: alvo.vaga.ehMoto ? 'destravar a moto' : 'destravar o carro', celular: true };
    return { nome: alvo.tipo === 'largado' ? 'entrar no carro' : 'roubar o carro' };
  }

  /** Dica no meio da tela. No toque, o nome do que fazer está no próprio botão: aqui fica só o que sobra dizer. */
  private dica(f: ReturnType<Sessao['oQueFazer']>): string {
    if (!f) return '';
    if (f.fixo) return f.nome;
    if (porToque()) return f.detalhe ? maiuscula(f.detalhe) : '';
    return `${tecla(f.celular ? 'celular' : 'entrar')}: ${f.nome}${f.detalhe ? ` (${f.detalhe})` : ''}`;
  }

  /** Nome do botão de ação no toque; vazio quando não há o que fazer. */
  private acaoDoToque(f: ReturnType<Sessao['oQueFazer']>): string {
    if (f) return f.fixo ? '' : maiuscula(f.nome);
    if (this.modo !== 'moto' && this.modo !== 'carro') return '';
    const { moto } = this.ativa;
    const carro = this.modo === 'carro';
    const parado = this.jogador().velocidade <= TOQUE.velDescer;
    return parado && (carro || (moto.grau.th === 0 && moto.noChao)) ? `Descer ${carro ? 'do carro' : 'da moto'}` : '';
  }

  private noLocal(tipo: Local['tipo'], folga = 0): boolean {
    const { x, z } = this.jogador();
    return this.p.locais.some((l) => l.tipo === tipo && Math.hypot(l.ponto.x - x, l.ponto.z - z) < LOCAIS.alcance + folga);
  }

  private podeAbrirOficina(): boolean {
    if (!this.noLocal('oficina')) {
      this.saiuDaOficina = false;
      return false;
    }
    // A moto fica bem no ponto de uso: quem acabou de sair da loja quer subir nela, não entrar de novo.
    if (this.saiuDaOficina && this.modo === 'pe' && this.motoPerto()) return false;
    const minha = this.modo === 'pe' || (this.modo === 'moto' && !this.ativa.roubada);
    return minha && this.jogador().velocidade < K.velParaDescer;
  }

  private abrirOficina(): void {
    if ((this.p.vida?.procurado.nivel ?? 0) > 0) this.p.avisar('Despiste a polícia antes de entrar na oficina');
    else {
      this.saiuDaOficina = true;
      this.aoAbrirOficina();
    }
  }

  /** Dano do que o jogador está usando: o carro ou a moto. */
  private danoAtual(): Dano {
    return this.modo === 'carro' && this.carro ? this.carro.dano : this.ativa.dano;
  }

  /** Carro e moto roubada não entram na garagem: a oficina conserta ali mesmo, com uma tecla. */
  private podeConsertarAqui(): boolean {
    const deRua = this.modo === 'carro' || (this.modo === 'moto' && this.ativa.roubada);
    if (!deRua || this.jogador().velocidade >= K.velParaDescer || !this.noLocal('oficina', this.modo === 'carro' ? 1.6 : 0.4)) return false;
    const dano = this.danoAtual();
    return temDano(dano) && (this.precoAqui() <= this.dinheiro || cabeBasico(dano));
  }

  private precoAqui(): number {
    const carro = this.modo === 'carro';
    return somar(orcamento(
      this.danoAtual(), carro ? CONSERTO.valorCarro : CONSERTO.valorRoubada, carro ? PECAS_CARRO : PECAS_MOTO,
      carro ? REGIOES_DO_CARRO : REGIOES_DA_MOTO,
    ));
  }

  private consertarAqui(): void {
    const { vida, avisar } = this.p;
    if ((vida?.procurado.nivel ?? 0) > 0) {
      avisar('Despiste a polícia antes de entrar na oficina');
      return;
    }
    const dano = this.danoAtual();
    const preco = this.precoAqui();
    if (preco <= this.dinheiro) {
      this.dinheiro -= preco;
      consertarTudo(dano);
      avisar(`Consertado por ${reais(preco)}`);
    } else {
      consertarBasico(dano);
      avisar('Desamassado de graça, só o bastante para rodar');
    }
    if (this.modo === 'moto') this.vestirDano(this.ativa);
  }

  private podeVender(): boolean {
    const roubado = this.modo === 'carro' || (this.modo === 'moto' && this.ativa.roubada);
    return roubado && this.jogador().velocidade < K.velParaDescer && this.noLocal('desmanche', this.modo === 'carro' ? 1.6 : 0.4);
  }

  private vender(): void {
    const { vida, avisar } = this.p;
    if (vida && vida.procurado.nivel > 0) {
      avisar('Despiste a polícia antes de vender');
      return;
    }
    const carro = this.modo === 'carro';
    const min = carro ? DESMANCHE.precoCarroMinimo : DESMANCHE.precoMinimo;
    const max = carro ? DESMANCHE.precoCarroMaximo : DESMANCHE.precoMaximo;
    const extra = !carro && this.ativa.policial ? DESMANCHE.valorPolicia : 1;
    // Batido vale menos.
    const inteiro = 1 - estadoGeral(this.danoAtual()) * CONSERTO.descontoVenda;
    const valor = Math.round(((min + Math.random() * (max - min)) * extra * inteiro) / 10) * 10;
    this.perderVeiculo();
    const { carreira } = this.p;
    // A peça que ele trouxe da outra vez entra na conta; e às vezes sobra uma nova.
    const peca = carreira.tirar('peca') ? PECA_SEM_NOTA.valor : 0;
    this.dinheiro += valor + peca;
    avisar(`Vendido por ${reais(valor)}${peca ? `, mais ${reais(peca)} pela peça sem nota` : ''}`);
    if (!peca && Math.random() < PECA_SEM_NOTA.chance && carreira.guardar('peca')) avisar(`${ITENS.peca.nome} na mochila: vale ${reais(PECA_SEM_NOTA.valor)} na próxima venda`);
    this.p.carreira.contar('vendas');
  }

  /** Tira o veículo roubado do jogador e o deixa a pé no mesmo lugar. */
  private perderVeiculo(): void {
    const { x, y, z, angulo } = this.modo === 'carro' && this.carro ? this.carro.posicao : this.ativa.moto.posicao;
    this.descer({ x, y, z, angulo });
    if (this.carro) {
      this.carro.remover();
      this.carro = null;
    } else this.removerMoto(this.ativa);
  }

  private removerMoto(m: MotoNaRua): void {
    if (!m.roubada) return;
    m.moto.remover();
    this.p.cena.remove(m.modelo.raiz);
    this.motos.splice(this.motos.indexOf(m), 1);
    if (this.ativa === m) this.ativa = this.motos[0]!;
  }

  /** Motos roubadas e abandonadas somem quando ficam longe. */
  private limparMotos(): void {
    if (this.motos.length < 2) return;
    const { x, z } = this.jogador();
    for (const m of [...this.motos]) {
      if (m === this.ativa && this.modo !== 'pe') continue;
      const { posicao } = m.moto;
      if (m.roubada && !(m.deOutro && this.p.vida?.motoqueiros.some((q) => q.solta.moto === m.moto)) && Math.hypot(posicao.x - x, posicao.z - z) > K.largadosSumir) this.removerMoto(m);
    }
  }

  /** A polícia alcançou: ele desce do veículo e se ajoelha ali mesmo. O resto espera a cena acabar. */
  private render(nivel: number, crimes: readonly TipoCrime[]): void {
    const { vida, personagem } = this.p;
    const { carro, modo } = this;
    const levou = modo === 'carro' ? 'carro' as const : modo === 'moto' && this.ativa.roubada ? 'moto' as const : null;
    const veiculo = modo === 'carro' ? carro?.posicao : modo === 'moto' ? this.ativa.moto.posicao : null;
    let lugar: Pose = { ...personagem.posicao };
    if (veiculo) {
      const { x, y, z, angulo } = veiculo;
      const pose = { x, y, z, angulo };
      lugar = this.lugarLivre(pose, modo === 'carro' && carro ? carro.ficha.larg / 2 + 0.9 : 1.15) ?? pose;
      if (modo === 'moto') this.ativa.moto.colocar(pose);
      else if (carro) {
        this.carro = null;
        vida?.largarCarro(carro);
      }
    }
    const perto = [...this.motos.map((m) => m.moto.posicao), ...(modo === 'carro' && veiculo ? [veiculo] : [])];
    const angulo = vida?.renderJogador(lugar, perto) ?? lugar.angulo;
    this.subindo = null;
    this.descer({ ...lugar, angulo });
    this.modo = 'queda';
    // Só na blitz a moto dele vai junto para o pátio.
    const patio = nivel === 0 && modo === 'moto' && !levou;
    this.rendicao = { lugar: { ...lugar, angulo }, t: 0, nivel, crimes, levou, carro: modo === 'carro' ? carro : null, patio };
    this.aoRender();
  }

  /** Vai para a delegacia: paga as multas, perde o que é roubado e sai pela porta, com a própria moto ao lado. */
  private prender(): void {
    const { vida, carreira, locais } = this.p;
    const r = this.rendicao;
    if (!r) return;
    this.rendicao = null;
    const { progresso } = carreira;
    const apreendido = r.levou === 'carro' ? 'o carro roubado' : r.levou === 'moto' ? 'a moto roubada' : null;
    const boletim = fazerBoletim(r.crimes, r.nivel, progresso.cnh, this.dinheiro, apreendido, totalDasMultas(progresso.multas), r.patio ? BLITZ.patio : 0);
    this.dinheiro -= boletim.pago;
    // Pagas ou perdoadas: a conta com o bairro zera.
    progresso.multas = [];
    progresso.mochila = [];
    if (r.carro) vida?.recolherCarro(r.carro);
    if (r.levou === 'moto') this.removerMoto(this.ativa);
    this.capacete = true;
    vida?.encerrarPerseguicao();
    const delegacia = locais.find((l) => l.tipo === 'delegacia');
    if (!delegacia) return;
    const y = CIDADE.calcada;
    this.descer({ ...doLocal(delegacia, 0, LOCAIS.prof / 2 + 1.4), y, angulo: delegacia.giro });
    this.ativa = this.motos[0]!;
    this.ativa.moto.colocar({ ...doLocal(delegacia, 2.6, LOCAIS.prof / 2 + 2.2), y, angulo: delegacia.giro + Math.PI / 2 });
    this.p.missoes?.falhar('Você foi preso');
    this.aoPrender(boletim);
  }

  /** Balcão da autoescola: cobra a taxa e leva ele, a moto e o capacete para a largada. */
  private comecarProva(): void {
    const { carreira, avisar, vida, prova, missoes, entregas, corridas, personagem } = this.p;
    const taxa = carreira.taxaDaProva;
    if (!prova) return;
    if (carreira.progresso.cnh) avisar('Sua CNH está em dia');
    else if ((vida?.procurado.nivel ?? 0) > 0) avisar('Despiste a polícia antes de vir ao balcão');
    else if (missoes?.ativa || entregas?.ativa || corridas?.ativa) avisar('Termine o trabalho do celular antes da prova');
    else if (this.dinheiro < taxa) avisar(`A prova custa ${reais(taxa)}`);
    else {
      this.dinheiro -= taxa;
      const largada = { ...prova.largada, y: CIDADE.calcada };
      this.ativa = this.motos[0]!;
      if (this.ativa.moto.caida) this.ativa.moto.erguer();
      this.ativa.moto.colocar(largada);
      personagem.teleportar(largada);
      this.capacete = true;
      this.montarNaMoto();
      prova.comecar();
      avisar('Prova valendo! Devagar, sem derrubar cones');
    }
  }

  /** O telefone esquenta a cada ligação. Insistir é convidar a Polícia Federal. */
  private usarTelefone(): void {
    const { avisar, vida } = this.p;
    const resposta = this.qg.tentar();
    if (resposta === 'ligar') this.aoTelefonar();
    else if (resposta === 'fechado') avisar(`QG lacrado pela PF. Reabre em ${relogio(this.qg.fechado)}`);
    else if (resposta === 'avisar') avisar(`Telefone quente! ${porToque() ? 'Toque' : `Aperte ${tecla('entrar')}`} de novo para arriscar: a PF pode invadir`);
    else {
      vida?.invadirQg(this.jogador());
      avisar('A PF invadiu o QG! Corra!');
    }
  }

  /** Moto de quem o jogador derrubou: fica na rua, e ele pode pegar. */
  private soltarMoto(pose: Pose, cor: string, policial: boolean): MotoSolta {
    const m: MotoNaRua = { ...this.p.criarMoto(pose, cor, policial), roubada: true, policial, deOutro: true, dano: semDano() };
    this.motos.push(m);
    return {
      moto: m.moto,
      modelo: m.modelo,
      cor,
      livre: () => m.deOutro === true && this.motos.includes(m),
      recolher: () => this.removerMoto(m),
      amassar: (b) => {
        this.danificar(m, b, { forca: b.forca * TOMBO.parte, frente: 0, lado: m.moto.tombou });
      },
    };
  }

  /** Bater em um motoqueiro também balança quem bateu. */
  private sentirAtropelo(): void {
    const forca = this.batidaForte;
    this.batidaForte = 0;
    if (forca === 0) return;
    this.p.camera.tremer(Math.min(1, forca / 14));
    this.p.audio.pancada(Math.min(1, forca / 14));
    if (this.modo === 'carro' && this.carro) {
      // A moto não segura o carro, mas marca o bico dele.
      const { x, y, z, angulo } = this.carro.posicao;
      const [s, k] = [Math.sin(angulo), Math.cos(angulo)];
      const meio = this.carro.ficha.comp / 2;
      this.p.vida?.baterCarro(this.batido(this.carro), { x: x + s * meio, y: y + 0.6, z: z + k * meio }, { x: -s, z: -k }, forca * TOMBO.atropelou);
    }
    if (this.modo !== 'moto') return;
    if (forca > ATROPELO.voceCai) this.reagir(this.ativa.moto.derrubar());
    else {
      this.ativa.moto.esbarrar(ATROPELO.perde);
      this.danificar(this.ativa, { forca: forca * TOMBO.atropelou, frente: 1, lado: 0 });
    }
  }

  private alternarCapacete(): void {
    if (this.modo === 'queda') return;
    this.capacete = !this.capacete;
    if (this.modo === 'moto') this.p.modeloPersonagem.usarCapacete(this.capacete);
    this.p.avisar(this.capacete ? 'Capacete na cabeça' : 'Sem capacete: a polícia vai atrás se vir');
  }

  /** O que está parado na rua e o trânsito precisa desviar. */
  private parados(): Movel[] {
    const caidas = this.p.soltos?.parados() ?? [];
    const motos = this.motos
      .filter((m) => m !== this.ativa || this.modo !== 'moto')
      .map(({ moto: { posicao } }) => ({ x: posicao.x, z: posicao.z, vx: 0, vz: 0, raio: 0.6, tipo: 'veiculo' as const }));
    return caidas.length ? [...motos, ...caidas] : motos;
  }

  private sentirBatida(forca: number, carro: Carro): void {
    if (forca < K.impacto) return;
    const { ponto, empurra, quem } = carro.ondeBateu();
    const ruim = precisaOficina(carro.dano);
    this.p.vida?.baterCarro(this.batido(carro), ponto, empurra, forca);
    this.p.vida?.amassar(quem, ponto, { x: -empurra.x, z: -empurra.z }, forca);
    if (!ruim && precisaOficina(carro.dano)) this.p.avisar('Carro muito batido. A oficina conserta');
    this.p.corridas?.bateu();
    this.aoBater({ x: carro.posicao.x + Math.sin(carro.posicao.angulo) * 1.8, y: carro.posicao.y, z: carro.posicao.z + Math.cos(carro.posicao.angulo) * 1.8 }, Math.min(1, forca / 14));
    this.p.camera.tremer(Math.min(1, forca / 14));
    this.p.audio.pancada(Math.min(1, forca / 14));
    this.p.vida?.assustar(carro.posicao.x, carro.posicao.z);
  }

  /** O carro do jogador, para somar uma batida nele. */
  private batido(c: Carro): Parameters<Vida['baterCarro']>[0] {
    const { posicao: pose, velocidade: v } = c;
    return { dano: c.dano, tipo: c.tipo, cor: c.cor, pose, velocidade: { x: Math.sin(pose.angulo) * v, z: Math.cos(pose.angulo) * v } };
  }

  /** Passar raspando em um carro durante o grau rende pontos. */
  private contarFinas(dt: number): void {
    for (const [id, t] of this.finas) {
      if (t > dt) this.finas.set(id, t - dt);
      else this.finas.delete(id);
    }
    const { moto } = this.ativa;
    if (this.modo !== 'moto' || moto.grau.tempo < FINA.tempoGrau || moto.velocidade < FINA.velMinima) return;
    for (const id of this.p.vida?.finas(moto.posicao, FINA.espaco) ?? []) {
      if (!this.finas.has(id)) {
        moto.grau.pontos += FINA.pontos;
        this.p.avisar(`Tirou fina! +${FINA.pontos}`);
        this.p.carreira.contar('finas');
      }
      this.finas.set(id, FINA.espera);
    }
  }

  private descerDaMoto(): void {
    const { avisar } = this.p;
    const { moto } = this.ativa;
    if (Math.abs(moto.velocidade) > M.velParaDescer || moto.grau.th > 0 || !moto.noChao) {
      avisar('Pare primeiro para descer');
      return;
    }
    const { x, y, z, angulo } = moto.posicao;
    const lugar = this.lugarLivre({ x, y, z, angulo }, 0.95);
    if (!lugar) {
      avisar('Sem espaço para descer aqui');
      return;
    }
    moto.colocar({ x, y, z, angulo });
    this.descer(lugar);
  }

  private descerDoCarro(): void {
    const { avisar, vida } = this.p;
    const { carro } = this;
    if (!carro) return;
    if (Math.abs(carro.velocidade) > K.velParaDescer) {
      avisar('Pare primeiro para descer');
      return;
    }
    const lugar = this.lugarLivre(carro.posicao, carro.ficha.larg / 2 + 0.6);
    if (!lugar) {
      avisar('Sem espaço para descer aqui');
      return;
    }
    this.descer(lugar);
    this.carro = null;
    vida?.largarCarro(carro);
  }

  private descer(lugar: Pose): void {
    const { cena, personagem, modeloPersonagem: boneco } = this.p;
    this.modo = 'pe';
    this.danca = null;
    boneco.reiniciarPose();
    boneco.usarCapacete(false);
    cena.add(boneco.raiz);
    personagem.ligarColisao(true);
    personagem.teleportar(lugar);
  }

  private buzinar(): void {
    if (this.modo !== 'moto' && this.modo !== 'carro') return;
    const { x, z } = this.jogador();
    this.p.audio.buzina(0, this.modo === 'moto');
    this.p.vida?.buzinar(x, z);
  }

  private chamarMoto(): void {
    const { personagem, avisar, lugarDeResgate } = this.p;
    if (this.modo === 'moto' || this.modo === 'carro') {
      // Em um veículo, serve para sair de um lugar onde ficou preso.
      const alvo = this.modo === 'carro' && this.carro ? this.carro : this.ativa.moto;
      if (Math.abs(alvo.velocidade) >= 2) return;
      if (lugarDeResgate) alvo.colocar(lugarDeResgate(alvo.posicao));
      else this.ativa.moto.voltarAoInicio();
      return;
    }
    if (this.modo !== 'pe' || !personagem.estado.noChao) return;
    const { moto } = this.motos[0]!;
    // Caída ali do lado, ela mesma ocuparia o lugar em que deve aparecer.
    if (moto.caida) moto.erguer();
    const { casa } = this;
    if (casa && dentroDoLocal(casa, personagem.posicao)) {
      // Moto não entra na sala: espera na vaga dela.
      moto.colocar(motoEm(casa.lar!));
      avisar('Sua moto está na frente de casa');
      return;
    }
    const lugar = this.lugarLivre(personagem.posicao, M.distanciaChamar);
    if (!lugar) {
      avisar('Sem espaço para a moto aqui');
      return;
    }
    moto.colocar(lugar);
    avisar('Sua moto chegou');
  }

  private motoPerto(): MotoNaRua | null {
    const a = this.p.personagem.posicao;
    const distancia = ({ moto: { posicao: b } }: MotoNaRua): number =>
      Math.abs(a.y - b.y) < ALCANCE_SUBIR ? Math.hypot(a.x - b.x, a.z - b.z) : Infinity;
    const perto = this.motos.filter((m) => distancia(m) < M.distanciaSubir);
    return perto.sort((x, y) => distancia(x) - distancia(y))[0] ?? null;
  }

  /** Procura em volta de `centro` um lugar sem parede no caminho, com chão embaixo e na mesma altura, para dar para subir de volta. */
  private lugarLivre(centro: Readonly<Pose>, distancia: number): Pose | null {
    const { mundo, personagem } = this.p;
    const meus = [personagem.colisor.handle, this.ativa.moto.colisor.handle, this.motos[0]!.moto.colisor.handle, this.carro?.colisor.handle];
    const ignorar = (c: RAPIER.Collider): boolean => !meus.includes(c.handle);
    // Esquerda, direita, trás e frente; em lugar apertado, como uma escadaria, as diagonais. Em quartos de meia-volta.
    for (const giro of [2, -2, 4, 0, 3, -3, 1, -1]) {
      const a = centro.angulo + (giro * Math.PI) / 4;
      const dir = { x: Math.sin(a), y: 0, z: Math.cos(a) };
      const alto = centro.y + 0.15 + P.altura / 2;
      const parede = mundo.castShape(
        { x: centro.x, y: alto, z: centro.z }, SEM_ROTACAO, dir, FORMA_LIVRE, 0, distancia, false,
        undefined, undefined, undefined, undefined, ignorar,
      );
      if (parede) continue;
      const x = centro.x + dir.x * distancia;
      const z = centro.z + dir.z * distancia;
      const chao = mundo.castRay(
        new RAPIER.Ray({ x, y: alto, z }, { x: 0, y: -1, z: 0 }), alto - centro.y + ALCANCE_SUBIR, true,
        undefined, undefined, undefined, undefined, ignorar,
      );
      if (chao) return { x, y: alto - chao.timeOfImpact, z, angulo: centro.angulo };
    }
    return null;
  }
}
