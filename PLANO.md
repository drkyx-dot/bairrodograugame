# Plano do Bairro do Grau

Uma fase por vez. Cada fase só termina com `npm run build` e `npm test` sem erros.
A próxima começa quando você escrever "próxima fase".

**Situação atual:** fases 1 a 10, rodada "mundo vivo", golpes do QG refeitos e etapas 1 a 8 do visual prontas; aguardam seu teste. Próxima: otimização final.

## Fase 1: Base (pronta)
- [x] Projeto com Vite, TypeScript strict, Three.js, Rapier e Vitest
- [x] Física em passo fixo de 1/60 s, com interpolação no desenho
- [x] Teclado, mouse travado (pointer lock) e gamepad, com tabela de teclas em `src/config/controles.ts`
- [x] Câmera em terceira pessoa que não atravessa paredes, com 3 distâncias (C)
- [x] Personagem provisório, feito por código, que anda, corre e pula
- [x] Pista de testes: escada, rampas, blocos, beco e cobertura
- [x] Telas de carregamento, menu, pausa e erro; contador de FPS (F3)
- [x] Testes do loop, da entrada, do movimento, do personagem e da câmera

## Fase 2: Moto (pronta)
- [x] Física do grau separada do desenho, com os números do protótipo e testes
- [x] Pilotar: acelerar, frear, curvar, inclinar; colisão com a pista
- [x] F sobe e desce, R chama a moto, C troca a câmera
- [x] Medidor de equilíbrio, velocímetro, tempo e pontos do grau
- [x] Queda com ragdoll do piloto
- [x] Som do motor com Web Audio
- [x] Carregador de modelos .glb com progresso, e moto provisória por código se faltar modelo
- [x] Depois do básico: RL, grau em pé no banco, sem uma das mãos e em curva

## Fase 3: Cidade (pronta)
- [x] Bairro de 6x6 quarteirões com o traçado do protótipo
- [x] Casas, comércio, postes com fios, ipês, praça, campinho e morro
- [x] Colisão, blocos carregados por distância, InstancedMesh e LOD
- [x] Minimapa e mapa grande (M)
- [x] Sombras em cascata, bloom leve e qualidade baixa, média e alta

## Fase 4: Vida (pronta, com o escopo que você mudou)
- [x] Carros e motos no trânsito, com mão de direção, vez no cruzamento, buzina e freada
- [x] Carros dirigíveis: estacionados ou do trânsito
- [x] Roubar moto ou carro e vender no desmanche
- [x] QG com ligações de humor: escolher a resposta certa pelas palavras-chave
- [x] Viaturas e grupos de 2 a 3 motos da polícia em patrulha
- [x] A polícia persegue quem ela vê sem capacete, ou depois da ligação de quem foi roubado
- [x] Bônus por tirar fina
- [x] Queda: a moto cai de verdade, e o piloto levanta onde caiu, com animação
- [x] Pedestres (adiados a seu pedido na época; feitos em 02/01/2027, ver a rodada "gente na rua")

## Fase 5: Economia (pronta)
- [x] Dinheiro: grau pousado, entregas, desafios, desmanche e QG
- [x] Entregas com prazo, gorjeta e pedido que amassa na queda
- [x] 18 desafios, com a lista na pausa
- [x] Save versionado no navegador, com conserto de dados e cópia se não der para ler
- [x] Oficina com 5 motos, 8 cores, 5 rodas, 3 escapamentos e 3 melhorias

## Fase 6: Polícia, delegacia e motos novas (pronta)
- [x] 6 estrelas, cada uma com mais policiais, mais velocidade e reforço mais rápido
- [x] Estrelas pela gravidade do crime; sobem ao fugir à vista e ao derrubar policial
- [x] Motoqueiros caem, levantam e voltam para a moto; a moto caída pode ser roubada
- [x] Bloqueios a partir de 3 estrelas, com viaturas, cones e cavaletes que voam
- [x] Delegacia: boletim, multas por crime, R$ 800 sem CNH (a CNH agora sai na autoescola)
- [x] Golpes do QG: grade com 8, de R$ 1 mil a R$ 5 milhões, liberados pela maestria; ligação com o personagem gesticulando, comemoração da Tropa do 7 e mais R$ 1.000 no golpe perfeito; espera e invasão da PF continuam
- [x] 15 motos (10 novas) e som próprio por cilindrada, cilindros e marcha

