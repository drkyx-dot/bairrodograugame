import { TECLA_FIXA, TECLAS, type Acao, type MapaTeclas } from '../config/controles';
import { NOMES_TOQUE } from '../config/toque';

const NOMES: Readonly<Record<string, string>> = {
  Space: 'Espaço', ShiftLeft: 'Shift', ShiftRight: 'Shift direito', ControlLeft: 'Ctrl', ControlRight: 'Ctrl direito',
  AltLeft: 'Alt', AltRight: 'Alt Gr', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Escape: 'Esc',
  Enter: 'Enter', NumpadEnter: 'Enter (num.)', Tab: 'Tab', Backspace: 'Backspace', CapsLock: 'Caps Lock',
  // Posições do teclado brasileiro (ABNT2).
  Semicolon: 'Ç', Quote: '~', BracketLeft: '´', BracketRight: '[', Backslash: ']', Slash: ';', IntlRo: '/', Backquote: "'",
  Comma: ',', Period: '.', Minus: '-', Equal: '=', IntlBackslash: '\\', Delete: 'Delete', Insert: 'Insert',
  Home: 'Home', End: 'End', PageUp: 'Page Up', PageDown: 'Page Down',
};

/** Nome que aparece na tela para um código de tecla. */
export function nomeDaTecla(codigo: string): string {
  return NOMES[codigo] ?? codigo.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num. ');
}

let atual: MapaTeclas = TECLAS;

/** As dicas na tela usam o mapa em vigor: chame ao trocar uma tecla. */
export function usarTeclas(mapa: MapaTeclas): void {
  atual = mapa;
}

/** Este código de tecla serve a esta ação agora? */
export const servePara = (acao: Acao, codigo: string): boolean => atual[acao].includes(codigo);

let toque = false;

/** As dicas falam dos botões na tela (toque) ou das teclas? */
export function usarNomesDoToque(sim: boolean): void {
  toque = sim;
}
export const porToque = (): boolean => toque;

/** Nome da tecla principal de uma ação agora; no toque, o do botão na tela. */
export const tecla = (acao: Acao): string => (toque ? NOMES_TOQUE[acao] : nomeDaTecla(atual[acao][0] ?? ''));

/** " (F)" depois do nome de um botão; no toque, nada, porque basta tocar nele. */
export const entreParenteses = (acao: Acao): string => (toque ? '' : ` (${tecla(acao)})`);

/**
 * Põe `codigo` como tecla principal da ação. Se ela já era de outra, as duas trocam de lugar, para nenhuma
 * ação ficar sem tecla. Devolve o mapa novo, ou null se a tecla não pode ser usada.
 */
export function trocarTecla(mapa: MapaTeclas, acao: Acao, codigo: string): MapaTeclas | null {
  if (codigo === '' || codigo === TECLA_FIXA) return null;
  // Na pausa, o Esc continua; troca-se a outra.
  const lugar = acao === 'pausa' ? 1 : 0;
  const antiga = mapa[acao][lugar];
  if (antiga === codigo) return mapa;
  const novo: Record<Acao, readonly string[]> = { ...mapa };
  for (const outra of Object.keys(mapa) as Acao[]) {
    if (outra === acao || !mapa[outra].includes(codigo)) continue;
    novo[outra] = mapa[outra].flatMap((c) => (c !== codigo ? [c] : antiga === undefined ? [] : [antiga]));
    if (novo[outra].length === 0) return null;
  }
  // Era a segunda tecla da mesma ação: as duas trocam de posição.
  const minhas = mapa[acao].length === 0 ? [codigo] : mapa[acao].map((c, i) => (i === lugar ? codigo : c === codigo && antiga ? antiga : c));
  if (minhas[lugar] === undefined) minhas[lugar] = codigo;
  novo[acao] = minhas;
  return novo;
}
