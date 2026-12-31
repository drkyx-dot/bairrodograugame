import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { empacotar } from './src/core/empacotar.ts';

const modelos = readdirSync(new URL('./public/assets/modelos', import.meta.url)).filter((f) => f.endsWith('.glb'));

export default defineConfig({
  // Caminhos relativos: o mesmo build funciona na raiz do site ou em uma subpasta.
  base: './',
  plugins: [empacotar(fileURLToPath(new URL('.', import.meta.url)))],
  // Lista de modelos disponíveis: assim o jogo não pede arquivos que não existem.
  define: { __MODELOS__: JSON.stringify(modelos) },
  build: {
    target: 'es2022',
    // O Three.js é grande por natureza.
    chunkSizeWarningLimit: 800,
    // Navegadores com WebGL 2 que não conhecem o modulepreload só deixam de adiantar o download.
    modulePreload: { polyfill: false },
    rolldownOptions: {
      output: {
        // Bibliotecas em arquivos separados: ao atualizar o jogo, o navegador não baixa tudo de novo.
        codeSplitting: {
          groups: [
            { name: 'rapier', test: /node_modules\/@dimforge|core\/wasm-fisica/ },
            // O leitor de .glb fica à parte: só é baixado se houver modelo em public/assets/modelos.
            { name: 'three', test: /node_modules\/three\/(?!examples\/jsm\/loaders)/ },
          ],
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Folga para computadores ocupados: alguns testes simulam minutos de jogo.
    testTimeout: 20_000,
  },
});
