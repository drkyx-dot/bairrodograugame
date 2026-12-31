import { Box3, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTOS } from '../src/config/economia';
import { FORMAS, FORMAS_DA_RUA, formaDaRua, medidasDa, raioPneu } from '../src/config/motos';
import { ModeloMoto } from '../src/vehicles/modelo-moto';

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
      for (const escape of ['original', 'curto', 'duplo']) {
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
    const cores = ['#1769d2', '#24282c', '#e5322d', '#f4f4f0', '#1f8a4c', '#7a2bbf', '#e07b1a'];
    expect(new Set(cores.map(formaDaRua))).toEqual(new Set(FORMAS_DA_RUA));
    expect(medidasDa(FORMAS.pops).eixo).toBeLessThan(medidasDa(FORMAS.ges).eixo);
  });
});
