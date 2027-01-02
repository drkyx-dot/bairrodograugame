import { CORES_MAPA as COR } from '../config/mapa';
import type { Gps } from '../gameplay/gps';
import type { TipoLocal } from '../world/cidade-dados';

/** Desenhos que o minimapa e o mapa grande dividem: ícones, seta do jogador e linha do GPS. */
export type TipoMarca = TipoLocal | 'casa' | 'passeio' | 'moto' | 'destino' | 'marcado' | 'policia' | 'bloqueio' | 'radar' | 'blitz' | 'baile' | 'hospital' | 'bar';

export interface Marcador {
  x: number;
  z: number;
  tipo: TipoMarca;
  nome?: string;
}

export function criarTela(lado: number): { tela: HTMLCanvasElement; c: CanvasRenderingContext2D } {
  const tela = document.createElement('canvas');
  tela.width = tela.height = lado;
  return { tela, c: contexto(tela) };
}

export function contexto(tela: HTMLCanvasElement): CanvasRenderingContext2D {
  const c = tela.getContext('2d');
  if (!c) throw new Error('O navegador não conseguiu desenhar o mapa.');
  return c;
}

/** Mudar o tamanho apaga o canvas e custa caro: só faz quando precisa. */
export function ajustar(tela: HTMLCanvasElement, larg: number, alt = larg): void {
  const [l, a] = [Math.round(larg), Math.round(alt)];
  if (tela.width !== l) tela.width = l;
  if (tela.height !== a) tela.height = a;
}

export function circulo(c: CanvasRenderingContext2D, x: number, y: number, raio: number, cor: string): void {
  c.fillStyle = cor;
  c.beginPath();
  c.arc(x, y, raio, 0, Math.PI * 2);
  c.fill();
}

export function desenharSeta(c: CanvasRenderingContext2D, x: number, y: number, giro: number, tamanho: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(giro);
  c.beginPath();
  c.moveTo(0, -tamanho);
  c.lineTo(tamanho * 0.75, tamanho * 0.8);
  c.lineTo(0, tamanho * 0.4);
  c.lineTo(-tamanho * 0.75, tamanho * 0.8);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = tamanho * 0.45;
  c.strokeStyle = COR.cal;
  c.stroke();
  c.fillStyle = COR.jogador;
  c.fill();
  c.restore();
}

const LETRAS: Partial<Record<TipoMarca, string>> = { qg: 'Q', desmanche: 'D', oficina: 'O', delegacia: 'L', autoescola: 'A', radar: 'R', policia: 'P', bloqueio: 'B', blitz: 'B', hospital: 'H', bar: 'V' };

