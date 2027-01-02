import { CONES } from '../config/prova';
import { MUROS_DO_PATIO } from '../world/cidade-dados';
import { CIDADE } from '../config/cidade';
import type { IdMoradia } from '../config/moradias';
import { CORES_MAPA as COR, MAPA as M } from '../config/mapa';
import { AVENIDA as AV, CORES_FORA, ESTRADA, FAVELA, FIM, ORLA, PORTAO_NORTE, ROTATORIA } from '../config/mundo';
import { lerFiltrosMapa } from '../core/preferencias';
import type { Gps } from '../gameplay/gps';
import { leve } from '../world/leveza';
import { fileira, FUNDO_MORRO, murosDoBairro } from '../world/fora-dados';
import { FIM_ESTRADA, TRACADO } from '../world/relevo';
import { CAMPO, LADO, LARGURA_LOTES, LARGURA_QUADRA, PRACA, type Planta, type Quadra } from '../world/cidade-dados';
import { MapaGrande, type ComandosMapa } from './mapa-grande';
import { listarLugares, marcarCasa, type LugarMapa } from './mapa-lugares';
import { ajustar, circulo, contexto, criarTela, carimbar, carimbarMarcador, desenharSeta, riscarRota, type Marcador } from './mapa-marcas';
import { CANTO, type PontoTela } from './mapa-vista';
import './mapa.css';

export interface DadosMapa {
  x: number;
  z: number;
  /** Direção de quem joga. */
  angulo: number;
  anguloCamera: number;
  /** De carro, o GPS evita as escadarias do morro. */
  emCarro: boolean;
  /** O que se mexe ou muda: moto, trabalho e polícia. Os lugares fixos o mapa já conhece. */
  marcadores: readonly Marcador[];
}

/** Ponto do mundo no minimapa, em relação ao centro. A frente da câmera fica para cima. */
export function projetarMinimapa(dx: number, dz: number, anguloCamera: number, escala: number): PontoTela {
  const s = Math.sin(anguloCamera);
  const c = Math.cos(anguloCamera);
  return { x: (-c * dx + s * dz) * escala, y: (-s * dx - c * dz) * escala };
}

/** Mantém o ponto dentro de um círculo, sem mudar a direção dele. */
export function prenderNaBorda(p: PontoTela, raio: number): PontoTela & { preso: boolean } {
  const distancia = Math.hypot(p.x, p.y);
  if (distancia <= raio) return { ...p, preso: false };
  return { x: (p.x * raio) / distancia, y: (p.y * raio) / distancia, preso: true };
}

/** Giro, em sentido horário, de uma seta desenhada apontando para cima. */
export const giroNoMinimapa = (angulo: number, anguloCamera: number): number => anguloCamera - angulo;

/** Usa metros do mundo como unidade de desenho. */
function usarMetros(c: CanvasRenderingContext2D): void {
  const k = M.pixelsPorMetro;
  c.setTransform(k, 0, 0, k, -CANTO.x * k, -CANTO.z * k);
}

/** Retângulo pelo centro. */
function retangulo(c: CanvasRenderingContext2D, x: number, z: number, larg: number, prof: number, cor: string): void {
  c.fillStyle = cor;
  c.fillRect(x - larg / 2, z - prof / 2, larg, prof);
}

function desenharCampo(c: CanvasRenderingContext2D, q: Quadra): void {
  retangulo(c, q.x, q.z, LARGURA_LOTES, LARGURA_LOTES, COR.terra);
  retangulo(c, q.x, q.z, CAMPO.larg, CAMPO.prof, COR.quadraEsporte);
  c.strokeStyle = COR.cal;
  c.lineWidth = 0.5;
  c.strokeRect(q.x - CAMPO.larg / 2, q.z - CAMPO.prof / 2, CAMPO.larg, CAMPO.prof);
  c.beginPath();
  c.moveTo(q.x, q.z - CAMPO.prof / 2);
  c.lineTo(q.x, q.z + CAMPO.prof / 2);
  c.moveTo(q.x + 3, q.z);
  c.arc(q.x, q.z, 3, 0, Math.PI * 2);
  c.stroke();
  const fundo = CAMPO.degraus * CAMPO.degrauProf;
  for (const s of [-1, 1]) {
    retangulo(c, q.x, q.z + s * (CAMPO.arquibancada + fundo / 2), CAMPO.arquibancadaLarg, fundo, COR.cal);
  }
}

