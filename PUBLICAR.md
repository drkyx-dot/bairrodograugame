# Como publicar o jogo

O jogo final é uma pasta com arquivos prontos, chamada `dist`. Não precisa de banco de dados nem de programa rodando no servidor.

## 1. Gerar
No terminal, dentro da pasta do projeto:
```
npm run build
```
Isso cria a pasta `dist` do zero. Não edite nada dentro dela: na próxima vez, tudo é refeito.

## 2. Testar no seu computador
```
npm run preview
```
Abra o endereço que aparecer (normalmente http://localhost:4173). Abrir o `index.html` com dois cliques **não funciona**: o
navegador só carrega o jogo a partir de um endereço `http`.

## Testar no celular, pela rede de casa
O celular e o computador precisam estar no mesmo Wi-Fi. Depois do `npm run build`:
```
npm run preview -- --host
```
Além do endereço de sempre, aparece um com o nome `Network`, parecido com `http://192.168.0.10:4173`. Digite esse endereço no navegador
do celular. Se não abrir, o firewall do computador provavelmente está barrando a porta 4173.

Por esse endereço, que é `http`, dá para jogar e usar a tela cheia. Três coisas só funcionam em um endereço **https**, ou seja, depois
de publicar:
- instalar o jogo;
- jogar sem internet;
- manter a tela do celular acesa durante o jogo.

**Tela cheia:** no Android, o próprio jogo oferece antes de começar. O Safari do iPhone não deixa uma página entrar em tela cheia: lá, o
jogo explica como usar Compartilhar e Adicionar à Tela de Início, e abre sem as barras pelo ícone novo.

**Jogo instalado:** quem já tinha instalado uma versão antiga pode precisar instalar de novo para abrir em tela cheia. No iPhone, o jogo
aberto pelo ícone guarda um progresso separado do progresso do Safari.

## 3. Colocar no ar
Envie **tudo o que está dentro de `dist`** para qualquer hospedagem de arquivos estáticos (Netlify, Cloudflare Pages, GitHub Pages,
itch.io ou uma hospedagem comum). Pode ser na raiz do site ou em uma subpasta, como `meusite.com/jogo/`.

- Use um endereço com **https**. Sem ele o jogo abre, mas não pode ser instalado nem jogado sem internet.
- Mantenha o `LICENCAS.txt`: as licenças das bibliotecas e das fontes exigem que ele vá junto.
- Desligue opções da hospedagem que alteram os arquivos (minificar, injetar código). O jogo confere cada arquivo antes de guardar a
  cópia para jogar sem internet; se algum vier diferente, ele abre só pela rede.

## 4. Atualizar
Gere de novo e envie tudo outra vez. Se a hospedagem não troca tudo de uma vez, envie primeiro a pasta `assets` e por último
`index.html` e `sw.js`. Quem já jogou vê o aviso "Há uma versão nova do jogo" no menu; se ignorar, a versão nova entra na próxima vez
que abrir. O progresso de cada jogador fica no navegador dele e não se perde.

No seu próprio teste também é assim: depois de um novo build, clique em "Atualizar agora" ou recarregue a página mais uma vez.

## Ajustes da hospedagem (só se ela pedir)
As hospedagens citadas acima costumam vir com a maior parte pronta.

**Tipos MIME**

| Arquivo | Tipo |
|---|---|
| `.js` | `text/javascript` (obrigatório) |
| `.css` | `text/css` (obrigatório) |
| `.wasm` | `application/wasm` (com outro tipo o jogo abre, um pouco mais devagar) |
| `.woff2` | `font/woff2` |
| `.webmanifest` | `application/manifest+json` |

**Compressão:** ligue Brotli ou gzip para `.html`, `.js`, `.css` e **`.wasm`**. O download cai de 4,5 MB para cerca de 1,6 MB (gzip)
ou 1,2 MB (Brotli). Muitos servidores não comprimem `.wasm` sozinhos; vale conferir.

**Cache (`Cache-Control`)**

| Arquivos | Valor |
|---|---|
| tudo dentro de `assets/` com código no nome (ex.: `index-C_ZoreO9.js`) | `public, max-age=31536000, immutable` |
| `index.html`, `sw.js`, `manifest.webmanifest`, `icones/` e `assets/modelos/` | `no-cache` |

## Imagem ao compartilhar o link
WhatsApp e redes sociais exigem o endereço completo da imagem, e ele só existe depois de publicar. Quando souber, coloque uma imagem
de 1200x630 em `public/compartilhar.png` e acrescente no `<head>` do `index.html`:
```html
<meta property="og:image" content="https://SEU-ENDERECO/compartilhar.png">
```
