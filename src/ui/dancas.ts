import './dancas.css';
import { DANCAS } from '../config/dancas';
import { entreParenteses, servePara } from '../core/teclas';
import type { PassoDeDanca } from '../player/modelo';

/** Escolha da dança: clique, toque, teclas 1 a 0 ou controle. */
export class DancasUI {
  private readonly raiz = document.createElement('section');
  private aoFechar: ((passo: PassoDeDanca | null) => void) | null = null;

  /** `ativo`: falso com o jogo pausado. */
  constructor(pai: HTMLElement, private readonly ativo: () => boolean) {
    this.raiz.id = 'dancas';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Danças');
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      const alvo = e.target as Element;
      if (alvo === this.raiz) this.fechar();
      const botao = alvo.closest('button');
      if (botao) this.fechar(DANCAS[Number(botao.dataset['danca'] ?? -1)]?.id ?? null);
    });
    addEventListener('keydown', (e) => {
      if (!this.aberta || e.repeat || !this.ativo()) return;
      const n = /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1];
      if (n !== undefined) this.fechar(DANCAS[(Number(n) + 9) % 10]?.id ?? null);
      else if (servePara('dancar', e.code)) {
        // A mesma tecla fecha; o aperto não pode abrir de novo.
        e.stopImmediatePropagation();
        this.fechar();
      }
    }, true);
  }

  get aberta(): boolean {
    return this.aoFechar !== null;
  }

  abrir(aoFechar: (passo: PassoDeDanca | null) => void): void {
    this.aoFechar = aoFechar;
    this.raiz.innerHTML = `<div class="dn-caixa"><header><h2>Qual dança?</h2><button>Fechar${entreParenteses('dancar')}</button></header>
      <div class="dn-lista">${DANCAS.map((d, i) => `<button data-danca="${i}"><b>${(i + 1) % 10}</b>${d.nome}</button>`).join('')}</div></div>`;
    this.raiz.hidden = false;
    this.raiz.querySelector<HTMLElement>('[data-danca]')?.focus({ preventScroll: true });
  }

  fechar(passo: PassoDeDanca | null = null): void {
    const avisar = this.aoFechar;
    if (!avisar) return;
    this.aoFechar = null;
    this.raiz.hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    avisar(passo);
  }
}
