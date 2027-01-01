import './toque.css';
import { BOTOES_TOQUE, TOQUE, type Botao, type ModoToque } from '../config/toque';
import { BOTOES, type ControlesToque } from '../core/toque';
import { dispor, type Ret } from '../core/toque-disposicao';

const desenho = (linhas: string): string => `<svg viewBox="0 0 24 24" aria-hidden="true">${linhas}</svg>`;

function por(e: HTMLElement, r: Ret): void {
  e.style.left = `${r.x}px`;
  e.style.top = `${r.y}px`;
  e.style.width = `${r.larg}px`;
  e.style.height = `${r.alt}px`;
}

/** Desenha os controles de toque e entrega os dedos a `ControlesToque`. Só mexe na página quando algo muda. */
export class ToqueUI {
  private readonly raiz = document.createElement('div');
  /** Só existe para o navegador dizer o tamanho do recorte da câmera. */
  private readonly sonda = document.createElement('i');
  private readonly base = document.createElement('div');
  private readonly pino = document.createElement('i');
  private readonly botoes = {} as Record<Botao, HTMLElement>;
  private readonly estado = new Map<Botao, string>();
  private readonly cheio: HTMLElement;
  private disposicao = dispor({ larg: 1, alt: 1, cima: 0, baixo: 0, esq: 0, dir: 0 });
  private acao = '';
  private mostrando = false;
  private tamanho = 1;
  private canhoto = false;

  constructor(pai: HTMLElement, private readonly controles: ControlesToque) {
    this.raiz.id = 'toque';
    this.raiz.hidden = true;
    this.sonda.className = 'sonda';
    this.base.className = 'base';
    this.base.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><path class="setas" d="M22 50L12 60l10 10M98 50l10 10-10 10"/>'
      + '<path class="setas aPe" d="M50 22l10-10 10 10M50 98l10 10 10-10"/></svg>';
    // O guidão visto de cima, que vira junto com o polegar.
    this.pino.innerHTML = '<svg viewBox="0 0 80 80" aria-hidden="true"><path d="M9 52q6-12 17-13h28q11 1 17 13M40 39v11"/><circle cx="40" cy="38" r="5"/></svg>';
    this.base.append(this.pino);
    this.raiz.append(this.sonda, this.base);
    for (const b of BOTOES) {
      const { nome, icone, tipo } = BOTOES_TOQUE[b];
      const e = document.createElement('div');
      e.className = `botao ${tipo} b-${b}`;
      e.dataset['botao'] = b;
      e.hidden = true;
      e.innerHTML = `${tipo === 'alavanca' ? '<u></u>' : ''}${icone && desenho(icone)}<span>${nome}</span>`;
      this.botoes[b] = e;
      this.raiz.append(e);
    }
    this.cheio = this.botoes.acelerar.querySelector('u')!;
    // Primeiro da fila: as informações, as janelas e os menus ficam por cima.
    pai.prepend(this.raiz);
    this.escutar();
    this.arrumar();
  }

  /** Preferências do jogador. */
  ajustar(tamanho: number, transparencia: number, canhoto: boolean): void {
    this.raiz.style.setProperty('--opaco', String(1 - transparencia));
    if (tamanho === this.tamanho && canhoto === this.canhoto) return;
    this.tamanho = tamanho;
    this.canhoto = canhoto;
    // O CSS das informações do jogo desvia dos botões que mudaram de lado.
    this.raiz.toggleAttribute('data-canhoto', canhoto);
    this.arrumar();
  }

  /** Uma vez por quadro. `acao` é o que o botão de ação faz agora, ou vazio. */
  atualizar(mostrar: boolean, modo: ModoToque, noGrau: boolean, acao: string): void {
    if (mostrar !== this.mostrando) {
      this.mostrando = mostrar;
      this.raiz.hidden = !mostrar;
      this.controles.soltarTudo();
    }
    if (!mostrar) return;
    this.controles.situar(modo, noGrau, acao !== '');
    if (acao !== this.acao && acao !== '') {
      this.acao = acao;
      this.botoes.acao.querySelector('span')!.textContent = acao;
    }
    if (!this.controles.mudou) return;
    this.controles.mudou = false;
    this.desenhar();
  }

