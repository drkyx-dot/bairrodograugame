import { CIDADE as C } from '../config/cidade';
import { ROLE as R } from '../config/morro';
import { TRAFEGO } from '../config/vida';
import { diferencaAngulo, limitar, misturar, misturarAngulo } from '../core/matematica';
import { estercoDoGiro } from '../vehicles/direcao';
import type { Ponto2 } from '../world/trafego';

/** Quem roda pela cidade ou pelo morro por fora do trânsito comum. Sem tela nem física. */
interface Ponto { x: number; z: number }
/** Uma coisa na rua de que é preciso desviar. */
export interface Obstaculo extends Ponto { raio: number }

/** Esquinas seguidas, começando longe de `perto`, passando por ele e seguindo sem dar meia-volta. */
export class Passeio {
  readonly pontos: Ponto[] = [];

  constructor(perto: Ponto, private readonly sorteio: () => number, comeco?: readonly Ponto[]) {
    if (comeco) {
      this.pontos.push(...comeco);
      return;
    }
    const no = (v: number): number => limitar(Math.round(v / C.passo), 0, C.quadras);
    const [i, j] = [no(perto.x), no(perto.z)];
    const ramos = ([[1, 0], [-1, 0], [0, 1], [0, -1]] as const).filter(([a, b]) => i + a * 2 >= 0 && i + a * 2 <= C.quadras && j + b * 2 >= 0 && j + b * 2 <= C.quadras);
    const [a, b] = ramos[Math.floor(sorteio() * ramos.length)] ?? [1, 0];
    for (const k of [2, 1, 0]) this.pontos.push({ x: (i + a * k) * C.passo, z: (j + b * k) * C.passo });
  }

  /** A esquina `n`, sorteando as que faltam. Segue reto na maioria das vezes. */
  ponto(n: number): Ponto {
    while (this.pontos.length <= n) {
      const [a, b] = [this.pontos.at(-2)!, this.pontos.at(-1)!];
      const [dx, dz] = [Math.sign(b.x - a.x), Math.sign(b.z - a.z)];
      const cabe = ([x, z]: readonly [number, number]): boolean => {
        const [p, q] = [b.x + x * C.passo, b.z + z * C.passo];
        return p >= 0 && q >= 0 && p <= C.passo * C.quadras && q <= C.passo * C.quadras;
      };
      const lados = ([[dz, dx], [-dz, -dx]] as const).filter(cabe);
      const reto = cabe([dx, dz]);
      const [x, z] = reto && (this.sorteio() < 0.6 || !lados.length) ? [dx, dz] : lados[Math.floor(this.sorteio() * lados.length)] ?? [-dx, -dz];
      this.pontos.push({ x: b.x + x * C.passo, z: b.z + z * C.passo });
    }
    return this.pontos[n]!;
  }
}

/** Lugares da rua em que ele aceita andar, do preferido ao último: mão certa, meio e contramão. */
const FAIXAS = [TRAFEGO.faixa, 0.9, -0.8, -2.4] as const;

/** Uma moto (ou carro) que segue um passeio, desvia de quem está na frente e dá grau. */
export class Piloto {
  readonly atual: Ponto2;
  readonly anterior: Ponto2;
  v = 0;
  rodas = 0;
  rolagem = 0;
  esterco = 0;
  freando = false;
  /** Altura do grau agora (rad). */
  grau = 0;
  /** Parado de propósito. */
  parar = false;
  /** Esquina para onde está indo, e a faixa em que anda (positivo = direita). */
  trecho = 1;
  faixa: number = TRAFEGO.faixa;
  private empinando = 0;
  private descanso: number;

  constructor(
    readonly passeio: Passeio, readonly ehMoto: boolean, readonly cor: string, readonly camisa: string,
    /** Velocidade máxima e se ele empina. */
    public maxima: number, private readonly empina: boolean, private readonly sorteio: () => number,
    /** Metros a partir do primeiro ponto do passeio. */
    comeco = 0,
  ) {
    const [a, b] = [passeio.ponto(0), passeio.ponto(1)];
    const angulo = Math.atan2(b.x - a.x, b.z - a.z);
    this.atual = { x: a.x + Math.sin(angulo) * comeco - Math.cos(angulo) * this.faixa, z: a.z + Math.cos(angulo) * comeco + Math.sin(angulo) * this.faixa, angulo };
    this.anterior = { ...this.atual };
    this.v = maxima * 0.7;
    this.descanso = sorteio() * 2;
  }

