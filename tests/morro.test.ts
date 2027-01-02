import { PerspectiveCamera, Scene, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO_DA_RUA, MOTO_INICIAL } from '../src/config/ajustes';
import { CIDADE as C } from '../src/config/cidade';
import { BAR, CADEIRAS, FAVOR, MORADORES_DO_MORRO, MORRO as M, PORTA_DO_BAR, PORTA_DO_MORRO, ROLE, VOLTAS_DO_MORRO } from '../src/config/morro';
import { FAVELA as F } from '../src/config/mundo';
import { criarMundoFisico } from '../src/core/fisica';
import { interpretar, progressoInicial } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Amizade, dentroDoMorro, Favor, Vigia } from '../src/gameplay/morro';
import { Passeio, Piloto, Ronda } from '../src/gameplay/piloto';
import { Sessao } from '../src/gameplay/sessao';
import { Vida } from '../src/gameplay/vida';
import { CameraTerceiraPessoa } from '../src/player/camera';
import { ModeloPersonagem } from '../src/player/modelo';
import { Personagem } from '../src/player/personagem';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO } from '../src/vehicles/pilotar';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta, criarSorteio, INICIO_CIDADE, INICIO_MOTO_CIDADE } from '../src/world/cidade-dados';
import { alturaFora } from '../src/world/fora-dados';
import { portaDoHospital } from '../src/world/morro-vivo';
import { Solidos } from '../src/world/solidos';

const DT = 1 / 60;
const planta = criarPlanta();
const solidos = new Solidos(planta);
const carreira = (amizade = 0) => {
  const c = new Carreira(progressoInicial(), () => undefined);
  c.progresso.amizadeMorro = amizade;
  return c;
};

describe('amizade com o morro', () => {
  it('libera a entrada, e a desconfiança fecha por um tempo', () => {
    const avisos: string[] = [];
    const a = new Amizade(carreira(), (t) => avisos.push(t));
    expect([a.situacao, a.liberado]).toEqual(['estranho', false]);
    a.ganhar(M.amigo);
    expect([a.situacao, a.liberado]).toEqual(['amigo', true]);
    a.ganhar(500);
    expect([a.valor, a.situacao]).toEqual([100, 'cria']);
    a.perder(8, 'Opa!');
    expect([a.valor, a.situacao, a.liberado]).toEqual([92, 'desconfiado', false]);
    for (let t = 0; t < M.desconfianca + 1; t++) a.passo(1);
    expect(a.liberado).toBe(true);
    expect(avisos).toHaveLength(4);
  });

  it('fica guardada no save, e um save antigo começa sem amizade', () => {
    const p = { ...progressoInicial(), amizadeMorro: 42 };
    expect(interpretar(JSON.stringify(p))!.amizadeMorro).toBe(42);
    const { amizadeMorro: _, ...antigo } = p;
    expect(interpretar(JSON.stringify(antigo))!.amizadeMorro).toBe(0);
    expect(interpretar(JSON.stringify({ ...p, amizadeMorro: 'x' }))!.amizadeMorro).toBe(0);
  });
});

describe('quem vigia', () => {
  const rodar = (v: Vigia, s: number, p: { x: number; z: number }, liberado = false, caido = false) => {
    const e: string[] = [];
    for (let i = 0; i < s / DT; i++) {
      const r = v.passo(DT, p, liberado, caido);
      if (r) e.push(r);
    }
    return e;
  };
  const dentro = { x: -25, z: F.ladeiraZ };

  it('avisa na porta, dá tempo de voltar e só então atira', () => {
    const v = new Vigia();
    expect(rodar(v, 2, { x: 2, z: F.ladeiraZ })).toEqual(['avisou']);
    expect(rodar(v, M.carencia - 0.3, dentro)).toEqual(['entrou']);
    expect(rodar(v, 5, { x: 2, z: F.ladeiraZ }).includes('atirou')).toBe(false);
    const e = rodar(v, M.carencia + M.tiroteio + 0.1, dentro);
    expect(e.indexOf('apagou')).toBeGreaterThan(5);
    e.length = e.indexOf('apagou') + 1;
    expect(e[0]).toBe('entrou');
    expect(e.filter((x) => x === 'atirou').length).toBeGreaterThan(5);
    expect(e.at(-1)).toBe('apagou');
  });

  it('deixa o amigo em paz e não atira em quem já caiu', () => {
    const v = new Vigia();
    expect(rodar(v, 20, dentro, true)).toEqual(['bem-vindo']);
    expect(v.mirando).toBe(false);
    expect(rodar(new Vigia(), 20, dentro, false, true)).toEqual([]);
  });

  it('dá mais tempo a quem perde a amizade já lá dentro', () => {
    const v = new Vigia();
    rodar(v, 1, dentro, true);
    expect(rodar(v, M.carenciaDentro - 0.3, dentro)).toEqual(['entrou']);
  });

  it('não liga para quem só passa na rua', () => {
    for (const x of [0, 4, -5]) expect(dentroDoMorro({ x, z: 200 })).toBe(false);
  });
});

