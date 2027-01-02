import { SkinnedMesh, Vector3 } from 'three';
import { afterEach, describe, expect, it } from 'vitest';
import { afinar, pontoDaCabeca } from '../src/player/corpo';
import { ModeloPersonagem, qualidadeDasPessoas, type Aparencia } from '../src/player/modelo';

const ROUPAS: Aparencia[] = [
  {}, { molde: 'regata', calcado: 'chinelo', corrente: '#ffffff' }, { molde: 'jaqueta', barra: 'jeans', corte: 'trancas', oculos: '#000000' },
  { molde: 'moletom', barra: 'moletom', calcado: 'cano-alto', corte: 'comprido' },
  { molde: 'corta-vento', barra: 'jeans', corte: 'degrade', rasgado: true, doisTons: true }, { molde: 'time' }, { molde: 'listrada' }, { molde: 'comprida', corte: 'black' },
  { molde: 'social', estampa: 'floral', barra: 'cargo', calcado: 'slide', corte: 'nago', brinco: '#ffffff', oculos: '#000000', modeloOculos: 'lupa' },
  { molde: 'lisa', corte: 'dreads', corrente: '#ffffff', modeloCorrente: 'grossa' }, { corte: 'cacheado', oculos: '#000000', modeloOculos: 'redondo' }, { corte: 'rabo' }, { corte: 'moicano' },
];
const corpoDe = (m: ModeloPersonagem): SkinnedMesh => m.raiz.getObjectByName('corpo') as SkinnedMesh;
const todos = function* (c: SkinnedMesh): Generator<[number, Vector3]> {
  const pos = c.geometry.getAttribute('position');
  for (let i = 0; i < pos.count; i++) yield [i, c.getVertexPosition(i, new Vector3())];
};
/** Maior aresta depois da pose: pele rasgada ou ponto perdido vira uma aresta enorme. */
function maiorAresta(m: ModeloPersonagem): number {
  m.raiz.updateMatrixWorld(true);
  const c = corpoDe(m);
  const pontos = [...todos(c)].map(([, p]) => p);
  const indice = c.geometry.index!;
  let maior = 0;
  for (let i = 0; i < indice.count; i += 3) {
    for (const [a, b] of [[0, 1], [1, 2], [2, 0]] as const) maior = Math.max(maior, pontos[indice.getX(i + a)]!.distanceTo(pontos[indice.getX(i + b)]!));
  }
  return maior;
}

afterEach(() => qualidadeDasPessoas('alta'));

describe('corpo', () => {
  it.each(ROUPAS)('pesos somam 1, ossos existem e a pessoa tem o tamanho certo: %o', (roupa) => {
    const m = new ModeloPersonagem(roupa);
    m.raiz.updateMatrixWorld(true);
    const c = corpoDe(m);
    const [ossos, pesos] = [c.geometry.getAttribute('skinIndex'), c.geometry.getAttribute('skinWeight')];
    let [baixo, alto] = [9, 0];
    for (const [i, p] of todos(c)) {
      const soma = pesos.getX(i) + pesos.getY(i) + pesos.getZ(i) + pesos.getW(i);
      if (Math.abs(soma - 1) > 1e-4 || ossos.getX(i) >= c.skeleton.bones.length) throw new Error(`ponto ${i} solto`);
      baixo = Math.min(baixo, p.y);
      alto = Math.max(alto, p.y);
    }
    expect(baixo).toBeGreaterThan(-0.01);
    expect(baixo).toBeLessThan(0.01);
    expect(alto).toBeGreaterThan(1.7);
    expect(alto).toBeLessThan(1.85);
  });

  it('não rasga andando, correndo, na moto nem em pé no banco', () => {
    const m = new ModeloPersonagem();
    const parado = maiorAresta(m);
    for (const v of [1.5, 6]) {
      for (let k = 0; k < 12; k++) {
        m.animar(v, true, 0.05);
        expect(maiorAresta(m)).toBeLessThan(parado + 0.09);
      }
    }
    for (const emPe of [0, 1]) {
      m.posarNaMoto({ mao: (l) => [l * 0.34, 1.02, 0.38], pe: (l) => [l * 0.2, 0.34, -0.05], emPe, maoSolta: 0, grau: 0 });
      expect(maiorAresta(m)).toBeLessThan(parado + 0.14);
    }
  });

  it('nas qualidades leves tem bem menos triângulos', () => {
    const conta = (): number => corpoDe(new ModeloPersonagem()).geometry.index!.count / 3;
    const completo = conta();
    expect(completo).toBeLessThan(15500);
    qualidadeDasPessoas('baixa');
    expect(conta()).toBeLessThan(completo * 0.7);
  });

  it('o jogador tem 1,75 m, sem contar o cabelo', () => {
    const c = corpoDe(new ModeloPersonagem({ corte: 'raspado' }));
    let alto = 0;
    for (const [, p] of todos(c)) alto = Math.max(alto, p.y);
    expect(alto).toBeCloseTo(1.75, 2);
  });

  it('a sola fica reta no chão com a perna dobrada', () => {
    const m = new ModeloPersonagem();
    m.posarNaMoto({ mao: (l) => [l * 0.34, 1.02, 0.38], pe: (l) => [l * 0.2, 0.34, -0.05], emPe: 0, maoSolta: 0, grau: 0 });
    m.raiz.updateMatrixWorld(true);
    const pe = corpoDe(m).skeleton.bones[12]!;
    expect(new Vector3(0, 0, 1).transformDirection(pe.matrixWorld).y).toBeCloseTo(0, 1);
  });
});

describe('formas', () => {
  it('a curva passa por todos os anéis', () => {
    const aneis = [[0, 0.1, 0.1], [0.5, 0.2, 0.15], [1, 0.1, 0.1]] as const;
    const fina = afinar(aneis, 0.1);
    for (const [y, l] of aneis) expect(fina.find((a) => Math.abs(a[0] - y) < 1e-9)?.[1]).toBeCloseTo(l);
  });

  it('o rosto é igual dos dois lados e o nariz sai para a frente', () => {
    const [d, e] = [pontoDaCabeca(0.4, 1.6), pontoDaCabeca(-0.4, 1.6)];
    expect(d[0]).toBeCloseTo(-e[0]);
    expect(d[2]).toBeCloseTo(e[2]);
    expect(pontoDaCabeca(0, 1.78)[2]).toBeGreaterThan(pontoDaCabeca(0.35, 1.78)[2] + 0.008);
  });
});
