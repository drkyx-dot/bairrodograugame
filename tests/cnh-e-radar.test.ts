import { describe, expect, it } from 'vitest';
import { MOTO_INICIAL } from '../src/config/ajustes';
import { CIDADE as C } from '../src/config/cidade';
import { CASSETETE } from '../src/config/policia';
import { CONES, PORTOES, PROVA, VAGA } from '../src/config/prova';
import { RADAR, RADARES } from '../src/config/radares';
import { criarMundoFisico } from '../src/core/fisica';
import { diferencaAngulo, limitar } from '../src/core/matematica';
import { interpretar, progressoInicial } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Cassetete } from '../src/gameplay/cassetete';
import { fazerBoletim } from '../src/gameplay/procurado';
import { Prova, type Candidato, type EventoProva } from '../src/gameplay/prova';
import { listarRadares, Radares, valorDaMulta } from '../src/gameplay/radares';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { Moto } from '../src/vehicles/moto';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta } from '../src/world/cidade-dados';

const DT = 1 / 60;
const planta = criarPlanta();
const patio = planta.quadras.find((q) => q.tipo === 'autoescola')!;
const montado = (p: Partial<Candidato> = {}): Candidato => ({ ...new Prova(patio).largada, velocidade: 0, grau: 0, naMoto: true, ...p });

describe('prova da CNH', () => {
  it('fica em frente à delegacia, com percurso dentro do muro e cones longe uns dos outros', () => {
    expect([patio.i, patio.j]).toEqual([...PROVA.quadra]);
    for (const [x, z] of CONES) {
      expect(x).toBeGreaterThan(-PROVA.patio + 1);
      expect(x).toBeLessThan(11);
      expect(Math.abs(z)).toBeLessThan(PROVA.patio - 1);
    }
    for (const p of PORTOES) for (const [x, z] of CONES) expect(Math.hypot(p.x - x, p.z - z)).toBeGreaterThan(0.8);
  });

  it('dá para passar sem nenhuma falta, com a moto e o bairro de verdade', async () => {
    const mundo = await criarMundoFisico();
    criarColisoresCidade(mundo, planta);
    const prova = new Prova(patio);
    prova.comecar();
    const moto = new Moto(mundo, { ...prova.largada, y: C.calcada }, MOTO_INICIAL);
    // Um caminho razoável: o que está pintado no chão.
    const caminho: [number, number][] = [
      [-17, 15], [-15.3, 10], [-17, 7], [-18.7, 4], [-17, 1], [-15.3, -2], [-17, -5], [-18.7, -8], [-18, -12], [-15, -15.5], [-10, -15.5], [-7.6, -14.5],
      [-7, -12], [-7, -9], [-7, -5], [-7, 0], [-7, 5], [-5.5, 8], [-2.6, 11], [-1.5, 14.5], [1.5, 15.9], [4.6, 14.4], [5.4, 12], [4.3, 9.2], [1.5, 8.1],
      [-1.5, 9.4], [-2.4, 12], [-1.4, 14.7], [1.5, 15.9], [4.6, 14.8], [6, 11], [6, 4], [6, -4], [6, -12],
    ];
    let k = 0;
    const eventos: EventoProva[] = [];
    for (let i = 0; i < 60 * PROVA.tempo && prova.ativa; i++) {
      const p = { x: moto.posicao.x - patio.x, z: moto.posicao.z - patio.z };
      while (k < caminho.length - 1 && Math.hypot(caminho[k]![0] - p.x, caminho[k]![1] - p.z) < 1.5) k++;
      const [x, z] = caminho[k]!;
      const ultimo = k === caminho.length - 1;
      const falta = Math.hypot(x - p.x, z - p.z);
      const erro = ultimo && falta < 1.6 ? 0 : diferencaAngulo(moto.posicao.angulo, Math.atan2(x - p.x, z - p.z));
      const quer = ultimo ? Math.min(4, Math.max(0, (falta - 0.3) * 1.3)) : 3.2;
      const v = moto.velocidade;
      moto.passo({ ...SEM_COMANDO, gas: v < quer ? 0.5 : 0, freio: v > quer + 0.4 || quer < 0.2 ? 0.6 : 0, guidao: limitar(-erro * 2.2, -1, 1) }, DT);
      mundo.step();
      moto.registrar();
      const e = prova.passo(DT, { ...moto.posicao, velocidade: Math.abs(moto.velocidade), grau: moto.grau.th, naMoto: !moto.caida });
      if (e) eventos.push(e);
    }
    expect(eventos).toEqual([{ tipo: 'aprovado', faltas: 0 }]);
    expect(prova.tempo).toBeGreaterThan(10);
  });

  it('reprova por grau, tombo, tempo, fuga e faltas demais; cone derrubado conta uma vez', () => {
    const fazer = (p: Partial<Candidato>, s = DT): EventoProva | null => {
      const prova = new Prova(patio);
      prova.comecar();
      let e: EventoProva | null = null;
      for (let t = 0; t < s && !e; t += DT) e = prova.passo(DT, montado(p));
      return e;
    };
    expect(fazer({ grau: PROVA.grau + 0.05 })).toMatchObject({ tipo: 'reprovado' });
    expect(fazer({ naMoto: false })).toMatchObject({ tipo: 'reprovado' });
    expect(fazer({ x: patio.x + 40 })).toMatchObject({ tipo: 'reprovado', motivo: 'Fugiu da prova' });
    expect(fazer({}, PROVA.tempo + 1)).toMatchObject({ tipo: 'reprovado', motivo: 'O tempo acabou' });

    const prova = new Prova(patio);
    prova.comecar();
    const em = (i: number): Candidato => montado({ x: patio.x + CONES[i]![0], z: patio.z + CONES[i]![1], velocidade: 3 });
    // Cones do corredor: longe das linhas que ele ainda vai cruzar.
    expect(prova.passo(DT, em(8))).toMatchObject({ tipo: 'falta', faltas: 1 });
    expect(prova.passo(DT, em(8))).toBeNull();
    prova.passo(DT, em(10));
    prova.passo(DT, em(12));
    expect(prova.passo(DT, em(14))).toMatchObject({ tipo: 'reprovado', motivo: 'Faltas demais' });
    // De novo, com os cones de pé.
    prova.comecar();
    expect([prova.faltas, prova.cones.some((c) => c.caiu)]).toEqual([0, false]);
  });

  it('parar na vaga antes de fazer o percurso não vale', () => {
    const prova = new Prova(patio);
    prova.comecar();
    for (let t = 0; t < 3; t += DT) expect(prova.passo(DT, montado({ x: patio.x + VAGA.x, z: patio.z + VAGA.z }))).toBeNull();
    expect(prova.ativa).toBe(true);
  });

  it('a aula da Tia Neide paga a taxa', () => {
    const c = new Carreira(progressoInicial(), () => undefined);
    expect(c.taxaDaProva).toBe(PROVA.taxa);
    c.progresso.missoes.push('aula');
    expect(c.taxaDaProva).toBe(0);
  });
});

