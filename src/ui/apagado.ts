import './apagado.css';

/** A tela que escurece quando ele apaga no morro, e clareia quando acorda na frente do hospital. */
export class ApagadoUI {
  private readonly raiz = document.createElement('div');
  private quanto = 0;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'apagado';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'status');
    this.raiz.innerHTML = '<strong>MOIOU PRA VOCÊ</strong>';
    pai.prepend(this.raiz);
  }

  /** `escuro`: de 0 a 1 enquanto apaga, ou null com ele acordado. */
  atualizar(escuro: number | null, dt: number): void {
    const antes = this.quanto;
    this.quanto = escuro ?? Math.max(0, antes - dt / 1.4);
    if (this.quanto === antes && antes === 0) return;
    this.raiz.hidden = this.quanto === 0;
    this.raiz.style.opacity = String(this.quanto);
    this.raiz.classList.toggle('visivel', escuro !== null && escuro > 0.35);
  }
}