describe('o favor', () => {
  it('só começa quando pedido; busca na cidade e entrega na porta ou no bar', () => {
    for (const [liberado, fim] of [[false, PORTA_DO_MORRO], [true, PORTA_DO_BAR]] as const) {
      const f = new Favor(planta, criarSorteio(3));
      expect(f.passo(DT, f.destino, liberado)).toBeNull();
      f.ligar(true);
      expect(solidos.empurrar({ ...f.destino }, 0.3)).toBe(false);
      expect(f.passo(DT, f.destino, liberado)).toBe('pegou');
      expect(f.passo(DT, { x: 200, z: 200 }, liberado)).toBeNull();
      expect(f.destino).toMatchObject({ x: fim.x, z: fim.z });
      expect(f.passo(DT, fim, liberado)).toBe('entregou');
      expect(f.ativa).toBe(false);
    }
    expect(FAVOR.paga).toBeGreaterThan(0);
  });

  it('a entrega de quem ainda não é amigo fica fora da linha de tiro', () => expect(dentroDoMorro(PORTA_DO_MORRO)).toBe(false));
});

describe('lugares do morro', () => {
  it('ninguém nasce dentro de parede, e o hospital tem chão livre na frente', () => {
    for (const p of MORADORES_DO_MORRO) if (p.papel !== 'bebendo') expect(solidos.empurrar({ x: p.x, z: p.z }, 0.25), `${p.papel} ${p.x} ${p.z}`).toBe(false);
    const h = portaDoHospital(planta.fora);
    for (const z of [h.z, h.z - 3.6]) expect(solidos.empurrar({ x: h.x, z }, 0.6)).toBe(false);
    expect(MORADORES_DO_MORRO.filter((m) => m.papel === 'bebendo').length).toBeLessThanOrEqual(CADEIRAS.length);
    expect(MORADORES_DO_MORRO.filter((m) => m.entrada).length).toBeGreaterThanOrEqual(1 + F.escadas.length);
  });

  it('o corpo sentado apoia os pés no chão, e a arma fica à frente do corpo', () => {
    const m = new ModeloPersonagem();
    m.sentar(BAR.cadeira.alt, 1, DT);
    m.raiz.updateMatrixWorld(true);
    const n = new ModeloPersonagem();
    n.animar(0, true, DT);
    n.segurarArma(1);
    n.raiz.updateMatrixWorld(true);
    const ponta = n.pontaDaArma(new Vector3());
    expect(ponta.z).toBeGreaterThan(0.4);
    expect(ponta.y).toBeGreaterThan(1.1);
    expect(ponta.y).toBeLessThan(1.7);
  });
});

