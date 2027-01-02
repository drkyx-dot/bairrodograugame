/**
 * Trotes do QG: números e textos. É sátira: tudo aqui é absurdo de propósito.
 *
 * Como escrever uma fala:
 * - `*assim*` destaca uma palavra-chave.
 * - `{nome}` vira o valor sorteado para esta ligação; `{nome~1}`, `{nome~2}` e `{nome~3}` viram outros valores
 *   da mesma lista (servem para as respostas erradas).
 * - `lembra` indica que a resposta certa depende de algo dito antes na ligação.
 */
export const GOLPE = {
  /** Tempo para responder (s), por dificuldade: de 1 a 4. */
  tempo: [0, 17, 14, 12, 11],
  /** Quanto a desconfiança sobe com uma resposta errada, por dificuldade (de 0 a 100). */
  errada: [0, 34, 36, 40, 45],
  /** Quanto sobe quando o tempo acaba. */
  demora: 22,
  /** Quanto uma resposta certa acalma a pessoa. */
  acalma: 8,
  /** Parte da confiança garantida mesmo respondendo no último segundo (0 a 1). */
  confiancaLenta: 0.5,
  /** Responder antes desta fração do tempo já vale confiança total. */
  fracaoRapida: 0.45,
  /** Pausa para a reação da pessoa antes da próxima fala (s). */
  reacao: 1.7,
  /** Letras por segundo da fala digitada. */
  letrasPorSegundo: 55,
  /** A mais quando todas as respostas saem certas e nenhuma demora (R$). */
  bonusPerfeito: 1000,
  /** O valor pago é arredondado para este múltiplo (R$). */
  arredonda: 50,
  /** Quantos imprevistos entram no meio da ligação, por dificuldade. */
  imprevistos: [0, 1, 1, 1, 2],
  /** Tempo chamando até a pessoa atender (s). */
  chamando: 1.9,
} as const;

/** O que ele diz depois da ligação. */
export const TROPA = {
  nome: 'Tropa do 7',
  vitoria: 'É a tropa do 7! HAHAHA, consegui!',
  perfeito: 'É a tropa do 7! HAHAHA, consegui! Nem gaguejei!',
  denuncia: 'Ih, deu ruim! Corre, tropa!',
  chamando: 'Atende, atende...',
} as const;

/** Música de quando o golpe dá certo. O arquivo fica em public/assets/sons. */
export const MUSICA_DO_GOLPE = {
  arquivo: '300do7.mp3',
  /** Em que segundo da música ela começa. Se acabar, volta para cá. */
  comeca: 6,
  volume: 0.55,
  /** Tempo para sumir quando a tela do golpe fecha (s). */
  some: 0.3,
} as const;

/** A cena da ligação dentro do QG (m), a partir do meio do salão: Z cresce para a rua. */
export const CENA_LIGACAO = {
  /** Onde ele fica, atrás da mesa. */
  posto: { x: 0, z: -3.72 },
  camera: { z: -0.55, altura: 1.62 },
  mira: 1.62,
  /** Quanto a câmera anda de lado, em vez de virar, para ele sair de trás do painel (0 a 1). */
  deLado: 0.8,
  /** Vaivém lento da câmera: quanto (m) e velocidade. */
  balanco: 0.14,
  ritmo: 0.35,
  /** Comemoração: altura do pulo (m) e pulos por segundo. */
  pulo: 0.34,
  pulos: 1.45,
  /** Notas que caem na comemoração. */
  notas: 22,
} as const;

/** Maestria e o risco de ligar sem parar. */
export const QG = {
  /** Cada título pede este total de ligações bem-sucedidas e libera golpes maiores (`nivel` da história). */
  maestria: [
    { nome: 'Aprendiz', golpes: 0 }, { nome: 'Conversador', golpes: 1 }, { nome: 'Lábia boa', golpes: 2 },
    { nome: 'Enrolador', golpes: 4 }, { nome: 'Artista', golpes: 6 }, { nome: 'Mestre da prosa', golpes: 9 },
    { nome: 'Lenda do bairro', golpes: 12 },
  ],
  /** Tempo para o telefone esfriar depois de cada ligação (s). */
  esfriar: 150,
  /** Insistir com ele quente: chance de invasão, e quanto tempo o QG fica fechado (s). */
  chanceInvasao: 0.7,
  fechado: 240,
  /** Tempo para apertar F de novo e confirmar o risco (s). */
  tempoInsistir: 5,
} as const;

export interface Fala {
  texto: string;
  certa: string;
  erradas: readonly string[];
  lembra?: string;
}

/** Retrato de quem atende, desenhado por código. */
export interface Rosto {
  pele: string;
  cabelo: string;
  roupa: string;
  fundo: string;
  corte: 'louros' | 'longo' | 'cartola' | 'topete' | 'coroa' | 'maestro' | 'plumas' | 'careca';
  bigode?: boolean;
  oculos?: 'redondo' | 'escuro' | 'monoculo';
}

export type TipoReacao = 'boa' | 'ruim' | 'demora';

export interface Historia {
  id: string;
  titulo: string;
  vitima: { nome: string; descricao: string; rosto: Rosto };
  dificuldade: 1 | 2 | 3 | 4;
  /** Título de maestria que libera este golpe (posição em `QG.maestria`). */
  nivel: number;
  /** Quanto paga (R$), da pior à melhor conversa. */
  premio: readonly [number, number];
  /** Jeito desta pessoa reagir. */
  reacoes: Readonly<Record<TipoReacao, readonly string[]>>;
  /** Listas de onde saem os valores de cada ligação. Pelo menos 4 itens. */
  sorteios: Readonly<Record<string, readonly string[]>>;
  /** O que você diz ao abrir a ligação. É aqui que os detalhes aparecem. */
  abertura: string;
  /** Cada etapa tem variações; uma é sorteada. */
  etapas: readonly (readonly Fala[])[];
}

const f = (texto: string, certa: string, erradas: readonly [string, string, string], lembra?: string): Fala =>
  lembra ? { texto, certa, erradas, lembra } : { texto, certa, erradas };

/** Quatro frases iguais em que só muda o valor sorteado: teste de memória. */
const memoria = (texto: string, resposta: (v: string) => string, chave: string): Fala =>
  f(texto, resposta(`{${chave}}`), [resposta(`{${chave}~1}`), resposta(`{${chave}~2}`), resposta(`{${chave}~3}`)], chave);

