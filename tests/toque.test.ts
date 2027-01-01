import { beforeEach, describe, expect, it } from 'vitest';
import { LOOP, MOTO_INICIAL } from '../src/config/ajustes';
import { ALAVANCA, BOTOES_TOQUE, TOQUE, type Botao, type ModoToque } from '../src/config/toque';
import { TECLAS, type Acao } from '../src/config/controles';
import { BOTOES, ControlesToque, CURSO, lerAlavanca, vibraDaBatida } from '../src/core/toque';
import { dispor, type Ret, type TelaToque } from '../src/core/toque-disposicao';
import { entreParenteses, tecla, usarNomesDoToque } from '../src/core/teclas';
import { frenteNoAr, grauInicial, moverGrau } from '../src/gameplay/grau';
import { Tutorial } from '../src/gameplay/tutorial';
import { pilotar } from '../src/vehicles/pilotar';

const tela = (larg: number, alt: number, recorte = 0): TelaToque =>
  ({ larg, alt, cima: 0, baixo: recorte ? 21 : 0, esq: recorte, dir: recorte });
const DEITADAS = [[568, 320], [640, 360], [667, 375], [740, 360], [844, 390], [915, 412], [932, 430], [1024, 768], [1180, 820], [1366, 1024], [884, 1104]] as const;
const EM_PE = [[320, 568], [360, 640], [390, 844], [430, 932]] as const;

const juntos = (a: Ret, b: Ret): boolean => a.x < b.x + b.larg && b.x < a.x + a.larg && a.y < b.y + b.alt && b.y < a.y + a.alt;

describe('lugar dos botões', () => {
  const conferir = (t: TelaToque, tamanho: number, canhoto: boolean): void => {
    const d = dispor(t, tamanho, canhoto);
    const c = new ControlesToque();
    c.arrumar(d);
    const nome = `${t.larg}x${t.alt} recorte ${t.esq} tamanho ${tamanho} canhoto ${canhoto}`;
    for (const modo of ['pe', 'moto', 'carro', 'queda'] as ModoToque[]) {
      c.situar(modo, modo === 'moto', true);
      const vistos = BOTOES.filter((b) => c.visivel(b)).map((b) => [b, c.lugar(b)] as const);
      const lista: (readonly [string, Ret])[] = [...vistos, ['base', d.base]];
      for (const [b, r] of lista) {
        expect(Math.min(r.larg, r.alt), `${nome}: ${b} pequeno`).toBeGreaterThanOrEqual(TOQUE.alvoMinimo);
        const certo = r.x >= t.esq && r.y >= t.cima && r.x + r.larg <= t.larg - t.dir && r.y + r.alt <= t.alt - t.baixo;
        expect(certo, `${nome}: ${b} cortado ${JSON.stringify(r)}`).toBe(true);
      }
      lista.forEach(([a, ra], i) => lista.slice(i + 1).forEach(([b, rb]) => expect(juntos(ra, rb), `${nome}: ${a} em cima de ${b}`).toBe(false)));
    }
    // O menu aberto cobre o resto, mas os itens dele não se cobrem nem saem da tela.
    const itens = d.menu.map((b) => d.botoes[b]);
    itens.forEach((a, i) => {
      expect(a.x >= t.esq && a.larg >= TOQUE.alvoMinimo, `${nome}: item do menu`).toBe(true);
      itens.slice(i + 1).forEach((b) => expect(juntos(a, b)).toBe(false));
    });
  };

  it('deitado, nada fica cortado, sobreposto ou pequeno, em nenhuma tela, tamanho ou mão', () => {
    for (const [l, a] of DEITADAS) for (const r of [0, 47]) for (const t of [0.8, 1, 1.4]) for (const c of [false, true]) conferir(tela(l, a, r), t, c);
  });

  it('em pé, os alvos continuam grandes e dentro da tela', () => {
    for (const [l, a] of EM_PE) {
      const d = dispor(tela(l, a));
      for (const b of BOTOES) {
        const r = d.botoes[b];
        expect(r.larg >= 44 && r.x >= 0 && r.x + r.larg <= l && r.y >= 0 && r.y + r.alt <= a, `${l}x${a} ${b}`).toBe(true);
      }
    }
  });

  it('respeita a faixa das informações no meio embaixo', () => {
    for (const [l, a] of DEITADAS) {
      const { botoes, base } = dispor(tela(l, a));
      expect(botoes.traseiro.x, `${l}x${a}`).toBeGreaterThanOrEqual(l / 2 + TOQUE.reservaMeio - 1);
      expect(base.x + base.larg).toBeLessThanOrEqual(l / 2 - TOQUE.reservaMeio);
      expect(botoes.emPe.y).toBeGreaterThanOrEqual(TOQUE.reservaCima);
    }
  });
});

