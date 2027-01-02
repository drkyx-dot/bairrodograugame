import { existsSync } from 'node:fs';
import { Box3, Vector3, type BufferAttribute, type SkinnedMesh } from 'three';
import { describe, expect, it } from 'vitest';
import { FEMININO, JUNTAS } from '../src/config/corpo';
import { enquadrarSelecao, JOGAVEIS, jogavel, SELECAO } from '../src/config/personagens';
import { ROUPAS, type Categoria } from '../src/config/roupas';
import { interpretar, progressoInicial } from '../src/core/save';
import { aparenciaDe, guardaRoupaInicial, trocarPersonagem, vestirRoupa, visualInicial } from '../src/gameplay/guarda-roupa';
import { ModeloPersonagem, type Aparencia } from '../src/player/modelo';

const corpoDe = (m: ModeloPersonagem): SkinnedMesh => m.raiz.getObjectByName('corpo') as SkinnedMesh;
/** Meia largura do corpo de pé, em uma altura, sem os braços. */
function largura(m: ModeloPersonagem, y: number): number {
  const g = corpoDe(m).geometry;
  const [pos, osso, peso] = [g.getAttribute('position') as BufferAttribute, g.getAttribute('skinIndex'), g.getAttribute('skinWeight')];
  let maior = 0;
  for (let i = 0; i < pos.count; i++) if (osso.getX(i) === 0 && peso.getX(i) > 0.5 && Math.abs(pos.getY(i) - y) < 0.02) maior = Math.max(maior, Math.abs(pos.getX(i)));
  return maior;
}

describe('escolha do personagem', () => {
  it('são dois, com nomes próprios, as mesmas notas e roupas que existem e são de graça', () => {
    expect(JOGAVEIS.map((j) => j.nome)).toEqual(['Miguel', 'Manu']);
    expect(JOGAVEIS[0].notas).toEqual(JOGAVEIS[1].notas);
    for (const j of JOGAVEIS) {
      for (const [c, id] of Object.entries(visualInicial(j.id))) expect(ROUPAS[c as Categoria].find((r) => r.id === id)?.preco, `${j.id} ${c} ${id}`).toBe(0);
    }
    expect(jogavel('ninguém').id).toBe('miguel');
  });

  it('cada um guarda a sua roupa, e o que foi comprado serve para os dois', () => {
    const p = { ...progressoInicial(), dinheiro: 1000 };
    vestirRoupa(p, 'camisa', 'polo');
    expect(trocarPersonagem(p.roupas, 'manu')).toBe(true);
    expect(trocarPersonagem(p.roupas, 'manu')).toBe(false);
    expect(p.roupas.vestindo).toEqual(visualInicial('manu'));
    const antes = p.dinheiro;
    vestirRoupa(p, 'camisa', 'polo');
    expect(p.dinheiro).toBe(antes);
    vestirRoupa(p, 'camisa', 'preta');
    trocarPersonagem(p.roupas, 'miguel');
    expect(p.roupas.vestindo.camisa).toBe('polo');
    trocarPersonagem(p.roupas, 'manu');
    expect(p.roupas.vestindo.camisa).toBe('preta');
    // Passa pelo save inteiro.
    expect(interpretar(JSON.stringify(p))!.roupas).toEqual(p.roupas);
  });

  it('save antigo continua com o Miguel, e save estragado não quebra', () => {
    const { quem: _, ...antigo } = guardaRoupaInicial();
    const lido = interpretar(JSON.stringify({ ...progressoInicial(), roupas: antigo }))!;
    expect(lido.roupas.quem).toBe('miguel');
    expect(lido.roupas.vestindo).toEqual(antigo.vestindo);
    const ruim = interpretar(JSON.stringify({ ...progressoInicial(), roupas: { quem: 'manu', vestindo: { camisa: 'nada disso', cabelo: 'black' }, guardado: { camisa: 'dourado' } } }))!;
    expect(ruim.roupas.vestindo).toEqual({ ...visualInicial('manu'), cabelo: 'black' });
    expect(ruim.roupas.guardado).toEqual(visualInicial('miguel'));
  });

  it('a Manu nunca aparece de barba, mesmo que o save diga', () => {
    const a = aparenciaDe({ ...visualInicial('manu'), barba: 'cheia' }, 'manu');
    expect(a.barba).toBeUndefined();
    expect(a.corpo).toBe('feminino');
    expect(aparenciaDe(visualInicial('miguel')).barba).toBe('cavanhaque');
  });
});