/** Os golpes da grade, do menor para o maior valor. */
export const HISTORIAS: readonly Historia[] = [
  {
    id: 'ipe',
    titulo: 'Taxa de sombra de ipê',
    vitima: {
      nome: 'Valentina Cristalina', descricao: 'Influenciadora de lustres. Só anda em lugar iluminado.',
      rosto: { pele: '#e0a983', cabelo: '#f0c24a', roupa: '#d9468f', fundo: '#ffd9ea', corte: 'longo', oculos: 'escuro' },
    },
    dificuldade: 1,
    nivel: 0,
    premio: [1_000, 3_000],
    reacoes: {
      boa: ['Ai, que chique! Continue.', 'Isso rende uma foto linda.', 'Amei, é a minha cara.'],
      ruim: ['Que coisa mais apagada...', 'Isso não me favorece em nada.', 'Meus lustres não gostaram dessa resposta.'],
      demora: ['Alô? Estou perdendo a luz boa!', 'Vou contar até três, hein?'],
    },
    sorteios: {
      cor: ['amarelo', 'roxo', 'branco', 'cor-de-rosa'],
      tempo: ['quarenta minutos', 'duas horas', 'uma tarde inteira', 'sete minutos'],
    },
    abertura: 'Boa tarde! Aqui é da Sociedade Amigos da Sombra. A senhora descansou {tempo} debaixo de um ipê {cor} sem pagar a taxa de sombra.',
    etapas: [
      [
        f('Eu só ando em lugar *iluminado*! Como é que peguei *sombra*?', 'A senhora brilha tanto que a sombra veio atrás.',
          ['Então foi outra pessoa, desculpe.', 'A senhora estava de olho fechado.', 'Era de noite, nem sombra tinha.']),
        f('*Taxa de sombra*? Mas a sombra não é de *graça*?', 'A sombra comum é. A de ipê é sombra gourmet, com pétalas.',
          ['É de graça sim, eu me enganei.', 'De graça é o sol, à noite.', 'Nem sei o que é sombra, só leio o papel.']),
        f('Nunca ouvi falar dessa *sociedade*. O que vocês *fazem*?', 'Afofamos sombra desde cedinho, para ninguém descansar em sombra amassada.',
          ['A gente derruba ipê.', 'Vendemos guarda-chuva usado.', 'Não fazemos nada, só ligamos.']),
      ],
      [
        memoria('Eu descanso em tantas árvores... De que *cor* era esse *ipê*?', (v) => `Era o ${v}, combinava com os seus brincos.`, 'cor'),
        memoria('Quero ver se bate com as minhas fotos. Qual era a *cor* das *flores*?', (v) => `Ipê ${v}, florido até a ponta.`, 'cor'),
      ],
      [
        f('O que eu *posto* sobre isso? Só mostro coisa *luxuosa*.', 'Poste "retiro de luxo ao ar vegetal".',
          ['Poste que deu calote numa árvore.', 'Não poste, ninguém olha mesmo.', 'Poste a senhora dormindo de boca aberta.']),
        f('Meus *seguidores* não podem saber! Isso mancha a minha *imagem*?', 'Pelo contrário: quem paga ganha o selo Sombra Chique.',
          ['Mancha muito, já avisei todos eles.', 'Que seguidores? Vi que são só três.', 'Imagem não importa, sombra é escura mesmo.']),
        f('Posso pagar com uma *foto* minha? Vale mais que *dinheiro*.', 'A foto vai para o nosso mural, e a taxa vai para o adubo.',
          ['Foto não, a senhora saiu tremida.', 'Aceito, foto resolve tudo, tchau!', 'Prefiro um desenho a lápis.']),
      ],
      [
        memoria('E *quanto tempo* eu fiquei lá, segundo vocês?', (v) => `Foram ${v}, o fiscal contou no relógio de sol.`, 'tempo'),
        memoria('Isso é exagero! *Quantas horas* de sombra eu usei, afinal?', (v) => `Consta aqui: ${v}, com direito a cochilo.`, 'tempo'),
      ],
      [
        f('Depois de pagar, posso *voltar* à *sombra* quando quiser?', 'Pode, com tapete de pétalas e lugar reservado.',
          ['Não, a árvore pediu distância.', 'Pode, mas só à meia-noite.', 'A sombra já foi alugada para a vizinha.']),
        f('E se eu me *recusar*? O *ipê* vai fazer o quê?', 'Ele fica magoado e só derruba flor no cabelo da vizinha.',
          ['Aí eu desligo e deixo para lá.', 'O ipê vai até a sua casa andando.', 'Nada. Ninguém nunca pagou mesmo.']),
        f('Quero algo *exclusivo* em troca. O que a *vizinha* não tem?', 'Sombra com o seu nome, em formato de lustre.',
          ['A vizinha já tem tudo, desista.', 'Uma sombra usada, com desconto.', 'Exclusivo não temos, é tudo igual.']),
      ],
    ],
  },
  {
    id: 'capivara',
    titulo: 'A capivara premiada',
    vitima: {
      nome: 'Dr. Narciso Pedestal', descricao: 'Coleciona estátuas de si mesmo. Já tem 43.',
      rosto: { pele: '#c98d63', cabelo: '#d9b23a', roupa: '#f4efe2', fundo: '#cfe6f5', corte: 'louros', bigode: true },
    },
    dificuldade: 1,
    nivel: 0,
    premio: [2_500, 6_000],
    reacoes: {
      boa: ['Naturalmente. Eu esperava por isso.', 'Vou mandar esculpir essa frase.', 'Até que enfim, alguém de bom gosto!'],
      ruim: ['Uma estátua minha responderia melhor.', 'Isso não está à minha altura.', 'Como ousa? Repita olhando para cima.'],
      demora: ['Estou parado aqui feito estátua!', 'O silêncio não combina comigo.'],
    },
    sorteios: {
      nome: ['Clotilde', 'Genoveva', 'Filomena', 'Dorotéia', 'Marilene'],
      talento: ['toca sanfona', 'joga dominó', 'declama poesia', 'dança forró'],
    },
    abertura: 'Parabéns, doutor! O senhor foi escolhido para receber a capivara premiada {nome}, a única do mundo que {talento}.',
    etapas: [
      [
        f('Eu *mereço*, claro. Mas quem *indicou* o meu nome?', 'Foram as suas 43 estátuas, em votação secreta.',
          ['Ninguém indicou, foi falta de opção.', 'Foi o seu pior inimigo.', 'Eu fechei os olhos e apontei na lista.']),
        f('Escolhido? Naturalmente. Mas qual foi o *critério*? Foi a minha *beleza*?', 'Foi unânime: a capivara viu a sua estátua e suspirou.',
          ['Foi sorteio, doutor. Podia ter sido qualquer um.', 'Foi pela proximidade do rio, só isso.', 'Foi por ordem alfabética de sobrenome.']),
        f('E por que *eu*, entre tantos *milionários*?', 'Porque só o senhor tem perfil para virar estátua ao lado dela.',
          ['Porque os outros milionários não atenderam.', 'Porque sobrou uma capivara no estoque.', 'Ninguém mais quis, para ser sincero.']),
      ],
      [
        memoria('Preciso mandar gravar a plaquinha. Como é mesmo o *nome* dela?', (v) => `${v}, doutor. Com letra dourada fica um luxo.`, 'nome'),
        memoria('Meu mordomo quer anunciar a chegada. Que *nome* ele deve gritar?', (v) => `Grite "${v}!" e ela entra desfilando.`, 'nome'),
      ],
      [
        f('Ela pode *posar* ao lado da *estátua* número 44?', 'Ela já ensaiou a pose, só falta o mármore.',
          ['Ela odeia estátua e morde mármore.', 'Pode, se a estátua for dela.', 'Ninguém precisa de 44 estátuas.']),
        f('Ela vai morar na minha *piscina*. A *água* precisa de algo especial?', 'Água fresca e uma boia em formato de coroa.',
          ['Ela tem pavor de água, deixe tudo seco.', 'Encha a piscina de areia, é o ideal.', 'Piscina não: ela só vive em cima de árvore.']),
        f('O que ela *come*? Aqui só servimos coisa *fina*.', 'Capim importado, servido em bandeja de prata.',
          ['Resto de marmita serve muito bem.', 'Ela não come nada, nunca comeu.', 'Parafuso e um pouco de cimento.']),
      ],
      [
        memoria('No jantar de sábado quero exibir o *talento* da bichinha. O que ela *faz*?', (v) => `Ela ${v}. Os convidados vão chorar de emoção.`, 'talento'),
        memoria('Minha prima não acreditou. Repita: qual é a *habilidade* dela?', (v) => `Ela ${v}, e sem nunca ter feito aula.`, 'talento'),
      ],
      [
        f('Vai ter *cerimônia* de *entrega*? Já separei a faixa.', 'Com banda, tapete e um discurso todo sobre o senhor.',
          ['Deixam no portão e saem correndo.', 'Cerimônia é só para gente importante.', 'Ela chega de madrugada, pela janela.']),
        f('E há alguma *taxa*? Não que me falte *dinheiro*, evidentemente.', 'Só a taxa do tapete vermelho: ela não pisa em chão comum.',
          ['O senhor não teria dinheiro para isso.', 'Taxa nenhuma, pode esquecer que eu liguei.', 'Depende, quanto o senhor tem em casa agora?']),
        f('Quanto custa o *transporte*? Exijo algo à *minha altura*.', 'Vai de limusine com ar-condicionado. O senhor só cobre a gorjeta do chofer.',
          ['Ela vai de carroça, que é mais baratinho.', 'O senhor vem buscar a pé.', 'Transporte? Não pensei nessa parte.']),
      ],
    ],
  },
  {
    id: 'olho-gordo',
    titulo: 'Seguro contra olho gordo',
    vitima: {
      nome: 'Maximiliano Topete', descricao: 'Jura que o mundo inteiro inveja o cabelo dele.',
      rosto: { pele: '#f0c39c', cabelo: '#3a2418', roupa: '#1f7a8c', fundo: '#f9e0a8', corte: 'topete' },
    },
    dificuldade: 2,
    nivel: 1,
    premio: [6_000, 15_000],
    reacoes: {
      boa: ['Meu topete até arrepiou de alegria!', 'Eu sabia! Sempre soube!', 'Anotei tudo no espelho.'],
      ruim: ['Meu topete murchou com essa.', 'Você também é invejoso, não é?', 'Isso me deu caspa só de ouvir.'],
      demora: ['Alô? O olho gordo cortou a ligação?', 'Fale logo, estou sem laquê!'],
    },
    sorteios: {
      grau: ['nível abóbora', 'nível melancia', 'nível jaca', 'nível coco'],
      amuleto: ['um galo de gesso', 'uma arruda de crochê', 'um sapo de óculos', 'uma ferradura de pelúcia'],
      hora: ['onze e meia', 'seis da tarde', 'três da manhã', 'dez e quinze'],
    },
    abertura: 'Seu Maximiliano, nosso radar apitou! Tem um olho gordo {grau} em cima do seu topete, sempre às {hora}. O seguro completo inclui {amuleto}.',
    etapas: [
      [
        f('Como o *radar* me *achou* no meio de tanta gente?', 'Seu topete aparece antes do resto do corpo.',
          ['O senhor é que ligou para a gente.', 'Foi chute, acertamos sem querer.', 'O radar está quebrado faz um mês.']),
        f('Eu *sabia*! É *inveja* do meu topete, não é?', 'Pura inveja. O radar chegou a soltar fumaça.',
          ['Não, é por causa do seu sapato.', 'Inveja de quê, exatamente?', 'Talvez seja só vento.']),
        f('Quem está *olhando*? Aposto que é o *vizinho careca*!', 'O radar aponta para o muro dele, e ele estava na escadinha.',
          ['Não, o vizinho careca é ótima pessoa.', 'Sou eu mesmo que estou olhando.', 'É um passarinho, nada demais.']),
      ],
      [
        memoria('E é *grave*? Que *nível* deu no aparelho?', (v) => `Deu ${v}. Nunca vi igual em topete nenhum.`, 'grau'),
        memoria('Quero me gabar no salão. Qual é o *tamanho* desse *olho gordo*?', (v) => `É ${v}, digno de celebridade.`, 'grau'),
      ],
      [
        f('E *vento*? Já perdi um topete numa *ventania*.', 'Cobre vento, brisa e ventilador de vizinho.',
          ['Vento é bom, deixa o cabelo livre.', 'Só se o senhor ficar careca antes.', 'Ventania é problema do céu.']),
        f('O seguro cobre *chuva*? Chuva é a *inimiga* número um.', 'Cobre chuva, garoa e espirro de gente alta.',
          ['Chuva faz bem, molhe bastante.', 'Só cobre chuva dentro de casa.', 'Cobre o telhado, o cabelo não.']),
        f('E se o topete *cair*? Tem *indenização*?', 'Tem peruca de gala e três dias de luto oficial.',
          ['Cair é da idade, aceite.', 'Aí o senhor nos deve uma multa.', 'O topete já é postiço, não é?']),
      ],
      [
        memoria('A que *horas* devo me *esconder*?', (v) => `Às ${v}, debaixo de um chapéu bem grande.`, 'hora'),
        memoria('Vou mudar a agenda. Qual é a *hora* do *perigo*?', (v) => `Sempre às ${v}. Nessa hora, nada de espelho.`, 'hora'),
      ],
      [
        memoria('E a *proteção* que vem no pacote? Qual é o *amuleto*?', (v) => `É ${v}, benzido e com laço.`, 'amuleto'),
        memoria('Preciso combinar com a *decoração*. O que vem no *kit*?', (v) => `Vem ${v}. Combina com qualquer sala.`, 'amuleto'),
      ],
      [
        f('Ganho alguma *placa*? Quero *esfregar* na cara do vizinho.', 'Uma dourada: "Topete protegido, pode invejar".',
          ['Não, é tudo de boca mesmo.', 'Ganha um papel de bala assinado.', 'O vizinho também tem, e maior.']),
        f('Tenho *pressa*! Quando *começa* a valer?', 'Assim que o senhor pentear o topete para a esquerda.',
          ['Daqui a uns onze anos.', 'Já acabou, era só até ontem.', 'Pressa por quê? Relaxe, está tudo bem.']),
        f('Existe um plano *superior*? Não uso nada *básico*.', 'Existe o Plano Topete Imperial, com guarda-costas de pente.',
          ['Só o básico, igual ao de todo mundo.', 'O superior é para gente mais bonita.', 'Existe, mas o senhor não alcança.']),
      ],
    ],
  },
  {
    id: 'disco',
    titulo: 'Consórcio de disco voador',
    vitima: {
      nome: 'Barão Teobaldo Ostra', descricao: 'Tem 14 lanchas. Nenhuma saiu da garagem.',
      rosto: { pele: '#f2c6a6', cabelo: '#8d8f93', roupa: '#24344f', fundo: '#d5d0f2', corte: 'cartola', bigode: true, oculos: 'monoculo' },
    },
    dificuldade: 2,
    nivel: 2,
    premio: [15_000, 40_000],
    reacoes: {
      boa: ['Esplêndido! O clube vai babar.', 'Magnífico! Abra mais uma garagem!', 'É disso que a minha coleção precisava.'],
      ruim: ['Nem minhas lanchas engolem essa.', 'Isso me cheira a maré baixa.', 'O senhor está lendo isso de um guardanapo?'],
      demora: ['Alô? Já deu tempo de polir uma lancha!', 'Meu monóculo está embaçando de tédio.'],
    },
    sorteios: {
      modelo: ['Pires Turbo', 'Tampa 3000', 'Frigideira Plus', 'Bandeja Luxo'],
      planeta: ['Saturno', 'Netuno', 'Júpiter', 'Marte'],
      piloto: ['Zorbinho', 'Glub-Glub', 'Tio Verde', 'Capitão Antena'],
    },
    abertura: 'Barão, o senhor foi contemplado no consórcio de disco voador! É o modelo {modelo}, vem direto de {planeta}, e o piloto {piloto} já está de malas prontas.',
    etapas: [
      [
        f('Isso é coisa *exclusiva*? O *clube* vai comentar.', 'Tão exclusiva que o céu só tem uma vaga.',
          ['É popular, tem um em cada esquina.', 'O clube inteiro já ganhou o dele.', 'É para quem não conseguiu comprar moto.']),
        f('Contemplado, eu? Nem lembro de ter *entrado* nesse *consórcio*!', 'Barão importante entra automaticamente, é tradição da galáxia.',
          ['Então foi engano, era para outro barão.', 'Entrou ontem, o senhor assinou dormindo.', 'Ninguém entra, a gente liga para todo mundo.']),
        f('Já tenho 14 *lanchas*. Para que eu quero um *disco voador*?', 'Para estacionar em cima delas e completar a coleção.',
          ['Para nada, o senhor tem razão.', 'Para pescar, ele boia muito bem.', 'Venda as lanchas, são muito feias.']),
      ],
      [
        memoria('Quero contar para o clube. Qual é mesmo o *modelo*?', (v) => `É o ${v}, com teto solar e teto lunar.`, 'modelo'),
        memoria('Meu rival comprou um foguete. Que *modelo* é o *meu*?', (v) => `O seu é o ${v}, muito mais brilhante.`, 'modelo'),
      ],
      [
        f('Posso *pintar* de *dourado*? Tudo meu é dourado.', 'Já vem dourado por dentro e por fora brilha no escuro.',
          ['Só existe bege, sinto muito.', 'A tinta dele cai com qualquer vento.', 'Dourado é brega, barão.']),
        f('E a *garagem*? Meu portão é *baixinho*.', 'O disco entra de lado, igual moeda em cofrinho.',
          ['Aí não cabe, vamos cancelar tudo.', 'Derrube a casa, é mais prático.', 'Deixe na calçada, ninguém repara.']),
        f('Isso faz *barulho*? Os *vizinhos* já reclamam do meu piano.', 'Só um zumbido em ré menor, combina com o piano.',
          ['Faz um estrondo que quebra vidraça.', 'O senhor toca mal, o disco abafa.', 'Barulho nenhum, porque ele não funciona.']),
      ],
      [
        memoria('Meu professor de astrologia perguntou de que *planeta* vem o *disco*.', (v) => `Vem de ${v}, com selo de origem.`, 'planeta'),
        memoria('Se der defeito, mando para a *fábrica*. Em que *planeta* fica?', (v) => `A fábrica é em ${v}, segunda cratera à direita.`, 'planeta'),
      ],
      [
        memoria('Vou preparar o quarto de hóspedes. Como se chama o *piloto*?', (v) => `${v}. Ele dorme em pé, não dá trabalho.`, 'piloto'),
        memoria('Quem é que vai *pilotar*? Só aceito gente de *nome*.', (v) => `O grande ${v}, campeão de baliza espacial.`, 'piloto'),
      ],
      [
        f('Quem vai *assistir* à *entrega*? Quero plateia.', 'O bairro todo: ele desce devagar, com holofote.',
          ['Ninguém, é entrega escondida.', 'Só o carteiro, se passar na hora.', 'Melhor ninguém ver, dá vergonha.']),
        f('Falta alguma *parcela*? Quero *exibir* isso no domingo.', 'Só a última: a do polimento, para brilhar no domingo.',
          ['Faltam 900 parcelas, sente-se.', 'Domingo não dá, o disco tira folga.', 'Não falta nada. Nem o disco existe.']),
        f('E o *combustível*? Aposto que é coisa *cara*.', 'É pó de estrela premium, o mais caro que existe.',
          ['Barato, funciona com água da torneira.', 'Vai empurrando que pega.', 'Combustível o senhor resolve sozinho.']),
      ],
    ],
  },
  {
    id: 'nuvem',
    titulo: 'Aluguel de nuvem particular',
    vitima: {
      nome: 'Príncipe Astolfo do Condomínio', descricao: 'Coroou a si mesmo no salão de festas, bloco B.',
      rosto: { pele: '#8a5a3c', cabelo: '#1e1512', roupa: '#8e2433', fundo: '#d9ecff', corte: 'coroa' },
    },
    dificuldade: 3,
    nivel: 3,
    premio: [40_000, 100_000],
    reacoes: {
      boa: ['Assim se fala com a realeza!', 'Que toquem as cornetas!', 'Concedo-lhe um aceno.'],
      ruim: ['Guardas! Ah, não tenho guardas.', 'Isso é linguagem do bloco A!', 'A coroa tremeu de desgosto.'],
      demora: ['Um príncipe não espera!', 'A corte inteira está bocejando.'],
    },
    sorteios: {
      formato: ['de cisne', 'de trono', 'de pão de queijo', 'de bigode'],
      nome: ['Fofucha', 'Algodão IV', 'Dona Neblina', 'Nimbinho'],
      altura: ['doze andares', 'trinta palmos', 'dois coqueiros', 'cinco girafas'],
    },
    abertura: 'Alteza, sua nuvem particular está liberada! Ela se chama {nome}, tem formato {formato} e flutua a {altura} do chão.',
    etapas: [
      [
        f('E como sei que é uma nuvem *nobre*? Exijo *linhagem*.', 'Ela tem sangue azul-celeste desde a bisavó neblina.',
          ['Não é, veio da beira da estrada.', 'Nobre ela não é, mas é limpinha.', 'Nuvem é tudo igual, Alteza.']),
        f('Finalmente alguém usa o meu *título*! Quem *autorizou* a nuvem?', 'O Conselho Real do Céu, Alteza, com carimbo de vapor.',
          ['Título? Achei que fosse apelido.', 'O síndico do bloco A autorizou.', 'Ninguém, eu só peguei uma nuvem.']),
        f('A *realeza* do bloco A também tem *nuvem*?', 'Jamais, Alteza. Lá só chega mormaço de segunda mão.',
          ['Tem, e a deles é bem maior.', 'Todo morador ganha uma.', 'Bloco A? Era para lá que eu queria ligar.']),
      ],
      [
        memoria('Vou apresentá-la à corte. Qual é o *nome* da *nuvem*?', (v) => `${v}, Alteza. Ela atende por assobio.`, 'nome'),
        memoria('O arauto precisa *anunciar* a chegada. Como ela se *chama*?', (v) => `Anuncie "${v}" e olhe para cima.`, 'nome'),
      ],
      [
        memoria('O pintor real vai fazer o *retrato*. Que *formato* ela tem?', (v) => `Tem formato ${v}, principalmente de perfil.`, 'formato'),
        memoria('Os súditos vão perguntar com o que ela se *parece*. E então?', (v) => `É uma nuvem em formato ${v}. Inconfundível.`, 'formato'),
      ],
      [
        f('Meus *súditos* podem *tocar* nela?', 'Só com luva branca e depois da reverência.',
          ['Podem até levar um pedaço.', 'Que súditos? O senhor mora sozinho.', 'Podem, ela já está toda amassada.']),
        f('E se *ventar*? Não quero minha nuvem no quintal de *plebeu*!', 'Ela tem coleira de seda e volta quando ouve o hino.',
          ['Se ventar, já era. Compre outra.', 'Plebeu também merece nuvem.', 'É só fechar a janela da nuvem.']),
        f('Ela pode *chover* no *bloco A*? Pergunto por curiosidade.', 'Pode, Alteza: chuva fina, só na hora do churrasco deles.',
          ['Não pode, seria falta de educação.', 'Ela só chove dentro do seu quarto.', 'Já choveu, e foi no seu bloco.']),
      ],
      [
        memoria('Quero mandar fazer uma *escada*. A que *altura* ela fica?', (v) => `Fica a ${v}, medida pelo topógrafo real.`, 'altura'),
        memoria('Minha pipa não pode bater nela. Qual é a *altura* mesmo?', (v) => `São ${v}, nem um a mais.`, 'altura'),
      ],
      [
        f('Se eu *viajar*, a nuvem *vem* comigo?', 'Vai na frente, para o sol não incomodar Vossa Alteza.',
          ['Não, ela tem medo de estrada.', 'Vai de ônibus, no bagageiro.', 'Ela fica com o síndico do bloco A.']),
        f('E a *manutenção*? Um príncipe não lava *nuvem*.', 'O lavador de nuvens vai toda quinta, de fraque.',
          ['O senhor lava com mangueira mesmo.', 'Nuvem não se lava, fica encardida.', 'Manutenção? Ela dura só até amanhã.']),
        f('Quero *música* quando ela passar. Vocês *incluem*?', 'Quarteto de flautas, tocando em cima dela.',
          ['Só se o senhor assobiar.', 'Música assusta nuvem, está proibido.', 'Temos um disco riscado, serve?']),
      ],
      [
        f('Antes de fechar: a nuvem *jura* *lealdade* a mim?', 'Já jurou, com a mão no vapor e um trovãozinho.',
          ['Ela é leal a quem pagar mais.', 'Nuvem não fala, Alteza.', 'Ela prefere o príncipe do bloco A.']),
        f('Muito bem. O *aluguel* é digno de um *príncipe*?', 'É tão caro que só um príncipe tem coragem de pagar.',
          ['É baratinho, preço popular.', 'Para o senhor eu faço fiado, coitado.', 'Príncipe de verdade teria a própria.']),
        f('Assino com a *pena real*. Falta mais *algum detalhe*?', 'Só a contribuição do algodão, para ela ficar sempre fofinha.',
          ['Falta tudo, nem comecei a pensar.', 'Falta o senhor provar que é príncipe.', 'Caneta comum, por favor, pena borra.']),
      ],
    ],
  },
  {
    id: 'eco',
    titulo: 'Leilão do eco engarrafado',
    vitima: {
      nome: 'Maestro Fúlvio Trovão', descricao: 'Só ouve gravações da própria voz.',
      rosto: { pele: '#efc2a0', cabelo: '#e9e9ea', roupa: '#1d1d22', fundo: '#e3d3f0', corte: 'maestro', oculos: 'redondo' },
    },
    dificuldade: 3,
    nivel: 4,
    premio: [100_000, 300_000],
    reacoes: {
      boa: ['Bravo! Bravíssimo!', 'Isso soou em dó maior.', 'Música para os meus ouvidos!'],
      ruim: ['Desafinou. E feio.', 'Essa resposta foi um prato caindo.', 'Que nota horrorosa foi essa?'],
      demora: ['Pausa longa demais para o meu gosto!', 'O maestro já levantou a batuta...'],
    },
    sorteios: {
      lugar: ['da Gruta do Bocejo', 'do Vale do Soluço', 'da Serra do Ronco', 'do Poço do Cochicho'],
      garrafa: ['garrafa azul', 'garrafa verde', 'garrafa de cristal', 'garrafa de barro'],
      repete: ['três vezes', 'nove vezes', 'vinte vezes', 'cem vezes'],
    },
    abertura: 'Maestro, temos em leilão um eco raríssimo {lugar}, guardado em {garrafa}. Ele repete a sua voz {repete}, sempre mais afinado.',
    etapas: [
      [
        f('E este eco já *ouviu* falar da minha *fama*?', 'Ouviu e repetiu: "fama, fama, fama".',
          ['Nunca, tive que explicar quem era.', 'Ouviu falar mal, mas relevou.', 'Ele é surdo de um lado.']),
        f('Um *eco* digno da minha *voz*? Duvido que exista.', 'Este é o único que pediu para ser seu, maestro.',
          ['Existe aos montes, qualquer parede faz.', 'Ele prefere vozes mais afinadas.', 'Duvida bem, eu também duvido.']),
        f('Quem foi o *último dono*? Não aceito eco *usado*.', 'Nunca foi usado: está novinho, sem um "alô" sequer.',
          ['Era de um feirante muito rouco.', 'Usadíssimo, já vem com chiado.', 'Era meu, mas enjoei dele.']),
      ],
      [
        memoria('Um conhecedor pergunta a *origem*. De *onde* vem esse eco?', (v) => `É o legítimo eco ${v}, colhido na madrugada.`, 'lugar'),
        memoria('Já tive eco de montanha e não gostei. Este é de *onde*?', (v) => `Este é ${v}, maestro. Outra categoria.`, 'lugar'),
      ],
      [
        f('Ele *desafina*? Eu não perdoo nota *torta*.', 'Ele desentorta a nota antes de devolver.',
          ['Desafina bastante, mas é simpático.', 'Só quando o senhor canta.', 'Torta é a garrafa, já vou avisando.']),
        f('E se a *rolha* soltar? O eco *foge*?', 'Foge, mas volta sozinho, repetindo o caminho.',
          ['Aí ele vira vento e acabou.', 'A rolha já veio solta, acontece.', 'Não tem rolha, está destampada.']),
        f('Posso *abrir* durante o *concerto*?', 'Deve! Abra no último agudo e a plateia desmaia.',
          ['Nunca abra, ele só fica bonito fechado.', 'Pode, mas ninguém vai notar.', 'Abra em casa, longe das pessoas.']),
      ],
      [
        memoria('Minha adega é organizada por *recipiente*. Em que *garrafa* ele está?', (v) => `Em ${v}, deitada para não perder o grave.`, 'garrafa'),
        memoria('O carregador precisa reconhecer o *frasco*. Como é a *garrafa*?', (v) => `É uma ${v}, com o seu rosto no rótulo.`, 'garrafa'),
      ],
      [
        memoria('Quantas *vezes* ele *repete* a minha voz magnífica?', (v) => `Repete ${v}, e pede bis.`, 'repete'),
        memoria('Preciso *ensaiar* as pausas. São quantas *repetições*?', (v) => `São ${v}, contadas pelo metrônomo.`, 'repete'),
      ],
      [
        f('Os *críticos* vão falar de *mim* ou do eco?', 'Do senhor, e o eco repete os elogios.',
          ['Do eco, ele é a estrela.', 'De ninguém, eles vão dormir.', 'Os críticos preferem silêncio.']),
        f('Meu *rival*, o tenor Gaspar, também deu *lance*?', 'Deu, mas o eco ouviu a voz dele e se escondeu.',
          ['Gaspar já levou, chegou antes.', 'Gaspar canta melhor, vou ser sincero.', 'Que rival? O senhor é o único interessado.']),
        f('Outros *colecionadores* querem? Preciso *vencer* este leilão.', 'Sete querem, mas só um tem voz de trovão.',
          ['Ninguém quer, pode ficar tranquilo.', 'Já venceram, eu só ligo para avisar.', 'Leilão? Achei que era rifa.']),
      ],
      [
        f('*Vendido* para mim? Quero *aplausos* já.', 'Vendido! Escute: o eco já está batendo palmas.',
          ['Ainda não, volte ano que vem.', 'Vendido para o Gaspar.', 'Aplauso não tem, estou com as mãos ocupadas.']),
        f('*Dou-lhe uma*... Qual é o *lance* de um gênio?', 'O maior da noite, para o eco repetir o valor com orgulho.',
          ['Um lance pequeno, o eco nem é bom.', 'Gênio não paga, então nada feito.', 'Qualquer moeda, estou com pressa.']),
        f('Quero um *certificado* com a minha *assinatura* em destaque.', 'Vem lido em voz alta, e o eco assina embaixo.',
          ['Certificado eu desenho aqui rapidinho.', 'Só com a assinatura do Gaspar.', 'Não tem, confie em mim.']),
      ],
    ],
  },
  {
    id: 'bocejo',
    titulo: 'Patente do bocejo',
    vitima: {
      nome: 'Comendador Plínio Pavão', descricao: 'Aplaude o próprio reflexo toda manhã.',
      rosto: { pele: '#b9784f', cabelo: '#1f8a6d', roupa: '#3b2a7a', fundo: '#c9f0e0', corte: 'plumas', bigode: true },
    },
    dificuldade: 3,
    nivel: 5,
    premio: [300_000, 900_000],
    reacoes: {
      boa: ['Abri a cauda de tanta alegria!', 'Meu reflexo também aprovou.', 'Que ideia digna de mim!'],
      ruim: ['Essa resposta me deu sono. Do ruim.', 'Meu espelho fez careta.', 'Você falou isso sem nem me elogiar?'],
      demora: ['Uaaah... ainda está aí?', 'Já me admirei duas vezes e nada!'],
    },
    sorteios: {
      inventor: ['Dona Sonolina', 'Seu Cochilo', 'Mestre Pestana', 'Tia Soneca'],
      duracao: ['seis segundos', 'onze segundos', 'um minuto inteiro', 'três suspiros'],
      som: ['de trombone', 'de porta rangendo', 'de baleia', 'de chaleira'],
    },
    abertura: 'Comendador, a patente do bocejo está à venda! Foi criada por {inventor}, dura {duracao} e tem som {som}. Quem bocejar vai ter que agradecer ao senhor.',
    etapas: [
      [
        f('*Dono* do *bocejo*? Do mundo inteiro?', 'De todos, inclusive os de segunda-feira.',
          ['Só do seu, e olhe lá.', 'De metade; a outra é do vizinho.', 'Do mundo não, só da sua rua.']),
        f('Por que oferecer para *mim*? Vivo *ocupado* me admirando.', 'Porque até o seu bocejo tem elegância.',
          ['Porque o senhor dá sono em todo mundo.', 'Porque ninguém mais atendeu.', 'Então continue, eu ligo outro dia.']),
      ],
      [
        memoria('Quero um retrato na sala. *Quem* *inventou* o bocejo?', (v) => `Foi ${v}, numa tarde de chuva.`, 'inventor'),
        memoria('Meu biógrafo pergunta o *nome* do *inventor*.', (v) => `Anote: ${v}, com letra caprichada.`, 'inventor'),
      ],
      [
        f('E se alguém bocejar *escondido*, atrás da *mão*?', 'O Fiscal do Sono percebe pelo olho lacrimejando.',
          ['Aí não tem jeito, a pessoa escapou.', 'Com a mão pode, é liberado.', 'O senhor é que pede desculpa.']),
        f('Mas bocejo *pega*! Se um boceja, *todos* bocejam.', 'Por isso é tão valioso: ele se espalha sozinho.',
          ['Então é melhor cancelar, que perigo.', 'Pega nada, isso é lenda.', 'Pega, e a culpa vai ser sua.']),
      ],
      [
        memoria('Vou *cronometrar* o meu. Quanto *tempo* dura o oficial?', (v) => `Dura ${v}, nem uma piscada a mais.`, 'duracao'),
        memoria('O clube quer ensaiar. Qual é a *duração* *certa*?', (v) => `O certo é ${v}, do começo ao fim.`, 'duracao'),
      ],
      [
        memoria('E o *barulho* patenteado? Quero *imitar* no jantar.', (v) => `É som ${v}, com tremidinha no final.`, 'som'),
        memoria('Minha cantora vai gravar. Que *som* o *bocejo* faz?', (v) => `Faz som ${v}. Nem precisa de microfone.`, 'som'),
      ],
      [
        f('E o *espirro*? Também quero ser *dono* dele.', 'O espirro já tem dono, mas o soluço fica livre mês que vem.',
          ['Pode pegar, espirro é de graça.', 'Espirro é nojento, igual a essa ideia.', 'O senhor já tem coisa demais.']),
        f('Como vão saber que o bocejo é *meu*? Exijo *crédito*.', 'Todo bocejo vai terminar com "aaah, Comendador".',
          ['Não vão saber, é segredo.', 'Vão achar que é meu.', 'Cada um põe o nome que quiser.']),
      ],
      [
        f('E o *preço*? Se for *barato*, nem me interessa.', 'É o mais caro da prateleira dos sonhos.',
          ['Baratíssimo, está em promoção.', 'Leve dois e pague um.', 'O que tiver no bolso serve.']),
        f('Fechado! Como se *comemora* algo desse *tamanho*?', 'Com um bocejo coletivo, de pé, na praça.',
          ['Não se comemora, vá dormir.', 'Com café forte, para ninguém bocejar.', 'Cada um na sua casa, em silêncio.']),
      ],
    ],
  },
  {
    id: 'lua',
    titulo: 'Camarote na Lua',
    vitima: {
      nome: 'Magnata Otávio Cifrônio', descricao: 'Comprou três ilhas e já perdeu duas.',
      rosto: { pele: '#f4cfae', cabelo: '#c9c9cc', roupa: '#14532d', fundo: '#27355e', corte: 'careca', bigode: true, oculos: 'escuro' },
    },
    dificuldade: 4,
    nivel: 6,
    premio: [1_000_000, 5_000_000],
    reacoes: {
      boa: ['Gostei. Dobre o tamanho!', 'Agora estou até flutuando!', 'Isso vale mais que a minha ilha.'],
      ruim: ['Já perdi ilha com conversa melhor.', 'Isso tem cheiro de queijo velho.', 'Meu chofer inventa história melhor que essa.'],
      demora: ['Cada segundo meu custa uma lancha!', 'Alô? Você já está na Lua?'],
    },
    sorteios: {
      cratera: ['Cratera do Pastel', 'Cratera da Pamonha', 'Cratera do Brigadeiro', 'Cratera da Coxinha'],
      vizinho: ['um astronauta seresteiro', 'um dragão vegetariano', 'uma vaca saltadora', 'um coelho confeiteiro'],
      subida: ['de elevador', 'de estilingue', 'de escada rolante', 'de balanço gigante'],
      festa: ['Baile da Poeira', 'Festival do Pulo Lento', 'Rodeio de Meteoro', 'Bingo da Gravidade'],
    },
    abertura: 'Magnata, sobrou um camarote na Lua! Fica na {cratera}, ao lado de {vizinho}. O senhor sobe {subida} e chega a tempo do {festa}.',
    etapas: [
      [
        f('Camarote na *Lua*? E a *vista*, presta?', 'Dá para ver a Terra inteira, e ela vê o senhor.',
          ['A vista é para o muro dos fundos.', 'Não dá para ver nada, é escuro.', 'Presta, se o senhor levar a janela.']),
        f('Já perdi *duas ilhas*. A Lua também *some*?', 'Some uma vez por mês, mas volta sempre ao lugar.',
          ['Some, e nunca mais aparece.', 'Quem perde ilha perde até a Lua.', 'Provavelmente, eu nem olharia.']),
      ],
      [
        memoria('Meu chofer quer o *endereço*. Em que *cratera* fica?', (v) => `Na ${v}, a segunda depois da poeira.`, 'cratera'),
        memoria('Vou mandar bordar nas toalhas. Qual é a *cratera*?', (v) => `Borde "${v}" em fio de prata.`, 'cratera'),
      ],
      [
        f('Lá falta *ar*, não falta? Gosto de *respirar* bem.', 'O camarote tem ar de montanha, servido em taça.',
          ['Falta, mas a gente se acostuma.', 'O senhor prende o fôlego e pronto.', 'Respirar é opcional no pacote.']),
        f('E a *gravidade*? Não quero o meu *caviar* flutuando.', 'Ele flutua direto até a boca: é serviço de luxo.',
          ['Flutua e suja o teto, paciência.', 'Leve sanduíche, que pesa mais.', 'Caviar é proibido, só pastel.']),
      ],
      [
        memoria('Não me misturo com qualquer um. *Quem* é o *vizinho*?', (v) => `É ${v}, de família muito tradicional.`, 'vizinho'),
        memoria('Vou levar um presente. Quem *mora* ao *lado*?', (v) => `Mora ${v}. Adora visita com hora marcada.`, 'vizinho'),
      ],
      [
        memoria('E *como* eu *subo*? Tenho medo de foguete.', (v) => `O senhor sobe ${v}, sem foguete nenhum.`, 'subida'),
        memoria('Minhas malas são pesadas. Como elas *sobem* até *lá*?', (v) => `Sobem ${v}, no colo do ajudante.`, 'subida'),
      ],
      [
        memoria('O que diz o convite? Qual é a *festa* de *estreia*?', (v) => `É o ${v}, traje a rigor e bota pesada.`, 'festa'),
        memoria('Vou alugar um traje. Para qual *evento* é, afinal?', (v) => `Para o ${v}. O senhor abre a pista.`, 'festa'),
      ],
      [
        f('Tenho *concorrentes*? Quero pagar *mais* que eles.', 'Tem dois, e os dois já morrem de inveja do senhor.',
          ['Não tem, ninguém quis.', 'Tem, e eles são mais ricos.', 'Pague menos, está sobrando camarote.']),
        f('Pago *milhões*! Mas quero a Lua *cheia* na inauguração.', 'Cheia, polida e virada para o seu lado.',
          ['Vai ser minguante, combina com o senhor.', 'Ela vem pela metade, é promoção.', 'Cheia não dá, está em obra.']),
      ],
    ],
  },
];

