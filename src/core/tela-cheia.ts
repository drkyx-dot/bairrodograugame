import { TELA_CHEIA } from '../config/telas';

/** O que dá para fazer neste navegador. */
export type SituacaoTela =
  /** O jogo foi instalado e já abre sem as barras do navegador. */
  | 'instalado'
  | 'cheia'
  /** Dá para entrar em tela cheia com um toque. */
  | 'pode'
  /** O navegador não tem a função (é o caso do iPhone): só instalando. */
  | 'nao-tem';

export const situacaoDaTela = (a: { instalado: boolean; cheia: boolean; temFuncao: boolean }): SituacaoTela =>
  a.cheia ? 'cheia' : a.instalado ? 'instalado' : a.temFuncao ? 'pode' : 'nao-tem';

/** Que convite mostrar antes de jogar. Só no toque; quem não tem a função vê a explicação uma vez só. */
export function conviteAntesDeJogar(s: SituacaoTela, toque: boolean, jaExplicou: boolean): 'tela-cheia' | 'instalar' | null {
  if (!toque) return null;
  if (s === 'pode') return 'tela-cheia';
  return s === 'nao-tem' && !jaExplicou ? 'instalar' : null;
}

/** Nomes antigos do Safari e funções que o TypeScript ainda não conhece. */
type PaginaAntiga = Document & { webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type RaizAntiga = HTMLElement & { webkitRequestFullscreen?: () => void };
type GiroDaTela = ScreenOrientation & { lock?: (modo: string) => Promise<void> };

/** Tela cheia, tela deitada e tela acesa. Tudo aqui pode faltar ou ser recusado, e o jogo segue igual. */
export class TelaCheia {
  private readonly raiz = document.documentElement as RaizAntiga;
  private readonly pagina = document as PaginaAntiga;
  /** Visto uma vez, ao abrir: depois de entrar em tela cheia, o navegador responde que sim mesmo sem instalar. */
  private readonly instalado =
    ['standalone', 'fullscreen'].some((m) => matchMedia(`(display-mode: ${m})`).matches) || (navigator as { standalone?: boolean }).standalone === true;
  private saiuEm = -Infinity;
  private trava: WakeLockSentinel | null = null;
  private querAcesa = false;
  private pedindo = false;
  /** Já entrou em tela cheia alguma vez desde que a página abriu? */
  jaEntrou = false;
  /** Entrou (true) ou saiu (false), por botão, tecla ou gesto do aparelho. */
  aoMudar: (cheia: boolean) => void = () => undefined;

  constructor() {
    const mudou = (): void => {
      if (this.cheia) this.jaEntrou = true;
      else this.saiuEm = performance.now();
      this.aoMudar(this.cheia);
    };
    document.addEventListener('fullscreenchange', mudou);
    // O Safari antigo só avisa com este nome; os outros navegadores não avisam duas vezes.
    if (!('onfullscreenchange' in document)) this.pagina.addEventListener('webkitfullscreenchange', mudou);
    // O navegador apaga a tela sozinho quando a página some; ao voltar, é preciso pedir de novo.
    document.addEventListener('visibilitychange', () => this.pedirTela());
  }

  private get cheia(): boolean {
    return (document.fullscreenElement ?? this.pagina.webkitFullscreenElement ?? null) !== null;
  }

  get situacao(): SituacaoTela {
    const temFuncao = (typeof this.raiz.requestFullscreen === 'function' && document.fullscreenEnabled !== false)
      || typeof this.raiz.webkitRequestFullscreen === 'function';
    return situacaoDaTela({ instalado: this.instalado, cheia: this.cheia, temFuncao });
  }

  /** O Esc que tirou da tela cheia ainda pode chegar como tecla. */
  get acabouDeSair(): boolean {
    return performance.now() - this.saiuEm < TELA_CHEIA.esperaEsc;
  }

  /** Só funciona dentro de um toque ou clique. */
  async entrar(): Promise<void> {
    try {
      if (this.raiz.requestFullscreen) await this.raiz.requestFullscreen({ navigationUI: 'hide' });
      else this.raiz.webkitRequestFullscreen?.();
      // No computador e no iPad a tela não trava deitada: a recusa não faz diferença.
      await (screen.orientation as GiroDaTela | undefined)?.lock?.('landscape');
    } catch {
      // Recusado: o jogo continua do jeito que está.
    }
  }

  sair(): void {
    if (document.exitFullscreen) void document.exitFullscreen().catch(() => undefined);
    else this.pagina.webkitExitFullscreen?.();
  }

  alternar(): void {
    if (this.cheia) this.sair();
    else void this.entrar();
  }

  /** Não deixa a tela apagar enquanto se joga. Pode ser chamada a cada quadro. */
  manterAcesa(sim: boolean): void {
    if (sim === this.querAcesa) return;
    this.querAcesa = sim;
    if (sim) this.pedirTela();
    else this.soltarTela();
  }

  private soltarTela(): void {
    void this.trava?.release().catch(() => undefined);
    this.trava = null;
  }

  private pedirTela(): void {
    if (!this.querAcesa || this.pedindo || document.hidden || !('wakeLock' in navigator) || (this.trava && !this.trava.released)) return;
    this.pedindo = true;
    navigator.wakeLock.request('screen').then((t) => {
      this.trava = t;
      // Pausou enquanto o navegador respondia.
      if (!this.querAcesa) this.soltarTela();
    }).catch(() => undefined).finally(() => (this.pedindo = false));
  }
}
