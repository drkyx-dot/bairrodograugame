import './oficina.css';
import { OFICINA_EM_PE } from '../config/telas';
import { vitrineDoToque } from './vitrine';
import type { PerspectiveCamera } from 'three';
import {
  ESCAPES, MELHORIAS, MOTOS, NIVEL_MAXIMO, PINTURAS, PRECO_PINTURA, RODAS, type Melhoria,
} from '../config/economia';
import { ENCAIXES, EQUIPAMENTOS, itensPara, type Encaixe } from '../config/equipamentos';
import { FORMAS } from '../config/motos';
import { motoDeFabrica, type Progresso } from '../core/save';
import type { Carreira } from '../gameplay/carreira';
import {
  comprarMelhoria, comprarPeca, consertar, consertoBasico, equipar, escolherMoto, fichaCompleta, listaDeConserto, motoDaLoja, podeBasico,
  precoMelhoria, quantasMotos, temVaga, vagasDe, valorDaVenda, venderMoto, type Peca,
} from '../gameplay/garagem';
import { somar } from '../gameplay/dano';

const reais = (n: number): string => (n === 0 ? 'Grátis' : `R$ ${n.toLocaleString('pt-BR')}`);
/** Valores que enchem a barra de cada característica. */
const CHEIO = { velocidade: 73, arranque: 22, levanta: 1.55, equilibrio: 0.36 };

/** Oficina: comprar e trocar de moto, peças e melhorias. A moto aparece ao vivo, à direita. */
export class OficinaUI {
  private readonly raiz = document.createElement('section');
  private aoFechar: (() => void) | null = null;
  /** Moto que está sendo olhada; pode ainda não ser do jogador. */
  private vendo: string;
  private readonly lista = [...MOTOS].sort((a, b) => a.preco - b.preco);
  /** Pediu para vender: falta confirmar. */
  private vendendo = false;
  private giro = 0.7;