## Fase 7: Missões (pronta)
- [x] Celular (T): apps de missões, entregas e passageiros; nada começa sem o jogador aceitar
- [x] 10 missões com 10 personagens, conversas, marcadores e prêmios (dinheiro, CNH e motos)
- [x] Prazos, corrida, carga que não pode cair, fuga da polícia e missão de carro
- [x] Progresso das missões no save (versão 3)

## Fase 8: Mundo maior (pronta)
- [x] Bairro de 7x7 quarteirões; Avenida das Palmeiras com pista expressa, canteiro e prédios
- [x] Morro do Varal: ladeira, 6 vielas, 24 lances de escadaria e mirante
- [x] Avenida Beira-Mar, calçadão, praia e mar; Estrada da Serra em volta, com subidas e curvas
- [x] Trânsito na avenida e na estrada; polícia persegue em todas as áreas; R e mapa funcionam nelas
- [x] Dia e noite (um dia a cada 24 minutos), com postes, janelas, faróis, lua e estrelas
- [x] Chuva com trovão, neblina e chão molhado, que freia e vira menos
- [x] Hora e tempo podem ser escolhidos no menu de pausa

## Fase 9: Acabamento (pronta)
- [x] Direção refeita: guidão, garfo, farol, espelhos, para-lama e roda da frente viram juntos no eixo do garfo, e a curva
  sai do ângulo da roda (`vehicles/direcao.ts` tem a conta, `vehicles/garfo.ts` o eixo); vale também para as motos do trânsito
- [x] Modelos e animações melhores: moto, capacete e personagem; subir na moto, pé no chão ao parar, corpo e cabeça na curva
- [x] Partículas e marcas de pneu (`world/particulas.ts`, `gameplay/efeitos.ts`) e efeitos sonoros por código (`core/efeitos-sonoros.ts`)
- [x] Menus novos, opções de som e câmera, tela para trocar teclas e tutorial (`gameplay/tutorial.ts`)

## Fase 10: Entrega
- [x] Otimização: 60 FPS em 1080p nas três qualidades, medidos em uma placa dedicada (RX 5500 XT)
- [ ] Conferir os 60 FPS num computador com vídeo integrado (não havia um para testar)
- [x] Versão web: instala pelo navegador e abre sem internet (como publicar: `PUBLICAR.md`)
- [x] Motos com esqueleto próprio: medidas, rodas, garfo, motor e carroceria de cada uma em `src/config/motos.ts`
- Adiado a pedido: aplicativo de PC com Tauri ou Electron. Por enquanto o jogo é só web.

## Rodada extra: mundo vivo (pronta)
- [x] Mapa com mouse: arrastar, zoom, clicar para marcar, lista de lugares e filtros
- [x] GPS: rota pelas ruas no minimapa e no mapa grande, com aviso da próxima curva
- [x] Pássaros
- [x] Física nas coisas da rua; árvore e poste caem com batida forte de carro
- [x] Voo do piloto conforme a velocidade da batida
- [x] Carro e moto amassam e perdem peças; conserto na oficina
- [x] Casa do personagem: o jogo começa nela, com a moto do lado de fora
- [x] Roupas para trocar em casa

## Rodada extra: jogar no celular (pronta, falta aparelho de verdade)
- [x] Controles de toque para andar, moto, grau e carro, com tamanho, transparência, canhoto e vibração nas opções
- [x] Telas ajustadas de 320x568 a 1366x1024, com convite para tela cheia e para girar o aparelho
- [x] Qualidade "Muito baixa" e escolha automática da qualidade no celular
- [x] Erro de WebGL ao abrir em alguns celulares: o jogo insiste e, se preciso, recarrega sozinho (falta confirmar nos aparelhos que davam erro)
- [x] HUD novo: painel da moto com equilíbrio, giro, velocidade e marcha juntos; ícones, avisos em placa e recorde do grau
- [ ] Conferir em celular de verdade: velocidade, sensação do grau no dedo, iPhone

