import { NIVEIS_QUALIDADE, type NivelQualidade } from '../config/qualidade';
import { AJUSTES, type Ajustes, type NomeAjuste } from '../config/opcoes';
import { FILTROS_MAPA, type FiltroMapa, type FiltrosMapa } from '../config/mapa';
import { TECLAS, type Acao, type MapaTeclas } from '../config/controles';

/** Preferências do computador (não é o progresso do jogo): apagar o progresso não mexe nelas. */
const CHAVE = 'bairro-do-grau:qualidade';
const CHAVE_AJUSTES = 'bairro-do-grau:ajustes';
const CHAVE_TECLAS = 'bairro-do-grau:teclas';
const CHAVE_TUTORIAL = 'bairro-do-grau:tutorial';
const CHAVE_MAPA = 'bairro-do-grau:mapa';
const PADRAO: NivelQualidade = 'media';

type Armario = Pick<Storage, 'getItem' | 'setItem'>;

function ler(chave: string, armario?: Armario): string | null {
  try {
    return (armario ?? localStorage).getItem(chave);
  } catch {
    return null; // navegador com armazenamento bloqueado
  }
}

/** Devolve false se o navegador não deixou guardar. */
function guardar(chave: string, valor: string, armario?: Armario): boolean {
  try {
    (armario ?? localStorage).setItem(chave, valor);
    return true;
  } catch {
    return false;
  }
}

/** Texto guardado virado em objeto; qualquer coisa estragada vira um objeto vazio. */
function lerObjeto(chave: string, armario?: Armario): Record<string, unknown> {
  try {
    const lido: unknown = JSON.parse(ler(chave, armario) ?? '{}');
    return typeof lido === 'object' && lido !== null ? (lido as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Lê a qualidade guardada; se não houver, ou for inválida, usa a média. */
export function lerQualidade(armario?: Armario): NivelQualidade {
  const lida = ler(CHAVE, armario);
  return NIVEIS_QUALIDADE.find((n) => n === lida) ?? PADRAO;
}

export const guardarQualidade = (nivel: NivelQualidade, armario?: Armario): boolean => guardar(CHAVE, nivel, armario);

/** Volumes, câmera e afins. O que faltar ou estiver fora dos limites volta ao padrão. */
export function lerAjustes(armario?: Armario): Ajustes {
  const lidos = lerObjeto(CHAVE_AJUSTES, armario);
  const saida = {} as Ajustes;
  for (const nome of Object.keys(AJUSTES) as NomeAjuste[]) {
    const { padrao, min, max } = AJUSTES[nome];
    const v = lidos[nome];
    saida[nome] = typeof v === 'number' && v >= min && v <= max ? v : padrao;
  }
  return saida;
}

export const guardarAjustes = (a: Ajustes, armario?: Armario): boolean => guardar(CHAVE_AJUSTES, JSON.stringify(a), armario);

/** Teclas trocadas pelo jogador, por cima das de fábrica. Um mapa com tecla repetida é ignorado. */
export function lerTeclas(armario?: Armario): MapaTeclas {
  const lidas = lerObjeto(CHAVE_TECLAS, armario);
  const mapa: Record<Acao, readonly string[]> = { ...TECLAS };
  for (const acao of Object.keys(TECLAS) as Acao[]) {
    const v = lidas[acao];
    if (Array.isArray(v) && v.length > 0 && v.every((c) => typeof c === 'string')) mapa[acao] = v as string[];
  }
  const todas = Object.values(mapa).flat();
  return new Set(todas).size === todas.length ? mapa : TECLAS;
}

export const guardarTeclas = (mapa: MapaTeclas, armario?: Armario): boolean => guardar(CHAVE_TECLAS, JSON.stringify(mapa), armario);

export const tutorialVisto = (armario?: Armario): boolean => ler(CHAVE_TUTORIAL, armario) === 'visto';
export const guardarTutorialVisto = (armario?: Armario): boolean => guardar(CHAVE_TUTORIAL, 'visto', armario);

/** O que aparece no mapa. Sem escolha guardada, tudo. */
export function lerFiltrosMapa(armario?: Armario): FiltrosMapa {
  const lidos = lerObjeto(CHAVE_MAPA, armario);
  const nomes = Object.keys(FILTROS_MAPA) as FiltroMapa[];
  return Object.fromEntries(nomes.map((n) => [n, lidos[n] !== false])) as FiltrosMapa;
}

export const guardarFiltrosMapa = (f: FiltrosMapa, armario?: Armario): boolean => guardar(CHAVE_MAPA, JSON.stringify(f), armario);
