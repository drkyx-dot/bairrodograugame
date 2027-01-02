import './preso.css';
import { RADAR } from '../config/radares';
import type { Multa } from '../gameplay/radares';
import { porToque, tecla } from '../core/teclas';

const ICONE = '<svg viewBox="0 0 48 48" style="background:#1769d2" aria-hidden="true"><path d="M8 11h32v21H22l-9 8v-8H8z" fill="#fff"/><path d="M24 15v9M24 27v2" stroke="#d4241c" stroke-width="4"/></svg>';

/** O clarão do radar e a mensagem que ele manda. */
export class SmsUI {
  private readonly raiz = document.createElement('aside');
  private readonly clarao = document.createElement('div');
  /** Tempo até a mensagem chegar e tempo que ela ainda fica na tela (s). */
  private chega = 0;
  private fica = 0;
  aoChegar: () => void = () => undefined;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'sms';
    this.raiz.setAttribute('role', 'status');
    this.clarao.id = 'clarao';
    pai.prepend(this.clarao, this.raiz);
  }

  get visivel(): boolean {
    return this.fica > 0;
  }

  multa(m: Multa): void {
    this.clarao.animate([{ opacity: 0.8 }, { opacity: 0 }], { duration: RADAR.flash * 1000, easing: 'ease-out' });
    const como = porToque() ? 'Pague no celular, app CNH' : `Pague no celular (${tecla('celular')}), app CNH`;
    this.raiz.innerHTML = `${ICONE}<div><b>Radar do Bairro</b><p>Sorria! ${m.velocidade} km/h na ${m.onde}, onde o limite é ${m.limite}.
      Multa de R$ ${m.valor.toLocaleString('pt-BR')}.</p><small>${como}</small></div>`;
    this.raiz.classList.remove('visivel');
    this.fica = 0;
    this.chega = RADAR.demora;
  }

  atualizar(dt: number): void {
    if (this.chega > 0 && (this.chega -= dt) <= 0) {
      this.fica = RADAR.sms;
      this.raiz.classList.add('visivel');
      this.aoChegar();
    } else if (this.fica > 0 && (this.fica -= dt) <= 0) this.raiz.classList.remove('visivel');
  }

  fechar(): void {
    this.chega = this.fica = 0;
    this.raiz.classList.remove('visivel');
  }
}