  private desenhar(): void {
    const { controles: c, estado } = this;
    for (const b of BOTOES) {
      const agora = `${c.visivel(b) ? 1 : 0}${c.apertado(b) ? 1 : 0}${b === 'acao' ? c.modo === 'pe' : ''}`;
      if (estado.get(b) === agora) continue;
      estado.set(b, agora);
      const e = this.botoes[b];
      e.hidden = agora[0] === '0';
      e.classList.toggle('apertado', agora[1] === '1');
      if (b === 'acao') por(e, c.lugar(b));
    }
    this.raiz.dataset['modo'] = c.modo;
    this.raiz.classList.toggle('pegou', c.base.ligada);
    this.raiz.classList.toggle('menu-aberto', c.menuAberto);
    const { gas, freioTraseiro } = c.alavanca;
    this.cheio.style.transform = `scaleY(${(freioTraseiro > 0 ? freioTraseiro : gas).toFixed(2)})`;
    this.cheio.classList.toggle('freando', freioTraseiro > 0);
    this.desenharBase();
  }

  private desenharBase(): void {
    const { base, eixo, modo } = this.controles;
    const { base: casa, unidade } = this.disposicao;
    const [x, y] = base.ligada ? [base.x, base.y] : [casa.x + casa.larg / 2, casa.y + casa.alt / 2];
    this.base.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
    const raio = (modo === 'pe' ? TOQUE.raioAndar : TOQUE.raioGuidao) * unidade;
    const limite = (n: number): number => Math.max(-raio, Math.min(raio, n));
    const [dx, dy] = base.ligada ? [limite(base.dedoX - x), limite(base.dedoY - y)] : [0, 0];
    const giro = modo === 'pe' ? 0 : eixo.x * 32;
    this.pino.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) rotate(${giro.toFixed(1)}deg)`;
    this.base.classList.toggle('correndo', modo === 'pe' && Math.hypot(eixo.x, eixo.y) >= TOQUE.correr);
  }

  /** Refaz os lugares: tela girada, janela de outro tamanho ou preferência nova. */
  private arrumar(): void {
    const s = getComputedStyle(this.sonda);
    const n = (v: string): number => Number.parseFloat(v) || 0;
    this.disposicao = dispor({
      larg: innerWidth, alt: innerHeight, cima: n(s.paddingTop), baixo: n(s.paddingBottom), esq: n(s.paddingLeft), dir: n(s.paddingRight),
    }, this.tamanho, this.canhoto);
    this.controles.arrumar(this.disposicao);
    const { botoes, base, menu, unidade } = this.disposicao;
    this.raiz.style.setProperty('--u', unidade.toFixed(3));
    for (const b of BOTOES) {
      por(this.botoes[b], botoes[b]);
      this.botoes[b].classList.toggle('item', menu.includes(b));
    }
    this.estado.clear();
    this.base.style.width = this.base.style.height = `${base.larg}px`;
  }

  private escutar(): void {
    const { raiz, controles } = this;
    raiz.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse') return;
      controles.desceu(e.pointerId, e.clientX, e.clientY);
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') controles.andou(e.pointerId, e.clientX, e.clientY);
    });
    const subiu = (e: PointerEvent): void => controles.subiu(e.pointerId);
    addEventListener('pointerup', subiu);
    addEventListener('pointercancel', subiu);
    // Sem isto, o navegador ainda criaria um clique, a lupa de texto ou o gesto de voltar a partir do toque.
    raiz.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    const comToque = (e: Event): void => {
      if (document.documentElement.classList.contains('toque')) e.preventDefault();
    };
    addEventListener('contextmenu', comToque);
    // Pinça do Safari, que ignora a proibição de zoom da página.
    addEventListener('gesturestart', comToque, { passive: false });
    addEventListener('resize', () => this.arrumar());
    // No iPhone, o recorte só troca de lado um pouco depois de a tela girar.
    addEventListener('orientationchange', () => setTimeout(() => this.arrumar(), 300));
  }
}
