/**
 * Ferramentas do `npm run build` (usadas só pelo vite.config.ts; não entram no jogo):
 * WASM da física em arquivo separado, página que aparece na hora, service worker e licenças.
 */
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import type { Plugin } from 'vite';

const WASM_EMBUTIDO = /\w+\.toByteArray\("([A-Za-z0-9+/=]{1000,})"\)\.buffer/g;

/**
 * Troca o WASM em base64 do Rapier pela chamada que baixa o arquivo.
 * Devolve null se o pacote não estiver no formato esperado ou se o arquivo não for idêntico ao embutido.
 */
export function separarWasm(codigo: string, wasm: Uint8Array, moduloDeBusca: string): string | null {
  const achados = [...codigo.matchAll(WASM_EMBUTIDO)];
  const embutido = achados[0]?.[1];
  if (achados.length !== 1 || !embutido || !Buffer.from(embutido, 'base64').equals(wasm)) return null;
  return (
    `import { moduloDaFisica } from ${JSON.stringify(moduloDeBusca)};\n` +
    `import urlDaFisica from './rapier_wasm3d_bg.wasm?url';\n` +
    codigo.replace(achados[0]![0], () => 'moduloDaFisica(urlDaFisica)')
  );
}

/** Põe na página os avisos de download antecipado e o CSS no fim, para a tela de carregamento não esperar por ele. */
export function adiantarPagina(html: string, arquivos: readonly string[]): string {
  const estilos = html.match(/<link rel="stylesheet"[^>]*>/g) ?? [];
  let saida = html;
  for (const e of estilos) saida = saida.replace(e, '');
  const antecipar = arquivos.flatMap((a) => {
    if (a.endsWith('.wasm')) return [`<link rel="preload" as="fetch" type="application/wasm" crossorigin href="./${a}">`];
    if (a.endsWith('.woff2')) return [`<link rel="preload" as="font" type="font/woff2" crossorigin href="./${a}">`];
    return [];
  });
  const cabeca = [
    '<link rel="manifest" href="./manifest.webmanifest">',
    '<link rel="apple-touch-icon" href="./icones/apple-180.png">',
    ...antecipar,
  ];
  return saida
    .replace('</head>', () => `${cabeca.map((l) => `  ${l}\n`).join('')}</head>`)
    .replace('</body>', () => `${estilos.map((l) => `  ${l}\n`).join('')}</body>`);
}

/** Som maior que isto (bytes) não vai para a cópia offline: ninguém baixa uma música inteira sem ouvir. Ele toca pela rede. */
const MUSICA_GRANDE = 2_000_000;

/** Arquivos que o jogador precisa ter para jogar sem internet, com o SHA-256 de cada um. */
export function listarArquivos(pasta: string): Record<string, string> {
  const nomes = readdirSync(pasta, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => relative(pasta, join(f.parentPath, f.name)).split(sep).join('/'))
    // Arquivos ocultos são recusados por vários servidores, e um só que falte impede a instalação.
    .filter((n) => n !== 'sw.js' && n !== 'LICENCAS.txt' && !n.split('/').some((p) => p.startsWith('.')) && !n.endsWith('.map'))
    .filter((n) => !/\.(mp3|ogg|wav)$/.test(n) || statSync(join(pasta, n)).size < MUSICA_GRANDE)
    .sort();
  return Object.fromEntries(nomes.map((n) => [n, createHash('sha256').update(readFileSync(join(pasta, n))).digest('hex')]));
}

/** Monta o sw.js. Se qualquer arquivo ou o próprio modelo mudar, a versão muda. */
export function montarServico(modelo: string, arquivos: Record<string, string>): string {
  const lista = JSON.stringify(arquivos, null, 1);
  const versao = createHash('sha256').update(modelo).update(lista).digest('hex').slice(0, 12);
  return modelo.replace("'__VERSAO__'", () => JSON.stringify(versao)).replace('__ARQUIVOS__', () => lista);
}

/** Pasta do pacote npm a que um módulo pertence, ou null se é código do jogo. */
export function pacoteDe(id: string): string | null {
  const m = /^(.*\/node_modules\/(?:@[^/]+\/)?[^/]+)\//.exec(id.replaceAll('\\', '/'));
  return m?.[1] ?? null;
}

function textoDasLicencas(pastas: readonly string[]): string {
  const blocos = pastas.map((pasta) => {
    const { name, version, license } = JSON.parse(readFileSync(join(pasta, 'package.json'), 'utf8')) as Record<string, string>;
    const arquivo = readdirSync(pasta).find((f) => /^(licen[cs]e|copying)/i.test(f));
    if (!arquivo) throw new Error(`O pacote ${name} vai no jogo, mas não tem arquivo de licença.`);
    return `${'='.repeat(78)}\n${name} ${version} (${license})\n${'='.repeat(78)}\n\n${readFileSync(join(pasta, arquivo), 'utf8').trim()}\n`;
  });
  return `Bairro do Grau: licenças das bibliotecas e fontes distribuídas com o jogo\n\n${blocos.join('\n\n')}`;
}

export function empacotar(raiz: string): Plugin {
  let saida = resolve(raiz, 'dist');
  return {
    name: 'bairro-empacotar',
    apply: 'build',
    enforce: 'pre',
    configResolved(config) {
      saida = resolve(config.root, config.build.outDir);
    },
    transform(codigo, id) {
      if (!id.endsWith('/rapier3d-compat/dist/rapier.mjs')) return null;
      const wasm = join(dirname(id), 'rapier_wasm3d_bg.wasm');
      const novo = existsSync(wasm) ? separarWasm(codigo, readFileSync(wasm), resolve(raiz, 'src/core/wasm-fisica.ts')) : null;
      if (novo === null) this.warn('O pacote do Rapier mudou de formato: o WASM continua embutido (o jogo funciona, mas baixa mais).');
      return novo === null ? null : { code: novo, map: null };
    },
    generateBundle() {
      const pastas = new Set([...this.getModuleIds()].map(pacoteDe).filter((p) => p !== null));
      this.emitFile({ type: 'asset', fileName: 'LICENCAS.txt', source: textoDasLicencas([...pastas].sort()) });
    },
    transformIndexHtml: {
      order: 'post',
      handler: (html, { bundle }) => adiantarPagina(html, Object.keys(bundle ?? {})),
    },
    // Só aqui a pasta está completa, com os arquivos de public.
    closeBundle(erro) {
      if (erro) return;
      const modelo = readFileSync(resolve(raiz, 'src/core/servico-offline.js'), 'utf8');
      writeFileSync(join(saida, 'sw.js'), montarServico(modelo, listarArquivos(saida)));
    },
  };
}
