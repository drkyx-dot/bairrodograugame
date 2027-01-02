import { GRAU as G } from '../config/ajustes';
import { EFEITO } from '../config/dano';
import { entreParenteses, porToque, tecla } from '../core/teclas';
import { combo } from '../gameplay/grau';
import './painel.css';

export type Ceu = 'sol' | 'lua' | 'chuva';

export interface DadosPainel {
  /** Em qualquer veículo. */
  dirigindo: boolean;
  marcha?: number;
  /** Giro do motor: perto de 0 em marcha lenta, 1 no corte. */
  giro?: number;
  naMoto: boolean;
  dinheiro: number;
  capacete: boolean;
  cnh: boolean;
  /** Estrelas de procurado, de 0 a 6. */
  procurado: number;
  /** De 0 a 1: quanto falta para despistar e para ser preso. */
  fuga: number;
  prisao: number;
  /** Segundos até a vítima completar a ligação para a polícia. */
  ligacao: number | null;
  /** O que foi aceito no celular. */
  trabalho: { nome: string; objetivo: string; distancia: number | null; tempo: number | null } | null;
  /** O próximo da lista; `parte` é quanto já foi feito, de 0 a 1. */
  desafio: { nome: string; premio: number; parte: number } | null;
  velocidade: number;
  /** Quanto o veículo está batido, de 0 a 1. */
  estrago: number;
  th: number;
  folga: number;
  tempo: number;
  pontos: number;
  manobras: readonly string[];
  bonus: number;
  recorde: number;
  /** Hora do bairro, e o desenho que vai ao lado dela. */
  relogio?: string;
  ceu?: Ceu;
  dica: string;
  /** O que o botão de ação do toque faz agora; vazio se nada, ou sem toque. */
  acao: string;
}

const numero = (n: number): string => Math.floor(n).toLocaleString('pt-BR');
export const segundos = (n: number): string => `${n.toFixed(1).replace('.', ',')} s`;

/** Só aparece quando há o que mostrar. */
function textoDoEstrago({ estrago, naMoto }: DadosPainel): string {
  if (estrago < EFEITO.mostrar) return '';
  const fim = naMoto ? 'a' : 'o';
  const nome = naMoto ? 'Moto' : 'Carro';
  if (estrago >= EFEITO.ruim) return `${nome} muito batid${fim}: vá à oficina`;
  return `${nome} ${estrago < EFEITO.arranhada ? 'arranhad' : 'amassad'}${fim}`;
}

/** Onde está o equilíbrio: antes dele, nele ou quase caindo para trás. Vazio com a roda no chão. */
export function zonaDoGrau(th: number, folga: number): '' | 'subindo' | 'bom' | 'perigo' {
  if (th < 0.05) return '';
  if (th > G.equilibrio + folga) return 'perigo';
  return th >= G.equilibrio - folga ? 'bom' : 'subindo';
}

/** Separa a tecla do resto da dica, para desenhá-la como tecla: "F: subir na moto". */
export function partesDaDica(dica: string, nomeDaTecla: string): { tecla: string; texto: string } {
  const comeco = `${nomeDaTecla}: `;
  if (nomeDaTecla === '' || !dica.startsWith(comeco)) return { tecla: '', texto: dica };
  const texto = dica.slice(comeco.length);
  return { tecla: nomeDaTecla, texto: texto.charAt(0).toUpperCase() + texto.slice(1) };
}

/** Converte o ângulo do grau em ângulo do ponteiro (rad): 0 é a esquerda, PI a direita. */
const noArco = (th: number): number => 0.15 + (th / G.tombo) * (Math.PI - 0.3);
const ponto = (a: number, r: number): string => `${(-Math.cos(a) * r).toFixed(1)} ${(-Math.sin(a) * r).toFixed(1)}`;
const caminho = (de: number, ate: number, r: number): string => `M${ponto(noArco(de), r)}A${r} ${r} 0 0 1 ${ponto(noArco(ate), r)}`;
const arco = (de: number, ate: number, classe: string): string => `<path class="${classe}" d="${caminho(de, ate, 92)}"/>`;

