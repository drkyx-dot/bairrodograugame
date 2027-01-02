import '@fontsource/lilita-one/latin-400.css';
import '@fontsource/rubik/latin-400.css';
import '@fontsource/rubik/latin-600.css';
import './estilo.css';
import './telas-celular.css';
import './jogo-celular.css';
import { ehToque } from '../core/aparelho';
import type { SituacaoTela } from '../core/tela-cheia';
import { alinharInicio, telaDeInicio } from './inicio';

export type Painel = 'carregando' | 'menu' | 'pausa' | 'opcoes' | 'teclas' | 'desafios' | 'config' | 'tela-cheia' | 'instalar' | 'erro' | null;

/** Telas abertas a partir do menu ou da pausa, que têm para onde voltar. */
const SECUNDARIAS: readonly Painel[] = ['opcoes', 'teclas', 'desafios', 'config', 'tela-cheia', 'instalar'];
const VOLTAR = '<button data-voltar class="leve">Voltar</button>';

/** Telas em HTML por cima do canvas. */
export class Interface {
  private readonly fps: HTMLElement;
  private readonly progresso: HTMLElement;
  private readonly etapa: HTMLElement;
  private readonly mensagemErro: HTMLElement;
  private readonly voltarCheia: HTMLElement;
  private quadros = 0;
  private tempo = 0;
  private pior = 0;

  aoJogar: () => void = () => undefined;
  /** Respondeu ao convite de tela cheia: com ou sem ela, o jogo começa. */
  aoResponderConvite: (cheia: boolean) => void = () => undefined;
  /** O botão "Tela cheia" do menu e da pausa. */
  aoTelaCheia: () => void = () => undefined;
  /** Jogar com o tutorial desde o começo. */
  aoTutorial: () => void = () => undefined;
  /** Qualquer botão das telas foi apertado. */
  aoClicar: () => void = () => undefined;
  /** O botão "Personagem" da tela de início. */
  aoPersonagem: () => void = () => undefined;
  private atual: Painel = 'carregando';
  /** De onde cada tela secundária foi aberta: as Teclas podem vir das Configurações, que vieram do início. */
  private readonly origem = new Map<Painel, Painel>();
  /** Liga ou desliga o som e devolve se ficou ligado. */
  aoTrocarSom: () => boolean = () => true;

  /** Apagar o progresso salvo, já confirmado. */
  aoApagar: () => void = () => undefined;

