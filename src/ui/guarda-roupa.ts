import './oficina.css';
import './guarda-roupa.css';
import { vitrineDoToque } from './vitrine';
import type { PerspectiveCamera } from 'three';
import { CASA, SONO } from '../config/locais';
import { CATEGORIAS, ROUPAS, type Categoria } from '../config/roupas';
import { jogavel } from '../config/personagens';
import { diferencaAngulo } from '../core/matematica';
import type { Carreira } from '../gameplay/carreira';
import { aparenciaDe, roupa, temRoupa, vestirRoupa } from '../gameplay/guarda-roupa';
import type { Aparencia } from '../player/modelo';
import { doLocal, type Local } from '../world/cidade-dados';

const reais = (n: number): string => `R$ ${n.toLocaleString('pt-BR')}`;

/** Guarda-roupa: provar, comprar e trocar de roupa. O personagem aparece ao vivo, girando à direita. */
export class GuardaRoupaUI {
  private readonly raiz = document.createElement('section');
  private aoFechar: (() => void) | null = null;
  private aba: Categoria = 'camisa';
  /** Peça que ele experimenta sem ter comprado. Só uma por vez. */
  private provando: string | null = null;
  private giro = 0;
  private angulo = 0;
  /** 0 = corpo inteiro, 1 = rosto. */
  private perto = 0;

  constructor(
    pai: HTMLElement,
    private readonly carreira: Carreira,
    /** Mostra a roupa no personagem, com ou sem capacete. */
    private readonly mostrar: (a: Aparencia, capacete: boolean) => void,
  ) {
    this.raiz.id = 'guarda-roupa';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Guarda-roupa');
    // Antes dos menus, para a pausa aparecer por cima.
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      const botao = (e.target as Element).closest<HTMLButtonElement>('button');
      if (botao) this.clicar(botao);
    });
  }

  get aberto(): boolean {
    return this.aoFechar !== null;
  }

  abrir(aoFechar: () => void): void {
    if (this.aberto) return;
    this.aoFechar = aoFechar;
    if (!this.abas().includes(this.aba)) this.aba = 'camisa';
    this.provando = null;
    this.giro = this.angulo = 0;
    this.perto = CATEGORIAS[this.aba].rosto ? 1 : 0;
    this.raiz.hidden = false;
    this.desenhar();
    this.vestir();
    this.raiz.querySelector<HTMLButtonElement>(`[data-aba="${this.aba}"]`)?.focus();
  }

  fechar(): void {
    const avisar = this.aoFechar;
    if (!avisar) return;
    this.aoFechar = null;
    this.provando = null;
    this.raiz.hidden = true;
    // O que ele só provou volta para o armário.
    this.mostrar(aparenciaDe(this.carreira.progresso.roupas.vestindo, this.carreira.progresso.roupas.quem), false);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    avisar();
  }

  /** Câmera na frente do espelho e o giro do personagem, que fica à direita do painel. */
  enquadrar(camera: PerspectiveCamera, casa: Pick<Local, 'x' | 'z' | 'giro'>, chao: number, dt: number): number {
    this.giro += dt * CASA.giro;
    this.perto += ((CATEGORIAS[this.aba].rosto ? 1 : 0) - this.perto) * Math.min(1, dt * 6);
    const t = this.perto;
    const entre = (a: number, b: number): number => a + (b - a) * t;
    const de = doLocal(casa, CASA.camera.x, entre(CASA.camera.z, CASA.cameraRosto.z));
    // Olhando para o fundo da casa, a esquerda da tela é o -X dela.
    const toque = vitrineDoToque(camera, this.raiz.querySelector<HTMLElement>('.of-painel'), entre(CASA.camera.z, CASA.cameraRosto.z) - CASA.provador.z);
    const desvio = toque ? toque.lado : innerWidth > 900 ? entre(CASA.mira.desvio, CASA.miraRosto.desvio) : 0;
    const para = doLocal(casa, CASA.provador.x - desvio, CASA.provador.z);
    camera.position.set(de.x, chao + entre(CASA.camera.altura, CASA.cameraRosto.altura), de.z);
    camera.lookAt(para.x, chao + entre(CASA.mira.altura, CASA.miraRosto.altura) - (toque?.cima ?? 0), para.z);
    // De corpo inteiro ele dá a volta; de perto, só vira o rosto de um lado para o outro.
    const alvo = CATEGORIAS[this.aba].rosto ? Math.sin(this.giro) * CASA.giroRosto : this.giro;
    this.angulo += diferencaAngulo(this.angulo, alvo) * Math.min(1, dt * 6);
    return casa.giro + this.angulo;
  }

  /** As abas que servem para quem está jogando. */
  private abas(): Categoria[] {
    const { corpo } = jogavel(this.carreira.progresso.roupas.quem);
    return (Object.keys(CATEGORIAS) as Categoria[]).filter((c) => !CATEGORIAS[c].soPara || CATEGORIAS[c].soPara === corpo);
  }

  private clicar(botao: HTMLButtonElement): void {
    const p = this.carreira.progresso;
    const { sair, aba, item, comprar } = botao.dataset;
    if (sair !== undefined) {
      this.fechar();
      return;
    }
    if (aba) {
      this.aba = aba as Categoria;
      this.provando = null;
    } else if (item) {
      // Se já é dele, veste na hora; se não, só experimenta.
      if (temRoupa(p.roupas, this.aba, item)) this.guardar(item);
      else this.provando = item;
    } else if (comprar) this.guardar(comprar);
    const chave = Object.entries(botao.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join('');
    this.desenhar();
    this.vestir();
    // A página foi refeita: devolve o foco ao mesmo botão, para quem usa teclado ou controle.
    const mesmo = this.raiz.querySelector<HTMLButtonElement>(`button${chave}`) ?? this.raiz.querySelector<HTMLButtonElement>('[data-item][aria-pressed=true]');
    (mesmo && !mesmo.disabled ? mesmo : this.raiz.querySelector<HTMLButtonElement>('[data-sair]'))?.focus();
  }

  private guardar(id: string): void {
    if (!vestirRoupa(this.carreira.progresso, this.aba, id)) return;
    this.carreira.mudou = true;
    this.provando = null;
  }

  private vestir(): void {
    const { vestindo, quem } = this.carreira.progresso.roupas;
    const agora = this.provando ? { ...vestindo, [this.aba]: this.provando } : vestindo;
    this.mostrar(aparenciaDe(agora, quem), CATEGORIAS[this.aba].comCapacete === true);
  }

  private desenhar(): void {
    const p = this.carreira.progresso;
    const { aba, provando } = this;
    const rolagem = this.raiz.querySelector('.of-corpo')?.scrollTop ?? 0;
    const trocou = this.raiz.querySelector<HTMLElement>('.of-corpo')?.dataset['de'] !== aba;
    const prova = provando ? roupa(aba, provando) : null;
    this.raiz.innerHTML = `
      <div class="of-painel gr-painel">
        <header><h2>Guarda-roupa</h2><p class="of-saldo">${reais(p.dinheiro)}</p></header>
        <div class="gr-abas" role="group" aria-label="Categorias">${this.abas().map((c) =>
          `<button data-aba="${c}" aria-pressed="${c === aba}">${CATEGORIAS[c].nome}</button>`).join('')}</div>
        <div class="of-corpo" data-de="${aba}">
          <div class="of-pecas" role="group" aria-label="${CATEGORIAS[aba].nome}">${ROUPAS[aba].map((r) => {
            const usando = p.roupas.vestindo[aba] === r.id;
            const [a, b = a] = r.cores;
            const situacao = usando ? 'Vestindo' : temRoupa(p.roupas, aba, r.id) ? 'Sua' : reais(r.preco);
            return `<button data-item="${r.id}" aria-pressed="${usando}" class="${provando === r.id ? 'provando' : ''}">
              <i style="background:linear-gradient(90deg, ${a} 68%, ${b} 68%)"></i><span>${r.nome}</span><small>${provando === r.id ? 'Provando' : situacao}</small></button>`;
          }).join('')}</div>
        </div>
        <footer>${prova ? `<button class="of-comprar" data-comprar="${prova.id}" ${prova.preco > p.dinheiro ? 'disabled' : ''}>
            ${prova.preco > p.dinheiro ? `Faltam ${reais(prova.preco - p.dinheiro)}` : `Comprar por ${reais(prova.preco)}`}</button>` : ''}
          <button data-sair="">Fechar o guarda-roupa</button></footer>
      </div>`;
    if (!trocou) this.raiz.querySelector('.of-corpo')?.scrollTo(0, rolagem);
  }
}