function desenharPraca(c: CanvasRenderingContext2D, q: Quadra): void {
  retangulo(c, q.x, q.z, LARGURA_LOTES, LARGURA_LOTES, COR.grama);
  retangulo(c, q.x, q.z, PRACA.larguraCaminho, LARGURA_LOTES, COR.calcada);
  retangulo(c, q.x, q.z, LARGURA_LOTES, PRACA.larguraCaminho, COR.calcada);
  circulo(c, q.x, q.z, PRACA.raioFonte, COR.cal);
  circulo(c, q.x, q.z, PRACA.raioFonte - 0.7, COR.agua);
}

function desenharCasas(c: CanvasRenderingContext2D, q: Quadra): void {
  retangulo(c, q.x, q.z, LARGURA_LOTES, LARGURA_LOTES, COR.quintal);
  for (const casa of q.casas) {
    c.save();
    c.translate(casa.x, casa.z);
    // No desenho, Z aponta para baixo: o giro em Y fica com o sinal trocado.
    c.rotate(-casa.giro);
    retangulo(c, 0, 0, casa.larg, casa.prof, casa.telha ?? casa.parede);
    c.strokeStyle = 'rgba(13, 47, 51, .35)';
    c.lineWidth = 0.35;
    c.strokeRect(-casa.larg / 2, -casa.prof / 2, casa.larg, casa.prof);
    if (casa.telha) {
      c.beginPath();
      c.moveTo(-casa.larg / 2, 0);
      c.lineTo(casa.larg / 2, 0);
      c.stroke();
    }
    if (casa.toldo) retangulo(c, 0, casa.prof / 2 + 0.5, casa.larg - 0.8, 1.6, casa.toldo);
    c.restore();
  }
}

function desenharPredios(c: CanvasRenderingContext2D, q: Quadra): void {
  for (const p of q.predios ?? []) {
    const deLado = Math.abs(Math.sin(p.giro)) > 0.5;
    const [l, f] = deLado ? [p.prof, p.larg] : [p.larg, p.prof];
    retangulo(c, p.x, p.z, l, f, p.friso);
    retangulo(c, p.x, p.z, l - 1.6, f - 1.6, p.parede);
  }
}