## Depois da fase 10: visual mais realista, em etapas
Uma etapa por vez, com fotos de antes e depois e a mesma meta de FPS. A ordem pode mudar.
- [x] Etapa 1, luz e céu: nuvens, reflexo do céu nos materiais, sombra de contato, cores e exposição por hora do dia
- [x] Etapa 2, chão: asfalto gasto com remendos e rachaduras, calçada, meio-fio, poças e sujeira
- [x] Etapa 3, casas: reboco, tijolo aparente, telhas, portões, janelas com fundo, fios e caixas-d'água
- [x] Etapa 4, motos: verniz que espelha o céu, sulcos do pneu, disco furado, corrente, farol com refletor, luz de freio, painel que funciona, tampas arredondadas, cabos e parafusos; pilotos do trânsito com o corpo novo
- [x] Etapa 5, pessoas: esqueleto com punho e tornozelo, corpo em uma malha só que dobra nas juntas, roupa com dobras, rosto e mãos
- [x] Etapa 6, carros e viaturas: lataria curva com verniz e poeira, vidro que reflete, para-choque e faróis com desenho, placa, rodas de liga, viatura com quebra-mato, antena e farol de busca
- [x] Etapa 7, natureza: folhas recortadas que balançam, capim em volta do jogador, serra com mato, terra e pedrinhas, morros com mata e pedra, mar com ondas que quebram, areia molhada
- [x] Etapa 8, clima e efeitos: chuva com vento e respingos no chão, raio no céu, neblina rasteira, fumaça e poeira em flocos, borrifo do pneu, postes e vitrines que iluminam tudo em volta, reflexo das lâmpadas no molhado

## Rodada extra: prisão, CNH, radares e cassetete (pronta)

- [x] Prisão em câmera lenta: ajoelha com as mãos na cabeça, um policial chega a pé e aparece "PERDEU EMOCIONADO". Depois vem o boletim da delegacia.
- [x] Autoescola com pátio: a prova da moto (cones, grau curto e tempo) dá a CNH. Não dá mais para comprar a CNH.
- [x] 3 radares (Rua Pé de Manga, avenida e serra): flash, SMS e multa para pagar no app da CNH.
- [x] Policiais de moto com cassetete: emparelham, erguem o braço (o aviso) e derrubam. Sem sangue.
- [x] Otimização: na média e na alta, as sombras de longe são refeitas a cada 2 ou 4 quadros.
- [ ] Conferir em celular de verdade, iPhone, Firefox e vídeo integrado.

## Rodada extra: vídeo no celular, polícia solta e abertura (pronta, falta aparelho de verdade)

- [x] Vídeo que caía ao abrir: shaders e texturas vão para a placa em lotes pequenos, e o jogo espera com calma se o navegador recusar o 3D.
- [x] Cassetete na mão direita durante a perseguição, com o golpe em quatro posições.
- [x] Polícia solta atrás do jogador: cada um com seu lugar, atraso para reagir e curvas mais abertas.
- [x] Tela de abertura com a imagem do autor e barra de progresso.

## Rodada extra: piloto novo e GêS do bairro (pronta)

- [x] Tela de carregamento: saiu a motinha da ponta da barra
- [x] Personagem do jogador refeito a partir da folha do Douglas: corta-vento com capuz, jeans rasgado, tênis cinza e branco, cabelo crespo com degradê, cavanhaque, relógio e capacete grafite
- [x] Rosto novo para todo mundo: olhos, sobrancelhas, boca e barba pintados por pixel; pisca e muda de expressão
- [x] Guarda-roupa com a categoria Barba e as peças novas, grátis
- [x] BWM GêS 1250 refeita com as medidas da folha: tanque largo, abas e radiadores, câmbio, quadro, cardan, para-barro, protetor e bagageiro. Sai branca, azul e vermelha; no "Azul do Bairro" vira a edição com ouro, "Bairro do Grau" e a bandeira no bico
- [x] Pernas por fora do tanque em todas as motos, e jogador com 1,75 m
- [x] Piso da oficina e dos outros locais não cobre mais os pneus
- [x] Ronco da GêS 1250 com gravação de um boxer de verdade (CC0), da marcha lenta ao corte, com estalos ao fechar o acelerador

