import { describe, expect, it } from 'vitest';
import { PERSONAGEM as P } from '../src/config/ajustes';
import { estadoInicial, moverAPe, type ComandoAPe } from '../src/player/movimento';

const DT = 1 / 60;
const parado: ComandoAPe = { x: 0, y: 0, correr: false, pular: false, anguloCamera: 0 };
const noChao = () => ({ ...estadoInicial(), noChao: true, tempoNoAr: 0 });

describe('regras de andar e pular', () => {
  it('anda e corre nas velocidades configuradas', () => {
    for (const correr of [false, true]) {
      const e = noChao();
      for (let i = 0; i < 120; i++) moverAPe(e, { ...parado, y: 1, correr }, DT);
      expect(e.velocidade).toBeCloseTo(correr ? P.velCorrer : P.velAndar, 2);
    }
  });

  it('W segue a câmera e D vai para a direita da tela', () => {
    const andar = (c: Partial<ComandoAPe>) => {
      const e = noChao();
      let d = { x: 0, y: 0, z: 0 };
      for (let i = 0; i < 120; i++) d = moverAPe(e, { ...parado, ...c }, DT);
      return d;
    };
    expect(andar({ y: 1 }).z).toBeGreaterThan(0.08);
    expect(andar({ y: 1, anguloCamera: Math.PI / 2 }).x).toBeGreaterThan(0.08);
    // Olhando para +Z, a direita da tela é -X.
    expect(andar({ x: 1 }).x).toBeLessThan(-0.08);
  });

  it('não pula duas vezes no ar', () => {
    const e = noChao();
    moverAPe(e, { ...parado, pular: true }, DT);
    expect(e.velVertical).toBeGreaterThan(4);
    for (let i = 0; i < 20; i++) moverAPe(e, parado, DT);
    const antes = e.velVertical;
    moverAPe(e, { ...parado, pular: true }, DT);
    expect(e.velVertical).toBeLessThan(antes);
  });

  it('perdoa o pulo logo após sair da beirada, mas não muito depois', () => {
    const tentar = (passosNoAr: number): number => {
      const e = noChao();
      moverAPe(e, parado, DT);
      e.noChao = false;
      for (let i = 0; i < passosNoAr; i++) moverAPe(e, parado, DT);
      moverAPe(e, { ...parado, pular: true }, DT);
      return e.velVertical;
    };
    expect(tentar(2)).toBeGreaterThan(0);
    expect(tentar(15)).toBeLessThan(0);
  });

  it('lembra do pulo apertado pouco antes de pousar', () => {
    const e = estadoInicial();
    moverAPe(e, { ...parado, pular: true }, DT);
    moverAPe(e, parado, DT);
    e.noChao = true;
    moverAPe(e, parado, DT);
    expect(e.velVertical).toBeGreaterThan(0);
  });
});