  pose(alfa: number): Ponto2 {
    const { anterior: a, atual: b } = this;
    return { x: misturar(a.x, b.x, alfa), z: misturar(a.z, b.z, alfa), angulo: misturarAngulo(a.angulo, b.angulo, alfa) };
  }

  /** `limite`: velocidade que não pode passar agora (para não encostar em quem segue). */
  passo(dt: number, obstaculos: readonly Obstaculo[], limite = Infinity): void {
    const p = this.atual;
    Object.assign(this.anterior, p);
    const a = this.passeio.ponto(this.trecho - 1);
    const b = this.passeio.ponto(this.trecho);
    const c = this.passeio.ponto(this.trecho + 1);
    const rumo = Math.atan2(b.x - a.x, b.z - a.z);
    const [s, k] = [Math.sin(rumo), Math.cos(rumo)];
    const falta = (b.x - p.x) * s + (b.z - p.z) * k;
    const vira = Math.abs(diferencaAngulo(rumo, Math.atan2(c.x - b.x, c.z - b.z))) > 0.3;

    const livre = this.escolherFaixa(p, s, k, obstaculos);
    let quer = this.parar ? 0 : Math.min(this.maxima, limite);
    if (vira) quer = Math.min(quer, Math.sqrt(R.vel.curva ** 2 + 2 * 5 * Math.max(0, falta - 7)));
    if (livre < 999) quer = Math.min(quer, Math.max(0, (livre - 2.5) * 1.1));
    this.freando = quer < this.v - 0.3;
    this.v = Math.max(0, this.v + limitar(quer - this.v, -R.freada * dt, R.aceleracao * dt));

    // Mira um ponto adiante, já dentro da rua seguinte se a esquina está perto.
    const adiante = 5 + this.v * 0.45;
    const noTrecho = vira ? falta - 3 : falta;
    let mira: Ponto = { x: p.x + s * adiante, z: p.z + k * adiante };
    const lado = (p.x - a.x) * -k + (p.z - a.z) * s;
    mira = { x: mira.x - k * (this.faixa - lado), z: mira.z + s * (this.faixa - lado) };
    if (vira && noTrecho < adiante) {
      const r2 = Math.atan2(c.x - b.x, c.z - b.z);
      const resto = Math.max(1, adiante - Math.max(0, noTrecho)) + 3;
      mira = { x: b.x + Math.sin(r2) * resto - Math.cos(r2) * this.faixa, z: b.z + Math.cos(r2) * resto + Math.sin(r2) * this.faixa };
    }
    const erro = diferencaAngulo(p.angulo, Math.atan2(mira.x - p.x, mira.z - p.z));
    const aperto = Math.min(2.6, 11 / Math.max(1, this.v));
    const giro = limitar(erro * 3.2, -aperto, aperto) * Math.min(1, this.v / 2);
    p.angulo += giro * dt;
    p.x += Math.sin(p.angulo) * this.v * dt;
    p.z += Math.cos(p.angulo) * this.v * dt;
    if (falta < (vira ? 5 : 1)) this.trecho++;

    this.rodas += (this.v * dt) / 0.31;
    this.rolagem += (limitar((-giro * this.v) / 9.8, -0.55, 0.55) - this.rolagem) * Math.min(1, 7 * dt);
    this.esterco += (estercoDoGiro(-giro, this.v) - this.esterco) * Math.min(1, 7 * dt);
    this.empinar(dt, falta > (vira ? 24 : 6) && livre > 14);
  }

