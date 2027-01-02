import './destravar.css';
import { DESTRAVAR } from '../config/destravar';
import { porToque, servePara, tecla } from '../core/teclas';
import { Fechadura } from '../gameplay/destravar';

const R = 84;
const TAU = Math.PI * 2;
const ponto = (v: number, r: number): string => `${(Math.sin(v * TAU) * r).toFixed(2)} ${(-Math.cos(v * TAU) * r).toFixed(2)}`;
const arco = (de: number, tam: number, r: number): string => `M${ponto(de, r)}A${r} ${r} 0 ${tam > 0.5 ? 1 : 0} 1 ${ponto(de + tam, r)}`;
/** O mesmo aperto que abriu o minigame não pode valer como a primeira tentativa (s). */
const ESPERA = 0.35;
/** Depois do fim, mostra o resultado por este tempo (s). */
const FIM = 0.75;

/** O minigame da fechadura: um cilindro visto de frente, com o ponteiro rodando. */
export class DestravarUI {
  private readonly raiz = document.createElement('section');
  private jogo: Fechadura | null = null;
  private acabou: ((r: 'abriu' | 'alarme' | null) => void) | null = null;
  private desde = 0;
  private sobra = 0;
  aoSoar: (som: 'certo' | 'errou' | 'abriu') => void = () => undefined;

  /** `ativo`: falso com o jogo pausado. */
  constructor(pai: HTMLElement, private readonly ativo: () => boolean) {
    this.raiz.id = 'destravar';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Destravar');
    this.raiz.innerHTML = `<div class="dt-caixa"><h2></h2><p></p>
      <svg viewBox="-112 -112 224 224" aria-hidden="true">
        <circle class="dt-corpo" r="104"/><circle class="dt-trilho" r="${R}"/><path class="dt-verde"/>
        <circle class="dt-miolo" r="62"/><g class="dt-chave"><path d="M0 -40V34M-9 34H9M0 -26L8 -32M0 -12L9 -18"/></g>
        <g class="dt-ponteiro"><path d="M0 ${-R - 15}V${-R + 17}"/><circle cy="${-R}" r="5"/></g></svg>
      <div class="dt-pinos"></div><div class="dt-tempo"><i></i></div><small></small></div>`;
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    addEventListener('keydown', (e) => {
      if (!this.aberto || e.repeat || servePara('pausa', e.code)) return;
      if (['Space', 'Enter', 'NumpadEnter'].includes(e.code) || servePara('entrar', e.code) || servePara('celular', e.code)) this.apertar();
    });
    addEventListener('pointerdown', () => this.apertar());
  }

  get aberto(): boolean {
    return this.jogo !== null;
  }

  abrir(tipo: 'moto' | 'carro', comMixa: boolean, acabou: (r: 'abriu' | 'alarme' | null) => void): void {
    this.jogo = new Fechadura(tipo, comMixa);
    this.acabou = acabou;
    this.desde = this.sobra = 0;
    this.pegar('h2').textContent = tipo === 'moto' ? 'Destravando a moto' : 'Destravando o carro';
    this.pegar('p').textContent = comMixa ? 'Com a chave mixa, a parte verde é maior' : 'Pare o ponteiro na parte verde';
    this.pegar('small').textContent = porToque() ? 'Toque na hora certa' : `Espaço ou clique na hora certa. ${tecla('pausa')}: desistir`;
    this.pegar('.dt-pinos').innerHTML = '<i></i>'.repeat(this.jogo.pinos);
    this.raiz.className = '';
    this.raiz.hidden = false;
    this.desenhar();
  }

  /** Desiste sem barulho. */
  desistir(): void {
    if (!this.jogo?.fim) this.terminar(null);
  }

  apertar(): void {
    const { jogo } = this;
    if (!jogo || jogo.fim || !this.ativo() || this.desde < ESPERA) return;
    const r = jogo.apertar();
    if (!r) return;
    this.aoSoar(jogo.fim === 'abriu' ? 'abriu' : r);
    this.raiz.className = '';
    // Lido de propósito: reinicia a animação.
    void this.raiz.offsetWidth;
    this.raiz.className = r;
    this.desenhar();
  }

  atualizar(dt: number): void {
    const { jogo } = this;
    if (!jogo) return;
    this.desde += dt;
    jogo.passo(dt);
    if (jogo.fim) {
      this.raiz.className = jogo.fim;
      this.sobra += dt;
      if (this.sobra > FIM) this.terminar(jogo.fim);
    }
    if (this.jogo) this.desenhar();
  }

  private terminar(r: 'abriu' | 'alarme' | null): void {
    const { acabou } = this;
    this.jogo = this.acabou = null;
    this.raiz.hidden = true;
    acabou?.(r);
  }

  private desenhar(): void {
    const j = this.jogo!;
    this.pegar('.dt-ponteiro').setAttribute('transform', `rotate(${(j.ponteiro * 360).toFixed(1)})`);
    this.pegar('.dt-verde').setAttribute('d', arco(j.verde.de, j.verde.tam, R));
    this.pegar('.dt-chave').setAttribute('transform', `rotate(${((j.pino / j.pinos) * 90).toFixed(0)})`);
    [...this.pegar('.dt-pinos').children].forEach((p, i) => p.classList.toggle('solto', i < j.pino));
    this.pegar('.dt-tempo i').style.transform = `scaleX(${Math.max(0, j.tempo / DESTRAVAR.jogo.tempo).toFixed(3)})`;
    this.raiz.classList.toggle('ultima', j.erros >= DESTRAVAR.jogo.erros && !j.fim);
  }

  private pegar(s: string): HTMLElement {
    return this.raiz.querySelector<HTMLElement>(s)!;
  }
}
