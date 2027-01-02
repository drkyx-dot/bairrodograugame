import { AUTOMATICO, NIVEIS_QUALIDADE, OPCOES_RITMO, type NivelQualidade, type Ritmo } from '../config/qualidade';
import { ehToque } from './aparelho';
import { AJUSTES, type Ajustes, type NomeAjuste } from '../config/opcoes';
import { FILTROS_MAPA, type FiltroMapa, type FiltrosMapa } from '../config/mapa';
import { TECLAS, type Acao, type MapaTeclas } from '../config/controles';

/** Preferências do computador (não é o progresso do jogo): apagar o progresso não mexe nelas. */
const CHAVE = 'bairro-do-grau:qualidade';
/** Nível achado pela medição automática; separado do que a pessoa escolheu. */
const CHAVE_AUTOMATICA = 'bairro-do-grau:qualidade-automatica';
const CHAVE_RITMO = 'bairro-do-grau:ritmo';
const CHAVE_AJUSTES = 'bairro-do-grau:ajustes';
const CHAVE_TECLAS = 'bairro-do-grau:teclas';
const CHAVE_TUTORIAL = 'bairro-do-grau:tutorial';
const CHAVE_INSTALAR = 'bairro-do-grau:instalar';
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

const acharNivel = (texto: unknown): NivelQualidade | undefined => NIVEIS_QUALIDADE.find((n) => n === texto);

/** A pessoa escolheu a qualidade nas opções? Se sim, nada a troca sozinho. */
export const escolheuQualidade = (armario?: Armario): boolean => acharNivel(ler(CHAVE, armario)) !== undefined;

/** Lê a qualidade escolhida. Sem escolha, usa a média no computador e a achada pela medição em celular e tablet. */
export function lerQualidade(armario?: Armario, toque = ehToque()): NivelQualidade {
  return acharNivel(ler(CHAVE, armario)) ?? (toque ? lerQualidadeAutomatica(armario).nivel : PADRAO);
}

/** `decidido`: o aparelho já experimentou um nível acima. */
export function lerQualidadeAutomatica(armario?: Armario): { nivel: NivelQualidade; decidido: boolean } {
  const { nivel, decidido } = lerObjeto(CHAVE_AUTOMATICA, armario);
  return { nivel: acharNivel(nivel) ?? AUTOMATICO.inicial, decidido: decidido === true };
}

export const guardarQualidadeAutomatica = (a: { nivel: NivelQualidade; decidido: boolean }, armario?: Armario): boolean =>
  guardar(CHAVE_AUTOMATICA, JSON.stringify({ nivel: a.nivel, decidido: a.decidido }), armario);

/** Quadros por segundo no celular. */
export const lerRitmo = (armario?: Armario): Ritmo => {
  const lido = ler(CHAVE_RITMO, armario);
  return (Object.keys(OPCOES_RITMO) as Ritmo[]).find((r) => r === lido) ?? 'normal';
};
export const guardarRitmo = (r: Ritmo, armario?: Armario): boolean => guardar(CHAVE_RITMO, r, armario);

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
  // Estas chegaram depois: se a tecla de uma já foi dada a outra ação, ela fica sem nenhuma em vez de perder as trocas antigas.
  for (const nova of ['buzina', 'agachar', 'dancar'] as const) {
    const outras = Object.entries(mapa).filter(([a]) => a !== nova).flatMap(([, c]) => c);
    if (!lidas[nova]) mapa[nova] = mapa[nova].filter((c) => !outras.includes(c));
  }
  const todas = Object.values(mapa).flat();
  return new Set(todas).size === todas.length ? mapa : TECLAS;
}

export const guardarTeclas = (mapa: MapaTeclas, armario?: Armario): boolean => guardar(CHAVE_TECLAS, JSON.stringify(mapa), armario);

export const tutorialVisto = (armario?: Armario): boolean => ler(CHAVE_TUTORIAL, armario) === 'visto';
export const guardarTutorialVisto = (armario?: Armario): boolean => guardar(CHAVE_TUTORIAL, 'visto', armario);

/** Já viu como pôr o jogo na tela de início? (navegadores sem tela cheia) */
export const instalarVisto = (armario?: Armario): boolean => ler(CHAVE_INSTALAR, armario) === 'visto';
export const guardarInstalarVisto = (armario?: Armario): boolean => guardar(CHAVE_INSTALAR, 'visto', armario);

/** O que aparece no mapa. Sem escolha guardada, tudo. */
export function lerFiltrosMapa(armario?: Armario): FiltrosMapa {
  const lidos = lerObjeto(CHAVE_MAPA, armario);
  const nomes = Object.keys(FILTROS_MAPA) as FiltroMapa[];
  return Object.fromEntries(nomes.map((n) => [n, lidos[n] !== false])) as FiltrosMapa;
}

export const guardarFiltrosMapa = (f: FiltrosMapa, armario?: Armario): boolean => guardar(CHAVE_MAPA, JSON.stringify(f), armario);