/** Bolinha com um desenho simples: letra, casinha, árvore, moto ou ponto de destino. */
export function desenharMarcador(c: CanvasRenderingContext2D, tipo: TipoMarca, x: number, y: number, raio: number): void {
  if (tipo === 'marcado') {
    desenharAlfinete(c, x, y, raio);
    return;
  }
  circulo(c, x, y, raio + 2, COR.cal);
  circulo(c, x, y, raio, COR[tipo]);
  const letra = LETRAS[tipo];
  if (letra) {
    c.fillStyle = COR.cal;
    c.font = `${(raio * 1.3).toFixed(1)}px "Lilita One", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(letra, x, y + 0.5);
  } else if (tipo === 'destino') circulo(c, x, y, raio * 0.35, COR.tinta);
  else if (tipo === 'casa' || tipo === 'morada') desenharCasinha(c, x, y, raio);
  else if (tipo === 'passeio') {
    retanguloCheio(c, x - raio * 0.1, y, raio * 0.2, raio * 0.6, COR.cal);
    circulo(c, x, y - raio * 0.15, raio * 0.45, COR.cal);
  } else if (tipo === 'baile') desenharNota(c, x, y, raio);
  else desenharMotinha(c, x, y, raio);
}

/** Perguntar pela fonte também custa: depois do primeiro sim, não pergunta mais. */
let fontePronta = false;
const carimbos = new Map<string, HTMLCanvasElement>();
/** Um desenho pequeno, feito uma vez e copiado depois: escrever a letra de novo a cada quadro era o que mais pesava no minimapa. */
export function carimbar(
  c: CanvasRenderingContext2D, nome: string, x: number, y: number, raio: number, nitidez: number,
  desenhar: (c: CanvasRenderingContext2D, x: number, y: number) => void,
): void {
  // Sem a fonte do jogo ainda, guardar deixaria a letra errada para sempre.
  fontePronta ||= document.fonts.check('12px "Lilita One"');
  if (!fontePronta) {
    desenhar(c, x, y);
    return;
  }
  const chave = `${nome} ${nitidez}`;
  const meio = Math.ceil(raio + 2);
  let carimbo = carimbos.get(chave);
  if (!carimbo) {
    carimbo = document.createElement('canvas');
    carimbo.width = carimbo.height = Math.ceil(meio * 2 * nitidez);
    const d = contexto(carimbo);
    d.scale(nitidez, nitidez);
    desenhar(d, meio, meio);
    carimbos.set(chave, carimbo);
  }
  c.drawImage(carimbo, x - meio, y - meio, carimbo.width / nitidez, carimbo.height / nitidez);
}

export function carimbarMarcador(c: CanvasRenderingContext2D, tipo: TipoMarca, x: number, y: number, raio: number, nitidez: number): void {
  // O alfinete é um só, e a ponta dele não fica no meio.
  if (tipo === 'marcado') desenharMarcador(c, tipo, x, y, raio);
  else carimbar(c, `${tipo} ${raio.toFixed(1)}`, x, y, raio + 2, nitidez, (d, a, b) => desenharMarcador(d, tipo, a, b, raio));
}

/** Nota de música: o baile. */
function desenharNota(c: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  for (const l of [-0.38, 0.3]) {
    circulo(c, x + l * raio, y + raio * 0.42, raio * 0.22, COR.cal);
    retanguloCheio(c, x + (l + 0.08) * raio, y - raio * 0.5, raio * 0.15, raio * 0.95, COR.cal);
  }
  retanguloCheio(c, x - raio * 0.3, y - raio * 0.58, raio * 0.83, raio * 0.26, COR.cal);
}

function retanguloCheio(c: CanvasRenderingContext2D, x: number, y: number, larg: number, alt: number, cor: string): void {
  c.fillStyle = cor;
  c.fillRect(x, y, larg, alt);
}

/** Destino marcado à mão: a ponta do alfinete fica no lugar exato. */
function desenharAlfinete(c: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  const meio = y - raio * 1.5;
  c.beginPath();
  c.moveTo(x, y);
  c.quadraticCurveTo(x - raio * 0.35, y - raio * 0.7, x - raio * 0.87, meio + raio * 0.5);
  c.arc(x, meio, raio, Math.PI * 0.833, Math.PI * 0.167);
  c.quadraticCurveTo(x + raio * 0.35, y - raio * 0.7, x, y);
  c.closePath();
  c.lineJoin = 'round';
  c.lineWidth = 4;
  c.strokeStyle = COR.cal;
  c.stroke();
  c.fillStyle = COR.marcado;
  c.fill();
  circulo(c, x, meio, raio * 0.38, COR.cal);
}

function desenharCasinha(c: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  c.fillStyle = COR.cal;
  c.beginPath();
  c.moveTo(x, y - raio * 0.65);
  c.lineTo(x + raio * 0.7, y);
  c.lineTo(x + raio * 0.45, y);
  c.lineTo(x + raio * 0.45, y + raio * 0.55);
  c.lineTo(x - raio * 0.45, y + raio * 0.55);
  c.lineTo(x - raio * 0.45, y);
  c.lineTo(x - raio * 0.7, y);
  c.closePath();
  c.fill();
  retanguloCheio(c, x - raio * 0.14, y + raio * 0.12, raio * 0.28, raio * 0.43, COR.casa);
}

function desenharMotinha(c: CanvasRenderingContext2D, x: number, y: number, raio: number): void {
  c.strokeStyle = COR.cal;
  c.lineWidth = raio * 0.2;
  c.beginPath();
  for (const lado of [-1, 1]) {
    c.moveTo(x + lado * raio * 0.45 + raio * 0.24, y + raio * 0.22);
    c.arc(x + lado * raio * 0.45, y + raio * 0.22, raio * 0.24, 0, Math.PI * 2);
  }
  c.moveTo(x - raio * 0.45, y + raio * 0.22);
  c.lineTo(x - raio * 0.05, y - raio * 0.2);
  c.lineTo(x + raio * 0.3, y - raio * 0.2);
  c.lineTo(x + raio * 0.45, y + raio * 0.22);
  c.stroke();
}

const PONTILHADO = [1, 5];
const CHEIO: number[] = [];

/**
 * Linha do GPS, do jogador em diante, com o canvas em metros. O que sai da rua (até a porta de um
 * lugar ou o meio da praia) vai pontilhado. `largura` em metros; trechos além de `ate` metros não são desenhados.
 */
export function riscarRota(c: CanvasRenderingContext2D, gps: Gps, eu: { x: number; z: number }, largura: number, ate = Infinity): void {
  const { rota, aqui, destino } = gps;
  const fim = rota.at(-1);
  if (!destino || !fim) return;
  c.lineCap = c.lineJoin = 'round';
  c.beginPath();
  c.moveTo(aqui.x, aqui.z);
  let longeAntes = false;
  for (let i = gps.trecho + 1; i < rota.length; i++) {
    const p = rota[i]!;
    const longe = Math.hypot(p.x - eu.x, p.z - eu.z) > ate;
    // Trecho com as duas pontas longe não aparece no minimapa.
    if (longe && longeAntes) c.moveTo(p.x, p.z);
    else c.lineTo(p.x, p.z);
    longeAntes = longe;
  }
  c.strokeStyle = COR.cal;
  c.lineWidth = largura * 1.7;
  c.stroke();
  c.strokeStyle = COR.rota;
  c.lineWidth = largura;
  c.stroke();
  c.beginPath();
  c.moveTo(fim.x, fim.z);
  c.lineTo(destino.x, destino.z);
  c.moveTo(eu.x, eu.z);
  c.lineTo(aqui.x, aqui.z);
  c.setLineDash(PONTILHADO);
  c.lineWidth = largura * 0.6;
  c.stroke();
  c.setLineDash(CHEIO);
}
