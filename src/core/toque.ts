import { ALAVANCA as L, BOTOES_TOQUE, TOQUE as T, VIBRA, type Botao, type ModoToque } from '../config/toque';
import type { Acao } from '../config/controles';
import { limitar } from './matematica';
import type { Disposicao, Ret } from './toque-disposicao';

/** Forças da alavanca, de 0 a 1. */
export interface ForcasAlavanca { puxar: number; gas: number; freioTraseiro: number }

const COMECO_DO_FREIO = L.gasFirme + L.gas + L.neutro;
/** Curso inteiro para baixo, a partir do gás cheio (px, na unidade 1). */
export const CURSO = COMECO_DO_FREIO + L.freio;

/** `p` é quanto o dedo desceu a partir do gás cheio; negativo é a parte do puxão. Escreve em `saida`. */
export function lerAlavanca(p: number, saida: ForcasAlavanca): ForcasAlavanca {
  saida.puxar = limitar(-p / (L.puxar - L.puxarFirme), 0, 1);
  saida.gas = 1 - limitar((p - L.gasFirme) / L.gas, 0, 1);
  saida.freioTraseiro = limitar((p - COMECO_DO_FREIO) / L.freio, 0, 1) ** L.curvaFreio;
  return saida;
}

interface Dedo {
  tipo: 'eixo' | 'alavanca' | 'botao' | 'camera';
  botao: Botao | null;
  /** Centro do analógico ou último ponto da câmera; na alavanca, `y0` é a altura do gás cheio. */
  x0: number;
  y0: number;
  escala: number;
  /** Alavanca: quanto o dedo desceu a partir do gás cheio (px, na unidade 1). */
  curso: number;
}

const dentro = (r: Ret, x: number, y: number, folga: number): boolean =>
  x >= r.x - folga && y >= r.y - folga && x <= r.x + r.larg + folga && y <= r.y + r.alt + folga;

export const BOTOES = Object.keys(BOTOES_TOQUE) as Botao[];

/** Vibra, se o aparelho souber. */
export function vibrar(ms: number): void {
  if (ms > 0 && typeof navigator !== 'undefined') navigator.vibrate?.(ms);
}

/** Duração da vibração de uma batida com força de 0 a 1; 0 se for fraca demais. */
export const vibraDaBatida = (forca: number): number =>
  forca < VIBRA.forcaMinima ? 0 : Math.round(VIBRA.batidaMin + (VIBRA.batidaMax - VIBRA.batidaMin) * limitar(forca, 0, 1));

/**
 * Os controles na tela, sem desenho nem página: recebe dedos em pixels e vira forças, eixo, giro e apertos.
 * Cada dedo tem um dono só, então um não atrapalha o outro.
 */
export class ControlesToque {
  /** Mudou algo que se vê: quem desenha olha isto uma vez por quadro. */
  mudou = true;
  menuAberto = false;
  modo: ModoToque = 'pe';
  noGrau = false;
  temAcao = false;
  /** Analógico: x para a direita, y para a frente, de -1 a 1. */
  readonly eixo = { x: 0, y: 0 };
  /** Centro do analógico e lugar do dedo nele, para desenhar. */
  readonly base = { ligada: false, x: 0, y: 0, dedoX: 0, dedoY: 0 };
  readonly alavanca: ForcasAlavanca = { puxar: 0, gas: 0, freioTraseiro: 0 };
  sensibilidade = 1;
  aoApertar: (acao: Acao) => void = () => undefined;
  /** Um botão foi tocado (para vibrar). */
  aoTocar: () => void = () => undefined;
  private disposicao: Disposicao | null = null;
  private readonly lida: ForcasAlavanca = { puxar: 0, gas: 0, freioTraseiro: 0 };
  private readonly dedos = new Map<number, Dedo>();
  private giroX = 0;
  private giroY = 0;
  private maoSolta = false;

  /** Tela nova: os dedos antigos não valem mais. */
  arrumar(d: Disposicao): void {
    this.disposicao = d;
    this.soltarTudo();
  }

  /** Situação do jogo agora. Chame a cada quadro: só faz algo quando muda. */
  situar(modo: ModoToque, noGrau: boolean, temAcao: boolean): void {
    if (modo === this.modo && noGrau === this.noGrau && temAcao === this.temAcao) return;
    const trocou = modo !== this.modo;
    this.modo = modo;
    this.noGrau = noGrau;
    this.temAcao = temAcao;
    if (!noGrau) this.maoSolta = false;
    // Trocou de veículo, ou o botão sumiu debaixo do dedo: nada fica preso. O polegar da direção continua valendo.
    for (const [id, d] of this.dedos) if (d.botao && (trocou || !this.visivel(d.botao))) this.dedos.delete(id);
    if (trocou) this.eixo.x = this.eixo.y = 0;
    this.juntar();
  }

