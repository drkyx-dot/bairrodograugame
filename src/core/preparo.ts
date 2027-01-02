import { respirar } from './loop';

/** Quanto montar de uma vez antes de deixar a tela de carregamento andar (ms). */
const FATIA = 24;

/** Faz um trabalho dividido em pedaços sem congelar a tela de carregamento. */
export async function emFatias(...trabalhos: Iterable<unknown>[]): Promise<void> {
  let inicio = performance.now();
  for (const t of trabalhos) {
    for (const _ of t) {
      if (performance.now() - inicio < FATIA) continue;
      await respirar();
      inicio = performance.now();
    }
  }
}
