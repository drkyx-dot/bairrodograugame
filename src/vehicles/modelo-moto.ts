import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Object3D } from 'three';
import { MOTO as M } from '../config/ajustes';
import { formaDaRua, FORMAS, raioPneu, type CoresDaMoto, type FormaMoto } from '../config/motos';
import { PECAS_MOTO } from '../config/dano';
import { ENCAIXES } from '../config/equipamentos';
import { DESENHO, MOTO_VISUAL } from '../config/motos-visual';
import { semDano, temDano, type Dano } from '../gameplay/dano';
import type { VisualMoto } from '../gameplay/garagem';
import { compartilhar, descartar } from '../world/nivel';
import { juntarComTinta, type Tinta } from '../world/paleta';
import { recortar, type Trecho } from './amassar';
import { APOIOS_PADRAO, apoiosDaForma, direcaoDaForma, type Apoios } from './garfo';
import { MaterialMoto, type VidaDaMoto } from './material-moto';
import { montarMoto, montarRoda, type MotoMontada, type PecaPronta } from './montar-moto';
import type { PoseMoto } from './moto';
import { PecasAmassadas, tortoDe, type TintasDoRisco, type Torto } from './moto-amassada';

const CIMA = new Vector3(0, 1, 0);
/** Caminho da roda no garfo, refeito a cada uso. */
const EIXO = new Vector3();

/** Ordem das tintas na paleta da moto. O vidro da bolha é transparente e tem material próprio. */
const TINTAS = ['tinta', 'preto', 'metal', 'motor', 'farol', 'lanterna', 'detalhe', 'pisca', 'pneu', 'aro', 'disco', 'placa', 'ouro', 'cinza', 'queimado', 'filete', 'protetor', 'garfo', 'faixa', 'letras'] as const;

const coresDa = ({ cor, estilo }: VisualMoto): CoresDaMoto => {
  const { cores } = FORMAS[estilo];
  return cores?.[cor] ?? cores?.['outra'] ?? { faixa: '#24282c', filete: '#d4d9db', letras: '#d4d9db', protetor: '#b4bcc0', garfo: '#5a6167', ponta: '#24282c' };
};

function tintasDe(visual: VisualMoto): Tinta[] {
  const { cor, roda, estilo } = visual;
  const c = coresDa(visual);
  const todas: Record<(typeof TINTAS)[number], Tinta> = {
    tinta: { cor, aspereza: 0.26, metal: 0.15 },
    preto: { cor: '#24282c', aspereza: 0.75 },
    metal: { cor: '#b4bcc0', aspereza: 0.3, metal: 0.85 },
    motor: { cor: '#5a6167', aspereza: 0.5, metal: 0.6 },
    farol: { cor: '#fff6d5', aspereza: 1, brilho: ['#ffe9a8', 1.2] },
    lanterna: { cor: '#ff2a20', aspereza: 1, brilho: ['#ff1a10', 1] },
    detalhe: { cor: FORMAS[estilo].detalhe, aspereza: 0.4, metal: 0.15 },
    pisca: { cor: '#ff9a2e', aspereza: 1, brilho: ['#ff7a10', 0.35] },
    pneu: { cor: '#1b1d1f', aspereza: 0.95 },
    aro: { cor: roda, aspereza: 0.3, metal: roda === '#d4d9db' ? 0.85 : 0.45 },
    disco: { cor: '#8f979b', aspereza: 0.35, metal: 0.8 },
    placa: { cor: '#dfe3e4', aspereza: 0.5 },
    ouro: { cor: '#b98f45', aspereza: 0.35, metal: 0.55 },
    cinza: { cor: '#9aa1a7', aspereza: 0.36, metal: 0.5 },
    queimado: { cor: c.ponta, aspereza: 0.3, metal: 0.6 },
    filete: { cor: c.filete, aspereza: 0.35, metal: 0.3 },
    protetor: { cor: c.protetor, aspereza: 0.3, metal: 0.6 },
    garfo: { cor: c.garfo, aspereza: 0.3, metal: 0.5 },
    faixa: { cor: c.faixa, aspereza: 0.26 },
    letras: { cor: c.letras, aspereza: 0.3 },
  };
  return TINTAS.map((nome) => todas[nome]);
}

