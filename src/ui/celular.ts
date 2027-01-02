import { ITENS, type ItemIlegal } from '../config/blitz';
import { entreParenteses } from '../core/teclas';
import './celular.css';
import { MISSAO, MISSOES, PERSONAGENS, type Missao } from '../config/missoes';
import { MOTOS } from '../config/economia';
import { DELEGACIA } from '../config/policia';
import type { Corridas } from '../gameplay/corridas';
import type { Entregas } from '../gameplay/entregas';
import type { Missoes } from '../gameplay/missoes';
import { totalDasMultas, type Multa } from '../gameplay/radares';

const reais = (n: number): string => `R$ ${n.toLocaleString('pt-BR')}`;

export interface AcoesCelular {
  iniciarMissao(id: string): void;
  desistir(): void;
  ligarEntregas(sim: boolean): void;
  ligarCorridas(sim: boolean): void;
  documentos(): { cnh: boolean; multas: readonly Multa[]; dinheiro: number; taxa: number; mochila: readonly ItemIlegal[] };
  jogarFora(item: ItemIlegal): void;
  /** Uma multa da lista ou todas. */
  pagarMultas(qual: number | 'todas'): void;
  irParaAutoescola(): void;
  /** Motivo para não aceitar trabalho agora, ou null. */
  impedimento(): string | null;
}

type App = 'missoes' | 'entregas' | 'corridas' | 'cnh';
/** Ícones desenhados em um quadro de 48 x 48. */
const APPS: Readonly<Record<App, { nome: string; serve: string; cor: string; icone: string }>> = {
  missoes: { nome: 'Recados', serve: 'Missões', cor: '#0f8f63', icone: '<path d="M8 10h32v22H22l-9 8v-8H8z" fill="#fff"/><path d="M15 18h18M15 24h12" stroke="#0f8f63" stroke-width="3"/>' },
  entregas: { nome: 'Já Levo', serve: 'Entregas', cor: '#d8382b', icone: '<path d="M9 17l15-7 15 7v16l-15 7-15-7z" fill="#fff"/><path d="M9 17l15 7 15-7M24 24v16" stroke="#d8382b" stroke-width="3" fill="none"/>' },
  corridas: { nome: 'Monta Aí', serve: 'Passageiros', cor: '#f2b705', icone: '<path d="M8 28a16 16 0 0 1 32 0v4H8z" fill="#14191c"/><path d="M22 22h18v7H24z" fill="#9fd6e0"/><path d="M11 37h26" stroke="#14191c" stroke-width="4"/>' },
  cnh: { nome: 'CNH', serve: 'Carteira e multas', cor: '#1769d2', icone: '<path d="M7 12h34v24H7z" fill="#fff"/><circle cx="16" cy="21" r="4" fill="#1769d2"/><path d="M10 31q6-6 12 0M27 19h10M27 25h10M27 31h6" stroke="#1769d2" stroke-width="2.5" fill="none"/>' },
};

/** O celular do jogador. Todo trabalho só começa quando ele abre o app e aceita. */
export class CelularUI {
  private readonly raiz = document.createElement('section');
  /** App aberto; null é a tela inicial. */
  private app: App | null = null;
  private vendo: string | null = null;
  private aoFechar: (() => void) | null = null;

  constructor(
    pai: HTMLElement, private readonly missoes: Missoes, private readonly entregas: Entregas,
    private readonly corridas: Corridas, private readonly acoes: AcoesCelular,
  ) {
    this.raiz.id = 'celular';
    this.raiz.hidden = true;
    this.raiz.setAttribute('role', 'dialog');
    this.raiz.setAttribute('aria-label', 'Celular');
    pai.insertBefore(this.raiz, pai.querySelector(':scope > [data-painel]'));
    this.raiz.addEventListener('click', (e) => this.clicar(e.target as Element));
  }

  get aberto(): boolean {
    return this.aoFechar !== null;
  }

  /** `app`: abre direto nele, como quem toca no aviso de uma mensagem. */
  abrir(aoFechar: () => void, app?: 'cnh'): void {
    this.aoFechar = aoFechar;
    this.vendo = null;
    this.app = app ?? this.emUso;
    this.raiz.hidden = false;
    this.desenhar();
  }

  fechar(): void {
    const avisar = this.aoFechar;
    if (!avisar) return;
    this.aoFechar = null;
    this.raiz.hidden = true;
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    avisar();
  }

  private get emUso(): App | null {
    return this.missoes.ativa ? 'missoes' : this.entregas.ativa ? 'entregas' : this.corridas.ativa ? 'corridas' : null;
  }

