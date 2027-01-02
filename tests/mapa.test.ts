import { RADARES } from '../src/config/radares';
import { describe, expect, it } from 'vitest';
import { CIDADE } from '../src/config/cidade';
import { FILTROS_MAPA, MAPA, MAPA_GRANDE, NOMES_FORA, NOMES_LUGARES, RUAS_HORIZONTAIS, RUAS_VERTICAIS } from '../src/config/mapa';
import { guardarFiltrosMapa, lerFiltrosMapa } from '../src/core/preferencias';
import { giroNoMinimapa, prenderNaBorda, projetarMinimapa } from '../src/ui/mapa';
import { giroNoMapa } from '../src/ui/mapa-grande';
import { listarLugares } from '../src/ui/mapa-lugares';
import { aproximar, arrastar, enquadrar, escalaInteira, paraMundo, paraTela, vistaInteira } from '../src/ui/mapa-vista';
import { criarPlanta, LADO } from '../src/world/cidade-dados';
import { LIMITES } from '../src/world/fora-dados';

/** Para onde aponta, na tela, uma seta "para cima" girada em sentido horário. */
const ponta = (giro: number) => ({ x: Math.sin(giro), y: -Math.cos(giro) });

describe('minimapa', () => {
  it.each([0, Math.PI / 2, Math.PI, -Math.PI / 2])('com a câmera em %f, a frente fica em cima e a direita à direita', (a) => {
    const frente = projetarMinimapa(Math.sin(a) * 10, Math.cos(a) * 10, a, 2);
    expect(frente.x).toBeCloseTo(0);
    expect(frente.y).toBeCloseTo(-20);
    const direita = projetarMinimapa(-Math.cos(a) * 10, Math.sin(a) * 10, a, 2);
    expect(direita.x).toBeCloseTo(20);
    expect(direita.y).toBeCloseTo(0);
  });

  it('a seta do jogador aponta para onde ele vai', () => {
    for (const camera of [0, 1, 3, -2]) {
      for (const angulo of [0, 0.7, -2.4]) {
        const p = projetarMinimapa(Math.sin(angulo), Math.cos(angulo), camera, 1);
        const seta = ponta(giroNoMinimapa(angulo, camera));
        expect(seta.x).toBeCloseTo(p.x);
        expect(seta.y).toBeCloseTo(p.y);
      }
    }
  });

  it('prende na borda só o que está longe, sem mudar a direção', () => {
    expect(prenderNaBorda({ x: 30, y: -40 }, 80)).toEqual({ x: 30, y: -40, preso: false });
    const p = prenderNaBorda({ x: 300, y: -400 }, 80);
    expect(p.preso).toBe(true);
    expect(p.x).toBeCloseTo(48);
    expect(p.y).toBeCloseTo(-64);
  });
});