  visivel(b: Botao): boolean {
    const f = BOTOES_TOQUE[b];
    return f.modos.includes(this.modo) && (!f.noGrau || this.noGrau) && (b !== 'acao' || this.temAcao)
      && (this.menuAberto || !this.disposicao?.menu.includes(b));
  }

  /** Está sendo tocado, ou ligado? */
  apertado(b: Botao): boolean {
    if (b === 'umaMao') return this.maoSolta;
    if (b === 'mais') return this.menuAberto;
    for (const d of this.dedos.values()) if (d.botao === b) return true;
    return false;
  }

  lugar(b: Botao): Ret {
    const d = this.disposicao!;
    return b === 'acao' && this.modo === 'pe' ? d.acaoAPe : d.botoes[b];
  }

  desceu(id: number, x: number, y: number): void {
    const d = this.disposicao;
    if (!d) return;
    const botao = this.botaoEm(x, y);
    if (botao) {
      this.pegarBotao(id, botao, y, d);
      return;
    }
    this.menuAberto = false;
    const noEixo = dentro(d.area, x, y, 0) && !this.temDedo('eixo');
    this.dedos.set(id, { tipo: noEixo ? 'eixo' : 'camera', botao: null, x0: x, y0: y, escala: d.unidade, curso: 0 });
    if (noEixo) this.porBase(x, y, x, y);
    this.juntar();
  }

  andou(id: number, x: number, y: number): void {
    const dedo = this.dedos.get(id);
    if (!dedo) return;
    if (dedo.tipo === 'camera') {
      this.giroX += (x - dedo.x0) * T.camera;
      this.giroY += (y - dedo.y0) * T.camera;
      dedo.x0 = x;
      dedo.y0 = y;
    } else if (dedo.tipo === 'eixo') this.moverEixo(dedo, x, y);
    else if (dedo.tipo === 'alavanca') this.moverAlavanca(dedo, y);
    else if (!dentro(this.lugar(dedo.botao!), x, y, T.folga * 2)) {
      // Saiu do botão: solta. Se entrou em outro de segurar, passa para ele.
      this.dedos.delete(id);
      const outro = this.botaoEm(x, y);
      const tipo = outro && BOTOES_TOQUE[outro].tipo;
      if (outro && (tipo === 'segura' || tipo === 'alavanca')) this.pegarBotao(id, outro, y, this.disposicao!);
      else this.juntar();
    }
  }

  /** O dedo saiu da tela, ou o navegador cancelou o toque. */
  subiu(id: number): void {
    if (this.dedos.delete(id)) this.juntar();
  }

  /** Janela aberta, pausa, perda de foco, tela girada: nada continua apertado. */
  soltarTudo(): void {
    this.dedos.clear();
    this.giroX = this.giroY = 0;
    this.maoSolta = this.menuAberto = false;
    this.juntar();
  }

  forca(acao: Acao): number {
    const { modo, alavanca } = this;
    if (acao === 'umaMao') return this.maoSolta ? 1 : 0;
    // A pé, empurrar até o fim corre.
    if (modo === 'pe' && acao === 'freioTraseiro') return Math.hypot(this.eixo.x, this.eixo.y) >= T.correr ? 1 : 0;
    for (const d of this.dedos.values()) if (d.tipo === 'botao' && BOTOES_TOQUE[d.botao!].acao === acao) return 1;
    if (acao === 'frente') return alavanca.gas;
    if (modo !== 'moto') return 0;
    return acao === 'puxar' ? alavanca.puxar : acao === 'freioTraseiro' ? alavanca.freioTraseiro : 0;
  }

  /** Guidão de -1 a 1, mais suave perto do centro. */
  guidao(): number {
    const { x } = this.eixo;
    return Math.sign(x) * Math.abs(x) ** T.curvaGuidao;
  }

  /** Giro pedido para a câmera desde a última vez, somado em `saida` (radianos). */
  somarGiro(saida: { x: number; y: number }, sentidoY = 1): void {
    saida.x += this.giroX * this.sensibilidade;
    saida.y += this.giroY * this.sensibilidade * sentidoY;
    this.giroX = this.giroY = 0;
  }

  private temDedo(tipo: Dedo['tipo']): boolean {
    for (const d of this.dedos.values()) if (d.tipo === tipo) return true;
    return false;
  }