describe('radares', () => {
  const passar = (r: Radares, qual: number, kmh: number, dirigindo = true): ReturnType<Radares['passo']> => {
    const { x, z, angulo } = r.lista[qual]!;
    const v = kmh / 3.6;
    let achou: ReturnType<Radares['passo']> = null;
    for (let d = -3; d <= 3; d += v * DT) {
      achou = r.passo(DT, { x: x + Math.sin(angulo) * d, z: z + Math.cos(angulo) * d, velocidade: v, dirigindo }, '12:30') ?? achou;
    }
    return achou;
  };

  it('são só três, um em cada tipo de estrada', () => {
    expect(RADARES).toHaveLength(3);
    const lista = listarRadares();
    for (const a of lista) for (const b of lista) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(100);
  });

  it('multa só quem passa do limite com folga, uma vez por passagem', () => {
    for (const i of [0, 1, 2]) {
      const { limite, nome } = listarRadares()[i]!;
      expect(passar(new Radares(), i, limite + RADAR.tolerancia - 1)).toBeNull();
      expect(passar(new Radares(), i, limite + 30, false)).toBeNull();
      const r = new Radares();
      expect(passar(r, i, limite + 30)?.multa).toMatchObject({ onde: nome, limite, velocidade: limite + 30, hora: '12:30' });
      expect(passar(r, i, limite + 30)).toBeNull();
    }
  });

  it('quanto mais depressa, mais cara', () => {
    expect([64, 70, 85, 130].map((v) => valorDaMulta(v, 60))).toEqual([0, 130, 200, 880]);
  });

  it('ser levado de um lugar a outro não é passar voando', () => {
    const r = new Radares();
    const { x, z } = r.lista[0]!;
    r.passo(DT, { x, z: z - 50, velocidade: 40, dirigindo: true }, '');
    expect(r.passo(DT, { x, z: z + 50, velocidade: 40, dirigindo: true }, '')).toBeNull();
  });

  it('paga uma ou todas; sem dinheiro, não paga; na delegacia entra na conta', () => {
    const c = new Carreira(progressoInicial(), () => undefined);
    const multa = (valor: number) => ({ onde: RADARES[0]!.nome, velocidade: 99, limite: 60, valor, hora: '10:00' });
    c.multar(multa(200));
    c.multar(multa(130));
    c.multar(multa(880));
    c.dinheiro = 150;
    expect(c.pagarMultas('todas')).toBeNull();
    expect(c.pagarMultas(1)).toBe(130);
    expect([c.dinheiro, c.progresso.multas.map((m) => m.valor)]).toEqual([20, [200, 880]]);
    c.dinheiro = 2000;
    expect(c.pagarMultas('todas')).toBe(1080);
    expect(c.pagarMultas('todas')).toBeNull();
    expect([c.dinheiro, c.progresso.multas]).toEqual([920, []]);
    const com = fazerBoletim(['rouboMoto'], 2, true, 9999, null, 330);
    const sem = fazerBoletim(['rouboMoto'], 2, true, 9999, null);
    expect(com.total - sem.total).toBe(330);
  });

  it('o save guarda as multas, o antigo começa sem nenhuma e valor estranho é ignorado', () => {
    const p = progressoInicial();
    p.multas.push({ onde: RADARES[1]!.nome, velocidade: 120, limite: 80, valor: 200, hora: '22:05' });
    expect(interpretar(JSON.stringify(p))!.multas).toEqual(p.multas);
    const { multas: _, ...antigo } = progressoInicial();
    expect(interpretar(JSON.stringify(antigo))!.multas).toEqual([]);
    expect(interpretar(JSON.stringify({ ...p, multas: [{ onde: '<b>x</b>', valor: 5 }, null, 7, { onde: RADARES[0]!.nome, valor: -3 }] }))!.multas).toEqual([]);
  });
});