const icone = (d: string, classe = ''): string => `<svg viewBox="0 0 24 24" aria-hidden="true"${classe && ` class="${classe}"`}><path d="${d}"/></svg>`;
const ICONES = {
  sol: 'M12 8a4 4 0 1 0 0 8a4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M5 19l1.4-1.4M17.6 6.4L19 5',
  lua: 'M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z',
  chuva: 'M7 14a4 4 0 0 1 .5-8A5.5 5.5 0 0 1 18 7.5a3.3 3.3 0 0 1-.5 6.5zM8 17l-1 3M12.5 17l-1 3M17 17l-1 3',
  capacete: 'M5 20.5a2 2 0 0 1-2-2V13a9 9 0 0 1 18 0v5.5a2 2 0 0 1-2 2zM6.5 11.5h11v3a2.5 2.5 0 0 1-2.5 2.5H9a2.5 2.5 0 0 1-2.5-2.5z',
  cnh: 'M3 5h18v14H3zM8.5 9a2 2 0 1 0 0 4a2 2 0 0 0 0-4zM5.5 16q3-3 6 0M14.5 10H18M14.5 14H18',
  lugar: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 10h.01',
  tempo: 'M12 6a7.5 7.5 0 1 0 0 15a7.5 7.5 0 0 0 0-15zM12 9.5v4.5l3 1.5M9.5 2.5h5',
  chave: 'M14.5 6.5a4.5 4.5 0 0 1 5.8-2.300l-2.8 2.8 1.5 2 2.5-.5a4.5 4.5 0 0 1-6 3.5L8 19.5a2.1 2.1 0 0 1-3.5-3.5l7.5-7a4.5 4.5 0 0 1 2.5-2.5z',
} as const;

/** Informações por cima do jogo: dinheiro, polícia, trabalho, o grau em andamento e o painel da moto. */
export class PainelJogo {
  private readonly raiz = document.createElement('div');
  private readonly textos = new Map<string, string>();
  private readonly pecas = new Map<string, HTMLElement>();
  private folga = -1;
  private estrelas = -1;
  private tempoAviso = 0;
  private avisoAtual = '';
  private readonly fila: string[] = [];
  private dinheiro: number | null = null;
  private tempoGanho = 0;

  constructor(pai: HTMLElement) {
    this.raiz.id = 'painel-jogo';
    this.raiz.hidden = true;
    this.raiz.innerHTML = `
      <div id="total"><div class="n"><span id="dinheiro"></span><span id="ganho"></span></div>
        <div id="fichas"><small id="relogio">${icone(ICONES.sol, 'sol')}${icone(ICONES.lua, 'lua')}${icone(ICONES.chuva, 'chuva')}<span id="hora"></span></small>
          <small id="capacete" role="img">${icone(ICONES.capacete)}<span id="capacete-texto"></span></small>
          <small id="cnh" role="img">${icone(ICONES.cnh)}<span id="cnh-texto"></span></small></div>
        <div id="desafio"><small><span id="desafio-nome"></span><b id="desafio-premio"></b></small><div class="barra"><i></i></div></div>
        <small id="entrega"></small></div>
      <div id="missao" hidden><b id="missao-nome"></b><span id="missao-objetivo"></span>
        <div id="missao-conta"><small id="missao-longe">${icone(ICONES.lugar)}<span id="missao-distancia"></span></small>
          <small id="missao-prazo">${icone(ICONES.tempo)}<span id="missao-tempo"></span></small></div></div>
      <div id="policia" hidden><b id="estrelas" role="img"></b><span id="policia-texto"></span><div class="barra"><i></i></div></div>
      <div id="grau"><div id="grau-tempo" class="n"></div>
        <div id="grau-conta" class="n"><span id="grau-pontos"></span><span id="grau-vezes"></span></div>
        <div id="grau-recorde"><div class="barra"><i></i></div><small id="recorde"></small></div>
        <div id="grau-manobras" class="n"></div></div>
      <div id="aviso" class="n" role="status"><span></span></div>
      <div id="dica"><kbd id="dica-tecla"></kbd><span id="dica-texto"></span></div>
      <small id="estrago">${icone(ICONES.chave)}<span id="estrago-texto"></span></small>
      <svg id="medidor" viewBox="-110 -108 220 118" role="img" aria-label="Velocidade e equilíbrio">
        <path class="fundo" d="M-105 7V0A105 105 0 0 1 105 0V7Z"/>
        <g id="equilibrio"></g>
        <path class="trilho" d="${caminho(0, G.tombo, 73)}"/><path id="giro" pathLength="100" d="${caminho(0, G.tombo, 73)}"/>
        <g id="ponteiro"><path d="M-79 0L-107 -7V7Z"/></g>
        <text id="kmh" y="-17"></text><text class="unidade" x="-4" y="1">km/h</text><text id="marcha" x="6" y="1"></text>
      </svg>`;
    pai.prepend(this.raiz);
  }

  visivel(sim: boolean): void {
    this.raiz.hidden = !sim;
  }

  avisar(texto: string): void {
    // Vários de uma vez: um espera o outro, sem repetir nem acumular demais.
    if (this.tempoAviso <= 0) this.mostrarAviso(texto);
    else if (texto !== this.avisoAtual && !this.fila.includes(texto)) {
      this.fila.push(texto);
      if (this.fila.length > 3) this.fila.shift();
      this.tempoAviso = Math.min(this.tempoAviso, 1.3);
    }
  }