## Rodada extra: gente na rua

- [x] Pedestres nas calçadas do bairro: andam, conversam, esperam no meio-fio e atravessam na faixa; menos gente à noite e na chuva
- [x] Reações: torcem ou filmam o grau, olham a buzina, pulam da frente e correm de batida. Atingidos, caem, levantam e ligam para a polícia. Sem sangue.
- [x] Buzina do jogador: tecla B, direcional esquerdo do controle e menu Mais no toque

## Rodada extra: tela de início, blitz, furto, helicóptero, chuva, baile e roupas

- [x] Outras 14 motos no nível da GêS e ronco gravado nas de um e de quatro cilindros
- [x] Tela de início animada (nuvens, sol, janelas, farol), sem "R$ 0,00" e "Web game"
- [x] Blitz: revista com diálogo; item ilegal dá multa ou apreensão, da moto também; sem CNH, aviso e depois multa; furar dá 3 estrelas
- [x] Carros e motos estacionados com o marcador "T": minigame da fechadura; se errar, toca o alarme e chamam a polícia
- [x] Helicóptero com 5 e 6 estrelas, com holofote; teto e árvore escondem
- [x] Chuva: muito rápido, ou derrapando muito com o freio traseiro (Shift), a moto escorrega e cai
- [x] Baile funk em algumas noites, em um dos três campinhos: paredão, luzes, gente dançando no ritmo, marca no mapa
- [x] Mais 7 cortes, 5 cores de cabelo, bigode, 15 camisas, 8 calças e bermudas, 5 calçados, 7 chapéus, óculos, correntes e brincos
- [ ] Ouvir os sons e testar em celular de verdade (só dá para fazer com o aparelho)

## Rodada extra: casas, garagem, equipamentos e danças (pronta)

- [x] Seis casas, da Casa da Vó ao Palácio do Grau, compradas pelo celular ou na placa; cada uma guarda mais motos.
- [x] Mais 10 motos e preços maiores; comprar várias e trocar na garagem com F.
- [x] Bag nas costas durante as entregas; retrovisores, escapamentos, baús (em algumas) e outros equipamentos.
- [x] Agachar (X) e 10 danças (G, ou no menu do toque).
- [x] Fim do baile: aplauso, todo mundo vai embora andando, guardam o som e o carro sai.

## Rodada extra: morro, hospital e travadas (pronta, falta aparelho de verdade)

- [x] Entradas do morro vigiadas pelo Bonde do Varal (facção inventada). Sem amizade: aviso, mira, tiros sem sangue, a
  tela escurece e ele acorda na frente do hospital, sem cobrança.
- [x] Amizade (0 a 100, no save): favor e ajuda na festa pelo app Bonde, ou dar grau junto deles. Com 30, entra. Derrubar,
  roubar ou quase atropelar alguém deles tira amizade e deixa o morro desconfiado por um tempo.
- [x] A polícia não sobe nem enxerga dentro do morro: com amizade, é esconderijo.
- [x] Lá dentro: Bar do Varal com gente bebendo, motos dando voltas e guardas.
- [x] Na cidade, ao acaso: grupo dando grau, fuga da polícia e roubo de carro.
- [x] Travadas: modelos montados no carregamento, quadras juntadas aos poucos, minimapa com ícones prontos.

## Rodada extra: suspensão da moto (pronta)

- [x] Duas molas com amortecedor: a frente mergulha na freada, a traseira senta na arrancada, as duas cedem na curva, no
  meio-fio e na queda, e o garfo estica no grau. Garfo, balança, corrente e molas se mexem com as rodas.
