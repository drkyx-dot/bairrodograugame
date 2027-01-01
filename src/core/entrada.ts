import { CAMERA, CONTROLE } from '../config/ajustes';
import { limitar } from './matematica';
import { BOTOES, TECLAS, type Acao, type MapaTeclas } from '../config/controles';
import { TOQUE } from '../config/toque';
import { ControlesToque } from './toque';

/** Zona morta circular: ignora a folga e devolve de 0 a 1 no resto do curso. */
export function aplicarZonaMorta(x: number, y: number, zona: number = CONTROLE.zonaMorta): { x: number; y: number } {
  const forca = Math.hypot(x, y);
  if (forca <= zona) return { x: 0, y: 0 };
  const nova = Math.min(1, (forca - zona) / (1 - zona));
  return { x: (x / forca) * nova, y: (y / forca) * nova };
}

export function inverterMapa(mapa: MapaTeclas): Map<string, Acao> {
  const saida = new Map<string, Acao>();
  for (const [acao, codigos] of Object.entries(mapa) as [Acao, readonly string[]][]) {
    for (const codigo of codigos) saida.set(codigo, acao);
  }
  return saida;
}

/** O aperto foi em um botão ou controle da página? */
const emBotao = (alvo: EventTarget | null): boolean => (alvo as Element | null)?.closest?.('button, input') != null;

/** Junta teclado, mouse, controle e toque em ações do jogo. */
export class Entrada {
  private porTecla: Map<string, Acao>;
  private readonly teclas = new Set<string>();
  /** Botões do controle apertados, com a força de 0 a 1 (os gatilhos têm meio-termo). */
  private readonly botoes = new Map<Acao, number>();
  /** Apertos ainda não usados. Ficam guardados até alguém consumir, para nenhum se perder entre quadros. */
  private readonly apertos = new Set<Acao>();
  /** Botões do controle apertados neste quadro, pelo número: servem para andar nos menus. */
  private readonly botoesNovos = new Set<number>();
  private readonly botoesAntes = new Set<number>();
  private giroX = 0;
  private giroY = 0;
  private analogico = { x: 0, y: 0 };
  private arrastando: number | null = null;
  private estavaTravado = false;

  /** Avisado quando o navegador solta o mouse (é o que acontece ao apertar Esc). */
  aoSoltarMouse: () => void = () => undefined;
  /** Com o jogo pausado, mouse e teclas não mexem no personagem. */
  ativa = false;
  /** Preferências: 1 é a sensibilidade normal. */
  sensibilidade = 1;
  inverterY = false;
  /** Os controles na tela: mais uma fonte de força, eixo e giro. */
  readonly toque = new ControlesToque();
  private porToque = false;
  /** O jogador trocou de mão: começou a usar o toque, ou voltou ao teclado, mouse ou controle. */
  aoTrocarFonte: (toque: boolean) => void = () => undefined;

