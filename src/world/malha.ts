import { CIDADE as C } from '../config/cidade';
import { AVENIDA as A, FAVELA as F, ORLA as O } from '../config/mundo';
import { diferencaAngulo, limitar } from '../core/matematica';
import { fileira } from './fora-dados';
import { FIM_ESTRADA, TRACADO } from './relevo';

/**
 * Mapa de caminhos do mundo inteiro: esquinas do bairro ligadas à avenida, à estrada, ao morro e à
 * praia. Serve para a polícia achar o jogador e para o R devolver a moto à pista.
 */
interface No {
  x: number;
  z: number;
  /** `escada`: o trecho é uma escadaria do morro. */
  vizinhos: { no: number; d: number; escada: boolean }[];
}
interface Aresta {
  a: number;
  b: number;
}

const nos: No[] = [];
const arestas: Aresta[] = [];

/** Montada no primeiro uso. */
function montar(): void {
  if (nos.length) return;
  const no = (x: number, z: number): number => nos.push({ x, z, vizinhos: [] }) - 1;
  const ligar = (a: number, b: number, escada = false): void => {
    const d = Math.hypot(nos[a]!.x - nos[b]!.x, nos[a]!.z - nos[b]!.z);
    nos[a]!.vizinhos.push({ no: b, d, escada });
    nos[b]!.vizinhos.push({ no: a, d, escada });
    arestas.push({ a, b });
  };
  const esquinas: number[][] = [];
  for (let i = 0; i <= C.quadras; i++) {
    esquinas.push([]);
    for (let j = 0; j <= C.quadras; j++) {
      const n = no(i * C.passo, j * C.passo);
      esquinas[i]!.push(n);
      if (i) ligar(n, esquinas[i - 1]![j]!);
      // A primeira rua é ligada junto com o morro, que tem entradas no meio dos quarteirões.
      if (i && j) ligar(n, esquinas[i]![j - 1]!);
    }
  }
  // Avenida: um ponto em cada abertura do canteiro.
  let antes = -1;
  let norte = -1;
  for (let j = 0; j <= C.quadras; j++) {
    const n = no(A.centro, j * C.passo);
    ligar(n, esquinas[C.quadras]![j]!);
    if (j) ligar(n, antes);
    else norte = n;
    antes = n;
  }
  // Estrada da serra, até o portão norte.
  antes = norte;
  for (let k = 8; k < TRACADO.length; k += 8) {
    const n = no(TRACADO[k]!.x, TRACADO[k]!.z);
    ligar(n, antes);
    antes = n;
  }
  const f = no(FIM_ESTRADA.x, FIM_ESTRADA.z);
  ligar(f, antes);
  ligar(f, esquinas[1]![0]!);
  // Morro: ladeira no meio, uma viela por degrau e as escadarias entre elas.
  // Na escadaria, o caminho passa ao lado do frade.
  const escadas = F.escadas.map((z) => z + F.escadaLarg / 4);
  const linha = [...escadas.slice(0, 2), F.ladeiraZ, ...escadas.slice(2)];
  let debaixo = linha.map((z) => (z % C.passo ? no(0, z) : esquinas[0]![z / C.passo]!));
  const rua = [...new Set([...esquinas[0]!, ...debaixo])].sort((a, b) => nos[a]!.z - nos[b]!.z);
  rua.forEach((n, i) => {
    if (i) ligar(n, rua[i - 1]!);
  });
  for (let k = 0; k < F.fileiras; k++) {
    const x = fileira(k).oeste - F.viela / 2;
    const viela = linha.map((z) => no(x, z));
    viela.forEach((n, i) => {
      if (i) ligar(n, viela[i - 1]!);
      ligar(n, debaixo[i]!, linha[i] !== F.ladeiraZ);
    });
    debaixo = viela;
  }
  // Areia: uma descida em cada rua que chega na orla.
  antes = -1;
  for (let i = 0; i <= C.quadras; i++) {
    const n = no(i * C.passo, O.calcadaoFim + 12);
    ligar(n, esquinas[i]![C.quadras]!);
    if (i) ligar(n, antes);
    antes = n;
  }
}

export interface NaMalha {
  x: number;
  z: number;
  /** Direção do caminho (ângulo do jogo). */
  angulo: number;
  distancia: number;
  a: number;
  b: number;
}

/** Ponto de caminho mais próximo, em qualquer lugar do mundo. */
export function projetarNaMalha(p: { x: number; z: number }): NaMalha {
  montar();
  let melhor: NaMalha = { x: p.x, z: p.z, angulo: 0, distancia: Infinity, a: 0, b: 0 };
  for (const { a, b } of arestas) {
    const u = nos[a]!;
    const v = nos[b]!;
    const dx = v.x - u.x;
    const dz = v.z - u.z;
    const t = limitar(((p.x - u.x) * dx + (p.z - u.z) * dz) / (dx * dx + dz * dz), 0, 1);
    const x = u.x + dx * t;
    const z = u.z + dz * t;
    const distancia = Math.hypot(p.x - x, p.z - z);
    if (distancia < melhor.distancia) melhor = { x, z, angulo: Math.atan2(dx, dz), distancia, a, b };
  }
  return melhor;
}

