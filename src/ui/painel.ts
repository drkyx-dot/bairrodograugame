import { GRAU as G } from '../config/ajustes';
import { EFEITO } from '../config/dano';
import { entreParenteses, porToque, tecla } from '../core/teclas';
import { combo } from '../gameplay/grau';

export interface DadosPainel {
  /** Em qualquer veículo. */
  dirigindo: boolean;
  marcha?: number;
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
  desafio: string;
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
  /** Hora do bairro e tempo. */
  relogio?: string;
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

/** Converte o ângulo do grau em ângulo do ponteiro (rad): 0 é a esquerda, PI a direita. */
const noArco = (th: number): number => 0.15 + (th / G.tombo) * (Math.PI - 0.3);
const ponto = (a: number, r: number): string => `${(-Math.cos(a) * r).toFixed(1)} ${(-Math.sin(a) * r).toFixed(1)}`;
const arco = (de: number, ate: number, cor: string, largura = 20): string =>
  `<path d="M${ponto(noArco(de), 88)}A88 88 0 0 1 ${ponto(noArco(ate), 88)}" stroke="${cor}" stroke-width="${largura}"/>`;

/** Informações por cima do jogo: velocidade, medidor de equilíbrio, tempo e pontos. */
export class PainelJogo {
  private readonly raiz = document.createElement('div');
  private readonly textos = new Map<string, string>();
  private folga = -1;
  private estrelas = -1;
  private tempoAviso = 0;
  private avisoAtual = '';
  private readonly fila: string[] = [];

  constructor(pai: HTMLElement) {
    this.raiz.id = 'painel-jogo';
    this.raiz.hidden = true;
    this.raiz.innerHTML = `
      <div id="total" class="n"><span id="dinheiro"></span><small id="relogio"></small><small id="recorde"></small><small id="capacete"></small>
        <small id="entrega"></small><small id="desafio"></small></div>
      <div id="missao" hidden><b id="missao-nome"></b><span id="missao-objetivo"></span><small id="missao-conta"></small></div>
      <div id="policia" hidden><b id="estrelas"></b><span id="policia-texto"></span><div id="fuga"><i></i></div></div>
      <div id="grau"><div id="grau-tempo" class="n"></div><div id="grau-pontos" class="n"></div>
        <div id="grau-manobras" class="n"></div></div>
      <div id="aviso" class="n" role="status"></div>
      <div id="dica"></div>
      <svg id="medidor" viewBox="-110 -108 220 118" role="img" aria-label="Medidor de equilíbrio"></svg>
      <div id="velocidade" class="n"><small id="estrago"></small><small id="marcha"></small> <span id="kmh"></span> <small>km/h</small></div>`;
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
    this.pegar('aviso').textContent = texto;
    this.pegar('aviso').classList.add('visivel');
    this.tempoAviso = this.fila.length ? 1.3 : 2.4;
  }

  atualizar(d: DadosPainel, dt: number): void {
    if (this.tempoAviso > 0 && (this.tempoAviso -= dt) <= 0) {
      const proximo = this.fila.shift();
      if (proximo === undefined) this.pegar('aviso').classList.remove('visivel');
      else this.mostrarAviso(proximo);
    }

    this.pegar('medidor').style.display = d.naMoto ? '' : 'none';
    this.pegar('velocidade').style.display = d.dirigindo ? '' : 'none';
    this.escrever('dinheiro', `R$ ${numero(d.dinheiro)}`);
    this.escrever('capacete', `${d.capacete ? 'Com capacete' : `Sem capacete${entreParenteses('capacete')}`}, ${d.cnh ? 'com' : 'sem'} CNH`);
    this.pegar('capacete').classList.toggle('sem', !d.capacete);
    this.escrever('entrega', d.trabalho || porToque() ? '' : `${tecla('celular')}: celular`);
    this.escrever('desafio', d.desafio);
    this.mostrarPolicia(d);
    this.mostrarTrabalho(d.trabalho);
    this.escrever('relogio', d.relogio ? `Hora: ${d.relogio}` : '');
    this.escrever('recorde', d.recorde > 0 ? `Melhor grau: ${segundos(d.recorde)}` : '');
    this.escrever('kmh', String(Math.round(Math.abs(d.velocidade) * 3.6)));
    this.escrever('marcha', `${d.marcha ?? 1}ª`);
    this.escrever('dica', d.dica);
    this.escrever('estrago', textoDoEstrago(d));
    this.pegar('estrago').classList.toggle('ruim', d.estrago >= EFEITO.ruim);

    const ativo = d.tempo > 0.3;
    this.escrever('grau-tempo', ativo ? segundos(d.tempo) : '');
    const multiplicador = (combo(d.tempo) * d.bonus).toFixed(1).replace('.0', '').replace('.', ',');
    this.escrever('grau-pontos', ativo ? `${numero(d.pontos)}  x${multiplicador}` : '');
    this.escrever('grau-manobras', d.manobras.join(' + '));

    if (d.folga !== this.folga) this.desenharMedidor(d.folga);
    const graus = (noArco(Math.min(d.th, G.tombo)) * 180) / Math.PI;
    this.pegar('ponteiro').setAttribute('transform', `rotate(${graus.toFixed(1)})`);
  }

