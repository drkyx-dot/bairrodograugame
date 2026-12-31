import { LOOP } from '../config/ajustes';

/**
 * Separa a física do desenho.
 * A física sempre anda em passos iguais; o tempo que sobra vira `alfa` (0 a 1),
 * usado para desenhar entre a posição anterior e a atual.
 */
export class PassoFixo {
  private acumulado = 0;

  constructor(
    private readonly passo: number = LOOP.passo,
    private readonly quadroMaximo: number = LOOP.quadroMaximo,
  ) {}

  avancar(dtReal: number, aoPasso: (dt: number) => void): number {
    this.acumulado += Math.min(Math.max(dtReal, 0), this.quadroMaximo);
    // A folga minúscula evita perder um passo por erro de arredondamento.
    while (this.acumulado >= this.passo - 1e-9) {
      aoPasso(this.passo);
      this.acumulado = Math.max(0, this.acumulado - this.passo);
    }
    return this.alfa;
  }

  get alfa(): number {
    return this.acumulado / this.passo;
  }
}

/** Chama `quadro` a cada atualização da tela, com o tempo desde a anterior em segundos. Devolve a função que para. */
export function iniciarLoop(quadro: (dt: number) => void): () => void {
  let parou = false;
  let anterior = performance.now();
  const rodar = (agora: number): void => {
    if (parou) return;
    const dt = Math.max(0, (agora - anterior) / 1000);
    anterior = agora;
    quadro(dt);
    requestAnimationFrame(rodar);
  };
  requestAnimationFrame(rodar);
  return () => {
    parou = true;
  };
}
