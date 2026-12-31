import { describe, expect, it } from 'vitest';
import { explicarFalha, faltaControle } from '../src/core/requisitos';
import { moduloDaFisica } from '../src/core/wasm-fisica';

/** O menor módulo WebAssembly válido: só a assinatura e a versão. */
const MINIMO = new Uint8Array([0x00, 0x61, 0x73, 0x6d, 1, 0, 0, 0]);
const resposta = (corpo: BodyInit, tipo: string, status = 200) => new Response(corpo, { status, headers: { 'Content-Type': tipo } });

describe('WASM da física', () => {
  it('compila com o tipo certo e com o tipo errado, em um pedido só', async () => {
    for (const tipo of ['application/wasm', 'application/octet-stream', 'text/plain']) {
      let pedidos = 0;
      const modulo = await moduloDaFisica('x.wasm', async () => (pedidos++, resposta(MINIMO, tipo)));
      expect(modulo).toBeInstanceOf(WebAssembly.Module);
      expect(pedidos).toBe(1);
    }
  });

  it('tenta de novo, sem cache, quando o arquivo chega cortado', async () => {
    const caches: (string | undefined)[] = [];
    const modulo = await moduloDaFisica('x.wasm', async (_u, o) => {
      caches.push(o?.cache);
      return resposta(caches.length === 1 ? MINIMO.subarray(0, 5) : MINIMO, 'application/wasm');
    });
    expect(modulo).toBeInstanceOf(WebAssembly.Module);
    expect(caches).toEqual([undefined, 'reload']);
  });

  it('explica quando o arquivo não existe ou veio uma página no lugar', async () => {
    await expect(moduloDaFisica('x', async () => resposta('', 'text/html', 404))).rejects.toThrow('404');
    await expect(moduloDaFisica('x', async () => resposta('<html>', 'text/html'))).rejects.toThrow('não entregou');
  });
});

describe('avisos', () => {
  it('só fala de WebGL quando ele falta', () => {
    expect(explicarFalha(new Error('x'), false).texto).toContain('WebGL 2');
    const outra = explicarFalha(new Error('sem rede'), true);
    expect(outra.texto).toContain('sem rede');
    expect(outra.texto).not.toContain('WebGL');
  });

  it('avisa do controle só em aparelho de toque sem teclado nem controle', () => {
    const base = { soToque: true, controles: 0, usouTeclado: false };
    expect(faltaControle(base)).toBe(true);
    expect(faltaControle({ ...base, soToque: false })).toBe(false);
    expect(faltaControle({ ...base, controles: 1 })).toBe(false);
    expect(faltaControle({ ...base, usouTeclado: true })).toBe(false);
  });
});