/** Tela que escurece enquanto ele dorme e clareia em outra hora. */
export class SonoUI {
  private readonly raiz = document.createElement('section');
  private tempo = -1;
  private virar: (() => string) | null = null;
  private aoAcordar: () => void = () => undefined;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'sono';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'status');
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
  }

  get dormindo(): boolean {
    return this.tempo >= 0;
  }

  /** Ele ainda aparece deitado na cama? */
  get deitado(): boolean {
    return this.dormindo && this.tempo < SONO.escurecer + SONO.escuro * 0.5;
  }

  /** `virar` é chamado no escuro, muda a hora e devolve o texto a mostrar. */
  dormir(virar: () => string, aoAcordar: () => void): void {
    if (this.dormindo) return;
    this.tempo = 0;
    this.virar = virar;
    this.aoAcordar = aoAcordar;
    this.raiz.textContent = '';
    this.raiz.style.opacity = '0';
    this.raiz.hidden = false;
  }

  /** Acorda na hora, sem mudar mais nada. */
  cancelar(): void {
    this.tempo = -1;
    this.virar = null;
    this.raiz.hidden = true;
  }

  atualizar(dt: number): void {
    if (!this.dormindo) return;
    this.tempo += dt;
    const { escurecer, escuro, clarear } = SONO;
    if (this.tempo >= escurecer && this.virar) {
      this.raiz.textContent = this.virar();
      this.virar = null;
    }
    const saindo = (this.tempo - escurecer - escuro) / clarear;
    this.raiz.style.opacity = String(saindo > 0 ? Math.max(0, 1 - saindo) : Math.min(1, this.tempo / escurecer));
    if (saindo < 1) return;
    this.tempo = -1;
    this.raiz.hidden = true;
    this.aoAcordar();
  }
}
