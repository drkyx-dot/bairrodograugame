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

/**
 * Decide quais atualizações da tela viram quadros de jogo, para não passar do ritmo pedido. Telas de 90 e 120 Hz
 * gastam bateria à toa, e um ritmo que não divide o da tela daria solavancos: aqui se usa a divisão mais próxima
 * (120 Hz a 60 = uma sim, uma não; 90 Hz a 60 = todas; 60 e 90 Hz a 30 = uma a cada duas e a cada três).
 */
export class Ritmo {
  private readonly intervalos: number[] = [];
  private ultima = -Infinity;
  private desenhado = -Infinity;

  /** `agora` em ms. Devolve true se este é para desenhar. */
  vale(agora: number, fps: number): boolean {
    this.intervalos.push(agora - this.ultima);
    if (this.intervalos.length > 24) this.intervalos.shift();
    this.ultima = agora;
    if (fps !== Infinity) {
      // Intervalo da tela: um dos menores dos últimos, para os quadros atrasados não enganarem.
      const tela = [...this.intervalos].sort((a, b) => a - b)[this.intervalos.length >> 2]!;
      if (agora - this.desenhado < 1000 / fps - Math.min(tela * 0.55, 500 / fps)) return false;
    }
    this.desenhado = agora;
    return true;
  }
}

/**
 * Chama `quadro` a cada atualização da tela, com o tempo desde a anterior em segundos. Devolve a função que para.
 * `fps` é o máximo de quadros por segundo; Infinity segue a tela.
 */
export function iniciarLoop(quadro: (dt: number) => void, fps: () => number = () => Infinity): () => void {
  let parou = false;
  let anterior = performance.now();
  const ritmo = new Ritmo();
  const rodar = (agora: number): void => {
    if (parou) return;
    if (ritmo.vale(agora, fps())) {
      const dt = Math.max(0, (agora - anterior) / 1000);
      anterior = agora;
      quadro(dt);
    }
    requestAnimationFrame(rodar);
  };
  requestAnimationFrame(rodar);
  return () => {
    parou = true;
  };
}

let canal: MessageChannel | null = null;
const esperando: (() => void)[] = [];
/**
 * Deixa o navegador atualizar a tela e responder a toques entre dois pedaços de um trabalho longo. Um aviso para si
 * mesmo chega na hora; um `setTimeout` demoraria alguns milissegundos e, com a página escondida, um segundo inteiro.
 */
export function respirar(): Promise<void> {
  if (typeof document === 'undefined') return new Promise((pronto) => setTimeout(pronto, 0));
  if (!canal) {
    canal = new MessageChannel();
    canal.port1.onmessage = () => esperando.shift()?.();
  }
  return new Promise((pronto) => {
    esperando.push(pronto);
    canal!.port2.postMessage(0);
  });
}
