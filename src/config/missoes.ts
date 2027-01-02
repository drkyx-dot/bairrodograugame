import type { Aparencia } from '../player/modelo';

/** Missões: personagens, lugares, conversas, prazos e prêmios. Tudo inventado. */
export const MISSAO = {
  /** Chegando a esta distância do ponto, vale (m). Na corrida é maior, para passar sem frear. */
  alcance: 4,
  alcanceCorrida: 9,
  /** Para conversar, precisa estar quase parado (m/s). */
  velConversa: 2.5,
  /** Refazer uma missão já cumprida paga esta parte do dinheiro. */
  repetir: 0.2,
  /** O personagem só some da rua quando o jogador passa desta distância (m). */
  personagemSome: 45,
  /** A esta distância ele olha para o jogador; e, se tem algo a dizer, acena. */
  personagemOlha: 14,
  personagemAcena: 40,
} as const;

/** `lado` é a calçada do quarteirão; `ao`, metros a partir do meio dela. `esquina` é um cruzamento; `local`, o ponto de uso. */
export type LugarMissao =
  | { quadra: readonly [number, number]; lado: 'norte' | 'sul' | 'leste' | 'oeste'; ao?: number }
  | { esquina: readonly [number, number] }
  | { local: 'desmanche' | 'oficina' };

export interface PersonagemMissao {
  nome: string;
  /** Aparece embaixo do nome no celular. */
  quem: string;
  cor: string;
  roupa: Aparencia;
}

export const PERSONAGENS = {
  arlindo: { nome: 'Seu Arlindo', quem: 'Padeiro desde sempre', cor: '#c9822b', roupa: { camisa: '#f7f3e8', faixa: '#c9822b', calca: '#6b5b4b', perna: '#6b5b4b', pele: '#8d5532', bone: '#f7f3e8', cabelo: '#d9d5cc' } },
  neide: { nome: 'Tia Neide', quem: 'Instrutora da autoescola', cor: '#7a2bbf', roupa: { camisa: '#7a2bbf', faixa: '#ffd34d', calca: '#2b2f45', perna: '#2b2f45', pele: '#c58a5e', bone: '#ffd34d' } },
  jurema: { nome: 'Dona Jurema', quem: 'Boleira oficial do bairro', cor: '#d6457a', roupa: { camisa: '#d6457a', faixa: '#fff8ec', calca: '#7d2748', pele: '#6f4027', bone: '#fff8ec', cabelo: '#b9b4ad' } },
  zoinho: { nome: 'Zoinho', quem: 'Mecânico, ou quase', cor: '#2a7fe0', roupa: { camisa: '#1f4f8f', faixa: '#f2b705', calca: '#1f4f8f', perna: '#1f4f8f', braco: '#1f4f8f', pele: '#b97a4d', bone: '#24282c' } },
  nando: { nome: 'Nando Faísca', quem: 'Diz que nunca perdeu', cor: '#e5322d', roupa: { camisa: '#24282c', faixa: '#e5322d', calca: '#3b4148', perna: '#3b4148', pele: '#a8693f', bone: '#e5322d', tenis: '#e5322d' } },
  bia: { nome: 'Bia Retrovisor', quem: 'Grava tudo na vertical', cor: '#0f9d86', roupa: { camisa: '#ffd34d', faixa: '#0f9d86', calca: '#2f5f9e', perna: '#2f5f9e', pele: '#d9a27a', bone: '#0f9d86', cabelo: '#7a3b1c' } },
  osvaldo: { nome: 'Seu Osvaldo', quem: 'De mudança há seis anos', cor: '#5b7a3a', roupa: { camisa: '#5b7a3a', faixa: '#e9e0c5', calca: '#a08a62', pele: '#c58a5e', bone: '#e9e0c5', cabelo: '#d9d5cc' } },
  grilo: { nome: 'Grilo', quem: 'Compra, vende e não pergunta', cor: '#3f7d3a', roupa: { camisa: '#3f7d3a', faixa: '#24282c', calca: '#24282c', perna: '#24282c', pele: '#8d5532', bone: '#24282c' } },
  kelvin: { nome: 'Kelvin do Som', quem: 'DJ de aniversário infantil', cor: '#f26a1b', roupa: { camisa: '#f26a1b', faixa: '#24282c', calca: '#4a2c6b', perna: '#4a2c6b', pele: '#5d3622', bone: '#4a2c6b' } },
  tonhao: { nome: 'Mestre Tonhão', quem: 'Lenda do grau, aposentado', cor: '#0d2f33', roupa: { camisa: '#0d2f33', faixa: '#ffc531', calca: '#17191c', perna: '#17191c', braco: '#0d2f33', pele: '#6f4027', bone: '#ffc531', cabelo: '#d9d5cc' } },
} as const satisfies Record<string, PersonagemMissao>;
export type IdPersonagem = keyof typeof PERSONAGENS;