  private mostrarAviso(texto: string): void {
    this.avisoAtual = texto;
    this.pegar('aviso').firstElementChild!.textContent = texto;
    this.pegar('aviso').classList.add('visivel');
    this.tempoAviso = this.fila.length ? 1.3 : 2.4;
  }

  atualizar(d: DadosPainel, dt: number): void {
    if (this.tempoAviso > 0 && (this.tempoAviso -= dt) <= 0) {
      const proximo = this.fila.shift();
      if (proximo === undefined) this.pegar('aviso').classList.remove('visivel');
      else this.mostrarAviso(proximo);
    }
    this.marcar('painel', this.raiz, 'modo', d.naMoto ? 'moto' : d.dirigindo ? 'carro' : 'pe');
    this.mostrarDinheiro(d.dinheiro, dt);
    this.mostrarFichas(d);
    this.mostrarPolicia(d);
    this.mostrarTrabalho(d.trabalho);

    const qual = d.dica.startsWith(`${tecla('celular')}: `) ? 'celular' : 'entrar';
    const dica = partesDaDica(d.dica, porToque() ? '' : tecla(qual));
    this.pegar('dica').hidden = d.dica === '';
    this.escrever('dica-texto', dica.texto);
    this.escrever('dica-tecla', dica.tecla);

    const estrago = textoDoEstrago(d);
    this.pegar('estrago').hidden = estrago === '';
    this.escrever('estrago-texto', estrago);
    this.pegar('estrago').classList.toggle('ruim', d.estrago >= EFEITO.ruim);

    const zona = d.naMoto ? zonaDoGrau(d.th, d.folga) : '';
    this.marcar('zona', this.raiz, 'zona', zona);
    this.mostrarGrau(d);
    if (d.dirigindo) this.mostrarMedidor(d);
  }

  private mostrarDinheiro(valor: number, dt: number): void {
    const antes = this.dinheiro ?? valor;
    this.dinheiro = valor;
    this.escrever('dinheiro', `R$ ${numero(valor)}`);
    const mudou = Math.floor(valor) - Math.floor(antes);
    const ganho = this.pegar('ganho');
    if (mudou !== 0) {
      this.escrever('ganho', `${mudou > 0 ? '+' : '−'}${numero(Math.abs(mudou))}`);
      ganho.className = mudou > 0 ? 'entrou' : 'saiu';
      this.tempoGanho = 2.2;
    } else if (this.tempoGanho > 0 && (this.tempoGanho -= dt) <= 0) ganho.className = '';
  }

  private mostrarFichas(d: DadosPainel): void {
    this.pegar('relogio').hidden = !d.relogio;
    this.escrever('hora', d.relogio ?? '');
    this.marcar('ceu', this.pegar('relogio'), 'ceu', d.ceu ?? 'sol');
    const capacete = d.capacete ? 'Com capacete' : 'Sem capacete';
    // Com tudo certo basta o desenho; o que falta ganha nome e tecla.
    this.escrever('capacete-texto', d.capacete ? '' : `Sem capacete${entreParenteses('capacete')}`);
    this.rotular('capacete', capacete);
    this.pegar('capacete').classList.toggle('falta', !d.capacete);
    this.escrever('cnh-texto', d.cnh ? '' : 'Sem CNH');
    this.rotular('cnh', d.cnh ? 'Com CNH' : 'Sem CNH');
    this.pegar('cnh').classList.toggle('falta', !d.cnh);
    this.escrever('entrega', d.trabalho || porToque() ? '' : `${tecla('celular')}: celular`);
    // Com trabalho aceito, ele é o assunto: o desafio espera.
    this.pegar('desafio').hidden = !d.desafio || d.trabalho !== null;
    if (!d.desafio) return;
    this.escrever('desafio-nome', d.desafio.nome);
    this.escrever('desafio-premio', `R$ ${numero(d.desafio.premio)}`);
    this.encher('desafio', d.desafio.parte);
  }

  private mostrarGrau(d: DadosPainel): void {
    const ativo = d.tempo > 0.3;
    this.pegar('grau').hidden = !ativo;
    if (!ativo) return;
    this.escrever('grau-tempo', segundos(d.tempo));
    this.escrever('grau-pontos', numero(d.pontos));
    this.escrever('grau-vezes', `x${(combo(d.tempo) * d.bonus).toFixed(1).replace('.0', '').replace('.', ',')}`);
    this.escrever('grau-manobras', d.manobras.join(' + '));
    this.pegar('grau-recorde').hidden = d.recorde <= 0;
    const passou = d.tempo >= d.recorde;
    this.escrever('recorde', passou ? 'Novo recorde!' : `Recorde: ${segundos(d.recorde)}`);
    this.pegar('grau-recorde').classList.toggle('passou', passou);
    this.encher('grau-recorde', d.recorde > 0 ? d.tempo / d.recorde : 0);
  }

