/**
 * Lado da página do funcionamento sem internet. O outro lado é `servico-offline.js`.
 * Tudo aqui é um extra: se algo falhar, o jogo continua abrindo pela rede.
 */
const PREFIXO = 'bairro-do-grau|';

const disponivel = (): boolean => import.meta.env.PROD && isSecureContext && 'serviceWorker' in navigator;
const ficha = (): Promise<ServiceWorkerRegistration | undefined> => navigator.serviceWorker.getRegistration('./');

/** Pede para a versão nova assumir. Devolve false se há outra aba com o jogo aberto. */
function assumir(nova: ServiceWorker): Promise<boolean> {
  return new Promise((responder) => {
    const canal = new MessageChannel();
    canal.port1.onmessage = (e: MessageEvent<unknown>) => responder(e.data === true);
    nova.postMessage('assumir', [canal.port2]);
  });
}

/** Troca para a versão que estiver esperando e recarrega, se `podeRecarregar` ainda deixar na hora. */
async function trocar(registro: ServiceWorkerRegistration, podeRecarregar: () => boolean): Promise<boolean> {
  if (!registro.waiting) return false;
  navigator.serviceWorker.addEventListener('controllerchange', () => podeRecarregar() && location.reload(), { once: true });
  return assumir(registro.waiting);
}

/** Ao abrir: se uma versão nova já foi baixada antes, usa ela em vez da antiga. */
export async function usarVersaoPendente(podeRecarregar: () => boolean): Promise<void> {
  if (!disponivel()) return;
  try {
    const registro = await ficha();
    if (registro) await trocar(registro, podeRecarregar);
  } catch (erro) {
    console.warn('Não foi possível trocar de versão agora.', erro);
  }
}

/**
 * Depois que o jogo abriu: guarda uma cópia para jogar sem internet e procura versão nova.
 * `aoTerNova` recebe a função que atualiza; ela devolve false se outra aba do jogo impede.
 */
export async function guardarParaOffline(aoTerNova: (atualizar: () => Promise<boolean>) => void): Promise<void> {
  if (!disponivel()) return;
  try {
    const registro = await navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' });
    const avisar = (): void => aoTerNova(() => trocar(registro, () => true));
    const acompanhar = (novo: ServiceWorker | null): void => {
      novo?.addEventListener('statechange', () => {
        // Sem versão ativa, é a primeira instalação: não há o que atualizar.
        if (novo.state === 'installed' && registro.active) avisar();
      });
    };
    if (registro.waiting && registro.active) avisar();
    acompanhar(registro.installing);
    registro.addEventListener('updatefound', () => acompanhar(registro.installing));
  } catch (erro) {
    console.warn('O jogo não ficou disponível sem internet.', erro);
  }
}

/** Joga fora a cópia guardada (não o progresso) e recarrega. Sem internet, só recarrega. */
export async function repararERecarregar(): Promise<void> {
  try {
    if (navigator.onLine && disponivel()) {
      const registro = await ficha();
      const caminho = registro ? new URL(registro.scope).pathname : null;
      await registro?.unregister();
      for (const nome of await caches.keys()) if (nome.startsWith(`${PREFIXO}${caminho ?? ''}|`)) await caches.delete(nome);
    }
  } catch (erro) {
    console.warn('A cópia guardada não pôde ser apagada.', erro);
  }
  location.reload();
}