export type VeiculoMissao = 'moto' | 'carro';
/** O que dá para contar: tempos de um grau só (s), ou quantidades. */
export type ContaMissao = 'grauTempo' | 'rlTempo' | 'emPeTempo' | 'finas' | 'vendas';

/** Um passo da missão. `texto` é o objetivo mostrado na tela. Falas que começam com ">" são do jogador. */
export type EtapaMissao =
  | { tipo: 'falar'; quem: IdPersonagem; onde: LugarMissao; texto: string; falas: readonly string[] }
  | { tipo: 'ir'; pontos: readonly LugarMissao[]; texto: string; prazo?: number; veiculo?: VeiculoMissao; semCair?: boolean; corrida?: boolean }
  | { tipo: 'contar'; o: ContaMissao; meta: number; texto: string; onde?: LugarMissao }
  | { tipo: 'fugir'; estrelas: number; texto: string };

export interface Missao {
  id: string;
  nome: string;
  quem: IdPersonagem;
  /** Conversa no celular, antes de aceitar. */
  recado: readonly string[];
  /** Quantas missões é preciso ter cumprido. */
  requer: number;
  premio: number;
  /** Prêmio extra, só na primeira vez. */
  provaGratis?: true;
  moto?: string;
  etapas: readonly EtapaMissao[];
}

/** Em frente ao comércio com letreiro de padaria. */
const PADARIA: LugarMissao = { quadra: [3, 1], lado: 'oeste', ao: -17.3 };
const AUTOESCOLA: LugarMissao = { quadra: [1, 1], lado: 'sul', ao: 4 };
const CASA_JUREMA: LugarMissao = { quadra: [4, 2], lado: 'oeste', ao: 8 };
const PORTA_OFICINA: LugarMissao = { quadra: [2, 3], lado: 'leste', ao: 15 };
const PORTA_DESMANCHE: LugarMissao = { quadra: [5, 4], lado: 'leste', ao: 15 };
const PRACA_IPE: LugarMissao = { quadra: [1, 4], lado: 'leste', ao: 6 };
const PRACA_FONTE: LugarMissao = { quadra: [3, 3], lado: 'norte', ao: 6 };
const CAMPINHO: LugarMissao = { quadra: [2, 2], lado: 'norte', ao: 8 };
const BEIRA_MURO: LugarMissao = { quadra: [4, 1], lado: 'sul', ao: 8 };
const CASA_OSVALDO: LugarMissao = { quadra: [0, 2], lado: 'leste', ao: 5 };
const CASA_NOVA: LugarMissao = { quadra: [4, 5], lado: 'norte', ao: -6 };