  /** O botão visível mais perto do dedo, com uma folga. O menu aberto fica por cima dos outros. */
  private botaoEm(x: number, y: number): Botao | null {
    const menu = this.disposicao!.menu;
    let melhor: Botao | null = null;
    let menor = Infinity;
    for (const b of BOTOES) {
      if (!this.visivel(b)) continue;
      const r = this.lugar(b);
      if (!dentro(r, x, y, T.folga)) continue;
      const longe = Math.hypot(x - limitar(x, r.x, r.x + r.larg), y - limitar(y, r.y, r.y + r.alt)) - (menu.includes(b) ? T.folga * 2 : 0);
      if (longe < menor) [menor, melhor] = [longe, b];
    }
    return melhor;
  }

  private pegarBotao(id: number, botao: Botao, y: number, d: Disposicao): void {
    const { tipo, acao } = BOTOES_TOQUE[botao];
    this.aoTocar();
    if (tipo === 'alavanca') {
      const comeco = botao === 'grau' ? -L.puxar : 0;
      const sobra = d.tela.alt - d.tela.baixo - T.folga - y;
      const escala = limitar(sobra / (CURSO - comeco), d.unidade * L.encolherAte, d.unidade);
      const dedo: Dedo = { tipo: 'alavanca', botao, x0: 0, y0: y - comeco * escala, escala, curso: comeco };
      this.dedos.set(id, dedo);
    } else if (tipo === 'trava') this.maoSolta = !this.maoSolta;
    else if (tipo === 'segura' || tipo === 'aperta') this.dedos.set(id, { tipo: 'botao', botao, x0: 0, y0: 0, escala: 1, curso: 0 });
    this.menuAberto = tipo === 'menu' && !this.menuAberto;
    if (acao && tipo !== 'trava') this.aoApertar(acao);
    this.juntar();
  }

  private moverAlavanca(dedo: Dedo, y: number): void {
    const topo = dedo.botao === 'grau' ? -L.puxar : 0;
    const p = (y - dedo.y0) / dedo.escala;
    // Passou de uma das pontas: o zero acompanha, para a volta responder na hora.
    const preso = limitar(p, topo, CURSO);
    if (preso !== p) dedo.y0 = y - preso * dedo.escala;
    dedo.curso = preso;
    this.lerAlavancas();
  }

  private moverEixo(dedo: Dedo, x: number, y: number): void {
    // Em veículo só vale o lado: subir ou descer o polegar não enfraquece a curva.
    const aPe = this.modo === 'pe';
    const raio = (aPe ? T.raioAndar : T.raioGuidao) * dedo.escala;
    const dx = x - dedo.x0;
    const dy = aPe ? y - dedo.y0 : 0;
    const longe = Math.hypot(dx, dy);
    if (longe > raio) {
      dedo.x0 += dx * (1 - raio / longe);
      dedo.y0 += dy * (1 - raio / longe);
    }
    const parte = Math.min(1, longe / raio);
    const forca = parte <= T.zonaMorta ? 0 : (parte - T.zonaMorta) / (1 - T.zonaMorta);
    this.eixo.x = longe > 0 ? (dx / longe) * forca : 0;
    this.eixo.y = dy !== 0 ? (-dy / longe) * forca : 0;
    this.porBase(dedo.x0, dedo.y0, x, aPe ? y : dedo.y0);
    this.mudou = true;
  }

  /** Com dois dedos em alavancas, vale a maior força de cada uma. */
  private lerAlavancas(): void {
    const { alavanca: a, lida } = this;
    a.puxar = a.gas = a.freioTraseiro = 0;
    for (const d of this.dedos.values()) {
      if (d.tipo !== 'alavanca') continue;
      lerAlavanca(d.curso, lida);
      a.puxar = Math.max(a.puxar, lida.puxar);
      a.gas = Math.max(a.gas, lida.gas);
      a.freioTraseiro = Math.max(a.freioTraseiro, lida.freioTraseiro);
    }
    this.mudou = true;
  }

  private porBase(x: number, y: number, dedoX: number, dedoY: number): void {
    const { base } = this;
    base.ligada = true;
    base.x = x;
    base.y = y;
    base.dedoX = dedoX;
    base.dedoY = dedoY;
  }

  /** Refaz as forças conforme os dedos que restaram. */
  private juntar(): void {
    this.lerAlavancas();
    if (!this.temDedo('eixo')) {
      this.eixo.x = this.eixo.y = 0;
      this.base.ligada = false;
    }
  }
}
