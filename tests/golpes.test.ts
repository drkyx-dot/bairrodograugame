import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GOLPE, HISTORIAS, REACOES } from '../src/config/golpes';
import { escolherHistoria, Ligacao, prepararFala, preencher, separarChaves, sortearValores } from '../src/gameplay/golpes';
import { criarSorteio } from '../src/world/cidade-dados';

/** Joga uma ligação inteira. `escolher` recebe as opções e devolve o índice, ou null para ficar calado. */
function jogar(l: Ligacao, escolher: (l: Ligacao) => number | null): number {
  let calado = 0;
  for (let i = 0; i < 5000 && l.fase !== 'fim'; i++) {
    if (l.fase === 'fala') {
      const escolha = escolher(l);
      if (escolha === null) calado++;
      else l.responder(escolha);
    }
    l.atualizar(0.1);
  }
  expect(l.fase).toBe('fim');
  return calado;
}
const certa = (l: Ligacao): number => l.fala.opcoes.findIndex((o) => o.certa);
const errada = (l: Ligacao): number => l.fala.opcoes.findIndex((o) => !o.certa);

describe('textos dos trotes', () => {
  it('há pelo menos 6 histórias, com 5 a 7 falas e variações', () => {
    expect(HISTORIAS.length).toBeGreaterThanOrEqual(6);
    expect(new Set(HISTORIAS.map((h) => h.id)).size).toBe(HISTORIAS.length);
    for (const h of HISTORIAS) {
      expect(h.etapas.length, h.id).toBeGreaterThanOrEqual(5);
      expect(h.etapas.length, h.id).toBeLessThanOrEqual(7);
      for (const variacoes of h.etapas) expect(variacoes.length, h.id).toBeGreaterThanOrEqual(2);
      for (const lista of Object.values(h.sorteios)) expect(new Set(lista).size, h.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('toda variação tem 4 respostas diferentes, uma certa e de 1 a 3 palavras-chave', () => {
    for (const h of HISTORIAS) {
      for (let semente = 0; semente < 12; semente++) {
        const sorteio = criarSorteio(semente);
        const valores = sortearValores(h, sorteio);
        for (const fala of h.etapas.flat()) {
          const pronta = prepararFala(fala, valores, sorteio);
          expect(new Set(pronta.opcoes.map((o) => o.texto)).size, fala.texto).toBe(4);
          expect(pronta.opcoes.filter((o) => o.certa)).toHaveLength(1);
          const chaves = separarChaves(pronta.texto).filter((p) => p.chave).length;
          expect(chaves, fala.texto).toBeGreaterThanOrEqual(1);
          expect(chaves, fala.texto).toBeLessThanOrEqual(3);
          expect(pronta.texto + pronta.opcoes.map((o) => o.texto).join()).not.toMatch(/[{}]/);
        }
      }
    }
  });

  it('o que precisa ser lembrado foi dito na abertura, e só a resposta certa repete', () => {
    for (const h of HISTORIAS) {
      const valores = sortearValores(h, criarSorteio(5));
      const abertura = preencher(h.abertura, valores);
      const lembradas = h.etapas.flat().filter((x) => x.lembra);
      expect(lembradas.length, h.id).toBeGreaterThanOrEqual(4);
      for (const fala of lembradas) {
        const verdade = valores[fala.lembra!]![0]!;
        expect(abertura).toContain(verdade);
        expect(preencher(fala.certa, valores)).toContain(verdade);
        for (const e of fala.erradas) expect(preencher(e, valores)).not.toContain(verdade);
      }
    }
  });

  it('nada que lembre um golpe de verdade', () => {
    const proibidos =
      /\b(bancos?|banc[áa]ri\w+|pix|senhas?|c[óo]digos?|cart[ãa]o|cart[õo]es|links?|sequestr\w+|inss|parentes?|filh[oa]s?|net[oa]s?|suporte|boletos?|cpf|rg|contas?|dep[óo]sitos?|transfer\w+|whats\w*|e-?mails?|sms|receita|governo|prefeitura|tribunal|processo|aposentad\w+|acidente|hospital|d[íi]vidas?|empr[ée]stimos?|sites?|aplicativos?)\b/i;
    const textos = HISTORIAS.flatMap((h) => [
      h.titulo, h.abertura, h.vitima.nome, h.vitima.descricao, ...Object.values(h.sorteios).flat(),
      ...h.etapas.flat().flatMap((x) => [x.texto, x.certa, ...x.erradas]),
    ]).concat(Object.values(REACOES).flat());
    expect(textos.filter((t) => proibidos.test(t))).toEqual([]);
  });
});

describe('ligação', () => {
  it('jogar perfeito e rápido paga o prêmio máximo', () => {
    for (const h of HISTORIAS) {
      const l = new Ligacao(h, criarSorteio(1), [1000, 3000]);
      jogar(l, certa);
      expect(l.resultado).toEqual({ tipo: 'sucesso', valor: 3000 });
    }
  });

  it('responder certo, mas devagar, paga menos', () => {
    const h = HISTORIAS[0]!;
    const l = new Ligacao(h, criarSorteio(1), [1000, 3000]);
    jogar(l, (x) => (x.restante < 1 ? certa(x) : null));
    expect(l.resultado?.tipo).toBe('sucesso');
    expect(l.resultado?.tipo === 'sucesso' && l.resultado.valor).toBeLessThan(3000 * 0.8);
  });

  it('errar tudo, ou ficar calado, termina em denúncia', () => {
    for (const h of HISTORIAS) {
      for (const escolha of [errada, () => null]) {
        const l = new Ligacao(h, criarSorteio(2), [1000, 3000]);
        jogar(l, escolha);
        expect(l.resultado).toEqual({ tipo: 'denuncia', nome: h.vitima.nome });
      }
    }
  });

  it('um erro só não derruba a ligação', () => {
    for (const h of HISTORIAS) {
      const l = new Ligacao(h, criarSorteio(3), [1000, 3000]);
      jogar(l, (x) => (x.etapa === 1 ? errada(x) : certa(x)));
      expect(l.resultado?.tipo).toBe('sucesso');
    }
  });

  it('demorar aumenta a desconfiança e repete a mesma pergunta', () => {
    const l = new Ligacao(HISTORIAS[0]!, criarSorteio(4), [1000, 3000]);
    const pergunta = l.fala.texto;
    l.atualizar(l.tempo);
    expect(l.desconfianca).toBe(GOLPE.demora);
    l.atualizar(GOLPE.reacao);
    expect(l.fase).toBe('fala');
    expect(l.fala.texto).toBe(pergunta);
    expect(l.restante).toBe(l.tempo);
  });

  it('durante a reação não aceita outra resposta', () => {
    const l = new Ligacao(HISTORIAS[0]!, criarSorteio(4), [1000, 3000]);
    l.responder(certa(l));
    const { confianca } = l;
    expect(l.responder(0)).toBeNull();
    expect(l.confianca).toBe(confianca);
  });

  it('desligar não rende nada nem chama a polícia', () => {
    const l = new Ligacao(HISTORIAS[0]!, criarSorteio(4), [1000, 3000]);
    l.responder(errada(l));
    l.desligar();
    expect(l.resultado).toEqual({ tipo: 'desligou' });
  });

  it('a mesma história não se repete em seguida, e todas aparecem', () => {
    const sorteio = criarSorteio(9);
    const vistas = new Set<string>();
    let anterior: string | null = null;
    for (let i = 0; i < 200; i++) {
      const { id } = escolherHistoria(anterior, sorteio);
      expect(id).not.toBe(anterior);
      vistas.add(id);
      anterior = id;
    }
    expect(vistas.size).toBe(HISTORIAS.length);
  });
});

describe('entrega do resultado', () => {
  // O telefone só precisa de uma página de mentira: aqui interessa quantas vezes ele avisa.
  beforeEach(() => {
    const elemento = (): unknown => {
      const alvo: Record<string, unknown> = {
        style: {}, dataset: {}, classList: { add: vi.fn(), remove: vi.fn(), toggle: vi.fn() },
        setAttribute: vi.fn(), addEventListener: vi.fn(), append: vi.fn(), replaceChildren: vi.fn(),
        querySelectorAll: () => [], focus: vi.fn(),
      };
      alvo['querySelector'] = () => elemento();
      return alvo;
    };
    vi.stubGlobal('document', { createElement: elemento, activeElement: null });
    vi.stubGlobal('HTMLElement', class {});
    vi.stubGlobal('window', { addEventListener: vi.fn(), removeEventListener: vi.fn() });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('avisa uma única vez, mesmo fechando de novo', async () => {
    const { TelefoneUI } = await import('../src/ui/telefone');
    const tel = new TelefoneUI({ insertBefore: vi.fn(), querySelector: () => null } as unknown as HTMLElement);
    const avisar = vi.fn();
    tel.abrir(0, avisar);
    expect(tel.aberto).toBe(true);
    tel.fechar();
    tel.fechar();
    tel.atualizar(1);
    expect(avisar).toHaveBeenCalledTimes(1);
    expect(avisar).toHaveBeenCalledWith({ tipo: 'desligou' });
    expect(tel.aberto).toBe(false);
  });
});
