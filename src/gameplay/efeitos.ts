import { GRAU, MOTO as M } from '../config/ajustes';
import { EFEITOS as F, SONS, type TipoParticula } from '../config/efeitos';
import type { EfeitosSonoros } from '../core/efeitos-sonoros';
import { limitar } from '../core/matematica';
import type { Ponto } from '../player/personagem';
import type { MarcasDePneu, Particulas } from '../world/particulas';
import type { Piso } from '../world/piso';

/** O que o jogador está fazendo agora, visto de fora. */
export interface Cena extends Ponto {
  /** Do meio da moto até cada roda (m); sem isto, vale o padrão. */
  eixo?: number;
  modo: 'pe' | 'moto' | 'carro' | 'queda';
  angulo: number;
  ladeira: number;
  velocidade: number;
  noChao: boolean;
  gas: number;
  freio: number;
  freioTraseiro: number;
  /** Guidão de -1 a 1. */
  guidao: number;
  th: number;
  aceleracao: number;
  /** Moto caída no chão: onde está. */
  caida: Ponto | null;
}

/** Quanto o pneu de trás escorrega, de 0 a 1. Com a frente no ar, o freio traseiro só baixa a moto. */
export function derrapagem(c: Pick<Cena, 'modo' | 'noChao' | 'velocidade' | 'freioTraseiro' | 'freio' | 'guidao' | 'gas' | 'th' | 'aceleracao'>, molhado: number): number {
  if ((c.modo !== 'moto' && c.modo !== 'carro') || !c.noChao) return 0;
  const v = Math.abs(c.velocidade);
  const rodaNoChao = c.th < GRAU.anguloNoAr;
  let forca = 0;
  if (c.freioTraseiro > 0.3 && v > F.velDerrapar && rodaNoChao) forca = c.freioTraseiro * limitar(v / 9, 0.5, 1);
  if (c.freio > 0.8 && v > 9 && rodaNoChao) forca = Math.max(forca, 0.35);
  // Na chuva, o pneu solta antes na curva.
  const limite = F.curvaCantando - molhado * 0.2;
  if (v > 8 && Math.abs(c.guidao) > limite) forca = Math.max(forca, ((Math.abs(c.guidao) - limite) / (1 - limite)) * 0.55);
  if (c.gas > 0.9 && v < F.velArrancada && v > 0.3 && c.aceleracao > F.aceleracaoForte) forca = Math.max(forca, 0.85);
  return forca;
}

/** Transforma o que acontece no jogo em partículas, marcas no chão e sons. */
export class EfeitosDoJogo {
  private readonly sobra = new Map<TipoParticula, number>();
  private noAr = 0;
  private andado = 0;
  private caidaAntes: Ponto | null = null;
  private giroAntes = 0;

  constructor(
    private readonly particulas: Pick<Particulas, 'soltar'>,
    private readonly marcas: Pick<MarcasDePneu, 'riscar' | 'levantar'>,
    private readonly sons: () => EfeitosSonoros | null,
    private readonly piso: (x: number, z: number) => Piso,
  ) {}

  atualizar(c: Cena, molhado: number, dt: number): void {
    if (dt <= 0) return;
    const sons = this.sons();
    const piso = this.piso(c.x, c.z);
    const rodando = c.modo === 'moto' || c.modo === 'carro';
    const forca = derrapagem(c, molhado);
    sons?.derrapar(forca, piso);
    sons?.vento(rodando || !c.noChao ? c.velocidade : 0);

    const raspando = c.modo === 'moto' && c.noChao && c.th > F.anguloRaspar && c.velocidade > F.velRaspar;
    const arrastando = this.arrastoDaCaida(c, dt);
    sons?.raspar(raspando ? 0.8 : limitar(arrastando / 8, 0, 1));

    if (rodando) this.doVeiculo(c, piso, forca, raspando, molhado, dt);
    else this.marcas.levantar('esquerda');
    if (forca < 0.3 || piso !== 'asfalto') {
      this.marcas.levantar('esquerda');
      this.marcas.levantar('direita');
    }
    if (c.modo === 'pe') this.passos(c, piso, dt);
  }

  /** Pedaços e faíscas na hora da batida ou do tombo. `forca` de 0 a 1. */
  bater(onde: Ponto, forca: number): void {
    const alto = { x: onde.x, y: onde.y + 0.4, z: onde.z };
    for (let i = 0; i < 10 + forca * 22; i++) this.particulas.soltar('faisca', alto, { x: 0, y: 1.5, z: 0 }, 3 + forca * 3, onde.y);
    const piso = this.piso(onde.x, onde.z);
    const nuvem = piso === 'areia' ? 'areia' : piso === 'terra' ? 'poeira' : 'fumaca';
    for (let i = 0; i < 6 + forca * 8; i++) this.particulas.soltar(nuvem, { ...onde, y: onde.y + 0.15 }, { x: 0, y: 0.3, z: 0 }, 1.4);
  }

