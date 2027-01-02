import { GOLPE as G, IMPREVISTOS, type Fala, type Historia, type TipoReacao } from '../config/golpes';

export type ResultadoGolpe =
  /** `valor` já inclui o bônus do golpe perfeito. */
  | { tipo: 'sucesso'; valor: number; perfeito: boolean }
  | { tipo: 'desligou' }
  | { tipo: 'denuncia'; nome: string };

export interface Opcao {
  texto: string;
  certa: boolean;
}

/** Uma fala pronta para mostrar. O texto ainda traz as palavras-chave entre asteriscos. */
export interface FalaPronta {
  texto: string;
  opcoes: readonly Opcao[];
}

type Sorteio = () => number;

const pegar = <T>(sorteio: Sorteio, itens: readonly T[]): T => {
  const item = itens[Math.floor(sorteio() * itens.length)];
  if (item === undefined) throw new Error('Lista vazia no sorteio.');
  return item;
};

export function embaralhar<T>(sorteio: Sorteio, itens: readonly T[]): T[] {
  const saida = [...itens];
  for (let i = saida.length - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1));
    [saida[i], saida[j]] = [saida[j] as T, saida[i] as T];
  }
  return saida;
}

/** Separa o texto em pedaços, marcando as palavras-chave. */
export const separarChaves = (texto: string): { texto: string; chave: boolean }[] =>
  texto
    .split('*')
    .map((t, i) => ({ texto: t, chave: i % 2 === 1 }))
    .filter((p) => p.texto !== '');

/** Valores desta ligação: para cada lista, a ordem sorteada. O primeiro é o verdadeiro. */
export type Valores = Readonly<Record<string, readonly string[]>>;

export const sortearValores = (h: Historia, sorteio: Sorteio): Valores =>
  Object.fromEntries(Object.entries(h.sorteios).map(([chave, lista]) => [chave, embaralhar(sorteio, lista)]));

/** Troca `{nome}` pelo valor da ligação e `{nome~2}` por outro da lista. */
export const preencher = (texto: string, valores: Valores): string =>
  texto.replace(/\{([\w-]+)(?:~(\d))?\}/g, (_, chave: string, outro?: string) => {
    const valor = valores[chave]?.[Number(outro ?? 0)];
    if (valor === undefined) throw new Error(`Valor desconhecido no texto: ${chave}~${outro ?? 0}`);
    return valor;
  });

export function prepararFala(fala: Fala, valores: Valores, sorteio: Sorteio): FalaPronta {
  const opcoes = [
    { texto: preencher(fala.certa, valores), certa: true },
    ...fala.erradas.map((e) => ({ texto: preencher(e, valores), certa: false })),
  ];
  return { texto: preencher(fala.texto, valores), opcoes: embaralhar(sorteio, opcoes) };
}

/** As perguntas da ligação, com os imprevistos entre a segunda e a penúltima. */
function roteiro(h: Historia, sorteio: Sorteio): Fala[] {
  const falas = h.etapas.map((variacoes) => pegar(sorteio, variacoes));
  for (const extra of embaralhar(sorteio, IMPREVISTOS).slice(0, G.imprevistos[h.dificuldade])) {
    falas.splice(1 + Math.floor(sorteio() * (falas.length - 1)), 0, extra);
  }
  return falas;
}

/** Uma ligação do começo ao fim, sem interface. */
export class Ligacao {
  /** De 0 a 100. Desconfiança cheia encerra com denúncia. */
  confianca = 0;
  desconfianca = 0;
  etapa = 0;
  fase: 'fala' | 'reacao' | 'fim' = 'fala';
  /** Respostas erradas ou que passaram do tempo. */
  tropecos = 0;
  /** O que você disse por último e a reação da pessoa. */
  minhaFala: string;
  reacao = '';
  reagindoA: TipoReacao = 'boa';
  resultado: ResultadoGolpe | null = null;
  /** Tempo que resta para responder (s). */
  restante: number;
  readonly tempo: number;

  private readonly falas: readonly FalaPronta[];
  private pausa = 0;
  private repetir = false;

  constructor(
    readonly historia: Historia,
    private readonly sorteio: Sorteio,
  ) {
    const valores = sortearValores(historia, sorteio);
    this.falas = roteiro(historia, sorteio).map((fala) => prepararFala(fala, valores, sorteio));
    this.minhaFala = preencher(historia.abertura, valores);
    this.tempo = this.restante = G.tempo[historia.dificuldade];
  }

  get total(): number {
    return this.falas.length;
  }

  get fala(): FalaPronta {
    const fala = this.falas[Math.min(this.etapa, this.falas.length - 1)];
    if (!fala) throw new Error('História sem falas.');
    return fala;
  }

  /** Escolhe uma das 4 respostas. Devolve se era a certa, ou null se não era hora de responder. */
  responder(indice: number): boolean | null {
    const opcao = this.fala.opcoes[indice];
    if (this.fase !== 'fala' || !opcao) return null;
    this.minhaFala = opcao.texto;
    if (opcao.certa) {
      const rapidez = Math.min(1, this.restante / this.tempo / (1 - G.fracaoRapida));
      this.confianca += (100 / this.total) * (G.confiancaLenta + (1 - G.confiancaLenta) * rapidez);
      this.confianca = Math.min(100, this.confianca);
      this.desconfianca = Math.max(0, this.desconfianca - G.acalma);
    } else {
      this.tropecos++;
      this.desconfianca += G.errada[this.historia.dificuldade];
    }
    this.reagir(opcao.certa ? 'boa' : 'ruim');
    return opcao.certa;
  }

  atualizar(dt: number): void {
    if (this.fase === 'fala') {
      this.restante = Math.max(0, this.restante - dt);
      if (this.restante > 0) return;
      this.tropecos++;
      this.desconfianca += G.demora;
      this.repetir = true;
      this.reagir('demora');
    } else if (this.fase === 'reacao' && (this.pausa -= dt) <= 0) {
      this.continuar();
    }
  }

  desligar(): void {
    if (this.fase !== 'fim') this.encerrar({ tipo: 'desligou' });
  }

  private reagir(tipo: TipoReacao): void {
    this.desconfianca = Math.min(100, this.desconfianca);
    this.reacao = pegar(this.sorteio, this.historia.reacoes[tipo]);
    this.reagindoA = tipo;
    this.fase = 'reacao';
    this.pausa = G.reacao;
  }

  private continuar(): void {
    if (this.desconfianca >= 100) {
      this.encerrar({ tipo: 'denuncia', nome: this.historia.vitima.nome });
      return;
    }
    // Quem demorou ouve a mesma pergunta de novo.
    if (!this.repetir) this.etapa++;
    this.repetir = false;
    if (this.etapa >= this.total) {
      const [minimo, maximo] = this.historia.premio;
      const perfeito = this.tropecos === 0;
      const valor = Math.round((minimo + ((maximo - minimo) * this.confianca) / 100) / G.arredonda) * G.arredonda;
      this.encerrar({ tipo: 'sucesso', valor: valor + (perfeito ? G.bonusPerfeito : 0), perfeito });
      return;
    }
    this.restante = this.tempo;
    this.fase = 'fala';
  }

  private encerrar(resultado: ResultadoGolpe): void {
    this.resultado = resultado;
    this.fase = 'fim';
  }
}