  private mostrarMedidor(d: DadosPainel): void {
    this.escrever('kmh', String(Math.round(Math.abs(d.velocidade) * 3.6)));
    this.escrever('marcha', `${d.marcha ?? 1}ª`);
    const giro = Math.round(Math.min(1, Math.max(0, d.giro ?? 0)) * 100);
    this.atributo('giro', 'stroke-dasharray', `${giro} 200`);
    this.pegar('giro').classList.toggle('corte', giro > 88);
    if (!d.naMoto) return;
    if (d.folga !== this.folga) this.desenharEquilibrio(d.folga);
    const graus = (noArco(Math.min(d.th, G.tombo)) * 180) / Math.PI;
    this.atributo('ponteiro', 'transform', `rotate(${graus.toFixed(1)})`);
  }

  private mostrarTrabalho(m: DadosPainel['trabalho']): void {
    this.pegar('missao').hidden = !m;
    if (!m) return;
    this.escrever('missao-nome', m.nome);
    this.escrever('missao-objetivo', m.objetivo);
    this.pegar('missao-longe').hidden = m.distancia === null;
    this.pegar('missao-prazo').hidden = m.tempo === null;
    if (m.distancia !== null) this.escrever('missao-distancia', `${numero(Math.round(m.distancia))} m`);
    if (m.tempo !== null) this.escrever('missao-tempo', `${Math.ceil(m.tempo)} s`);
    this.pegar('missao').classList.toggle('pressa', m.tempo !== null && m.tempo < 10);
  }

  private mostrarPolicia(d: DadosPainel): void {
    const caixa = this.pegar('policia');
    caixa.hidden = d.procurado === 0 && d.ligacao === null;
    if (caixa.hidden) return;
    if (d.procurado !== this.estrelas) {
      const antes = this.estrelas;
      this.estrelas = d.procurado;
      this.pegar('estrelas').innerHTML = Array.from({ length: 6 }, (_, i) =>
        `<i class="${i < d.procurado ? `acesa${i >= antes ? ' nova' : ''}` : ''}">★</i>`).join('');
      this.rotular('estrelas', `${d.procurado} de 6 estrelas`);
    }
    let texto = `Estão ligando para a polícia: ${Math.ceil(d.ligacao ?? 0)}`;
    let barra = 0;
    let situacao = 'ligacao';
    if (d.procurado > 0) {
      situacao = d.prisao > 0 ? 'prendendo' : d.fuga > 0 ? 'despistando' : 'vendo';
      texto = d.prisao > 0 ? 'Saia daí! Estão te prendendo' : d.fuga > 0 ? 'Despistando, fique escondido' : 'A polícia está te vendo';
      barra = d.prisao > 0 ? d.prisao : d.fuga;
    }
    this.marcar('policia', caixa, 'situacao', situacao);
    this.escrever('policia-texto', texto);
    this.encher('policia', barra);
  }

  private desenharEquilibrio(folga: number): void {
    this.folga = folga;
    this.pegar('equilibrio').innerHTML = arco(0, G.tombo, 'borda') + arco(0, G.equilibrio - folga, 'antes')
      + arco(G.equilibrio - folga, G.equilibrio + folga, 'certo') + arco(G.equilibrio + folga, G.tombo, 'tombo');
  }

  // Os de baixo só mexem na página quando algo muda, porque isso custa desempenho.

  /** Guarda o valor e diz se ele é novo. */
  private novo(chave: string, valor: string): boolean {
    if (this.textos.get(chave) === valor) return false;
    this.textos.set(chave, valor);
    return true;
  }

  private escrever(id: string, texto: string): void {
    if (this.novo(id, texto)) this.pegar(id).textContent = texto;
  }

  private rotular(id: string, nome: string): void {
    this.atributo(id, 'aria-label', nome);
  }

  private atributo(id: string, nome: string, valor: string): void {
    if (this.novo(`${id}@${nome}`, valor)) this.pegar(id).setAttribute(nome, valor);
  }

  private marcar(chave: string, elemento: HTMLElement, dado: string, valor: string): void {
    if (this.novo(`${chave}:${dado}`, valor)) elemento.dataset[dado] = valor;
  }

  /** Enche a barra que fica dentro do elemento. */
  private encher(id: string, parte: number): void {
    const valor = Math.min(1, Math.max(0, parte)).toFixed(2);
    if (this.novo(`${id}%`, valor)) this.pegar(id).style.setProperty('--parte', valor);
  }

  private pegar(id: string): HTMLElement {
    const guardado = this.pecas.get(id);
    if (guardado) return guardado;
    const elemento = this.raiz.querySelector<HTMLElement>(`#${id}`);
    if (!elemento) throw new Error(`Elemento do painel não encontrado: ${id}`);
    this.pecas.set(id, elemento);
    return elemento;
  }
}