- [x] Curso próprio para cada tipo de moto: trail mexe mais; esportiva, custom e scooter, menos.

## Rodada extra: seleção de personagem (pronta)

- [x] Botão "Personagem" do menu abre a tela de seleção, com a arte do autor em camadas animadas: céu, cidade, moto, Miguel e Manu.
- [x] Manu: corpo feminino de verdade no jogo, com rosto, cachos longos, argolas, corta-vento aberto e calça skinny.
- [x] Cada personagem guarda a sua roupa; o que foi comprado serve para os dois. "Trocar de roupa" leva ao guarda-roupa.

## Rodada extra: música do golpe (pronta)

- [x] Golpe bem-sucedido toca `300do7.mp3` a partir de 0:06, até fechar a tela do resultado. O jogo em pausa segura a música.

## Decisões
- Música do golpe: `core/musica-da-vitoria.ts`, com os números em `MUSICA_DO_GOLPE` (`config/golpes.ts`). Enquanto ela toca, o baile fica mudo. Sem internet ela não toca, como a do baile.
- Baile: horas, chance, número de pessoas e música em `config/baile.ts`. `BAILE.musica` diz o arquivo que toca, aos poucos, sem abrir inteiro na memória; sem ele, vale o batidão feito por código (`core/batidao.ts`). Som com mais de 2 MB fica fora da cópia offline. Ele só se monta longe do jogador ou atrás da câmera. Ninguém é atropelado: as pessoas abrem caminho.
- Estampas: `ESTAMPAS`, em `player/material-pessoa.ts`, desenhadas pelo lugar no corpo parado, sem imagem e sem emenda.
- Blitz: lugares e regras em `config/blitz.ts`. Mochila e aviso da CNH ficam no save, sem mudar a versão.
- Furto de estacionados: `config/destravar.ts`. Helicóptero: `config/helicoptero.ts`. Tombo na chuva: `config/escorregar.ts`.
- Luz pintada, sem custo de luz de verdade: `world/luz-somada.ts` (holofote e baile).
- Pedestres: `gameplay/pedestres.ts` tem as regras (grade das calçadas) e `gameplay/pedestres-visual.ts` os corpos, reaproveitados por vaga; números e roupas em `config/pedestres.ts`. Só andam na grade do bairro, não no morro, na praia nem na serra.
- Abertura do vídeo: `Cenario.aquecer` e `core/video.ts`; números em `VIDEO` (`config/qualidade.ts`). Depois de uma queda ao abrir, o jogo volta na qualidade muito baixa.
- Perseguição: `POLICIA.escolta`, `reacao` e `aderencia` (`config/policia.ts`).
- A barra de abertura existe em `index.html` (antes do download) e em `ui/interface.ts` (com progresso); o estilo fica só no `index.html`.
- Prisão, cassetete e folga de quem caiu: `config/policia.ts` (`RENDICAO`, `CASSETETE`). Radares: `config/radares.ts`. Prova: `config/prova.ts`.
- Multa de radar não paga é cobrada na delegacia quando o jogador é preso.
- Sombras de longe: `revezarCascatas` (`world/cenario.ts`) refaz na hora se a câmera girar ou andar mais que `SOMBRA.giroMaximo`/`andarMaximo`.
- Luz dos postes: um mapa visto de cima (`world/mapa-de-luz.ts`) lido por todos os materiais; custa igual com 1 ou 300 postes. Poste derrubado apaga a própria luz.
- Neblina: `world/nevoa.ts` troca a do Three.js antes de criar o renderizador. Material novo feito à mão (sem `fog`) precisa usar `LUZ_E_BRUMA`. Números em `config/clima.ts` (`NEVOA`, `LUZES`, `PINGOS`).
- Respingos da chuva no chão não existem na qualidade "Muito baixa".
- Árvores: `perto` (cidade), `medio` (serra e arredores) e `longe` (sem textura, entra na malha única da quadra). A sombra usa só um terço dos ramos. A folha de desenhos é feita por código em `world/folhas-textura.ts`.
- Chão de fora (mato, terra, areia): `MaterialSolo` desenha tudo pela posição no mundo; verde vira grama e marrom vira terra, conforme a cor do vértice.
- Capim: `world/grama.ts` planta só em volta do jogador, sempre igual no mesmo ponto; no "Muito baixa" não existe. Alcance em `config/natureza.ts` (`CAPIM`).
- Mar e areia usam a mesma conta (`VAI_E_VEM`) para a onda que sobe. As ondas são só visuais: a física continua igual.
- Golpes: valor, dificuldade, maestria exigida, rosto e reações de cada um ficam em `config/golpes.ts`. Os imprevistos entram no meio de qualquer ligação. A cena usa o QG de verdade: `TelefoneUI.encenar` põe o personagem atrás da mesa e a câmera de frente.
- Carros: tudo que é preso na carroceria passa por `moldar` (`vehicles/molde-carro.ts`), que curva a chapa sem mudar as medidas da ficha. O alfa da cor diz do que a peça é feita (`FEITIO`, em `config/carros-visual.ts`).
- Vídeo: `core/video.ts` pede o WebGL até 5 vezes, com pedidos mais leves, antes de montar o jogo; o Three.js recebe o mesmo contexto. Se cair antes de jogar, a página se recarrega até 2 vezes (contadas só na aba) e na última abre na qualidade muito baixa.
- HUD: `ui/painel.ts` e `ui/painel.css`; no toque, `jogo-celular.css` muda lugar e tamanho. Os estados são atributos `data-` no painel (modo, zona, situação).
- Motos: cada vértice diz que desenho leva (`desenho`, em `config/motos-visual.ts`) e `vehicles/material-moto.ts` desenha na placa de vídeo, sem imagens. No trânsito, o alfa da cor guarda a aspereza da peça.
- Chão e paredes: o desgaste é calculado no shader pelo lugar no mundo (`chao-material.ts`, `fachada-material.ts`), sem imagem que se repita. O tipo de cada face vai no atributo `superficie`, e a quadra continua em poucos desenhos.
- Pessoas: `player/corpo.ts` monta o corpo a partir das medidas de `config/corpo.ts`. Os ossos seguem a ordem de `OSSOS`; a queda usa só os nove maiores.
- Troca de qualidade: `qualidadeDoChao`, `qualidadeDasFachadas` e `qualidadeDasPessoas` são chamadas juntas em `main.ts`. Pessoas que já estão na rua mudam de detalhe só quando renascem ou trocam de roupa.
- As pastas seguem a estrutura pedida; `src/vehicles` e `src/gameplay` aparecem quando tiverem código.
- `src/config/ajustes.ts` guarda os números; `src/config/controles.ts` guarda as teclas.
- Direções iguais às do protótipo: ângulo 0 aponta para +Z, e a frente é `(sin, cos)`.
- Regras do jogo ficam em funções sem Three.js nem Rapier, para poder testar.
- Um modelo próprio de moto pode ser colocado em `public/assets/modelos/moto.glb` (frente em +Z, medidas em metros,
  chão em y = 0, rodas com os nomes `roda_dianteira` e `roda_traseira`, e a frente que vira em um grupo `direcao`, com o eixo Y no garfo). Sem ele, vale a moto feita por código.
