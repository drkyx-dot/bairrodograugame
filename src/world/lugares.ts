import type RAPIER from '@dimforge/rapier3d-compat';
import { Group, type Object3D } from 'three';
import { CIDADE } from '../config/cidade';
import { LUZES } from '../config/clima';
import { OBRA, QUALIDADE } from '../config/qualidade';
import { respirar } from '../core/loop';
import type { Ponto, Pose } from '../player/personagem';
import { criarArredores } from './arredores';
import { criarAvenida } from './avenida-visual';
import { criarBrilhosDasLampadas } from './brilhos';
import { CarregadorQuadras, type Parte } from './carregador';
import { criarCasas } from './casas';
import type { Cenario } from './cenario';
import { criarColisoresCidade, type ColisoresDePerto } from './cidade-colisao';
import { criarPlanta, INICIO_CIDADE, INICIO_MOTO_CIDADE, ruaMaisProxima, type Planta, type Quadra } from './cidade-dados';
import { Grama, ondeNasceCapim } from './grama';
import { juntandoQuadra } from './juntar';
import { criarLocais, prepararLocais } from './locais';
import { criarLampadas, type Lampada } from './luzes';
import { criarPatio } from './autoescola-visual';
import { criarCampo, criarPostes, criarPraca } from './mobiliario';
import { criarMorro, lampadasDoMorro } from './morro-visual';
import { criarMorroVivo } from './morro-vivo';
import { criarArvores } from './natureza';
import { emFatias } from '../core/preparo';
import { Ocultador } from './esconder';
import { AlemDaNeblina, leve } from './leveza';
import { congelar, descartar, type Nivel } from './nivel';
import { LUZ_DOS_POSTES } from './nevoa';
import { criarOrla, criarPostesDaOrla, lampadasDaOrla } from './orla-visual';
import { criarColisoresPista } from './pista-colisao';
import { INICIO, INICIO_MOTO } from './pista-dados';
import { criarVisualPista } from './pista-visual';
import { criarPredio } from './predios';
import { criarRuas, materialAsfalto } from './ruas';
import { criarSerra } from './serra-visual';
import { chaveDe, listarCoisas, MapaDeCoisas, objetosDaQuadra } from './soltos-dados';
import { criarObjetos } from './soltos-modelos';
import { passarTempo } from './vento';

/** Um lugar jogável: o bairro ou a pista de testes. */
export interface Lugar {
  inicio: Pose;
  inicioMoto: Pose;
  /** Planta para o mapa, se houver. */
  planta: Planta | null;
  /** O que pode ser arrancado do lugar, e quem tira isso do desenho. */
  coisas: { mapa: MapaDeCoisas; ocultador: Ocultador } | null;
  resgate: ((pose: Pose) => Pose) | null;
  /** Devolve quem cuida das casas de perto, se o lugar tiver casas. */
  criarColisores(mundo: RAPIER.World): ColisoresDePerto | null;
  /** Põe o desenho na cena, avisando o progresso de 0 a 1. */
  montar(cenario: Cenario, aoProgredir: (fracao: number) => void, inicio?: { x: number; z: number }): Promise<void>;
  /** Chamado a cada quadro com a posição de quem joga. */
  atualizar(cenario: Cenario, foco: Ponto, dt: number): void;
}

export function criarPista(): Lugar {
  return {
    inicio: INICIO,
    inicioMoto: INICIO_MOTO,
    planta: null,
    coisas: null,
    resgate: null,
    criarColisores: (mundo) => {
      criarColisoresPista(mundo);
      return null;
    },
    montar: async (cenario) => {
      cenario.cena.add(criarVisualPista());
    },
    atualizar: () => undefined,
  };
}

/** Casas construídas por parte: menos casas = menos tempo por quadro. No fim a quadra vira uma malha só. */
const CASAS_POR_PARTE = 2;

function partesDaQuadra(quadra: Quadra & { base?: number }, nivel: Nivel): Parte[] {
  const partes: Parte[] = [];
  if (quadra.arvores.length) partes.push(() => criarArvores(quadra, nivel));
  if (quadra.postes.length) partes.push(() => criarPostes(quadra, nivel));
  if (nivel === 'perto' && objetosDaQuadra(quadra).length) partes.push(() => criarObjetos(quadra));
  for (const p of quadra.predios ?? []) partes.push(() => criarPredio(p, quadra, nivel));
  if (quadra.locais.length) partes.push(() => criarLocais(quadra, nivel));
  if (quadra.tipo === 'campo') partes.push(() => criarCampo(quadra, nivel));
  if (quadra.tipo === 'autoescola') partes.push(() => criarPatio(quadra, nivel));
  if (quadra.tipo === 'praca') partes.push(() => criarPraca(quadra, nivel));
  // De longe a geometria é simples: a quadra toda vai em um desenho só.
  const tamanho = nivel === 'perto' ? CASAS_POR_PARTE : quadra.casas.length;
  for (let k = 0; k < quadra.casas.length; k += tamanho) {
    partes.push(() => {
      const casas = criarCasas({ ...quadra, casas: quadra.casas.slice(k, k + tamanho) }, nivel);
      // As casas do morro ficam no degrau delas, sem calçada embaixo.
      if (quadra.base !== undefined) casas.position.y = quadra.base - CIDADE.calcada;
      return casas;
    });
  }
  return partes;
}

