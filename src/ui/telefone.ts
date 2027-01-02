import './telefone.css';
import type { PerspectiveCamera } from 'three';
import { CENA_LIGACAO as C, GOLPE, HISTORIAS, TROPA, type Historia } from '../config/golpes';
import { Ligacao, separarChaves, type ResultadoGolpe } from '../gameplay/golpes';
import { faltamPara, maestria, relogio } from '../gameplay/qg';
import type { GestoLigacao, ModeloPersonagem } from '../player/modelo';
import { doLocal, type Local } from '../world/cidade-dados';
import { retrato } from './retrato';
import { desvioDaVitrine } from './vitrine';

export type { ResultadoGolpe };
export type SomDoTelefone = 'chamando' | 'conquista' | 'risada' | 'clique' | 'aviso';

type Tela = 'grade' | 'instrucoes' | 'chamando' | 'abertura' | 'ligacao' | 'resultado';
const TECLA_DESLIGAR = 'KeyX';
/** Sem quadros por este tempo (ms), o jogo está pausado. */
const PAUSADO_APOS = 250;
/** Teclas que o telefone usa: não chegam ao resto do jogo enquanto ele está aberto. */
const USADAS = new Set([TECLA_DESLIGAR, 'Enter', 'NumpadEnter', 'Space', 'Tab']);

const reais = (n: number): string => `R$ ${n.toLocaleString('pt-BR')}`;
/** Faixa de valores curta, para a grade: "R$ 2,5 a 6 mil". Os dois valores são sempre da mesma grandeza. */
const faixa = ([de, ate]: readonly [number, number]): string => {
  const por = ate >= 1e6 ? 1e6 : 1e3;
  const n = (v: number): string => (v / por).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  return `R$ ${n(de)} a ${n(ate)} ${por === 1e6 ? 'milhões' : 'mil'}`;
};

