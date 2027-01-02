import { CIDADE as C } from '../config/cidade';
import { CASSETETE as K, POLICIA as P } from '../config/policia';
import { diferencaAngulo, limitar, misturar, misturarAngulo } from '../core/matematica';
import { estercoDoGiro } from '../vehicles/direcao';
import { naGradeDeRuas, prenderNoMundo } from '../world/fora-dados';
import { projetarNaMalha, proximoNoCaminho } from '../world/malha';
import type { Solidos } from '../world/solidos';
import type { Ponto2 } from '../world/trafego';

export interface AlvoPerseguido {
  x: number;
  z: number;
  /** Velocidade (m/s), sem direção. */
  v: number;
  /** Para onde vai (rad), para prever onde vai estar. */
  angulo?: number;
  /** Está de carro: ocupa mais espaço. */
  carro?: boolean;
  /** Emparelha com ele, pela esquerda (1), para usar o cassetete. */
  aoLado?: 1;
  /** Está caído no chão: ninguém passa por cima. */
  caido?: boolean;
}

const naGrade = (v: number): number => limitar(Math.round(v / C.passo), 0, C.quadras);
/** Ponto de rua mais próximo. */
export function projetarNaRua(p: { x: number; z: number }): { x: number; z: number } {
  if (!naGradeDeRuas(p.x, p.z)) {
    const m = projetarNaMalha(p);
    return { x: m.x, z: m.z };
  }
  const x = naGrade(p.x) * C.passo;
  const z = naGrade(p.z) * C.passo;
  const lado = C.quadras * C.passo;
  return Math.abs(p.x - x) < Math.abs(p.z - z) ? { x, z: limitar(p.z, 0, lado) } : { x: limitar(p.x, 0, lado), z };
}

/** Policial dirigindo atrás do jogador: vai pelas ruas e, quando tem caminho livre, direto nele. */
export class Perseguidor {
  atual: Ponto2;
  anterior: Ponto2;
  v: number;
  rodas = 0;
  rolagem = 0;
  /** Guidão das motos (rad, positivo para a direita). */
  esterco = 0;
  freando = false;
  private no: { i: number; j: number } | null = null;
  /** Fora da grade de ruas: próximo ponto do caminho e quando refazer a conta. */
  private rota: { x: number; z: number } | null = null;
  private refazer = 0;
  private preso = 0;
  private re = 0;
  /** Velocidade do jogador como este policial a percebe, com atraso. */
  private percebida: number | null = null;
  private tempo = 0;
  private static criados = 0;
  /** Jeito de cada um perseguir (0 a 1): distância, lado e ritmo do balanço. */
  private readonly jeito = ((n) => [0.618, 0.414, 0.732].map((k) => (n * k + 0.3) % 1) as [number, number, number])(Perseguidor.criados++);

  constructor(
    readonly ehMoto: boolean,
    inicio: Ponto2,
    velocidade: number,
    /** Corta caminho para sair na frente, em vez de só seguir. */
    public intercepta = false,
  ) {
    this.atual = { ...inicio };
    this.anterior = { ...inicio };
    this.v = velocidade;
  }

  /** Fica onde está (o jogador se rendeu). */
  parar(): void {
    this.anterior = { ...this.atual };
    this.v = this.rolagem = this.esterco = 0;
  }

  get raio(): number {
    return this.ehMoto ? 0.5 : 0.95;
  }

  pose(alfa: number): Ponto2 {
    const { anterior: a, atual: b } = this;
    return { x: misturar(a.x, b.x, alfa), z: misturar(a.z, b.z, alfa), angulo: misturarAngulo(a.angulo, b.angulo, alfa) };
  }