  /** Procura a faixa com mais espaço e vai para ela aos poucos. Devolve quanto está livre à frente (999: tudo). */
  private escolherFaixa(p: Ponto2, s: number, k: number, obstaculos: readonly Obstaculo[]): number {
    const alcance = 9 + this.v * 1.25;
    const a = this.passeio.ponto(this.trecho - 1);
    const meio = this.ehMoto ? 0.55 : 1.05;
    const livreEm = (faixa: number): number => {
      let menor = 999;
      for (const o of obstaculos) {
        const frente = (o.x - p.x) * s + (o.z - p.z) * k;
        if (frente < 0.5 || frente > alcance) continue;
        const lado = (o.x - a.x) * -k + (o.z - a.z) * s;
        if (Math.abs(lado - faixa) < o.raio + meio) menor = Math.min(menor, frente - o.raio);
      }
      return menor;
    };
    let [melhor, espaco] = [FAIXAS[0] as number, -1];
    for (const f of FAIXAS) {
      const livre = livreEm(f);
      if (livre > espaco + 0.5) [melhor, espaco] = [f, livre];
      if (livre >= 999) break;
    }
    this.faixa += limitar(melhor - this.faixa, -3.4 / 60, 3.4 / 60);
    return Math.min(espaco, livreEm(this.faixa));
  }

  private empinar(dt: number, podeAgora: boolean): void {
    const E = R.empina;
    const sorteia = ([de, ate]: readonly [number, number]): number => de + this.sorteio() * (ate - de);
    if (this.empinando > 0) {
      this.empinando = podeAgora ? this.empinando - dt : 0;
      if (this.empinando <= 0) this.descanso = sorteia(E.descansa);
    } else if (this.empina && (this.descanso -= dt) <= 0 && podeAgora && this.v > E.velMinima) this.empinando = sorteia(E.dura);
    const alvo = this.empinando > 0 ? E.angulo + Math.sin(this.rodas * 0.21) * 0.09 : 0;
    this.grau += (alvo - this.grau) * Math.min(1, dt * (alvo ? 3.4 : 5));
  }
}

/** Alguém dando voltas dentro do morro: vai de ponto em ponto, devagar, e espera quem está na frente. */
export class Ronda {
  readonly atual: Ponto2;
  readonly anterior: Ponto2;
  v = 0;
  rodas = 0;
  rolagem = 0;
  esterco = 0;
  private proximo = 1;

  constructor(private readonly volta: readonly Ponto[], readonly cor: string, readonly camisa: string, private readonly maxima = 6) {
    const [a, b] = [volta[0]!, volta[1]!];
    this.atual = { ...a, angulo: Math.atan2(b.x - a.x, b.z - a.z) };
    this.anterior = { ...this.atual };
  }

  pose(alfa: number): Ponto2 {
    const { anterior: a, atual: b } = this;
    return { x: misturar(a.x, b.x, alfa), z: misturar(a.z, b.z, alfa), angulo: misturarAngulo(a.angulo, b.angulo, alfa) };
  }

  passo(dt: number, naFrente: readonly Ponto[]): void {
    const p = this.atual;
    Object.assign(this.anterior, p);
    const alvo = this.volta[this.proximo]!;
    const d = Math.hypot(alvo.x - p.x, alvo.z - p.z);
    const erro = diferencaAngulo(p.angulo, Math.atan2(alvo.x - p.x, alvo.z - p.z));
    const [s, k] = [Math.sin(p.angulo), Math.cos(p.angulo)];
    const tapado = naFrente.some((o) => {
      const frente = (o.x - p.x) * s + (o.z - p.z) * k;
      return frente > 0 && frente < 4.5 && Math.abs((o.x - p.x) * k - (o.z - p.z) * s) < 1.3;
    });
    const quer = tapado ? 0 : Math.abs(erro) > 0.35 || d < 4 ? 2.4 : this.maxima;
    this.v += limitar(quer - this.v, -9 * dt, 3.5 * dt);
    const giro = limitar(erro * 4, -2.6, 2.6) * Math.min(1, this.v / 1.5);
    p.angulo += giro * dt;
    p.x += Math.sin(p.angulo) * this.v * dt;
    p.z += Math.cos(p.angulo) * this.v * dt;
    if (d < 1.3) this.proximo = (this.proximo + 1) % this.volta.length;
    this.rodas += (this.v * dt) / 0.31;
    this.rolagem += (limitar((-giro * this.v) / 9.8, -0.4, 0.4) - this.rolagem) * Math.min(1, 7 * dt);
    this.esterco += (estercoDoGiro(-giro, this.v) - this.esterco) * Math.min(1, 7 * dt);
  }
}
