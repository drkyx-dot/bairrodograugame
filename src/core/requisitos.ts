/** O navegador consegue desenhar em 3D? */
export function temWebGL2(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return gl !== null;
  } catch {
    return false;
  }
}

export interface Explicacao {
  titulo: string;
  texto: string;
}

/** Transforma uma falha ao abrir em algo que dê para entender e resolver. */
export function explicarFalha(erro: unknown, webgl2: boolean): Explicacao {
  if (!webgl2) {
    return {
      titulo: 'Falta o 3D do navegador',
      texto:
        'O jogo precisa do WebGL 2, que está desligado ou não existe neste navegador. Ligue a aceleração de hardware ' +
        '(ou gráfica) nas configurações do navegador, atualize-o e abra o jogo de novo. Se não resolver, tente o Chrome, o Edge ou o Firefox.',
    };
  }
  const detalhe = erro instanceof Error ? erro.message : String(erro);
  return {
    titulo: 'O jogo não abriu',
    texto: `Confira a internet e tente de novo. Se continuar, atualize o navegador. Detalhe: ${detalhe}`,
  };
}

export const VIDEO_PERDIDO: Explicacao = {
  titulo: 'A placa de vídeo parou',
  texto:
    'O navegador perdeu o acesso à placa de vídeo. O jogo foi pausado e o progresso está guardado: recarregue para continuar. ' +
    'Se acontecer sempre, feche outras abas e use a qualidade baixa.',
};

/** Só toque e nenhum controle ligado: não dá para pilotar. */
export const faltaControle = (a: { soToque: boolean; controles: number; usouTeclado: boolean }): boolean =>
  a.soToque && a.controles === 0 && !a.usouTeclado;

/** Chama `avisar` agora e sempre que um teclado ou controle aparecer ou sumir. */
export function vigiarControles(avisar: (falta: boolean) => void): void {
  let usouTeclado = false;
  const conferir = (): void => {
    const soToque = matchMedia('(hover: none) and (pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches;
    const controles = navigator.getGamepads().filter((g) => g?.connected).length;
    avisar(faltaControle({ soToque, controles, usouTeclado }));
  };
  addEventListener('keydown', () => {
    if (usouTeclado) return;
    usouTeclado = true;
    conferir();
  });
  addEventListener('gamepadconnected', conferir);
  addEventListener('gamepaddisconnected', conferir);
  conferir();
}
