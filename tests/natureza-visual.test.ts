import { Color, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { CAPIM, FOLHAGEM } from '../src/config/natureza';
import { NIVEIS_QUALIDADE } from '../src/config/qualidade';
import { criarPlanta, type Especie } from '../src/world/cidade-dados';
import { MATERIAL_FOLHAS } from '../src/world/folhagem';
import { desenharFolhas, noQuadro, QUADROS, type Quadro } from '../src/world/folhas-textura';
import { Grama, ondeNasceCapim } from '../src/world/grama';
import { criarMar } from '../src/world/mar';
import { geometriaDaEspecie, instanciarArvores } from '../src/world/natureza';
import { alturaNaSerra, FIM_ESTRADA, pertoDaEstrada, TRACADO } from '../src/world/relevo';
import { mapaDeGraos } from '../src/world/ruido-nuvens';
import { BEIRA, DECLIVE } from '../src/world/solo-material';
import { alturaFora } from '../src/world/fora-dados';
import { ORLA } from '../src/config/mundo';

const ESPECIES: readonly Especie[] = ['comum', 'ipe-amarelo', 'ipe-rosa', 'palmeira'];
const planta = criarPlanta();

describe('folha de desenhos', () => {
  const n = 256;
  const dados = desenharFolhas(n);
  const cobertura = (q: Quadro): number => {
    const [x, y, l, a] = QUADROS[q];
    let cheios = 0;
    let total = 0;
    for (let j = Math.ceil(y * n); j < (y + a) * n; j++) for (let i = Math.ceil(x * n); i < (x + l) * n; i++, total++) cheios += Number(dados[(j * n + i) * 4 + 3]! > FOLHAGEM.corte * 255);
    return cheios / total;
  };
  it('recorta folhas, flores, palma e capim; casca e miolo são fechados', () => {
    for (const q of ['folhas', 'flores', 'palma', 'capim'] as const) {
      expect(cobertura(q), q).toBeGreaterThan(0.25);
      expect(cobertura(q), q).toBeLessThan(0.9);
    }
    expect(cobertura('casca')).toBe(1);
    expect(cobertura('miolo')).toBe(1);
  });
  it('as coordenadas nunca saem do quadro', () => {
    for (const q of Object.keys(QUADROS) as Quadro[]) {
      const [x, y, l, a] = QUADROS[q];
      for (const [u, v] of [[-1, -1], [0, 0], [1, 1], [2, 2]] as const) {
        const [s, t] = noQuadro(q, u, v);
        expect(s > x && s < x + l && t > y && t < y + a).toBe(true);
      }
    }
  });
  it('o detalhe do chão fica em torno do meio-tom, para não mudar a cor geral', () => {
    const g = mapaDeGraos(128);
    for (const canal of [0, 1]) {
      let soma = 0;
      for (let i = canal; i < g.length; i += 2) soma += g[i]!;
      expect(Math.abs(soma / (g.length / 2) - 128)).toBeLessThan(28);
    }
  });
});

describe('árvores', () => {
  it('todo modelo é leve, válido, tem textura e nasce no chão', () => {
    for (const e of ESPECIES) {
      for (const d of ['perto', 'medio', 'longe'] as const) {
        for (const simples of [false, true]) {
          const g = geometriaDaEspecie(e, d, simples);
          const pos = g.getAttribute('position');
          for (const nome of ['position', 'normal', 'color', 'uv']) expect(g.getAttribute(nome).array.every(Number.isFinite), `${e} ${d} ${nome}`).toBe(true);
          expect(pos.count / 3, `${e} ${d}`).toBeLessThan(d === 'perto' ? 1100 : 260);
          g.computeBoundingBox();
          expect(Math.abs(g.boundingBox!.min.y)).toBeLessThan(0.1);
        }
      }
    }
  });

  it('a sombra usa só uma parte dos ramos, e o desenho volta inteiro depois', () => {
    const malha = instanciarArvores('comum', planta.quadras.flatMap((q) => q.arvores).slice(0, 3), 'perto', { x: 0, z: 0 }, 0);
    expect(malha.material).toBe(MATERIAL_FOLHAS);
    const total = malha.geometry.getAttribute('position').count;
    const chamar = (f: unknown): void => (f as () => void)();
    chamar(malha.onBeforeShadow);
    expect(malha.geometry.drawRange.count).toBeGreaterThan(total * 0.2);
    expect(malha.geometry.drawRange.count).toBeLessThan(total * 0.7);
    chamar(malha.onAfterShadow);
    expect(malha.geometry.drawRange.count).toBe(Infinity);
  });
});

describe('capim', () => {
  const nasce = ondeNasceCapim(planta);
  const cor = new Color();
  const ponto = TRACADO[Math.floor(TRACADO.length * 0.3)]!;
  const plantadas = (g: Grama): Vector3[] => {
    const m = new Matrix4();
    return Array.from({ length: g.malha.count }, (_, i) => (g.malha.getMatrixAt(i, m), m.clone())).filter((k) => k.elements[5] > 0).map((k) => new Vector3().setFromMatrixPosition(k));
  };

  it('não nasce no asfalto, na rua, na areia nem nos caminhos da praça', () => {
    // A linha da estrada acaba no meio do canteiro da rotatória, onde há grama.
    for (const p of TRACADO) if (Math.hypot(p.x - FIM_ESTRADA.x, p.z - FIM_ESTRADA.z) > 9) expect(nasce(p.x, p.z, cor)).toBeNull();
    expect(nasce(64, 100, cor)).toBeNull();
    expect(nasce(200, ORLA.calcadaoFim + 10, cor)).toBeNull();
    const praca = planta.quadras.find((q) => q.tipo === 'praca')!;
    expect(nasce(praca.x, praca.z + 15, cor)).toBeNull();
    expect(nasce(praca.x + 15, praca.z + 15, cor)).not.toBeNull();
  });

  it('fica colado no chão, fora da pista, e anda com o jogador sem passar do espaço reservado', () => {
    const g = new Grama(nasce);
    for (let k = 0; k < 6; k++) g.atualizar(ponto.x + k * 9, ponto.z + k * 7, 'alta', Infinity);
    const lista = plantadas(g);
    expect(lista.length).toBe(g.total);
    expect(lista.length).toBeGreaterThan(300);
    expect(g.malha.visible).toBe(true);
    for (const p of lista) {
      expect(Math.abs(p.y + 0.02 - alturaNaSerra(p.x, p.z))).toBeLessThan(0.01);
      expect(pertoDaEstrada(p.x, p.z).distancia).toBeGreaterThan(6);
      expect(Math.max(Math.abs(p.x - ponto.x - 45), Math.abs(p.z - ponto.z - 35))).toBeLessThan(CAPIM.alcance.alta + CAPIM.quadrado * 2);
    }
  });

  it('volta igual no mesmo lugar, some na rua e respeita a qualidade', () => {
    const g = new Grama(nasce);
    const foto = (): string => plantadas(g).map((p) => p.toArray().map((v) => v.toFixed(2)).join()).sort().join(';');
    g.atualizar(ponto.x, ponto.z, 'alta', Infinity);
    const antes = foto();
    g.atualizar(130, 180, 'alta', Infinity);
    expect(g.malha.visible).toBe(g.total > 0);
    g.atualizar(ponto.x, ponto.z, 'alta', Infinity);
    expect(foto()).toBe(antes);
    let ultimo = Infinity;
    for (const nivel of [...NIVEIS_QUALIDADE].reverse()) {
      g.atualizar(ponto.x, ponto.z, nivel, Infinity);
      expect(g.total).toBeLessThan(ultimo);
      ultimo = g.total;
    }
    expect(g.total).toBe(0);
    expect(g.malha.visible).toBe(false);
  });
});

describe('mar', () => {
  it('cobre até o horizonte com poucas faces, e a beira bate com a areia da física', () => {
    const mar = criarMar();
    expect(mar).toBeInstanceOf(Mesh);
    expect(mar).not.toBeInstanceOf(InstancedMesh);
    expect(mar.geometry.index!.count / 3).toBeLessThan(20000);
    mar.geometry.computeBoundingBox();
    expect(mar.geometry.boundingBox!.max.z).toBeGreaterThan(500);
    expect(alturaFora(200, BEIRA)).toBeCloseTo(ORLA.mar, 3);
    expect(alturaFora(200, BEIRA + 10)).toBeCloseTo(ORLA.mar - 10 * DECLIVE, 3);
  });
});