/** Um conjunto de peças que se mexe junto: a parte opaca e, se houver, a de vidro. */
interface Molde {
  opaco: BufferGeometry;
  vidro: BufferGeometry | null;
  /** Onde cada peça que pode cair está dentro da parte opaca. */
  trechos: Trecho[];
}

/** Peça que saiu da moto, pronta para voar: a origem da malha é o meio dela. */
export interface PecaCaida {
  malha: Mesh;
  tamanho: Vector3;
  posicao: Vector3;
  rotacao: Quaternion;
}

const RISCO: TintasDoRisco = { pintadas: [TINTAS.indexOf('tinta'), TINTAS.indexOf('detalhe')], risco: TINTAS.indexOf('metal') };
const RETO: Torto = { guidao: 0, caiu: () => 0, recuo: 0, roda: 0 };
/** Peças já recortadas de cada modelo. */
const recortes = new Map<string, ReturnType<typeof recortar>>();

/** Geometrias prontas de cada modelo: montar demora, então motos iguais dividem as mesmas, em qualquer cor. */
const moldesProntos = new Map<string, Molde>();
function pegarMolde(chave: string, criar: () => readonly PecaPronta[], topo: number | null = null): Molde {
  let pronto = moldesProntos.get(chave);
  if (!pronto) moldesProntos.set(chave, (pronto = moldar(criar(), topo)));
  return pronto;
}

/**
 * Completa o atributo `desenho` de cada peça: lugar no desenho, qual desenho e quanto de luz chega ali.
 * `topo`: altura do banco; entre ele e o chão do motor, o miolo fica na sombra. Nas rodas, não há miolo.
 */
function acabar({ tinta, geometria: g }: PecaPronta, topo: number | null): void {
  const pos = g.getAttribute('position');
  if (!g.getAttribute('mola')) g.setAttribute('mola', new BufferAttribute(new Float32Array(pos.count), 1));
  let d = g.getAttribute('desenho') as BufferAttribute | undefined;
  if (!d) {
    const qual = tinta === 'tinta' || tinta === 'detalhe' ? DESENHO.pintura : DESENHO.liso;
    const dados = new Float32Array(pos.count * 4);
    for (let i = 0; i < pos.count; i++) dados.set([0, 0, qual, 1], i * 4);
    g.setAttribute('desenho', (d = new BufferAttribute(dados, 4)));
  }
  if (topo === null || tinta === 'farol' || tinta === 'lanterna' || tinta === 'pisca') return;
  const normal = g.getAttribute('normal');
  const rampa = (a: number, b: number, v: number): number => Math.min(1, Math.max(0, (v - a) / (b - a)));
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [Math.abs(pos.getX(i)), pos.getY(i), pos.getZ(i)];
    const fundo = rampa(0.15, 0.03, x) * rampa(0.22, 0.34, y) * rampa(topo - 0.02, topo - 0.12, y) * rampa(0.42, 0.25, z) * rampa(-0.75, -0.5, z);
    // Embaixo do tanque e do banco, a face que olha para baixo quase não vê o céu.
    const baixo = Math.max(0, -normal.getY(i)) * rampa(topo + 0.25, topo - 0.05, y) * 0.35;
    d.setW(i, 1 - MOTO_VISUAL.miolo * Math.max(fundo * (1 - 0.6 * Math.abs(normal.getX(i))), baixo));
  }
}

function moldar(pecas: readonly PecaPronta[], topo: number | null): Molde {
  for (const p of pecas) if (p.tinta !== 'vidro') acabar(p, topo);
  const vidros = pecas.filter((p) => p.tinta === 'vidro').map(({ geometria }) => ({ geometria, tinta: 0 }));
  const trechos: Trecho[] = [];
  let [vertices, indices] = [0, 0];
  const opacas = pecas.flatMap(({ tinta, geometria, peca }) => {
    if (tinta === 'vidro') return [];
    const quantos = geometria.getAttribute('position').count;
    const meus = geometria.index!.count;
    if (peca) trechos.push({ peca, de: vertices, quantos, indiceDe: indices, indices: meus });
    vertices += quantos;
    indices += meus;
    return [{ geometria, tinta: TINTAS.indexOf(tinta) }];
  });
  return { opaco: juntarComTinta(opacas), vidro: vidros.length ? juntarComTinta(vidros) : null, trechos };
}

