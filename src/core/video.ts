import { VIDEO } from '../config/qualidade';

/**
 * Abrir a placa de vídeo sem desistir na primeira. Em alguns celulares ela recusa logo que a página abre (memória ainda
 * ocupada por outro aplicativo) ou cai durante o carregamento, e um instante depois funciona.
 */
type Tela = Pick<HTMLCanvasElement, 'getContext'>;

/** O navegador não entregou o 3D, mesmo insistindo. */
export class SemVideo extends Error {
  override name = 'SemVideo';
}

const dormir = (ms: number): Promise<void> => new Promise((pronto) => setTimeout(pronto, ms));

/** Pede o WebGL 2 com os mesmos ajustes do Three.js, que depois recebe de volta este mesmo contexto. */
export async function abrirVideo(tela: Tela, esperar: (ms: number) => Promise<void> = dormir): Promise<void> {
  for (const [i, espera] of VIDEO.tentativas.entries()) {
    if (espera > 0) await esperar(espera);
    // A partir da segunda vez, pede menos: sem suavização de bordas e sem exigir a placa mais forte.
    const gl = tela.getContext('webgl2', {
      alpha: true, depth: true, stencil: false, antialias: i === 0, premultipliedAlpha: true, preserveDrawingBuffer: false,
      powerPreference: i === 0 ? 'high-performance' : 'default',
    });
    if (gl && !gl.isContextLost()) return;
  }
  throw new SemVideo('O navegador recusou o WebGL 2.');
}

const CHAVE = 'bairro-do-grau:video';
type Armario = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Quantas vezes seguidas a página já se recarregou por causa do vídeo. Vale só para esta aba. */
export function recargasDoVideo(armario?: Armario): number {
  try {
    return Number((armario ?? sessionStorage).getItem(CHAVE)) || 0;
  } catch {
    return 0;
  }
}

/** Anota mais uma recarga. Devolve false se já chega, ou se não dá para contar: nunca recarrega sem fim. */
export function podeRecarregar(armario?: Armario): boolean {
  try {
    const lugar = armario ?? sessionStorage;
    const feitas = recargasDoVideo(lugar);
    if (feitas >= VIDEO.recargas) return false;
    lugar.setItem(CHAVE, String(feitas + 1));
    return recargasDoVideo(lugar) === feitas + 1;
  } catch {
    return false;
  }
}

/** O jogo abriu e ficou de pé: a próxima falha começa a contar do zero. */
export function videoFirme(armario?: Armario): void {
  try {
    (armario ?? sessionStorage).removeItem(CHAVE);
  } catch {
    // Armazenamento bloqueado: não havia o que apagar.
  }
}
