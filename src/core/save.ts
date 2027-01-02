import {
  DESAFIOS, ESCAPES, MELHORIAS, MOTOS, NIVEL_MAXIMO, PINTURAS, RODAS, type Estatistica, type Melhoria,
} from '../config/economia';
import { RELOGIO } from '../config/clima';
import { PECAS_MOTO } from '../config/dano';
import { MISSOES } from '../config/missoes';
import { lerDano, semDano, type Dano } from '../gameplay/dano';
import { lerMultas, type Multa } from '../gameplay/radares';
import { guardaRoupaInicial, lerGuardaRoupa, type GuardaRoupa } from '../gameplay/guarda-roupa';

/** Aumente ao mudar o formato, e ensine a conversão em `CONVERSOES`. */
export const VERSAO_SAVE = 3;
const CHAVE = 'bairro-do-grau:progresso';

export interface MotoGuardada {
  pintura: string;
  roda: string;
  escape: string;
  melhorias: Record<Melhoria, number>;
  /** Amassados e peças perdidas. Save antigo começa com a moto inteira. */
  dano: Dano;
}

export interface Progresso {
  versao: number;
  dinheiro: number;
  /** Moto em uso; sempre uma das que estão na garagem. */
  moto: string;
  garagem: Record<string, MotoGuardada>;
  desafios: string[];
  /** Missões já cumpridas, na ordem. */
  missoes: string[];
  /** Tem carteira de motorista. */
  cnh: boolean;
  /** Multas de radar a pagar, da mais velha para a mais nova. Save antigo começa sem nenhuma. */
  multas: Multa[];
  /** O que ele veste e as roupas que comprou. Save antigo começa com o visual de fábrica. */
  roupas: GuardaRoupa;
  /** Hora em que ele acordou da última vez: é quando o jogo começa ao continuar. */
  acordou: number;
  estatisticas: Record<Estatistica, number>;
}

type Armario = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type Bruto = Record<string, unknown>;

export const motoNova = (pintura: string = PINTURAS[0].id): MotoGuardada => ({
  pintura, roda: RODAS[0].id, escape: ESCAPES[0].id, melhorias: { motor: 0, freio: 0, equilibrio: 0 }, dano: semDano(),
});

export const progressoInicial = (): Progresso => ({
  versao: VERSAO_SAVE,
  dinheiro: 0,
  moto: MOTOS[0].id,
  garagem: { [MOTOS[0].id]: motoNova() },
  desafios: [],
  missoes: [],
  cnh: false,
  multas: [],
  roupas: guardaRoupaInicial(),
  acordou: RELOGIO.inicio,
  estatisticas: {
    grauTempo: 0, grauPontos: 0, rlTempo: 0, emPeTempo: 0, finas: 0, entregas: 0, vendas: 0, golpes: 0, fugas: 0,
  },
});

/** Da versão N para a N+1. */
const CONVERSOES: Readonly<Record<number, (antigo: Bruto) => Bruto>> = {
  // A versão 2 trouxe a CNH: quem já jogava começa sem ela.
  1: (antigo) => ({ ...antigo, cnh: false }),
  // A versão 3 trouxe as missões.
  2: (antigo) => ({ ...antigo, missoes: [] }),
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
  p.roupas = lerGuardaRoupa(bruto['roupas']);
  if (typeof bruto['acordou'] === 'number') p.acordou = numero(bruto['acordou'], 23.99);
  p.dinheiro = Math.floor(numero(bruto['dinheiro']));
  const garagem = objeto(bruto['garagem']);
  for (const { id } of MOTOS) {
    if (!(id in garagem)) continue;
    const g = objeto(garagem[id]);
    const melhorias = objeto(g['melhorias']);
    const nova = motoNova(umDe(PINTURAS, g['pintura']));
    nova.roda = umDe(RODAS, g['roda']);
    nova.escape = umDe(ESCAPES, g['escape']);
    for (const m of Object.keys(MELHORIAS) as Melhoria[]) nova.melhorias[m] = Math.floor(numero(melhorias[m], NIVEL_MAXIMO));
    nova.dano = lerDano(g['dano'], PECAS_MOTO);
    p.garagem[id] = nova;
  }
  if (typeof bruto['moto'] === 'string' && Object.hasOwn(p.garagem, bruto['moto'])) p.moto = bruto['moto'];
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
