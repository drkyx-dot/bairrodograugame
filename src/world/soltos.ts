import RAPIER from '@dimforge/rapier3d-compat';
import { Color, InstancedMesh, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import {
  BALANCO as B, CORPO_SOLTO as K, LEVES, LIMITES_SOLTOS as L, PESADOS, QUEBRA as Q, VOO_LEVE, type FichaLeve, type FichaPesada, type TipoLeve,
} from '../config/soltos';
import { CIDADE as C } from '../config/cidade';
import type { TipoParticula } from '../config/efeitos';
import { GRUPO_LEVE, GRUPO_PESADO, GRUPO_PESADO_VOANDO } from '../core/fisica';
import { limitar } from '../core/matematica';
import type { Ponto } from '../player/personagem';
import type { ColisoresDePerto } from './cidade-colisao';
import type { Ocultador } from './esconder';
import { naGradeDeRuas } from './fora-dados';
import type { Particulas } from './particulas';
import type { Solidos } from './solidos';
import {
  arremessarLeve, arremessarTronco, depoisDeQuebrar, efeitoNoTronco, ehPesado, encosta, podeVoltar, vaiAcertar, vistoDe,
  type Arremesso, type Batedor, type CoisaDaRua, type MapaDeCoisas,
} from './soltos-dados';
import { geometriaToco, partesDoModelo } from './soltos-modelos';
import { MATERIAL_CORES_INSTANCIADO } from './natureza';
import type { Movel } from './vida-tipos';
import { podeAparecer } from './visao';

/** Um objeto que se move sozinho pela física, com as duas últimas posições para o desenho ficar liso. */
interface Solto {
  corpo: RAPIER.RigidBody;
  classe: 'peca' | 'leve' | 'pesado';
  idade: number;
  /** Tempo desde o último empurrão; null depois de acalmada. */
  agitada: number | null;
  /** Já dormiu e o desenho está no lugar certo: não precisa ser lido de novo. */
  parado: boolean;
  posAntes: Vector3;
  pos: Vector3;
  rotAntes: Quaternion;
  rot: Quaternion;
  /** Metade do tamanho, para saber quem encosta (peças e objetos leves). */
  meia: readonly [number, number, number];
  /** Malha própria, só das peças. */
  malha?: Object3D;
  /** De onde veio, se era uma coisa da rua. */
  coisa?: CoisaDaRua;
  /** Tronco que ainda atravessa os veículos. */
  voando?: boolean;
  /** Há quanto tempo um carro o empurra sem conseguir andar (s). */
  empurrado?: number;
}

/** O que a batida fez com quem bateu. */
export interface Resultado {
  /** Fração da velocidade que sobra. */
  sobra: number;
  /** Força da batida em coisas leves e troncos, de 0 a 1, para o som e o tremor. 0 = não bateu em nada. */
  forca: number;
  /** O piloto da moto não segura. */
  derruba: boolean;
}

export interface DependenciasSoltos {
  mundo: RAPIER.World;
  cena: Object3D;
  /** Árvores, postes e objetos do bairro. Sem isto (pista de testes), só existem as peças. */
  coisas?: { mapa: MapaDeCoisas; ocultador: Pick<Ocultador, 'esconder' | 'mostrar' | 'achar'> } | null;
  colisores?: Pick<ColisoresDePerto, 'tirar' | 'devolver'> | null;
  solidos?: Pick<Solidos, 'marcarCaido'> | null;
  particulas?: Pick<Particulas, 'soltar'> | null;
}

interface Balanco {
  coisa: CoisaDaRua;
  malha: InstancedMesh;
  indice: number;
  base: Matrix4;
  eixo: Vector3;
  forca: number;
  t: number;
}

interface Modelo {
  malhas: { malha: InstancedMesh; colorida: boolean }[];
  n: number;
}

const CIMA = new Vector3(0, 1, 0);
const PARTES_DO_TRONCO = [0.05, 0.3, 0.55, 0.8, 1.05] as const;
const FOLHA: Partial<Record<CoisaDaRua['tipo'], TipoParticula>> = { comum: 'folha', palmeira: 'folha', 'ipe-amarelo': 'florAmarela', 'ipe-rosa': 'florRosa' };

/** Física das coisas soltas na rua: árvores e postes que caem, objetos que voam e peças que se soltam. */
export class Soltos {
  /** Avisado quando algo grande quebra ou balança, com o lugar e a força (0 a 1). */
  aoEstrondo: (onde: Ponto, forca: number) => void = () => undefined;
  private readonly lista: Solto[] = [];
  /** Coisas fora do lugar, pelo nome do lugar. */
  private readonly fora = new Map<string, CoisaDaRua>();
  private readonly balancos: Balanco[] = [];
  private readonly modelos = new Map<CoisaDaRua['tipo'], Modelo>();
  private readonly tocos: { madeira: InstancedMesh; concreto: InstancedMesh } | null = null;
  private redesenhar = false;
  private limpeza = 0;
  /** Quem passou neste passo: o tronco só volta a ser sólido longe deles. */
  private readonly passando: { x: number; z: number }[] = [];
  private readonly resultado: Resultado = { sobra: 1, forca: 0, derruba: false };
  private readonly obstaculos: Movel[] = [];
  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly q = new Quaternion();
  private readonly e = new Vector3();
  private readonly cor = new Color();

  constructor(private readonly d: DependenciasSoltos) {
    if (!d.coisas) return;
    // Tudo é montado agora: na hora da batida, só entra uma cópia a mais em uma malha que já existe.
    for (const tipo of [...Object.keys(PESADOS), ...Object.keys(LEVES)] as CoisaDaRua['tipo'][]) {
      const maximo = ehPesado(tipo) ? L.pesados : L.leves;
      const malhas = partesDoModelo(tipo).map((parte) => ({
        malha: this.criarMalha(new InstancedMesh(parte.geometria, parte.material, maximo), `solto-${tipo}`, parte.colorida === true),
        colorida: parte.colorida === true,
      }));
      this.modelos.set(tipo, { malhas, n: 0 });
    }
    const toco = (poste: boolean): InstancedMesh =>
      this.criarMalha(new InstancedMesh(geometriaToco(poste), MATERIAL_CORES_INSTANCIADO, L.tocos), 'toco', false);
    this.tocos = { madeira: toco(false), concreto: toco(true) };
  }

  /** Corpos soltos agora. */
  get quantos(): number {
    return this.lista.length;
  }

  /** Coisas que estão fora do lugar. */
  get caidas(): ReadonlyMap<string, CoisaDaRua> {
    return this.fora;
  }

  /**
   * Solta uma peça na física por um tempo. `malha` passa a ser daqui: vai para a cena e sai dela sozinha quando some
   * (a geometria e o material não são apagados, para quem chamou poder reaproveitar). A origem da malha é o meio da
   * peça, `tamanho` é a medida total (m) nos eixos dela, `velocidade` em m/s e `giro` em rad/s, nos eixos do mundo.
   */
  soltarPeca(
    malha: Object3D,
    tamanho: { x: number; y: number; z: number },
    pose: { posicao: Ponto; rotacao: { x: number; y: number; z: number; w: number } },
    velocidade: Ponto,
    giro: Ponto,
  ): void {
    this.abrirVaga('peca', L.pecas);
    const metade = (v: number): number => Math.max(K.espessuraMinima, v) / 2;
    const meia = [metade(tamanho.x), metade(tamanho.y), metade(tamanho.z)] as const;
    const s = this.criarCorpo('peca', pose.posicao, pose.rotacao, { vel: velocidade, giro }, meia);
    this.d.mundo.createCollider(
      RAPIER.ColliderDesc.cuboid(...meia).setDensity(K.densidadePeca).setFriction(K.atrito).setRestitution(K.quique).setCollisionGroups(GRUPO_LEVE), s.corpo,
    );
    malha.position.copy(s.pos);
    malha.quaternion.copy(s.rot);
    this.d.cena.add(malha);
    s.malha = malha;
  }

  /** No começo de cada passo, antes de perguntar quem bateu. */
  comecarPasso(): void {
    this.passando.length = 0;
  }

  /**
   * Alguém está passando: decide, antes do passo da física, o que ele vai atingir. O que voa ou quebra já sai do
   * caminho agora, e quem bateu segue em frente. O resultado vale até a próxima chamada.
   * `soLeves`: trânsito e polícia, que desviam das árvores sozinhos.
   */
  bater(b: Batedor, dt: number, soLeves = false): Resultado {
    const r = this.resultado;
    r.sobra = 1;
    r.forca = 0;
    r.derruba = false;
    if (b.tipo !== 'pe') this.passando.push({ x: b.x, z: b.z });
    const v = Math.abs(b.velocidade);
    if (v < 0.05) return r;
    if (b.tipo !== 'pe') {
      this.d.coisas?.mapa.perto(b.x, b.z, b.comp / 2 + 1.6 + v * dt * 2, (c) => {
        if (this.fora.has(c.chave) || Math.abs(c.y - b.y) > 1.6) return;
        if (!ehPesado(c.tipo)) this.testarLeve(c, c.tipo, b, dt, r);
        else if (!soLeves) this.testarTronco(c, PESADOS[c.tipo], b, dt, r);
      });
    }
    this.chutar(b, dt);
    if (b.tipo === 'carro') this.arrastar(b, dt);
    return r;
  }

  /** Troncos caídos há pouco: o trânsito espera ou desvia. Depois de um tempo, ele mesmo os empurra. */
  parados(): readonly Movel[] {
    const lista = this.obstaculos;
    lista.length = 0;
    for (const s of this.lista) {
      if (s.classe !== 'pesado' || s.idade > Q.desviar || !s.coisa) continue;
      const v = s.corpo.linvel();
      for (const parte of [0.1, 0.5, 0.95]) {
        const p = this.p.set(0, s.coisa.altura * parte, 0).applyQuaternion(s.rot).add(s.pos);
        lista.push({ x: p.x, z: p.z, vx: v.x, vz: v.z, raio: parte > 0.9 ? 0.9 : 0.5, tipo: 'veiculo' });
      }
    }
    return lista;
  }

  /** Depois de `mundo.step()`: lê onde cada coisa ficou, e de vez em quando recolhe ou devolve o que ninguém vê. */
  registrar(dt: number, foco: { x: number; z: number }): void {
    for (const s of this.lista) {
      s.idade += dt;
      this.ler(s);
      if (s.agitada !== null && (s.agitada += dt) > K.acalmar) this.frear(s, K.freioCalmo, K.freioCalmo, null);
      if (s.voando && s.idade > Q.semBater && !this.passando.some((p) => this.perto(s, p, Q.livre))) {
        this.atravessar(s, false);
      }
    }
    if ((this.limpeza -= dt) > 0) return;
    this.limpeza = 0.5;
    this.limpar(foco);
  }

  /** Põe cada malha no lugar, entre o último passo da física e o anterior, e balança as árvores atingidas. */
  desenhar(alfa: number, dt: number): void {
    this.balancar(dt);
    if (!this.redesenhar && this.lista.every((s) => s.parado)) return;
    this.redesenhar = false;
    for (const modelo of this.modelos.values()) modelo.n = 0;
    for (const s of this.lista) {
      const p = this.p.lerpVectors(s.posAntes, s.pos, alfa);
      const q = this.q.slerpQuaternions(s.rotAntes, s.rot, alfa);
      if (s.malha) {
        s.malha.position.copy(p);
        s.malha.quaternion.copy(q);
      }
      const modelo = s.coisa && this.modelos.get(s.coisa.tipo);
      if (!modelo || !s.coisa) continue;
      // O corpo fica no meio dos objetos leves e na base dos troncos; o desenho começa sempre na base.
      if (s.classe === 'leve') p.add(this.e.set(0, -s.meia[1], 0).applyQuaternion(q));
      this.m.compose(p, q, this.e.setScalar(s.coisa.escala));
      for (const { malha, colorida } of modelo.malhas) {
        malha.setMatrixAt(modelo.n, this.m);
        if (colorida) malha.setColorAt(modelo.n, this.cor.set(s.coisa.cor ?? '#ffffff'));
      }
      modelo.n++;
    }
    for (const { malhas, n } of this.modelos.values()) {
      for (const { malha, colorida } of malhas) {
        malha.visible = n > 0;
        malha.count = n;
        if (!n) continue;
        malha.instanceMatrix.needsUpdate = true;
        if (colorida && malha.instanceColor) malha.instanceColor.needsUpdate = true;
      }
    }
  }

  // ---------- por dentro ----------

  private criarMalha(malha: InstancedMesh, nome: string, colorida: boolean): InstancedMesh {
    malha.name = nome;
    malha.castShadow = malha.receiveShadow = true;
    malha.frustumCulled = false;
    if (colorida) malha.setColorAt(0, this.cor.set('#ffffff'));
    malha.count = 0;
    malha.visible = false;
    this.d.cena.add(malha);
    return malha;
  }

  private testarTronco(c: CoisaDaRua, ficha: FichaPesada, b: Batedor, dt: number, r: Resultado): void {
    // Depois da primeira árvore, o carro já está mais devagar.
    const quem = r.sobra === 1 ? b : { ...b, velocidade: b.velocidade * r.sobra };
    const raio = ficha.tronco * Math.max(1, c.escala);
    const efeito = efeitoNoTronco(ficha, quem.tipo, quem.velocidade);
    if (!efeito || !vaiAcertar(quem, c.x, c.z, raio, dt)) return;
    const v = Math.abs(quem.velocidade);
    if (efeito === 'balanca') {
      this.sacudir(c, quem, v);
      return;
    }
    const lado = limitar(vistoDe(quem, c.x, c.z).lado / (quem.larg / 2), -1, 1);
    this.quebrar(c, ficha, arremessarTronco(ficha, quem, lado));
    r.sobra *= depoisDeQuebrar(ficha, quem.velocidade) / quem.velocidade;
    r.forca = 1;
    this.aoEstrondo(c, 1);
  }

  private testarLeve(c: CoisaDaRua, tipo: TipoLeve, b: Batedor, dt: number, r: Resultado): void {
    const ficha: FichaLeve = LEVES[tipo];
    if (!encosta(b, c, ficha.meia, dt)) return;
    const v = Math.abs(b.velocidade);
    this.soltarLeve(c, ficha, arremessarLeve(b, c.x, c.z, Math.random()));
    const moto = b.tipo === 'moto';
    r.sobra *= 1 - (moto ? ficha.perdeMoto : ficha.perdeCarro);
    r.forca = Math.max(r.forca, limitar((v / 25) * (0.25 + ficha.massa / 40), 0.08, 0.6));
    r.derruba ||= moto && v > ficha.derruba;
  }

  /** Quem passa por cima do que já está solto joga longe de novo. */
  private chutar(b: Batedor, dt: number): void {
    const v = Math.abs(b.velocidade);
    if (b.tipo === 'pe' && v < VOO_LEVE.chute) return;
    for (const s of this.lista) {
      // Peça que acabou de sair do próprio veículo segue o caminho dela.
      if (s.classe === 'pesado' || s.idade < 0.4 || Math.abs(s.pos.x - b.x) + Math.abs(s.pos.z - b.z) > 6 || Math.abs(s.pos.y - b.y) > 1.6) continue;
      const maior = Math.max(s.meia[0], s.meia[2]);
      if (!encosta(b, { x: s.pos.x, z: s.pos.z, giro: 0 }, [maior, s.meia[1], maior], dt)) continue;
      const anda = s.corpo.linvel();
      if (Math.hypot(anda.x, anda.z) > v * 0.6) continue;
      const { vel, giro } = arremessarLeve(b, s.pos.x, s.pos.z, Math.random());
      s.corpo.setLinvel(vel, true);
      s.corpo.setAngvel(giro, true);
      s.parado = false;
      this.frear(s, K.freioAndar, K.freioGiro, 0);
    }
  }

  /** Carro empurrando um tronco caído: ele escorrega para a frente e para fora do caminho. */
  private arrastar(b: Batedor, dt: number): void {
    for (const s of this.lista) {
      if (s.classe !== 'pesado' || s.voando || !s.coisa || !this.perto(s, b, b.comp / 2 + 1.2)) continue;
      const raio = 0.25;
      let lado = 0;
      const encostou = PARTES_DO_TRONCO.some((parte) => {
        const p = this.p.set(0, s.coisa!.altura * parte, 0).applyQuaternion(s.rot).add(s.pos);
        lado = vistoDe(b, p.x, p.z).lado;
        return Math.abs(p.y - b.y) < 1.3 && encosta(b, { x: p.x, z: p.z, giro: 0 }, [raio, raio, raio], dt);
      });
      if (!encostou) continue;
      const v = Math.abs(b.velocidade);
      s.empurrado = v < 0.8 ? (s.empurrado ?? 0) + dt : 0;
      if (s.empurrado > Q.preso) {
        this.atravessar(s, true);
        continue;
      }
      const sentido = b.velocidade < 0 ? -1 : 1;
      const [x, z] = [Math.sin(b.angulo), Math.cos(b.angulo)];
      const anda = s.corpo.linvel();
      if ((anda.x * x + anda.z * z) * sentido > v + Q.arrasta * 0.5) continue;
      const frente = (v + Q.arrasta) * sentido;
      const fora = (lado < 0 ? -1 : 1) * Q.arrastaLado;
      s.corpo.setLinvel({ x: x * frente + z * fora, y: Math.max(anda.y, Q.arrastaCima), z: z * frente - x * fora }, true);
      s.parado = false;
      this.frear(s, K.freioAndar, K.freioGiroPesado, 0);
    }
  }

  /** Liga ou desliga a batida do tronco com os veículos. */
  private atravessar(s: Solto, sim: boolean): void {
    s.voando = sim;
    s.empurrado = 0;
    for (let i = 0; i < s.corpo.numColliders(); i++) s.corpo.collider(i).setCollisionGroups(sim ? GRUPO_PESADO_VOANDO : GRUPO_PESADO);
  }

  private quebrar(c: CoisaDaRua, ficha: FichaPesada, a: Arremesso): void {
    this.abrirVaga('pesado', L.pesados);
    this.tirarDoLugar(c);
    const poste = c.tipo === 'poste';
    const h = c.altura;
    const rot = this.q.setFromAxisAngle(CIMA, c.giro);
    // Gira em volta do pé: o meio do tronco anda junto com o tombo.
    const meio = h * 0.5;
    const vel = { x: a.vel.x + a.giro.z * -meio, y: a.vel.y, z: a.vel.z + a.giro.x * meio };
    const s = this.criarCorpo('pesado', { x: c.x, y: c.y + Q.toco, z: c.z }, rot, { vel, giro: a.giro }, [0, 0, 0]);
    s.coisa = c;
    s.voando = true;
    const { mundo } = this.d;
    const por = (forma: RAPIER.ColliderDesc, massa: number): void => {
      mundo.createCollider(forma.setMass(massa).setFriction(K.atrito).setRestitution(0.12).setCollisionGroups(GRUPO_PESADO_VOANDO), s.corpo);
    };
    const raio = ficha.tronco * c.escala;
    por(RAPIER.ColliderDesc.capsule(Math.max(0.1, h / 2 - raio), raio).setTranslation(0, h / 2, 0), ficha.massa * (poste ? 0.95 : 0.8));
    if (poste) por(RAPIER.ColliderDesc.cuboid(1.05, 0.07, 0.07).setTranslation(0, 7.25, 0), ficha.massa * 0.05);
    else por(RAPIER.ColliderDesc.ball(ficha.copa * c.escala).setTranslation(0, h + 0.55 * ficha.copa * c.escala, 0), ficha.massa * 0.2);
    this.lascas(c, poste);
    this.folhas(c, B.folhasQuebra, a.vel);
  }

  private soltarLeve(c: CoisaDaRua, ficha: FichaLeve, a: Arremesso): void {
    this.abrirVaga('leve', L.leves);
    this.tirarDoLugar(c);
    const s = this.criarCorpo('leve', { x: c.x, y: c.y + ficha.meia[1] + 0.05, z: c.z }, this.q.setFromAxisAngle(CIMA, c.giro), a, ficha.meia);
    s.coisa = c;
    const [x, y, z] = ficha.meia;
    // Lixeira, saco, cone e vaso são redondos e rolam.
    const redondo = c.tipo === 'lixeira' || c.tipo === 'saco' || c.tipo === 'vaso' || c.tipo === 'cone';
    const forma = redondo ? RAPIER.ColliderDesc.cylinder(y, x) : RAPIER.ColliderDesc.cuboid(x, y, z);
    this.d.mundo.createCollider(forma.setMass(ficha.massa).setFriction(K.atrito).setRestitution(K.quique).setCollisionGroups(GRUPO_LEVE), s.corpo);
  }

  private criarCorpo(
    classe: Solto['classe'], p: Ponto, r: { x: number; y: number; z: number; w: number }, a: Arremesso, meia: Solto['meia'],
  ): Solto {
    const corpo = this.d.mundo.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(p.x, p.y, p.z).setRotation({ x: r.x, y: r.y, z: r.z, w: r.w })
        .setLinvel(a.vel.x, a.vel.y, a.vel.z).setAngvel(a.giro)
        .setAngularDamping(classe === 'pesado' ? K.freioGiroPesado : K.freioGiro).setLinearDamping(K.freioAndar).setCcdEnabled(true),
    );
    const pos = new Vector3(p.x, p.y, p.z);
    const rot = new Quaternion(r.x, r.y, r.z, r.w);
    const s: Solto = { corpo, classe, idade: 0, agitada: 0, parado: false, posAntes: pos.clone(), pos, rotAntes: rot.clone(), rot, meia };
    this.lista.push(s);
    this.redesenhar = true;
    return s;
  }

  private tirarDoLugar(c: CoisaDaRua): void {
    const k = this.balancos.findIndex((b) => b.coisa === c);
    if (k >= 0) this.parar(k);
    this.fora.set(c.chave, c);
    this.d.coisas?.ocultador.esconder(c.chave);
    this.d.colisores?.tirar(c.chave);
    this.d.solidos?.marcarCaido(c.chave, true);
    this.porTocos();
  }

  private devolver(c: CoisaDaRua): void {
    this.fora.delete(c.chave);
    this.d.coisas?.ocultador.mostrar(c.chave);
    this.d.colisores?.devolver(c.chave);
    this.d.solidos?.marcarCaido(c.chave, false);
    this.porTocos();
  }

  private porTocos(): void {
    if (!this.tocos) return;
    const { madeira, concreto } = this.tocos;
    madeira.count = concreto.count = 0;
    for (const c of this.fora.values()) {
      if (!ehPesado(c.tipo)) continue;
      const malha = c.tipo === 'poste' ? concreto : madeira;
      if (malha.count >= L.tocos) continue;
      const grosso = c.tipo === 'poste' ? 1 : Math.max(0.8, c.escala);
      malha.setMatrixAt(malha.count++, this.m.compose(this.p.set(c.x, c.y, c.z), this.q.setFromAxisAngle(CIMA, c.giro), this.e.set(grosso, 1, grosso)));
    }
    for (const malha of [madeira, concreto]) {
      malha.visible = malha.count > 0;
      malha.instanceMatrix.needsUpdate = true;
    }
  }

  // ---------- batida fraca ----------

  private sacudir(c: CoisaDaRua, b: Batedor, v: number): void {
    // Encostado nela, não fica balançando sem parar.
    if (this.balancos.some((o) => o.coisa === c && o.t < 0.5)) return;
    this.folhas(c, v * B.folhas, { x: 0, y: 0, z: 0 });
    if (c.tipo === 'poste') this.lascas(c, true, 4);
    this.aoEstrondo(c, limitar(v / 14, 0, 0.7));
    const velho = this.balancos.findIndex((o) => o.coisa === c);
    if (velho >= 0) this.parar(velho);
    // O poste é duro: só solta uns farelos.
    const achado = c.tipo === 'poste' ? null : this.d.coisas?.ocultador.achar(c.chave);
    if (!achado) return;
    const base = new Matrix4();
    achado.malha.getMatrixAt(achado.indice, base);
    const sentido = b.velocidade < 0 ? -1 : 1;
    this.balancos.push({
      coisa: c, ...achado, base, t: 0, forca: Math.min(B.maximo, v * B.porVel),
      eixo: new Vector3(Math.cos(b.angulo) * sentido, 0, -Math.sin(b.angulo) * sentido),
    });
  }

  private balancar(dt: number): void {
    for (let k = this.balancos.length - 1; k >= 0; k--) {
      const b = this.balancos[k]!;
      b.t += dt;
      if (b.t >= B.duracao) {
        this.parar(k);
        continue;
      }
      const angulo = b.forca * Math.sin(b.t * B.vezes * Math.PI * 2) * (1 - b.t / B.duracao) ** 2;
      const m = this.m.makeRotationAxis(b.eixo, angulo);
      // Gira em volta do pé da árvore.
      const { elements: e } = b.base;
      const pe = this.p.set(e[12]!, e[13]!, e[14]!);
      m.multiply(b.base).setPosition(pe);
      b.malha.setMatrixAt(b.indice, m);
      b.malha.instanceMatrix.needsUpdate = true;
    }
  }

  private parar(k: number): void {
    const [b] = this.balancos.splice(k, 1);
    if (!b) return;
    b.malha.setMatrixAt(b.indice, b.base);
    b.malha.instanceMatrix.needsUpdate = true;
  }

  private folhas(c: CoisaDaRua, quantas: number, v: Ponto): void {
    const tipo = FOLHA[c.tipo];
    if (!tipo) return;
    const raio = (c.tipo === 'palmeira' ? 2 : 1.5) * c.escala;
    for (let i = 0; i < quantas; i++) {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * raio;
      const onde = { x: c.x + Math.cos(a) * r, y: c.y + c.altura + (Math.random() * 1.2 - 0.3) * c.escala, z: c.z + Math.sin(a) * r };
      this.d.particulas?.soltar(tipo, onde, { x: v.x * 0.5, y: v.y * 0.3, z: v.z * 0.5 }, 1.1, c.y);
    }
  }

  private lascas(c: CoisaDaRua, poste: boolean, quantas: number = B.lascas): void {
    const onde = { x: c.x, y: c.y + Q.toco, z: c.z };
    for (let i = 0; i < quantas; i++) this.d.particulas?.soltar(poste && i % 2 ? 'faisca' : 'lasca', onde, { x: 0, y: 2.4, z: 0 }, 3, c.y);
  }

  // ---------- limpeza ----------

  private ler(s: Solto): void {
    const dormindo = s.corpo.isSleeping();
    if (s.parado && dormindo) return;
    s.posAntes.copy(s.pos);
    s.rotAntes.copy(s.rot);
    const p = s.corpo.translation();
    const r = s.corpo.rotation();
    s.pos.set(p.x, p.y, p.z);
    s.rot.set(r.x, r.y, r.z, r.w);
    if (dormindo) {
      s.posAntes.copy(s.pos);
      s.rotAntes.copy(s.rot);
      this.redesenhar = true;
    }
    s.parado = dormindo;
  }

  private frear(s: Solto, andar: number, giro: number, agitada: number | null): void {
    s.corpo.setLinearDamping(andar);
    s.corpo.setAngularDamping(giro);
    s.agitada = agitada;
  }

  /** O ponto está a menos de `d` metros de alguma parte do tronco? */
  private perto(s: Solto, p: { x: number; z: number }, d: number): boolean {
    const ponta = this.p.set(0, s.coisa?.altura ?? 0, 0).applyQuaternion(s.rot);
    const c2 = ponta.x ** 2 + ponta.z ** 2;
    const t = c2 > 0 ? limitar(((p.x - s.pos.x) * ponta.x + (p.z - s.pos.z) * ponta.z) / c2, 0, 1) : 0;
    return Math.hypot(p.x - s.pos.x - ponta.x * t, p.z - s.pos.z - ponta.z * t) < d;
  }

  private limpar(foco: { x: number; z: number }): void {
    for (const s of this.lista) {
      if (s.agitada !== null || s.parado) continue;
      const v = s.corpo.linvel();
      const g = s.corpo.angvel();
      if (Math.hypot(v.x, v.y, v.z) < K.dormir && Math.hypot(g.x, g.y, g.z) < K.dormir) s.corpo.sleep();
    }
    for (const s of [...this.lista]) {
      const some =
        s.pos.y < K.fundo ||
        (s.classe === 'peca' && s.idade > L.duracaoPeca && !podeAparecer(s.pos, 2)) ||
        (s.classe === 'pesado' && s.idade > Q.limparRua && naRua(s.pos) && !podeAparecer(s.pos, s.coisa?.altura ?? 3));
      if (some) this.recolher(s);
    }
    for (const c of [...this.fora.values()]) {
      const visivel = podeAparecer({ x: c.x, y: c.y + c.altura / 2, z: c.z }, 3 + c.altura);
      if (!podeVoltar(Math.hypot(c.x - foco.x, c.z - foco.z), visivel)) continue;
      const s = this.lista.find((o) => o.coisa === c);
      if (s && Math.hypot(s.pos.x - foco.x, s.pos.z - foco.z) < Q.voltar && podeAparecer(s.pos, 3 + c.altura)) continue;
      if (s) this.recolher(s);
      this.devolver(c);
    }
  }

  /** Com tudo cheio, tira o mais antigo que não aparece na tela; se todos aparecem, o mais antigo. */
  private abrirVaga(classe: Solto['classe'], limite: number): void {
    const iguais = this.lista.filter((s) => s.classe === classe);
    if (iguais.length < limite) return;
    this.recolher(iguais.find((s) => !podeAparecer(s.pos, 3 + (s.coisa?.altura ?? 0))) ?? iguais[0]!);
  }

  private recolher(s: Solto): void {
    this.d.mundo.removeRigidBody(s.corpo);
    s.malha?.removeFromParent();
    this.lista.splice(this.lista.indexOf(s), 1);
    this.redesenhar = true;
  }
}

/** No meio de uma rua do bairro. */
const naRua = (p: { x: number; z: number }): boolean =>
  naGradeDeRuas(p.x, p.z) &&
  Math.min(Math.abs(p.x - Math.round(p.x / C.passo) * C.passo), Math.abs(p.z - Math.round(p.z / C.passo) * C.passo)) < Q.meiaRua;