/** Serra, avenida, orla e morro. Vem antes das ruas do bairro, que ficam por cima. */
function desenharFora(c: CanvasRenderingContext2D, planta: Planta): void {
  const faixa = (x0: number, x1: number, z0: number, z1: number, cor: string): void =>
    retangulo(c, (x0 + x1) / 2, (z0 + z1) / 2, x1 - x0, z1 - z0, cor);
  const fimX = CANTO.x + M.lado;
  faixa(CANTO.x, fimX, ORLA.calcadaoFim, CANTO.z + M.lado, COR.agua);
  faixa(CANTO.x, fimX, ORLA.calcadaoFim, ORLA.limite - 20, CORES_FORA.areia);
  faixa(-6, AV.calcadaFim, ORLA.calcadaoInicio - 1, ORLA.calcadaoFim, COR.calcada);

  // Estrada da serra e a ligação com o portão norte.
  for (const a of planta.fora.arvores) circulo(c, a.x, a.z, 2, a.especie === 'ipe-amarelo' ? COR.ipeAmarelo : a.especie === 'ipe-rosa' ? COR.ipeRosa : COR.copa);
  const risco = (largura: number, cor: string): void => {
    c.strokeStyle = cor;
    c.lineWidth = largura;
    c.lineJoin = 'round';
    c.beginPath();
    TRACADO.forEach((p, i) => (i ? c.lineTo(p.x, p.z) : c.moveTo(p.x, p.z)));
    c.lineTo(PORTAO_NORTE.x, 0);
    c.stroke();
  };
  risco(ESTRADA.meiaPista * 2 + 2.4, COR.cal);
  risco(ESTRADA.meiaPista * 2, COR.rua);
  circulo(c, FIM_ESTRADA.x, FIM_ESTRADA.z, ROTATORIA.fora, COR.rua);
  circulo(c, FIM_ESTRADA.x, FIM_ESTRADA.z, ROTATORIA.ilha, COR.grama);

  // Avenida com o canteiro e as calçadas do tamanho dos colisores.
  faixa(FIM, AV.calcadaFim, -10, FIM + 6, COR.rua);
  for (const k of planta.fora.colisores) {
    if (k.x < AV.canteiroInicio || k.z > AV.largoInicio || k.z < -6 || k.y >= 0 || k.alt > 1) continue;
    retangulo(c, k.x, k.z, k.larg, k.prof, k.x < AV.centro ? COR.grama : COR.calcada);
  }
  circulo(c, AV.centro, AV.rotatoriaZ, ROTATORIA.ilha, COR.grama);
  for (const s of planta.fora.setores) if (s.tipo === 'predios') desenharPredios(c, s);
  for (const p of planta.fora.palmeiras) circulo(c, p.x, p.z, 1.5, COR.copa);

  // Morro: cada degrau um tom mais claro, com as casas em cima.
  faixa(FUNDO_MORRO - 1, FAVELA.x0 + 3, FAVELA.z0 - 1, FAVELA.z1 + 1, COR.muro);
  faixa(FUNDO_MORRO, FAVELA.x0 + 3, FAVELA.z0, FAVELA.z1, '#cdbd9f');
  for (const s of planta.fora.setores) {
    for (const casa of s.casas) retangulo(c, casa.x, casa.z, casa.prof - 0.5, casa.larg - 0.5, casa.telha ?? casa.parede);
  }
  faixa(fileira(FAVELA.fileiras - 1).oeste, 0, FAVELA.ladeiraZ - FAVELA.ladeiraLarg / 2, FAVELA.ladeiraZ + FAVELA.ladeiraLarg / 2, COR.rua);
  for (let k = 0; k < FAVELA.fileiras; k++) {
    for (const z of FAVELA.escadas) {
      const { leste } = fileira(k);
      for (let d = 0; d < 6; d++) retangulo(c, leste - 0.8 - d * 1.55, z, 0.8, FAVELA.escadaLarg, COR.cal);
    }
  }
}

/** Desenha o bairro todo, sem letras. Só acontece uma vez. */
function desenharBairro(planta: Planta): HTMLCanvasElement {
  const { tela, c } = criarTela(Math.round(M.lado * M.pixelsPorMetro));
  c.fillStyle = COR.terreno;
  c.fillRect(0, 0, tela.width, tela.height);
  usarMetros(c);
  desenharFora(c, planta);
  const meio = LADO / 2;
  const externo = LADO + 2 * CIDADE.meiaRua;
  for (const m of murosDoBairro()) retangulo(c, m.x, m.z, m.larg + 1.2, m.prof + 1.2, COR.muro);
  retangulo(c, meio, meio, externo, externo, COR.rua);

  c.strokeStyle = COR.faixa;
  c.lineWidth = 0.5;
  c.setLineDash([3, 3]);
  c.beginPath();
  for (let i = 0; i <= CIDADE.quadras; i++) {
    c.moveTo(i * CIDADE.passo, 0);
    c.lineTo(i * CIDADE.passo, LADO);
    c.moveTo(0, i * CIDADE.passo);
    c.lineTo(LADO, i * CIDADE.passo);
  }
  c.stroke();
  c.setLineDash([]);

  for (const q of planta.quadras) {
    retangulo(c, q.x, q.z, LARGURA_QUADRA, LARGURA_QUADRA, COR.calcada);
    if (q.tipo === 'campo') desenharCampo(c, q);
    else if (q.tipo === 'autoescola') {
      retangulo(c, q.x - 5.5, q.z, 34, 45, COR.rua);
      for (const [x, z] of CONES) circulo(c, q.x + x, q.z + z, 0.45, COR.faixa);
      for (const m of MUROS_DO_PATIO) retangulo(c, q.x + m.x, q.z + m.z, m.larg + 0.5, m.prof + 0.5, COR.muro);
    } else if (q.tipo === 'praca') desenharPraca(c, q);
    else if (q.tipo === 'predios') desenharPredios(c, q);
    else desenharCasas(c, q);
    for (const a of q.arvores) {
      const cor = a.especie === 'ipe-amarelo' ? COR.ipeAmarelo : a.especie === 'ipe-rosa' ? COR.ipeRosa : COR.copa;
      circulo(c, a.x, a.z, a.especie === 'comum' ? 1.9 : 1.6, cor);
    }
  }
  return tela;
}

