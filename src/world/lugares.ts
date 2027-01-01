import type RAPIER from '@dimforge/rapier3d-compat';
import { Group, type Object3D } from 'three';
import { CIDADE } from '../config/cidade';
import { LUZES } from '../config/clima';
import { OBRA, QUALIDADE } from '../config/qualidade';
import { respirar } from '../core/loop';
import type { Ponto, Pose } from '../player/personagem';
import { criarArredores } from './arredores';
import { criarAvenida } from './avenida-visual';
import { CarregadorQuadras, type Parte } from './carregador';
import { criarCasas } from './casas';
import type { Cenario } from './cenario';
import { criarColisoresCidade, type ColisoresDePerto } from './cidade-colisao';
import { criarPlanta, INICIO_CIDADE, INICIO_MOTO_CIDADE, ruaMaisProxima, type Planta, type Quadra } from './cidade-dados';
import { juntarQuadra } from './juntar';
import { criarLocais, prepararLocais } from './locais';
import { criarLampadas, type Lampada } from './luzes';
import { criarCampo, criarPostes, criarPraca } from './mobiliario';
import { criarMorro, lampadasDoMorro } from './morro-visual';
import { criarArvores } from './natureza';
import { Ocultador } from './esconder';
import { AlemDaNeblina, leve } from './leveza';
import { congelar, type Nivel } from './nivel';
import { criarOrla, criarPostesDaOrla, lampadasDaOrla, type Mar } from './orla-visual';
import { criarColisoresPista } from './pista-colisao';
import { INICIO, INICIO_MOTO } from './pista-dados';
import { criarVisualPista } from './pista-visual';
import { criarPredio } from './predios';
import { criarRuas, materialAsfalto } from './ruas';
import { criarSerra } from './serra-visual';
import { chaveDe, listarCoisas, MapaDeCoisas, objetosDaQuadra } from './soltos-dados';
import { criarObjetos } from './soltos-modelos';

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
  montar(cenario: Cenario, aoProgredir: (fracao: number) => void): Promise<void>;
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

/** Casas construídas por parte: menos casas = menos tempo por quadro, porém mais desenhos. */
const CASAS_POR_PARTE = 4;

function partesDaQuadra(quadra: Quadra & { base?: number }, nivel: Nivel): Parte[] {
  const partes: Parte[] = [];
  if (quadra.arvores.length) partes.push(() => criarArvores(quadra, nivel));
  if (quadra.postes.length) partes.push(() => criarPostes(quadra, nivel));
  if (nivel === 'perto' && objetosDaQuadra(quadra).length) partes.push(() => criarObjetos(quadra));
  for (const p of quadra.predios ?? []) partes.push(() => criarPredio(p, quadra, nivel));
  if (quadra.locais.length) partes.push(() => criarLocais(quadra, nivel));
  if (quadra.tipo === 'campo') partes.push(() => criarCampo(quadra, nivel));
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

/** Uma lâmpada na ponta do braço de cada poste, mais as do morro e da orla. */
function listarLampadas(planta: Planta): Lampada[] {
  const postes = [...planta.quadras.flatMap((q) => q.postes), ...planta.fora.postes];
  return [
    ...postes.map((p) => ({ x: p.x + p.lado * 1.8, y: 6.8, z: p.z, chao: CIDADE.calcada, raio: LUZES.raioPoste, dono: chaveDe(p.x, p.z) })),
    ...lampadasDoMorro(), ...lampadasDaOrla(),
  ];
}

export function criarBairro(): Lugar {
  const planta = criarPlanta();
  const ocultador = new Ocultador();
  const mapa = new MapaDeCoisas(listarCoisas(planta));
  let carregador: CarregadorQuadras | null = null;
  let mar: Mar | null = null;
  let alemDaNeblina: AlemDaNeblina | null = null;
  const quadras = [...planta.quadras, ...planta.fora.setores];
  return {
    inicio: INICIO_CIDADE,
    inicioMoto: INICIO_MOTO_CIDADE,
    planta,
    coisas: { mapa, ocultador },
    resgate: ruaMaisProxima,
    criarColisores: (mundo) => criarColisoresCidade(mundo, planta, true, mapa),
    montar: async (cenario, aoProgredir) => {
      const fixo = new Group();
      const orla = criarOrla(planta.fora);
      mar = orla.mar;
      const partesFixas: readonly (() => Object3D)[] = [
        () => criarRuas(planta), criarArredores, () => orla.grupo, criarPostesDaOrla, () => criarAvenida(planta.fora, materialAsfalto()),
        () => criarMorro(planta.fora), () => criarSerra(planta.fora, materialAsfalto()), () => criarLampadas(listarLampadas(planta)),
      ];
      for (const [i, parte] of partesFixas.entries()) {
        fixo.add(parte());
        aoProgredir((0.15 * (i + 1)) / partesFixas.length);
        await respirar();
      }
      // Os postes da avenida usam o mesmo modelo dos do bairro.
      const postes = criarPostes({ ...planta.quadras[0]!, x: 0, z: 0, postes: planta.fora.postes }, 'perto');
      fixo.add(postes);
      cenario.cena.add(fixo);
      congelar(fixo);
      alemDaNeblina = new AlemDaNeblina(fixo);
      ocultador.vigiar(fixo);
      carregador = new CarregadorQuadras(quadras, (quadra, nivel) =>
        partesDaQuadra(quadra, nivel).map((parte) => () => {
          const objeto = parte();
          cenario.prepararMateriais(objeto);
          return objeto;
        }),
        (grupo) => {
          juntarQuadra(grupo);
          ocultador.aplicar(grupo);
          cenario.prepararMateriais(grupo);
        },
      );
      cenario.cena.add(carregador.grupo);
      ocultador.vigiar(carregador.grupo);
      // Na tela de carregamento, monta tudo o que dá para ver do ponto inicial.
      const { x, z } = INICIO_CIDADE;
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
      mar?.atualizar(dt);
      alemDaNeblina?.atualizar(foco.x, foco.z, cenario.alcance);
      const faltam = carregador?.atualizar(foco.x, foco.z, QUALIDADE[cenario.qualidade], OBRA.partes, OBRA.orcamento);
      // Sobrou tempo: adianta o interior dos locais, que é a parte mais demorada, antes de alguém chegar perto.
      if (faltam === 0) prepararLocais();
    },
  };
}