  constructor(private readonly raiz: HTMLElement) {
    raiz.innerHTML = `
      <button id="voltar-cheia" data-tela-cheia aria-label="Voltar para a tela cheia" hidden></button>
      <section class="abertura" data-painel="carregando">
        <h1 class="escondido">Bairro do Grau</h1>
        <div class="barra-abertura">
          <div class="linha"><p id="etapa" role="status">Carregando</p><output id="porcento" aria-hidden="true">0%</output></div>
          <div class="pista" id="progresso" role="progressbar" aria-label="Carregamento" aria-valuemin="0" aria-valuemax="100"><i></i></div>
        </div>
      </section>
      ${telaDeInicio()}
      <section class="painel" data-painel="config" hidden>
        <div class="cartao"><h2>Configurações</h2>
          <nav class="lista"><button data-abrir="teclas">Teclas</button><button data-tutorial>Jogar com o tutorial</button>
            <button data-tela-cheia>Tela cheia</button></nav>
          <div class="rodape">${VOLTAR}</div></div>
      </section>
      <section class="painel" data-painel="pausa" hidden>
        <div class="cartao"><h2>Jogo pausado</h2>
          <nav class="lista"><button data-jogar>Continuar</button><button data-abrir="opcoes">Opções</button>
            <button data-abrir="teclas">Teclas</button><button data-abrir="desafios" id="desafios-titulo">Desafios</button>
            <button data-tutorial>Tutorial</button><button data-tela-cheia>Tela cheia</button></nav>
          <div class="rodape"><button data-som class="leve">Som ligado</button><button data-apagar class="leve">Apagar progresso</button></div></div>
      </section>
      <section class="painel" data-painel="opcoes" hidden>
        <div class="cartao larga"><h2>Opções</h2><div class="corpo" id="opcoes"></div>${VOLTAR}</div>
      </section>
      <section class="painel" data-painel="teclas" hidden>
        <div class="cartao larga"><h2>Teclas</h2><div class="corpo" id="teclas"></div>${VOLTAR}</div>
      </section>
      <section class="painel" data-painel="desafios" hidden>
        <div class="cartao larga"><h2>Desafios</h2><div class="corpo"><ul class="desafios"></ul></div>${VOLTAR}</div>
      </section>
      <section class="painel" data-painel="tela-cheia" hidden>
        <div class="cartao"><h2>Jogue em tela cheia</h2><p>Para o melhor desempenho, jogue em tela cheia.</p>
          <nav class="lista"><button data-jogar="cheia">Jogar em tela cheia</button></nav>
          <button data-jogar="assim" class="leve">Agora não</button></div>
      </section>
      <section class="painel" data-painel="instalar" hidden>
        <div class="cartao"><h2>Jogue em tela cheia</h2><p>Para o melhor desempenho, jogue em tela cheia. Neste navegador, isso pede três passos:</p>
          <ol><li>Toque em <b>Compartilhar</b> <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3M8 6l4-4 4 4M7 10H5v11h14V10h-2"/></svg> (ou no menu do navegador).</li>
            <li>Escolha <b>Adicionar à Tela de Início</b>.</li><li>Abra o jogo pelo ícone novo.</li></ol>
          <p class="menor">O jogo aberto pelo ícone pode começar com o progresso do zero, separado deste.</p>
          <div class="rodape"><button data-jogar="assim">Jogar aqui mesmo</button><button data-voltar class="leve">Voltar</button></div></div>
      </section>
      <section class="painel" data-painel="erro" hidden>
        <div class="cartao"><h2 id="erro-titulo"></h2><p id="erro" role="alert"></p>
          <button data-recarregar>Recarregar</button></div>
      </section>
      <output id="fps" hidden></output>`;
    this.fps = this.pegar('#fps');
    this.progresso = this.pegar('#progresso');
    this.etapa = this.pegar('#etapa');
    this.mensagemErro = this.pegar('#erro');
    this.voltarCheia = this.pegar('#voltar-cheia');
    this.voltarCheia.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/></svg>';
    this.marcarAparelho();
    alinharInicio(raiz);
    this.pegar('[data-personagem]').addEventListener('click', () => this.aoPersonagem());
    for (const botao of raiz.querySelectorAll<HTMLElement>('[data-jogar]')) {
      const modo = botao.dataset['jogar'];
      botao.addEventListener('click', () => (modo === 'cheia' || modo === 'assim' ? this.aoResponderConvite(modo === 'cheia') : this.aoJogar()));
    }
    for (const botao of raiz.querySelectorAll('[data-tela-cheia]')) botao.addEventListener('click', () => this.aoTelaCheia());
    for (const botao of raiz.querySelectorAll('[data-tutorial]')) botao.addEventListener('click', () => this.aoTutorial());
    for (const botao of raiz.querySelectorAll<HTMLElement>('[data-abrir]')) {
      botao.addEventListener('click', () => this.abrirDaqui(botao.dataset['abrir'] as Painel));
    }
    for (const botao of raiz.querySelectorAll('[data-voltar]')) botao.addEventListener('click', () => this.voltar());
    raiz.addEventListener('click', (e) => {
      if (e.target instanceof Element && e.target.closest('button')) this.aoClicar();
    });
    // Setas andam pelos botões; nos controles deslizantes, só para cima e para baixo.
    raiz.addEventListener('keydown', (e) => {
      const passo = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (passo !== 0 && this.mover(passo)) e.preventDefault();
    });
    const apagar = this.pegar('[data-apagar]');
    apagar.addEventListener('click', () => {
      // Pede um segundo clique, para ninguém perder tudo sem querer.
      if (apagar.textContent === 'Apagar mesmo?') this.aoApagar();
      else apagar.textContent = 'Apagar mesmo?';
    });
    const [som, mudo] = [this.pegar('[data-som]'), this.pegar('[data-mudo]')];
    for (const b of [som, mudo]) b.addEventListener('click', () => {
      const ligado = this.aoTrocarSom();
      som.textContent = ligado ? 'Som ligado' : 'Som desligado';
      mudo.setAttribute('aria-pressed', String(ligado));
    });
  }

