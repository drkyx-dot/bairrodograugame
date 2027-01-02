import {
  BOTOES_MAPA, CORES_MAPA as COR, FILTROS_MAPA, MAPA as M, MAPA_GRANDE as G, RUAS_HORIZONTAIS, RUAS_VERTICAIS, TECLAS_MAPA,
  type FiltroMapa, type FiltrosMapa,
} from '../config/mapa';
import { CIDADE } from '../config/cidade';
import { CORES_FORA, ORLA } from '../config/mundo';
import { ehToque } from '../core/aparelho';
import { limitar } from '../core/matematica';
import { guardarFiltrosMapa } from '../core/preferencias';
import { entreParenteses, nomeDaTecla, tecla } from '../core/teclas';
import { distanciaPelasRuas, metros, ruaPerto, type Gps } from '../gameplay/gps';
import { prenderNoMundo } from '../world/fora-dados';
import type { DadosMapa } from './mapa';
import type { LugarMapa } from './mapa-lugares';
import { ajustar, contexto, criarTela, desenharMarcador, desenharSeta, riscarRota, type TipoMarca } from './mapa-marcas';
import { aproximar, arrastar, beliscar, CANTO, enquadrar, paraMundo, paraTela, prenderVista, vistaInteira, type Janela, type Vista } from './mapa-vista';

/** O que o teclado e o controle pedem neste quadro. */
export interface ComandosMapa {
  /** x para a direita, y para cima, de -1 a 1. */
  andar: { x: number; y: number };
  /** 1 aproxima, -1 afasta. */
  zoom: number;
  /** Este botão do controle acabou de ser apertado? */
  botaoNovo(indice: number): boolean;
}

export const giroNoMapa = (angulo: number): number => Math.PI - angulo;

const incluiCodigo = (lista: readonly string[], codigo: string): boolean => lista.includes(codigo);

/** Janela do mapa: mouse, teclado e controle movem, aproximam e marcam o destino do GPS. */
export class MapaGrande {
  private readonly raiz = document.createElement('section');
  private readonly folha: HTMLElement;
  private readonly tela: HTMLCanvasElement;
  private readonly c: CanvasRenderingContext2D;
  private readonly dica: HTMLElement;
  private readonly lista: HTMLElement;
  private readonly janela: Janela = { larg: 0, alt: 0 };
  private vista: Vista | null = null;
  private dados: DadosMapa | null = null;
  /** Lugares fixos, mais a moto e o trabalho de agora. */
  private lugares: LugarMapa[] = [];
  private readonly distancias = new Map<string, number>();
  private aoFechar: (() => void) | null = null;
  /** Onde está o cursor, na janela; null fora do mapa. */
  private cursor: { x: number; y: number } | null = null;
  /** Teclado ou controle em uso: a mira do meio da janela faz o papel do cursor. */
  private mira = false;
  /** Dedos (ou o botão do mouse) encostados no mapa, e onde estão. */
  private readonly dedos = new Map<number, { x: number; y: number }>();
  private puxando: { id: number; x: number; y: number; andou: number } | null = null;
  private mostrarRota = false;
  private mudou = false;
  /** Uma seta do teclado foi apertada com o foco no painel e ainda não soltou. */
  private setaNaLista = false;
  private espera = 0;
  private textoRecado = '';
  private readonly toque = ehToque();