- `src/world/cidade-dados.ts` é a planta única do bairro: colisão, desenho e mapa leem dela.
- O desenho das quadras é carregado por distância. A colisão das casas também: o Rapier percorre todas as caixas a cada
  passo, então elas só existem perto do jogador e do que se move pela física (`ColisoresDePerto`). O chão e os lugares especiais ficam sempre.
- As motos do trânsito usam as mesmas fichas da loja, com menos faces. A cor decide o modelo (`formaDaRua`), para a moto
  continuar a mesma quando é roubada ou cai.
- A pista de testes das fases 1 e 2 continua disponível abrindo o jogo com `?pista` no endereço.
- Qualidade baixa, média e alta em `src/config/qualidade.ts`; a escolha fica salva no navegador.
- Cada ponto de grau pousado vale R$ 1. Caiu, perdeu.
- Nas escadarias a colisão é uma rampa lisa: moto e gente sobem. Um frade na entrada barra os carros.
- `src/world/fora-dados.ts` tem os dados de tudo fora da grade de ruas; `relevo.ts`, a altura da serra; `malha.ts`, os
  caminhos que a polícia e o R usam; `rota.ts`, a volta fechada do trânsito na avenida e na estrada.
- `alturaFora(x, z)` precisa dar sempre a mesma altura da física; `tests/mundo.test.ts` confere.
- A chuva não é salva. Da hora, o save guarda só a de quando o personagem acordou por último: o jogo continua dali.
- O save guarda dinheiro, motos, peças, desafios e recordes. Não guarda a posição na rua nem o nível de procurado.
- `src/world/trafego.ts`, `src/gameplay/perseguidor.ts` e `procurado.ts` não usam Three.js nem Rapier; `vida.ts` liga tudo.
- O reflexo do céu (`src/world/ceu.ts`) é refeito conforme a hora muda, uma parte por quadro. Ele usa duas peças internas
  do gerador do Three.js; `tests/ceu.test.ts` avisa se uma versão nova as mudar.
