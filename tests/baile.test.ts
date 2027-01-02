import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { DANCAS } from '../src/config/dancas';
import { BAILE } from '../src/config/baile';
import { BATIDAO, comporBatidao } from '../src/core/batidao';
import { abrirEspaco, Agenda, ehHoraDoBaile, lugaresNaPista } from '../src/gameplay/baile';
import { ModeloPersonagem } from '../src/player/modelo';
import { criarSorteio } from '../src/world/cidade-dados';

describe('agenda do baile', () => {
  it('só de noite, atravessando a meia-noite', () => {
    expect([19, 20.5, 23, 0, 3, 3.5, 12].map(ehHoraDoBaile)).toEqual([false, true, true, true, true, false, false]);
  });
  it('tem em algumas noites, uma vez por noite, e acaba de madrugada', () => {
    const sorteio = criarSorteio(4);
    const a = new Agenda(3, sorteio);
    let noites = 0;
    for (let n = 0; n < 200; n++) {
      let comecos = 0;
      for (let h = 18; h < 30; h += 1 / 60) {
        const e = a.passo(1, h % 24, 0);
        if (e === 'comecou') comecos++;
        if (!ehHoraDoBaile(h % 24)) expect(a.campo).toBeNull();
        else if (a.campo !== null) expect([0, 1, 2]).toContain(a.campo);
      }
      expect(comecos).toBeLessThanOrEqual(1);
      noites += comecos;
    }
    expect(noites).toBeGreaterThan(80);
    expect(noites).toBeLessThan(175);
  });
  it('a chuva acaba com o baile, e ele não volta na mesma noite', () => {
    const a = new Agenda(3, () => 0);
    expect(a.passo(1, 21, 0)).toBe('comecou');
    expect(a.passo(1, 21, 0.9)).toBe('choveu');
    for (let t = 0; t < 600; t++) expect(a.passo(1, 22, 0)).toBeNull();
  });
});

describe('pista', () => {
  it('ninguém nasce em cima de ninguém, nem fora da pista', () => {
    const l = lugaresNaPista(BAILE.pessoas.alta, criarSorteio(9));
    expect(l).toHaveLength(BAILE.pessoas.alta);
    l.forEach((p, i) => {
      expect(p.x >= BAILE.pista.x[0] && p.x <= BAILE.pista.x[1] && Math.abs(p.z) <= BAILE.pista.z).toBe(true);
      for (const q of l.slice(i + 1)) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThanOrEqual(BAILE.pista.folga);
    });
  });
  it('abre espaço para quem anda e sai da frente da moto', () => {
    const casa = { x: 0, z: 10 };
    const moto = { x: 0.2, z: 0, angulo: 0, velocidade: 10, aPe: false };
    const novo = abrirEspaco(casa, moto);
    expect(Math.abs(novo.x - moto.x)).toBeCloseTo(BAILE.espaco.veiculo);
    expect(novo.z).toBeCloseTo(10);
    expect(abrirEspaco(casa, { ...moto, angulo: Math.PI })).toBe(casa);
    // Vindo de outro lado, também sai para fora do caminho.
    const deLado = abrirEspaco(casa, { x: -8, z: 9.5, angulo: Math.PI / 2, velocidade: 8, aPe: false });
    expect(Math.abs(deLado.z - 9.5)).toBeCloseTo(BAILE.espaco.veiculo);
    const pe = abrirEspaco(casa, { x: 0, z: 9.8, angulo: 0, velocidade: 1, aPe: true });
    expect(Math.hypot(pe.x, pe.z - 9.8)).toBeCloseTo(BAILE.espaco.pe);
  });
});

it('o batidão não estoura, não fica mudo e emenda no compasso', () => {
  const taxa = 11025;
  const som = comporBatidao(taxa);
  expect(som.length / taxa).toBeCloseTo((60 / BATIDAO.bpm) * 4 * BATIDAO.compassos, 2);
  let [maior, soma, salto] = [0, 0, 0];
  for (const v of som) { maior = Math.max(maior, Math.abs(v)); soma += v * v; }
  for (let i = 1; i < 2000; i++) salto = Math.max(salto, Math.abs(som[i]! - som[i - 1]!));
  expect(maior).toBeLessThanOrEqual(0.9);
  expect(Math.sqrt(soma / som.length)).toBeGreaterThan(0.12);
  expect(Math.abs(som[0]! - som.at(-1)!)).toBeLessThanOrEqual(salto + 0.05);
});

it('dançando, os pés não entram no chão e nada sai do lugar', () => {
  const m = new ModeloPersonagem();
  const corpo = m.raiz.getObjectByName('corpo') as import('three').SkinnedMesh;
  const p = new Vector3();
  for (const passo of DANCAS.map((d) => d.id)) {
    for (let b = 0; b < 4; b += 0.37) {
      m.reiniciarPose();
      m.animar(0, true, 0.03);
      m.dancar(passo, b);
      m.raiz.updateMatrixWorld(true);
      let [baixo, alto] = [9, 0];
      for (let i = 0; i < corpo.geometry.getAttribute('position').count; i += 3) {
        corpo.getVertexPosition(i, p);
        expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
        baixo = Math.min(baixo, p.y);
        alto = Math.max(alto, p.y);
      }
      expect(baixo, `${passo} ${b}`).toBeGreaterThan(-0.045);
      expect(baixo).toBeLessThan(0.16);
      expect(alto).toBeLessThan(2.15);
    }
  }
});