/** Árvores, postes, praças e campo têm um modelo só, feito na primeira vez: aqui, antes de o jogo começar. */
function* adiantarModelos(quadras: readonly Quadra[]): Generator<void> {
  const feitas = new Set<string>();
  for (const nivel of ['perto', 'longe'] as const) {
    for (const q of quadras) {
      const criar: [string, () => Object3D][] = [];
      const especies = [...new Set(q.arvores.map((a) => a.especie))].sort().join();
      if (q.arvores.length) criar.push([`arvores ${especies}`, () => criarArvores(q, nivel)]);
      if (q.postes.length) criar.push(['postes', () => criarPostes(q, nivel)]);
      if (q.tipo === 'campo') criar.push(['campo', () => criarCampo(q, nivel)]);
      if (q.tipo === 'praca') criar.push(['praca', () => criarPraca(q, nivel)]);
      if (q.tipo === 'autoescola') criar.push(['patio', () => criarPatio(q, nivel)]);
      for (const [nome, fazer] of criar) {
        if (feitas.has(`${nome} ${nivel}`)) continue;
        feitas.add(`${nome} ${nivel}`);
        descartar(fazer());
        yield;
      }
    }
  }
}

/** Uma lâmpada na ponta do braço de cada poste, as do morro, as da orla e a luz que sai de cada loja. */
function listarLampadas(planta: Planta): Lampada[] {
  const postes = [...planta.quadras.flatMap((q) => q.postes), ...planta.fora.postes];
  return [
    ...postes.map((p) => ({ x: p.x + p.lado * 1.8, y: 6.8, z: p.z, chao: CIDADE.calcada, raio: LUZES.raioPoste, dono: chaveDe(p.x, p.z) })),
    ...lampadasDoMorro(), ...lampadasDaOrla(),
    ...planta.quadras.flatMap((q) => q.casas).filter((c) => c.toldo).map((c) => {
      const d = c.prof / 2 + LUZES.vitrine.frente;
      const { raio, forca } = LUZES.vitrine;
      return { x: c.x + Math.sin(c.giro) * d, y: 2.6, z: c.z + Math.cos(c.giro) * d, chao: CIDADE.calcada, raio, forca, vitrine: true };
    }),
  ];
}

export function criarBairro(): Lugar {
  const planta = criarPlanta();
  const lampadas = listarLampadas(planta);
  const ocultador = new Ocultador();
  ocultador.aoMudar = (chave, escondida) => LUZ_DOS_POSTES.acender(chave, !escondida);
  const mapa = new MapaDeCoisas(listarCoisas(planta));
  let carregador: CarregadorQuadras | null = null;
  const capim = new Grama(ondeNasceCapim(planta));
  let alemDaNeblina: AlemDaNeblina | null = null;
  const quadras = [...planta.quadras, ...planta.fora.setores];
  return {
    inicio: INICIO_CIDADE,
    inicioMoto: INICIO_MOTO_CIDADE,
    planta,
    coisas: { mapa, ocultador },
    resgate: ruaMaisProxima,
    criarColisores: (mundo) => criarColisoresCidade(mundo, planta, true, mapa),
    montar: async (cenario, aoProgredir, inicio = INICIO_CIDADE) => {
      const fixo = new Group();
      const partesFixas: readonly (() => Object3D)[] = [
        () => criarRuas(planta), criarArredores, () => criarOrla(planta.fora), criarPostesDaOrla, () => criarAvenida(planta.fora, materialAsfalto()),
        () => criarMorro(planta.fora), () => criarMorroVivo(planta.fora), () => criarSerra(planta.fora, materialAsfalto()), () => criarLampadas(lampadas),
      ];
      LUZ_DOS_POSTES.definir(lampadas);
      for (const [i, parte] of partesFixas.entries()) {
        fixo.add(parte());
        aoProgredir((0.15 * (i + 1)) / partesFixas.length);
        await respirar();
      }
      // Os postes da avenida usam o mesmo modelo dos do bairro.
      const postes = criarPostes({ ...planta.quadras[0]!, x: 0, z: 0, postes: planta.fora.postes }, 'perto');
      fixo.add(postes, ...criarBrilhosDasLampadas(lampadas));
      cenario.cena.add(fixo, capim.malha);
      congelar(fixo);
      alemDaNeblina = new AlemDaNeblina(fixo);
      ocultador.vigiar(fixo);
      carregador = new CarregadorQuadras(quadras, (quadra, nivel) =>
        partesDaQuadra(quadra, nivel).map((parte) => () => {
          const objeto = parte();
          cenario.prepararMateriais(objeto);
          return objeto;
        }),
        function* (grupo) {
          yield* juntandoQuadra(grupo);
          ocultador.aplicar(grupo);
          cenario.prepararMateriais(grupo);
        },
      );
      await emFatias(adiantarModelos(quadras));
      cenario.cena.add(carregador.grupo);
      ocultador.vigiar(carregador.grupo);
      // Na tela de carregamento, monta tudo o que dá para ver do ponto inicial.
      const { x, z } = inicio;
      const raios = QUALIDADE[cenario.qualidade];
      const total = quadras.length;
      for (let faltam = total; faltam > 0; ) {
        faltam = carregador.atualizar(x, z, raios, Infinity, OBRA.orcamentoCarregando);
        aoProgredir(0.15 + 0.85 * (1 - faltam / total));
        await respirar();
      }
      // No celular, montar cada interior depois travaria o começo do jogo: aqui ninguém nota.
      while (leve() && prepararLocais()) await respirar();
    },
    atualizar: (cenario, foco, dt) => {
      passarTempo(dt);
      capim.atualizar(foco.x, foco.z, cenario.qualidade);
      alemDaNeblina?.atualizar(foco.x, foco.z, cenario.alcance);
      const faltam = carregador?.atualizar(foco.x, foco.z, QUALIDADE[cenario.qualidade], OBRA.partes, OBRA.orcamento);
      // Sobrou tempo: adianta o interior dos locais, que é a parte mais demorada, antes de alguém chegar perto.
      if (faltam === 0) prepararLocais();
    },
  };
}
