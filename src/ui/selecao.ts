import './selecao.css';
import { enquadrarSelecao, JOGAVEIS, SELECAO, type IdPersonagem, type Jogavel } from '../config/personagens';

const ficha = ({ id, titulo, nome, notas }: Jogavel): string => `
  <button class="sl-ficha ${id}" role="radio" data-quem="${id}" aria-label="${nome}, ${titulo.toLowerCase()}">
    <b>${titulo}</b><em>${nome}</em>
    <span class="sl-notas">${notas.map(([que, quanto]) => `<span>${que}:</span><i role="img" aria-label="${quanto} de 5">${[1, 2, 3, 4, 5].map((k) => `<u class="${k <= quanto ? 'cheia' : ''}"></u>`).join('')}</i>`).join('')}</span>
  </button>`;

/** Tela "Selecione seu personagem": fichas e botões por cima da ilustração, que é desenhada por `TelaSelecao`. */
export class SelecaoUI {
  private readonly raiz = document.createElement('section');
  private atual: IdPersonagem = 'miguel';
  private aberta_ = false;
  /** Esperando o clarão da confirmação acabar. */
  private saindo = 0;

  /** Mudou quem está em destaque, sem confirmar ainda. */
  aoDestacar: (quem: IdPersonagem) => void = () => undefined;
  aoConfirmar: (quem: IdPersonagem) => void = () => undefined;
  /** Saiu da tela. `roupas`: confirmou e quer ir ao guarda-roupa. */
  aoSair: (roupas: boolean) => void = () => undefined;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'selecao';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Selecione seu personagem');
    this.raiz.innerHTML = `
      <div class="sl-cena" role="radiogroup" aria-label="Personagem">
        ${JOGAVEIS.map(({ id }) => `<div class="sl-figura ${id}" data-quem="${id}"></div>`).join('')}
        ${JOGAVEIS.map(ficha).join('')}
      </div>
      <header class="sl-titulo"><small>Menu <span>›</span> Seleção</small>
        <h2><span data-t="Selecione seu">Selecione seu</span><strong data-t="Personagem">Personagem</strong><span class="menor" data-t="Bairro do Grau">Bairro do Grau</span></h2></header>
      <button class="sl-voltar" data-sair><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H4M11 5l-7 7 7 7"/></svg>Voltar</button>
      <div class="sl-pe"><button class="sl-confirmar" data-confirmar>Confirmar personagem</button><button class="sl-roupas" data-roupas>Trocar de roupa</button></div>
      <p class="sl-teclas" aria-hidden="true"><kbd>A</kbd><kbd>D</kbd> Navegar <span>•</span> <kbd>Enter</kbd> Confirmar</p>`;
    // Antes dos menus, para avisos aparecerem por cima.
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      const alvo = e.target as Element;
      const quem = alvo.closest<HTMLElement>('[data-quem]')?.dataset['quem'] as IdPersonagem | undefined;
      if (quem) this.destacar(quem);
      else if (alvo.closest('[data-confirmar]')) this.confirmar(false);
      else if (alvo.closest('[data-roupas]')) this.confirmar(true);
      else if (alvo.closest('[data-sair]')) this.fechar(false);
    });
    addEventListener('keydown', this.tecla);
    addEventListener('resize', () => this.alinhar());
  }

  get aberta(): boolean {
    return this.aberta_;
  }

  abrir(quem: IdPersonagem): void {
    if (this.aberta_) return;
    this.aberta_ = true;
    this.raiz.hidden = false;
    this.raiz.classList.remove('confirmado');
    this.alinhar();
    this.marcar(quem);
    this.raiz.querySelector<HTMLElement>(`.sl-ficha.${quem}`)?.focus({ preventScroll: true });
  }

  private fechar(roupas: boolean): void {
    if (!this.aberta_) return;
    clearTimeout(this.saindo);
    this.saindo = 0;
    this.aberta_ = false;
    this.raiz.hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    this.aoSair(roupas);
  }

  private confirmar(roupas: boolean): void {
    if (this.saindo) return;
    this.aoConfirmar(this.atual);
    this.raiz.classList.add('confirmado');
    this.saindo = window.setTimeout(() => this.fechar(roupas), SELECAO.clarao * 1000);
  }

  private destacar(quem: IdPersonagem): void {
    if (quem === this.atual || this.saindo) return;
    this.marcar(quem);
    this.aoDestacar(quem);
  }

  private marcar(quem: IdPersonagem): void {
    this.atual = quem;
    for (const f of this.raiz.querySelectorAll<HTMLElement>('.sl-ficha')) {
      const sim = f.dataset['quem'] === quem;
      f.setAttribute('aria-checked', String(sim));
    }
  }

  private readonly tecla = (e: KeyboardEvent): void => {
    if (!this.aberta_ || e.repeat) return;
    const lado = e.code === 'KeyA' || e.code === 'ArrowLeft' ? 0 : e.code === 'KeyD' || e.code === 'ArrowRight' ? 1 : null;
    if (lado !== null) {
      const { id } = JOGAVEIS[lado]!;
      this.destacar(id);
      this.raiz.querySelector<HTMLElement>(`.sl-ficha.${id}`)?.focus({ preventScroll: true });
    } else if (e.code === 'Escape') this.fechar(false);
    // Com um botão em foco, o Enter é dele; na ficha, confirma.
    else if (e.code === 'Enter' && !(e.target instanceof Element && e.target.closest('button:not(.sl-ficha)'))) this.confirmar(false);
    else return;
    e.preventDefault();
  };

  private alinhar(): void {
    const { escala, x, y, arranjo } = enquadrarSelecao(innerWidth, innerHeight);
    this.raiz.dataset['arranjo'] = arranjo;
    for (const [nome, valor] of Object.entries({ '--u': escala, '--x': x, '--y': y })) this.raiz.style.setProperty(nome, `${valor}px`);
  }
}
