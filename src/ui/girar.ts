import { LARGURA_EM_PE } from '../config/telas';

/** Convite para deitar o celular. Enquanto está na tela, o jogo espera; ao girar, ele continua sozinho. */
export class GirarUI {
  private readonly raiz = document.createElement('section');
  private readonly emPe = matchMedia(`(orientation: portrait) and (max-width: ${LARGURA_EM_PE - 1}px)`);

  constructor(pai: HTMLElement, aoPausar: () => void) {
    this.raiz.id = 'girar';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Gire o aparelho');
    this.raiz.innerHTML = `
      <svg viewBox="0 0 200 200" aria-hidden="true">
        <g fill="none" stroke="#fff8ec" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">
          <path d="M100 18a82 82 0 0 1 82 82M168 86l14 15 13-16"/><path d="M100 182a82 82 0 0 1-82-82M32 114l-14-15-13 16"/></g>
        <g class="aparelho"><rect x="46" y="68" width="108" height="64" rx="11" fill="#fff8ec"/><rect x="56" y="74" width="88" height="52" rx="4" fill="#8fc9d6"/>
          <path d="M56 116h88v6a4 4 0 0 1-4 4H60a4 4 0 0 1-4-4z" fill="#4f5963"/>
          <g fill="none" stroke="#0d2f33" stroke-width="4"><circle cx="86" cy="110" r="7"/><circle cx="108" cy="92" r="7"/></g>
          <path d="M86 110l8-15 14-3M97 94l6-11 7-2" fill="none" stroke="#ff5a3c" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>
      </svg>
      <h2>Gire o aparelho</h2><p>O jogo é com a tela deitada. Ele espera por você.</p>
      <p class="menor">Não girou? Desligue o bloqueio de rotação do aparelho.</p><button>Abrir a pausa</button>`;
    this.raiz.querySelector('button')!.addEventListener('click', aoPausar);
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
  }

  get aberto(): boolean {
    return !this.raiz.hidden;
  }

  /** `podeAbrir`: jogando em aparelho de toque, sem outra janela na frente. Devolve true quando acabou de aparecer. */
  atualizar(podeAbrir: boolean): boolean {
    const abrir = podeAbrir && this.emPe.matches;
    if (abrir === this.aberto) return false;
    this.raiz.hidden = !abrir;
    return abrir;
  }
}
