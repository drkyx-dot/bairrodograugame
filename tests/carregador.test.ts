import { Mesh, BoxGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { criarPlanta, LADO } from '../src/world/cidade-dados';
import { CarregadorQuadras, distanciaQuadra, escolherNivel } from '../src/world/carregador';

const raios = { raioPerto: 80, raioLonge: 200 };
const planta = criarPlanta();
const criar = () => {
  const vivos = new Set<Mesh>();
  let construidos = 0;
  const c = new CarregadorQuadras(planta.quadras, () => [() => {
    const malha = new Mesh(new BoxGeometry());
    malha.geometry.addEventListener('dispose', () => vivos.delete(malha));
    vivos.add(malha);
    construidos++;
    return malha;
  }]);
  const completar = (x: number, z: number): void => {
    for (let i = 0; i < 200 && c.atualizar(x, z, raios) > 0; i++);
    c.atualizar(x, z, raios);
  };
  return { c, vivos, completar, total: () => construidos };
};

describe('carregamento por distância', () => {
  it('tem folga na troca de nível, para não piscar', () => {
    expect(escolherNivel(85, null, raios)).toBe('longe');
    expect(escolherNivel(85, 'perto', raios)).toBe('perto');
    expect(escolherNivel(95, 'perto', raios)).toBe('longe');
    expect(escolherNivel(205, null, raios)).toBeNull();
    expect(escolherNivel(205, 'longe', raios)).toBe('longe');
  });

  it('constrói uma quadra por vez, começando pela mais próxima', () => {
    const { c, total } = criar();
    c.atualizar(32, 32, raios);
    expect(total()).toBe(1);
    expect(c.grupo.children[0]?.position).toMatchObject({ x: 32, z: 32 });
  });

  it('monta uma quadra em várias partes, sem mostrar pela metade', () => {
    const c = new CarregadorQuadras(planta.quadras, () => [() => new Mesh(), () => new Mesh(), () => new Mesh()]);
    c.atualizar(32, 32, raios);
    c.atualizar(32, 32, raios);
    expect(c.contar().perto).toBe(0);
    c.atualizar(32, 32, raios);
    expect(c.contar().perto).toBe(1);
    expect(c.grupo.children[0]?.children).toHaveLength(3);
  });

  it('mostra só o que está no alcance, cada quadra uma vez', () => {
    const { c, completar } = criar();
    completar(0, 0);
    const esperado = planta.quadras.filter((q) => distanciaQuadra(q, 0, 0) <= raios.raioPerto).length;
    expect(c.contar().perto).toBe(esperado);
    const visiveis = c.grupo.children.filter((o) => o.visible);
    expect(visiveis).toHaveLength(c.contar().perto + c.contar().longe);
    expect(new Set(visiveis.map((o) => `${o.position.x},${o.position.z}`)).size).toBe(visiveis.length);
  });

  it('libera a memória do que ficou para trás', () => {
    const { c, vivos, completar } = criar();
    completar(0, 0);
    completar(LADO, LADO);
    completar(0, 0);
    expect(vivos.size).toBe(c.grupo.children.length);
    for (const o of c.grupo.children) expect(distanciaQuadra({ x: o.position.x, z: o.position.z }, 0, 0)).toBeLessThan(213);
  });

  it('nunca deixa buraco ao trocar de nível: o antigo fica até o novo ficar pronto', () => {
    const { c, completar } = criar();
    completar(0, 0);
    const antes = c.contar();
    c.atualizar(64, 64, raios);
    const depois = c.contar();
    expect(depois.perto + depois.longe).toBeGreaterThanOrEqual(antes.perto + antes.longe);
  });
});
