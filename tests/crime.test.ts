import { PerspectiveCamera, Scene } from 'three';
import { describe, expect, it } from 'vitest';
import { MOTO_DA_RUA, MOTO_INICIAL } from '../src/config/ajustes';
import { CIDADE as C } from '../src/config/cidade';
import { DESMANCHE } from '../src/config/locais';
import { PROVA } from '../src/config/prova';
import { CASSETETE, POLICIA, RENDICAO } from '../src/config/policia';
import { criarMundoFisico } from '../src/core/fisica';
import { progressoInicial } from '../src/core/save';
import { Carreira } from '../src/gameplay/carreira';
import { Prova } from '../src/gameplay/prova';
import { Sessao, type Comandos } from '../src/gameplay/sessao';
import { Vida } from '../src/gameplay/vida';
import { CameraTerceiraPessoa } from '../src/player/camera';
import { ModeloPersonagem } from '../src/player/modelo';
import { Personagem } from '../src/player/personagem';
import { Carro } from '../src/vehicles/carro';
import { ModeloMoto } from '../src/vehicles/modelo-moto';
import { Moto } from '../src/vehicles/moto';
import { SEM_COMANDO, type ComandoMoto } from '../src/vehicles/pilotar';
import { criarColisoresCidade } from '../src/world/cidade-colisao';
import { criarPlanta, INICIO_CIDADE, INICIO_MOTO_CIDADE } from '../src/world/cidade-dados';

const DT = 1 / 60;

async function montar() {
  const mundo = await criarMundoFisico();
  const planta = criarPlanta();
  // Como no jogo: as casas só existem perto de quem se move.
  const casasDePerto = criarColisoresCidade(mundo, planta, true);
  const cena = new Scene();
  const personagem = new Personagem(mundo, INICIO_CIDADE);
  const moto = new Moto(mundo, INICIO_MOTO_CIDADE, MOTO_INICIAL);
  const modeloPersonagem = new ModeloPersonagem();
  const modeloMoto = new ModeloMoto('#ff0000', null);
  cena.add(modeloPersonagem.raiz, modeloMoto.raiz);
  const avisos: string[] = [];
  const avisar = (t: string): void => void avisos.push(t);
  const vida = new Vida({
    mundo, cena, planta, avisar, prepararMateriais: () => undefined, qualidade: () => 'baixa',
    audio: { buzina: () => undefined, sirene: () => undefined },
  });
  vida.preencher(INICIO_CIDADE.x, INICIO_CIDADE.z);
  const prova = new Prova(planta.quadras.find((q) => q.tipo === 'autoescola')!);
  const locais = planta.quadras.flatMap((q) => q.locais);
  const sessao = new Sessao({
    mundo, casasDePerto, cena, personagem, moto, modeloPersonagem, modeloMoto, avisar, vida, locais, entregas: null, prova,
    carreira: new Carreira(progressoInicial(), avisar),
    camera: new CameraTerceiraPessoa(new PerspectiveCamera(), mundo, personagem.colisor, 0),
    audio: { pancada: () => undefined, buzina: () => undefined },
    criarMoto: (pose, cor) => {
      const nova = { moto: new Moto(mundo, pose, MOTO_DA_RUA), modelo: new ModeloMoto(cor, null) };
      cena.add(nova.modelo.raiz);
      return nova;
    },
  });
  sessao.aoPrender = () => avisar('PRESO');
  const rodar = (s: number, m: Partial<ComandoMoto> = {}, extra: Partial<Comandos> = {}, ate?: () => boolean): boolean => {
    for (let i = 0; i < Math.max(1, Math.round(s / DT)); i++) {
      sessao.passo(
        {
          aPe: { x: 0, y: 0, correr: false, pular: false, anguloCamera: 0 }, moto: { ...SEM_COMANDO, ...m },
          entrar: false, chamarMoto: false, capacete: false, ...(i === 0 ? extra : {}),
        },
        DT,
      );
      if (i % 5 === 0) {
        sessao.desenhar(1, DT, true);
        vida.desenhar(1, sessao.jogador(), sessao.carro, true, DT);
      }
      if (ate?.()) return true;
    }
    return false;
  };
  const ponto = (tipo: 'qg' | 'desmanche' | 'delegacia' | 'oficina' | 'autoescola') => ({ ...locais.find((l) => l.tipo === tipo)!.ponto, y: C.calcada, angulo: 0 });
  /** Para uma moto do trânsito e põe o jogador ao lado dela. */
  const roubarMoto = (): void => {
    const dono = vida.trafego.unidades.find((u) => u.classe === 'moto' && !u.cruzando)!;
    vida.trafego.assustar(dono);
    dono.v = 0;
    const { x, z, angulo } = dono.atual;
    personagem.teleportar({ x: x + Math.cos(angulo) * 1.1, y: 0, z: z - Math.sin(angulo) * 1.1, angulo });
    rodar(0.3);
    rodar(DT, {}, { entrar: true });
  };
  return { mundo, prova, vida, sessao, personagem, moto, avisos, rodar, ponto, roubarMoto };
}