  passo(dt: number, alvo: AlvoPerseguido, nivel: number, solidos: Solidos, outros: readonly Perseguidor[]): void {
    const p = this.atual;
    this.anterior = { ...p };
    this.refazer -= dt;
    this.tempo += dt;
    this.percebida ??= alvo.v;
    this.percebida += (alvo.v - this.percebida) * Math.min(1, dt / P.reacao);
    const colado = alvo.aoLado !== undefined && this.emparelhar(alvo, alvo.aoLado, dt, nivel, solidos);
    const vaga = colado ? null : this.vagaNaEscolta(alvo, solidos);
    const mira = vaga ?? this.mirar(alvo, nivel);
    const direto = this.caminhoLivre(p, mira, solidos);
    const destino = direto ? mira : this.proximoPonto(p, mira);
    const distancia = Math.hypot(destino.x - p.x, destino.z - p.z);
    // Perto do seu lugar, mira adiante dele: anda paralelo ao jogador em vez de dar voltas em um ponto.
    const adiante = vaga && direto ? (6 + this.v * 0.4) * limitar(1 - (distancia - 6) / 10, 0, 1) : 0;
    const [mx, mz] = [destino.x + Math.sin(alvo.angulo ?? 0) * adiante, destino.z + Math.cos(alvo.angulo ?? 0) * adiante];
    const erro = colado ? this.erroColado : diferencaAngulo(p.angulo, Math.atan2(mx - p.x, mz - p.z));

    const maxima = (this.ehMoto ? P.velMoto : P.velCarro)[nivel] ?? 0;
    // Para ao lado do jogador, sem atropelar; longe, vai no limite.
    const parar = 3.2 + (alvo.carro ? P.folgaCarro : 0);
    let desejada = direto ? Math.min(maxima, alvo.v + Math.max(0, distancia - parar) * 0.9) : Math.min(maxima, 5 + distancia * 0.6);
    desejada = Math.min(desejada, Math.abs(erro) > 1 ? 4 : misturar(maxima, 7, Math.abs(erro)));
    if (direto && distancia < parar - 0.2) desejada = 0;
    if (vaga && direto) {
      // À frente da vaga, alivia o acelerador em vez de frear de repente; atrás dela, corre para alcançar.
      const falta = (vaga.x - p.x) * Math.sin(alvo.angulo!) + (vaga.z - p.z) * Math.cos(alvo.angulo!);
      desejada = limitar(this.percebida + falta * P.escolta.pressa, 0, maxima);
      if (Math.abs(erro) > 0.25) desejada = Math.min(desejada, misturar(maxima, 7, Math.min(1, Math.abs(erro))));
    }
    if (colado) desejada = this.velColado;

    // Travou em alguma coisa: dá ré por um instante, virando.
    if (this.re > 0) {
      this.re -= dt;
      desejada = -3;
    }
    const mudanca = limitar(desejada - this.v, -P.freada * dt, (P.aceleracao[nivel] ?? 7) * dt);
    this.freando = mudanca < -0.02;
    this.v += mudanca;
    const aperto = Math.min(P.giro, (this.ehMoto ? P.aderencia.moto : P.aderencia.carro) / Math.max(1, Math.abs(this.v)));
    const giro = limitar(erro * (vaga ? 2.4 : 4), -aperto, aperto) * limitar(Math.abs(this.v) / 3, 0, 1) * (this.v < 0 ? -1 : 1);
    p.angulo += giro * dt;
    p.x += Math.sin(p.angulo) * this.v * dt;
    p.z += Math.cos(p.angulo) * this.v * dt;

    // Carro: dois círculos, na frente e atrás. Moto: um só.
    let encostou = false;
    for (const lado of this.ehMoto ? [0] : [1.1, -1.1]) {
      const c = { x: p.x + Math.sin(p.angulo) * lado, z: p.z + Math.cos(p.angulo) * lado };
      const antes = { ...c };
      if (solidos.empurrar(c, this.raio)) encostou = true;
      p.x += c.x - antes.x;
      p.z += c.z - antes.z;
    }
    for (const o of outros) {
      if (o === this) continue;
      const dx = p.x - o.atual.x;
      const dz = p.z - o.atual.z;
      const d = Math.hypot(dx, dz) || 1;
      const minimo = (this.ehMoto ? 1 : 1.9) + (o.ehMoto ? 1 : 1.9);
      if (d < minimo) {
        p.x += ((dx / d) * (minimo - d)) / 2;
        p.z += ((dz / d) * (minimo - d)) / 2;
      }
    }
    if (alvo.caido) {
      const [dx, dz] = [p.x - alvo.x, p.z - alvo.z];
      const d = Math.hypot(dx, dz) || 1;
      const falta = P.folgaCaido - d;
      if (falta > 0) {
        p.x += (dx / d) * Math.min(falta, 5 * dt);
        p.z += (dz / d) * Math.min(falta, 5 * dt);
        // Indo para cima dele: freia forte.
        if (Math.sin(p.angulo) * dx + Math.cos(p.angulo) * dz < 0) this.v = Math.max(0, this.v - 30 * dt);
      }
    }
    if (alvo.carro && alvo.v < P.naoEmpurra) this.encostar(alvo);
    prenderNoMundo(p);

    const andou = Math.hypot(p.x - this.anterior.x, p.z - this.anterior.z);
    if (encostou) this.v = limitar(this.v, -3, Math.max(2, andou / dt));
    this.preso = desejada > 2 && andou < 0.6 * dt ? this.preso + dt : encostou ? this.preso + dt * 0.4 : 0;
    if (this.preso > 1) {
      this.preso = 0;
      this.re = 0.9;
      this.no = null;
    }
    this.rodas += (this.v * dt) / 0.31;
    this.rolagem += (limitar((-giro * this.v) / 9.8, -0.55, 0.55) - this.rolagem) * Math.min(1, 7 * dt);
    this.esterco += (estercoDoGiro(-giro, this.v) - this.esterco) * Math.min(1, 7 * dt);
  }