describe('corpo feminino', () => {
  const liso: Aparencia = { molde: 'lisa', barra: 'jeans', perna: '#34567f' };
  it('tem cintura mais fina, ombros mais estreitos e a mesma altura', () => {
    const [ele, ela] = [new ModeloPersonagem(liso), new ModeloPersonagem({ ...liso, corpo: 'feminino' })];
    expect(largura(ela, 1.09)).toBeLessThan(largura(ele, 1.09) * 0.88);
    expect(largura(ela, 1.36)).toBeLessThan(largura(ele, 1.36) * 0.95);
    expect(largura(ela, 1.09) / largura(ela, 0.9)).toBeLessThan(0.85);
    const alto = (m: ModeloPersonagem): number => new Box3().setFromBufferAttribute(corpoDe(m).geometry.getAttribute('position') as BufferAttribute).max.y;
    expect(alto(ela)).toBeCloseTo(alto(ele), 2);
  });

  it('os braços giram no lugar certo, e trocar de corpo na hora não deforma ninguém', () => {
    const trocado = new ModeloPersonagem(liso);
    trocado.vestir({ ...liso, corpo: 'feminino' });
    const novo = new ModeloPersonagem({ ...liso, corpo: 'feminino' });
    for (const m of [trocado, novo]) {
      m.raiz.updateMatrixWorld(true);
      const malha = corpoDe(m);
      expect(malha.skeleton.bones[2]!.position.x).toBeCloseTo(-FEMININO.ombro);
      // De pé, cada ponto fica exatamente onde foi moldado.
      const pos = malha.geometry.getAttribute('position') as BufferAttribute;
      const [a, b] = [new Vector3(), new Vector3()];
      for (let i = 0; i < pos.count; i += 37) {
        malha.applyBoneTransform(i, a.fromBufferAttribute(pos, i));
        expect(a.distanceTo(b.fromBufferAttribute(pos, i))).toBeLessThan(1e-5);
      }
    }
    trocado.vestir(liso);
    trocado.reiniciarPose();
    expect(corpoDe(trocado).skeleton.bones[2]!.position.x).toBeCloseTo(-JUNTAS.ombro[0]);
  });

  it('veste todas as roupas da loja sem ponto perdido', () => {
    const m = new ModeloPersonagem();
    const base = visualInicial('manu');
    for (const c of Object.keys(ROUPAS) as Categoria[]) {
      for (const r of ROUPAS[c]) {
        m.vestir(aparenciaDe({ ...base, [c]: r.id }, 'manu'));
        const g = corpoDe(m).geometry;
        expect(g.getAttribute('molde').count, r.id).toBe(g.getAttribute('position').count);
        g.computeBoundingBox();
        const { min, max } = g.boundingBox!;
        expect([...min.toArray(), ...max.toArray()].every(Number.isFinite), r.id).toBe(true);
        expect(max.y, r.id).toBeLessThan(1.9);
        expect(Math.max(max.x, -min.x), r.id).toBeLessThan(0.34);
      }
    }
  });
});

describe('tela de seleção', () => {
  it('em qualquer tela, os dois aparecem do topete ao tênis', () => {
    for (const [l, a] of [[1920, 1080], [1366, 768], [844, 390], [915, 412], [1024, 768], [390, 844], [768, 1024], [2560, 1080]] as const) {
      const { escala, x, y } = enquadrarSelecao(l, a);
      for (const nome of ['miguel', 'manu'] as const) {
        const { onde: [ox, oy], tamanho: [w, h] } = SELECAO.figuras[nome];
        expect(x + (ox + 15) * escala, `${l}x${a} ${nome}`).toBeGreaterThanOrEqual(0);
        expect(x + (ox + w - 15) * escala, `${l}x${a} ${nome}`).toBeLessThanOrEqual(l);
        expect(y + oy * escala, `${l}x${a} ${nome}`).toBeGreaterThanOrEqual(0);
        expect(y + (oy + h - 15) * escala, `${l}x${a} ${nome}`).toBeLessThanOrEqual(a);
      }
    }
  });

  it('as camadas estão no jogo', () => {
    for (const f of Object.values(SELECAO.arquivos)) expect(existsSync(`public/assets/imagens/${f}`), f).toBe(true);
  });
});
