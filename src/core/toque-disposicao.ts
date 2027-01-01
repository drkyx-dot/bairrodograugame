import { MENU, PEQUENOS, TOQUE as T, type Botao } from '../config/toque';
import { limitar } from './matematica';

export interface Ret { x: number; y: number; larg: number; alt: number }

/** Tamanho da tela e o que o recorte da câmera e as barras do sistema tomam de cada lado (px). */
export interface TelaToque { larg: number; alt: number; cima: number; baixo: number; esq: number; dir: number }

export interface Disposicao {
  /** Escala de tudo: 1 em um celular comum. */
  unidade: number;
  tela: TelaToque;
  botoes: Record<Botao, Ret>;
  /** Os que só aparecem com o menu "Mais" aberto. */
  menu: readonly Botao[];
  /** A pé, a ação fica logo acima de Pular; em veículo, acima do acelerador. */
  acaoAPe: Ret;
  /** Lugar de descanso do analógico e do guidão. */
  base: Ret;
  /** Onde o dedo pode começar o analógico. */
  area: Ret;
}

/**
 * Lugar de cada controle, em pixels. Conta pura, para provar em teste que nada fica cortado, sobreposto nem pequeno
 * demais em nenhuma tela. `tamanho` é a preferência do jogador; se não couber, vale o maior que couber.
 */
export function dispor(tela: TelaToque, tamanho = 1, canhoto = false): Disposicao {
  const { larg, alt, cima, baixo } = tela;
  // Conta tudo para destro; para canhoto, espelha no fim.
  const [esq, dir] = canhoto ? [tela.dir, tela.esq] : [tela.esq, tela.dir];
  const subir = Math.max(0, alt - T.alturaTablet) * T.subirNoTablet;
  const chao = alt - baixo - T.margem - subir;
  const pequeno = T.alvoMinimo;
  const inteiro = (u: number, n: number): number => Math.max(pequeno, Math.floor(n * u));
  const caber = (u: number): number => Math.max(T.unidadeAperto, u);

  // Altura: dois botões pequenos, a ação e a alavanca, um em cima do outro.
  const unidade = caber(Math.min(
    limitar(alt / T.alturaNormal, T.unidadeMin, T.unidadeMax) * tamanho,
    (chao - cima - T.margem - (pequeno + T.vao) * 2 - T.vao) / (T.alavancaAlt + T.acaoAlt),
  ));
  // Largura do canto direito: alavanca, freio e freio traseiro lado a lado, sem entrar na faixa do meio.
  const meio = larg / 2 + T.reservaMeio;
  const canto = larg - dir - T.margem - meio - T.vao * 2;
  const traseiroLarg = inteiro(Math.min(unidade, canto / (T.alavancaLarg + T.freio + T.freioTraseiro)), T.freioTraseiro);
  const uLado = caber(Math.min(unidade, (canto - traseiroLarg) / (T.alavancaLarg + T.freio)));
  // Canto esquerdo: o guidão e, em cima dele, as manobras.
  const uEsq = caber(Math.min(unidade, (chao - cima - T.reservaCima - T.vao - inteiro(unidade, T.manobra)) / T.base));

  const direita = larg - dir - T.margem;
  /** Retângulo pelo canto de baixo, à direita. */
  const por = (x: number, y: number, l: number, a: number): Ret => ({ x: x - l, y: y - a, larg: l, alt: a });
  const alavanca = por(direita, chao, inteiro(uLado, T.alavancaLarg), inteiro(unidade, T.alavancaAlt));
  const ladoFreio = inteiro(uLado, T.freio);
  const freio = por(alavanca.x - T.vao, chao, ladoFreio, ladoFreio);
  const acima = por(alavanca.x - T.vao, freio.y - T.vao, ladoFreio, ladoFreio);
  const traseiro = por(freio.x - T.vao, chao, traseiroLarg, traseiroLarg);
  const ladoPular = inteiro(unidade, T.pular);
  const pular = por(direita, chao, ladoPular, ladoPular);
  const acao = por(direita, Math.min(alavanca.y, acima.y) - T.vao, Math.min(inteiro(unidade, T.acaoLarg), larg * 0.5), inteiro(unidade, T.acaoAlt));
  const acaoAPe = por(direita, pular.y - T.vao, acao.larg, acao.alt);
  const ladoBase = inteiro(uEsq, T.base);
  const base: Ret = { x: esq + T.margem, y: chao - ladoBase, larg: ladoBase, alt: ladoBase };
  const manobra = inteiro(unidade, T.manobra);
  const emPe: Ret = { x: base.x, y: base.y - T.vao - manobra, larg: manobra, alt: manobra };
  const umaMao: Ret = { ...emPe, x: emPe.x + manobra + T.vao };
  const areaAlt = (alt - cima) * T.areaAlt;
  const area: Ret = { x: 0, y: alt - areaAlt, larg: larg * T.areaLarg, alt: areaAlt };
  const teto = acao.y;
  if (canhoto) {
    for (const r of [alavanca, freio, acima, traseiro, pular, acao, acaoAPe, base, emPe, umaMao, area]) r.x = larg - r.x - r.larg;
  }

  // Os pequenos ficam sempre na beirada direita: tantos quantos couberem acima do que houver embaixo deles.
  const limite = canhoto ? emPe.y : teto;
  const topo = cima + T.margem;
  const cabem = limitar(Math.floor((limite - topo) / (pequeno + T.vao)), 2, T.pequenosMax);
  const x = larg - tela.dir - T.margem - pequeno;
  const pequenos = PEQUENOS.slice(0, cabem).map((b, i) => [b, { x, y: topo + i * (pequeno + T.vao), larg: pequeno, alt: pequeno }]);
  const menu = [...PEQUENOS.slice(cabem), ...MENU];
  const larguraItem = Math.min(T.itemLarg, (x - tela.esq - T.margem - T.vao * T.itensPorLinha) / T.itensPorLinha);
  const itens = menu.map((b, i) => {
    const coluna = (i % T.itensPorLinha) + 1;
    return [b, { x: x - coluna * (larguraItem + T.vao), y: topo + Math.floor(i / T.itensPorLinha) * (pequeno + T.vao), larg: larguraItem, alt: pequeno }];
  });
  return {
    unidade, tela, base, area, acaoAPe, menu,
    botoes: {
      ...Object.fromEntries(pequenos), ...Object.fromEntries(itens),
      acelerar: alavanca, freio, grau: acima, freioMao: acima, traseiro, pular, acao, emPe, umaMao,
    } as Record<Botao, Ret>,
  };
}