  private mostrarTrabalho(m: DadosPainel['trabalho']): void {
    this.pegar('missao').hidden = !m;
    if (!m) return;
    this.escrever('missao-nome', m.nome);
    this.escrever('missao-objetivo', m.objetivo);
    const conta = [m.distancia === null ? '' : `${Math.round(m.distancia)} m`, m.tempo === null ? '' : `${Math.ceil(m.tempo)} s`];
    this.escrever('missao-conta', conta.filter(Boolean).join(', '));
    this.pegar('missao').classList.toggle('pressa', m.tempo !== null && m.tempo < 10);
  }

  private mostrarPolicia(d: DadosPainel): void {
    const caixa = this.pegar('policia');
    caixa.hidden = d.procurado === 0 && d.ligacao === null;
    if (caixa.hidden) return;
    if (d.procurado !== this.estrelas) {
      this.estrelas = d.procurado;
      this.pegar('estrelas').innerHTML = Array.from({ length: 6 }, (_, i) => `<i class="${i < d.procurado ? 'acesa' : ''}">★</i>`).join('');
      this.pegar('estrelas').setAttribute('aria-label', `${d.procurado} de 6 estrelas`);
    }
    let texto = `O dono está ligando para a polícia: ${Math.ceil(d.ligacao ?? 0)}`;
    let barra = 0;
    if (d.procurado > 0) {
      texto = d.prisao > 0 ? 'Saia daí! Estão te prendendo' : d.fuga > 0 ? 'Despistando, fique escondido' : 'A polícia está te vendo';
      barra = d.prisao > 0 ? d.prisao : d.fuga;
    }
    caixa.classList.toggle('prendendo', d.prisao > 0);
    this.escrever('policia-texto', texto);
    this.pegar('fuga').style.setProperty('--parte', barra.toFixed(2));
  }

  private desenharMedidor(folga: number): void {
    this.folga = folga;
    this.pegar('medidor').innerHTML = `
      <g fill="none">${arco(0, G.tombo, '#0d2f33', 26)}${arco(0, G.equilibrio - folga, '#fff8ec')}
        ${arco(G.equilibrio - folga, G.equilibrio + folga, '#2fd08a')}
        ${arco(G.equilibrio + folga, G.tombo, '#ff5a3c')}</g>
      <g id="ponteiro"><path d="M0 -6L-98 0L0 6Z" fill="#fff" stroke="#0d2f33" stroke-width="3"/></g>
      <circle r="9" fill="#0d2f33"/>`;
  }

  /** Só mexe na página quando o texto muda, porque isso custa desempenho. */
  private escrever(id: string, texto: string): void {
    if (this.textos.get(id) === texto) return;
    this.textos.set(id, texto);
    this.pegar(id).textContent = texto;
  }

  private pegar(id: string): HTMLElement {
    const elemento = this.raiz.querySelector<HTMLElement>(`#${id}`);
    if (!elemento) throw new Error(`Elemento do painel não encontrado: ${id}`);
    return elemento;
  }
}