describe('dedos', () => {
  const T = tela(844, 390);
  const d = dispor(T);
  let c: ControlesToque;
  let apertos: Acao[];
  const meio = (b: Botao): [number, number] => {
    const r = c.lugar(b);
    return [r.x + r.larg / 2, r.y + r.alt / 2];
  };
  beforeEach(() => {
    c = new ControlesToque();
    c.arrumar(d);
    apertos = [];
    c.aoApertar = (a) => apertos.push(a);
  });

  it('a pé, o analógico nasce onde o dedo toca; até o fim, corre', () => {
    c.desceu(1, 150, 250);
    expect(c.eixo).toEqual({ x: 0, y: 0 });
    c.andou(1, 150, 225);
    expect(c.eixo.y).toBeGreaterThan(0.3);
    expect(c.forca('freioTraseiro')).toBe(0);
    c.andou(1, 150, 120);
    expect(c.eixo.y).toBeCloseTo(1);
    expect(c.forca('freioTraseiro')).toBe(1);
    // O centro seguiu o dedo: voltar um pouco já freia a corrida.
    c.andou(1, 150, 150);
    expect(c.eixo.y).toBeLessThan(0.6);
    c.subiu(1);
    expect(c.eixo).toEqual({ x: 0, y: 0 });
  });

  it('cinco dedos ao mesmo tempo, e levantar um não mexe nos outros', () => {
    c.situar('moto', true, false);
    c.desceu(1, 120, 300);
    c.andou(1, 170, 280);
    c.desceu(2, ...meio('acelerar'));
    c.desceu(3, ...meio('freio'));
    c.desceu(4, 500, 150);
    c.andou(4, 530, 150);
    c.desceu(5, ...meio('emPe'));
    expect(c.guidao()).toBeGreaterThan(0.5);
    expect([c.forca('frente'), c.forca('tras')]).toEqual([1, 1]);
    const giro = { x: 0, y: 0 };
    c.somarGiro(giro);
    expect(giro.x).toBeCloseTo(30 * TOQUE.camera);
    expect(apertos).toContain('emPe');
    c.subiu(3);
    expect([c.forca('frente'), c.forca('tras')]).toEqual([1, 0]);
    expect(c.guidao()).toBeGreaterThan(0.5);
    c.subiu(1);
    expect([c.forca('frente'), c.guidao()]).toEqual([1, 0]);
  });

  it('sair do botão solta; entrar em outro de segurar passa para ele', () => {
    c.situar('moto', false, false);
    c.desceu(1, ...meio('freio'));
    c.andou(1, 500, 100);
    expect(c.forca('tras')).toBe(0);
    c.desceu(2, ...meio('freio'));
    c.andou(2, ...meio('traseiro'));
    expect([c.forca('tras'), c.forca('freioTraseiro')]).toEqual([0, 1]);
  });

  it('com Grau e Acelerar juntos, levantar um dedo não deixa a força dele presa', () => {
    c.situar('moto', false, false);
    c.desceu(1, ...meio('acelerar'));
    c.desceu(2, ...meio('grau'));
    expect([c.forca('puxar'), c.forca('frente')]).toEqual([1, 1]);
    c.subiu(2);
    expect([c.forca('puxar'), c.forca('frente')]).toEqual([0, 1]);
  });

  it('soltar tudo, trocar de tela e trocar de modo não deixam nada preso', () => {
    const nada = (): void => {
      for (const a of Object.keys(TECLAS) as Acao[]) expect(c.forca(a), a).toBe(0);
    };
    const apertar = (): void => {
      c.situar('moto', true, false);
      c.desceu(1, 120, 300);
      c.andou(1, 190, 300);
      c.desceu(2, ...meio('acelerar'));
      c.desceu(3, ...meio('umaMao'));
      expect([c.forca('umaMao'), c.forca('frente')]).toEqual([1, 1]);
    };
    apertar();
    c.soltarTudo();
    nada();
    expect(c.guidao()).toBe(0);
    c.andou(1, 300, 300);
    expect(c.guidao()).toBe(0);
    apertar();
    c.arrumar(d);
    nada();
    apertar();
    c.situar('queda', false, false);
    nada();
    c.situar('pe', false, false);
    nada();
  });

  it('o menu "Mais" abre, aperta e fecha; tocar fora também fecha', () => {
    c.desceu(1, ...meio('mais'));
    c.subiu(1);
    expect(c.visivel('chamarMoto')).toBe(true);
    c.desceu(1, ...meio('chamarMoto'));
    expect([apertos, c.menuAberto]).toEqual([['chamarMoto'], false]);
    c.subiu(1);
    c.desceu(1, ...meio('mais'));
    c.subiu(1);
    c.desceu(1, 200, 300);
    expect(c.menuAberto).toBe(false);
  });

  it('todo comando do teclado tem botão no toque, menos o FPS e o passo do tutorial', () => {
    const comBotao = new Set(BOTOES.map((b) => BOTOES_TOQUE[b].acao));
    const semBotao = (Object.keys(TECLAS) as Acao[]).filter((a) => !comBotao.has(a));
    // Esquerda e direita são o analógico; o passo do tutorial tem botão no próprio quadro.
    expect(semBotao).toEqual(['esquerda', 'direita', 'pular', 'fps']);
  });
});