  constructor(
    pai: HTMLElement, private readonly bairro: HTMLCanvasElement, private readonly fixos: readonly LugarMapa[],
    private readonly gps: Gps, private readonly filtros: FiltrosMapa,
  ) {
    this.raiz.id = 'mapa-grande';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Mapa do bairro');
    const filtro = ([id, nome]: [string, string]): string =>
      `<label><input type="checkbox" data-filtro="${id}" ${filtros[id as FiltroMapa] ? 'checked' : ''}>${nome}</label>`;
    this.raiz.innerHTML = `
      <div class="folha"><canvas></canvas><div class="rotulo" hidden></div></div>
      <div class="barra"><div><p role="status"></p><button data-fazer="tirar">Tirar</button></div>
        <button data-fazer="lugares">Lugares</button><button data-fazer="fechar">Fechar</button></div>
      <aside>
        <header><h2>Mapa</h2><button data-fazer="fechar"></button><button data-fazer="recolher">Ver o mapa</button></header>
        <div class="destino"><p role="status"></p><button data-fazer="tirar">Tirar destino</button></div>
        <button data-fazer="centralizar" class="largo">Centralizar em mim</button>
        <h3>Ir para</h3>
        <ul></ul>
        <h3>Mostrar no mapa</h3>
        <div class="filtros">${Object.entries(FILTROS_MAPA).map(filtro).join('')}</div>
        <p class="ajuda"></p>
      </aside>
      <div class="zoom"><button data-fazer="centralizar" class="eu" aria-label="Centralizar em mim"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="5"/></svg></button><button data-fazer="mais" aria-label="Aproximar">+</button><button data-fazer="menos" aria-label="Afastar">−</button></div>`;
    this.folha = this.pegar('.folha');
    this.tela = this.pegar<HTMLCanvasElement>('canvas');
    this.c = contexto(this.tela);
    this.dica = this.pegar('.rotulo');
    this.lista = this.pegar('ul');
    // Acima das informações do jogo e abaixo dos menus.
    pai.insertBefore(this.raiz, pai.querySelector('.painel'));
    this.escutar();
  }

  get aberto(): boolean {
    return this.aoFechar !== null;
  }

  abrir(aoFechar: () => void): void {
    this.aoFechar = aoFechar;
    this.raiz.hidden = false;
    this.dados = null;
    // Quem joga mudou de lugar: a lista é refeita.
    this.distancias.clear();
    this.cursor = null;
    this.mira = false;
    this.raiz.classList.remove('com-lista');
    this.pegar('aside [data-fazer=fechar]').textContent = `Fechar${entreParenteses('mapa')}`;
    this.recado('');
    this.sujar();
  }

  fechar(): void {
    const avisar = this.aoFechar;
    if (!avisar) return;
    this.aoFechar = null;
    this.raiz.hidden = true;
    this.setaNaLista = false;
    this.puxando = null;
    this.dedos.clear();
    this.folha.classList.remove('puxando');
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    avisar();
  }

  /** O foco está em um botão do painel? Então Enter e o botão A são dele. */
  get focoNoPainel(): boolean {
    return this.raiz.contains(document.activeElement);
  }

  /** O jogador pediu um destino onde ele já está. */
  jaEstaLa(nome: string): void {
    this.recado(`Você já está aqui: ${nome}`);
    this.sujar();
  }

  comandar(m: ComandosMapa, dt: number): void {
    const { vista, janela } = this;
    if (!vista || janela.larg === 0) return;
    // Com o foco no painel, as setas do teclado andam pela lista; o resto volta a mover o mapa.
    if ((m.andar.x !== 0 || m.andar.y !== 0) && !this.setaNaLista) {
      this.soltarFoco();
      const passo = janela.larg * G.andar * dt;
      arrastar(vista, janela, -m.andar.x * passo, m.andar.y * passo);
      this.usarMira();
    }
    if (m.zoom !== 0) {
      aproximar(vista, janela, janela.larg / 2, janela.alt / 2, G.zoomTecla ** (m.zoom * dt));
      this.usarMira();
    }
    if (m.botaoNovo(BOTOES_MAPA.marcar) && !this.focoNoPainel) this.marcarNaMira();
    if (m.botaoNovo(BOTOES_MAPA.tirar)) this.gps.tirar();
    if (m.botaoNovo(BOTOES_MAPA.centralizar)) {
      this.centralizar();
      this.usarMira();
    }
  }

  /** Tira o foco do painel, para as teclas voltarem a mover o mapa. */
  private soltarFoco(): void {
    if (this.focoNoPainel) (document.activeElement as HTMLElement).blur();
  }

  atualizar(dt: number, ler: () => DadosMapa): void {
    this.espera -= dt;
    if (!this.mudou && this.espera > 0) return;
    this.mudou = false;
    this.espera = G.redesenho;
    this.dados = ler();
    this.medir();
    if (this.janela.larg === 0) return;
    if (!this.distancias.size) {
      this.listar();
      this.mostrarJogador(this.dados);
    }
    if (this.mostrarRota && this.gps.destino) {
      this.mostrarRota = false;
      enquadrar(this.vista!, this.janela, [this.dados, this.gps.destino, ...this.gps.rota]);
    }
    this.mostrarDestino();
    this.desenhar(this.dados);
    this.rotular(this.dados);
  }

