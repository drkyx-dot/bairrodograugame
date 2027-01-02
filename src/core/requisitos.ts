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
        'O navegador não liberou a placa de vídeo (WebGL 2). Feche outros aplicativos e abas e tente de novo. Se continuar, ' +
        'atualize o navegador e ligue a aceleração de hardware (ou gráfica) nas configurações dele, ou tente o Chrome, o Edge ou o Firefox.',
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
    'Se acontecer sempre, feche outras abas e use a qualidade muito baixa.',
};
