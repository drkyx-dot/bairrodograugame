import { createHash, webcrypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { montarServico } from '../src/core/empacotar';

const MODELO = readFileSync(new URL('../src/core/servico-offline.js', import.meta.url), 'utf8');
const sha = (t: string) => createHash('sha256').update(t).digest('hex');
type Site = Record<string, string>;

/** Navegador de mentira: caches em memória e uma "hospedagem" que é só uma lista de textos. */
function navegador(base = 'https://site.test/jogo/') {
  const guardados = new Map<string, Map<string, Response>>();
  const abrir = (n: string) => {
    if (!guardados.has(n)) guardados.set(n, new Map());
    const m = guardados.get(n)!;
    return {
      match: async (u: string) => m.get(u)?.clone(),
      put: async (u: string, r: Response) => void m.set(u, r),
    };
  };
  const caches = {
    keys: async () => [...guardados.keys()], open: async (n: string) => abrir(n), delete: async (n: string) => guardados.delete(n),
  };
  const rede = { site: {} as Site, pedidos: [] as string[], abas: [base] };
  const buscar = async (alvo: string | { url: string }) => {
    const url = typeof alvo === 'string' ? alvo : alvo.url;
    const nome = url.slice(base.length) || 'index.html';
    rede.pedidos.push(nome);
    return nome in rede.site ? new Response(rede.site[nome]) : new Response('', { status: 404 });
  };
  const instalar = (arquivos: Site) => {
    const ouvintes: Record<string, (e: unknown) => void> = {};
    const estado = { pulou: false };
    const eu = {
      location: { href: `${base}sw.js` },
      clients: { matchAll: async () => rede.abas.map((url) => ({ url })) },
      skipWaiting: async () => void (estado.pulou = true),
      addEventListener: (nome: string, f: (e: unknown) => void) => (ouvintes[nome] = f),
    };
    const codigo = montarServico(MODELO, Object.fromEntries(Object.entries(arquivos).map(([n, t]) => [n, sha(t)])));
    new Function('self', 'caches', 'fetch', 'crypto', codigo)(eu, caches, buscar, webcrypto);
    const disparar = async (nome: string, extra: object = {}) => {
      let espera: Promise<unknown> | undefined;
      ouvintes[nome]!({ waitUntil: (p: Promise<unknown>) => (espera = p), respondWith: (p: Promise<unknown>) => (espera = p), ...extra });
      return espera;
    };
    const pedir = async (caminho: string, method = 'GET') => {
      const r = (await disparar('fetch', { request: { method, url: new URL(caminho, base).href } })) as Response | undefined;
      return r && { texto: await r.text(), tipo: r.headers.get('content-type') };
    };
    return { disparar, pedir, estado };
  };
  return { guardados, rede, instalar };
}

const V1: Site = { 'index.html': 'pagina 1', 'assets/a-1.js': 'codigo 1', 'assets/f.wasm': 'fisica' };
const V2: Site = { 'index.html': 'pagina 2', 'assets/a-2.js': 'codigo 2', 'assets/f.wasm': 'fisica' };

describe('service worker', () => {
  it('guarda tudo e responde sem rede, com o tipo certo, em subpasta', async () => {
    const n = navegador();
    n.rede.site = V1;
    const sw = n.instalar(V1);
    await sw.disparar('install');
    n.rede.site = {};
    expect((await sw.pedir('./?pista'))?.texto).toBe('pagina 1');
    expect((await sw.pedir('index.html'))?.texto).toBe('pagina 1');
    expect(await sw.pedir('assets/f.wasm')).toEqual({ texto: 'fisica', tipo: 'application/wasm' });
    // O que não é do jogo não passa por aqui.
    expect(await sw.pedir('/outro/')).toBeUndefined();
    expect(await sw.pedir('https://fora.test/jogo/index.html')).toBeUndefined();
    expect(await sw.pedir('index.html', 'POST')).toBeUndefined();
  });

  it('recusa versão incompleta ou misturada e deixa a antiga inteira', async () => {
    const n = navegador();
    n.rede.site = V1;
    const antigo = n.instalar(V1);
    await antigo.disparar('install');
    // Publicação pela metade: o sw.js é novo, mas a página ainda é a antiga.
    n.rede.site = { ...V2, 'index.html': 'pagina 1' };
    await expect(n.instalar(V2).disparar('install')).rejects.toThrow('conteúdo diferente');
    n.rede.site = { 'index.html': 'pagina 2' };
    await expect(n.instalar(V2).disparar('install')).rejects.toThrow('404');
    expect(n.guardados.size).toBe(1);
    expect((await antigo.pedir('./'))?.texto).toBe('pagina 1');
  });

  it('atualiza baixando só o que mudou, e só apaga a antiga ao assumir', async () => {
    const n = navegador();
    n.rede.site = V1;
    const antigo = n.instalar(V1);
    await antigo.disparar('install');
    n.rede.site = V2;
    n.rede.pedidos.length = 0;
    const novo = n.instalar(V2);
    await novo.disparar('install');
    expect(n.rede.pedidos.sort()).toEqual(['assets/a-2.js', 'index.html']);
    expect((await antigo.pedir('assets/a-1.js'))?.texto).toBe('codigo 1');
    n.guardados.set('cache-de-outro-site', new Map());
    n.guardados.set('bairro-do-grau|/outra/|abc', new Map());
    await novo.disparar('activate');
    expect(n.guardados.size).toBe(3);
    expect((await novo.pedir('./'))?.texto).toBe('pagina 2');
  });

  it('só assume com uma aba do jogo aberta', async () => {
    const n = navegador();
    n.rede.site = V1;
    const sw = n.instalar(V1);
    const respostas: boolean[] = [];
    const pedir = () => sw.disparar('message', { data: 'assumir', ports: [{ postMessage: (v: boolean) => respostas.push(v) }] });
    n.rede.abas = ['https://site.test/jogo/', 'https://site.test/jogo/index.html?pista'];
    await pedir();
    expect(sw.estado.pulou).toBe(false);
    n.rede.abas = ['https://site.test/jogo/', 'https://site.test/outra/'];
    await pedir();
    expect(respostas).toEqual([false, true]);
    expect(sw.estado.pulou).toBe(true);
  });
});