describe('alavanca do grau', () => {
  it('descendo o dedo: larga o puxão, tira o gás e entra no freio traseiro, sem degrau', () => {
    const f = { puxar: 0, gas: 0, freioTraseiro: 0 };
    expect({ ...lerAlavanca(-ALAVANCA.puxar, f) }).toEqual({ puxar: 1, gas: 1, freioTraseiro: 0 });
    expect({ ...lerAlavanca(0, f) }).toEqual({ puxar: 0, gas: 1, freioTraseiro: 0 });
    expect({ ...lerAlavanca(CURSO, f) }).toEqual({ puxar: 0, gas: 0, freioTraseiro: 1 });
    let antes = Infinity;
    for (let p = -ALAVANCA.puxar; p <= CURSO; p++) {
      const { puxar, gas, freioTraseiro } = lerAlavanca(p, f);
      const soma = puxar + gas - freioTraseiro;
      expect(soma).toBeLessThanOrEqual(antes);
      expect(antes - soma === Infinity || antes - soma < 0.08).toBe(true);
      antes = soma;
    }
  });

  /** Um polegar humano: vê com atraso, anda com velocidade limitada, treme e só usa o botão Grau, sem levantar. */
  const empinar = (larg: number, alt: number, atraso: number, semente: number): number => {
    const d = dispor(tela(larg, alt));
    const c = new ControlesToque();
    c.arrumar(d);
    c.situar('moto', false, false);
    let acaso = semente;
    const sorte = (): number => (acaso = (acaso * 16807) % 2147483647) / 2147483647 - 0.5;
    const r = d.botoes.grau;
    const [x, y0] = [r.x + r.larg / 2, r.y + r.alt / 2];
    let y = y0;
    c.desceu(1, x, y);
    const g = grauInicial();
    const e = { angulo: 0, velocidade: 6, guidao: 0, esterco: 0, inclinacao: 0 };
    const visto: { th: number; giro: number }[] = [];
    let alvo = y;
    let pegou = false;
    for (let i = 0; i < 20 / LOOP.passo; i++) {
      visto.push({ th: g.th, giro: g.giro });
      const v = visto[Math.max(0, i - Math.round(atraso / LOOP.passo))]!;
      pegou ||= v.th > 0.55;
      // Decide 8 vezes por segundo: perto do neutro, um pouco acima se a frente cai, um pouco abaixo se sobe.
      if (pegou && i % 7 === 0) {
        const erro = v.th + v.giro * 0.35 - 0.93;
        alvo = y0 + d.unidade * (ALAVANCA.puxar + ALAVANCA.gas * 0.85 + Math.max(-45, Math.min(45, erro * 110)) + sorte() * 6);
      }
      const passo = 380 * LOOP.passo;
      y += Math.max(-passo, Math.min(passo, alvo - y));
      c.andou(1, x, Math.min(alt - 2, y));
      const comando = {
        gas: c.forca('frente'), freio: 0, freioTraseiro: c.forca('freioTraseiro'), puxar: c.forca('puxar'), guidao: 0, umaMao: false, alternarEmPe: false,
      };
      pilotar(e, comando, MOTO_INICIAL, frenteNoAr(g), true, LOOP.passo);
      const evento = moverGrau(g, { ...comando, freioDianteiro: 0, velocidade: e.velocidade, noChao: true }, MOTO_INICIAL, LOOP.passo);
      if (evento && pegou) return evento.tipo === 'pousou' ? evento.tempo : 0;
    }
    return g.tempo;
  };

  it('um polegar com atraso e tremor segura o grau por vários segundos, até na menor tela', () => {
    for (const [l, a] of [[568, 320], [844, 390], [1180, 820]] as const) {
      const tempos = [1, 77, 4242, 99991, 31337].map((s) => empinar(l, a, 0.15, s));
      for (const t of tempos) expect(t, `${l}x${a}`).toBeGreaterThan(4);
    }
  });
});

describe('textos e vibração', () => {
  it('no toque, as dicas falam dos botões da tela', () => {
    expect([tecla('puxar'), entreParenteses('mapa')]).toEqual(['Espaço', ' (M)']);
    usarNomesDoToque(true);
    expect([tecla('puxar'), entreParenteses('mapa')]).toEqual(['Grau', '']);
    const t = new Tutorial();
    for (t.comecar(); t.ativo; t.pular()) {
      for (const modo of ['pe', 'moto'] as const) {
        expect(t.tela(modo, tecla, true)!.texto).not.toMatch(/tecla|mouse|clique|Shift|Espaço|aperte|(?<!\p{L})[WSDFRHQECMT](?!\p{L})/u);
      }
    }
    usarNomesDoToque(false);
  });

  it('batida fraca não vibra, e a forte vibra mais', () => {
    expect(vibraDaBatida(0.05)).toBe(0);
    expect(vibraDaBatida(1)).toBeGreaterThan(vibraDaBatida(0.3));
  });
});