  private clicar(alvo: Element): void {
    // Clicar fora do aparelho guarda o celular.
    if (alvo === this.raiz) {
      this.fechar();
      return;
    }
    const botao = alvo.closest('button');
    if (!botao || botao.disabled) return;
    const { app, ver, fazer, pagar, fora } = botao.dataset;
    if (app) {
      this.app = app in APPS ? (app as App) : null;
      this.vendo = null;
    } else if (pagar) this.acoes.pagarMultas(pagar === 'todas' ? 'todas' : Number(pagar));
    else if (fora) this.acoes.jogarFora(fora as ItemIlegal);
    else if (ver) this.vendo = ver;
    else if (fazer === 'voltar') this.vendo = null;
    else if (fazer === 'autoescola') {
      this.fechar();
      this.acoes.irParaAutoescola();
      return;
    } else if (fazer === 'desistir') this.acoes.desistir();
    else if (fazer === 'aceitar' && this.vendo) {
      const id = this.vendo;
      this.fechar();
      this.acoes.iniciarMissao(id);
      return;
    } else if (fazer === 'ligar') {
      const { app: qual } = this;
      this.fechar();
      if (qual === 'corridas') this.acoes.ligarCorridas(true);
      else this.acoes.ligarEntregas(true);
      return;
    } else if (fazer === 'desligar') {
      if (this.app === 'corridas') this.acoes.ligarCorridas(false);
      else this.acoes.ligarEntregas(false);
    }
    else if (fazer === 'fechar') {
      this.fechar();
      return;
    }
    this.desenhar();
  }

  private desenhar(): void {
    const missao = MISSOES.find((m) => m.id === this.vendo);
    const corpo =
      this.app === 'entregas' || this.app === 'corridas' ? this.telaTrabalho(this.app)
      : this.app === null ? this.telaInicial()
      : this.app === 'cnh' ? this.telaCnh()
      : missao ? this.telaConversa(missao) : this.telaLista();
    this.raiz.innerHTML = `
      <div class="cel-aparelho">
        <div class="cel-tela ${this.app ? '' : 'cel-inicio'}">${corpo}</div>
        <nav><button data-app="inicio" ${this.app ? '' : 'disabled'}>Início</button><button data-fazer="fechar">Guardar${entreParenteses('celular')}</button></nav>
      </div>`;
    const botao = (seletor: string): HTMLElement | null => this.raiz.querySelector<HTMLElement>(seletor);
    (botao('.principal:not(:disabled)') ?? botao('.cel-tela button:not(:disabled)') ?? botao('nav button'))?.focus({ preventScroll: true });
  }

  private telaInicial(): string {
    const devendo = this.acoes.documentos().multas.length;
    const icones = (Object.keys(APPS) as App[]).map((id) => {
      const { nome, serve, cor, icone } = APPS[id];
      return `<button data-app="${id}"><svg viewBox="0 0 48 48" style="background:${cor}" aria-hidden="true">${icone}</svg>${id === 'cnh' && devendo ? `<i class="cel-conta-nova" aria-label="${devendo} a pagar">${devendo}</i>` : ''}<b>${nome}</b>${serve}</button>`;
    }).join('');
    return `<div class="cel-apps">${icones}</div>`;
  }

  /** Motivo para não começar um trabalho novo. */
  private ocupado(eu: App): string | null {
    const { emUso } = this;
    if (emUso === 'missoes') return 'Termine ou desista da missão atual antes.';
    if (emUso && emUso !== eu) return `Antes, pare de trabalhar no app ${APPS[emUso].nome}.`;
    return this.acoes.impedimento();
  }

  private rosto(m: Missao): string {
    const { nome, cor } = PERSONAGENS[m.quem];
    const palavra = nome.split(' ').find((p) => !['Seu', 'Dona', 'Tia', 'Mestre'].includes(p)) ?? nome;
    return `<i class="cel-rosto" style="background:${cor}" aria-hidden="true">${palavra[0]}</i>`;
  }

  private premio(m: Missao): string {
    if (this.missoes.cumprida(m)) return reais(Math.round(m.premio * MISSAO.repetir));
    const moto = MOTOS.find((o) => o.id === m.moto);
    return [reais(m.premio), m.provaGratis ? 'prova da CNH' : '', moto ? moto.nome : ''].filter(Boolean).join(' + ');
  }

