import './opcoes.css';
import { AJUSTES, mostrarAjuste, type Ajustes, type FichaAjuste, type NomeAjuste } from '../config/opcoes';
import { NIVEIS_QUALIDADE, type NivelQualidade } from '../config/qualidade';

const NOMES: Readonly<Record<NivelQualidade, string>> = { celular: 'Muito baixa', baixa: 'Baixa', media: 'Média', alta: 'Alta' };

/** Todas as cópias na página, para marcarem sempre a mesma opção. */
const copias = new Set<HTMLElement>();

/** Mostra qual nível está valendo; use quando ele mudar sem ser por um destes botões. */
export function marcar(nivel: NivelQualidade): void {
  for (const copia of copias) {
    for (const botao of copia.querySelectorAll<HTMLButtonElement>('button')) {
      botao.setAttribute('aria-pressed', String(botao.dataset['qualidade'] === nivel));
    }
  }
}

/** Escolha da qualidade gráfica. Pode ser criada mais de uma vez (menu e pausa). */
export function criarOpcoes(aoMudar: (nivel: NivelQualidade) => void, atual: NivelQualidade): HTMLElement {
  const grupo = document.createElement('div');
  grupo.className = 'opcoes';
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', 'Qualidade gráfica');
  const titulo = document.createElement('span');
  titulo.textContent = 'Qualidade';
  grupo.append(titulo);
  for (const nivel of NIVEIS_QUALIDADE) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.dataset['qualidade'] = nivel;
    botao.textContent = NOMES[nivel];
    botao.addEventListener('click', () => {
      marcar(nivel);
      aoMudar(nivel);
    });
    grupo.append(botao);
  }
  copias.add(grupo);
  marcar(atual);
  return grupo;
}

const escolhas = new Map<string, Set<HTMLElement>>();

/** Uma linha de botões em que só um fica marcado. As cópias com o mesmo título andam juntas. */
export function criarEscolha<T extends string>(titulo: string, opcoes: Readonly<Record<T, string>>, atual: T, aoMudar: (o: T) => void): HTMLElement {
  const grupo = document.createElement('div');
  grupo.className = 'opcoes';
  grupo.setAttribute('role', 'group');
  grupo.setAttribute('aria-label', titulo);
  const nome = document.createElement('span');
  nome.textContent = titulo;
  grupo.append(nome);
  const irmas = escolhas.get(titulo) ?? new Set<HTMLElement>();
  escolhas.set(titulo, irmas.add(grupo));
  const marcarEscolha = (o: string): void => {
    for (const copia of irmas) {
      for (const b of copia.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset['valor'] === o));
    }
  };
  for (const o of Object.keys(opcoes) as T[]) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.dataset['valor'] = o;
    botao.textContent = opcoes[o];
    botao.addEventListener('click', () => {
      marcarEscolha(o);
      aoMudar(o);
    });
    grupo.append(botao);
  }
  marcarEscolha(atual);
  return grupo;
}

/** Os controles deslizantes de som e câmera. `aoMudar` roda enquanto arrasta; `aoSoltar`, no fim. */
export function criarAjustes(
  grupo: FichaAjuste['grupo'], valores: Ajustes, aoMudar: (a: Ajustes) => void, aoSoltar: (nome: NomeAjuste) => void,
): HTMLElement {
  const caixa = document.createElement('fieldset');
  caixa.className = grupo === 'Toque' ? 'ajustes so-toque' : 'ajustes';
  const legenda = document.createElement('legend');
  legenda.textContent = grupo;
  caixa.append(legenda);
  for (const nome of Object.keys(AJUSTES) as NomeAjuste[]) {
    const ficha = AJUSTES[nome];
    if (ficha.grupo !== grupo) continue;
    const linha = document.createElement('label');
    const titulo = document.createElement('span');
    titulo.textContent = ficha.nome;
    const valor = document.createElement('output');
    const barra = document.createElement('input');
    const { min, max, passo } = ficha;
    const caixinha = ficha.mostra === 'sim';
    if (caixinha) Object.assign(barra, { type: 'checkbox', checked: valores[nome] === 1 });
    else Object.assign(barra, { type: 'range', min: String(min), max: String(max), step: String(passo), value: String(valores[nome]) });
    const escrever = (): void => {
      valor.textContent = mostrarAjuste(ficha, valores[nome]);
      if (!caixinha) barra.setAttribute('aria-valuetext', valor.textContent);
    };
    barra.addEventListener('input', () => {
      valores[nome] = caixinha ? Number(barra.checked) : Number(barra.value);
      escrever();
      aoMudar(valores);
    });
    barra.addEventListener('change', () => aoSoltar(nome));
    escrever();
    linha.append(titulo, barra, valor);
    caixa.append(linha);
  }
  return caixa;
}
