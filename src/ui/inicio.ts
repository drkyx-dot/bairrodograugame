import '@fontsource/barlow-condensed/latin-600.css';
import '@fontsource/barlow-condensed/latin-700-italic.css';
import '@fontsource/barlow-condensed/latin-800-italic.css';
import './inicio.css';
import { enquadrarInicio, INICIO } from '../config/inicio';

const ICONES = {
  jogar: '<path d="M5 3.5 20 12 5 20.5z"/>',
  opcoes: '<path fill-rule="evenodd" d="M10.2 1.8h3.6l.5 2.7 1.7.7 2.3-1.6 2.5 2.5-1.6 2.3.7 1.7 2.7.5v3.6l-2.7.5-.7 1.7 1.6 2.3-2.5 2.5-2.3-1.6-1.7.7-.5 2.7h-3.6l-.5-2.7-1.7-.7-2.3 1.6-2.5-2.5 1.6-2.3-.7-1.7-2.7-.5v-3.6l2.7-.5.7-1.7-1.6-2.3 2.5-2.5L8 5.200l1.7-.7zM12 7.600a4.4 4.4 0 1 0 0 8.8 4.4 4.4 0 0 0 0-8.800z"/>',
  personagem: '<path d="M10 2a5 5 0 0 1 0 10.200A5 5 0 0 1 10 2zM1 21.500c0-5 3.5-8 9-8 1.7 0 3.2.3 4.4.9L11.5 18H14v3.500zM19 13l5 5.600h-2.700V22h-4.600v-3.400H14z"/>',
  som: '<path d="M3 9h4l5-4.500v15L7 15H3zM15 8.500q3 3.5 0 7M17.8 5.800q5.4 6.2 0 12.4"/>',
  mudo: '<path d="M3 9h4l5-4.500v15L7 15H3zM15.5 9l6 6M21.5 9l-6 6"/>',
  cheia: '<path d="M9 3H3v6M3 3l6 6M15 3h6v6M21 3l-6 6M9 21H3v-6M3 21l6-6M15 21h6v-6M21 21l-6-6"/>',
} as const;
const svg = (nome: keyof typeof ICONES, classe = ''): string => `<svg class="${classe}" viewBox="0 0 24 24" aria-hidden="true">${ICONES[nome]}</svg>`;

/** Piloto dando grau, no canto do botão Jogar. */
const GRAU = `<svg class="grau" viewBox="0 0 64 48" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="21" cy="38" r="7.5"/><circle cx="53" cy="20" r="7.5"/><path d="M21 38 32 31M53 20 42 11l-3-4M33 9l5-3 5 2"/></g>
  <path fill="currentColor" d="M17 27 30 22l8-8 9 1-5 10-9 9-8-1-3-4zM22 7a4.5 4.5 0 1 1 7 3.200L28 15l7-3 1 3-9 5-2 5 5 3-1 6-3-.5-.2-3.5-6.8-3C18 24 21 13 24 11.5 22.8 10.5 22 9 22 7z"/>
  <path stroke="currentColor" stroke-width="1.6" stroke-linecap="round" d="M2 30h9M5 35h6M1 40h8" opacity=".6"/></svg>`;

const botao = (atributo: string, classe: string, icone: string, texto: string, fim: string): string =>
  `<button ${atributo} class="in-botao ${classe}"><i class="in-placa"></i><span class="in-miolo">${icone}<b>${texto}</b>${fim}</span></button>`;
const SETAS = '<svg class="setas" viewBox="0 0 30 24" aria-hidden="true"><path d="M2 2h6l8 10-8 10H2l8-10z" opacity=".55"/><path d="M14 2h6l8 10-8 10h-6l8-10z"/></svg>';

/** HTML da tela de início. Os botões usam os mesmos atributos dos outros menus, e a interface liga cada um. */
export const telaDeInicio = (): string => `
  <section class="inicio" data-painel="menu" hidden>
    <div class="in-ar" aria-hidden="true">${'<i class="cedula"></i>'.repeat(INICIO.cedulas)}${'<i class="brasa"></i>'.repeat(INICIO.brasas)}</div>
    <div class="in-cena">
      <h1><img src="${import.meta.env.BASE_URL}assets/imagens/${INICIO.arquivos.logo}" alt="Bairro do Grau" width="414" height="236" draggable="false"></h1>
      <nav class="in-botoes" aria-label="Início">
        ${botao('data-jogar', 'ouro', svg('jogar', 'icone'), 'Jogar', GRAU)}
        ${botao('data-abrir="opcoes"', '', svg('opcoes', 'icone'), 'Opções', SETAS)}
        ${botao('data-personagem', '', svg('personagem', 'icone'), 'Personagem', SETAS)}
      </nav>
    </div>
    <footer class="in-rodape"><span>${INICIO.versao} • WEB EDITION</span>
      <button data-abrir="config" class="in-config">${svg('opcoes')}<b>Configurações</b></button>
      <button data-mudo aria-label="Som" aria-pressed="true">${svg('som', 'traco ligado')}${svg('mudo', 'traco desligado')}</button>
      <button data-tela-cheia data-icone aria-label="Tela cheia">${svg('cheia', 'traco')}</button></footer>
    <div id="versao-nova" hidden><p role="status">Há uma versão nova do jogo.</p><button>Atualizar agora</button></div>
  </section>`;

/** Põe logo e botões exatamente em cima do lugar deles na ilustração, em qualquer tamanho de tela. */
export function alinharInicio(raiz: HTMLElement): void {
  const tela = raiz.querySelector<HTMLElement>('.inicio')!;
  // Cada cédula e cada brasa tem o seu caminho, sempre o mesmo.
  tela.querySelectorAll<HTMLElement>('.in-ar i').forEach((e, i) => {
    const sorte = (n: number): number => Math.abs(Math.sin((i + 1) * 12.9898 + n * 78.233) * 43758.5453) % 1;
    e.style.cssText = `left:${(sorte(1) * 100).toFixed(1)}%;--vai:${(sorte(2) * 30 - 8).toFixed(1)}vw;--tam:${(0.6 + sorte(3) * 0.8).toFixed(2)};--dura:${(9 + sorte(4) * 10).toFixed(1)}s;--atraso:${(-sorte(5) * 19).toFixed(1)}s;--gira:${Math.round(sorte(6) * 720 - 360)}deg`;
  });
  const acertar = (): void => {
    const { escala, x, y, emPe } = enquadrarInicio(innerWidth, innerHeight);
    tela.classList.toggle('em-pe', emPe);
    for (const [nome, valor] of Object.entries({ '--u': escala, '--x': x, '--y': y })) tela.style.setProperty(nome, `${valor}px`);
  };
  acertar();
  addEventListener('resize', acertar);
}
