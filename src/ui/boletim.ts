import './boletim.css';
import type { Boletim } from '../gameplay/procurado';

const reais = (n: number): string => `R$ ${n.toLocaleString('pt-BR')}`;

/** Tela da delegacia: o que ele fez, quanto custou e o que perdeu. */
export class BoletimUI {
  private readonly raiz = document.createElement('section');
  private aoFechar: (() => void) | null = null;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'boletim';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Boletim de ocorrência');
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      if ((e.target as Element).closest('button')) this.fechar();
    });
  }

  get aberto(): boolean {
    return this.aoFechar !== null;
  }

  abrir(b: Boletim, semCnh: boolean, precoProva: number, aoFechar: () => void): void {
    this.aoFechar = aoFechar;
    const linhas = b.linhas.map((l) => `<div><dt>${l.nome}</dt><dd>${reais(l.valor)}</dd></div>`).join('');
    this.raiz.innerHTML = `
      <div class="bo-folha">
        <h2>Você foi preso</h2>
        ${b.nivel ? `<p class="bo-estrelas" aria-label="${b.nivel} de 6 estrelas">${'★'.repeat(b.nivel)}<span>${'★'.repeat(6 - b.nivel)}</span></p>` : '<p>Apreensão na blitz</p>'}
        <dl>${linhas}<div class="bo-total"><dt>Total</dt><dd>${reais(b.total)}</dd></div></dl>
        ${b.pago < b.total ? `<p>Você só tinha ${reais(b.pago)}. O delegado ficou com tudo e perdoou o resto.</p>` : ''}
        ${b.apreendido ? `<p>Apreendido: ${b.apreendido}.</p>` : '<p>Sua moto está liberada na porta da delegacia.</p>'}
        ${semCnh ? `<p>Faça a prova na autoescola (${precoProva ? `taxa de ${reais(precoProva)}` : 'a sua é de graça'}) e pare de pagar a multa por falta de CNH.</p>` : ''}
        <button>Sair da delegacia</button>
      </div>`;
    this.raiz.hidden = false;
    this.raiz.querySelector('button')?.focus({ preventScroll: true });
  }

  fechar(): void {
    const avisar = this.aoFechar;
    if (!avisar) return;
    this.aoFechar = null;
    this.raiz.hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    avisar();
  }
}
