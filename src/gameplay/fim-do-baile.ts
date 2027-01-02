import { BAILE as B } from '../config/baile';
import { CIDADE as C } from '../config/cidade';
import { diferencaAngulo, limitar } from '../core/matematica';

/** Contas do fim do baile, sem tela: por onde cada um vai embora e como o carro de som sai do campo. Metros, a partir do meio do campo. */
export interface Ponto { x: number; z: number }

const S = B.saida;
/** Do meio da quadra até o meio da calçada e até o meio da rua. */
const CALCADA = C.passo / 2 - C.meiaRua - 1.2;
const RUA = C.passo / 2;

/**
 * Caminho de quem está em `de`: sai do campo por um vão entre o gol e a arquibancada, chega à calçada e segue por ela,
 * atravessando as esquinas. O lado do carro de som fica livre.
 */
export function caminhoDeCasa(de: Ponto, sorteio: () => number): Ponto[] {
  const lado = de.z < 0 ? -1 : 1;
  const sentido = sorteio() < 0.5 ? -1 : 1;
  const desvio = (sorteio() - 0.5) * 1.2;
  const vao = lado * limitar(Math.abs(de.z), 5, 9.5);
  // Metade sai pela frente. Os outros contornam a arquibancada, e só cruzam o lado do carro onde ele não passa.
  if (sorteio() < 0.5) return [{ x: 15, z: vao }, { x: CALCADA + desvio, z: vao }, { x: CALCADA + desvio, z: sentido * S.ate }];
  const rumo = lado > 0 ? sentido : 1;
  return [{ x: 15, z: lado * 10 }, { x: 15.5, z: lado * (CALCADA + desvio) }, { x: rumo * S.ate, z: lado * (CALCADA + desvio) }];
}

/** O carro dá ré pela pista vazia, contorna o gol e entra na rua pela mão certa. `vao`: por onde ele cruza a calçada. */
export function caminhoDoCarro(vao: number): Ponto[] {
  const faixa = -RUA + C.meiaRua / 2;
  return [{ x: -10, z: vao * 0.5 }, { x: -16, z: vao }, { x: -25, z: vao }, { x: faixa, z: vao - 5.5 }, { x: faixa, z: -40 }, { x: faixa, z: -S.ate }];
}

/** Um passo do carro: mira o ponto seguinte do caminho, com um limite de curva. */
export class Saida {
  velocidade = 0;
  /** Giro das rodas e do volante, para o desenho. */
  rodas = 0;
  esterco = 0;
  private proximo = 0;
  private re = true;

  constructor(private readonly caminho: readonly Ponto[], readonly pose: { x: number; z: number; angulo: number }) {}

  get acabou(): boolean {
    return this.proximo >= this.caminho.length;
  }

  get dandoRe(): boolean {
    return this.re;
  }

  /** Para onde ele vai agora, para ver se há alguém na frente. */
  frente(d: number): Ponto {
    const s = this.re ? -1 : 1;
    return { x: this.pose.x + Math.sin(this.pose.angulo) * d * s, z: this.pose.z + Math.cos(this.pose.angulo) * d * s };
  }

  passo(dt: number, livre: boolean): void {
    const { pose } = this;
    const alvo = this.caminho[this.proximo];
    if (!alvo) return;
    const quer = !livre ? 0 : this.re ? -S.re : this.proximo < 4 ? S.noCampo : S.naRua;
    this.velocidade += limitar(quer - this.velocidade, -6 * dt, 2.2 * dt);
    if (!livre && Math.abs(this.velocidade) < 0.1) this.velocidade = 0;
    if (this.re) {
      this.esterco = 0;
      if (pose.x >= S.ateX) this.re = false;
    } else {
      const [dx, dz] = [alvo.x - pose.x, alvo.z - pose.z];
      const erro = diferencaAngulo(pose.angulo, Math.atan2(dx, dz));
      const curva = limitar(erro * 1.8, -1 / S.raio, 1 / S.raio);
      if (this.velocidade > 0) pose.angulo += curva * this.velocidade * dt;
      this.esterco = limitar(curva * 2.7, -0.6, 0.6);
      if (Math.hypot(dx, dz) < (this.proximo < 4 ? 2.2 : 4)) this.proximo++;
    }
    pose.x += Math.sin(pose.angulo) * this.velocidade * dt;
    pose.z += Math.cos(pose.angulo) * this.velocidade * dt;
    this.rodas += (this.velocidade * dt) / 0.33;
  }
}