describe('quem roda por fora do trânsito', () => {
  it('a moto do bonde fica na rua por cinco minutos, empina e não atravessa quadra', () => {
    for (const semente of [1, 2, 3, 4]) {
      const sorteio = criarSorteio(semente);
      const p = new Piloto(new Passeio({ x: 192, z: 192 }, sorteio), true, '#000', '#000', ROLE.vel.fuga, true, sorteio);
      let maior = 0;
      for (let i = 0; i < 300 / DT; i++) {
        p.passo(DT, []);
        maior = Math.max(maior, p.grau);
        const fora = (v: number): number => Math.abs(v - Math.round(v / C.passo) * C.passo);
        expect(Math.min(fora(p.atual.x), fora(p.atual.z)), `${semente} ${p.atual.x} ${p.atual.z}`).toBeLessThan(C.meiaRua + 0.3);
      }
      expect(maior).toBeGreaterThan(0.5);
    }
  });

  it('desvia de um carro parado e para se a rua está fechada', () => {
    const rota = (): Passeio => new Passeio({ x: 0, z: 0 }, () => 0.1, [0, 1, 2, 3].map((k) => ({ x: 64 + k * 64, z: 192 })));
    const novo = (): Piloto => new Piloto(rota(), true, '', '', 14, false, () => 0.5);
    const carro = { x: 128, z: 192 + 2.4, raio: 1.2 };
    for (const faixa of [1, -1]) carro.z = Math.abs(novo().atual.z - (192 + 2.4 * faixa)) < 1.5 ? 192 + 2.4 * faixa : carro.z;
    const p = novo();
    let perto = Infinity;
    for (let i = 0; i < 10 / DT; i++) {
      p.passo(DT, [carro]);
      perto = Math.min(perto, Math.hypot(p.atual.x - carro.x, p.atual.z - carro.z));
    }
    expect(p.atual.x).toBeGreaterThan(160);
    expect(perto).toBeGreaterThan(1.4);
    const q = novo();
    const muro = [-4, -2, 0, 2, 4].map((d) => ({ x: 128, z: 192 + d, raio: 1.2 }));
    for (let i = 0; i < 12 / DT; i++) q.passo(DT, muro);
    expect(q.v).toBeLessThan(0.3);
    expect(q.atual.x).toBeLessThan(126.5);
  });

  it('as voltas dentro do morro não entram em parede', () => {
    for (const [i, volta] of VOLTAS_DO_MORRO.entries()) {
      const r = new Ronda(volta, '', '', 6);
      let andou = 0;
      for (let k = 0; k < 120 / DT; k++) {
        r.passo(DT, []);
        andou += r.v * DT;
        if (k % 6 === 0) expect(solidos.empurrar({ x: r.atual.x, z: r.atual.z }, 0.4), `volta ${i}: ${r.atual.x.toFixed(1)} ${r.atual.z.toFixed(1)}`).toBe(false);
      }
      expect(andou).toBeGreaterThan(250);
    }
  });
});

async function montar(amizade: number) {
  const mundo = await criarMundoFisico();
  const casasDePerto = criarColisoresCidade(mundo, planta, true);
  const cena = new Scene();
  const personagem = new Personagem(mundo, INICIO_CIDADE);
  const moto = new Moto(mundo, INICIO_MOTO_CIDADE, MOTO_INICIAL);
  const modeloPersonagem = new ModeloPersonagem();
  const modeloMoto = new ModeloMoto('#ff0000', null);
  cena.add(modeloPersonagem.raiz, modeloMoto.raiz);
  const avisos: string[] = [];
  const avisar = (t: string): void => void avisos.push(t);
  const c = carreira(amizade);
  const vida = new Vida({
    mundo, cena, planta, avisar, prepararMateriais: () => undefined, qualidade: () => 'baixa', carreira: c,
    audio: { buzina: () => undefined, sirene: () => undefined },
  });
  const hospital = portaDoHospital(planta.fora);
  const sessao = new Sessao({
    mundo, casasDePerto, cena, personagem, moto, modeloPersonagem, modeloMoto, avisar, vida, locais: planta.quadras.flatMap((q) => q.locais), entregas: null, carreira: c, hospital,
    camera: new CameraTerceiraPessoa(new PerspectiveCamera(), mundo, personagem.colisor, 0),
    audio: { pancada: () => undefined, buzina: () => undefined },
    criarMoto: (pose, cor) => ({ moto: new Moto(mundo, pose, MOTO_DA_RUA), modelo: new ModeloMoto(cor, null) }),
  });
  const rodar = (s: number, ate?: () => boolean): boolean => {
    for (let i = 0; i < s / DT; i++) {
      sessao.passo({ aPe: { x: 0, y: 0, correr: false, pular: false, anguloCamera: 0 }, moto: { ...SEM_COMANDO }, entrar: false, chamarMoto: false, capacete: false }, DT);
      if (i % 5 === 0) {
        sessao.desenhar(1, DT, true);
        vida.desenhar(1, sessao.jogador(), sessao.carro, true, DT);
      }
      if (ate?.()) return true;
    }
    return false;
  };
  const entrar = (): void => sessao.passo({ aPe: { x: 0, y: 0, correr: false, pular: false, anguloCamera: 0 }, moto: { ...SEM_COMANDO }, entrar: true, chamarMoto: false, capacete: false }, DT);
  const ir = (x: number, z: number): void => personagem.teleportar({ x, y: alturaFora(x, z) + 0.1, z, angulo: 0 });
  return { vida, bonde: vida.bonde!, sessao, personagem, moto, avisos, rodar, ir, entrar, hospital, c };
}

