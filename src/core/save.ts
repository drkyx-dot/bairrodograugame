import {
  DESAFIOS, ESCAPES, MELHORIAS, MOTOS, NIVEL_MAXIMO, PINTURAS, RODAS, type Estatistica, type Melhoria,
} from '../config/economia';
import { ITENS, type ItemIlegal } from '../config/blitz';
import { deFabrica as equipamentosDeFabrica, cabeNaMoto, ENCAIXES, EQUIPAMENTOS, type Equipamentos } from '../config/equipamentos';
import { MORADIAS, type IdMoradia } from '../config/moradias';
import { FORMAS } from '../config/motos';
import { RELOGIO } from '../config/clima';
import { PECAS_MOTO } from '../config/dano';
import { MISSOES } from '../config/missoes';
import { lerDano, semDano, type Dano } from '../gameplay/dano';
import { lerMultas, type Multa } from '../gameplay/radares';
import { guardaRoupaInicial, lerGuardaRoupa, renovarVisual, type GuardaRoupa } from '../gameplay/guarda-roupa';

/** Aumente ao mudar o formato, e ensine a conversão em `CONVERSOES`. */
export const VERSAO_SAVE = 4;
const CHAVE = 'bairro-do-grau:progresso';

export interface MotoGuardada {
  pintura: string;
  roda: string;
  escape: string;
  melhorias: Record<Melhoria, number>;
  /** Retrovisor, baú, proteção... Save antigo começa com tudo de fábrica. */
  equipamentos: Equipamentos;
  /** Amassados e peças perdidas. Save antigo começa com a moto inteira. */
  dano: Dano;
}

export interface Progresso {
  versao: number;
  dinheiro: number;
  /** Moto em uso; sempre uma das que estão na garagem. */
  moto: string;
  garagem: Record<string, MotoGuardada>;
  /** Onde ele mora: é a garagem desta casa que guarda as motos. Save antigo começa na casa da vó. */
  casa: IdMoradia;
  /** As casas que ele comprou, na ordem da lista. */
  casas: IdMoradia[];
  /** Amizade com o pessoal do morro, de 0 a 100. Save antigo começa em 0. */
  amizadeMorro: number;
  /** Já ganhou a bag das entregas. */
  bag: boolean;
  desafios: string[];
  /** Missões já cumpridas, na ordem. */
  missoes: string[];
  /** Tem carteira de motorista. */
  cnh: boolean;
  /** Multas de radar a pagar, da mais velha para a mais nova. Save antigo começa sem nenhuma. */
  multas: Multa[];
  /** O que há de errado na mochila: é o que a blitz procura. */
  mochila: ItemIlegal[];
  /** Já levou o aviso da blitz por dirigir sem CNH. */
  avisoCnh: boolean;
  /** O que ele veste e as roupas que comprou. Save antigo começa com o visual de fábrica. */
  roupas: GuardaRoupa;
  /** Hora em que ele acordou da última vez: é quando o jogo começa ao continuar. */
  acordou: number;
  estatisticas: Record<Estatistica, number>;
}

type Armario = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Bruto = Record<string, unknown>;

export const motoNova = (pintura: string = PINTURAS[0].id): MotoGuardada => ({
  pintura, roda: RODAS[0].id, escape: ESCAPES[0].id, melhorias: { motor: 0, freio: 0, equilibrio: 0 }, equipamentos: equipamentosDeFabrica(), dano: semDano(),
});

/** Uma moto igual à da vitrine, com as cores de fábrica do modelo. */
export const motoDeFabrica = (id: string): MotoGuardada => {
  const cores = MOTOS.find((m) => m.id === id)?.deFabrica;
  return cores ? { ...motoNova(cores.pintura), roda: cores.roda } : motoNova();
};

export const progressoInicial = (): Progresso => ({
  versao: VERSAO_SAVE,
  dinheiro: 0,
  moto: MOTOS[0].id,
  garagem: { [MOTOS[0].id]: motoNova() },
  casa: MORADIAS[0].id,
  casas: [MORADIAS[0].id],
  amizadeMorro: 0,
  bag: false,
  desafios: [],
  missoes: [],
  cnh: false,
  multas: [],
  mochila: [],
  avisoCnh: false,
  roupas: guardaRoupaInicial(),
  acordou: RELOGIO.inicio,
  estatisticas: {
    grauTempo: 0, grauPontos: 0, rlTempo: 0, emPeTempo: 0, finas: 0, entregas: 0, vendas: 0, golpes: 0, fugas: 0,
  },
});

/** Quem já tinha a moto e nunca mexeu nas cores ganha as de fábrica dela. */
function coresDeFabrica(antiga: unknown): Bruto {
  const garagem = { ...objeto(antiga) };
  for (const { id, deFabrica } of MOTOS) {
    const g = objeto(garagem[id]);
    if (deFabrica && g['pintura'] === PINTURAS[0].id && g['roda'] === RODAS[0].id) garagem[id] = { ...g, ...deFabrica };
  }
  return garagem;
}