  /** O lugar dele atrás do jogador que está fugindo, ou null se ainda está longe, ou se o jogador está quase parado. */
  private vagaNaEscolta(alvo: AlvoPerseguido, solidos: Solidos): { x: number; z: number; v: number } | null {
    const E = P.escolta;
    if (alvo.angulo === undefined || alvo.v < E.velMinima || alvo.caido) return null;
    if (Math.hypot(alvo.x - this.atual.x, alvo.z - this.atual.z) > E.alcance) return null;
    const [a, b, c] = this.jeito;
    const onda = (ritmo: number): number => Math.sin(this.tempo * ritmo * (0.7 + c * 0.6) + a * 6.28);
    const atras = misturar(E.perto, E.longe, a) + onda(0.8) * E.balancoLongo;
    const lado = (b * 2 - 1) * E.lado + onda(1.3) * E.balancoLado;
    const [s, k] = [Math.sin(alvo.angulo), Math.cos(alvo.angulo)];
    // O lado só vale se couber ali.
    const em = (l: number): { x: number; z: number } => ({ x: alvo.x - s * atras + k * l, z: alvo.z - k * atras - s * l });
    const livre = em(lado);
    const lugar = solidos.empurrar({ ...livre }, this.raio) ? em(0) : livre;
    return { ...lugar, v: alvo.v };
  }

  private erroColado = 0;
  private velColado = 0;
  /** Calcula para onde virar e a que velocidade andar para ficar do lado do jogador. False se não dá para chegar lá. */
  private emparelhar(alvo: AlvoPerseguido, lado: 1, dt: number, nivel: number, solidos: Solidos): boolean {
    const p = this.atual;
    const rumo = alvo.angulo ?? p.angulo;
    const [s, k] = [Math.sin(rumo), Math.cos(rumo)];
    const atras = (alvo.x - p.x) * s + (alvo.z - p.z) * k;
    const abre = misturar(K.lado, K.abre, limitar((Math.abs(atras) - 1.5) / 4, 0, 1)) * lado;
    const vaga = { x: alvo.x + k * abre, z: alvo.z - s * abre };
    const longe = Math.hypot(vaga.x - p.x, vaga.z - p.z);
    if (longe > K.chega || solidos.empurrar({ ...vaga }, this.raio) || !solidos.linhaLivre(p.x, p.z, vaga.x, vaga.z, false)) return false;
    // Mira um pouco à frente da vaga: assim ele chega paralelo, sem entrar na frente do jogador.
    const frente = 2.5 + alvo.v * 0.45;
    this.erroColado = diferencaAngulo(p.angulo, Math.atan2(vaga.x + s * frente - p.x, vaga.z + k * frente - p.z));
    const falta = (vaga.x - p.x) * s + (vaga.z - p.z) * k;
    this.velColado = limitar(misturar(this.percebida ?? alvo.v, alvo.v, 0.5) + falta * 1.1, 0, (P.velMoto[nivel] ?? 0) + dt);
    return true;
  }

  /** Não entra no carro do jogador: cada carro vale dois círculos, na frente e atrás. */
  private encostar(alvo: AlvoPerseguido): void {
    const p = this.atual;
    const meu = this.ehMoto ? [0] : [1.1, -1.1];
    const rumo = alvo.angulo ?? 0;
    for (const a of [1.1, -1.1]) {
      const x = alvo.x + Math.sin(rumo) * a;
      const z = alvo.z + Math.cos(rumo) * a;
      for (const b of meu) {
        const dx = p.x + Math.sin(p.angulo) * b - x;
        const dz = p.z + Math.cos(p.angulo) * b - z;
        const d = Math.hypot(dx, dz) || 1;
        const falta = this.raio + 1.1 - d;
        if (falta <= 0) continue;
        p.x += (dx / d) * falta;
        p.z += (dz / d) * falta;
        this.v = Math.min(this.v, 1);
      }
    }
  }

