/*
 * Service worker: guarda uma cópia inteira do jogo para abrir sem internet.
 * É JavaScript puro porque vira `sw.js` no build; `empacotar.ts` troca as duas constantes abaixo.
 *
 * Regras:
 * - Uma versão só é aceita inteira: cada arquivo é conferido pelo SHA-256 do build. Se um faltar ou
 *   vier diferente, a instalação é desfeita e a versão anterior continua valendo.
 * - Uma versão usa somente os arquivos dela: nunca se misturam duas.
 * - A versão nova espera; quem manda ela assumir é a página, e só com uma aba do jogo aberta.
 */
const VERSAO = '__VERSAO__';
/** Caminho relativo → SHA-256 em hexadecimal. */
const ARQUIVOS = __ARQUIVOS__;

const BASE = new URL('./', self.location.href);
const PREFIXO = `bairro-do-grau|${BASE.pathname}|`;
const CACHE = PREFIXO + VERSAO;
const ENDERECOS = new Map(Object.keys(ARQUIVOS).map((nome) => [new URL(nome, BASE).pathname, nome]));

/** Tipos certos mesmo que o servidor mande errado (o do .wasm permite compilar durante a leitura). */
const TIPOS = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  wasm: 'application/wasm', woff2: 'font/woff2', png: 'image/png', svg: 'image/svg+xml', jpg: 'image/jpeg', webp: 'image/webp',
  glb: 'model/gltf-binary', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav',
  json: 'application/json', webmanifest: 'application/manifest+json',
};

async function resumo(dados) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', dados));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Conteúdo conferido de um arquivo: de uma versão antiga, se for igual, ou da rede. */
async function obter(nome, antigos) {
  const url = new URL(nome, BASE).href;
  for (const cache of antigos) {
    const guardado = await cache.match(url);
    if (!guardado) continue;
    const dados = await guardado.arrayBuffer();
    if ((await resumo(dados)) === ARQUIVOS[nome]) return dados;
  }
  // Primeiro aproveita o que o navegador acabou de baixar para abrir o jogo; se for velho, busca de novo.
  let falha = '';
  for (const cache of ['default', 'reload']) {
    const resposta = await fetch(url, { cache });
    if (resposta.ok) {
      const dados = await resposta.arrayBuffer();
      if ((await resumo(dados)) === ARQUIVOS[nome]) return dados;
    }
    falha = resposta.ok ? 'conteúdo diferente do build' : `resposta ${resposta.status}`;
  }
  throw new Error(`${nome}: ${falha}`);
}

async function instalar() {
  const nomes = (await caches.keys()).filter((n) => n.startsWith(PREFIXO) && n !== CACHE);
  const antigos = await Promise.all(nomes.map((n) => caches.open(n)));
  const cache = await caches.open(CACHE);
  try {
    // Um de cada vez, para não disputar a rede nem o processador com o jogo.
    for (const nome of Object.keys(ARQUIVOS)) {
      const dados = await obter(nome, antigos);
      const tipo = TIPOS[nome.split('.').pop()] ?? 'application/octet-stream';
      // Resposta nova: sem marca de redirecionamento, que o navegador recusaria ao abrir a página.
      await cache.put(new URL(nome, BASE).href, new Response(dados, { headers: { 'Content-Type': tipo } }));
    }
  } catch (erro) {
    await caches.delete(CACHE);
    throw erro;
  }
}

async function apagarAntigos() {
  for (const nome of await caches.keys()) if (nome.startsWith(PREFIXO) && nome !== CACHE) await caches.delete(nome);
}

/** Só troca de versão se esta for a única aba do jogo: as outras ainda podem estar carregando a antiga. */
async function assumir(porta) {
  const abas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  const doJogo = abas.filter((a) => nomeDe(new URL(a.url)) === 'index.html');
  const pode = doJogo.length <= 1;
  porta?.postMessage(pode);
  if (pode) await self.skipWaiting();
}

/** Nome do arquivo na lista, ou undefined se não é do jogo. */
function nomeDe(url) {
  if (url.origin !== BASE.origin) return undefined;
  return url.pathname === BASE.pathname ? 'index.html' : ENDERECOS.get(url.pathname);
}

async function responder(nome, pedido) {
  try {
    const guardado = await (await caches.open(CACHE)).match(new URL(nome, BASE).href);
    if (guardado) return guardado;
  } catch {
    // Armazenamento indisponível: vale a rede.
  }
  return fetch(pedido);
}

self.addEventListener('install', (e) => e.waitUntil(instalar()));
self.addEventListener('activate', (e) => e.waitUntil(apagarAntigos()));
self.addEventListener('message', (e) => {
  if (e.data === 'assumir') e.waitUntil(assumir(e.ports[0]));
});
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  const nome = nomeDe(new URL(e.request.url));
  // O que não é do jogo segue direto para a rede.
  if (nome) e.respondWith(responder(nome, e.request));
});