/** Minimapa no canto da tela e mapa grande do bairro. */
export class Mapa {
  private readonly mini = document.createElement('canvas');
  private readonly miniC: CanvasRenderingContext2D;
  private readonly bairro: HTMLCanvasElement;
  private readonly grande: MapaGrande;
  private readonly locais: readonly LugarMapa[];
  private readonly fixos: readonly LugarMapa[];
  private readonly filtros = lerFiltrosMapa();
  private espera = 0;
  /** Tamanho na tela: no celular, o CSS deixa o minimapa menor. */
  private diametro: number = M.diametro;

  constructor(pai: HTMLElement, planta: Planta, private readonly gps: Gps) {
    this.bairro = desenharBairro(planta);

    this.mini.id = 'minimapa';
    this.mini.hidden = true;
    this.mini.style.width = this.mini.style.height = `${M.diametro}px`;
    this.mini.setAttribute('role', 'img');
    this.mini.setAttribute('aria-label', 'Minimapa');
    this.miniC = contexto(this.mini);
    pai.prepend(this.mini);
    new ResizeObserver(([e]) => (this.diametro = e?.contentRect.width || this.diametro)).observe(this.mini);

    const lugares = listarLugares(planta);
    // Praças e passeios ficam só no mapa grande: aqui eles encheriam a borda.
    this.fixos = lugares;
    this.locais = lugares.filter((l) => l.filtro === 'locais');
    this.grande = new MapaGrande(pai, this.bairro, lugares, gps, this.filtros);
  }

  /** Mostra ou esconde o minimapa. */
  visivel(sim: boolean): void {
    this.mini.hidden = !sim;
    this.espera = 0;
  }

  /** Mudou de casa: a dele ganha outra cor e vai para o alto da lista. */
  morar(casa: IdMoradia): void {
    marcarCasa(this.fixos, casa);
  }

  /** O mapa grande está na tela? */
  get aberto(): boolean {
    return this.grande.aberto;
  }

  /** O botão A do controle é de um botão do painel, e não da mira? */
  get focoNoPainel(): boolean {
    return this.grande.focoNoPainel;
  }

  abrir(aoFechar: () => void): void {
    this.grande.abrir(aoFechar);
  }

  fechar(): void {
    this.grande.fechar();
  }

  comandar(comandos: ComandosMapa, dt: number): void {
    this.grande.comandar(comandos, dt);
  }

  /** Marcou um destino onde o jogador já está. */
  jaEstaLa(nome: string): void {
    this.grande.jaEstaLa(nome);
  }

  /** Chame a cada quadro. `ler` só é usada quando é hora de redesenhar. */
  atualizar(dt: number, ler: () => DadosMapa): void {
    if (this.aberto) {
      this.espera = 0;
      this.grande.atualizar(dt, ler);
      return;
    }
    this.espera -= dt;
    if (this.espera > 0) return;
    // A pequena folga evita pular quadros em telas de 60 Hz por arredondamento.
    this.espera = 1 / (leve() ? M.quadrosPorSegundoLeve : M.quadrosPorSegundo) - 0.002;
    if (!this.mini.hidden) this.desenharMini(ler());
  }

