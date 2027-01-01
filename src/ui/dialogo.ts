import './dialogo.css';
import type { PersonagemMissao } from '../config/missoes';
import { porToque, servePara, tecla } from '../core/teclas';

/** Além da tecla de entrar, estas passam a fala; menos se o jogador as pôs para pausar. */
const TECLAS = new Set(['Enter', 'NumpadEnter', 'Space']);
const continua = (codigo: string): boolean => servePara('entrar', codigo) || (TECLAS.has(codigo) && !servePara('pausa', codigo));
/** Logo que a fala aparece, ignora apertos por este tempo (ms), para ninguém pular sem ler. */
const ESPERA = 250;

/** Conversa com um personagem, uma fala por vez. O jogo espera. */
export class DialogoUI {
  private readonly raiz = document.createElement('section');
  private readonly nome = document.createElement('b');
  private readonly texto = document.createElement('p');
  private readonly dica = document.createElement('small');
  private falas: readonly string[] = [];
  private indice = 0;
  private desde = 0;
  private personagem: PersonagemMissao | null = null;
  private aoTerminar: (() => void) | null = null;

  /** `ativo`: falso com o jogo pausado, quando as teclas são do menu. */
  constructor(pai: HTMLElement, private readonly ativo: () => boolean) {
    this.raiz.id = 'dialogo';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Conversa');
    this.texto.setAttribute('aria-live', 'polite');
    this.raiz.append(this.nome, this.texto, this.dica);
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    addEventListener('keydown', (e) => {
      if (this.aberto && !e.repeat && continua(e.code)) this.avancar();
    });
    addEventListener('pointerdown', () => this.avancar());
  }

  get aberto(): boolean {
    return this.aoTerminar !== null;
  }

  abrir(personagem: PersonagemMissao, falas: readonly string[], aoTerminar: () => void): void {
    this.personagem = personagem;
    this.falas = falas;
    this.indice = 0;
    this.aoTerminar = aoTerminar;
    this.dica.textContent = porToque() ? 'Toque para continuar' : `${tecla('entrar')} ou clique: continuar`;
    this.raiz.hidden = false;
    this.mostrar();
  }

  fechar(): void {
    this.aoTerminar = null;
    this.raiz.hidden = true;
  }

  /** Passa para a próxima fala, se a atual já deu tempo de ler. */
  avancar(): void {
    if (!this.aberto || !this.ativo() || performance.now() - this.desde < ESPERA) return;
    if (++this.indice < this.falas.length) {
      this.mostrar();
      return;
    }
    const avisar = this.aoTerminar;
    this.fechar();
    avisar?.();
  }

  private mostrar(): void {
    this.desde = performance.now();
    const fala = this.falas[this.indice] ?? '';
    const minha = fala.startsWith('>');
    this.nome.textContent = minha ? 'Você' : (this.personagem?.nome ?? '');
    this.nome.style.background = minha ? '#17a7a0' : (this.personagem?.cor ?? '');
    this.texto.textContent = minha ? fala.slice(1).trim() : fala;
  }
}