  private doVeiculo(c: Cena, piso: Piso, forca: number, raspando: boolean, molhado: number, dt: number): void {
    const s = Math.sin(c.angulo);
    const k = Math.cos(c.angulo);
    const carro = c.modo === 'carro';
    const eixo = carro ? 1.25 : (c.eixo ?? M.eixo);
    /** Ponto do veículo: `z` para a frente, `lado` para +X local, `y` a partir do chão. */
    const em = (lado: number, y: number, z: number): Ponto => ({
      x: c.x + s * z + k * lado, y: c.y + y + Math.sin(c.ladeira) * z, z: c.z + k * z - s * lado,
    });
    const v = c.velocidade;
    const rapido = Math.abs(v);
    const solto = piso === 'terra' || piso === 'areia';
    const paraTras = (parte: number): Ponto => ({ x: -s * v * parte, y: 0.3, z: -k * v * parte });

    if (c.noChao) {
      if (this.noAr > 0.3) this.pousar(em(0, 0.1, 0), solto);
      this.noAr = 0;
      const rodaTras = em(carro ? (Math.random() < 0.5 ? -0.7 : 0.7) : 0, 0.08, -eixo);
      const levanta = solto ? limitar(rapido / 12, 0, 1) * 0.7 + forca : 0;
      if (levanta > 0.08) this.jorrar(piso === 'areia' ? 'areia' : 'poeira', levanta, dt, () => [rodaTras, paraTras(0.12), 0.7]);
      if (forca > 0.3 && !solto && molhado < 0.5) this.jorrar('fumaca', forca, dt, () => [rodaTras, paraTras(-0.15), 0.6]);
      if (molhado > 0.35 && !solto && rapido > 4) {
        this.jorrar('respingo', molhado * limitar(rapido / 16, 0, 1), dt, () => [
          Math.random() < 0.6 || c.th > GRAU.anguloNoAr ? rodaTras : em(0, 0.08, eixo), { x: -s * v * 0.1, y: 1.6, z: -k * v * 0.1 }, 0.9,
        ]);
        // Mais rápido, a água vira névoa atrás do veículo.
        if (rapido > 8) this.jorrar('borrifo', molhado * limitar((rapido - 8) / 14, 0, 1), dt, () => [rodaTras, { x: s * v * 0.25, y: 0.9, z: k * v * 0.25 }, 0.6]);
      }
      if (forca >= 0.3 && piso === 'asfalto' && molhado < 0.5) {
        if (carro) {
          this.marcas.riscar('esquerda', em(0.7, 0, -eixo), c.ladeira, F.larguraMarca * 1.7);
          this.marcas.riscar('direita', em(-0.7, 0, -eixo), c.ladeira, F.larguraMarca * 1.7);
        } else this.marcas.riscar('esquerda', em(0, 0, -eixo), c.ladeira, F.larguraMarca);
      }
      if (raspando) {
        this.jorrar('faisca', 1, dt, () => [em(0, 0.05, -eixo - 0.35), { x: s * v * 0.35, y: 0.9, z: k * v * 0.35 }, 1.2]);
      }
    } else this.noAr += dt;
    if (!carro && c.gas > 0.4 && c.th < 0.5) this.jorrar('escape', c.gas, dt, () => [em(0.17, 0.53, -0.9), { x: s * v * 0.6 - s, y: 0.15, z: k * v * 0.6 - k }, 0.12]);
  }

  private pousar(onde: Ponto, solto: boolean): void {
    const n = Math.min(16, Math.round(5 + this.noAr * 9));
    for (let i = 0; i < n; i++) this.particulas.soltar(solto ? 'poeira' : 'fumaca', onde, { x: 0, y: 0.2, z: 0 }, 1.6);
  }

  /** Velocidade com que a moto caída desliza (m/s); solta faíscas no caminho. */
  private arrastoDaCaida(c: Cena, dt: number): number {
    const antes = this.caidaAntes;
    this.caidaAntes = c.caida ? { x: c.caida.x, y: c.caida.y, z: c.caida.z } : null;
    if (!antes || !c.caida) return 0;
    const v = Math.hypot(c.caida.x - antes.x, c.caida.z - antes.z) / dt;
    // Salto grande é a moto sendo recolocada, não deslizando.
    if (v < 1.2 || v > 60) return 0;
    const onde = c.caida;
    this.jorrar('faisca', limitar(v / 9, 0.2, 1), dt, () => [{ x: onde.x, y: onde.y + 0.08, z: onde.z }, { x: 0, y: 1, z: 0 }, 1.8]);
    return v;
  }

  private passos(c: Cena, piso: Piso, dt: number): void {
    if (!c.noChao) {
      this.noAr += dt;
      return;
    }
    if (this.noAr > 0.25) this.sons()?.passo(piso, true);
    this.noAr = 0;
    if (c.velocidade < 0.6) return;
    this.andado += c.velocidade * dt;
    const correndo = c.velocidade > 5;
    if (this.andado < SONS.metrosPorPasso * (correndo ? 1.5 : 1)) return;
    this.andado = 0;
    this.sons()?.passo(piso, correndo);
    if (correndo && (piso === 'terra' || piso === 'areia')) {
      for (let i = 0; i < 2; i++) this.particulas.soltar(piso === 'areia' ? 'areia' : 'poeira', { x: c.x, y: c.y + 0.05, z: c.z }, { x: 0, y: 0.2, z: 0 }, 0.5);
    }
  }

  /** Estouro ao soltar o acelerador em giro alto. Chame a cada quadro com o giro do motor (0 a 1). */
  escapamento(giro: number, gas: number): void {
    if (this.giroAntes > 0.7 && gas < 0.1) this.sons()?.estouro();
    this.giroAntes = gas > 0.5 ? giro : 0;
  }

  /** Solta partículas em ritmo constante, qualquer que seja o FPS. */
  private jorrar(tipo: TipoParticula, forca: number, dt: number, nascer: () => [Ponto, Ponto, number]): void {
    let n = (this.sobra.get(tipo) ?? 0) + F.porSegundo[tipo] * forca * dt;
    for (; n >= 1; n--) {
      const [onde, v, espalha] = nascer();
      this.particulas.soltar(tipo, onde, v, espalha);
    }
    this.sobra.set(tipo, n);
  }
}