- A sombra de contato (`src/world/oclusao.ts`) só existe na média e na alta. Na baixa, a mancha embaixo dos veículos assenta tudo no chão.
- GPS com dois destinos: vale o marcado à mão; ao chegar ou tirar a marca, volta para o trabalho já aceito.
- As ligações do QG são absurdas de propósito: nada nelas ensina um golpe real.
- O rosto e os desenhos da roupa ficam em `src/player/material-pessoa.ts` e usam o lugar do ponto no corpo parado; as medidas do rosto estão em `config/rosto.ts`.
- As letras das motos vêm de `src/vehicles/estampas.ts`, feitas por código. O lugar delas e das faixas está em `GRAFISMO`, e as cores por pintura em `cores`, na ficha da moto em `config/motos.ts`.
- Ronco gravado: `src/core/ronco-gravado.ts`, com os números em `RONCO_BOXER` (`config/ajustes.ts`). Uma moto usa com `ronco: 'boxer'` no motor. Enquanto os arquivos não chegam, toca o som feito por código.
- O joelho do piloto abre sozinho conforme a largura da moto: `abrirJoelho`, em `src/vehicles/garfo.ts`, lê as peças da ficha. Um teste mede se a perna entra na carroceria.
- Save versão 4: troca o visual e as cores da GêS só de quem ainda usava os de fábrica antigos. O que a pessoa escolheu não muda.
- Morro: números em `config/morro.ts`; regras sem tela em `gameplay/morro.ts` e `piloto.ts`; `bonde.ts` liga os rolês ao trânsito. As três cores de `MOTOS_DO_BONDE` decidem o modelo, e não podem ser usadas no trânsito comum.
- A primeira moto ou pessoa de cada tipo é cara de montar. Modelo novo que possa surgir no meio do jogo entra em `gameplay/adiantar.ts`; objeto novo da cidade, em `adiantarModelos` (`world/lugares.ts`).
- Suspensão: só desenho, a física da moto não a lê. Números em `config/suspensao.ts`; `curso` na ficha da moto limita quanto a roda sobe sem entrar na carroceria. O atributo `mola` de cada vértice diz se ele segue a roda da frente (1), a de trás (-1) ou o corpo (0). Motos do trânsito, mais leves, não têm.
- Personagens: `config/personagens.ts`. Os dois jogam igual; as notas da ficha são só desenho. O save guarda `roupas.quem` e a roupa do outro em `roupas.guardado`.
- Corpo feminino: as peças são montadas uma vez e remodeladas no fim (`feminilizar`, em `player/corpo.ts`, números em `FEMININO`). O atributo `molde` guarda o lugar antigo de cada ponto, porque as estampas e o rosto são pintados por ele. Roupa nova serve nos dois corpos sem trabalho extra.
