import { CIDADE as C } from '../config/cidade';
import { GPS as G, RUAS_HORIZONTAIS, RUAS_VERTICAIS } from '../config/mapa';
import { FIM } from '../config/mundo';
import { diferencaAngulo, limitar } from '../core/matematica';
import { projetarNaMalha, rotaNaMalha } from '../world/malha';

/** GPS do jogador: guarda o destino, a rota pelas ruas e a próxima curva. Sem tela nem física. */

interface Ponto {
  x: number;
  z: number;
}

export interface DestinoGps extends Ponto {
  nome: string;
  /** Qual lugar da lista do mapa é este, se for um deles. */
  id?: string;
}

export interface QuemAnda extends Ponto {
  angulo: number;
  velocidade: number;
}

export type Manobra = 'reto' | 'direita' | 'esquerda' | 'retorno' | 'chegada';

export interface Instrucao {
  manobra: Manobra;
  /** Metros até a manobra. */
  metros: number;
  /** Rua em que se entra; vazio se não houver manobra. */
  rua: string;
}

const GRAU = Math.PI / 180;
const direcao = (de: Ponto, para: Ponto): number => Math.atan2(para.x - de.x, para.z - de.z);
const distancia = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.z - b.z);

/** Nome da rua que passa em um ponto da malha, seguindo o ângulo. */
export function nomeDaVia(x: number, z: number, angulo: number): string {
  if (z < -C.meiaRua) return 'Estrada da Serra';
  if (x < -C.meiaRua) return 'Morro do Varal';
  if (z > FIM + C.meiaRua) return 'Praia do Coqueiral';
  const aoLongoDeX = Math.abs(Math.sin(angulo)) > 0.7;
  const nomes = aoLongoDeX ? RUAS_HORIZONTAIS : RUAS_VERTICAIS;
  return nomes[limitar(Math.round((aoLongoDeX ? z : x) / C.passo), 0, C.quadras)]!;
}

/** Nome da rua mais próxima de qualquer ponto do mundo. */
export function ruaPerto(p: Ponto): string {
  const m = projetarNaMalha(p);
  return nomeDaVia(m.x, m.z, m.angulo);
}

/** Em volta do ponto dá para sair da rua: serra e praia. */
const terrenoAberto = (p: Ponto): boolean => p.z < -C.meiaRua || p.z > FIM + C.meiaRua;

interface Curva {
  /** Índice, na rota, da esquina em que se vira. */
  ponto: number;
  manobra: 'direita' | 'esquerda';
  rua: string;
}

/** Esquinas em que é preciso virar. Virar à direita diminui o ângulo. */
export function curvasDaRota(rota: readonly Ponto[]): Curva[] {
  const curvas: Curva[] = [];
  for (let i = 1; i < rota.length - 1; i++) {
    const p = rota[i]!;
    const depois = rota[i + 1]!;
    const saida = direcao(p, depois);
    const giro = diferencaAngulo(direcao(rota[i - 1]!, p), saida);
    if (Math.abs(giro) < G.giroCurva * GRAU) continue;
    curvas.push({ ponto: i, manobra: giro < 0 ? 'direita' : 'esquerda', rua: nomeDaVia((p.x + depois.x) / 2, (p.z + depois.z) / 2, saida) });
  }
  return curvas;
}

/** A mesma conta para a rota e para as distâncias da lista do mapa: os dois números precisam bater. */
const tracar = (de: Ponto & { angulo?: number }, para: Ponto, emCarro: boolean): Ponto[] => rotaNaMalha(de, para, {
  escada: emCarro ? G.escadaCarro : G.escada, meiaVolta: G.meiaVolta, ...(de.angulo === undefined ? {} : { angulo: de.angulo }),
});

/** Distância pelas ruas, contando o pedaço fora delas nas duas pontas. */
export function distanciaPelasRuas(de: Ponto & { angulo?: number }, para: Ponto, emCarro = false): number {
  const rota = tracar(de, para, emCarro);
  let total = distancia(de, rota[0]!) + distancia(rota.at(-1)!, para);
  for (let i = 1; i < rota.length; i++) total += distancia(rota[i - 1]!, rota[i]!);
  // Vizinho de quadra ou de calçada: a linha reta já basta quando nem precisa ir até a rua.
  return distancia(de, para) < G.chegada ? distancia(de, para) : total;
}

export class Gps {
  /** Destino que o jogador marcou no mapa. Enquanto existir, vale mais que o do trabalho. */
  marcado: DestinoGps | null = null;
  /** Para onde a rota atual leva. */
  destino: DestinoGps | null = null;
  /** Pontos no meio das ruas, do começo ao fim. */
  rota: readonly Ponto[] = [];
  /** Onde o jogador está na rota: depois do ponto `trecho`, em `aqui`. */
  trecho = 0;
  readonly aqui = { x: 0, z: 0 };
  /** Metros que faltam até o destino. */
  falta = 0;
  readonly instrucao: Instrucao = { manobra: 'reto', metros: 0, rua: '' };
  /** Quantas rotas já foram calculadas (para conferir que não é a cada quadro). */
  calculos = 0;

  private curvas: Curva[] = [];
  /** Metros de cada ponto da rota até o fim dela. */
  private ateOFim: number[] = [];
  private espera = 0;
  private desdeNova = Infinity;
  private emCarro = false;

  marcar(destino: DestinoGps): void {
    this.marcado = { ...destino };
    this.espera = 0;
  }

  tirar(): void {
    this.marcado = null;
    this.espera = 0;
  }