describe('o morro no jogo', () => {
  it('sem amizade: cai, a tela escurece e acorda na frente do hospital com a moto ao lado', async () => {
    const j = await montar(0);
    j.ir(-20.4, F.ladeiraZ);
    expect(j.rodar(8, () => j.sessao.apagando !== null)).toBe(true);
    expect(j.sessao.modo).toBe('queda');
    j.rodar(M.escurece + 0.1);
    expect(j.sessao.apagando).toBe(1);
    expect(j.rodar(M.acorda, () => j.sessao.apagando === null)).toBe(true);
    expect(j.sessao.modo).toBe('pe');
    j.rodar(1);
    const perto = (p: { x: number; z: number }): number => Math.hypot(p.x - j.hospital.x, p.z - j.hospital.z);
    expect(perto(j.personagem.posicao)).toBeLessThan(0.5);
    expect(perto(j.moto.posicao)).toBeLessThan(5);
    expect(j.c.dinheiro).toBe(progressoInicial().dinheiro);
  });

  it('de carro também: cai ali no morro, e não onde entrou no carro', async () => {
    const j = await montar(0);
    j.ir(200, 185);
    j.vida.preencher(200, 185);
    const u = j.vida.trafego.unidades.find((o) => !o.ehMoto && !o.ehPolicia && !o.cruzando)!;
    j.vida.trafego.assustar(u);
    u.v = 0;
    const { x, z, angulo } = u.atual;
    j.personagem.teleportar({ x: x + Math.cos(angulo) * 1.6, y: 0.1, z: z - Math.sin(angulo) * 1.6, angulo });
    j.rodar(0.3);
    j.entrar();
    expect(j.sessao.modo).toBe('carro');
    j.sessao.carro!.colocar({ x: -20.4, y: alturaFora(-20.4, F.ladeiraZ) + 0.4, z: F.ladeiraZ, angulo: -Math.PI / 2 });
    expect(j.rodar(8, () => j.sessao.apagando !== null)).toBe(true);
    j.rodar(0.5);
    const { x: cx, z: cz } = j.sessao.jogador();
    expect(Math.hypot(cx + 20.4, cz - F.ladeiraZ)).toBeLessThan(8);
    expect(j.sessao.carro).toBeNull();
    j.rodar(M.acorda);
    expect(j.sessao.modo).toBe('pe');
  }, 20000);

  it('com amizade entra de boa, e a polícia não sobe nem enxerga lá dentro', async () => {
    const j = await montar(50);
    j.vida.procurado.nivel = 3;
    j.ir(-20.4, 205);
    let maisDentro = Infinity;
    let visto = false;
    const fim = j.rodar(90, () => {
      for (const e of j.vida.perseguidores) if (e.p.atual.z > F.z0 && e.p.atual.z < F.z1) maisDentro = Math.min(maisDentro, e.p.atual.x);
      visto ||= j.vida.policiaVendo;
      return j.vida.procurado.nivel === 0;
    });
    expect(fim).toBe(true);
    expect(visto).toBe(false);
    expect(maisDentro).toBeGreaterThan(-7);
    expect(j.sessao.modo).toBe('pe');
    expect(j.avisos.some((a) => a.includes('não sobe o morro'))).toBe(true);
  });

  it('os três rolês acontecem do começo ao fim e não deixam corpo para trás', async () => {
    const j = await montar(0);
    j.ir(200, 185);
    j.vida.preencher(200, 185);
    for (const tipo of ['grau', 'fuga', 'roubo'] as const) {
      const { bonde } = j;
      expect(j.rodar(20, () => bonde.comecar(tipo, j.sessao.jogador())), tipo).toBe(true);
      if (tipo === 'roubo') {
        const { alvo } = bonde.role!.roubo!;
        expect(j.rodar(50, () => bonde.role?.roubo?.fase === 'feito' || bonde.role === null)).toBe(true);
        if (bonde.role) expect(j.vida.trafego.unidades.includes(alvo)).toBe(false);
        expect(j.vida.procurado.nivel).toBe(0);
      } else expect(bonde.naRua.length).toBeGreaterThanOrEqual(2);
      j.rodar(4);
      bonde.acabar();
      expect(bonde.naRua).toHaveLength(0);
    }
  });
});
