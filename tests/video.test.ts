import { describe, expect, it } from 'vitest';
import { VIDEO } from '../src/config/qualidade';
import { abrirVideo, podeRecarregar, recargasDoVideo, SemVideo, videoFirme } from '../src/core/video';

/** Tela que recusa o 3D nas primeiras `recusas` vezes. */
function telaTeimosa(recusas: number) {
  const pedidos: WebGLContextAttributes[] = [];
  const getContext = (_tipo: string, a: WebGLContextAttributes) => {
    pedidos.push(a);
    return pedidos.length > recusas ? { isContextLost: () => false } : null;
  };
  return { pedidos, tela: { getContext } as unknown as HTMLCanvasElement };
}
const armario = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};

describe('abrir a placa de vídeo', () => {
  it('abre na primeira, sem esperar, quando o aparelho deixa', async () => {
    const { tela, pedidos } = telaTeimosa(0);
    const esperas: number[] = [];
    await abrirVideo(tela, async (ms) => void esperas.push(ms));
    expect(pedidos).toHaveLength(1);
    expect(pedidos[0]!.antialias).toBe(true);
    expect(esperas).toEqual([]);
  });

  it('insiste com um pedido mais leve quando o celular recusa', async () => {
    const { tela, pedidos } = telaTeimosa(2);
    await abrirVideo(tela, async () => undefined);
    expect(pedidos).toHaveLength(3);
    expect(pedidos[2]).toMatchObject({ antialias: false, powerPreference: 'default' });
  });

  it('desiste com um erro próprio depois de todas as tentativas', async () => {
    const { tela, pedidos } = telaTeimosa(99);
    await expect(abrirVideo(tela, async () => undefined)).rejects.toBeInstanceOf(SemVideo);
    expect(pedidos).toHaveLength(VIDEO.tentativas.length);
  });

  it('no celular, continua insistindo com calma e avisa a pessoa', async () => {
    const { tela, pedidos } = telaTeimosa(VIDEO.tentativas.length + 8);
    const esperas: number[] = [];
    let avisos = 0;
    await abrirVideo(tela, async (ms) => void esperas.push(ms), VIDEO.insistir.depoisDeCair, () => avisos++);
    expect(pedidos).toHaveLength(VIDEO.tentativas.length + 9);
    expect(avisos).toBe(1);
    expect(esperas.at(-1)).toBe(VIDEO.insistir.cada);
    // Depois de uma queda, espera mais que o bloqueio de dois minutos do navegador.
    expect(VIDEO.insistir.cada * VIDEO.insistir.depoisDeCair).toBeGreaterThan(120_000);
  });

  it('contexto entregue já perdido não serve: pede para recarregar', async () => {
    const tela = { getContext: () => ({ isContextLost: () => true }) } as unknown as HTMLCanvasElement;
    await expect(abrirVideo(tela, async () => undefined, 9)).rejects.toMatchObject({ caiu: true });
  });

  it('recarrega só o número combinado de vezes, e volta a contar depois de firmar', () => {
    const a = armario();
    for (let i = 0; i < VIDEO.recargas; i++) expect(podeRecarregar(a)).toBe(true);
    expect(podeRecarregar(a)).toBe(false);
    videoFirme(a);
    expect(recargasDoVideo(a)).toBe(0);
    expect(podeRecarregar(a)).toBe(true);
  });

  it('sem onde anotar, nunca recarrega: viraria um ciclo sem fim', () => {
    const mudo = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
    const bloqueado = { ...mudo, setItem: () => { throw new Error('bloqueado'); } };
    expect(podeRecarregar(mudo)).toBe(false);
    expect(podeRecarregar(bloqueado)).toBe(false);
  });
});
