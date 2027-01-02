import type { PersonagemMissao } from './missoes';

/** Blitz: policiais a pé param quem passa em alguns pontos do bairro. Metros, segundos, m/s. */
export const BLITZ = {
  /** Meios de quarteirão onde ela pode estar: rua ao longo de Z ('z') ou de X ('x'), número da rua e do quarteirão. */
  lugares: [
    { eixo: 'z', rua: 2, quarteirao: 4 }, { eixo: 'x', rua: 5, quarteirao: 4 }, { eixo: 'z', rua: 6, quarteirao: 1 },
    { eixo: 'x', rua: 2, quarteirao: 3 }, { eixo: 'z', rua: 6, quarteirao: 5 }, { eixo: 'x', rua: 3, quarteirao: 0 },
  ],
  /** Quantas ao mesmo tempo, e de quanto em quanto tempo cada uma muda de lugar (só longe do jogador). */
  quantas: 2,
  muda: 300,
  /** Só é montada com o jogador a menos disto, e desmontada além de `some`. */
  monta: 170,
  some: 210,
  /** A esta distância mandam parar; parado a menos de `zona`, começa a revista; passou `fuga` do meio, fugiu. */
  manda: 46,
  zona: 11,
  fuga: 13,
  /** Abaixo desta velocidade vale como parado. */
  parado: 0.8,
  /** Depois de liberar alguém, não para a mesma pessoa de novo por este tempo. */
  descanso: 90,
  /** O policial vem andando até a janela: velocidade, e quanto espera no máximo. */
  anda: 1.9,
  chega: 5,
  /** Quantas estrelas vale passar direto. */
  estrelas: 3,
  /** Com esta quantidade de itens ilegais na mochila, em vez de multa vai preso. */
  itensParaPrender: 2,
  multas: { semCapacete: 130, porItem: 400 },
  /** Para tirar a própria moto do pátio, quando ela é apreendida. */
  patio: 250,
} as const;

/** O que dá problema na revista. Some quando é tomado, guardado em casa ou jogado fora pelo celular. */
export type ItemIlegal = 'mixa' | 'peca';
export const ITENS: Readonly<Record<ItemIlegal, { nome: string; serve: string; pergunta: string; resposta: string }>> = {
  mixa: {
    nome: 'Chave mixa', serve: 'Deixa a fechadura mais fácil',
    pergunta: 'E essa chave torta aqui, abre o quê?', resposta: 'Abre... conversa, chefe.',
  },
  peca: {
    nome: 'Peça sem nota', serve: 'O desmanche paga a mais por ela',
    pergunta: 'Esse carburador na mochila tem nota fiscal?', resposta: 'Tem valor sentimental.',
  },
};
/** Chance de o desmanche deixar uma peça sem nota com ele depois de uma venda, e quanto paga por ela na próxima. */
export const PECA_SEM_NOTA = { chance: 0.35, valor: 220 } as const;

const policial = (nome: string, cor: string): PersonagemMissao => ({ nome, quem: 'Blitz do bairro', cor, roupa: {} });
export const POLICIAIS_DA_BLITZ = [policial('Guarda Pimenta', '#1b2f66'), policial('Guarda Bigode', '#14506a')] as const;

/** Falas da revista. As que começam com ">" são do jogador. */
export const FALAS_BLITZ = {
  ola: ['Boa! Desliga o motor e mostra a habilitação, por favor.', 'Opa, encosta aí. É rapidinho: habilitação e mochila.'],
  cnh: ['> Está na mão.', 'CNH em dia. Raridade por aqui, viu?'],
  aviso: ['> Então... a CNH ainda não saiu.', 'Não saiu ou nem entrou na prova? Desta vez é só um aviso. Passa na autoescola!'],
  semCnh: ['> Esqueci de tirar a CNH...', 'Eu já tinha avisado. Agora é multa por dirigir sem CNH.'],
  capacete: ['E o capacete, ficou em casa cuidando do cachorro? Multa, e pode pôr na cabeça agora.'],
  limpa: ['Abre a mochila, por favor.', '> Só marmita e carregador, chefe.'],
  mochila: ['Abre a mochila, por favor.'],
  toma: ['Isso fica com a gente, e a multa fica com você.'],
  roubada: ['Espera aí. Esta placa tem queixa de roubo.', '> Peguei emprestada, juro!', 'Explica lá na delegacia. Desce devagar, mãos na cabeça.'],
  preso: ['Mochila cheia de coisa errada... Você e o veículo vêm com a gente.'],
  livre: ['Tudo certo. Boa viagem, e roda no chão!', 'Liberado! Vai com calma.'],
  multado: ['Multa anotada. Pode seguir, e se cuida.'],
} as const;