  constructor(
    pai: HTMLElement,
    private readonly carreira: Carreira,
    /** Pede para o jogo mostrar a moto deste progresso. */
    private readonly mostrarMoto: (p: Progresso) => void,
  ) {
    this.vendo = carreira.progresso.moto;
    this.raiz.id = 'oficina';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Oficina');
    // Antes dos menus, para a pausa aparecer por cima.
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      const botao = (e.target as Element).closest<HTMLButtonElement>('button');
      if (botao) this.clicar(botao);
    });
  }

  get aberta(): boolean {
    return this.aoFechar !== null;
  }

  abrir(aoFechar: () => void): void {
    if (this.aberta) return;
    this.aoFechar = aoFechar;
    this.vendo = this.carreira.progresso.moto;
    this.vendendo = false;
    this.raiz.hidden = false;
    this.desenhar();
    this.raiz.querySelector<HTMLButtonElement>('[data-sair]')?.focus();
  }

  fechar(): void {
    const avisar = this.aoFechar;
    if (!avisar) return;
    // Quem só estava olhando volta para a própria moto.
    if (this.vendo !== this.carreira.progresso.moto) this.mostrarMoto(this.carreira.progresso);
    this.aoFechar = null;
    this.raiz.hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    avisar();
  }

  /** Dá a volta na moto, deixando-a à direita do painel. */
  enquadrar(camera: PerspectiveCamera, moto: { x: number; y: number; z: number }, dt: number): void {
    this.giro += dt * 0.25;
    const a = this.giro;
    const longe = 3.3 * (innerHeight > innerWidth ? OFICINA_EM_PE : 1);
    const toque = vitrineDoToque(camera, this.raiz.querySelector<HTMLElement>('.of-painel'), longe);
    const lado = toque ? toque.lado : innerWidth > 900 ? 1.05 : 0;
    const distancia = toque ? longe : 3.3;
    camera.position.set(moto.x + Math.sin(a) * distancia, moto.y + 1.35, moto.z + Math.cos(a) * distancia);
    // A mira vai para a esquerda da tela, então a moto aparece à direita.
    camera.lookAt(moto.x - Math.cos(a) * lado, moto.y + 0.62 - (toque?.cima ?? 0), moto.z + Math.sin(a) * lado);
  }

  private clicar(botao: HTMLButtonElement): void {
    const p = this.carreira.progresso;
    const { sair, moto, comprar, peca, item, melhoria, conserto, vender, encaixe } = botao.dataset;
    const confirmou = this.vendendo;
    this.vendendo = vender !== undefined && !confirmou;
    if (sair !== undefined) {
      this.fechar();
      return;
    }
    if (moto) {
      this.vendo = moto;
      // Se já é dele, troca na hora; se não, só mostra.
      if (p.garagem[moto]) this.guardar(escolherMoto(p, moto));
      else this.mostrarMoto({ ...p, moto, garagem: { ...p.garagem, [moto]: motoDeFabrica(moto) } });
    } else if (comprar) this.guardar(escolherMoto(p, comprar));
    else if (vender !== undefined) {
      if (confirmou && venderMoto(p, p.moto)) {
        this.vendo = p.moto;
        this.guardar(true);
      }
    } else if (encaixe && item) this.guardar(equipar(p, encaixe as Encaixe, item));
    else if (peca && item) this.guardar(comprarPeca(p, peca as Peca, item));
    else if (melhoria) this.guardar(comprarMelhoria(p, melhoria as Melhoria));
    else if (conserto) this.guardar(conserto === 'basico' ? consertoBasico(p) : consertar(p, conserto));
    const chave = Object.entries(botao.dataset).map(([k, v]) => `[data-${k}="${v}"]`).join('');
    this.desenhar();
    // A página foi refeita: devolve o foco ao mesmo botão, para quem usa o teclado.
    const mesmo = this.raiz.querySelector<HTMLButtonElement>(`button${chave}`);
    (mesmo && !mesmo.disabled ? mesmo : this.raiz.querySelector<HTMLButtonElement>('[data-sair]'))?.focus();
  }

  private guardar(comprou: boolean): void {
    if (!comprou) return;
    this.carreira.mudou = true;
    this.mostrarMoto(this.carreira.progresso);
  }

  /** O que quebrou nas batidas, com o preço de cada conserto. */
  private conserto(p: Progresso): string {
    const itens = listaDeConserto(p);
    if (itens.length === 0) return '<h3>Conserto</h3><p>Moto inteira, nada para consertar.</p>';
    const total = somar(itens);
    const falta = total > p.dinheiro;
    return `
      <h3>Conserto</h3>
      <div class="of-melhorias of-conserto">${itens.map(({ id, nome, preco }) =>
        `<div><span>${nome}</span><button data-conserto="${id}" ${preco > p.dinheiro ? 'disabled' : ''}>${reais(preco)}</button></div>`).join('')}</div>
      <button class="of-comprar" data-conserto="tudo" ${falta ? 'disabled' : ''}>${falta ? `Tudo: faltam ${reais(total - p.dinheiro)}` : `Consertar tudo por ${reais(total)}`}</button>
      ${falta && podeBasico(p) ? '<button class="of-basico" data-conserto="basico">Desentortar de graça<small>O bastante para rodar. Não repõe as peças.</small></button>' : ''}`;
  }

  /** O que se pode pôr nesta moto: só aparece o que tem encaixe nela. */
  private equipamentos(p: Progresso): string {
    const minha = p.garagem[this.vendo]!;
    const forma = FORMAS[motoDaLoja(this.vendo).estilo];
    return ENCAIXES.map((e) => {
      const itens = itensPara(forma, e);
      if (itens.length < 2) return '';
      return `<h3>${EQUIPAMENTOS[e].nome}</h3><div class="of-pecas">${itens.map(({ id, nome, preco }) => {
        const usando = minha.equipamentos[e] === id;
        return `<button data-encaixe="${e}" data-item="${id}" aria-pressed="${usando}" ${!usando && preco > p.dinheiro ? 'disabled' : ''}><span>${nome}</span><small>${usando ? 'Em uso' : reais(preco)}</small></button>`;
      }).join('')}</div>`;
    }).join('');
  }

  private venda(p: Progresso): string {
    if (quantasMotos(p) < 2) return '<h3>Vender</h3><p>É a sua única moto: esta ninguém vende.</p>';
    const valor = reais(valorDaVenda(this.vendo));
    return `<h3>Vender</h3><p>A loja paga uma parte do preço, e as peças vão junto.</p>
      <button class="of-basico" data-vender="">${this.vendendo ? `Vender mesmo por ${valor}?` : `Vender por ${valor}`}</button>`;
  }

  private compra(p: Progresso, loja: ReturnType<typeof motoDaLoja>): string {
    const cheia = !temVaga(p);
    const falta = loja.preco - p.dinheiro;
    return `${cheia ? `<p class="of-cheia">Garagem cheia: ${quantasMotos(p)} de ${vagasDe(p)} vagas. Venda uma moto ou compre uma casa maior, no celular.</p>` : ''}
      <button class="of-comprar" data-comprar="${loja.id}" ${cheia || falta > 0 ? 'disabled' : ''}>
        ${falta > 0 ? `Faltam ${reais(falta)}` : cheia ? 'Sem vaga na garagem' : `Comprar por ${reais(loja.preco)}`}</button>
      <p>Pintura, peças e melhorias ficam disponíveis depois da compra.</p>`;
  }

  private desenhar(): void {
    const p = this.carreira.progresso;
    const loja = motoDaLoja(this.vendo);
    const minha = p.garagem[this.vendo];
    const ficha = fichaCompleta(this.vendo, minha ?? motoDeFabrica(this.vendo));
    const rolagem = this.raiz.querySelector('.of-corpo')?.scrollTop ?? 0;
    const barra = (nome: string, valor: number, cheio: number, texto: string): string =>
      `<div class="of-barra"><span>${nome}</span><i><b style="width:${Math.min(100, (valor / cheio) * 100).toFixed(0)}%"></b></i><em>${texto}</em></div>`;
    const pecas = (peca: Peca, lista: readonly { id: string; nome: string; cor?: string; preco?: number }[]): string =>
      lista.map(({ id, nome, cor, preco = PRECO_PINTURA }) => {
        const usando = minha?.[peca] === id;
        return `<button data-peca="${peca}" data-item="${id}" aria-pressed="${usando}" ${!usando && preco > p.dinheiro ? 'disabled' : ''}>
          ${cor ? `<i style="background:${cor}"></i>` : ''}<span>${nome}</span><small>${usando ? 'Em uso' : reais(preco)}</small></button>`;
      }).join('');

    this.raiz.innerHTML = `
      <div class="of-painel">
        <header><h2>Oficina Giro Alto</h2><p class="of-saldo">R$ ${p.dinheiro.toLocaleString('pt-BR')}</p></header>
        <div class="of-corpo">
          <p class="of-vagas">Garagem: ${quantasMotos(p)} de ${vagasDe(p)} vagas</p>
          <div class="of-motos" role="group" aria-label="Motos">${this.lista.map((m) =>
            `<button data-moto="${m.id}" aria-pressed="${m.id === this.vendo}"><span>${m.nome}</span>
              <small>${m.id === p.moto ? 'Em uso' : p.garagem[m.id] ? 'Sua' : reais(m.preco)}</small></button>`).join('')}</div>
          <h3>${loja.nome}</h3><p>${loja.info}</p>
          <p class="of-motor">${loja.motor.cc} cc, ${loja.motor.marchas === 1 ? 'automática' : `${loja.motor.marchas} marchas`}, ${loja.motor.cilindros === 1 ? '1 cilindro' : `${loja.motor.cilindros} cilindros`}</p>
          ${barra('Velocidade', ficha.velMaxima, CHEIO.velocidade, `${Math.round(ficha.velMaxima * 3.6)} km/h`)}
          ${barra('Arranque', ficha.aceleracao, CHEIO.arranque, ficha.aceleracao.toFixed(1).replace('.', ','))}
          ${barra('Força no grau', ficha.levanta, CHEIO.levanta, ficha.levanta.toFixed(2).replace('.', ','))}
          ${barra('Equilíbrio', ficha.folga, CHEIO.equilibrio, `${Math.round((ficha.folga * 360) / Math.PI)}°`)}
          ${minha ? `
          ${this.conserto(p)}
          <h3>Melhorias</h3>
          <div class="of-melhorias">${(Object.keys(MELHORIAS) as Melhoria[]).map((m) => {
            const nivel = minha.melhorias[m];
            const preco = precoMelhoria(p, m);
            return `<div><span><strong>${MELHORIAS[m].nome}</strong> ${nivel} de ${NIVEL_MAXIMO}<small>${MELHORIAS[m].info}</small></span>
              <button data-melhoria="${m}" ${preco === null || preco > p.dinheiro ? 'disabled' : ''}>${preco === null ? 'No máximo' : reais(preco)}</button></div>`;
          }).join('')}</div>
          <h3>Pintura</h3><div class="of-pecas">${pecas('pintura', PINTURAS)}</div>
          <h3>Rodas</h3><div class="of-pecas">${pecas('roda', RODAS)}</div>
          <h3>Escapamento</h3><div class="of-pecas">${pecas('escape', ESCAPES.filter((e) => e.id !== 'duplo' || !FORMAS[loja.estilo].escape.par))}</div>
          ${this.equipamentos(p)}
          ${this.venda(p)}` : this.compra(p, loja)}
        </div>
        <footer><button data-sair="">Sair da oficina</button></footer>
      </div>`;
    this.raiz.querySelector('.of-corpo')?.scrollTo(0, rolagem);
  }
}
