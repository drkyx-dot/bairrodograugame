# Créditos

Todo arquivo de terceiros usado no jogo é registrado aqui.

## Modelos, texturas e sons
A imagem de abertura (`public/assets/imagens/abertura.webp`) foi fornecida pelo autor do jogo.
As imagens da tela de início (`inicio-fundo.webp`, `inicio-logo.webp` e `inicio-mapa.webp`) saíram da arte fornecida pelo autor do jogo, com o emblema e o nome reais da moto trocados por desenhos próprios.

As imagens da seleção de personagem (`selecao-fundo.webp`, `selecao-figuras.webp` e `selecao-ceu.webp`) saíram da arte fornecida pelo autor do jogo, separada em camadas, com as marcas reais da moto e do tênis trocadas por desenhos próprios.
A música do baile (`public/assets/sons/baile.mp3`) foi colocada pelo autor do jogo. **Falta registrar aqui: nome, autor e licença ou autorização.**
Sem ela, toca o batidão de `src/core/batidao.ts`, original e composto por código.
A música do golpe bem-sucedido (`public/assets/sons/300do7.mp3`) foi colocada pelo autor do jogo. **Falta registrar aqui: nome, autor e licença ou autorização.**
O personagem, a moto, o bairro, a pista, as texturas, o céu e os outros sons são criados por código.

| Arquivo | Origem | Autor | Licença |
|---|---|---|---|
| `public/assets/sons/boxer-1.mp3` a `boxer-5.mp3` (ronco da GêS 1250) | [motorcytle-idle-and-reving-BMW.aif](https://freesound.org/people/thisisjoewells/sounds/463842/), gravação de uma BMW R 1200 GS. Cortada em laços por faixa de giro, com grave somado por código | thisisjoewells, no Freesound | Creative Commons 0 |
| `public/assets/sons/mono-1.mp3` (marcha lenta das motos de um cilindro) | [Motorcycle_Yamaha_Tenere_250CC_Enduro_Idle.wav](https://freesound.org/people/Singular_Estudio/sounds/510231/), cortada em laço, com grave somado por código | Singular_Estudio, no Freesound | Creative Commons 0 |
| `public/assets/sons/mono-2.mp3` a `mono-5.mp3` (motos de um cilindro) | [motorcycle-xr-125-without-muffler-sound-exhaust-1.mp3](https://freesound.org/people/DOD_IL/sounds/575651/), cortada em laços por faixa de giro, com grave somado por código | DOD_IL, no Freesound | Creative Commons 0 |
| `public/assets/sons/quatro-1.mp3` a `quatro-5.mp3` (motos de quatro cilindros) | [S1000R Black Widow Exhaust Road Test.m4a](https://freesound.org/people/Joe.L85/sounds/578059/), cortada em laços por faixa de giro | Joe.L85, no Freesound | Creative Commons 0 |

O ícone do jogo (`public/icones`) é arte original: `icone.svg` é o desenho, e os PNG saem dele.

## Fontes
| Fonte | Licença | Origem |
|---|---|---|
| Lilita One | SIL Open Font License 1.1 | pacote npm `@fontsource/lilita-one` |
| Rubik | SIL Open Font License 1.1 | pacote npm `@fontsource/rubik` |
| Barlow Condensed | SIL Open Font License 1.1 | pacote npm `@fontsource/barlow-condensed` |

## Bibliotecas
| Biblioteca | Licença |
|---|---|
| Three.js | MIT |
| Rapier | Apache 2.0 |

O `npm run build` junta o texto completo dessas licenças em `dist/LICENCAS.txt`, que deve ser publicado com o jogo.