  /** Quem intercepta mira onde o jogador vai estar, na rua dele; de perto, mira nele. */
  private mirar(alvo: AlvoPerseguido, nivel: number): AlvoPerseguido {
    const longe = Math.hypot(alvo.x - this.atual.x, alvo.z - this.atual.z);
    if (!this.intercepta || alvo.angulo === undefined || alvo.v < 5 || longe < 20) return alvo;
    const d = Math.min(longe * 0.8, alvo.v * (P.previsao[nivel] ?? 0));
    return { ...projetarNaRua({ x: alvo.x + Math.sin(alvo.angulo) * d, z: alvo.z + Math.cos(alvo.angulo) * d }), v: alvo.v };
  }

  /** Três linhas paralelas, para o veículo inteiro passar. */
  private caminhoLivre(p: Ponto2, alvo: AlvoPerseguido, solidos: Solidos): boolean {
    const dx = alvo.x - p.x;
    const dz = alvo.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d > 70) return false;
    if (d < 1) return true;
    const r = this.raio + 0.1;
    // Perto do jogador a folga diminui: ele pode estar encostado em uma parede.
    const recuo = Math.min(0.9, 1.2 / d);
    return [-r, 0, r].every((lado) => {
      const ox = (dz / d) * lado;
      const oz = (-dx / d) * lado;
      return solidos.linhaLivre(p.x + ox, p.z + oz, alvo.x - dx * recuo + ox, alvo.z - dz * recuo + oz, false);
    });
  }

  /** Pelas ruas: vai de esquina em esquina, sempre para a que deixa mais perto do jogador. */
  private proximoPonto(p: Ponto2, alvo: AlvoPerseguido): { x: number; z: number } {
    if (!naGradeDeRuas(p.x, p.z) || !naGradeDeRuas(alvo.x, alvo.z)) {
      this.no = null;
      // Refaz a conta algumas vezes por segundo, ou assim que chega no ponto.
      if (!this.rota || this.refazer <= 0 || Math.hypot(p.x - this.rota.x, p.z - this.rota.z) < 4) {
        this.rota = proximoNoCaminho(p, alvo);
        this.refazer = 0.4;
      }
      return this.rota;
    }
    this.rota = null;
    const fim = projetarNaRua(alvo);
    const aqui = projetarNaRua(p);
    const foraDaRua = Math.hypot(p.x - aqui.x, p.z - aqui.z) > C.meiaRua + 1;
    if (foraDaRua) return aqui;
    // Já está na mesma rua que ele.
    if ((Math.abs(aqui.x - fim.x) < 1 && this.naLinha(fim.x)) || (Math.abs(aqui.z - fim.z) < 1 && this.naLinha(fim.z))) return fim;

    const chegou = this.no && Math.hypot(p.x - this.no.i * C.passo, p.z - this.no.j * C.passo) < 6;
    if (!this.no || chegou) {
      const custo = (i: number, j: number): number =>
        Math.abs(p.x - i * C.passo) + Math.abs(p.z - j * C.passo) + (Math.abs(fim.x - i * C.passo) + Math.abs(fim.z - j * C.passo)) * 1.01;
      const i0 = naGrade(p.x);
      const j0 = naGrade(p.z);
      const opcoes = chegou && this.no
        ? [[this.no.i + 1, this.no.j], [this.no.i - 1, this.no.j], [this.no.i, this.no.j + 1], [this.no.i, this.no.j - 1]]
        : [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => [i0 + a, j0 + b])).filter(
            // Só esquinas da rua em que está.
            ([i, j]) => Math.abs(p.x - i! * C.passo) < C.meiaRua + 1 || Math.abs(p.z - j! * C.passo) < C.meiaRua + 1,
          );
      const validas = opcoes.filter(([i, j]) => i! >= 0 && j! >= 0 && i! <= C.quadras && j! <= C.quadras);
      const melhor = validas.sort((a, b) => custo(a[0]!, a[1]!) - custo(b[0]!, b[1]!))[0];
      this.no = melhor ? { i: melhor[0]!, j: melhor[1]! } : null;
    }
    return this.no ? { x: this.no.i * C.passo, z: this.no.j * C.passo } : fim;
  }

  private naLinha(v: number): boolean {
    return Math.abs(v - Math.round(v / C.passo) * C.passo) < 0.01;
  }
}