  /**
   * Chame a cada quadro. `trabalho` é o destino da missão, entrega ou corrida já aceita.
   * Devolve o destino marcado no instante em que o jogador chega nele.
   */
  passo(eu: QuemAnda, trabalho: DestinoGps | null, emCarro: boolean, dt: number): DestinoGps | null {
    this.espera -= dt;
    this.desdeNova += dt;
    if (this.espera > 0) return null;
    this.espera = 1 / G.vezesPorSegundo;

    const alvo = this.marcado ?? trabalho;
    if (!alvo) {
      if (this.destino) this.limpar();
      return null;
    }
    this.acompanhar(eu, alvo, emCarro);
    if (!this.chegou(eu)) return null;
    this.instrucao.manobra = 'chegada';
    this.instrucao.metros = 0;
    this.instrucao.rua = '';
    // Chegar ao ponto do trabalho é assunto do trabalho: ele mesmo avisa e troca o destino.
    if (!this.marcado) return null;
    const { marcado } = this;
    this.tirar();
    this.limpar();
    return marcado;
  }

  private acompanhar(eu: QuemAnda, alvo: DestinoGps, emCarro: boolean): void {
    const outro = !this.destino || this.destino.nome !== alvo.nome || this.destino.id !== alvo.id;
    const mudou = outro || distancia(this.destino!, alvo) > G.destinoMudou || this.emCarro !== emCarro;
    if (outro || (mudou && this.desdeNova > G.esperaNova)) this.calcular(eu, alvo, emCarro);
    const longe = this.localizar(eu);
    if (longe > G.foraDaRota && this.desdeNova > G.esperaNova && longe > projetarNaMalha(eu).distancia + G.outraRua) {
      this.calcular(eu, alvo, emCarro);
      this.localizar(eu);
    }
    this.instruir(eu);
  }

  private calcular(eu: QuemAnda, alvo: DestinoGps, emCarro: boolean): void {
    this.destino = { ...alvo };
    this.emCarro = emCarro;
    this.rota = tracar(eu, alvo, emCarro);
    this.curvas = curvasDaRota(this.rota);
    this.ateOFim = this.rota.map(() => 0);
    for (let i = this.rota.length - 2; i >= 0; i--) {
      this.ateOFim[i] = this.ateOFim[i + 1]! + distancia(this.rota[i]!, this.rota[i + 1]!);
    }
    this.desdeNova = 0;
    this.calculos++;
  }

  /** Acha o ponto da rota mais perto do jogador e devolve a distância até ele. */
  private localizar(eu: Ponto): number {
    let menor = Infinity;
    if (this.rota.length === 1) {
      this.trecho = 0;
      this.aqui.x = this.rota[0]!.x;
      this.aqui.z = this.rota[0]!.z;
      menor = distancia(eu, this.aqui);
    }
    for (let i = 0; i < this.rota.length - 1; i++) {
      const a = this.rota[i]!;
      const b = this.rota[i + 1]!;
      const dx = b.x - a.x;
      const dz = b.z - a.z;
      const t = limitar(((eu.x - a.x) * dx + (eu.z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
      const x = a.x + dx * t;
      const z = a.z + dz * t;
      const d = Math.hypot(eu.x - x, eu.z - z);
      // Na esquina os dois trechos empatam: vale o de depois.
      if (d > menor + 1e-6) continue;
      menor = d;
      this.trecho = i;
      this.aqui.x = x;
      this.aqui.z = z;
    }
    this.falta = menor + this.ateOPonto(this.rota.length - 1) + distancia(this.rota.at(-1)!, this.destino!);
    return menor;
  }

  /** Metros pela rota, de onde o jogador está até o ponto `i`. */
  private ateOPonto(i: number): number {
    const seguinte = Math.min(this.trecho + 1, this.rota.length - 1);
    return distancia(this.aqui, this.rota[seguinte]!) + this.ateOFim[seguinte]! - this.ateOFim[i]!;
  }

  private instruir(eu: QuemAnda): void {
    const { instrucao, rota, trecho } = this;
    const seguinte = rota[trecho + 1];
    if (seguinte && eu.velocidade > G.velocidadeRetorno
      && Math.abs(diferencaAngulo(eu.angulo, direcao(rota[trecho]!, seguinte))) > G.giroRetorno * GRAU) {
      instrucao.manobra = 'retorno';
      instrucao.metros = 0;
      instrucao.rua = '';
      return;
    }
    const curva = this.curvas.find((c) => c.ponto > trecho);
    instrucao.manobra = curva?.manobra ?? 'reto';
    instrucao.metros = curva ? this.ateOPonto(curva.ponto) : this.falta;
    instrucao.rua = curva?.rua ?? '';
  }

  private chegou(eu: Ponto): boolean {
    const { destino } = this;
    if (!destino) return false;
    if (distancia(eu, destino) < G.chegada) return true;
    const naRua = this.rota.at(-1)!;
    return !terrenoAberto(destino) && distancia(naRua, destino) > G.chegada && distancia(eu, naRua) < G.chegadaNaRua;
  }

  private limpar(): void {
    this.destino = null;
    this.rota = [];
    this.curvas = [];
    this.ateOFim = [];
    this.trecho = 0;
    this.falta = 0;
  }
}

/** Distância para a tela: "40 m", "1,2 km". */
export const metros = (m: number): string =>
  m < 995 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;

export function textoDaInstrucao({ manobra, metros: m }: Instrucao): string {
  if (manobra === 'chegada') return 'É aqui';
  if (manobra === 'retorno') return 'Faça o retorno';
  if (manobra === 'reto') return 'Siga em frente';
  return `Vire à ${manobra} ${m < G.agora ? 'agora' : `em ${metros(m)}`}`;
}
