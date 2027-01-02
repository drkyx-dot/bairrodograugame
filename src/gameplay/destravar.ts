import { DESTRAVAR } from '../config/destravar';

const J = DESTRAVAR.jogo;

/** O minigame da fechadura, sem tela: o ponteiro roda e cada aperto na parte verde solta um pino. */
export class Fechadura {
  /** Onde o ponteiro está (0 a 1 de uma volta). */
  ponteiro = 0;
  pino = 0;
  erros = 0;
  tempo: number = J.tempo;
  fim: 'abriu' | 'alarme' | null = null;
  /** Começo e tamanho da parte verde deste pino, em fração da volta. */
  verde = { de: 0, tam: 0 };
  readonly pinos: number;
  private sentido = 1;

  constructor(tipo: 'moto' | 'carro', private readonly comMixa: boolean, private readonly sorteio: () => number = Math.random) {
    this.pinos = J.pinos[tipo];
    this.sortear();
  }

  passo(dt: number): void {
    if (this.fim) return;
    this.ponteiro = (this.ponteiro + this.sentido * (J.giro + J.acelera * this.pino) * dt + 1) % 1;
    this.tempo -= dt;
    if (this.tempo <= 0) this.fim = 'alarme';
  }

  get naParteVerde(): boolean {
    return (this.ponteiro - this.verde.de + 1) % 1 <= this.verde.tam;
  }

  apertar(): 'certo' | 'errou' | null {
    if (this.fim) return null;
    if (this.naParteVerde) {
      this.pino++;
      if (this.pino >= this.pinos) this.fim = 'abriu';
      else {
        // O próximo pino roda para o outro lado.
        this.sentido *= -1;
        this.sortear();
      }
      return 'certo';
    }
    this.erros++;
    if (this.erros > J.erros) this.fim = 'alarme';
    return 'errou';
  }

  private sortear(): void {
    const tam = Math.max(J.minimo, J.verde - J.encolhe * this.pino) * (this.comMixa ? J.mixa : 1);
    // Nunca logo à frente do ponteiro: dá tempo de ver onde caiu.
    const longe = 0.3 + this.sorteio() * 0.4;
    this.verde = { tam, de: (this.ponteiro + longe - tam / 2 + 1) % 1 };
  }
}
