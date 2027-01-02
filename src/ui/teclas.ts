import { NOMES_ACOES, TECLAS, type Acao, type MapaTeclas } from '../config/controles';
import { nomeDaTecla, trocarTecla } from '../core/teclas';

/** Lista de ações com a tecla de cada uma. Clicar em uma espera a tecla nova. */
export class TelaTeclas {
  private readonly lista = document.createElement('div');
  private readonly recado = document.createElement('p');
  private esperando: Acao | null = null;

  constructor(pai: HTMLElement, private mapa: MapaTeclas, private readonly aoMudar: (mapa: MapaTeclas) => void) {
    this.lista.className = 'tabela-teclas';
    this.recado.setAttribute('role', 'status');
    this.recado.className = 'recado';
    const restaurar = document.createElement('button');
    restaurar.className = 'leve';
    restaurar.textContent = 'Voltar às teclas de fábrica';
    restaurar.addEventListener('click', () => {
      this.usar(TECLAS);
      this.recado.textContent = 'Teclas de fábrica de volta';
    });
    pai.append(this.recado, this.lista, restaurar);
    this.lista.addEventListener('click', (e) => {
      const botao = e.target instanceof Element ? e.target.closest<HTMLElement>('[data-acao]') : null;
      if (botao) this.esperar(botao.dataset['acao'] as Acao);
    });
    // Na fase de captura e sem passar adiante: a tecla escolhida não pode mexer no jogo nem no menu.
    addEventListener('keydown', (e) => this.aoTeclar(e), true);
    addEventListener('pointerdown', (e) => {
      if (this.esperando && !(e.target instanceof Element && e.target.closest('[data-acao]'))) this.cancelar();
    });
    this.dizerInstrucao();
    this.desenhar();
  }

  private dizerInstrucao(): void {
    this.recado.textContent = 'Clique em uma tecla para trocar. As setas e o controle também funcionam.';
  }

  private esperar(acao: Acao): void {
    this.esperando = acao;
    this.recado.textContent = `Aperte a tecla nova para “${NOMES_ACOES[acao]}”. Esc cancela.`;
    this.desenhar();
  }

  private cancelar(): void {
    this.esperando = null;
    this.dizerInstrucao();
    this.desenhar();
  }

  private aoTeclar(e: KeyboardEvent): void {
    const acao = this.esperando;
    if (!acao) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (e.code === 'Escape') {
      this.cancelar();
      return;
    }
    const outra = (Object.keys(this.mapa) as Acao[]).find((a) => a !== acao && this.mapa[a].includes(e.code));
    const novo = trocarTecla(this.mapa, acao, e.code);
    if (!novo) {
      this.recado.textContent = 'Essa tecla não pode ser usada. Tente outra.';
      return;
    }
    this.esperando = null;
    this.recado.textContent = outra
      ? `${nomeDaTecla(e.code)} era de “${NOMES_ACOES[outra]}”: as duas trocaram de tecla.`
      : `Pronto: ${nomeDaTecla(e.code)}.`;
    this.usar(novo);
    this.lista.querySelector<HTMLElement>(`[data-acao="${acao}"]`)?.focus();
  }

  private usar(mapa: MapaTeclas): void {
    this.mapa = mapa;
    this.esperando = null;
    this.desenhar();
    this.aoMudar(mapa);
  }

  private desenhar(): void {
    const foco = document.activeElement instanceof HTMLElement ? document.activeElement.dataset['acao'] : undefined;
    this.lista.replaceChildren(
      ...(Object.keys(NOMES_ACOES) as Acao[]).map((acao) => {
        const linha = document.createElement('div');
        const nome = document.createElement('span');
        nome.textContent = NOMES_ACOES[acao];
        const botao = document.createElement('button');
        botao.dataset['acao'] = acao;
        const esperando = this.esperando === acao;
        botao.classList.toggle('esperando', esperando);
        botao.textContent = esperando ? 'Aperte...' : this.mapa[acao].map(nomeDaTecla).join(' ou ') || 'Nenhuma';
        botao.setAttribute('aria-label', `${NOMES_ACOES[acao]}: ${botao.textContent}`);
        linha.append(nome, botao);
        return linha;
      }),
    );
    if (foco) this.lista.querySelector<HTMLElement>(`[data-acao="${foco}"]`)?.focus();
  }
}