  /** A classe `movel` liga as telas compactas: aparelho de toque, ou notebook enquanto se joga tocando na tela. */
  private marcarAparelho(): void {
    const { classList } = document.documentElement;
    const conferir = (): void => {
      const movel = ehToque() || classList.contains('toque');
      if (classList.contains('movel') !== movel) classList.toggle('movel', movel);
    };
    conferir();
    new MutationObserver(conferir).observe(document.documentElement, { attributeFilter: ['class'] });
  }

  /** Abre uma tela a partir da atual; o botão de voltar retorna para cá. */
  abrirDaqui(painel: Painel): void {
    this.origem.set(painel, this.atual);
    this.mostrar(painel);
  }

  /** O botão diz o que vai acontecer; some quando o jogo instalado já ocupa a tela toda. */
  nomearTelaCheia(situacao: SituacaoTela): void {
    const serve = situacao === 'cheia' || situacao === 'pode' || (situacao === 'nao-tem' && ehToque());
    for (const botao of this.raiz.querySelectorAll<HTMLElement>('.lista [data-tela-cheia]')) {
      botao.hidden = !serve;
      botao.textContent = situacao === 'cheia' ? 'Sair da tela cheia' : 'Tela cheia';
    }
    this.pegar('[data-icone]').hidden = !serve;
  }

  /** Botão pequeno durante o jogo, para quem saiu da tela cheia sem querer. */
  oferecerTelaCheia(sim: boolean): void {
    this.voltarCheia.hidden = !sim;
  }

  /** Na pausa, com o tutorial em andamento, o botão serve para encerrá-lo. */
  nomearTutorial(ativo: boolean): void {
    this.pegar('[data-painel=pausa] [data-tutorial]').textContent = ativo ? 'Encerrar tutorial' : 'Tutorial';
  }

  /** Atualiza a lista de desafios da pausa. */
  listarDesafios(lista: readonly { nome: string; premio: number; feito: boolean; quanto: string }[]): void {
    this.pegar('#desafios-titulo').textContent = `Desafios (${lista.filter((d) => d.feito).length} de ${lista.length})`;
    this.pegar('.desafios').replaceChildren(
      ...lista.map((d) => {
        const li = document.createElement('li');
        li.classList.toggle('feito', d.feito);
        const nome = document.createElement('span');
        nome.textContent = d.nome;
        const lado = document.createElement('span');
        lado.textContent = d.feito ? 'Cumprido' : `${d.quanto} · R$ ${d.premio.toLocaleString('pt-BR')}`;
        li.append(nome, lado);
        return li;
      }),
    );
  }

  /** Vai para o próximo botão da tela aberta (1) ou o anterior (-1). Devolve false se não há tela. */
  mover(passo: number): boolean {
    // Sem menu, vale a janela do jogo que estiver aberta: celular, oficina, telefone ou boletim.
    const tela = this.raiz.querySelector(this.atual ? `[data-painel="${this.atual}"]` : '[role=dialog]:not([hidden])');
    if (!tela) return false;
    const itens = [...tela.querySelectorAll<HTMLElement>('button:not(:disabled), input')].filter((e) => e.offsetParent !== null);
    const i = itens.indexOf(document.activeElement as HTMLElement);
    itens[(i + passo + itens.length) % itens.length]?.focus();
    return itens.length > 0;
  }

