import { Box3, Vector3, type SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTOS_DO_BONDE } from '../src/config/morro';
import { MOTOS, PINTURAS } from '../src/config/economia';
import { FORMAS, FORMAS_DA_RUA, formaDaRua, medidasDa, raioPneu } from '../src/config/motos';
import { interpretar, motoDeFabrica, progressoInicial } from '../src/core/save';
import { DESENHO } from '../src/config/motos-visual';
import { OSSOS } from '../src/player/corpo';
import { ModeloPersonagem } from '../src/player/modelo';
import { desenharEstampas, QUANTAS_ESTAMPAS } from '../src/vehicles/estampas';
import { apoiosDaForma, larguraEm } from '../src/vehicles/garfo';
import { MaterialMoto } from '../src/vehicles/material-moto';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import { montarMoto } from '../src/vehicles/montar-moto';

const montar = (estilo: keyof typeof FORMAS, escape = 'original'): ModeloMoto => {
  const m = new ModeloMoto({ cor: '#ff5a3c', roda: '#d4d9db', escape, estilo }, null);
  m.raiz.updateMatrixWorld(true);
  return m;
};

describe('forma das motos', () => {
  it('cada moto da loja tem o seu esqueleto', () => {
    expect(new Set(MOTOS.map((m) => m.estilo)).size).toBe(MOTOS.length);
    const esqueletos = MOTOS.map(({ estilo }) => {
      const f = FORMAS[estilo];
      return [f.entreEixos, f.banco.alto, f.guidao.alto, f.guidao.larg, ...f.pneus.map(raioPneu)].join(' ');
    });
    expect(new Set(esqueletos).size).toBe(MOTOS.length);
  });

  // Comprimento e largura aproximados das motos que serviram de inspiração (m).
  it.each([
    ['pops', 1.843, 0.727], ['bizu', 1.891, 0.727], ['cege', 2.032, 0.739], ['bros', 2.067, 0.81], ['landra', 2.15, 0.82], ['xre', 2.171, 0.83],
    ['pororoca', 2.03, 0.685], ['horneta', 2.15, 0.74], ['tigrao', 2.31, 0.935], ['ges', 2.207, 0.952], ['milerre', 2.073, 0.848],
  ] as const)('%s tem tamanho de moto de verdade', (id, comprimento, largura) => {
    const t = new Box3().setFromObject(montar(id).raiz).getSize(new Vector3());
    expect(Math.abs(t.z - comprimento)).toBeLessThan(0.15);
    expect(Math.abs(t.x - largura)).toBeLessThan(0.1);
  });

  it('as rodas tocam o chão, e nada passa para baixo dele', () => {
    for (const { estilo } of MOTOS) {
      for (const escape of ['original', 'curto', 'duplo', 'esportivo', 'megafone', 'gp', 'reto']) {
        const y = new Box3().setFromObject(montar(estilo, escape).raiz, true).min.y;
        expect(Math.abs(y), `${estilo} ${escape}`).toBeLessThan(0.01);
      }
    }
  });

  it('motos iguais dividem a mesma geometria', () => {
    const geometrias = (m: ModeloMoto): string[] => {
      const ids: string[] = [];
      m.raiz.traverse((o) => 'geometry' in o && ids.push((o.geometry as { uuid: string }).uuid));
      return ids;
    };
    expect(geometrias(montar('cege'))).toEqual(geometrias(montar('cege')));
  });

  it('a cor da moto do trânsito decide o modelo, e todos os modelos aparecem', () => {
    const cores = ['#1769d2', '#24282c', '#e5322d', '#f4f4f0', '#1f8a4c', '#7a2bbf', '#e07b1a', ...MOTOS_DO_BONDE];
    expect(new Set(cores.map(formaDaRua))).toEqual(new Set(FORMAS_DA_RUA));
    expect(medidasDa(FORMAS.pops).eixo).toBeLessThan(medidasDa(FORMAS.ges).eixo);
  });
});