/** Da versão N para a N+1. */
const CONVERSOES: Readonly<Record<number, (antigo: Bruto) => Bruto>> = {
  // A versão 2 trouxe a CNH: quem já jogava começa sem ela.
  1: (antigo) => ({ ...antigo, cnh: false }),
  // A versão 3 trouxe as missões.
  2: (antigo) => ({ ...antigo, missoes: [] }),
  // A versão 4 trouxe o personagem novo e as cores de fábrica da GêS.
  3: (antigo) => ({ ...antigo, roupas: renovarVisual(antigo['roupas']), garagem: coresDeFabrica(antigo['garagem']) }),
};

const objeto = (v: unknown): Bruto => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Bruto) : {});
const numero = (v: unknown, maximo = 1e9): number =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(maximo, Math.max(0, v)) : 0;
const umDe = (lista: readonly { id: string }[], v: unknown): string =>
  lista.find((x) => x.id === v)?.id ?? lista[0]?.id ?? '';

/**
 * Transforma o texto salvo em progresso, consertando o que estiver errado.
 * Devolve null se não for possível entender ou se vier de uma versão mais nova do jogo.
 */
export function interpretar(texto: string, conversoes = CONVERSOES, versaoAtual = VERSAO_SAVE): Progresso | null {
  let bruto: Bruto;
  try {
    bruto = objeto(JSON.parse(texto));
  } catch {
    return null;
  }
  let versao = numero(bruto['versao']);
  if (versao < 1 || versao > versaoAtual) return null;
  for (; versao < versaoAtual; versao++) {
    const converter = conversoes[versao];
    if (!converter) return null;
    bruto = converter(bruto);
  }

  const p = progressoInicial();
  p.cnh = bruto['cnh'] === true;
  p.multas = lerMultas(bruto['multas']);
  const mochila: readonly unknown[] = Array.isArray(bruto['mochila']) ? bruto['mochila'] : [];
  p.mochila = (Object.keys(ITENS) as ItemIlegal[]).filter((i) => mochila.includes(i));
  p.avisoCnh = bruto['avisoCnh'] === true;
  p.roupas = lerGuardaRoupa(bruto['roupas']);
  if (typeof bruto['acordou'] === 'number') p.acordou = numero(bruto['acordou'], 23.99);
  p.dinheiro = Math.floor(numero(bruto['dinheiro']));
  const garagem = objeto(bruto['garagem']);
  for (const { id, estilo } of MOTOS) {
    if (!(id in garagem)) continue;
    const g = objeto(garagem[id]);
    const melhorias = objeto(g['melhorias']);
    const nova = motoNova(umDe(PINTURAS, g['pintura']));
    nova.roda = umDe(RODAS, g['roda']);
    nova.escape = umDe(ESCAPES, g['escape']);
    for (const m of Object.keys(MELHORIAS) as Melhoria[]) nova.melhorias[m] = Math.floor(numero(melhorias[m], NIVEL_MAXIMO));
    const equipamentos = objeto(g['equipamentos']);
    for (const e of ENCAIXES) {
      const item = umDe(EQUIPAMENTOS[e].itens, equipamentos[e]);
      if (cabeNaMoto(FORMAS[estilo], e, item)) nova.equipamentos[e] = item;
    }
    nova.dano = lerDano(g['dano'], PECAS_MOTO);
    p.garagem[id] = nova;
  }
  if (typeof bruto['moto'] === 'string' && Object.hasOwn(p.garagem, bruto['moto'])) p.moto = bruto['moto'];
  const casas: readonly unknown[] = Array.isArray(bruto['casas']) ? bruto['casas'] : [];
  p.casas = MORADIAS.filter((m, i) => i === 0 || casas.includes(m.id)).map((m) => m.id);
  p.casa = p.casas.find((id) => id === bruto['casa']) ?? p.casas[0]!;
  p.amizadeMorro = numero(bruto['amizadeMorro'], 100);
  p.bag = bruto['bag'] === true;
  const feitos = Array.isArray(bruto['desafios']) ? bruto['desafios'] : [];
  p.desafios = DESAFIOS.map((d) => d.id).filter((id) => feitos.includes(id));
  const missoes = Array.isArray(bruto['missoes']) ? bruto['missoes'] : [];
  p.missoes = MISSOES.map((m) => m.id).filter((id) => missoes.includes(id));
  const contas = objeto(bruto['estatisticas']);
  for (const k of Object.keys(p.estatisticas) as Estatistica[]) p.estatisticas[k] = numero(contas[k]);
  return p;
}

/** Lê o progresso. Se o save não puder ser lido, ele é copiado para outra chave antes de recomeçar. */
export function lerProgresso(armario?: Armario): Progresso {
  try {
    const a = armario ?? localStorage;
    const texto = a.getItem(CHAVE);
    if (texto === null) return progressoInicial();
    const lido = interpretar(texto);
    if (lido) return lido;
    a.setItem(`${CHAVE}:copia`, texto);
  } catch {
    // Navegador com armazenamento bloqueado: joga sem salvar.
  }
  return progressoInicial();
}

/** Grava. Devolve false se o navegador não deixou. */
export function gravarProgresso(p: Progresso, armario?: Armario): boolean {
  try {
    (armario ?? localStorage).setItem(CHAVE, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}