/** Telefone do QG: a grade de golpes, a ligação e a comemoração, com ele ao vivo no fundo. */
export class TelefoneUI {
  /** Sons da ligação. */
  aoSoar: (som: SomDoTelefone) => void = () => undefined;
  /** Entrou (true) ou saiu (false) da comemoração do golpe bem-sucedido. */
  aoComemorar: (sim: boolean) => void = () => undefined;
  private readonly raiz = document.createElement('section');
  private ligacao: Ligacao | null = null;
  private aoTerminar: ((r: ResultadoGolpe) => void) | null = null;
  private tela: Tela = 'grade';
  private golpes = 0;
  private escolhida: Historia | null = null;
  private jaExplicou = false;
  /** Etapa e fase já desenhadas, para só mexer na página quando mudam. */
  private desenhado = '';
  private letras = 0;
  /** Há quanto tempo esta tela está aberta, e há quanto tempo a pessoa atendeu (s). */
  private naTela = 0;
  private falando = 0;
  /** Relógio da cena, que só anda com o jogo andando (s). */
  private cena = 0;
  /** Último quadro com o jogo andando (ms). Com o jogo pausado, as teclas são do menu. */
  private ultimoQuadro = 0;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'telefone';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Telefone do QG');
    this.raiz.innerHTML = `
      <div class="tel-notas" aria-hidden="true"></div>
      <div class="tel-painel">
        <div data-tela="grade">
          <header><h2>Central da ${TROPA.nome}</h2><p class="tel-saldo" data-t="saldo"></p></header>
          <p data-t="maestria"></p>
          <div class="tel-grade" data-t="grade"></div>
          <footer><button class="tel-desligar" data-acao="sair">Sair <kbd>X</kbd></button>
            <small>Brincadeira de um jogo de humor. Na vida real, golpe é crime e machuca gente de verdade.</small></footer>
        </div>
        <div data-tela="instrucoes">
          <h2>Como funciona</h2>
          <ul>
            <li>Você conta uma história absurda. Guarde os detalhes: a pessoa vai conferir.</li>
            <li>Repare nas <mark>palavras destacadas</mark>: a resposta certa combina com elas.</li>
            <li>Errar ou demorar aumenta a desconfiança. Se ela encher, a pessoa chama a polícia.</li>
            <li>Sem nenhum erro, o golpe é perfeito e paga mais ${reais(GOLPE.bonusPerfeito)}.</li>
          </ul>
          <button data-acao="ligar">Ligar <kbd>Enter</kbd></button>
        </div>
        <div data-tela="chamada">
          <div class="tel-topo">
            <span class="tel-rosto" data-t="rosto"></span>
            <div class="tel-quem"><b data-t="nome"></b><small data-t="descricao"></small><span data-t="estado"></span></div>
            <div class="tel-medidas">
              <div class="tel-barra"><span>Confiança</span><i><b data-t="confianca"></b></i></div>
              <div class="tel-barra ruim"><span>Desconfiança</span><i><b data-t="desconfianca"></b></i></div>
            </div>
          </div>
          <div data-tela="abertura">
            <p class="tel-dica">Você começa. Guarde os detalhes:</p>
            <p class="tel-abertura" data-t="abertura"></p>
            <div class="tel-pe"><button data-acao="ouvir">Ouvir a resposta <kbd>Enter</kbd></button>
              <button class="tel-desligar" data-acao="desligar">Desligar <kbd>X</kbd></button></div>
          </div>
          <div data-tela="ligacao">
            <div class="tel-fala"><p data-t="fala" aria-hidden="true"></p><p class="tel-leitor" data-t="leitor" aria-live="polite"></p></div>
            <div class="tel-tempo" role="timer" aria-label="Tempo para responder"><b data-t="tempo"></b></div>
            <div class="tel-opcoes">${[1, 2, 3, 4]
              .map((n) => `<button data-opcao="${n - 1}"><kbd>${n}</kbd><span></span></button>`)
              .join('')}</div>
            <div class="tel-pe"><span data-t="etapa"></span><button class="tel-desligar" data-acao="desligar">Desligar <kbd>X</kbd></button></div>
          </div>
        </div>
        <div data-tela="resultado">
          <h2 data-t="fim-titulo" role="status"></h2>
          <p data-t="fim-valor" class="tel-valor"></p>
          <p data-t="fim-bonus" class="tel-bonus"></p>
          <p data-t="fim-texto"></p>
          <button data-acao="continuar">Continuar <kbd>Enter</kbd></button>
        </div>
      </div>
      <p class="tel-legenda" data-t="legenda" aria-live="polite"></p>`;
    // Antes dos painéis de menu e pausa, para a pausa aparecer por cima.
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => {
      const botao = (e.target as Element).closest<HTMLButtonElement>('button');
      if (!botao) return;
      const { opcao, golpe, acao } = botao.dataset;
      if (opcao !== undefined) this.responder(Number(opcao));
      else if (golpe !== undefined) this.escolher(Number(golpe));
      else if (acao === 'ligar') this.chamar();
      else if (acao === 'ouvir') this.ouvir();
      else if (acao === 'desligar') this.desligar();
      else if (acao === 'continuar' || acao === 'sair') this.fechar();
    });
  }

  get aberto(): boolean {
    return this.aoTerminar !== null;
  }

  /** Ainda na grade ou nas instruções: dá para sair sem perder nada. */
  get escolhendo(): boolean {
    return this.aberto && this.ligacao === null;
  }

  /** A ligação acabou e o resultado está na tela, ainda sem ser entregue? */
  get terminada(): boolean {
    return this.aberto && this.ligacao?.fase === 'fim';
  }

  /** `golpes`: quantas ligações já deram certo; libera os golpes maiores. */
  abrir({ golpes, dinheiro }: { golpes: number; dinheiro: number }, aoTerminar: (r: ResultadoGolpe) => void): void {
    if (this.aberto) return;
    this.aoTerminar = aoTerminar;
    this.golpes = golpes;
    this.ligacao = this.escolhida = null;
    this.cena = 0;
    const m = maestria(golpes);
    this.escrever('saldo', reais(dinheiro));
    this.escrever('maestria', `Maestria: ${m.nome}${m.faltam === null ? '' : `. ${m.faltam === 1 ? 'Falta 1 golpe' : `Faltam ${m.faltam} golpes`} para subir`}`);
    this.pegar('grade').innerHTML = HISTORIAS.map((h, i) => {
      const faltam = faltamPara(h, golpes);
      return `<button data-golpe="${i}" ${faltam ? 'disabled' : ''}>
        <span class="tel-rosto">${retrato(h.vitima.rosto)}</span>
        <span class="tel-carta"><b>${h.titulo}</b><em>${faixa(h.premio)}</em>
        <small>${faltam ? faltam === 1 ? 'Falta 1 golpe' : `Faltam ${faltam} golpes` : h.vitima.nome}</small></span>
        <span class="tel-nivel" role="img" aria-label="Dificuldade ${h.dificuldade} de 4">${[1, 2, 3, 4].map((n) => `<i class="${n <= h.dificuldade ? 'sim' : ''}"></i>`).join('')}</span><kbd>${i + 1}</kbd></button>`;
    }).join('');
    this.raiz.hidden = false;
    this.legendar('');
    window.addEventListener('keydown', this.aoTeclar, true);
    this.mostrar('grade');
  }

  /** Larga o telefone e entrega o resultado: o da ligação, se ela já tinha terminado. */
  fechar(): void {
    const avisar = this.aoTerminar;
    if (!avisar) return;
    this.ligacao?.desligar();
    const resultado = this.ligacao?.resultado ?? { tipo: 'desligou' };
    this.aoTerminar = null;
    this.ligacao = null;
    window.removeEventListener('keydown', this.aoTeclar, true);
    this.raiz.hidden = true;
    this.aoComemorar(false);
    this.pegar('grade').replaceChildren();
    this.notas(0);
    avisar(resultado);
  }

  atualizar(dt: number): void {
    this.ultimoQuadro = performance.now();
    if (!this.aberto) return;
    this.cena += dt;
    const antes = this.naTela;
    this.naTela += dt;
    const l = this.ligacao;
    if (!l) return;
    if (this.tela === 'chamando') {
      if (this.naTela >= GOLPE.chamando) this.atender(l);
      else if (antes === 0 || Math.floor(antes / 1.3) < Math.floor(this.naTela / 1.3)) this.aoSoar('chamando');
      return;
    }
    if (this.tela !== 'ligacao' && this.tela !== 'abertura') return;
    this.falando += dt;
    this.escrever('estado', `Em ligação ${relogio(this.falando)}`);
    if (this.tela === 'abertura') return;
    l.atualizar(dt);
    if (l.fase === 'fim') {
      this.mostrarResultado(l);
      return;
    }
    const chave = `${l.etapa} ${l.fase} ${l.tropecos}`;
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

  /** Põe ele atrás da mesa do QG, com o celular na mão, e a câmera de frente, desviada para o lado livre da tela. */
  encenar(camera: PerspectiveCamera, modelo: ModeloPersonagem, qg: Local, chao: number, dt: number): void {
    const t = this.cena;
    const em = doLocal(qg, C.posto.x, C.posto.z);
    modelo.raiz.position.set(em.x, chao, em.z);
    modelo.raiz.rotation.set(0, qg.giro, 0);
    const gesto = this.gesto();
    const pulo = gesto === 'comemora' ? Math.abs(Math.sin(t * C.pulos * Math.PI)) ** 1.3 * C.pulo : 0;
    modelo.usarCapacete(false);
    modelo.ligacao(gesto, t, pulo, dt);

    const painel = this.raiz.querySelector<HTMLElement>('.tel-painel')?.getBoundingClientRect();
    const emPe = innerHeight > innerWidth;
    const parte = !painel ? 0 : emPe ? (innerHeight - painel.top) / innerHeight : painel.right / innerWidth;
    const desvio = desvioDaVitrine(C.camera.z - C.posto.z, camera.fov, innerWidth / innerHeight, parte, emPe);
    const x = C.posto.x + Math.sin(t * C.ritmo) * C.balanco;
    const de = doLocal(qg, x - desvio.lado * C.deLado, C.camera.z);
    const para = doLocal(qg, C.posto.x - desvio.lado, C.posto.z);
    camera.position.set(de.x, chao + C.camera.altura, de.z);
    camera.lookAt(para.x, chao + C.mira - desvio.cima, para.z);
  }

  private gesto(): GestoLigacao {
    const l = this.ligacao;
    if (!l || this.tela === 'grade' || this.tela === 'instrucoes' || this.tela === 'chamando') return 'espera';
    if (this.tela === 'resultado') return l.resultado?.tipo === 'sucesso' ? 'comemora' : l.resultado?.tipo === 'denuncia' ? 'apavora' : 'espera';
    // Mesmo ouvindo, de vez em quando ele comenta alguma coisa com a mão.
    return this.tela === 'abertura' || l.fase === 'reacao' || this.cena % 5 < 2.4 ? 'fala' : 'ouve';
  }

  private readonly aoTeclar = (e: KeyboardEvent): void => {
    if (performance.now() - this.ultimoQuadro > PAUSADO_APOS) return;
    const numero = /^(?:Digit|Numpad)([1-8])$/.exec(e.code)?.[1];
    if (!numero && !USADAS.has(e.code)) return;
    e.stopPropagation();
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    if (numero) {
      if (this.tela === 'ligacao') this.responder(Number(numero) - 1);
      else if (this.tela === 'grade') this.escolher(Number(numero) - 1);
    } else if (e.code === TECLA_DESLIGAR) {
      if (this.escolhendo) this.fechar();
      else if (this.tela !== 'resultado') this.desligar();
    } else if (e.code === 'Enter' || e.code === 'NumpadEnter') {
      // Nestas telas, Enter aperta o botão em foco, como em qualquer página.
      if (this.tela === 'ligacao' || this.tela === 'grade' || this.tela === 'chamando') return;
      e.preventDefault();
      if (this.tela === 'instrucoes') this.chamar();
      else if (this.tela === 'abertura') this.ouvir();
      else this.fechar();
    }
  };

  private escolher(indice: number): void {
    const h = HISTORIAS[indice];
    if (this.tela !== 'grade' || !h || faltamPara(h, this.golpes) > 0) return;
    this.escolhida = h;
    this.aoSoar('clique');
    if (this.jaExplicou) this.chamar();
    else this.mostrar('instrucoes');
  }

  private chamar(): void {
    const h = this.escolhida;
    if (!h || this.ligacao) return;
    this.jaExplicou = true;
    this.ligacao = new Ligacao(h, Math.random);
    this.desenhado = '';
    this.falando = 0;
    this.pegar('rosto').innerHTML = retrato(h.vitima.rosto);
    this.escrever('nome', h.vitima.nome);
    this.escrever('descricao', h.vitima.descricao);
    this.escrever('estado', 'Chamando...');
    this.legendar(TROPA.chamando);
    this.raiz.dataset['humor'] = 'neutro';
    this.medidores(this.ligacao);
    this.mostrar('chamando');
  }

  private atender(l: Ligacao): void {
    this.escrever('abertura', l.minhaFala);
    this.legendar('');
    this.mostrar('abertura');
  }

  private ouvir(): void {
    if (this.tela !== 'abertura') return;
    this.mostrar('ligacao');
    this.atualizar(0);
  }

  private desligar(): void {
    const l = this.ligacao;
    if (!l || l.fase === 'fim') return;
    l.desligar();
    this.mostrarResultado(l);
  }

  private responder(indice: number): void {
    const certa = this.ligacao?.responder(indice);
    if (certa === null || certa === undefined) return;
    this.botoes()[indice]?.classList.add(certa ? 'certa' : 'errada');
    this.aoSoar(certa ? 'clique' : 'aviso');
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
    // A história inteira já foi lida na abertura: a legenda mostra só as respostas.
    this.legendar(l.fase === 'reacao' && l.reagindoA !== 'demora' ? l.minhaFala : l.fase === 'reacao' ? '...' : '');
    this.raiz.dataset['humor'] = l.fase === 'reacao' ? (l.reagindoA === 'boa' ? 'bom' : 'ruim') : l.desconfianca >= 50 ? 'ruim' : l.confianca >= 45 ? 'bom' : 'neutro';
    this.escrever('etapa', `Pergunta ${Math.min(l.etapa + 1, l.total)} de ${l.total}${l.tropecos === 0 ? ' · golpe perfeito até aqui' : ''}`);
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
    const nome = l.historia.vitima.nome;
    const ganhou = r.tipo === 'sucesso';
    const perfeito = ganhou && r.perfeito;
    this.escrever('fim-valor', ganhou ? `+ ${reais(r.valor)}` : 'R$ 0');
    this.escrever('fim-bonus', perfeito ? `Já com ${reais(GOLPE.bonusPerfeito)} de bônus pelo golpe perfeito` : '');
    if (ganhou) {
      this.escrever('fim-titulo', perfeito ? 'Golpe perfeito!' : 'Caiu na conversa!');
      this.escrever('fim-texto', `${nome} desligou feliz da vida e já está contando para todo mundo.`);
      this.aoSoar('conquista');
      this.aoSoar('risada');
      this.aoComemorar(true);
      this.notas(C.notas);
    } else if (r.tipo === 'denuncia') {
      this.escrever('fim-titulo', 'Desconfiou!');
      this.escrever('fim-texto', `${nome} bateu o telefone e está ligando para a polícia.`);
    } else {
      this.escrever('fim-titulo', 'Você desligou');
      this.escrever('fim-texto', 'Ninguém ganhou nada, ninguém desconfiou de nada.');
    }
    this.legendar(perfeito ? TROPA.perfeito : ganhou ? TROPA.vitoria : r.tipo === 'denuncia' ? TROPA.denuncia : '', ganhou);
    this.mostrar('resultado');
  }

  /** O que ele está dizendo, embaixo dele. */
  private legendar(texto: string, festa = false): void {
    this.escrever('legenda', texto);
    this.pegar('legenda').classList.toggle('festa', festa);
  }

  /** Dinheiro caindo na comemoração. */
  private notas(quantas: number): void {
    const caixa = this.raiz.querySelector<HTMLElement>('.tel-notas');
    if (!caixa) return;
    caixa.innerHTML = Array.from({ length: quantas }, (_, i) =>
      `<i style="left:${((i * 61) % 100).toFixed(0)}%;animation-delay:${(-(i * 0.37) % 4).toFixed(2)}s;animation-duration:${(3.2 + (i % 5) * 0.45).toFixed(2)}s">R$</i>`).join('');
  }

  private mostrar(tela: Tela): void {
    this.tela = tela;
    this.naTela = 0;
    const naChamada = tela === 'chamando' || tela === 'abertura' || tela === 'ligacao';
    for (const t of this.raiz.querySelectorAll<HTMLElement>('[data-tela]')) {
      const nome = t.dataset['tela'];
      t.hidden = nome === 'chamada' ? !naChamada : nome !== tela;
      if (nome === tela) t.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus();
    }
    this.raiz.dataset['na'] = tela;
    // Na ligação, foco fora das opções: um Enter distraído não pode responder sozinho.
    if (naChamada && tela !== 'abertura' && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  }

  private botoes(): HTMLButtonElement[] {
    return [...this.raiz.querySelectorAll<HTMLButtonElement>('[data-opcao]')];
  }

  private escrever(nome: string, texto: string): void {
    const elemento = this.pegar(nome);
    if (elemento.textContent !== texto) elemento.textContent = texto;
  }

  private pegar(nome: string): HTMLElement {
    const elemento = this.raiz.querySelector<HTMLElement>(`[data-t="${nome}"]`);
    if (!elemento) throw new Error(`Elemento do telefone não encontrado: ${nome}`);
    return elemento;
  }
}
