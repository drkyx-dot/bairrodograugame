import type { Vestindo } from '../gameplay/guarda-roupa';

/** Quem se pode escolher na tela "Personagem". Os dois jogam igual: muda o corpo, o rosto e o guarda-roupa. */
export type IdPersonagem = 'miguel' | 'manu';

export interface Jogavel {
  id: IdPersonagem;
  nome: string;
  titulo: string;
  corpo: 'masculino' | 'feminino';
  /** Quadradinhos acesos na ficha, de 0 a 5. */
  notas: readonly (readonly [nome: string, quanto: number])[];
  /** O que é diferente do visual de fábrica (o primeiro item de cada lista de roupas). */
  veste: Partial<Vestindo>;
}

const NOTAS = [['Velocidade', 4], ['Agilidade', 4], ['Grau / Manobra', 4]] as const;

export const JOGAVEIS: readonly [Jogavel, Jogavel] = [
  { id: 'miguel', nome: 'Miguel', titulo: 'Masculino', corpo: 'masculino', notas: NOTAS, veste: {} },
  {
    id: 'manu', nome: 'Manu', titulo: 'Feminino', corpo: 'feminino', notas: NOTAS,
    veste: { camisa: 'vento-aberto', baixo: 'skinny-rasgado', corrente: 'pingente', brinco: 'argola', cabelo: 'cachos-longos', corCabelo: 'castanho-claro', barba: 'nenhuma' },
  },
];

export const jogavel = (id: unknown): Jogavel => JOGAVEIS.find((j) => j.id === id) ?? JOGAVEIS[0];

/** Tela de seleção: a ilustração em camadas. Medidas em pontos da imagem, com o zero em cima à esquerda. */
export const SELECAO = {
  largura: 1344,
  altura: 756,
  arquivos: { fundo: 'selecao-fundo.webp', ceu: 'selecao-ceu.webp', figuras: 'selecao-figuras.webp' },
  /** Folha com as figuras recortadas. `onde`: lugar na cena; `folha`: canto na folha; os dois com a mesma medida. */
  folha: [796, 544],
  figuras: {
    miguel: { onde: [300, 150], folha: [2, 2], tamanho: [225, 540] },
    manu: { onde: [800, 158], folha: [231, 2], tamanho: [220, 532] },
    moto: { onde: [528, 300], folha: [457, 2], tamanho: [332, 304] },
  },
  /** Centro e meio tamanho do anel de luz de cada plataforma. */
  aneis: { miguel: [424, 655, 112, 25], manu: [939, 655, 113, 25] },
  /** Quanto cada camada acompanha o mouse (parte da largura): cidade, moto e personagens. */
  paralaxe: [0.002, 0.006, 0.01],
  /** Tamanho de quem está escolhido e de quem está esperando. */
  tamanho: [1.035, 0.965],
  /** Quanto a luz de quem espera diminui. */
  apagado: 0.74,
  /** Rapidez da troca (por segundo), e duração do clarão ao confirmar (s). */
  troca: 7,
  clarao: 0.7,
  folga: 1.03,
  /** Largura ÷ altura da tela: abaixo de `estreita`, a cena se ajusta à largura; abaixo de `emPe`, as fichas vão para baixo. */
  estreita: 1.62,
  emPe: 1,
  /** Faixa da imagem que aparece nesses dois casos. */
  faixaEstreita: [104, 1240],
  faixaEmPe: [292, 1052],
  /** Em telas largas, até onde a imagem pode ser cortada em cima, para os pés continuarem aparecendo. */
  corteDeCima: 100,
  /** Nas ultralargas os pés têm preferência: embaixo nunca sai mais que isto. */
  corteDeBaixo: 66,
} as const;

/** Onde a imagem fica na tela (px): escala e canto de cima à esquerda. */
export function enquadrarSelecao(larg: number, alt: number): { escala: number; x: number; y: number; arranjo: 'larga' | 'estreita' | 'em-pe' } {
  const S = SELECAO;
  if (larg / alt < S.estreita) {
    const emPe = larg / alt < S.emPe;
    const [de, ate] = emPe ? S.faixaEmPe : S.faixaEstreita;
    const escala = larg / (ate - de);
    return { escala, x: -de * escala, y: 0, arranjo: emPe ? 'em-pe' : 'estreita' };
  }
  const escala = Math.max(larg / S.largura, alt / S.altura) * S.folga;
  const sobra = S.altura - alt / escala;
  return { escala, x: (larg - S.largura * escala) / 2, y: -Math.max(Math.min(sobra * 0.72, S.corteDeCima), sobra - S.corteDeBaixo) * escala, arranjo: 'larga' };
}