/** Metade da moto que tem cópia própria quando amassa. */
interface ParteAmassavel {
  qual: 'corpo' | 'frente';
  chave: string;
  malha: Mesh;
  molde: Molde;
  amassada: PecasAmassadas | null;
}

/** Moto original, sem marca, feita por código. A frente é +Z e o chão é y = 0. */
export class ModeloMoto {
  readonly raiz = new Group();
  /** O piloto é preso aqui, para inclinar e empinar junto. */
  readonly assento = new Group();
  /** Onde ficam mãos, pés e quadril do piloto nesta moto. */
  readonly apoios: Apoios;
  private readonly rolagem = new Group();
  private readonly empino = new Group();
  /** O que fica em cima das molas: a moto toda, menos as rodas. */
  private readonly suspenso = new Group();
  /** Altura do eixo e metade da distância entre as rodas: o corpo inclina em volta daí. */
  private readonly eixos: { altura: number; meio: number };
  private readonly sobe = new Vector3();
  /** Onde fica o centro da roda da frente sem mola, já com a batida. */
  private readonly rodaAgora = new Vector3();
  /** Tudo que vira junto: guidão, garfo, farol, espelhos, para-lama e a roda da frente. */
  private readonly direcao: Object3D;
  private readonly direcaoReta = new Quaternion();
  private readonly eixoDirecao: Vector3;
  private readonly dianteira: Object3D;
  private readonly traseira: Object3D;
  /** Partes que amassam. O modelo próprio (.glb) não tem. */
  private readonly partes: ParteAmassavel[] = [];
  private readonly forma: FormaMoto;
  private readonly rodaReta = new Vector3();
  private torto: Torto = RETO;
  /** O modelo próprio (.glb) usa os materiais dele. */
  private readonly material: MaterialMoto | null = null;
  /** Dano que ainda falta mostrar, uma parte por quadro. */
  private pendente: { dano: Dano; faltam: number } | null = null;

