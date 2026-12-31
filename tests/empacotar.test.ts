import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { adiantarPagina, listarArquivos, montarServico, pacoteDe, separarWasm } from '../src/core/empacotar';

const PACOTE = new URL('../node_modules/@dimforge/rapier3d-compat/dist/', import.meta.url);

describe('build', () => {
  it('separa o WASM do Rapier instalado, com o arquivo idêntico ao embutido', () => {
    const codigo = readFileSync(new URL('rapier.mjs', PACOTE), 'utf8');
    const wasm = readFileSync(new URL('rapier_wasm3d_bg.wasm', PACOTE));
    const novo = separarWasm(codigo, wasm, '/jogo/wasm-fisica.ts');
    expect(novo).toContain('module_or_path:moduloDaFisica(urlDaFisica)');
    expect(novo!.length).toBeLessThan(300_000);
    // Arquivo diferente do embutido: não arrisca.
    expect(separarWasm(codigo, wasm.subarray(1), '/x')).toBeNull();
    expect(separarWasm('codigo sem wasm', wasm, '/x')).toBeNull();
  });

  it('põe os downloads antecipados no começo e o CSS no fim da página', () => {
    const html = adiantarPagina('<head><link rel="stylesheet" crossorigin href="./a.css"></head><body><p></p></body>', ['f.wasm', 'l.woff2', 'a.css']);
    expect(html).toMatch(/as="fetch"[^>]*href="\.\/f\.wasm"[\s\S]*as="font"[^>]*l\.woff2[\s\S]*<\/head>/);
    expect(html).toMatch(/<\/p>\s*<link rel="stylesheet"[^>]*>\s*<\/body>/);
    expect(html.match(/stylesheet/g)).toHaveLength(1);
  });

  it('lista os arquivos sem ocultos nem licenças, e a versão muda com o conteúdo', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'grau-'));
    try {
      mkdirSync(join(pasta, 'assets'));
      for (const n of ['index.html', 'assets/a.js', 'assets/.gitkeep', 'sw.js', 'LICENCAS.txt']) writeFileSync(join(pasta, n), n);
      const lista = listarArquivos(pasta);
      expect(Object.keys(lista)).toEqual(['assets/a.js', 'index.html']);
      const modelo = "const V = '__VERSAO__'; const A = __ARQUIVOS__;";
      const um = montarServico(modelo, lista);
      expect(um).not.toMatch(/__VERSAO__|__ARQUIVOS__/);
      expect(montarServico(modelo, lista)).toBe(um);
      writeFileSync(join(pasta, 'assets/a.js'), 'mudou');
      const versao = (s: string) => /V = "(\w+)"/.exec(s)?.[1];
      expect(versao(montarServico(modelo, listarArquivos(pasta)))).not.toBe(versao(um));
    } finally {
      rmSync(pasta, { recursive: true });
    }
  });

  it('acha o pacote de cada módulo', () => {
    expect(pacoteDe('/p/node_modules/@fontsource/rubik/latin-400.css')).toBe('/p/node_modules/@fontsource/rubik');
    expect(pacoteDe('/p/node_modules/three/build/three.core.js?x')).toBe('/p/node_modules/three');
    expect(pacoteDe('/p/src/main.ts')).toBeNull();
  });
});
