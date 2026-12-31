import { describe, expect, it } from 'vitest';
import { CIDADE as C } from '../src/config/cidade';
import { LETREIROS } from '../src/config/casas';
import { CORRIDA } from '../src/config/corridas';
import { MOTOS } from '../src/config/economia';
import { MISSAO, MISSOES, PERSONAGENS } from '../src/config/missoes';
import { interpretar, progressoInicial } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Corridas } from '../src/gameplay/corridas';
import { acharLugar, Missoes, premiar, type EventoMissao, type JogadorMissao } from '../src/gameplay/missoes';
import { criarPlanta, criarSorteio } from '../src/world/cidade-dados';
import { projetar } from '../src/world/casas';
import { Solidos } from '../src/world/solidos';

const planta = criarPlanta();
const solidos = new Solidos(planta);
const livre = (x: number, z: number): boolean => !solidos.empurrar({ x, z }, 0.6);
const LONGE: JogadorMissao = { x: -500, z: -500, velocidade: 0, modo: 'pe' };

function criar(feitas: string[] = []) {
  const m = new Missoes(planta, livre, () => feitas);
  const eventos: EventoMissao[] = [];
  m.aoEvento = (e) => void eventos.push(e);
  return { m, eventos, feitas };
}

/** Cumpre a etapa atual do jeito certo. */
function cumprir(m: Missoes): void {
  const e = m.etapa!;
  const p = m.destino;
  if (e.tipo === 'falar') {
    m.passo(0.1, { ...p!, velocidade: 0, modo: 'pe' });
    m.conversou();
  } else if (e.tipo === 'ir') m.passo(0.1, { ...p!, velocidade: 12, modo: e.veiculo ?? 'moto' });
  else if (e.tipo === 'contar') m.receber(e.o, e.o === 'finas' || e.o === 'vendas' ? 1 : e.meta);
  else m.receber('fugas', 1);
}

describe('roteiro das missões', () => {
  it('são dez, com ids e personagens diferentes, e sempre há uma liberada', () => {
    expect(MISSOES).toHaveLength(10);
    expect(new Set(MISSOES.map((m) => m.id)).size).toBe(10);
    expect(new Set(MISSOES.map((m) => m.quem)).size).toBe(10);
    for (let n = 0; n < 10; n++) expect(MISSOES.filter((m) => m.requer <= n).length).toBeGreaterThan(n);
    for (const m of MISSOES) if (m.moto) expect(MOTOS.map((o) => o.id)).toContain(m.moto);
  });

  it.each(MISSOES.map((m) => [m.nome, m] as const))('%s: lugares livres, na rua certa, e prazos possíveis', (_, m) => {
    let antes: { x: number; z: number } | null = null;
    for (const e of m.etapas) {
      const lugares = e.tipo === 'ir' ? e.pontos : e.tipo === 'fugir' || !e.onde ? [] : [e.onde];
      let caminho = 0;
      for (const l of lugares) {
        const p = acharLugar(l, planta, livre);
        expect(livre(p.x, p.z)).toBe(true);
        if (!('local' in l)) {
          const daRua = Math.min(...[p.x, p.z].map((v) => Math.abs(v - Math.round(v / C.passo) * C.passo)));
          expect(daRua).toBeLessThan(C.meiaRua + 2);
        }
        if (antes) caminho += Math.abs(p.x - antes.x) + Math.abs(p.z - antes.z);
        antes = p;
      }
      if (e.tipo !== 'ir' || !e.prazo) continue;
      // Dá para cumprir com a moto mais lenta, sem ser de graça.
      expect(caminho / e.prazo, e.texto).toBeLessThan(9);
      expect(caminho / e.prazo, e.texto).toBeGreaterThan(1.5);
    }
  });

  it('todas podem ser cumpridas do começo ao fim, na ordem', () => {
    const { m, eventos, feitas } = criar();
    for (const missao of MISSOES) {
      expect(m.iniciar(missao.id), missao.nome).toBe(true);
      for (let k = 0; m.ativa && k < 60; k++) cumprir(m);
      expect(eventos.at(-1)).toEqual({ tipo: 'cumpriu', missao });
      feitas.push(missao.id);
    }
  });
});

