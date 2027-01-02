import { existsSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MUSICA_DO_GOLPE as M } from '../src/config/golpes';
import { MusicaDaVitoria } from '../src/core/musica-da-vitoria';

class Tocador {
  static ultimo: Tocador;
  currentTime = 0;
  paused = true;
  preload = '';
  private fim: () => void = () => undefined;
  constructor() { Tocador.ultimo = this; }
  addEventListener(_: string, f: () => void): void { this.fim = f; }
  play(): Promise<void> { this.paused = false; return Promise.resolve(); }
  pause(): void { this.paused = true; }
  acabar(): void { this.paused = true; this.currentTime = 195; this.fim(); }
}
const no = { gain: { value: 0, setTargetAtTime: vi.fn() }, connect: vi.fn() };
const nova = (): MusicaDaVitoria =>
  new MusicaDaVitoria({ currentTime: 0, createGain: () => no, createMediaElementSource: () => no } as unknown as AudioContext, no as unknown as AudioNode);

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('Audio', Tocador);
  vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(new Response(new Uint8Array(4)))));
  vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:x');
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('música do golpe bem-sucedido', () => {
  it('o arquivo está no jogo e começa em 0:06', () => {
    expect(existsSync(`public/assets/sons/${M.arquivo}`)).toBe(true);
    expect(M.comeca).toBe(6);
  });

  it('preparada na ligação, fica calada; toca de 0:06, repete dali e para ao fechar', async () => {
    const m = nova();
    m.preparar();
    await vi.advanceTimersByTimeAsync(1);
    m.preparar(); // segundo toque: destrava no celular e volta a esperar
    await vi.advanceTimersByTimeAsync(1);
    const a = Tocador.ultimo;
    expect(a.paused).toBe(true);
    m.tocar();
    expect([a.paused, a.currentTime]).toEqual([false, 6]);
    a.acabar();
    expect([a.paused, a.currentTime]).toEqual([false, 6]);
    m.parar();
    await vi.advanceTimersByTimeAsync(M.some * 1000 + 1);
    expect(a.paused).toBe(true);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('se a tela fecha antes de o arquivo chegar, não toca depois', async () => {
    const m = nova();
    m.tocar();
    m.parar();
    await vi.advanceTimersByTimeAsync(500);
    expect(Tocador.ultimo.paused).toBe(true);
  });

  it('a pausa do jogo segura a música no mesmo ponto', async () => {
    const m = nova();
    m.tocar();
    await vi.advanceTimersByTimeAsync(1);
    const a = Tocador.ultimo;
    a.currentTime = 20;
    m.calar();
    expect(a.paused).toBe(true);
    m.voltar();
    expect([a.paused, a.currentTime]).toEqual([false, 20]);
    m.parar();
    m.voltar();
    await vi.advanceTimersByTimeAsync(500);
    expect(a.paused).toBe(true);
  });
});