  /** `externo` é um modelo .glb; as rodas dele giram se tiverem os nomes combinados. */
  constructor(visual: string | VisualMoto, externo: Object3D | null) {
    const v: VisualMoto =
      typeof visual === 'string' ? { cor: visual, roda: '#d4d9db', escape: 'original', estilo: formaDaRua(visual) } : visual;
    const forma = FORMAS[v.estilo];
    this.forma = forma;
    const apoios = externo ? APOIOS_PADRAO : apoiosDaForma(forma);
    // Com o guidão torto, as mãos vão junto com as manoplas.
    this.apoios = {
      ...apoios,
      mao: (lado, esterco = 0) => {
        const mao = apoios.mao(lado, esterco + this.torto.guidao);
        mao[1] -= this.torto.caiu(lado) * 0.75;
        return mao;
      },
    };
    const eixo = externo ? M.eixo : forma.entreEixos / 2;
    const raioTras = externo ? M.raioRoda : raioPneu(forma.pneus[1]);
    this.raiz.rotation.order = 'YXZ';
    this.raiz.add(this.rolagem);
    this.rolagem.add(this.empino);
    // O grau gira em volta do eixo da roda de trás.
    this.empino.position.set(0, raioTras, -eixo);
    const corpo = new Group();
    corpo.position.set(0, -raioTras, eixo);
    this.empino.add(corpo);
    corpo.add(this.suspenso);
    this.suspenso.add(this.assento);
    this.eixos = { altura: raioTras, meio: eixo };

    if (externo) {
      corpo.add(externo);
      externo.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = o.receiveShadow = true;
      });
      this.dianteira = externo.getObjectByName('roda_dianteira') ?? new Group();
      this.traseira = externo.getObjectByName('roda_traseira') ?? new Group();
      // O grupo `direcao` do modelo gira em volta do próprio eixo Y, que deve seguir o garfo.
      this.direcao = externo.getObjectByName('direcao') ?? new Group();
      this.direcaoReta.copy(this.direcao.quaternion);
      this.eixoDirecao = CIMA.clone().applyQuaternion(this.direcaoReta);
      return;
    }
    const material = (this.material = new MaterialMoto(tintasDe(v), TINTAS, coresDa(v).edicao));
    const vestir = (m: Molde): Group => {
      const grupo = new Group();
      const por = (g: BufferGeometry, doQue: MeshStandardMaterial, nome = 'moto'): void => {
        const malha = new Mesh(g, doQue);
        malha.name = nome;
        malha.castShadow = malha.receiveShadow = true;
        grupo.add(malha);
      };
      por(m.opaco, material);
      if (m.vidro) por(m.vidro, new MeshStandardMaterial({ color: '#9fb6c0', roughness: 0.1, transparent: true, opacity: 0.45 }), 'moto-vidro');
      return grupo;
    };
    const chave = [v.estilo, v.escape, ...ENCAIXES.map((e) => v.equipamentos?.[e] ?? '-')].join(' ');
    // As duas partes saem juntas da mesma montagem.
    let pronta: MotoMontada | null = null;
    const montada = (): MotoMontada => (pronta ??= montarMoto(forma, v.escape, false, v.equipamentos));
    const amassavel = (qual: 'corpo' | 'frente', criar: () => readonly PecaPronta[]): Group => {
      const molde = pegarMolde(`${chave} ${qual}`, criar, qual === 'corpo' ? forma.banco.alto : null);
      const grupo = vestir(molde);
      this.partes.push({ qual, chave: `${chave} ${qual}`, malha: grupo.children[0] as Mesh, molde, amassada: null });
      return grupo;
    };
    this.suspenso.add(amassavel('corpo', () => montada().fixa));
    this.dianteira = vestir(pegarMolde(`${v.estilo} roda 0`, () => montarRoda(forma, 0)));
    this.traseira = vestir(pegarMolde(`${v.estilo} roda 1`, () => montarRoda(forma, 1)));
    this.traseira.position.set(0, raioTras, -eixo);
    // O grupo fica no centro da roda; as peças, desenhadas no espaço da moto, voltam para o lugar delas.
    this.direcao = new Group();
    const direcao = direcaoDaForma(forma);
    this.direcao.position.copy(direcao.pivo);
    this.eixoDirecao = direcao.eixo;
    const pecas = amassavel('frente', () => montada().frente);
    pecas.position.copy(direcao.pivo).negate();
    this.direcao.add(pecas, this.dianteira);
    this.suspenso.add(this.direcao);
    corpo.add(this.traseira);
    this.rodaReta.copy(this.dianteira.position);
    this.rodaAgora.copy(this.rodaReta);
    // A roda gira no eixo dela e só depois sai do prumo.
    this.dianteira.rotation.order = 'ZYX';
  }

  /**
   * Mostra os amassados e tira as peças perdidas. Sem dano, volta ao molde original. No meio do jogo, `aosPoucos`
   * faz uma parte por quadro, para a batida não travar a tela.
   */
  aplicarDano(d: Dano, aosPoucos = false): void {
    if (this.partes.length === 0) return;
    const batida = temDano(d);
    this.torto = batida ? tortoDe(d) : RETO;
    this.dianteira.position.copy(this.rodaReta);
    this.dianteira.position.z -= this.torto.recuo;
    this.rodaAgora.copy(this.dianteira.position);
    this.dianteira.rotation.z = this.torto.roda;
    this.dianteira.rotation.y = this.torto.roda * 0.6;
    this.pendente = null;
    if (aosPoucos && batida) {
      this.pendente = { dano: d, faltam: this.partes.length };
      return;
    }
    for (const parte of this.partes) {
      if (!batida) {
        parte.malha.geometry = parte.molde.opaco;
        parte.amassada?.geometria.dispose();
        parte.amassada = null;
        continue;
      }
      this.amassar(parte, d);
    }
  }

  /** Faz uma batida de mentira no carregamento: a primeira de verdade já encontra as contas e os recortes prontos. */
  ensaiarBatida(): void {
    const regioes = { frente: 1, tras: 1, esquerda: 1, direita: 1 };
    for (let i = 0; i < 4; i++) this.aplicarDano({ regioes, caidas: [] });
    for (const { id } of PECAS_MOTO) this.soltarPeca(id);
    this.aplicarDano(semDano());
  }

  private amassar(parte: ParteAmassavel, d: Dano): void {
    parte.amassada ??= new PecasAmassadas(parte.molde.opaco, parte.molde.trechos);
    parte.amassada.refazer(d, this.forma, parte.qual, RISCO);
    parte.amassada.vestir(parte.malha);
  }

  /** Cópia da peça `id`, no lugar em que ela está agora no mundo. */
  soltarPeca(id: string): PecaCaida | null {
    for (const { chave, malha, molde } of this.partes) {
      const trechos = molde.trechos.filter((t) => t.peca === id);
      if (trechos.length === 0) continue;
      const nome = `${chave} ${id}`;
      let recorte = recortes.get(nome);
      if (!recorte) {
        recortes.set(nome, (recorte = recortar(molde.opaco, trechos)));
        // Fora da moto, a peça não segue mais a suspensão.
        (recorte.geometria.getAttribute('mola').array as Float32Array).fill(0);
        compartilhar(recorte.geometria);
      }
      malha.updateWorldMatrix(true, false);
      const peca = new Mesh(recorte.geometria, malha.material);
      peca.castShadow = true;
      return {
        malha: peca, tamanho: recorte.tamanho,
        posicao: recorte.centro.clone().applyMatrix4(malha.matrixWorld),
        rotacao: malha.getWorldQuaternion(new Quaternion()),
      };
    }
    return null;
  }

  /** Ponteiro do painel, luz de freio e borrão do pneu. */
  mostrar(vida: VidaDaMoto): void {
    this.material?.mostrar(vida);
  }

  atualizar(p: PoseMoto): void {
    if (this.pendente) {
      // A frente primeiro: é a última da lista e a que mais muda.
      const parte = this.partes[--this.pendente.faltam];
      if (parte) this.amassar(parte, this.pendente.dano);
      if (this.pendente.faltam <= 0) this.pendente = null;
    }
    // Virar à direita (positivo) diminui o ângulo, igual ao rumo da moto.
    this.direcao.quaternion.setFromAxisAngle(this.eixoDirecao, -p.esterco).multiply(this.direcaoReta);
    if (p.solta) {
      // Caída: a física manda na posição inteira.
      this.raiz.position.copy(p.solta.pos);
      this.raiz.quaternion.copy(p.solta.rot);
      this.rolagem.position.y = this.rolagem.rotation.z = this.empino.rotation.x = 0;
      this.suspender(0, 0);
      return;
    }
    this.raiz.position.set(p.x, p.y, p.z);
    this.raiz.rotation.set(-p.ladeira, p.angulo, 0);
    this.rolagem.rotation.z = p.rolagem;
    this.empino.rotation.x = -p.th;
    this.suspender(p.garfo ?? 0, p.balanca ?? 0);
    this.dianteira.rotation.x = this.traseira.rotation.x = p.rodas;
  }

  /** Quanto o meio da moto desceu agora (m). */
  get desceu(): number {
    return -this.sobe.y;
  }

  /** As rodas ficam no chão; o corpo desce o que cada uma entrou, e as peças presas a elas sobem de volta. */
  private suspender(frente: number, tras: number): void {
    // No modelo próprio (.glb) não dá para separar o garfo do resto.
    if (!this.material) return;
    const { altura, meio } = this.eixos;
    const giro = Math.asin((frente - tras) / (meio * 2));
    // Gira em volta da altura do eixo, para as rodas não andarem para a frente nem para trás.
    this.sobe.set(0, altura * (1 - Math.cos(giro)) - (frente + tras) / 2, -altura * Math.sin(giro));
    this.suspenso.position.copy(this.sobe);
    this.suspenso.rotation.x = giro;
    EIXO.copy(this.eixoDirecao).multiplyScalar(frente / this.eixoDirecao.y);
    this.dianteira.position.copy(this.rodaAgora).add(EIXO);
    this.material.suspender(EIXO, tras);
  }

  /** Libera a memória de vídeo. Os moldes ficam: outras motos usam. */
  descartar(): void {
    descartar(this.raiz);
  }
}