/** Perguntas que podem aparecer no meio de qualquer ligação. */
export const IMPREVISTOS: readonly Fala[] = [
  f('Que *latido* é esse aí no *fundo*?', 'É o nosso gerente, ele late quando fica animado.',
    ['Que latido? Não ouvi... au!', 'É um cachorro, estou na rua.', 'É fome, ainda não almocei.']),
  f('Você está *rindo*? Ouvi uma *risada*.', 'É a máquina de café, ela sente cócegas.',
    ['Estou, não consegui segurar.', 'Foi a turma aqui, rindo de você.', 'Era choro, está tudo dando errado.']),
  f('Ouvi uma *moto* *empinando*! Onde você está?', 'É o nosso mensageiro, ele só chega em grande estilo.',
    ['Na garupa, segurando firme.', 'É a minha, vou ter que correr.', 'Moto nenhuma, foi a minha barriga.']),
  f('Está com *eco*... Você ligou de uma *caverna*?', 'É o salão de mármore, de tão grande que é.',
    ['Liguei do banheiro, é mais fresquinho.', 'Estou debaixo da mesa.', 'É caverna sim, aluguei barato.']),
  f('Que barulho de *papel* é esse? Está *lendo*?', 'Estou abanando o seu diploma, a tinta está fresca.',
    ['Estou, e perdi a página.', 'É o embrulho do meu pastel.', 'Estou, e a letra é péssima.']),
  f('Como vou *confiar* em alguém com essa *voz*?', 'É voz de locutor de rodeio, feita para dar boa notícia.',
    ['Não confie, eu também não confiaria.', 'Essa voz nem é minha.', 'Então desligue, tanto faz.']),
  f('Tem um *galo* cantando aí? A esta *hora*?', 'É galo importado, ele segue o horário de lá.',
    ['É o almoço, já vou resolver.', 'Que horas são? Estou atrasado!', 'Era eu, tentando cantar.']),
  f('Alguém gritou "*dominó*"! Isso é *sério*?', 'É o nosso alarme: avisa que tem cliente importante na linha.',
    ['Desculpe, é a minha vez de jogar.', 'Sério não é, mas é divertido.', 'Grite de volta que eles param.']),
];