describe('mapa grande', () => {
  /** Mundo inteiro em uma janela quadrada de lado 1. */
  const projetarMapa = (x: number, z: number) => paraTela(vistaInteira({ larg: 1, alt: 1 }), { larg: 1, alt: 1 }, x, z);
  const janela = { larg: 1500, alt: 1000 };

  it('a roda aproxima e afasta sem tirar do lugar o ponto embaixo do cursor', () => {
    const v = vistaInteira(janela);
    const antes = paraMundo(v, janela, 700, 420);
    aproximar(v, janela, 700, 420, 1.2);
    const depois = paraMundo(v, janela, 700, 420);
    expect(depois.x).toBeCloseTo(antes.x);
    expect(depois.z).toBeCloseTo(antes.z);
    aproximar(v, janela, 0, 0, 1000);
    expect(v.escala).toBe(MAPA_GRANDE.zoomMaximo);
    aproximar(v, janela, 0, 0, 0.0001);
    expect(v).toEqual(vistaInteira(janela));
  });

  it('arrastar leva o mapa junto com o cursor e para na beirada', () => {
    const v = { x: 190, z: 150, escala: 4 };
    const p = paraMundo(v, janela, 300, 300);
    arrastar(v, janela, 50, -30);
    expect(paraTela(v, janela, p.x, p.z).x).toBeCloseTo(350);
    expect(paraTela(v, janela, p.x, p.z).y).toBeCloseTo(270);
    arrastar(v, janela, 1e6, 1e6);
    expect(paraMundo(v, janela, 250, 0).x).toBeCloseTo(MAPA.meio[0] - MAPA.lado / 2);
    expect(paraMundo(v, janela, 0, 0).z).toBeCloseTo(MAPA.meio[1] - MAPA.lado / 2);
  });

  it('mostra a rota inteira', () => {
    const v = vistaInteira(janela);
    const pontos = [{ x: 60, z: 64 }, { x: 320, z: 64 }, { x: 320, z: 300 }];
    enquadrar(v, janela, pontos);
    expect(v.escala).toBeGreaterThan(escalaInteira(janela));
    for (const q of pontos) {
      const t = paraTela(v, janela, q.x, q.z);
      expect(t.x).toBeGreaterThan(0);
      expect(t.x).toBeLessThan(janela.larg);
      expect(t.y).toBeGreaterThan(0);
      expect(t.y).toBeLessThan(janela.alt);
    }
  });

  it('a lista de lugares sai da planta, com nome e sem repetir', () => {
    const planta = criarPlanta();
    const lugares = listarLugares(planta);
    const locais = planta.quadras.flatMap((q) => q.locais);
    expect(lugares).toHaveLength(locais.length + Object.keys(NOMES_LUGARES).length + NOMES_FORA.length + RADARES.length + ['hospital', 'bar'].length);
    expect(new Set(lugares.map((l) => l.id)).size).toBe(lugares.length);
    for (const l of locais) expect(lugares).toContainEqual(expect.objectContaining({ tipo: l.tipo, nome: l.nome, ...l.ponto, filtro: 'locais' }));
    // Um local novo entra sozinho.
    const q = planta.quadras[0]!;
    const novo = { ...locais[0]!, nome: 'Lugar novo' };
    const outra = { ...planta, quadras: [{ ...q, locais: [novo] }, ...planta.quadras.slice(1)] };
    expect(listarLugares(outra).some((l) => l.nome === 'Lugar novo')).toBe(true);
  });

  it('guarda a escolha dos filtros, e o que faltar ou estiver estragado aparece', () => {
    const guardado = new Map<string, string>();
    const armario = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v) };
    const tudo = Object.fromEntries(Object.keys(FILTROS_MAPA).map((k) => [k, true]));
    expect(lerFiltrosMapa(armario)).toEqual(tudo);
    guardarFiltrosMapa({ ...lerFiltrosMapa(armario), policia: false }, armario);
    expect(lerFiltrosMapa(armario)).toEqual({ ...tudo, policia: false });
    guardado.set('bairro-do-grau:mapa', '{"moto":3,');
    expect(lerFiltrosMapa(armario)).toEqual(tudo);
  });

  it('o mundo inteiro cabe, com X para a direita e norte (-Z) para cima', () => {
    const canto = projetarMapa(0, 0);
    const oposto = projetarMapa(LADO, LADO);
    expect(canto.x).toBeGreaterThan(0);
    expect(oposto.x).toBeLessThan(1);
    for (const r of LIMITES) {
      for (const p of [projetarMapa(r.x0, r.z0), projetarMapa(r.x1, r.z1)]) {
        expect(Math.min(p.x, p.y)).toBeGreaterThan(0);
        expect(Math.max(p.x, p.y)).toBeLessThan(1);
      }
    }
    expect(projetarMapa(MAPA.meio[0], MAPA.meio[1])).toEqual({ x: 0.5, y: 0.5 });
    expect(oposto.y).toBeGreaterThan(canto.y);
  });

  it('a seta concorda com a projeção', () => {
    for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2, 0.6]) {
      const de = projetarMapa(100, 100);
      const ate = projetarMapa(100 + Math.sin(a) * 50, 100 + Math.cos(a) * 50);
      const tamanho = Math.hypot(ate.x - de.x, ate.y - de.y);
      const seta = ponta(giroNoMapa(a));
      expect(seta.x).toBeCloseTo((ate.x - de.x) / tamanho);
      expect(seta.y).toBeCloseTo((ate.y - de.y) / tamanho);
    }
  });

  it('toda rua, praça e campinho tem nome, sem repetir', () => {
    expect(RUAS_VERTICAIS).toHaveLength(CIDADE.quadras + 1);
    expect(RUAS_HORIZONTAIS).toHaveLength(CIDADE.quadras + 1);
    const ruas = [...RUAS_VERTICAIS, ...RUAS_HORIZONTAIS];
    expect(new Set(ruas).size).toBe(ruas.length);
    const especiais = criarPlanta().quadras.filter((q) => q.tipo === 'campo' || q.tipo === 'praca').map((q) => `${q.i},${q.j}`);
    expect(Object.keys(NOMES_LUGARES).sort()).toEqual(especiais.sort());
  });
});
