import './telefone.css';
import { GOLPE } from '../config/golpes';
import { maestria, premioDaHistoria } from '../gameplay/qg';
import { escolherHistoria, Ligacao, separarChaves, type ResultadoGolpe } from '../gameplay/golpes';

export type { ResultadoGolpe };

type Tela = 'instrucoes' | 'ligacao' | 'resultado';
const TECLA_DESLIGAR = 'KeyX';
/** Sem quadros por este tempo (ms), o jogo está pausado. */
const PAUSADO_APOS = 250;
/** Teclas que o telefone usa: não chegam ao resto do jogo enquanto ele está aberto. */
const USADAS = new Set([TECLA_DESLIGAR, 'Enter', 'NumpadEnter', 'Space', 'Tab']);

/** Mesa do operador: a ligação, as respostas e o resultado. */
export class TelefoneUI {
  private readonly raiz = document.createElement('section');
  private ligacao: Ligacao | null = null;
  private aoTerminar: ((r: ResultadoGolpe) => void) | null = null;
  private tela: Tela = 'instrucoes';
  private ultima: string | null = null;
  private jaExplicou = false;
  /** Etapa e fase já desenhadas, para só mexer na página quando mudam. */
  private desenhado = '';
  private letras = 0;
  /** Último quadro com o jogo andando (ms). Com o jogo pausado, as teclas são do menu. */
  private ultimoQuadro = 0;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'telefone';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Telefone do QG');
    this.raiz.innerHTML = `
      <div class="tel-mesa">
        <aside class="tel-ficha">
          <div class="tel-aba">Ficha do dia</div>
          <h2 data-t="titulo"></h2>
          <p class="tel-nome" data-t="nome"></p>
          <p data-t="descricao"></p>
          <p class="tel-premio" data-t="premio"></p>
          <p data-t="maestria"></p>
          <div class="tel-barra"><span>Confiança</span><i><b data-t="confianca"></b></i></div>
          <div class="tel-barra ruim"><span>Desconfiança</span><i><b data-t="desconfianca"></b></i></div>
          <p class="tel-etapa" data-t="etapa"></p>
          <small>Brincadeira de um jogo de humor. Na vida real, golpe é crime e machuca gente de verdade.</small>
        </aside>
        <div class="tel-corpo">
          <div data-tela="instrucoes">
            <h2>Como funciona</h2>
            <ul>
              <li>Você inventa uma história absurda, e a pessoa faz perguntas.</li>
              <li>Repare nas <mark>palavras destacadas</mark>: a resposta certa combina com elas.</li>
              <li>Guarde os detalhes que você mesmo disse. A pessoa vai conferir.</li>
              <li>Errar ou demorar aumenta a desconfiança. Se ela encher, a pessoa chama a polícia.</li>
            </ul>
            <button data-acao="ligar">Ligar <kbd>Enter</kbd></button>
          </div>
          <div data-tela="ligacao">
            <p class="tel-eu"><span>Você</span><q data-t="minha"></q></p>
            <div class="tel-fala"><span data-t="quem"></span><p data-t="fala" aria-hidden="true"></p>
              <p class="tel-leitor" data-t="leitor" aria-live="polite"></p></div>
            <div class="tel-tempo" role="timer" aria-label="Tempo para responder"><b data-t="tempo"></b></div>
            <div class="tel-opcoes">${[1, 2, 3, 4]
              .map((n) => `<button data-opcao="${n - 1}"><kbd>${n}</kbd><span></span></button>`)
              .join('')}</div>
            <button class="tel-desligar" data-acao="desligar">Desligar <kbd>X</kbd></button>
          </div>
          <div data-tela="resultado">
            <h2 data-t="fim-titulo" role="status"></h2>
            <p data-t="fim-valor" class="tel-valor"></p>
            <p data-t="fim-texto"></p>
            <button data-acao="continuar">Continuar <kbd>Enter</kbd></button>
          </div>
        </div>
      </div>`;
    // Antes dos painéis de menu e pausa, para a pausa aparecer por cima.
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      const botao = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!botao) return;
      if (botao.dataset['opcao'] !== undefined) this.responder(Number(botao.dataset['opcao']));
      else if (botao.dataset['acao'] === 'ligar') this.comecar();
      else if (botao.dataset['acao'] === 'desligar') this.ligacao?.desligar();
      else if (botao.dataset['acao'] === 'continuar') this.fechar();
    });
  }

  get aberto(): boolean {
    return this.aoTerminar !== null;
  }

  /** A ligação acabou e o resultado está na tela, ainda sem ser entregue? */
  get terminada(): boolean {
    return this.aberto && this.ligacao?.fase === 'fim';
  }

  /** `golpes`: quantas ligações já deram certo; define a maestria e o valor. */
  abrir(golpes: number, aoTerminar: (r: ResultadoGolpe) => void): void {
    if (this.aberto) return;
    this.aoTerminar = aoTerminar;
    const historia = escolherHistoria(this.ultima, Math.random);
    this.ultima = historia.id;
    this.ligacao = new Ligacao(historia, Math.random, premioDaHistoria(historia.dificuldade, golpes));
    const m = maestria(golpes);
    this.escrever('maestria', `Maestria: ${m.nome}${m.faltam === null ? '' : ` (faltam ${m.faltam} para subir)`}`);
    this.desenhado = '';
    this.escrever('titulo', historia.titulo);
    this.escrever('nome', historia.vitima.nome);
    this.escrever('quem', historia.vitima.nome);
    this.escrever('descricao', historia.vitima.descricao);
    this.escrever('premio', `Vale de R$ ${this.ligacao.premio.map((v) => v.toLocaleString('pt-BR')).join(' a R$ ')}`);
    this.raiz.hidden = false;
    this.medidores(this.ligacao);
    window.addEventListener('keydown', this.aoTeclar, true);
    if (this.jaExplicou) this.comecar();
    else this.mostrar('instrucoes');
  }

  /** Desliga o telefone e entrega o resultado: o da ligação, se ela já tinha terminado. */
  fechar(): void {
    const avisar = this.aoTerminar;
    if (!avisar) return;
    this.ligacao?.desligar();
    const resultado = this.ligacao?.resultado ?? { tipo: 'desligou' };
    this.aoTerminar = null;
    this.ligacao = null;
    window.removeEventListener('keydown', this.aoTeclar, true);
    this.raiz.hidden = true;
    avisar(resultado);
  }

  atualizar(dt: number): void {
    this.ultimoQuadro = performance.now();
    const l = this.ligacao;
    if (!l || this.tela !== 'ligacao') return;
    l.atualizar(dt);
    if (l.fase === 'fim') {
      this.mostrarResultado(l);
      return;
    }
    const chave = `${l.etapa} ${l.fase}`;
    if (chave !== this.desenhado) {
      this.desenhado = chave;
      this.desenharFase(l);
    }
    this.digitar(dt);
    const fracao = l.fase === 'fala' ? l.restante / l.tempo : 0;
    const tempo = this.pegar('tempo');
    tempo.style.transform = `scaleX(${fracao.toFixed(3)})`;
    tempo.classList.toggle('pouco', fracao < 0.3);
    this.medidores(l);
  }

  private readonly aoTeclar = (e: KeyboardEvent): void => {
    if (performance.now() - this.ultimoQuadro > PAUSADO_APOS) return;
    const numero = /^(?:Digit|Numpad)([1-4])$/.exec(e.code)?.[1];
    if (!numero && !USADAS.has(e.code)) return;
    e.stopPropagation();
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (numero && this.tela === 'ligacao') {
      this.responder(Number(numero) - 1);
    } else if (e.code === TECLA_DESLIGAR && this.tela === 'ligacao') {
      this.ligacao?.desligar();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      if (this.tela === 'ligacao') return; // Enter aperta o botão em foco, como em qualquer página.
      e.preventDefault();
      if (this.tela === 'instrucoes') this.comecar();
      else this.fechar();
    }
  };

  private comecar(): void {
    this.jaExplicou = true;
    this.mostrar('ligacao');
    this.atualizar(0);
  }

  private responder(indice: number): void {
    const certa = this.ligacao?.responder(indice);
    if (certa === null || certa === undefined) return;
    this.botoes()[indice]?.classList.add(certa ? 'certa' : 'errada');
  }

  private desenharFase(l: Ligacao): void {
    const fala = this.pegar('fala');
    const respondendo = l.fase === 'fala';
    fala.replaceChildren();
    this.letras = 0;
    for (const p of separarChaves(respondendo ? l.fala.texto : l.reacao)) {
      // Cada pedaço já ocupa o lugar dele, para o texto não pular enquanto é digitado.
      const pedaco = document.createElement(p.chave ? 'mark' : 'span');
      for (const letra of p.texto) {
        const s = document.createElement('i');
        s.textContent = letra;
        pedaco.append(s);
      }
      fala.append(pedaco);
    }
    this.escrever('leitor', fala.textContent ?? '');
    this.escrever('minha', l.minhaFala);
    this.escrever('etapa', `Pergunta ${Math.min(l.etapa + 1, l.total)} de ${l.total}`);
    this.botoes().forEach((botao, i) => {
      botao.setAttribute('aria-disabled', String(!respondendo));
      if (!respondendo) return;
      botao.classList.remove('certa', 'errada');
      const texto = botao.querySelector('span');
      if (texto) texto.textContent = l.fala.opcoes[i]?.texto ?? '';
    });
  }

  private digitar(dt: number): void {
    const letras = this.pegar('fala').querySelectorAll('i');
    if (this.letras >= letras.length) return;
    const antes = Math.floor(this.letras);
    const direto = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.letras = direto ? letras.length : Math.min(letras.length, this.letras + dt * GOLPE.letrasPorSegundo);
    for (let i = antes; i < Math.floor(this.letras); i++) letras[i]?.classList.add('dita');
  }

  private medidores(l: Ligacao): void {
    this.pegar('confianca').style.width = `${l.confianca.toFixed(0)}%`;
    this.pegar('desconfianca').style.width = `${l.desconfianca.toFixed(0)}%`;
  }

  private mostrarResultado(l: Ligacao): void {
    const r = l.resultado;
    if (!r) return;
    this.medidores(l);
    const nome = l.historia.vitima.nome;
    this.escrever('fim-valor', r.tipo === 'sucesso' ? `+ R$ ${r.valor.toLocaleString('pt-BR')}` : 'R$ 0');
    if (r.tipo === 'sucesso') {
      this.escrever('fim-titulo', 'Caiu na conversa!');
      this.escrever('fim-texto', `${nome} desligou feliz da vida e já está contando para todo mundo.`);
    } else if (r.tipo === 'denuncia') {
      this.escrever('fim-titulo', 'Desconfiou!');
      this.escrever('fim-texto', `${nome} bateu o telefone e está ligando para a polícia.`);
    } else {
      this.escrever('fim-titulo', 'Você desligou');
      this.escrever('fim-texto', 'Ninguém ganhou nada, ninguém desconfiou de nada.');
    }
    this.mostrar('resultado');
  }

  private mostrar(tela: Tela): void {
    this.tela = tela;
    for (const t of this.raiz.querySelectorAll<HTMLElement>('[data-tela]')) {
      t.hidden = t.dataset['tela'] !== tela;
      if (!t.hidden) t.querySelector<HTMLButtonElement>('button')?.focus();
    }
    // Na ligação, foco fora das opções: um Enter distraído não pode responder sozinho.
    if (tela === 'ligacao' && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  private botoes(): HTMLButtonElement[] {
    return [...this.raiz.querySelectorAll<HTMLButtonElement>('[data-opcao]')];
  }

  private escrever(nome: string, texto: string): void {
    this.pegar(nome).textContent = texto;
  }

  private pegar(nome: string): HTMLElement {
    const elemento = this.raiz.querySelector<HTMLElement>(`[data-t="${nome}"]`);
    if (!elemento) throw new Error(`Elemento do telefone não encontrado: ${nome}`);
    return elemento;
  }
}
