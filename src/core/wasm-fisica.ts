/** Todo arquivo WebAssembly começa com estes bytes ("\0asm"). */
const ASSINATURA = [0x00, 0x61, 0x73, 0x6d];

type Buscar = (url: string, opcoes?: RequestInit) => Promise<Response>;

async function compilarInteiro(resposta: Response): Promise<WebAssembly.Module> {
  const dados = await resposta.arrayBuffer();
  const inicio = new Uint8Array(dados, 0, Math.min(4, dados.byteLength));
  if (!ASSINATURA.every((b, i) => inicio[i] === b)) throw new Error('o servidor não entregou o arquivo da física (.wasm)');
  return WebAssembly.compile(dados);
}

/**
 * Baixa e compila a física. Só entra em cena no build final: `empacotar.ts` troca o WASM embutido
 * no pacote do Rapier por esta chamada. Nos testes e no `npm run dev` vale o pacote original.
 *
 * Com o tipo certo, o navegador compila enquanto baixa. Se o servidor mandar outro tipo MIME,
 * ou se a compilação durante o download falhar, baixa inteiro e compila depois.
 */
export async function moduloDaFisica(url: string, buscar: Buscar = (u, o) => fetch(u, o)): Promise<WebAssembly.Module> {
  const pedir = async (opcoes?: RequestInit): Promise<Response> => {
    const resposta = await buscar(url, opcoes);
    if (!resposta.ok) throw new Error(`não foi possível baixar a física (${resposta.status})`);
    return resposta;
  };
  const resposta = await pedir();
  const tipoCerto = resposta.headers.get('content-type')?.toLowerCase() === 'application/wasm';
  if (!tipoCerto || typeof WebAssembly.compileStreaming !== 'function') return compilarInteiro(resposta);
  try {
    return await WebAssembly.compileStreaming(resposta);
  } catch {
    // Download cortado ou cópia estragada: pede de novo, sem usar o cache.
    return compilarInteiro(await pedir({ cache: 'reload' }));
  }
}
