import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TECLAS } from '../src/config/controles';
import { PERSONAGENS } from '../src/config/missoes';
import { Entrada } from '../src/core/entrada';
import { trocarTecla, usarTeclas } from '../src/core/teclas';

/** Página de mentira: guarda quem escuta cada evento e o que foi escrito em cada elemento. */
function criarPagina() {
  const ouvintes = new Map<string, ((e: unknown) => void)[]>();
  const escutar = (tipo: string, f: (e: unknown) => void): void => void ouvintes.set(tipo, [...(ouvintes.get(tipo) ?? []), f]);
  const elemento = (): Record<string, unknown> => {
    const partes = new Map<string, unknown>();
    return {
      style: {}, dataset: {}, classList: { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() }, textContent: '', hidden: false,
      setAttribute: vi.fn(), addEventListener: vi.fn(), append: vi.fn(), replaceChildren: vi.fn(), focus: vi.fn(),
      insertBefore: vi.fn(), querySelectorAll: () => [],
      querySelector: (s: string) => partes.get(s) ?? partes.set(s, elemento()).get(s),
    };
  };
  const criados: Record<string, unknown>[] = [];
  vi.stubGlobal('addEventListener', escutar);
  vi.stubGlobal('window', { addEventListener: escutar, removeEventListener: vi.fn() });
  vi.stubGlobal('document', {
    addEventListener: escutar, activeElement: null, pointerLockElement: null,
    createElement: () => {
      criados.push(elemento());
      return criados.at(-1);
    },
  });
  vi.stubGlobal('HTMLElement', class {});
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  const teclar = (code: string, target: unknown = null) => {
    const e = { code, target, repeat: false, preventDefault: vi.fn(), stopPropagation: vi.fn() };
    for (const f of ouvintes.get('keydown') ?? []) f(e);
    return e;
  };
  return { criados, elemento, teclar };
}

let pagina: ReturnType<typeof criarPagina>;
beforeEach(() => {
  pagina = criarPagina();
});
afterEach(() => {
  vi.unstubAllGlobals();
  usarTeclas(TECLAS);
});

describe('teclado nas janelas do jogo', () => {
  const botao = { closest: (s: string) => (s.includes('button') ? {} : null) };
  const tela = { closest: () => null };

  it('Enter e Espaço continuam apertando o botão em foco no celular, na oficina e no boletim', () => {
    const entrada = new Entrada({ addEventListener: vi.fn() } as unknown as HTMLCanvasElement);
    entrada.ativa = true;
    for (const codigo of ['Enter', 'Space', 'ArrowDown']) {
      expect(pagina.teclar(codigo, botao).preventDefault).not.toHaveBeenCalled();
      expect(pagina.teclar(codigo, tela).preventDefault).toHaveBeenCalled();
    }
  });

  it('esquecer os apertos não solta a tecla que está sendo segurada', () => {
    const entrada = new Entrada({ addEventListener: vi.fn() } as unknown as HTMLCanvasElement);
    pagina.teclar('KeyW', tela);
    pagina.teclar('KeyF', tela);
    entrada.esquecerApertos();
    expect(entrada.consumir('entrar')).toBe(false);
    expect(entrada.segurando('frente')).toBe(true);
  });
});

describe('diálogo', () => {
  const montar = async () => {
    const { DialogoUI } = await import('../src/ui/dialogo');
    const dialogo = new DialogoUI(pagina.elemento() as unknown as HTMLElement, () => true);
    const terminou = vi.fn();
    // Cada fala ignora apertos logo que aparece: o relógio anda sozinho a cada consulta.
    let agora = 0;
    vi.stubGlobal('performance', { now: () => (agora += 1000) });
    const abrir = (): void => dialogo.abrir(PERSONAGENS.neide, ['Uma fala.'], terminou);
    return { abrir, terminou, dica: () => pagina.criados[3]!['textContent'] };
  };

  it('usa e mostra a tecla que o jogador escolheu', async () => {
    const d = await montar();
    usarTeclas(trocarTecla(TECLAS, 'entrar', 'KeyG')!);
    d.abrir();
    expect(d.dica()).toBe('G ou clique: continuar');
    pagina.teclar('KeyF');
    expect(d.terminou).not.toHaveBeenCalled();
    pagina.teclar('KeyG');
    expect(d.terminou).toHaveBeenCalledTimes(1);
  });

  it('Espaço passa a fala, menos quando é a tecla de pausar', async () => {
    const d = await montar();
    usarTeclas(trocarTecla(TECLAS, 'pausa', 'Space')!);
    d.abrir();
    pagina.teclar('Space');
    expect(d.terminou).not.toHaveBeenCalled();
    usarTeclas(TECLAS);
    pagina.teclar('Space');
    expect(d.terminou).toHaveBeenCalledTimes(1);
  });
});

it('telefone: resultado na tela conta como terminado e é entregue ao fechar', async () => {
  const { TelefoneUI } = await import('../src/ui/telefone');
  const raiz = (): Record<string, unknown> => pagina.criados[0]!;
  const tel = new TelefoneUI(pagina.elemento() as unknown as HTMLElement);
  const avisar = vi.fn();
  tel.abrir(0, avisar);
  expect(tel.terminada).toBe(false);
  const { ligacao } = tel as unknown as { ligacao: { resultado: unknown; fase: string } };
  (tel as unknown as { comecar(): void }).comecar();
  Object.assign(ligacao, { resultado: { tipo: 'sucesso', valor: 12500 }, fase: 'fim' });
  tel.atualizar(0.1);
  expect(tel.terminada).toBe(true);
  const valor = (raiz()['querySelector'] as (s: string) => { textContent: string })('[data-t="fim-valor"]');
  expect(valor.textContent).toBe('+ R$ 12.500');
  tel.fechar();
  expect(avisar).toHaveBeenCalledWith({ tipo: 'sucesso', valor: 12500 });
  expect(tel.terminada).toBe(false);
});
