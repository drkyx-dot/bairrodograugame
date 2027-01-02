import { GRAU as G } from '../config/ajustes';
import type { ItemIlegal } from '../config/blitz';
import { DESAFIOS, REAIS_POR_PONTO, type Desafio, type Estatistica } from '../config/economia';
import { PROVA } from '../config/prova';
import { RADAR } from '../config/radares';
import type { Progresso } from '../core/save';
import { totalDasMultas, type Multa } from './radares';

/** Dinheiro, números do jogador e desafios. Sem tela. */
export class Carreira {
  /** Algo mudou desde a última gravação. */
  mudou = false;
  /** Avisado de tudo que conta para as missões, com o valor deste momento. */
  aoContar: (o: Estatistica, valor: number) => void = () => undefined;
  private rl = 0;
  private emPe = 0;

  constructor(
    public progresso: Progresso,
    private readonly avisar: (texto: string) => void,
  ) {}

  get dinheiro(): number {
    return this.progresso.dinheiro;
  }

  set dinheiro(valor: number) {
    this.progresso.dinheiro = Math.max(0, Math.floor(valor));
    this.mudou = true;
  }

  /** Durante o grau: conta o tempo de cada manobra. Só vale ao pousar. */
  noGrau(th: number, emPe: boolean, dt: number): void {
    if (th > G.anguloRL) this.rl += dt;
    if (emPe) this.emPe += dt;
  }

  /** Pousou sem cair: os pontos viram dinheiro. Devolve quanto. */
  pousou(tempo: number, pontos: number): number {
    const valor = Math.floor(pontos * REAIS_POR_PONTO);
    if (valor > 0) {
      this.dinheiro += valor;
      this.recorde('grauTempo', tempo);
      this.recorde('grauPontos', Math.floor(pontos));
      this.recorde('rlTempo', this.rl);
      this.recorde('emPeTempo', this.emPe);
    }
    const { rl, emPe } = this;
    this.rl = this.emPe = 0;
    if (valor > 0) {
      this.aoContar('grauTempo', tempo);
      this.aoContar('rlTempo', rl);
      this.aoContar('emPeTempo', emPe);
    }
    return valor;
  }

  /** Quanto custa a próxima tentativa da prova da CNH: a aula da Tia Neide paga a taxa. */
  get taxaDaProva(): number {
    return this.progresso.missoes.includes(PROVA.aula) ? 0 : PROVA.taxa;
  }

  multar(m: Multa): void {
    const { multas } = this.progresso;
    multas.push(m);
    if (multas.length > RADAR.maximo) multas.shift();
    this.mudou = true;
  }

  /** Põe na mochila. Devolve false se já tinha um igual. */
  guardar(item: ItemIlegal): boolean {
    const { mochila } = this.progresso;
    if (mochila.includes(item)) return false;
    mochila.push(item);
    this.mudou = true;
    return true;
  }

  /** Tira um item, ou esvazia a mochila. Devolve se havia o que tirar. */
  tirar(item?: ItemIlegal): boolean {
    const { mochila } = this.progresso;
    const fica = item ? mochila.filter((i) => i !== item) : [];
    if (fica.length === mochila.length) return false;
    this.progresso.mochila = fica;
    this.mudou = true;
    return true;
  }

  /** Paga uma multa (pelo lugar na lista) ou todas. Devolve quanto pagou, ou null se faltou dinheiro. */
  pagarMultas(qual: number | 'todas'): number | null {
    const { multas } = this.progresso;
    const escolhidas = qual === 'todas' ? [...multas] : multas.slice(qual, qual + 1);
    const total = totalDasMultas(escolhidas);
    if (total === 0 || total > this.dinheiro) return null;
    this.progresso.multas = multas.filter((m) => !escolhidas.includes(m));
    this.dinheiro -= total;
    return total;
  }

  caiu(): void {
    this.rl = this.emPe = 0;
  }

  /** Mais um: entrega, venda, fina, golpe ou fuga. */
  contar(o: Estatistica): void {
    this.registrar(o, this.progresso.estatisticas[o] + 1);
    this.aoContar(o, 1);
  }

  /** Próximo desafio da lista, com quanto já foi feito. */
  get proximo(): { desafio: Desafio; feito: number } | null {
    const desafio = DESAFIOS.find((d) => !this.progresso.desafios.includes(d.id));
    return desafio ? { desafio, feito: this.progresso.estatisticas[desafio.conta] } : null;
  }

  private recorde(o: Estatistica, valor: number): void {
    if (valor > this.progresso.estatisticas[o]) this.registrar(o, valor);
  }

  private registrar(o: Estatistica, valor: number): void {
    const { estatisticas, desafios } = this.progresso;
    estatisticas[o] = valor;
    this.mudou = true;
    let premio = 0;
    let ultimo = '';
    for (const d of DESAFIOS) {
      if (d.conta !== o || valor < d.meta || desafios.includes(d.id)) continue;
      desafios.push(d.id);
      premio += d.premio;
      ultimo = d.nome;
    }
    if (premio === 0) return;
    this.dinheiro += premio;
    this.avisar(`Desafio cumprido: ${ultimo}! +R$ ${premio.toLocaleString('pt-BR')}`);
  }
}
