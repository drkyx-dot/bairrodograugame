import { describe, expect, it } from 'vitest';
import { NIVEIS_QUALIDADE, QUALIDADE } from '../src/config/qualidade';
import { guardarQualidade, lerQualidade } from '../src/core/preferencias';

const armario = (inicial: string | null = null) => {
  let valor = inicial;
  return { getItem: () => valor, setItem: (_: string, v: string) => void (valor = v) };
};

describe('qualidade gráfica', () => {
  it('cada nível enxerga mais longe que o anterior', () => {
    const n = NIVEIS_QUALIDADE.map((k) => QUALIDADE[k]);
    for (let i = 1; i < n.length; i++) {
      expect(n[i]!.raioPerto).toBeGreaterThan(n[i - 1]!.raioPerto);
      expect(n[i]!.raioLonge).toBeGreaterThan(n[i - 1]!.raioLonge);
    }
  });

  it.each(NIVEIS_QUALIDADE)('na %s, a neblina esconde a troca de quadras e as cascatas são crescentes', (k) => {
    const q = QUALIDADE[k];
    expect(q.neblinaInicio).toBeLessThan(q.neblinaFim);
    // Meia quadra de folga: a distância pode ser medida até o centro dela.
    expect(q.neblinaFim).toBeLessThanOrEqual(q.raioLonge - 32);
    expect([...q.cascatas].sort((a, b) => a - b)).toEqual(q.cascatas);
    expect(Math.log2(q.resolucaoSombra) % 1).toBe(0);
  });
});

describe('preferências', () => {
  it('guarda e lê', () => {
    const a = armario();
    expect(lerQualidade(a)).toBe('media');
    expect(guardarQualidade('alta', a)).toBe(true);
    expect(lerQualidade(a)).toBe('alta');
  });

  it('ignora valor inválido e armazenamento bloqueado', () => {
    expect(lerQualidade(armario('ultra'))).toBe('media');
    const quebrado = {
      getItem: (): string => { throw new Error('bloqueado'); },
      setItem: (): void => { throw new Error('bloqueado'); },
    };
    expect(lerQualidade(quebrado)).toBe('media');
    expect(guardarQualidade('baixa', quebrado)).toBe(false);
  });
});