  /** Aperta o botão em foco (controle), ou muda o valor do controle deslizante em foco. */
  acionar(passo = 0): void {
    const foco = document.activeElement;
    if (foco instanceof HTMLInputElement && foco.type === 'checkbox') foco.click();
    else if (foco instanceof HTMLInputElement && passo !== 0) {
      if (passo > 0) foco.stepUp();
      else foco.stepDown();
      foco.dispatchEvent(new Event('input', { bubbles: true }));
      foco.dispatchEvent(new Event('change', { bubbles: true }));
    } else if (foco instanceof HTMLButtonElement && passo === 0 && this.raiz.contains(foco)) foco.click();
  }

  /** Fecha a tela secundária. Devolve false se a tela aberta não tem para onde voltar. */
  voltar(): boolean {
    if (!SECUNDARIAS.includes(this.atual)) return false;
    const vinhaDe = this.atual;
    const origem = this.origem.get(vinhaDe) ?? 'menu';
    this.mostrar(origem);
    this.raiz.querySelector<HTMLElement>(`[data-painel="${origem ?? ''}"] [data-abrir="${vinhaDe ?? ''}"]`)?.focus();
    return true;
  }

  mostrar(painel: Painel): void {
    this.atual = painel;
    this.pegar('[data-apagar]').textContent = 'Apagar progresso';
    for (const p of this.raiz.querySelectorAll<HTMLElement>('[data-painel]')) {
      p.hidden = p.dataset['painel'] !== painel;
      if (!p.hidden) (p.querySelector<HTMLElement>('[data-jogar]') ?? p.querySelector<HTMLElement>('button, input'))?.focus();
    }
    if (painel === null && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  /** O jogo ainda não chegou ao menu? */
  get carregando(): boolean {
    return this.atual === 'carregando';
  }

  carregar(fracao: number, etapa: string): void {
    const cem = String(Math.round(fracao * 100));
    this.progresso.style.setProperty('--f', String(fracao));
    this.progresso.setAttribute('aria-valuenow', cem);
    this.pegar('#porcento').textContent = `${cem}%`;
    this.etapa.textContent = etapa;
  }

  /** Tela sem volta: só resta recarregar a página. */
  erro({ titulo, texto }: { titulo: string; texto: string }, recarregar: () => void): void {
    this.pegar('#erro-titulo').textContent = titulo;
    this.mensagemErro.textContent = texto;
    this.pegar('[data-recarregar]').onclick = recarregar;
    this.mostrar('erro');
  }

  /** Oferece a versão nova no menu. `atualizar` devolve false se outra aba do jogo impede. */
  versaoNova(atualizar: () => Promise<boolean>): void {
    const aviso = this.pegar('#versao-nova');
    aviso.hidden = false;
    this.pegar('#versao-nova button').onclick = async () => {
      if (!(await atualizar())) this.pegar('#versao-nova p').textContent = 'Feche as outras abas do jogo e tente de novo.';
    };
  }

  alternarFps(): void {
    this.fps.hidden = !this.fps.hidden;
  }

  /** Conta os quadros e atualiza o texto duas vezes por segundo. */
  medir(dt: number, desenhos: number, triangulos: number): void {
    this.quadros++;
    this.tempo += dt;
    this.pior = Math.max(this.pior, dt);
    if (this.tempo < 0.5) return;
    if (!this.fps.hidden) {
      this.fps.textContent =
        `${Math.round(this.quadros / this.tempo)} FPS\n` +
        `pior quadro: ${(this.pior * 1000).toFixed(1)} ms\n` +
        `desenhos: ${desenhos}\n` +
        `triângulos: ${triangulos.toLocaleString('pt-BR')}`;
    }
    this.quadros = this.tempo = this.pior = 0;
  }

  private pegar<T extends HTMLElement>(seletor: string): T {
    const elemento = this.raiz.querySelector<T>(seletor);
    if (!elemento) throw new Error(`Elemento da interface não encontrado: ${seletor}`);
    return elemento;
  }
}
