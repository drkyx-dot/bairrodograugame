import { porToque, tecla } from '../core/teclas';
import { TOTAL_PASSOS, type Tutorial } from '../gameplay/tutorial';

/** Quadro com o passo atual do tutorial, no canto esquerdo. */
export class TutorialUI {
  private readonly raiz = document.createElement('section');
  private antes = '';

  /** `aoPular`: o botão que aparece só no toque. */
  constructor(pai: HTMLElement, aoPular: () => void) {
    this.raiz.id = 'tutorial';
    this.raiz.hidden = true;
    this.raiz.setAttribute('aria-live', 'polite');
    this.raiz.innerHTML = '<small></small><b></b><p></p><div class="barra"><i></i></div><em></em><button type="button" data-pular-passo>Pular passo</button>';
    this.raiz.querySelector('button')!.addEventListener('click', aoPular);
    pai.prepend(this.raiz);
  }

  atualizar(tutorial: Tutorial, modo: Parameters<Tutorial['tela']>[0], mostrar: boolean): void {
    const t = mostrar ? tutorial.tela(modo, tecla, porToque()) : null;
    this.raiz.hidden = !t;
    if (!t) return;
    this.raiz.style.setProperty('--feito', t.feito.toFixed(2));
    // Só mexe no texto quando ele muda.
    const agora = `${t.numero}|${t.texto}|${t.cumprido}|${tecla('pular')}`;
    if (agora === this.antes) return;
    this.antes = agora;
    this.raiz.classList.toggle('cumprido', t.cumprido);
    this.escrever('small', `Tutorial, ${t.numero} de ${TOTAL_PASSOS}`);
    this.escrever('b', t.cumprido ? 'Isso aí!' : t.titulo);
    this.escrever('p', t.texto);
    this.escrever('em', `${tecla('pular')} pula este passo`);
  }

  private escrever(seletor: string, texto: string): void {
    this.raiz.querySelector(seletor)!.textContent = texto;
  }
}
