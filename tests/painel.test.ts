import { describe, expect, it } from 'vitest';
import { GRAU as G } from '../src/config/ajustes';
import { partesDaDica, zonaDoGrau } from '../src/ui/painel';

describe('painel do jogo', () => {
  it('diz em que parte do grau a moto está', () => {
    const folga = 0.2;
    expect(zonaDoGrau(0, folga)).toBe('');
    expect(zonaDoGrau(0.4, folga)).toBe('subindo');
    expect(zonaDoGrau(G.equilibrio, folga)).toBe('bom');
    expect(zonaDoGrau(G.equilibrio - folga, folga)).toBe('bom');
    expect(zonaDoGrau(G.equilibrio + folga + 0.01, folga)).toBe('perigo');
  });

  it('separa a tecla da dica, e só quando ela está mesmo lá', () => {
    expect(partesDaDica('F: subir na moto', 'F')).toEqual({ tecla: 'F', texto: 'Subir na moto' });
    expect(partesDaDica('Pare: aqui é o desmanche', 'F')).toEqual({ tecla: '', texto: 'Pare: aqui é o desmanche' });
    expect(partesDaDica('O dono está por perto', '')).toEqual({ tecla: '', texto: 'O dono está por perto' });
  });
});