  private telaCnh(): string {
    const { cnh, multas, dinheiro, taxa, mochila } = this.acoes.documentos();
    const itens = mochila.map((i) => `<li class="cel-multa"><span><b>${ITENS[i].nome}</b>${ITENS[i].serve}. A blitz toma e multa.</span>
      <button data-fora="${i}">Jogar fora</button></li>`).join('');
    const total = totalDasMultas(multas);
    const carteira = cnh
      ? '<div class="cel-carteira"><b>CNH do Bairro</b><span>Categoria A: motos</span><em>Válida</em></div>'
      : `<div class="cel-carteira cel-sem"><b>Sem CNH</b><span>Sem ela, ser preso custa mais ${reais(DELEGACIA.multaSemCnh)}.</span></div>
        <button class="principal" data-fazer="autoescola">Ir fazer a prova (${taxa ? reais(taxa) : 'de graça'})</button>`;
    const lista = multas.map((m, i) => `<li class="cel-multa"><span><b>${m.onde}</b>${m.motivo ?? `${m.velocidade} km/h onde o limite é ${m.limite}`}, às ${m.hora}</span>
      <button data-pagar="${i}" ${m.valor > dinheiro ? 'disabled' : ''}>Pagar ${reais(m.valor)}</button></li>`).reverse().join('');
    return `<h2>CNH</h2>${carteira}${itens ? `<h3 class="cel-titulo">Mochila</h3><ul>${itens}</ul><p>Em casa, a cama e o guarda-roupa escondem tudo.</p>` : ''}<h3 class="cel-titulo">Multas</h3>
      ${multas.length ? `<ul>${lista}</ul>${multas.length > 1 ? `<button class="principal" data-pagar="todas" ${total > dinheiro ? 'disabled' : ''}>Pagar todas (${reais(total)})</button>` : ''}
        <p>Você tem ${reais(dinheiro)}. Multa esquecida é cobrada na delegacia.</p>` : '<p>Nenhuma multa. Continue assim, ou pelo menos disfarce.</p>'}`;
  }

  private telaLista(): string {
    const { ativa } = this.missoes;
    const feitas = MISSOES.filter((m) => this.missoes.cumprida(m)).length;
    const itens = MISSOES.map((m) => {
      const faltam = this.missoes.faltam(m);
      const linha = faltam
        ? `Cumpra mais ${faltam} ${faltam === 1 ? 'missão' : 'missões'}`
        : this.missoes.cumprida(m) ? 'Cumprida' : m.nome;
      return `<li><button data-ver="${m.id}" ${faltam ? 'disabled' : ''}>${this.rosto(m)}
        <span><b>${PERSONAGENS[m.quem].nome}</b>${linha}</span></button></li>`;
    }).join('');
    return `<h2>Recados</h2><p class="cel-conta">${feitas} de ${MISSOES.length} missões cumpridas</p>
      ${ativa ? `<div class="cel-ativa"><b>${ativa.nome}</b><p>${this.missoes.objetivo}</p><button data-fazer="desistir">Desistir da missão</button></div>` : ''}
      <ul>${itens}</ul>`;
  }

  private telaConversa(m: Missao): string {
    const p = PERSONAGENS[m.quem];
    const ocupado = this.ocupado('missoes');
    return `<header><button data-fazer="voltar" aria-label="Voltar">‹</button>${this.rosto(m)}<span><b>${p.nome}</b>${p.quem}</span></header>
      <div class="cel-conversa">${m.recado.map((r) => `<p>${r}</p>`).join('')}</div>
      <div class="cel-pe"><h3>${m.nome}</h3><p>${this.missoes.cumprida(m) ? 'Repetir paga' : 'Paga'} ${this.premio(m)}</p>
      ${ocupado ? `<p class="cel-aviso">${ocupado}</p>` : ''}
      <button class="principal" data-fazer="aceitar" ${ocupado ? 'disabled' : ''}>Aceitar missão</button></div>`;
  }

  private telaTrabalho(app: 'entregas' | 'corridas'): string {
    const { ativa } = this[app];
    const ocupado = ativa ? null : this.ocupado(app);
    const como = app === 'entregas'
      ? 'Pegue pedidos no comércio e leve até as casas antes do prazo. Chegar cedo rende gorjeta, e cair amassa o pedido.'
      : 'Busque passageiros de moto ou carro e leve ao destino. Bater e atrasar baixam a nota, e nota alta rende gorjeta. Grau com garupa assusta, mas também rende.';
    return `<h2>${APPS[app].nome}</h2><p>${como}</p>
      <p><b>${ativa ? 'Você está disponível.' : 'Você está fora do ar.'}</b></p>
      ${ocupado ? `<p class="cel-aviso">${ocupado}</p>` : ''}
      <button class="principal" data-fazer="${ativa ? 'desligar' : 'ligar'}" ${ocupado ? 'disabled' : ''}>${ativa ? 'Parar de trabalhar' : 'Começar a trabalhar'}</button>`;
  }
}