  private medir(): void {
    const { janela } = this;
    const [larg, alt] = [this.folha.clientWidth, this.folha.clientHeight];
    if (this.vista && larg === janela.larg && alt === janela.alt) return;
    janela.larg = larg;
    janela.alt = alt;
    this.vista = this.vista ? prenderVista(this.vista, janela) : vistaInteira(janela);
  }

  /** Ao abrir, a vista é a da última vez; se quem joga ficou fora dela, vai até ele. */
  private mostrarJogador(d: DadosMapa): void {
    const { janela } = this;
    const p = paraTela(this.vista!, janela, d.x, d.z);
    if (p.x > 40 && p.y > 40 && p.x < janela.larg - 40 && p.y < janela.alt - 40) return;
    this.vista!.x = d.x;
    this.vista!.z = d.z;
    prenderVista(this.vista!, janela);
  }

  private sujar(): void {
    this.mudou = true;
  }

  private escutar(): void {
    const { tela } = this;
    const lugar = (e: MouseEvent): { x: number; y: number } => {
      const r = tela.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const folga = (e: PointerEvent): number => (e.pointerType === 'mouse' ? G.folgaClique : G.folgaToque);
    tela.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.soltarFoco();
      tela.setPointerCapture(e.pointerId);
      // Do segundo dedo em diante é pinça: soltar não marca nada.
      this.puxando = { id: e.pointerId, ...lugar(e), andou: this.dedos.size ? Infinity : 0 };
      this.dedos.set(e.pointerId, lugar(e));
      e.preventDefault();
    });
    tela.addEventListener('pointermove', (e) => {
      const p = lugar(e);
      this.cursor = p;
      this.mira = false;
      this.sujar();
      const { puxando, vista, dedos } = this;
      if (vista && dedos.size > 1 && dedos.has(e.pointerId)) {
        const antes = [...dedos.values()];
        dedos.set(e.pointerId, p);
        const agora = [...dedos.values()];
        beliscar(vista, this.janela, [antes[0]!, antes[1]!], [agora[0]!, agora[1]!]);
        return;
      }
      if (dedos.has(e.pointerId)) dedos.set(e.pointerId, p);
      if (!puxando || !vista || puxando.id !== e.pointerId) return;
      const [dx, dy] = [p.x - puxando.x, p.y - puxando.y];
      puxando.andou += Math.hypot(dx, dy);
      puxando.x = p.x;
      puxando.y = p.y;
      if (puxando.andou <= folga(e)) return;
      this.folha.classList.add('puxando');
      arrastar(vista, this.janela, dx, dy);
    });
    const soltar = (e: PointerEvent, valeClique: boolean): void => {
      const { puxando, dedos } = this;
      dedos.delete(e.pointerId);
      const [resta] = dedos;
      if (resta) {
        // Levantou um dos dedos da pinça: o outro continua arrastando de onde está.
        this.puxando = { id: resta[0], ...resta[1], andou: Infinity };
        return;
      }
      if (!puxando || puxando.id !== e.pointerId) return;
      this.puxando = null;
      this.folha.classList.remove('puxando');
      if (valeClique && puxando.andou <= folga(e)) {
        const p = lugar(e);
        this.escolher(p.x, p.y);
      }
    };
    tela.addEventListener('pointerup', (e) => soltar(e, true));
    tela.addEventListener('pointercancel', (e) => soltar(e, false));
    tela.addEventListener('pointerleave', () => {
      this.cursor = null;
      this.sujar();
    });
    this.folha.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (!this.vista) return;
      const p = lugar(e);
      // Cada navegador conta a roda de um jeito: linhas, páginas ou pixels.
      const voltas = e.deltaMode === 0 ? e.deltaY / 100 : e.deltaMode === 1 ? e.deltaY / 3 : e.deltaY;
      aproximar(this.vista, this.janela, p.x, p.y, G.zoomRoda ** -limitar(voltas, -3, 3));
      this.sujar();
    }, { passive: false });
    this.folha.addEventListener('contextmenu', (e) => e.preventDefault());

    this.raiz.addEventListener('click', (e) => this.clicar(e));
    this.raiz.addEventListener('change', (e) => {
      const alvo = e.target as HTMLInputElement;
      const id = alvo.dataset['filtro'] as FiltroMapa | undefined;
      if (!id) return;
      this.filtros[id] = alvo.checked;
      guardarFiltrosMapa(this.filtros);
      this.sujar();
    });
    // O botão clicado com o mouse não fica com o foco: as setas voltam a mover o mapa.
    this.raiz.addEventListener('pointerup', (e) => {
      if (e.target !== tela) setTimeout(() => this.soltarFoco());
    });
    addEventListener('keyup', (e) => {
      if (e.code.startsWith('Arrow')) this.setaNaLista = false;
    });
    addEventListener('keydown', (e) => {
      if (!this.aberto || !this.vista) return;
      if (this.focoNoPainel) {
        this.setaNaLista ||= e.code.startsWith('Arrow');
        return;
      }
      if (e.repeat) return;
      const { janela, vista } = this;
      const zoom = incluiCodigo(TECLAS_MAPA.aproximar, e.code) ? G.zoomBotao : incluiCodigo(TECLAS_MAPA.afastar, e.code) ? 1 / G.zoomBotao : 0;
      if (zoom) {
        aproximar(vista, janela, janela.larg / 2, janela.alt / 2, zoom);
        this.usarMira();
      } else if (incluiCodigo(TECLAS_MAPA.marcar, e.code)) this.marcarNaMira();
      else if (incluiCodigo(TECLAS_MAPA.tirar, e.code)) this.gps.tirar();
      else return;
      this.sujar();
    });
  }

  private clicar(e: MouseEvent): void {
    const botao = (e.target as Element).closest('button');
    if (!botao) return;
    const { fazer, lugar } = botao.dataset;
    this.recado('');
    const meio = [this.janela.larg / 2, this.janela.alt / 2] as const;
    if (fazer === 'fechar') this.fechar();
    else if (fazer === 'tirar') this.gps.tirar();
    else if (fazer === 'centralizar') this.centralizar();
    else if (fazer === 'lugares' || fazer === 'recolher') this.raiz.classList.toggle('com-lista', fazer === 'lugares');
    else if (this.vista && fazer === 'mais') aproximar(this.vista, this.janela, ...meio, G.zoomBotao);
    else if (this.vista && fazer === 'menos') aproximar(this.vista, this.janela, ...meio, 1 / G.zoomBotao);
    else if (lugar) {
      const l = this.lugares.find((o) => o.id === lugar);
      if (l) this.irPara(l);
      // Na tela pequena a lista cobre o mapa: sai da frente para mostrar o caminho.
      this.raiz.classList.remove('com-lista');
      this.mostrarRota = true;
    }
    this.sujar();
  }

  private usarMira(): void {
    this.mira = true;
    this.cursor = null;
    this.sujar();
  }

  private marcarNaMira(): void {
    // O primeiro aperto só mostra onde é o meio, para ninguém marcar às cegas.
    if (this.mira) this.escolher(this.janela.larg / 2, this.janela.alt / 2);
    else this.usarMira();
    this.sujar();
  }

  private centralizar(): void {
    if (!this.vista || !this.dados) return;
    this.vista.x = this.dados.x;
    this.vista.z = this.dados.z;
    this.vista.escala = Math.max(this.vista.escala, G.zoomCentrar);
    prenderVista(this.vista, this.janela);
    this.sujar();
  }

  /** Clique em um ponto da janela: tira o marcador, escolhe um lugar ou marca a rua. */
  private escolher(px: number, py: number): void {
    if (!this.vista) return;
    this.sujar();
    this.recado('');
    if (this.sobreMarcador(px, py)) {
      this.gps.tirar();
      return;
    }
    const lugar = this.lugarEm(px, py);
    if (lugar) {
      this.irPara(lugar);
      return;
    }
    const p = paraMundo(this.vista, this.janela, px, py);
    prenderNoMundo(p);
    this.gps.marcar({ ...p, nome: ruaPerto(p) });
  }

  private irPara(l: LugarMapa): void {
    this.recado('');
    // O GPS já segue o trabalho quando não há outro destino.
    if (l.tipo === 'destino') this.gps.tirar();
    else this.gps.marcar({ x: l.x, z: l.z, nome: l.nome, id: l.id });
  }

  /** Até onde um toque ou clique ainda acerta um ícone (pixels). */
  private get raio(): number {
    return this.toque ? G.raioIconeToque : G.raioIcone;
  }

  private sobreMarcador(px: number, py: number): boolean {
    const { marcado } = this.gps;
    if (!marcado) return false;
    const p = paraTela(this.vista!, this.janela, marcado.x, marcado.z);
    // O alfinete fica acima do ponto.
    return Math.hypot(p.x - px, p.y - G.icone * 1.3 - py) < this.raio + 3;
  }

  private lugarEm(px: number, py: number): LugarMapa | null {
    let melhor: LugarMapa | null = null;
    let menor: number = this.raio;
    for (const l of this.lugares) {
      if (!this.visivel(l)) continue;
      const p = paraTela(this.vista!, this.janela, l.x, l.z);
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < menor) [menor, melhor] = [d, l];
    }
    return melhor;
  }

  private visivel(l: LugarMapa): boolean {
    return l.tipo === 'destino' || this.filtros[l.filtro];
  }

  /** Monta a lista ao abrir: com o mapa na tela o jogo espera, então nada nela muda. */
  private listar(): void {
    const d = this.dados!;
    const moveis = d.marcadores.flatMap((m): LugarMapa[] =>
      m.tipo === 'moto' || m.tipo === 'destino'
        ? [{ id: m.tipo, tipo: m.tipo, nome: m.nome ?? '', filtro: 'moto', x: m.x, z: m.z }]
        : m.tipo === 'baile' ? [{ id: 'baile', tipo: 'baile', nome: m.nome ?? '', filtro: 'passeios', x: m.x, z: m.z }] : []);
    for (const l of [...moveis, ...this.fixos]) this.distancias.set(l.id, distanciaPelasRuas(d, l, d.emCarro));
    // Trabalho, moto e casa primeiro; depois os locais e os passeios, do mais perto ao mais longe.
    const vez = (l: LugarMapa): number =>
      l.tipo === 'destino' ? 0 : l.tipo === 'moto' ? 1 : l.tipo === 'casa' || l.tipo === 'baile' ? 2 : l.filtro === 'locais' ? 3 : 4;
    this.lugares = [...moveis, ...this.fixos].sort((a, b) => vez(a) - vez(b) || this.distancias.get(a.id)! - this.distancias.get(b.id)!);
    this.lista.replaceChildren(...this.lugares.map((l) => {
      const li = document.createElement('li');
      const botao = document.createElement('button');
      botao.dataset['lugar'] = l.id;
      const nome = document.createElement('span');
      nome.textContent = l.nome;
      const quanto = document.createElement('small');
      quanto.textContent = metros(this.distancias.get(l.id)!);
      botao.append(icone(l.tipo), nome, quanto);
      li.append(botao);
      return li;
    }));
    this.pegar('.ajuda').textContent = this.toque
      ? 'Um dedo arrasta, dois dedos aproximam e afastam. Toque em um lugar para marcar, e no marcador para tirar.'
      : `Mouse: clique marca, arraste move, a roda aproxima. Teclado: ${tecla('frente')} ${tecla('esquerda')} ${tecla('tras')} ${tecla('direita')} movem, `
      + `${tecla('umaMao')} e ${tecla('emPe')} aproximam e afastam, ${nomeDaTecla(TECLAS_MAPA.marcar[0])} marca, ${nomeDaTecla(TECLAS_MAPA.tirar[0])} tira. `
      + 'Controle: analógico move, A marca, X tira, Y centraliza.';
  }

  private recado(texto: string): void {
    this.textoRecado = texto;
  }

  private mostrarDestino(): void {
    const { destino, marcado, falta } = this.gps;
    const texto = this.textoRecado || (destino ? `${destino.nome}, a ${metros(falta)}` : `Sem destino. ${this.toque ? 'Toque' : 'Clique'} no mapa ou escolha um lugar.`);
    for (const p of this.raiz.querySelectorAll('[role=status]')) if (p.textContent !== texto) p.textContent = texto;
    for (const tirar of this.raiz.querySelectorAll<HTMLButtonElement>('[data-fazer=tirar]')) if (tirar.hidden !== !marcado) {
      // Botão escondido não pode ficar com o foco.
      if (!marcado && document.activeElement === tirar) tirar.blur();
      tirar.hidden = !marcado;
    }
    const escolhido = marcado ? marcado.id : destino ? 'destino' : undefined;
    for (const b of this.lista.querySelectorAll<HTMLElement>('button')) {
      const sim = b.dataset['lugar'] === escolhido;
      if ((b.getAttribute('aria-pressed') === 'true') !== sim) b.setAttribute('aria-pressed', String(sim));
    }
  }

  private desenhar(d: DadosMapa): void {
    const { c, janela, filtros, gps } = this;
    const v = this.vista!;
    const nitidez = Math.min(devicePixelRatio, 2);
    ajustar(this.tela, janela.larg * nitidez, janela.alt * nitidez);
    const k = v.escala * nitidez;
    c.setTransform(k, 0, 0, k, (janela.larg / 2 - v.x * v.escala) * nitidez, (janela.alt / 2 - v.z * v.escala) * nitidez);
    this.desenharFundo();
    c.drawImage(this.bairro, CANTO.x, CANTO.z, M.lado, M.lado);
    riscarRota(c, gps, d, 5 / v.escala);

    c.setTransform(nitidez, 0, 0, nitidez, 0, 0);
    if (filtros.nomes) this.escreverNomes();
    const apontado = this.apontado();
    const marcar = (tipo: TipoMarca, x: number, z: number, raio: number): void => {
      const p = paraTela(v, janela, x, z);
      desenharMarcador(c, tipo, p.x, p.y, raio);
    };
    for (const passeio of [true, false]) {
      for (const l of this.lugares) {
        if ((l.tipo === 'passeio') !== passeio || !this.visivel(l) || l.tipo === 'moto' || l.tipo === 'destino') continue;
        marcar(l.tipo, l.x, l.z, (passeio ? G.iconePasseio : G.icone) + (l === apontado ? 3 : 0));
      }
    }
    for (const m of d.marcadores) {
      if ((m.tipo === 'policia' || m.tipo === 'bloqueio' || m.tipo === 'blitz') && !filtros.policia) continue;
      if (m.tipo === 'moto' && !filtros.moto) continue;
      // O baile já foi desenhado com os lugares da lista.
      if (m.tipo === 'baile') continue;
      marcar(m.tipo, m.x, m.z, G.icone + (apontado?.id === m.tipo ? 3 : 0));
    }
    const eu = paraTela(v, janela, d.x, d.z);
    desenharSeta(c, eu.x, eu.y, giroNoMapa(d.angulo), G.seta);
    if (gps.marcado) marcar('marcado', gps.marcado.x, gps.marcado.z, G.icone);
    if (this.mira) this.desenharMira();
  }

  /** Mato, areia e mar continuam para os lados, além do desenho do bairro. */
  private desenharFundo(): void {
    const { c } = this;
    const longe = 3000;
    const faixa = (z0: number, z1: number, cor: string): void => {
      c.fillStyle = cor;
      c.fillRect(M.meio[0] - longe, z0, longe * 2, z1 - z0);
    };
    faixa(-longe, ORLA.calcadaoFim, COR.terreno);
    faixa(ORLA.calcadaoFim, longe, COR.agua);
    faixa(ORLA.calcadaoFim, ORLA.limite - 20, CORES_FORA.areia);
  }

  private desenharMira(): void {
    const { c, janela } = this;
    const [x, y] = [janela.larg / 2, janela.alt / 2];
    c.beginPath();
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      c.moveTo(x + a * 7, y + b * 7);
      c.lineTo(x + a * 20, y + b * 20);
    }
    c.lineCap = 'round';
    c.strokeStyle = COR.tinta;
    c.lineWidth = 7;
    c.stroke();
    c.strokeStyle = COR.cal;
    c.lineWidth = 3;
    c.stroke();
  }

  private escreverNomes(): void {
    const { c, janela } = this;
    const v = this.vista!;
    const pixels = limitar(G.letra * v.escala, G.letraMenor, G.letraMaior);
    c.font = `${pixels.toFixed(1)}px "Lilita One", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    c.lineWidth = pixels * 0.28;
    c.strokeStyle = COR.tinta;
    c.fillStyle = COR.cal;
    const escrever = (texto: string, x: number, z: number, vertical = false, descer = 0): void => {
      const p = paraTela(v, janela, x, z);
      if (p.x < -120 || p.y < -120 || p.x > janela.larg + 120 || p.y > janela.alt + 120) return;
      c.save();
      c.translate(p.x, p.y + descer);
      if (vertical) c.rotate(-Math.PI / 2);
      c.strokeText(texto, 0, 0);
      c.fillText(texto, 0, 0);
      c.restore();
    };
    const P = CIDADE.passo;
    // Cada nome fica no meio de um quarteirão, alternando para não formar uma linha só. De perto, ele se repete.
    const lugares = (i: number): number[] =>
      v.escala < G.zoomRepetirNomes ? [i % 2 ? 4.5 : 1.5] : i % 2 ? [0.5, 2.5, 4.5, 6.5] : [1.5, 3.5, 5.5];
    RUAS_VERTICAIS.forEach((nome, i) => lugares(i).forEach((q) => this.naRota(i * P, q * P) || escrever(nome, i * P, q * P, true)));
    RUAS_HORIZONTAIS.forEach((nome, i) => lugares(i).forEach((q) => this.naRota(q * P, i * P) || escrever(nome, q * P, i * P)));
    // Lugares: embaixo do ícone. Os do bairro, só quando há espaço; os de fora, sempre.
    const menor = Math.max(G.letraMenor, pixels * G.letraLugar);
    c.font = `${menor.toFixed(1)}px "Lilita One", sans-serif`;
    for (const l of this.fixos) {
      if (l.id.startsWith('fora-') || v.escala >= G.zoomNomesLugares) escrever(l.nome, l.x, l.z, false, G.icone + menor * 0.9);
    }
  }

  /** A linha do GPS passa por este ponto? */
  private naRota(x: number, z: number): boolean {
    const { rota, trecho, aqui } = this.gps;
    let a: { x: number; z: number } = aqui;
    for (let i = trecho + 1; i < rota.length; i++) {
      const b = rota[i]!;
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = limitar(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      if (Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < G.nomeLongeDaRota) return true;
      a = b;
    }
    return false;
  }

  private apontado(): LugarMapa | null {
    const p = this.mira ? { x: this.janela.larg / 2, y: this.janela.alt / 2 } : this.cursor;
    return p && !this.puxando ? this.lugarEm(p.x, p.y) : null;
  }

  /** Nome e distância do que está embaixo do cursor ou da mira. */
  private rotular(d: DadosMapa): void {
    const { dica, janela } = this;
    const p = this.mira ? { x: janela.larg / 2, y: janela.alt / 2 } : this.cursor;
    dica.hidden = !p || (this.puxando?.andou ?? 0) > G.folgaClique;
    if (!p || dica.hidden) return;
    const lugar = this.lugarEm(p.x, p.y);
    let texto: string;
    if (this.sobreMarcador(p.x, p.y)) texto = `${this.gps.marcado!.nome}: ${this.mira ? 'aperte de novo' : this.toque ? 'toque' : 'clique'} para tirar`;
    else if (lugar) texto = `${lugar.nome}, ${metros(this.distancias.get(lugar.id) ?? 0)}`;
    else {
      const m = paraMundo(this.vista!, janela, p.x, p.y);
      prenderNoMundo(m);
      texto = `${ruaPerto(m)}, ${metros(distanciaPelasRuas(d, m, d.emCarro))}`;
    }
    if (dica.textContent !== texto) dica.textContent = texto;
    // Perto da borda direita, o rótulo passa para o outro lado do cursor.
    const paraEsquerda = p.x > janela.larg - 260;
    dica.style.transform = `translate(${Math.round(p.x + (paraEsquerda ? -16 : 18))}px, ${Math.round(Math.min(p.y + 18, janela.alt - 44))}px)${paraEsquerda ? ' translateX(-100%)' : ''}`;
  }

  private pegar<T extends HTMLElement>(seletor: string): T {
    const elemento = this.raiz.querySelector<T>(seletor);
    if (!elemento) throw new Error(`Elemento do mapa não encontrado: ${seletor}`);
    return elemento;
  }
}

/** O mesmo ícone do mapa, para a lista. */
function icone(tipo: TipoMarca): HTMLCanvasElement {
  const { tela, c } = criarTela(56);
  desenharMarcador(c, tipo, 28, 28, 23);
  return tela;
}