  private desenharMini(d: DadosMapa): void {
    const c = this.miniC;
    const nitidez = Math.min(devicePixelRatio, 2);
    const { diametro } = this;
    ajustar(this.mini, diametro * nitidez);
    const raio = diametro / 2;
    const tamanho = Math.max(M.menorIcone, Math.min(1, diametro / M.diametro));
    const escala = raio / M.alcance;
    c.setTransform(nitidez, 0, 0, nitidez, raio * nitidez, raio * nitidez);
    c.clearRect(-raio, -raio, diametro, diametro);

    c.save();
    c.beginPath();
    c.arc(0, 0, raio - 3, 0, Math.PI * 2);
    c.clip();
    c.fillStyle = COR.terreno;
    c.fillRect(-raio, -raio, diametro, diametro);
    // Mesma conta de `projetarMinimapa`, escrita como transformação do canvas.
    const s = Math.sin(d.anguloCamera) * escala;
    const k = Math.cos(d.anguloCamera) * escala;
    c.transform(-k, -s, s, -k, 0, 0);
    // O mar continua além do desenho.
    c.fillStyle = COR.agua;
    c.fillRect(CANTO.x - d.x - 400, CANTO.z + M.lado - d.z - 1, M.lado + 800, 400);
    this.copiarBairro(d.x, d.z);
    if (this.gps.destino) {
      c.translate(-d.x, -d.z);
      riscarRota(c, this.gps, d, M.linhaRota, M.alcance * 2);
    }
    c.restore();

    c.strokeStyle = COR.cal;
    c.lineWidth = 4;
    c.beginPath();
    c.arc(0, 0, raio - 3, 0, Math.PI * 2);
    c.stroke();

    const limite = raio - M.margemBorda * tamanho;
    const norte = projetarMinimapa(0, -1, d.anguloCamera, limite);
    carimbar(c, `norte ${tamanho.toFixed(2)}`, norte.x, norte.y, 10 * tamanho + 2, nitidez, (d, x, y) => {
      circulo(d, x, y, 10 * tamanho, COR.tinta);
      d.fillStyle = COR.cal;
      d.font = `${13 * tamanho}px "Lilita One", sans-serif`;
      d.textAlign = 'center';
      d.textBaseline = 'middle';
      d.fillText('N', x, y + 0.5);
    });

    const marcar = (tipo: Marcador['tipo'], x: number, z: number): void => {
      const p = prenderNaBorda(projetarMinimapa(x - d.x, z - d.z, d.anguloCamera, escala), limite);
      // A cabeça do alfinete fica acima da ponta: na borda, desce para não ser cortada.
      carimbarMarcador(c, tipo, p.x, p.y + (p.preso && tipo === 'marcado' ? 12 * tamanho : 0), (p.preso ? 8 : 9) * tamanho, nitidez);
    };
    // As casas em que ele não mora só aparecem de perto, para não encher a borda.
    if (this.filtros.locais) for (const l of this.locais) if (l.tipo !== 'morada' || Math.hypot(l.x - d.x, l.z - d.z) < M.alcance * 0.9) marcar(l.tipo, l.x, l.z);
    for (const m of d.marcadores) {
      if (m.tipo === 'moto' ? this.filtros.moto : m.tipo === 'destino' || this.filtros.policia) marcar(m.tipo, m.x, m.z);
    }
    const { marcado } = this.gps;
    if (marcado) marcar('marcado', marcado.x, marcado.z);
    desenharSeta(c, 0, 0, giroNoMinimapa(d.angulo, d.anguloCamera), 10 * tamanho);
  }

  /** Copia só o pedaço do bairro que aparece no círculo, em vez da imagem inteira. */
  private copiarBairro(x: number, z: number): void {
    const { bairro } = this;
    const k = M.pixelsPorMetro;
    const x0 = Math.max(0, (x - M.alcance - CANTO.x) * k);
    const z0 = Math.max(0, (z - M.alcance - CANTO.z) * k);
    const larg = Math.min(bairro.width, (x + M.alcance - CANTO.x) * k) - x0;
    const alt = Math.min(bairro.height, (z + M.alcance - CANTO.z) * k) - z0;
    if (larg <= 0 || alt <= 0) return;
    this.miniC.drawImage(bairro, x0, z0, larg, alt, x0 / k + CANTO.x - x, z0 / k + CANTO.z - z, larg / k, alt / k);
  }
}