export const MISSOES: readonly Missao[] = [
  {
    id: 'pao', nome: 'Pão quentinho', quem: 'arlindo', requer: 0, premio: 400,
    recado: ['Meu entregador acordou com preguiça e avisou que vai continuar com ela.', 'Tenho três fregueses esperando pão quente. Me ajuda?'],
    etapas: [
      { tipo: 'falar', quem: 'arlindo', onde: PADARIA, texto: 'Fale com Seu Arlindo na padaria', falas: ['Chegou na hora! O pão saiu agora.', '> Quantas entregas?', 'Três casas. Pão frio o povo devolve, e devolve arremessando.', 'Corre que está quente!'] },
      { tipo: 'ir', texto: 'Entregue os pães antes que esfriem', prazo: 75, pontos: [{ quadra: [3, 1], lado: 'norte' }, { quadra: [4, 0], lado: 'leste', ao: -6 }, { quadra: [3, 0], lado: 'oeste', ao: 6 }] },
      { tipo: 'falar', quem: 'arlindo', onde: PADARIA, texto: 'Volte à padaria para receber', falas: ['Três entregas e nenhum pão arremessado. Recorde da casa!', 'Toma o seu, e leva um sonho. É de ontem, mas sonho não vence.'] },
    ],
  },
  {
    id: 'aula', nome: 'Aula de equilíbrio', quem: 'neide', requer: 0, premio: 300, provaGratis: true,
    recado: ['Vi você passando de moto. Eu chorei, e não foi de emoção.', 'Venha fazer uma aula comigo. Se passar, a prova da CNH sai de graça.'],
    etapas: [
      { tipo: 'falar', quem: 'neide', onde: AUTOESCOLA, texto: 'Encontre Tia Neide em frente à autoescola', falas: ['A aula é simples: equilíbrio.', '> É para andar devagar entre os cones?', 'Cone é só na prova. Aqui você me mostra um grau de 2 segundos e meio.', 'Acelere, puxe o grau e solte quando o ponteiro chegar no verde.'] },
      { tipo: 'contar', o: 'grauTempo', meta: 2.5, texto: 'Segure um grau de 2,5 s e pouse sem cair' },
      { tipo: 'falar', quem: 'neide', onde: AUTOESCOLA, texto: 'Volte para falar com Tia Neide', falas: ['Aprovado! Fechei os olhos na metade, mas ouvi que deu certo.', 'A taxa da prova é por minha conta: o balcão é ali em frente. E lá dentro, nada de grau!'] },
    ],
  },
  {
    id: 'bolo', nome: 'O bolo da Jurema', quem: 'jurema', requer: 0, premio: 700,
    recado: ['Preciso levar um bolo de quatro andares até a praça.', 'É aniversário do meu gato. Ele já convidou gente.'],
    etapas: [
      { tipo: 'falar', quem: 'jurema', onde: CASA_JUREMA, texto: 'Pegue o bolo com Dona Jurema', falas: ['Quatro andares, recheio de brigadeiro e um gato de açúcar em cima.', '> E se eu cair?', 'Aí o bairro inteiro vai saber o seu nome.', 'Vai com calma. Tempo tem, bolo só tem esse.'] },
      { tipo: 'ir', texto: 'Leve o bolo de moto até a Praça do Ipê, sem cair', prazo: 100, veiculo: 'moto', semCair: true, pontos: [PRACA_IPE] },
      { tipo: 'falar', quem: 'jurema', onde: PRACA_IPE, texto: 'Entregue o bolo', falas: ['Chegou inteiro! Até o gato de açúcar está de pé.', '> Como a senhora chegou antes de mim?', 'Peguei carona com o vento, meu bem. Toma, você merece.'] },
    ],
  },
  {
    id: 'peca', nome: 'A peça que falta', quem: 'zoinho', requer: 1, premio: 900,
    recado: ['Desmontei uma moto e montei de novo. Sobraram onze peças.', 'E mesmo assim falta uma. Só o desmanche tem.'],
    etapas: [
      { tipo: 'falar', quem: 'zoinho', onde: PORTA_OFICINA, texto: 'Fale com Zoinho na porta da oficina', falas: ['O dono da moto vem buscar daqui a pouco.', '> E ela funciona?', 'Funciona como enfeite. Busca um carburador no desmanche e volta voando!'] },
      { tipo: 'ir', texto: 'Busque o carburador no desmanche', prazo: 60, pontos: [PORTA_DESMANCHE] },
      { tipo: 'ir', texto: 'Volte à oficina com o carburador', prazo: 50, pontos: [PORTA_OFICINA] },
      { tipo: 'falar', quem: 'zoinho', onde: PORTA_OFICINA, texto: 'Entregue a peça a Zoinho', falas: ['Encaixou! Agora sobraram só dez peças.', '> Isso é bom?', 'É a melhor marca da minha carreira. Valeu!'] },
    ],
  },
  {
    id: 'video', nome: 'Fina e educada', quem: 'bia', requer: 2, premio: 1500,
    recado: ['Meu vídeo de receita teve quatro visualizações. Três eram minhas.', 'Vou mudar para manobras, e você vai ser a estrela.'],
    etapas: [
      { tipo: 'falar', quem: 'bia', onde: PRACA_FONTE, texto: 'Encontre Bia na Praça da Fonte', falas: ['Quero duas finas: passar raspando nos carros, em pleno grau.', '> E se eu bater?', 'Aí vira vídeo de comédia, que também dá audiência.', 'Depois faz um grau longo para a capa.'] },
      { tipo: 'contar', o: 'finas', meta: 2, texto: 'Passe raspando em carros durante o grau' },
      { tipo: 'contar', o: 'grauTempo', meta: 4, texto: 'Segure um grau de 4 s para a capa do vídeo' },
      { tipo: 'falar', quem: 'bia', onde: PRACA_FONTE, texto: 'Volte para ver o vídeo com Bia', falas: ['Ficou incrível! Pena que gravei a primeira parte com o dedo na lente.', '> E a segunda?', 'Essa ficou linda. Toma a sua parte do patrocínio da minha avó.'] },
    ],
  },
  {
    id: 'racha', nome: 'Volta no bairro', quem: 'nando', requer: 3, premio: 1200, moto: 'bros',
    recado: ['Ninguém nunca bateu o meu tempo na volta do bairro.', 'Também nunca ninguém tentou, mas isso eu não conto. Vem!'],
    etapas: [
      { tipo: 'falar', quem: 'nando', onde: BEIRA_MURO, texto: 'Encontre Nando no Campinho Beira-Muro', falas: ['São oito esquinas em 80 segundos, de moto.', '> E o que eu ganho?', 'Se bater meu tempo, a minha Brós é sua. Já estou até triste.', 'Valendo!'] },
      { tipo: 'ir', texto: 'Passe pelas esquinas de moto', prazo: 80, veiculo: 'moto', corrida: true, pontos: [{ esquina: [5, 2] }, { esquina: [5, 3] }, { esquina: [4, 3] }, { esquina: [4, 4] }, { esquina: [3, 4] }, { esquina: [3, 3] }, { esquina: [4, 3] }, { esquina: [4, 2] }] },
      { tipo: 'falar', quem: 'nando', onde: BEIRA_MURO, texto: 'Fale com Nando', falas: ['Meu cronômetro deve estar com defeito.', '> Ou eu ganhei.', 'Defeito. Mas promessa é promessa. Cuida bem dela.'] },
    ],
  },
  {
    id: 'mudanca', nome: 'Mudança expressa', quem: 'osvaldo', requer: 4, premio: 2500,
    recado: ['Estou de mudança. Falta só o sofá, que não cabe em moto. Eu testei.', 'Arranje um carro e venha. De onde ele vem, eu nem pergunto.'],
    etapas: [
      { tipo: 'ir', texto: 'Chegue de carro à casa de Seu Osvaldo', veiculo: 'carro', pontos: [CASA_OSVALDO] },
      { tipo: 'falar', quem: 'osvaldo', onde: CASA_OSVALDO, texto: 'Pare e fale com Seu Osvaldo', falas: ['Belo carro! O dono é seu amigo?', '> Conheci hoje.', 'Amizade boa é assim. O sofá está no teto, leva para a casa nova.', 'A minha sogra está sentada nele, então vai com jeito.'] },
      { tipo: 'ir', texto: 'Leve o sofá de carro até a casa nova', prazo: 110, veiculo: 'carro', pontos: [CASA_NOVA] },
      { tipo: 'falar', quem: 'osvaldo', onde: CASA_NOVA, texto: 'Fale com Seu Osvaldo', falas: ['Chegou o sofá, chegou a sogra. Metade da entrega eu agradeço.', 'Toma, e some com esse carro antes que o seu amigo sinta falta.'] },
    ],
  },
  {
    id: 'encomenda', nome: 'Encomenda do Grilo', quem: 'grilo', requer: 5, premio: 3000,
    recado: ['O desmanche está tão vazio que dá eco.', 'Me traz uma moto. Qualquer uma que não seja sua.'],
    etapas: [
      { tipo: 'falar', quem: 'grilo', onde: PORTA_DESMANCHE, texto: 'Fale com Grilo na porta do desmanche', falas: ['Preciso de um veículo para hoje. Moto ou carro.', '> Tem preferência?', 'Que ande. O último chegou empurrado, e por quem eu devia dinheiro.'] },
      { tipo: 'contar', o: 'vendas', meta: 1, texto: 'Venda um veículo roubado no desmanche', onde: { local: 'desmanche' } },
      { tipo: 'falar', quem: 'grilo', onde: PORTA_DESMANCHE, texto: 'Fale com Grilo', falas: ['Que beleza de encomenda! Já sumiu, nem lembro a cor.', 'Isto aqui é um extra pela pressa. Eu nunca te vi.'] },
    ],
  },
  {
    id: 'distracao', nome: 'Festa sem hora', quem: 'kelvin', requer: 6, premio: 5000,
    recado: ['Aluguei um paredão para uma festa de cinco anos. O bairro reclamou.', 'A polícia está vindo. Preciso que ela vá para outro lugar, tipo atrás de você.'],
    etapas: [
      { tipo: 'falar', quem: 'kelvin', onde: CAMPINHO, texto: 'Encontre Kelvin no Campinho do Poeirão', falas: ['O bolo sai em dez minutos. Segura a polícia até lá!', '> E como eu chamo a atenção dela?', 'Já resolvi. Liguei e dei a sua descrição.', '> Você fez o quê?', 'Corre!'] },
      { tipo: 'fugir', estrelas: 3, texto: 'Despiste a polícia' },
      { tipo: 'falar', quem: 'kelvin', onde: CAMPINHO, texto: 'Volte ao Campinho do Poeirão', falas: ['Deu tempo até do parabéns! O aniversariante chorou, mas foi do som.', 'Toma a sua parte, e um pratinho. O brigadeiro acabou.'] },
    ],
  },
  {
    id: 'lenda', nome: 'Lenda do grau', quem: 'tonhao', requer: 9, premio: 20000, moto: 'horneta',
    recado: ['Ouvi falar de você em todas as esquinas, e olha que ouço mal.', 'Está na hora da última prova. Quem passa vira lenda.'],
    etapas: [
      { tipo: 'falar', quem: 'tonhao', onde: PRACA_FONTE, texto: 'Encontre Mestre Tonhão na Praça da Fonte', falas: ['No meu tempo a gente dava grau em bicicleta de carga. Carregada.', '> Qual é a prova?', 'São três. Primeiro, um grau de 6 segundos.'] },
      { tipo: 'contar', o: 'grauTempo', meta: 6, texto: 'Prova 1: segure um grau de 6 s' },
      { tipo: 'contar', o: 'emPeTempo', meta: 2, texto: 'Prova 2: fique 2 s em pé no banco durante o grau' },
      { tipo: 'falar', quem: 'tonhao', onde: PRACA_FONTE, texto: 'Volte para falar com Mestre Tonhão', falas: ['Você tem jeito. Falta a terceira: sair daqui.', '> Sair daqui?', 'Eu avisei a polícia que o grau era ao vivo. Boa sorte!'] },
      { tipo: 'fugir', estrelas: 4, texto: 'Prova 3: despiste a polícia' },
      { tipo: 'falar', quem: 'tonhao', onde: PRACA_IPE, texto: 'Encontre Mestre Tonhão na Praça do Ipê', falas: ['Passou nas três. Eu, na sua idade, passei em duas e meia.', 'A minha Horneta está parada há anos. Agora ela é sua.', '> Não sei o que dizer.', 'Não diga nada. Dê grau.'] },
    ],
  },
];