describe('cassetete', () => {
  const eu = { x: 0, z: 0, angulo: 0, v: 10 };
  const rodar = (k: Cassetete, alvo: (t: number) => { x: number; z: number }, s: number, liberado = true): string[] => {
    const eventos: string[] = [];
    for (let t = 0; t < s; t += DT) {
      const e = k.passo(DT, eu, { ...alvo(t), angulo: 0, v: 10 }, 3, liberado);
      if (e) eventos.push(e);
    }
    return eventos;
  };
  it('ergue o braço só com o jogador à direita, dá tempo de fugir e espera entre os golpes', () => {
    const k = new Cassetete();
    expect(rodar(k, () => ({ x: -1.3, z: 0 }), 3)).toEqual(['ergueu', 'acertou']);
    expect(k.pronto).toBe(false);
    expect(rodar(new Cassetete(), () => ({ x: 1.3, z: 0 }), 3)).toEqual([]);
    // O braço passa de uma posição para a outra sem somar mais que um corpo inteiro.
    const visto = new Cassetete();
    let [alto, desceu] = [0, 0];
    for (let n = 0; n < 200; n++) {
      visto.passo(DT, eu, { x: -1.3, z: 0, angulo: 0, v: 10 }, 3, true);
      const { erguido, meio, batendo } = visto.braco;
      expect(erguido + meio + batendo).toBeLessThanOrEqual(1.0001);
      [alto, desceu] = [Math.max(alto, erguido), Math.max(desceu, batendo)];
    }
    expect([alto, desceu]).toEqual([1, expect.closeTo(1, 1)]);
    const outro = new Cassetete();
    // Desvia assim que o braço sobe.
    expect(rodar(outro, () => ({ x: outro.golpe ? -5 : -1.3, z: 0 }), 3)).toEqual(['ergueu', 'errou']);
    expect(rodar(new Cassetete(), () => ({ x: -1.3, z: 0 }), 3, false)).toEqual([]);
    expect(CASSETETE.aviso + CASSETETE.impacto).toBeGreaterThan(0.5);
  });
});