  constructor(
    private readonly tela: HTMLCanvasElement,
    mapa: MapaTeclas = TECLAS,
  ) {
    this.porTecla = inverterMapa(mapa);
    this.toque.aoApertar = (acao) => this.apertos.add(acao);

    addEventListener('keydown', (e) => {
      const acao = this.porTecla.get(e.code);
      if (!acao) return;
      this.usarToque(false);
      // Nos menus e nas janelas do jogo (celular, oficina...), Enter, Espaço e setas continuam servindo aos botões da página.
      if ((this.ativa && !emBotao(e.target)) || acao === 'fps') e.preventDefault();
      if (e.repeat) return;
      this.teclas.add(e.code);
      this.apertos.add(acao);
    });
    addEventListener('keyup', (e) => this.teclas.delete(e.code));
    addEventListener('blur', () => this.limpar());
    addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'pen') this.usarToque(e.pointerType === 'touch');
    }, true);

    tela.addEventListener('pointerdown', (e) => {
      if (!this.ativa) return;
      this.arrastando = e.pointerId;
      if (e.pointerType === 'mouse') this.travarMouse();
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' && Math.abs(e.movementX) + Math.abs(e.movementY) > TOQUE.mouseDeVerdade) this.usarToque(false);
      if (!this.ativa) return;
      const travado = document.pointerLockElement === tela;
      if (!travado && this.arrastando !== e.pointerId) return;
      const k = travado ? CAMERA.sensibilidadeMouse : CAMERA.sensibilidadeArrasto;
      this.giroX += e.movementX * k;
      this.giroY += e.movementY * k;
    });
    const soltar = (): void => {
      this.arrastando = null;
    };
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);

    document.addEventListener('pointerlockchange', () => {
      const travado = document.pointerLockElement === tela;
      if (this.estavaTravado && !travado) this.aoSoltarMouse();
      this.estavaTravado = travado;
    });
  }

  /** O jogador está usando o toque agora? */
  get peloToque(): boolean {
    return this.porToque;
  }

  usarToque(sim: boolean): void {
    if (sim === this.porToque) return;
    this.porToque = sim;
    this.toque.soltarTudo();
    this.aoTrocarFonte(sim);
  }

  /** Um aperto vindo de um botão da página. */
  apertar(acao: Acao): void {
    this.apertos.add(acao);
  }

  /**
   * Pede para prender o mouse. O navegador pode recusar (por exemplo, logo depois de um Esc);
   * nesse caso dá para girar arrastando, e o próximo clique na tela tenta de novo.
   */
  travarMouse(): void {
    if (this.porToque || document.pointerLockElement === this.tela) return;
    // Alguns celulares não têm esta função.
    void Promise.resolve(this.tela.requestPointerLock?.()).catch(() => undefined);
  }

  soltarMouse(): void {
    if (document.pointerLockElement) document.exitPointerLock();
  }

  /** Lê o controle. Deve ser chamado uma vez por quadro. */
  atualizar(dt: number): void {
    const controle = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    this.botoesNovos.clear();
    if (!controle) {
      this.analogico = { x: 0, y: 0 };
      this.botoes.clear();
      return;
    }
    controle.buttons.forEach((b, i) => {
      if (b.pressed && !this.botoesAntes.has(i)) this.botoesNovos.add(i);
      if (b.pressed) this.botoesAntes.add(i);
      else this.botoesAntes.delete(i);
    });
    this.analogico = aplicarZonaMorta(controle.axes[0] ?? 0, controle.axes[1] ?? 0);
    if (this.botoesNovos.size > 0 || this.analogico.x !== 0 || this.analogico.y !== 0) this.usarToque(false);
    if (this.ativa) {
      const olhar = aplicarZonaMorta(controle.axes[2] ?? 0, controle.axes[3] ?? 0);
      this.giroX += olhar.x * CAMERA.sensibilidadeControle * dt;
      this.giroY += olhar.y * CAMERA.sensibilidadeControle * dt;
    }
    for (const [acao, indices] of Object.entries(BOTOES) as [Acao, readonly number[]][]) {
      const forca = Math.max(...indices.map((i) => controle.buttons[i]?.value ?? 0));
      const apertado = forca > CONTROLE.zonaMorta;
      if (apertado && !this.botoes.has(acao)) this.apertos.add(acao);
      if (apertado) this.botoes.set(acao, forca);
      else this.botoes.delete(acao);
    }
  }

  segurando(acao: Acao): boolean {
    return this.forca(acao) > 0;
  }

  /** Força de 0 a 1: tecla vale sempre 1, gatilho do controle varia. */
  forca(acao: Acao): number {
    for (const codigo of this.teclas) if (this.porTecla.get(codigo) === acao) return 1;
    return Math.max(this.botoes.get(acao) ?? 0, this.toque.forca(acao));
  }

  /** Guidão: -1 esquerda, 1 direita. Diferente de `direcao`, não enfraquece ao acelerar junto. */
  guidao(): number {
    return limitar(this.forca('direita') - this.forca('esquerda') + this.analogico.x + this.toque.guidao(), -1, 1);
  }

  /** Este botão do controle acabou de ser apertado? */
  botaoNovo(indice: number): boolean {
    return this.botoesNovos.has(indice);
  }

  /** Verdadeiro uma única vez para cada aperto. */
  consumir(acao: Acao): boolean {
    return this.apertos.delete(acao);
  }

  /** Direção pedida: x para a direita, y para a frente, com força máxima 1. */
  direcao(): { x: number; y: number } {
    const n = (a: Acao): number => (this.segurando(a) ? 1 : 0);
    const x = n('direita') - n('esquerda') + this.analogico.x + this.toque.eixo.x;
    const y = n('frente') - n('tras') - this.analogico.y + this.toque.eixo.y;
    const forca = Math.hypot(x, y);
    return forca > 1 ? { x: x / forca, y: y / forca } : { x, y };
  }

  /** Quanto girar a câmera desde a última chamada (radianos). */
  consumirGiro(): { x: number; y: number } {
    const k = this.sensibilidade;
    const giro = { x: this.giroX * k, y: this.giroY * k * (this.inverterY ? -1 : 1) };
    this.giroX = this.giroY = 0;
    this.toque.somarGiro(giro, this.inverterY ? -1 : 1);
    return giro;
  }

  trocarMapa(mapa: MapaTeclas): void {
    this.porTecla = inverterMapa(mapa);
    this.limpar();
  }

  /** Joga fora os apertos ainda não usados, sem soltar o que está sendo segurado. */
  esquecerApertos(): void {
    this.apertos.clear();
  }

  limpar(): void {
    this.teclas.clear();
    this.toque.soltarTudo();
    this.esquecerApertos();
    this.arrastando = null;
    this.giroX = this.giroY = 0;
  }
}