/** Próximo ponto do menor caminho de `de` até `para`, já na malha. */
export function proximoNoCaminho(de: { x: number; z: number }, para: { x: number; z: number }): { x: number; z: number } {
  const m = projetarNaMalha(de);
  const f = projetarNaMalha(para);
  // Longe de qualquer caminho: primeiro volta para ele.
  if (m.distancia > 5) return { x: m.x, z: m.z };
  if (m.a === f.a && m.b === f.b) return { x: f.x, z: f.z };
  // Do destino para trás, até as duas pontas do trecho em que está.
  const custo = new Float64Array(nos.length).fill(Infinity);
  const feito = new Uint8Array(nos.length);
  for (const n of [f.a, f.b]) custo[n] = Math.hypot(nos[n]!.x - f.x, nos[n]!.z - f.z);
  for (;;) {
    let atual = -1;
    for (let n = 0; n < nos.length; n++) if (!feito[n] && custo[n]! < (custo[atual] ?? Infinity)) atual = n;
    if (atual < 0 || (feito[m.a] && feito[m.b])) break;
    feito[atual] = 1;
    for (const { no, d } of nos[atual]!.vizinhos) custo[no] = Math.min(custo[no]!, custo[atual]! + d);
  }
  const total = (n: number): number => custo[n]! + Math.hypot(nos[n]!.x - de.x, nos[n]!.z - de.z);
  let alvo = total(m.a) < total(m.b) ? m.a : m.b;
  // Já chegou nesse ponto: segue para o seguinte.
  if (Math.hypot(nos[alvo]!.x - de.x, nos[alvo]!.z - de.z) < 5) {
    if (alvo === f.a || alvo === f.b) return { x: f.x, z: f.z };
    alvo = nos[alvo]!.vizinhos.reduce((a, b) => (custo[b.no]! + b.d < custo[a.no]! + a.d ? b : a)).no;
  }
  // Enquanto o caminho segue reto, mira mais longe: assim ninguém freia em cada esquina que só passa.
  for (;;) {
    const u = nos[alvo]!;
    if (alvo === f.a || alvo === f.b || Math.hypot(u.x - de.x, u.z - de.z) > 90) break;
    const seguinte = u.vizinhos.reduce((a, b) => (custo[b.no]! + b.d < custo[a.no]! + a.d ? b : a)).no;
    const v = nos[seguinte]!;
    if (custo[seguinte]! >= custo[alvo]! || Math.abs(diferencaAngulo(Math.atan2(u.x - de.x, u.z - de.z), Math.atan2(v.x - u.x, v.z - u.z))) > 0.06) break;
    alvo = seguinte;
  }
  return { x: nos[alvo]!.x, z: nos[alvo]!.z };
}

export interface PedidoDeRota {
  /** Quanto uma escadaria pesa a mais que uma rua do mesmo tamanho. */
  escada?: number;
  /** Para onde quem pede está virado, e quantos metros vale evitar a meia-volta. */
  angulo?: number;
  meiaVolta?: number;
}

/**
 * Caminho inteiro pelas ruas: do ponto da malha mais perto de `de` até o mais perto de `para`,
 * passando por cada esquina. É o que o GPS desenha.
 */
export function rotaNaMalha(
  de: { x: number; z: number }, para: { x: number; z: number }, { escada = 1, angulo, meiaVolta = 0 }: PedidoDeRota = {},
): { x: number; z: number }[] {
  const m = projetarNaMalha(de);
  const f = projetarNaMalha(para);
  const comeco = { x: m.x, z: m.z };
  const fim = { x: f.x, z: f.z };
  if (m.a === f.a && m.b === f.b) return [comeco, fim];
  // Do destino para trás: `seguinte` guarda para onde ir a partir de cada esquina.
  const custo = new Float64Array(nos.length).fill(Infinity);
  const seguinte = new Int32Array(nos.length).fill(-1);
  const feito = new Uint8Array(nos.length);
  for (const n of [f.a, f.b]) custo[n] = Math.hypot(nos[n]!.x - f.x, nos[n]!.z - f.z);
  while (!feito[m.a] || !feito[m.b]) {
    let atual = -1;
    for (let n = 0; n < nos.length; n++) if (!feito[n] && custo[n]! < (custo[atual] ?? Infinity)) atual = n;
    if (atual < 0) break;
    feito[atual] = 1;
    for (const v of nos[atual]!.vizinhos) {
      const novo = custo[atual]! + v.d * (v.escada ? escada : 1);
      if (novo >= custo[v.no]!) continue;
      custo[v.no] = novo;
      seguinte[v.no] = atual;
    }
  }
  const total = (n: number): number => {
    const dx = nos[n]!.x - m.x;
    const dz = nos[n]!.z - m.z;
    const longe = Math.hypot(dx, dz);
    // De lado para a rua (saindo de uma porta), tanto faz para onde ir.
    const atras = angulo !== undefined && Math.sin(angulo) * dx + Math.cos(angulo) * dz < -0.5 * longe;
    return custo[n]! + longe + (atras ? meiaVolta : 0);
  };
  const pontos = [comeco];
  for (let n = total(m.a) < total(m.b) ? m.a : m.b; n >= 0; n = seguinte[n]!) pontos.push({ x: nos[n]!.x, z: nos[n]!.z });
  pontos.push(fim);
  // Começo ou fim bem em cima de uma esquina: não repete o ponto.
  return pontos.filter((p, i) => i === 0 || Math.hypot(p.x - pontos[i - 1]!.x, p.z - pontos[i - 1]!.z) > 0.5);
}
