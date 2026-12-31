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
  /** Tempo para responder (s), por dificuldade: 1, 2 e 3. */
  tempo: [0, 17, 14, 12],
  /** Quanto a desconfiança sobe com uma resposta errada, por dificuldade (de 0 a 100). */
  errada: [0, 34, 36, 40],
  /** Quanto sobe quando o tempo acaba. */
  demora: 22,
  /** Quanto uma resposta certa acalma a pessoa. */
  acalma: 8,
  /** Parte da confiança garantida mesmo respondendo no último segundo (0 a 1). */
  confiancaLenta: 0.5,
  /** Responder antes desta fração do tempo já vale confiança total. */
  fracaoRapida: 0.45,
  /** Pausa para a reação da pessoa antes da próxima fala (s). */
  reacao: 1.3,
  /** Letras por segundo da fala digitada. */
  letrasPorSegundo: 55,
} as const;

/** Maestria, valores e o risco de ligar sem parar. */
export const QG = {
  /** Cada título pede este total de ligações bem-sucedidas. */
  maestria: [
    { nome: 'Aprendiz', golpes: 0 }, { nome: 'Conversador', golpes: 2 }, { nome: 'Lábia boa', golpes: 5 },
    { nome: 'Enrolador', golpes: 9 }, { nome: 'Artista', golpes: 14 }, { nome: 'Mestre da prosa', golpes: 20 },
    { nome: 'Lenda do bairro', golpes: 28 },
  ],
  /** Prêmio (R$): do primeiro ao último título, o menor e o maior valor. */
  pisoInicial: 1000,
  pisoFinal: 9000,
  tetoInicial: 3000,
  tetoFinal: 20000,
  /** Parte da faixa que cada dificuldade alcança. */
  partePorDificuldade: [0, 0.6, 0.8, 1],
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

export interface Historia {
  id: string;
  titulo: string;
  vitima: { nome: string; descricao: string };
  dificuldade: 1 | 2 | 3;
  /** Listas de onde saem os valores de cada ligação. Pelo menos 4 itens. */
  sorteios: Readonly<Record<string, readonly string[]>>;
  /** O que você diz ao abrir a ligação. É aqui que os detalhes aparecem. */
  abertura: string;
  /** Cada etapa tem variações; uma é sorteada. */
  etapas: readonly (readonly Fala[])[];
}

export const REACOES = {
  boa: ['Hum... faz todo o sentido.', 'Agora sim, falou a minha língua!', 'Claro, claro. Eu já imaginava.', 'Que organização impecável!'],
  ruim: ['Como é que é?', 'Isso não bate com nada...', 'Estou achando isso muito esquisito.', 'Você está lendo isso de algum lugar?'],
  demora: ['Alô? Ainda está aí?', 'Meu tempo vale ouro, literalmente.', 'Que silêncio suspeito...'],
} as const;

const f = (texto: string, certa: string, erradas: readonly [string, string, string], lembra?: string): Fala =>
  lembra ? { texto, certa, erradas, lembra } : { texto, certa, erradas };

/** Quatro frases iguais em que só muda o valor sorteado: teste de memória. */
const memoria = (texto: string, resposta: (v: string) => string, chave: string): Fala =>
  f(texto, resposta(`{${chave}}`), [resposta(`{${chave}~1}`), resposta(`{${chave}~2}`), resposta(`{${chave}~3}`)], chave);

export const HISTORIAS: readonly Historia[] = [
  {
    id: 'capivara',
    titulo: 'A capivara premiada',
    vitima: { nome: 'Dr. Narciso Pedestal', descricao: 'Coleciona estátuas de si mesmo. Já tem 43.' },
    dificuldade: 1,
    sorteios: {
      nome: ['Clotilde', 'Genoveva', 'Filomena', 'Dorotéia', 'Marilene'],
      talento: ['toca sanfona', 'joga dominó', 'declama poesia', 'dança forró'],
    },
    abertura: 'Parabéns, doutor! O senhor foi escolhido para receber a capivara premiada {nome}, a única do mundo que {talento}.',
    etapas: [
      [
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
        f('E há alguma *taxa*? Não que me falte *dinheiro*, evidentemente.', 'Só a taxa do tapete vermelho: ela não pisa em chão comum.',
          ['O senhor não teria dinheiro para isso.', 'Taxa nenhuma, pode esquecer que eu liguei.', 'Depende, quanto o senhor tem em casa agora?']),
        f('Quanto custa o *transporte*? Exijo algo à *minha altura*.', 'Vai de limusine com ar-condicionado. O senhor só cobre a gorjeta do chofer.',
          ['Ela vai de carroça, que é mais baratinho.', 'O senhor vem buscar a pé.', 'Transporte? Não pensei nessa parte.']),
      ],
    ],
  },
  {
    id: 'ipe',
    titulo: 'Taxa de sombra de ipê',
    vitima: { nome: 'Valentina Cristalina', descricao: 'Influenciadora de lustres. Só anda em lugar iluminado.' },
    dificuldade: 1,
    sorteios: {
      cor: ['amarelo', 'roxo', 'branco', 'cor-de-rosa'],
      tempo: ['quarenta minutos', 'duas horas', 'uma tarde inteira', 'sete minutos'],
    },
    abertura: 'Boa tarde! Aqui é da Sociedade Amigos da Sombra. A senhora descansou {tempo} debaixo de um ipê {cor} sem pagar a taxa de sombra.',
    etapas: [
      [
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
        f('E se eu me *recusar*? O *ipê* vai fazer o quê?', 'Ele fica magoado e só derruba flor no cabelo da vizinha.',
          ['Aí eu desligo e deixo para lá.', 'O ipê vai até a sua casa andando.', 'Nada. Ninguém nunca pagou mesmo.']),
        f('Quero algo *exclusivo* em troca. O que a *vizinha* não tem?', 'Sombra com o seu nome, em formato de lustre.',
          ['A vizinha já tem tudo, desista.', 'Uma sombra usada, com desconto.', 'Exclusivo não temos, é tudo igual.']),
      ],
    ],
  },
  {
    id: 'disco',
    titulo: 'Consórcio de disco voador',
    vitima: { nome: 'Barão Teobaldo Ostra', descricao: 'Tem 14 lanchas. Nenhuma saiu da garagem.' },
    dificuldade: 2,
    sorteios: {
      modelo: ['Pires Turbo', 'Tampa 3000', 'Frigideira Plus', 'Bandeja Luxo'],
      planeta: ['Saturno', 'Netuno', 'Júpiter', 'Marte'],
      piloto: ['Zorbinho', 'Glub-Glub', 'Tio Verde', 'Capitão Antena'],
    },
    abertura: 'Barão, o senhor foi contemplado no consórcio de disco voador! É o modelo {modelo}, vem direto de {planeta}, e o piloto {piloto} já está de malas prontas.',
    etapas: [
      [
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
        f('Falta alguma *parcela*? Quero *exibir* isso no domingo.', 'Só a última: a do polimento, para brilhar no domingo.',
          ['Faltam 900 parcelas, sente-se.', 'Domingo não dá, o disco tira folga.', 'Não falta nada. Nem o disco existe.']),
        f('E o *combustível*? Aposto que é coisa *cara*.', 'É pó de estrela premium, o mais caro que existe.',
          ['Barato, funciona com água da torneira.', 'Vai empurrando que pega.', 'Combustível o senhor resolve sozinho.']),
      ],
    ],
  },
  {
    id: 'olho-gordo',
    titulo: 'Seguro contra olho gordo',
    vitima: { nome: 'Maximiliano Topete', descricao: 'Jura que o mundo inteiro inveja o cabelo dele.' },
    dificuldade: 2,
    sorteios: {
      grau: ['nível abóbora', 'nível melancia', 'nível jaca', 'nível coco'],
      amuleto: ['um galo de gesso', 'uma arruda de crochê', 'um sapo de óculos', 'uma ferradura de pelúcia'],
      hora: ['onze e meia', 'seis da tarde', 'três da manhã', 'dez e quinze'],
    },
    abertura: 'Seu Maximiliano, nosso radar apitou! Tem um olho gordo {grau} em cima do seu topete, sempre às {hora}. O seguro completo inclui {amuleto}.',
    etapas: [
      [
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
        f('Tenho *pressa*! Quando *começa* a valer?', 'Assim que o senhor pentear o topete para a esquerda.',
          ['Daqui a uns onze anos.', 'Já acabou, era só até ontem.', 'Pressa por quê? Relaxe, está tudo bem.']),
        f('Existe um plano *superior*? Não uso nada *básico*.', 'Existe o Plano Topete Imperial, com guarda-costas de pente.',
          ['Só o básico, igual ao de todo mundo.', 'O superior é para gente mais bonita.', 'Existe, mas o senhor não alcança.']),
      ],
    ],
  },
  {
    id: 'nuvem',
    titulo: 'Aluguel de nuvem particular',
    vitima: { nome: 'Príncipe Astolfo do Condomínio', descricao: 'Coroou a si mesmo no salão de festas, bloco B.' },
    dificuldade: 3,
    sorteios: {
      formato: ['de cisne', 'de trono', 'de pão de queijo', 'de bigode'],
      nome: ['Fofucha', 'Algodão IV', 'Dona Neblina', 'Nimbinho'],
      altura: ['doze andares', 'trinta palmos', 'dois coqueiros', 'cinco girafas'],
    },
    abertura: 'Alteza, sua nuvem particular está liberada! Ela se chama {nome}, tem formato {formato} e flutua a {altura} do chão.',
    etapas: [
      [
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
        f('E a *manutenção*? Um príncipe não lava *nuvem*.', 'O lavador de nuvens vai toda quinta, de fraque.',
          ['O senhor lava com mangueira mesmo.', 'Nuvem não se lava, fica encardida.', 'Manutenção? Ela dura só até amanhã.']),
        f('Quero *música* quando ela passar. Vocês *incluem*?', 'Quarteto de flautas, tocando em cima dela.',
          ['Só se o senhor assobiar.', 'Música assusta nuvem, está proibido.', 'Temos um disco riscado, serve?']),
      ],
      [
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
    vitima: { nome: 'Maestro Fúlvio Trovão', descricao: 'Só ouve gravações da própria voz.' },
    dificuldade: 3,
    sorteios: {
      lugar: ['da Gruta do Bocejo', 'do Vale do Soluço', 'da Serra do Ronco', 'do Poço do Cochicho'],
      garrafa: ['garrafa azul', 'garrafa verde', 'garrafa de cristal', 'garrafa de barro'],
      repete: ['três vezes', 'nove vezes', 'vinte vezes', 'cem vezes'],
    },
    abertura: 'Maestro, temos em leilão um eco raríssimo {lugar}, guardado em {garrafa}. Ele repete a sua voz {repete}, sempre mais afinado.',
    etapas: [
      [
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
        f('Meu *rival*, o tenor Gaspar, também deu *lance*?', 'Deu, mas o eco ouviu a voz dele e se escondeu.',
          ['Gaspar já levou, chegou antes.', 'Gaspar canta melhor, vou ser sincero.', 'Que rival? O senhor é o único interessado.']),
        f('Outros *colecionadores* querem? Preciso *vencer* este leilão.', 'Sete querem, mas só um tem voz de trovão.',
          ['Ninguém quer, pode ficar tranquilo.', 'Já venceram, eu só ligo para avisar.', 'Leilão? Achei que era rifa.']),
      ],
      [
        f('*Dou-lhe uma*... Qual é o *lance* de um gênio?', 'O maior da noite, para o eco repetir o valor com orgulho.',
          ['Um lance pequeno, o eco nem é bom.', 'Gênio não paga, então nada feito.', 'Qualquer moeda, estou com pressa.']),
        f('Quero um *certificado* com a minha *assinatura* em destaque.', 'Vem lido em voz alta, e o eco assina embaixo.',
          ['Certificado eu desenho aqui rapidinho.', 'Só com a assinatura do Gaspar.', 'Não tem, confie em mim.']),
      ],
    ],
  },
];
