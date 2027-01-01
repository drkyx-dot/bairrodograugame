import { metros, textoDaInstrucao, type Gps, type Manobra } from '../gameplay/gps';

const SETAS: Readonly<Record<Manobra, string>> = {
  reto: 'M12 21V5M6 11l6-6 6 6',
  direita: 'M6 21v-8q0-4 4-4h9M14 4l5 5-5 5',
  esquerda: 'M18 21v-8q0-4-4-4H5M10 4L5 9l5 5',
  retorno: 'M18 21V10a5 5 0 0 0-10 0v8M3 13l5 5 5-5',
  chegada: 'M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11zM12 10h.01',
};

/** Aviso discreto do GPS, ao lado do minimapa: próxima curva, rua e quanto falta. */
export class GpsUI {
  private readonly raiz = document.createElement('section');
  private antes = '';

  constructor(pai: HTMLElement) {
    this.raiz.id = 'gps';
    this.raiz.hidden = true;
    this.raiz.setAttribute('aria-label', 'GPS');
    this.raiz.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path></path></svg><div><b></b><span></span><small><i></i><em></em></small></div>';
    pai.prepend(this.raiz);
  }

  atualizar(gps: Gps, mostrar: boolean): void {
    const { destino, instrucao } = gps;
    this.raiz.hidden = !mostrar || !destino;
    if (!mostrar || !destino) return;
    const texto = textoDaInstrucao(instrucao);
    const falta = `, ${metros(gps.falta)}`;
    // Só mexe na página quando algo muda na tela.
    const agora = `${instrucao.manobra}|${texto}|${instrucao.rua}|${destino.nome}${falta}`;
    if (agora === this.antes) return;
    this.antes = agora;
    this.raiz.querySelector('path')!.setAttribute('d', SETAS[instrucao.manobra]);
    this.raiz.querySelector('b')!.textContent = texto;
    this.raiz.querySelector('span')!.textContent = instrucao.rua;
    // Nome comprido é cortado com reticências; a distância, nunca.
    this.raiz.querySelector('i')!.textContent = destino.nome;
    this.raiz.querySelector('em')!.textContent = falta;
  }
}