describe('roubo, polícia e desmanche', () => {
  it('rouba a moto, o dono liga, a polícia vem e o jogador despista e vende', async () => {
    const j = await montar();
    j.roubarMoto();
    expect(j.sessao.modo).toBe('moto');
    expect(j.sessao.ativa.roubada).toBe(true);
    expect(j.vida.vitimas).toHaveLength(1);
    j.vida.encerrarPerseguicao(); // caso alguma polícia estivesse olhando
    j.vida.vitimas[0]!.ligacao = POLICIA.tempoLigacao;
    expect(j.rodar(POLICIA.tempoLigacao + 1, {}, {}, () => j.vida.procurado.nivel > 0)).toBe(true);
    expect(j.vida.procurado.nivel).toBe(2);
    expect(j.avisos.some((a) => a.includes('ligou para a polícia'))).toBe(true);
    j.rodar(2);
    expect(j.vida.perseguidores.length).toBeGreaterThan(0);

    // Procurado, o desmanche não compra.
    j.sessao.ativa.moto.colocar(j.ponto('desmanche'));
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.dinheiro).toBe(0);
    expect(j.avisos.at(-1)).toContain('Despiste');
    j.vida.encerrarPerseguicao();
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.dinheiro).toBeGreaterThanOrEqual(DESMANCHE.precoMinimo);
    expect(j.sessao.modo).toBe('pe');
    expect(j.sessao.motos).toHaveLength(1);
  });

  it('quem fica parado é preso: paga multa e perde a moto roubada', async () => {
    const j = await montar();
    j.sessao.dinheiro = 1000;
    j.roubarMoto();
    expect(j.rodar(90, {}, {}, () => j.avisos.some((a) => a === 'PRESO'))).toBe(true);
    expect(j.sessao.dinheiro).toBeLessThan(1000);
    expect(j.sessao.modo).toBe('pe');
    expect(j.sessao.motos).toHaveLength(1);
    // A rua volta ao normal.
    j.rodar(25);
    expect(j.vida.procurado.nivel).toBe(0);
    // Simula quase dois minutos de jogo: com o computador ocupado, passa dos 5 s de praxe.
  }, 20_000);

  it.each(['rouboCarro', 'quadrilha'] as const)('parado de carro, a polícia encosta sem empurrar e prende (%s)', async (crime) => {
    const j = await montar();
    j.sessao.carro = new Carro(j.mundo, { x: 189, y: 0, z: 20, angulo: 0 }, 0, '#fff');
    j.sessao.modo = 'carro';
    j.rodar(0.5);
    j.vida.procurado.denunciar(crime);
    let empurrao = 0;
    const preso = j.rodar(60, {}, {}, () => {
      if (j.sessao.modo === 'carro') empurrao = Math.max(empurrao, j.sessao.jogador().velocidade);
      return j.avisos.includes('PRESO');
    });
    expect(preso).toBe(true);
    expect(empurrao).toBeLessThan(POLICIA.prenderVelocidade);
  }, 20_000);

  it('sem capacete, só na moto; na prisão a moto própria não é tomada', async () => {
    const j = await montar();
    j.rodar(DT, {}, { capacete: true });
    expect(j.sessao.capacete).toBe(false);
    expect(j.sessao.jogador().semCapacete).toBe(false);
    // Ele nasce dentro de casa: vai até a moto, lá fora.
    j.personagem.teleportar({ ...j.moto.posicao, x: j.moto.posicao.x + Math.cos(j.moto.posicao.angulo) * 1.1, z: j.moto.posicao.z - Math.sin(j.moto.posicao.angulo) * 1.1 });
    j.rodar(0.3);
    j.rodar(0.2, {}, { entrar: true });
    expect(j.sessao.jogador().semCapacete).toBe(true);
    j.vida.procurado.denunciar('semCapacete');
    expect(j.rodar(90, {}, {}, () => j.avisos.some((a) => a === 'PRESO'))).toBe(true);
    expect(j.sessao.capacete).toBe(true);
    // Saiu pela porta da delegacia, a pé, com a moto dele ao lado.
    expect(j.sessao.modo).toBe('pe');
    const porta = j.ponto('delegacia');
    j.rodar(0.5);
    expect(Math.hypot(j.personagem.posicao.x - porta.x, j.personagem.posicao.z - porta.z)).toBeLessThan(9);
    expect(Math.hypot(j.moto.posicao.x - j.personagem.posicao.x, j.moto.posicao.z - j.personagem.posicao.z)).toBeLessThan(4);
    expect(j.vida.solidos.empurrar({ ...j.moto.posicao }, 0.3)).toBe(false);
  });

  it('destrava um carro estacionado, dirige, desce e vende', async () => {
    const j = await montar();
    j.sessao.aoDestravar = (_tipo, _mixa, acabou) => acabou('abriu');
    // Um carro qualquer junto do meio-fio, visto da calçada.
    let pegou = false;
    for (let x = 15; x < 370 && !pegou; x += 1.5) {
      for (const rua of [64, 128, 256, 320]) {
        const alvo = j.vida.procurar(x, rua + C.meiaRua + 0.5);
        if (alvo?.tipo !== 'estacionado' || alvo.vaga.ehMoto) continue;
        j.personagem.teleportar({ x, y: C.calcada, z: rua + C.meiaRua + 0.5, angulo: 0 });
        j.rodar(0.2);
        j.rodar(DT, {}, { entrar: true });
        pegou = true;
        break;
      }
    }
    expect(j.sessao.modo).toBe('carro');
    const antes = j.sessao.jogador();
    j.rodar(1.5, { gas: 1 });
    expect(Math.hypot(j.sessao.jogador().x - antes.x, j.sessao.jogador().z - antes.z)).toBeGreaterThan(3);
    j.rodar(3, { puxar: 1 });
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.modo).toBe('pe');
    expect(j.vida.largados).toHaveLength(1);
    j.rodar(0.3);
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.modo).toBe('carro');
    j.vida.encerrarPerseguicao();
    j.sessao.carro!.colocar(j.ponto('desmanche'));
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.dinheiro).toBeGreaterThanOrEqual(DESMANCHE.precoCarroMinimo);
    expect(j.sessao.carro).toBeNull();
  });

  it('a pé, sai da oficina e sobe na moto da plataforma; voltando depois, abre a oficina de novo', async () => {
    const j = await montar();
    let abriu = 0;
    j.sessao.aoAbrirOficina = () => {
      abriu++;
      j.sessao.exporMoto();
    };
    const porta = j.ponto('oficina');
    j.personagem.teleportar(porta);
    j.rodar(0.2);
    j.rodar(0.2, {}, { entrar: true });
    expect(abriu).toBe(1);
    expect(j.sessao.dadosPainel().dica).toContain('subir na moto');
    j.rodar(0.2, {}, { entrar: true });
    expect([abriu, j.sessao.modo]).toEqual([1, 'moto']);
    // Montado, no mesmo lugar, continua dando para entrar.
    j.rodar(0.2, {}, { entrar: true });
    expect(abriu).toBe(2);
    j.moto.colocar(j.ponto('qg'));
    j.rodar(0.2);
    j.rodar(0.2, {}, { entrar: true });
    expect(j.sessao.modo).toBe('pe');
    j.personagem.teleportar(porta);
    j.rodar(0.2);
    j.rodar(DT, {}, { entrar: true });
    expect(abriu).toBe(3);
  });

  it('o telefone do QG só atende com a polícia longe', async () => {
    const j = await montar();
    let ligou = 0;
    j.sessao.aoTelefonar = () => void ligou++;
    j.personagem.teleportar(j.ponto('qg'));
    j.rodar(0.3);
    j.vida.procurado.denunciar('semCapacete');
    j.rodar(DT, {}, { entrar: true });
    expect(ligou).toBe(0);
    j.vida.encerrarPerseguicao();
    j.rodar(DT, {}, { entrar: true });
    expect(ligou).toBe(1);
    j.sessao.receberGolpe({ tipo: 'sucesso', valor: 300, perfeito: false });
    expect(j.sessao.dinheiro).toBe(300);
    j.sessao.receberGolpe({ tipo: 'denuncia', nome: 'Fulana' });
    expect(j.vida.procurado.nivel).toBe(2);
  });

  it('bater em um carro do trânsito derruba e assusta o motorista', async () => {
    const j = await montar();
    const u = j.vida.trafego.unidades.find((o) => o.classe === 'carro' && !o.cruzando && o.s > 15)!;
    u.v = 0;
    j.vida.trafego.assustar(u);
    const a = u.atual.angulo;
    const { x, z } = u.atual;
    j.personagem.teleportar({ x: x - Math.sin(a) * 11.5, y: 0, z: z - Math.cos(a) * 11.5, angulo: a });
    j.moto.colocar({ x: x - Math.sin(a) * 10.5, y: 0, z: z - Math.cos(a) * 10.5, angulo: a });
    j.rodar(0.3);
    j.rodar(0.2, {}, { entrar: true });
    expect(j.sessao.modo).toBe('moto');
    u.susto = 9;
    expect(j.rodar(4, { gas: 1 }, {}, () => j.sessao.modo === 'queda')).toBe(true);
    expect(u.susto).toBeGreaterThan(0);
  });

  it('CNH: o balcão da autoescola cobra a taxa uma vez e leva ele e a moto para a largada', async () => {
    const j = await montar();
    j.sessao.dinheiro = 2000;
    j.personagem.teleportar(j.ponto('autoescola'));
    j.rodar(0.3);
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.dinheiro).toBe(2000 - PROVA.taxa);
    expect([j.prova.ativa, j.sessao.modo, j.sessao.capacete]).toEqual([true, 'moto', true]);
    expect(Math.hypot(j.moto.posicao.x - j.prova.largada.x, j.moto.posicao.z - j.prova.largada.z)).toBeLessThan(0.3);
    // Descer no meio reprova, e a moto continua sendo dele.
    j.rodar(DT, {}, { entrar: true });
    j.rodar(0.1);
    expect(j.prova.ativa).toBe(false);
    expect(j.avisos.some((a) => a.startsWith('Reprovado!'))).toBe(true);
  });

  it('na prisão ele se ajoelha ao lado da moto, com um policial em pé, e só depois vai para a delegacia', async () => {
    const j = await montar();
    j.roubarMoto();
    j.vida.procurado.denunciar('rouboMoto');
    expect(j.rodar(90, {}, {}, () => j.sessao.rendendo !== null)).toBe(true);
    const { lugar } = j.sessao.rendendo!;
    expect(j.avisos).not.toContain('PRESO');
    expect(j.sessao.ritmo).toBe(RENDICAO.lentidao);
    expect(Math.hypot(lugar.x - j.sessao.ativa.moto.posicao.x, lugar.z - j.sessao.ativa.moto.posicao.z)).toBeGreaterThan(0.8);
    // No meio da cena, comandos não fazem nada e a polícia não sai do lugar.
    const onde = j.vida.perseguidores.map((e) => ({ ...e.p.atual }));
    j.rodar(RENDICAO.duracao * RENDICAO.lentidao * 0.8, { gas: 1 }, { entrar: true, chamarMoto: true });
    expect(j.sessao.rendendo!.lugar).toEqual(lugar);
    expect(j.vida.perseguidores.map((e) => ({ ...e.p.atual }))).toEqual(onde);
    expect(j.rodar(1, {}, {}, () => j.avisos.includes('PRESO'))).toBe(true);
    expect(j.sessao.rendendo).toBeNull();
    expect(j.sessao.motos).toHaveLength(1);
    expect(j.sessao.ritmo).toBe(1);
  }, 20_000);

  it('o cassetete acerta quem anda ao lado, na rua de verdade', async () => {
    const j = await montar();
    const avenida = { x: 195, z: 30 };
    j.moto.colocar({ ...avenida, y: 0, angulo: 0 });
    j.personagem.teleportar({ x: avenida.x + 1.1, y: 0, z: avenida.z, angulo: 0 });
    j.rodar(0.2);
    j.rodar(DT, {}, { entrar: true });
    for (const u of [...j.vida.trafego.unidades]) j.vida.trafego.remover(u);
    j.vida.procurado.denunciar('rouboMoto');
    const por = (j.vida as unknown as { porPerseguidor: (p: object, c: string, v: number) => void }).porPerseguidor.bind(j.vida);
    por({ x: avenida.x - 2, z: avenida.z - 8, angulo: 0 }, 'patrulha', 6);
    let passo = 0;
    for (; passo < 60 * 12 && j.sessao.modo === 'moto'; passo++) {
      j.rodar(DT, { gas: j.moto.velocidade < 8 ? 0.7 : 0 });
    }
    expect(j.avisos).toContain('Levou uma cassetada!');
    expect(j.sessao.modo).toBe('queda');
    // Caído, ninguém bate de novo nem prende, e a moto da polícia não para em cima dele.
    j.rodar(1);
    for (const e of j.vida.perseguidores) {
      const eu = j.sessao.jogador();
      expect(Math.hypot(e.p.atual.x - eu.x, e.p.atual.z - eu.z)).toBeGreaterThan(1.6);
    }
    expect(j.sessao.jogador().caido).toBe(true);
    expect(j.vida.perseguidores.every((e) => !e.cassetete?.pronto)).toBe(true);
    // Levanta e, parado, é preso.
    expect(j.rodar(40, {}, {}, () => j.avisos.includes('PRESO'))).toBe(true);
    expect(CASSETETE.aviso).toBeGreaterThan(0.4);
  }, 20_000);

  /** Põe o jogador em um carro logo atrás de uma moto da rua. */
  const mirar = (j: Awaited<ReturnType<typeof montar>>, classe: 'moto' | 'patrulha', recuo: number): void => {
    const u = j.vida.trafego.unidades.find((o) => o.classe === classe && !o.cruzando && o.s > 24)!;
    j.vida.trafego.assustar(u);
    u.v = 0;
    u.susto = 9;
    const p = u.pose(u.membros - 1, 1);
    const s = Math.sin(p.angulo);
    const k = Math.cos(p.angulo);
    j.personagem.teleportar({ x: p.x - s * recuo, y: 0, z: p.z - k * recuo, angulo: p.angulo });
    j.sessao.carro = new Carro(j.mundo, { x: p.x - s * recuo, y: 0, z: p.z - k * recuo, angulo: p.angulo }, 0, '#fff');
    j.sessao.modo = 'carro';
    j.personagem.ligarColisao(false);
  };

  it('de carro, derruba um policial de moto: mais estrelas, e ele levanta e volta para a moto', async () => {
    const j = await montar();
    let achou = false;
    for (let k = 0; k < 60 && !achou; k++) {
      j.rodar(0.5);
      achou = j.vida.trafego.unidades.some((o) => o.classe === 'patrulha' && !o.cruzando && o.s > 24);
    }
    mirar(j, 'patrulha', 9);
    expect(j.rodar(4, { gas: 1 }, {}, () => j.vida.motoqueiros.length > 0)).toBe(true);
    const m = j.vida.motoqueiros[0]!;
    expect(m.policial).toBe(true);
    expect(j.vida.procurado.nivel).toBeGreaterThanOrEqual(3);
    expect(j.sessao.modo).toBe('carro');
    expect(m.solta.moto.caida).toBe(true);
    const fases = new Set<string>();
    // O jogador vai embora, mas não longe demais.
    j.sessao.carro!.colocar({ ...j.sessao.jogador(), x: j.sessao.jogador().x + 40, y: 0 });
    j.rodar(25, {}, {}, () => (fases.add(m.fase), !j.vida.motoqueiros.includes(m)));
    expect([...fases]).toEqual(expect.arrayContaining(['caindo', 'levantando', 'andando']));
    expect(j.vida.motoqueiros).not.toContain(m);
    expect(m.solta.livre()).toBe(false);
  });

  it('derruba um civil e leva a moto dele; ele denuncia o roubo', async () => {
    const j = await montar();
    let achou = false;
    for (let k = 0; k < 60 && !achou; k++) {
      j.rodar(0.5);
      achou = j.vida.trafego.unidades.some((o) => o.classe === 'moto' && !o.cruzando && o.s > 24);
    }
    mirar(j, 'moto', 9);
    expect(j.rodar(4, { gas: 1 }, {}, () => j.vida.motoqueiros.length > 0)).toBe(true);
    const m = j.vida.motoqueiros[0]!;
    j.rodar(2, { puxar: 1 });
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.modo).toBe('pe');
    const { x, z } = m.solta.moto.posicao;
    j.personagem.teleportar({ x: x + 0.9, y: 0.05, z, angulo: 0 });
    j.rodar(0.3);
    j.rodar(DT, {}, { entrar: true });
    expect(j.sessao.ativa.moto).toBe(m.solta.moto);
    expect(j.sessao.modo).toBe('moto');
    expect(m.solta.livre()).toBe(false);
    j.vida.procurado.encerrar();
    expect(j.rodar(8, {}, {}, () => j.vida.procurado.crimes.includes('rouboMoto'))).toBe(true);
  });

  it('com 6 estrelas chegam muitos policiais e bloqueios; tudo some depois', async () => {
    const j = await montar();
    const corpos = j.mundo.bodies.len();
    for (let k = 0; k < 6; k++) j.vida.procurado.denunciar('motoPolicia');
    expect(j.vida.procurado.nivel).toBe(6);
    // De carro, andando, para não ser preso logo.
    let maior = 0;
    let bloqueios = 0;
    for (let k = 0; k < 60; k++) {
      const { x, z } = { x: 192, z: 20 + ((k * 6) % 340) };
      j.personagem.teleportar({ x, y: 0, z, angulo: 0 });
      j.rodar(0.4);
      maior = Math.max(maior, j.vida.perseguidores.length);
      bloqueios = Math.max(bloqueios, j.vida.bloqueios.length);
      if (j.vida.procurado.nivel === 0) break;
    }
    expect(maior).toBeGreaterThanOrEqual(8);
    expect(bloqueios).toBeGreaterThanOrEqual(1);
    j.vida.encerrarPerseguicao();
    j.personagem.teleportar({ x: 189, y: 0, z: 190, angulo: 0 });
    for (let k = 0; k < 40 && (j.vida.perseguidores.length || j.vida.bloqueios.length); k++) {
      j.personagem.teleportar({ x: k % 2 ? 6 : 378, y: 0, z: k % 4 < 2 ? 6 : 378, angulo: 0 });
      j.rodar(1);
    }
    expect(j.vida.bloqueios).toHaveLength(0);
    expect(j.vida.perseguidores).toHaveLength(0);
    expect(Math.abs(j.mundo.bodies.len() - corpos)).toBeLessThan(25);
  }, 20_000);

  it('insistir no telefone quente traz a PF com 5 estrelas e fecha o QG', async () => {
    const j = await montar();
    let ligou = 0;
    j.sessao.aoTelefonar = () => void ligou++;
    j.personagem.teleportar(j.ponto('qg'));
    j.rodar(0.3);
    j.sessao.qg.ligou();
    j.rodar(DT, {}, { entrar: true });
    expect([ligou, j.vida.procurado.nivel]).toEqual([0, 0]);
    // Insiste até a invasão: 70% de chance por vez.
    for (let k = 0; k < 40 && j.vida.procurado.nivel === 0; k++) j.rodar(DT, {}, { entrar: true });
    expect(j.vida.procurado.nivel).toBe(5);
    expect(j.vida.perseguidores.length).toBeGreaterThan(1);
    expect(j.sessao.qg.fechado).toBeGreaterThan(200);
  });
});