describe('regras', () => {
  it('nada aparece antes de o jogador aceitar, nem depois de desistir', () => {
    const { m, eventos } = criar();
    const nada = (): void => {
      expect([m.destino, m.esperando, m.objetivo, m.tempo]).toEqual([null, null, '', null]);
    };
    for (const p of planta.quadras) m.passo(1, { x: p.x, z: p.z, velocidade: 0, modo: 'pe' });
    nada();
    expect(eventos).toEqual([]);
    m.iniciar('pao');
    expect(m.destino).not.toBeNull();
    expect(m.esperando?.quem).toBe('arlindo');
    m.desistir();
    nada();
  });

  it('só uma por vez, e as trancadas não abrem', () => {
    const { m } = criar();
    expect(m.iniciar('lenda')).toBe(false);
    expect(m.iniciar('pao')).toBe(true);
    expect(m.iniciar('aula')).toBe(false);
  });

  it('para conversar é preciso parar', () => {
    const { m, eventos } = criar();
    m.iniciar('pao');
    m.passo(0.1, { ...m.destino!, velocidade: MISSAO.velConversa + 1, modo: 'moto' });
    expect(eventos.some((e) => e.tipo === 'conversa')).toBe(false);
    m.passo(0.1, { ...m.destino!, velocidade: 0, modo: 'moto' });
    m.passo(0.1, { ...m.destino!, velocidade: 0, modo: 'moto' });
    expect(eventos.filter((e) => e.tipo === 'conversa')).toHaveLength(1);
  });

  it('perde por tempo, por cair com o bolo e por ser preso', () => {
    const { m, eventos } = criar();
    m.iniciar('pao');
    cumprir(m);
    m.passo(999, LONGE);
    expect(eventos.at(-1)).toMatchObject({ tipo: 'falhou', motivo: 'O tempo acabou' });
    m.iniciar('bolo');
    m.caiu(); // ainda sem o bolo
    expect(m.ativa).not.toBeNull();
    cumprir(m);
    m.passo(0.1, { ...m.destino!, velocidade: 3, modo: 'pe' }); // tem que ser de moto
    expect(m.etapa?.tipo).toBe('ir');
    m.caiu();
    expect(m.ativa).toBeNull();
    m.iniciar('aula');
    m.falhar('Você foi preso');
    expect(m.ativa).toBeNull();
  });

  it('grau curto não vale, nem somando vários', () => {
    const { m } = criar();
    m.iniciar('aula');
    cumprir(m);
    for (let k = 0; k < 5; k++) m.receber('grauTempo', 1);
    expect(m.etapa?.tipo).toBe('contar');
    m.receber('grauTempo', 2.6);
    expect(m.etapa?.tipo).toBe('falar');
  });

  it('o prêmio extra vem uma vez só; repetir paga menos', () => {
    const c = new Carreira(progressoInicial(), () => undefined);
    const racha = MISSOES.find((m) => m.id === 'racha')!;
    expect(premiar(c, racha)).toContain('Brós');
    expect(c.dinheiro).toBe(racha.premio);
    expect(c.progresso.garagem['bros']).toBeDefined();
    premiar(c, racha);
    expect(c.dinheiro).toBe(racha.premio * (1 + MISSAO.repetir));
    expect(c.progresso.missoes).toEqual(['racha']);
    expect(interpretar(JSON.stringify(c.progresso))).toEqual(c.progresso);
    expect(interpretar('{"versao":2,"dinheiro":5,"cnh":true}')).toMatchObject({ dinheiro: 5, cnh: true, missoes: [] });
  });

  it('Seu Arlindo fica na porta de uma padaria', () => {
    const e = MISSOES[0]!.etapas[0]!;
    const p = e.tipo === 'falar' ? acharLugar(e.onde, planta, livre) : null;
    const perto = planta.quadras.flatMap((q) => q.casas.map((c) => ({ c, q })))
      .sort((a, b) => Math.hypot(a.c.x - p!.x, a.c.z - p!.z) - Math.hypot(b.c.x - p!.x, b.c.z - p!.z))[0]!;
    expect(perto.c.toldo).toBeTruthy();
    expect(LETREIROS[projetar(perto.c, perto.q).letreiro]![0]).toContain('PADARIA');
  });

  it('todo personagem tem uma missão', () => {
    for (const id of Object.keys(PERSONAGENS)) expect(MISSOES.some((m) => m.quem === id)).toBe(true);
  });
});

describe('app de passageiros', () => {
  const novo = (): Corridas => new Corridas(planta, criarSorteio(3), livre);
  const em = (c: Corridas, modo: JogadorMissao['modo'] = 'moto', velocidade = 0): JogadorMissao => ({ x: c.destino.x, z: c.destino.z, velocidade, modo });

  it('sem ficar disponível, ninguém chama', () => {
    const c = novo();
    expect(c.passo(1, em(c))).toBeNull();
  });

  it('a pé ou passando rápido ninguém sobe; parado sobe, chega e paga', () => {
    const c = novo();
    c.ligar(true, { x: 190, z: 190 });
    expect(c.passo(0.1, em(c, 'pe'))).toBeNull();
    expect(c.passo(0.1, em(c, 'moto', 9))).toBeNull();
    expect(c.passo(0.1, em(c))?.tipo).toBe('embarcou');
    const e = c.passo(1, em(c));
    expect(e).toMatchObject({ tipo: 'chegou', nota: 5 });
    expect(e?.tipo === 'chegou' && e.valor).toBeGreaterThan(CORRIDA.fixo + CORRIDA.levarMinima * CORRIDA.porMetro);
    expect(c.levando).toBe(false);
  });

  it('bater e atrasar baixam a nota; grau dá gorjeta; cair perde a corrida', () => {
    const c = novo();
    c.ligar(true, { x: 190, z: 190 });
    expect(c.deuGrau()).toBe(0);
    c.passo(0.1, em(c));
    c.bateu();
    expect(c.notaAgora).toBe(4);
    expect(c.deuGrau()).toBe(CORRIDA.emocao);
    c.passo(c.tempo + 500, LONGE.modo === 'pe' ? { ...LONGE, modo: 'moto' } : LONGE);
    expect(c.notaAgora).toBe(CORRIDA.notaMinima);
    expect(c.passo(0.1, { ...LONGE, modo: 'queda' })?.tipo).toBe('desistiu');
    expect(c.ativa).toBe(true);
    expect(c.levando).toBe(false);
  });
});
