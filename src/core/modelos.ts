import type { Object3D } from 'three';

/** Baixa um arquivo avisando o progresso (0 a 1). */
async function baixar(url: string, aoProgredir: (fracao: number) => void): Promise<ArrayBuffer> {
  const resposta = await fetch(url);
  if (!resposta.ok || !resposta.body) throw new Error(`Não foi possível baixar ${url} (${resposta.status}).`);
  const total = Number(resposta.headers.get('content-length')) || 0;
  const pedacos: BlobPart[] = [];
  let recebido = 0;
  const leitor = resposta.body.getReader();
  for (let p = await leitor.read(); !p.done; p = await leitor.read()) {
    pedacos.push(p.value);
    recebido += p.value.length;
    if (total) aoProgredir(Math.min(1, recebido / total));
  }
  aoProgredir(1);
  return new Blob(pedacos).arrayBuffer();
}

/**
 * Carrega `public/assets/modelos/<nome>.glb`. Devolve null se o arquivo não existe
 * ou está estragado; nesse caso o jogo usa o modelo feito por código.
 */
export async function carregarModelo(nome: string, aoProgredir: (fracao: number) => void): Promise<Object3D | null> {
  if (!__MODELOS__.includes(`${nome}.glb`)) return null;
  try {
    const [dados, { GLTFLoader }] = await Promise.all([
      baixar(`${import.meta.env.BASE_URL}assets/modelos/${nome}.glb`, aoProgredir),
      import('three/addons/loaders/GLTFLoader.js'),
    ]);
    return (await new GLTFLoader().parseAsync(dados, '')).scene;
  } catch (erro) {
    console.warn(`Modelo ${nome}.glb ignorado; usando o provisório.`, erro);
    return null;
  }
}