describe('GêS 1250', () => {
  it('sai da loja branca e de rodas pretas; as outras seguem com as cores de sempre', () => {
    expect(motoDeFabrica('ges')).toMatchObject({ pintura: 'branco', roda: 'preta' });
    expect(motoDeFabrica('cege')).toMatchObject({ pintura: 'vermelho', roda: 'prata' });
  });

  it('quem já tinha ganha as cores novas, menos se já tinha pintado', () => {
    const ler = (pintura: string, roda: string) =>
      interpretar(JSON.stringify({ ...progressoInicial(), versao: 3, garagem: { ges: { pintura, roda }, cege: { pintura: 'vermelho', roda: 'prata' } } }))!.garagem;
    expect(ler('vermelho', 'prata')['ges']).toMatchObject({ pintura: 'branco', roda: 'preta' });
    expect(ler('vermelho', 'prata')['cege']).toMatchObject({ pintura: 'vermelho', roda: 'prata' });
    expect(ler('verde', 'prata')['ges']).toMatchObject({ pintura: 'verde', roda: 'prata' });
  });

  it('as faixas do tanque e do bico estão nas peças certas, e o desenho acha as tintas pelo nome', () => {
    const { fixa } = montarMoto(FORMAS.ges, 'original');
    for (const qual of ['tanque', 'bico'] as const) {
      const com = fixa.filter(({ geometria }) => geometria.getAttribute('desenho')?.getZ(0) === DESENHO[qual]);
      expect(com).toHaveLength(1);
      // O desenho usa a frente e a altura de cada ponto, sem espelhar.
      const { geometria: g } = com[0]!;
      expect(g.getAttribute('desenho').getX(5)).toBeCloseTo(g.getAttribute('position').getZ(5));
      expect(g.getAttribute('desenho').getY(5)).toBeCloseTo(g.getAttribute('position').getY(5));
    }
    const shader = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '#include <common>\n#include <lights_physical_fragment>' };
    new MaterialMoto([{ cor: '#fff', aspereza: 1 }], ['tinta', 'faixa', 'filete', 'letras'], true).onBeforeCompile(shader as never);
    for (const i of [1, 2, 3]) expect(shader.fragmentShader).toContain(`paletaCor[${i}]`);
    expect(shader.fragmentShader).not.toMatch(/#(faixa|filete|letras)#/);
    expect(shader.uniforms['edicao']!.value).toBe(1);
  });

  it('a pintura azul é a edição do bairro; as outras não têm escrita', () => {
    const { cores } = FORMAS.ges;
    expect(Object.entries(cores!).filter(([, c]) => c.edicao).map(([cor]) => cor)).toEqual([PINTURAS.find((p) => p.id === 'azul-metalico')!.cor]);
    expect(Object.keys(cores!)).toContain(PINTURAS.find((p) => p.id === 'branco')!.cor);
  });

  it('as letras têm miolo cheio e a borda da textura fica vazia', () => {
    const t = desenharEstampas();
    const larg = 256 * QUANTAS_ESTAMPAS;
    expect(t).toHaveLength(larg * 128);
    expect(Math.max(...t)).toBeGreaterThan(170);
    for (let x = 0; x < larg; x++) expect(Math.max(t[x]!, t[127 * larg + x]!)).toBeLessThan(77);
  });
});

describe('piloto em cima da moto', () => {
  it.each(Object.entries(FORMAS))('%s: as pernas passam por fora da carroceria', (_, f) => {
    const { mao, pedaleira, assento } = apoiosDaForma(f);
    const m = new ModeloPersonagem({ molde: 'corta-vento', barra: 'jeans' });
    m.posarNaMoto({ assento, mao: (l) => mao(l), pe: pedaleira, emPe: 0, maoSolta: 0, grau: 0 });
    m.raiz.updateMatrixWorld(true);
    const corpo = m.raiz.getObjectByName('corpo') as SkinnedMesh;
    const [ossos, pesos] = [corpo.geometry.getAttribute('skinIndex'), corpo.geometry.getAttribute('skinWeight')];
    const joelho = new Vector3().setFromMatrixPosition(corpo.skeleton.bones[OSSOS.joelho[1]]!.matrixWorld);
    const p = new Vector3();
    let fundo = 0;
    for (let i = 0; i < pesos.count; i++) {
      // Da metade da coxa até o meio da canela. Mais para cima, ele está sentado no banco.
      if (!(OSSOS.quadril as readonly number[]).includes(ossos.getX(i)) && !(OSSOS.joelho as readonly number[]).includes(ossos.getX(i))) continue;
      corpo.getVertexPosition(i, p);
      if (Math.hypot(p.y - joelho.y, p.z - joelho.z) > 0.2) continue;
      fundo = Math.max(fundo, larguraEm(f, p.z, p.y) - Math.abs(p.x));
    }
    // O pano amassa um pouco contra o tanque; mais que isto, seria atravessar.
    expect(fundo).toBeLessThan(0.03);
    expect(joelho.x).toBeLessThan(0.37);
  });
});
