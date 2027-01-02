import {
  ACESFilmicToneMapping, Color, DepthTexture, DirectionalLight, Fog, HalfFloatType, HemisphereLight, Mesh,
  MathUtils, MeshDepthMaterial, MeshLambertMaterial, MeshPhongMaterial, MeshStandardMaterial, MeshToonMaterial, PCFShadowMap, PerspectiveCamera,
  Object3D, Scene, SpotLight, Quaternion, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
  type InstancedMesh, type Material,
} from 'three';
import { pularEscondidos } from './nivel';
import { CSM } from 'three/addons/csm/CSM.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { CAMERA, CAMERA_MOTO, VISUAL as V } from '../config/ajustes';
import { BRILHO, LEVEZA, QUALIDADE, SOMBRA, VIDEO, type NivelQualidade } from '../config/qualidade';
import { esperarPlaca } from '../core/video';
import { direcaoDaLuz, momento, quantoNoite } from '../gameplay/clima';
import { CEU, CHUVA, LUZES, NUVENS } from '../config/clima';
import type { Ponto } from '../player/personagem';
import { Ceu, LUZ_DO_DIA } from './ceu';
import { aliviar, leve, ligarLeveza, usarTexturas } from './leveza';
import { ClaraoDoFarol, iluminarNoite, molharChao } from './luzes';
import { AR_UMIDO, criarFachoDoJogador } from './brilhos';
import { ajustarNevoa, instalarNevoa } from './nevoa';
import { SombraDeContato } from './oclusao';
import { ResolucaoAdaptavel } from './resolucao';
import { guardarVista } from './visao';

/** Distância máxima desenhada (m). */
const ALCANCE_VISAO = 900;
/** Mudança mínima na direção da luz para refazer as sombras (rad). */
const PASSO_DO_SOL = 0.008;

export { LUZ_DO_DIA };

const CINZA = new Color();

/**
 * Materiais do mapa de sombra das malhas instanciadas, um por tipo de shader. Sem eles, o Three.js usa um só
 * para tudo e refaz as contas dele a cada troca entre malha comum e instanciada, dezenas de vezes por quadro.
 */
const materiaisDeSombra = new Map<string, MeshDepthMaterial>();
function materialDeSombra(malha: InstancedMesh): MeshDepthMaterial {
  const recortado = (malha.material as Material).alphaTest > 0;
  const tipo = `${malha.instanceColor !== null} ${malha.morphTexture !== null} ${recortado}`;
  let material = materiaisDeSombra.get(tipo);
  if (!material) materiaisDeSombra.set(tipo, (material = new MeshDepthMaterial()));
  return material;
}

/** Só estes materiais recebem a luz do sol. */
const recebeSol = (m: Material): boolean =>
  m instanceof MeshStandardMaterial || m instanceof MeshLambertMaterial ||
  m instanceof MeshPhongMaterial || m instanceof MeshToonMaterial;

/** Renderizador, câmera, céu, sol, neblina, sombras e brilho. */
export class Cenario {
  readonly cena = new Scene();
  private visao: number = CAMERA.campoDeVisao;
  readonly camera = new PerspectiveCamera(CAMERA.campoDeVisao, 1, 0.1, ALCANCE_VISAO);
  readonly renderizador: WebGLRenderer;
  private readonly sol = new DirectionalLight(V.corSol, V.intensidadeSol);
  private readonly ceu: Ceu;
  private readonly neblina = new Fog(V.corHorizonte);
  private readonly rebatida = new HemisphereLight(V.corRebatida, V.corRebatidaChao, V.luzRebatida);
  /** Farol de quem joga. Fica sempre na cena, para acender sem travar o jogo. */
  private readonly farol = new SpotLight(LUZES.corFarol, 0, LUZES.farol.alcance, LUZES.farol.abertura, LUZES.farol.maciez, 1.4);
  /** No lugar dele, na qualidade de celular: só a mancha de luz no chão. */
  private readonly farolNoChao = new ClaraoDoFarol();
  /** A luz do farol no ar: aparece mais com neblina e chuva. */
  private readonly facho = criarFachoDoJogador();
  /** Direção da luz que as sombras estão usando. */
  private readonly direcao = LUZ_DO_DIA.sol.clone();
  private clarao = 0;
  /** Sombras em cascata; null quando a qualidade usa a sombra simples. */
  private cascatas: CSM | null = null;
  /**
   * As cascatas seguem esta cópia da câmera, com a visão sempre no máximo. A câmera do jogo abre
   * com a velocidade, e refazer as cascatas a cada quadro faria as sombras tremerem.
   */
  private readonly cameraSombra = new PerspectiveCamera();
  /** Muda a cada montagem das cascatas; ver `ligarNasCascatas`. */
  private montagem = 0;
  /** Onde a câmera estava quando cada cascata foi refeita; null = refazer já. */
  private feitas: ({ quadro: number; posicao: Vector3; giro: Quaternion } | null)[] = [];
  private contagem = 0;
  private compositor: EffectComposer | null = null;
  /** Materiais vivos que recebem sol. */
  private readonly materiais = new Set<Material>();
  private nivel: NivelQualidade;
  private resolucao = new ResolucaoAdaptavel();
  private preparando = false;
  /** Duração pretendida de cada quadro (s). */
  private quadro = 1 / 60;

  constructor(tela: HTMLCanvasElement, qualidade: NivelQualidade = 'media') {
    pularEscondidos(this.cena);
    this.nivel = qualidade;
    usarTexturas(QUALIDADE[qualidade].textura);
    instalarNevoa();
    this.renderizador = new WebGLRenderer({ canvas: tela, antialias: true, powerPreference: 'high-performance' });
    this.renderizador.toneMapping = ACESFilmicToneMapping;
    this.renderizador.toneMappingExposure = V.exposicao;
    this.renderizador.shadowMap.enabled = true;
    this.renderizador.shadowMap.type = PCFShadowMap;
    // Com o brilho, um quadro tem várias passadas: a contagem é zerada só no começo de cada quadro.
    this.renderizador.info.autoReset = false;
    // Conferir cada shader obriga a esperar a placa de vídeo um por um; os erros interessam só a quem desenvolve.
    this.renderizador.debug.checkShaderErrors = import.meta.env.DEV;

    // O próprio céu ilumina a cena, para as sombras não ficarem pretas.
    this.ceu = new Ceu(this.renderizador);
    this.cena.environment = this.ceu.reflexo;
    this.cena.environmentIntensity = V.luzAmbiente;

    this.cena.add(this.ceu.malha);
    this.cena.fog = this.neblina;

    const c = this.sol.shadow.camera;
    c.near = 1;
    c.far = 140;
    this.sol.castShadow = true;
    this.cena.add(this.rebatida, this.farol, this.farol.target, this.farolNoChao.malha, this.facho);

    // Tudo o que entra direto na cena já é preparado; peças postas depois dentro de um grupo, não.
    this.cena.addEventListener('childadded', (e) => this.prepararMateriais(e.child));
    addEventListener('resize', () => this.ajustarTamanho());
    this.aplicarQualidade(qualidade);
  }

  get qualidade(): NivelQualidade {
    return this.nivel;
  }

  /** Troca a qualidade na hora, sem recarregar o jogo. */
  aplicarQualidade(nivel: NivelQualidade): void {
    this.nivel = nivel;
    const q = QUALIDADE[nivel];
    this.resolucao = new ResolucaoAdaptavel(q.escalaMinima, this.quadro);
    if (leve() !== q.leve) {
      ligarLeveza(q.leve);
      aliviar(this.cena);
    }
    // Uma luz a menos em todos os pixels, mesmo de dia, quando ela está apagada.
    this.farol.visible = !q.leve;
    this.neblina.near = q.neblinaInicio;
    this.neblina.far = q.neblinaFim;
    this.montarSombras();
    this.montarBrilho();
    this.ajustarTamanho();
  }

  /**
   * Liga os materiais do objeto às sombras. Pode chamar quantas vezes quiser:
   * cada material é preparado uma vez só, e esquecido quando for descartado.
   */
  prepararMateriais(objeto: Object3D): void {
    if (leve()) aliviar(objeto);
    objeto.traverse((o) => {
      const material = (o as Partial<Mesh>).material;
      if (!material) return;
      if ((o as Partial<InstancedMesh>).isInstancedMesh) (o as InstancedMesh).customDepthMaterial ??= materialDeSombra(o as InstancedMesh);
      for (const m of Array.isArray(material) ? material : [material]) {
        if (this.materiais.has(m) || !recebeSol(m)) continue;
        this.materiais.add(m);
        const textura = (m as MeshStandardMaterial).map;
        if (textura && leve()) textura.anisotropy = Math.min(textura.anisotropy, LEVEZA.anisotropia);
        this.ligarNasCascatas(m);
        m.addEventListener('dispose', this.esquecer);
      }
    });
  }

  /** Aplica a hora (0 a 24), a chuva, o chão molhado e a bruma (0 a 1) a tudo que depende da luz. */
  ajustarLuz(hora: number, chuva: number, molhado: number, bruma: number, dt: number): void {
    const { de, ate, t } = momento(hora);
    const { lerp } = MathUtils;
    const L = LUZ_DO_DIA;
    const noite = quantoNoite(hora);
    const fechado = chuva * 0.85;
    // Nuvens de noite são quase pretas.
    const nuvem = lerp(1, 0.13, noite);
    const cor = (saida: Color, a: string, b: string, nublado: string): void => {
      saida.set(a).lerp(CINZA.set(b), t);
      saida.lerp(CINZA.set(nublado).multiplyScalar(nuvem), fechado);
    };
    cor(L.alto, de.alto, ate.alto, NUVENS.alto);
    cor(L.meio, de.meio, ate.meio, NUVENS.meio);
    cor(L.baixo, de.horizonte, ate.horizonte, NUVENS.horizonte);
    L.chao.set(de.rebatidaChao).lerp(CINZA.set(ate.rebatidaChao), t);
    this.clarao = Math.max(0, this.clarao - dt * 2.6);
    const raio = this.clarao ** 2 * 0.35;
    if (raio > 0) for (const c of [L.alto, L.meio, L.baixo]) c.addScalar(raio);
    this.neblina.color.copy(L.baixo);
    const q = QUALIDADE[this.nivel];
    this.neblina.near = q.neblinaInicio * (1 - chuva * 0.6);
    this.neblina.far = q.neblinaFim * (1 - chuva * CHUVA.neblina);
    L.noite.value = noite;
    L.nublado.value = fechado;

    const d = direcaoDaLuz(hora);
    const forca = lerp(de.forca, ate.forca, t) * d.forca * (1 - 0.78 * chuva);
    L.sol.set(d.x, d.y, d.z);
    L.corSol.set(de.luz).lerp(CINZA.set(ate.luz), t);
    // Com a lua e o sol o ângulo muda aos poucos; as sombras só andam em passos bem pequenos.
    if (this.direcao.angleTo(L.sol) > PASSO_DO_SOL) {
      this.direcao.copy(L.sol);
      this.cascatas?.lightDirection.copy(this.direcao).negate();
      this.feitas = [];
    }
    for (const luz of [this.sol, ...(this.cascatas?.lights ?? [])]) {
      luz.color.copy(L.corSol);
      luz.intensity = forca;
    }
    this.cena.environmentIntensity = lerp(de.ambiente, ate.ambiente, t) * (1 - 0.25 * chuva) + raio;
    this.renderizador.toneMappingExposure = V.exposicao * lerp(de.exposicao, ate.exposicao, t);
    this.rebatida.color.set(de.rebatida).lerp(CINZA.set(ate.rebatida), t);
    this.rebatida.groundColor.set(de.rebatidaChao).lerp(CINZA.set(ate.rebatidaChao), t);
    this.rebatida.intensity = lerp(de.forcaRebatida, ate.forcaRebatida, t) + raio * 3;
    L.claro.value = Math.min(1, (forca * 0.6 + this.rebatida.intensity) / 2.6) * (1 - 0.5 * noite);
    // O clarão do relâmpago passa rápido demais para entrar no reflexo.
    if (raio === 0) this.ceu.atualizar(dt, CEU.intervalo[this.nivel]);
    ajustarNevoa(L.sol, bruma, noite, fechado);
    AR_UMIDO.value = Math.min(1, Math.max(bruma, chuva));
    this.ceu.raio(this.clarao);
    iluminarNoite(noite);
    molharChao(molhado);
  }

  /** Clarão de relâmpago, que some em menos de meio segundo. */
  relampago(): void {
    this.clarao = 1;
    this.ceu.sortearRaio();
  }

  /** Farol na frente do veículo; null apaga. */
  apontarFarol(p: (Ponto & { angulo: number }) | null): void {
    this.farol.intensity = p ? LUZES.farol.forca * LUZ_DO_DIA.noite.value : 0;
    this.farolNoChao.apontar(leve() ? p : null);
    this.facho.visible = p !== null && !leve() && LUZ_DO_DIA.noite.value > 0.01;
    if (!p) return;
    const [s, k] = [Math.sin(p.angulo), Math.cos(p.angulo)];
    this.farol.position.set(p.x + s * 0.7, p.y + 1, p.z + k * 0.7);
    this.facho.position.set(p.x + s * 0.75, p.y + 0.8, p.z + k * 0.75);
    this.facho.rotation.y = p.angulo;
    this.farol.target.position.set(p.x + s * 12, p.y - 0.4, p.z + k * 12);
  }

  /** Ajusta a resolução à velocidade do computador. Chame só com o jogo andando; `dt` é a duração real do quadro. */
  adaptarResolucao(dt: number): void {
    if (this.resolucao.passo(dt)) this.ajustarTamanho();
  }

  /** Quadros por segundo pretendidos: a resolução adaptável só age abaixo disto. */
  definirFps(fps: number): void {
    if (this.quadro === 1 / fps) return;
    this.quadro = 1 / fps;
    this.resolucao = new ResolucaoAdaptavel(QUALIDADE[this.nivel].escalaMinima, this.quadro);
    this.ajustarTamanho();
  }

  /** Já está com o mínimo de pixels deste nível? */
  get noLimite(): boolean {
    return this.resolucao.noMinimo;
  }

  /** A resolução adaptável já precisou baixar? */
  get baixou(): boolean {
    return this.resolucao.escala < 1;
  }

  /** Depois de trocar de nível no meio do jogo: a imagem fica parada até os shaders novos ficarem prontos. */
  async prepararSemTravar(): Promise<void> {
    await this.aquecer(undefined, false).catch(() => undefined);
  }

  /**
   * Manda os shaders e as texturas para a placa de vídeo aos poucos, esperando ela terminar cada lote. Tudo de uma vez
   * prende a placa por segundos em alguns celulares, e o sistema a derruba.
   * `desenhar`: também usa cada material uma vez, com a tela coberta; sem isso, a primeira imagem do jogo ainda travaria.
   */
  async aquecer(aoAvancar: (fracao: number) => void = () => undefined, desenhar = true): Promise<void> {
    const r = this.renderizador;
    const gl = r.getContext() as WebGL2RenderingContext;
    const todos: Mesh[] = [];
    // Um representante de cada combinação que o Three.js transforma em um shader diferente.
    const modelos = new Map<string, Mesh>();
    this.cena.traverse((o) => {
      const m = o as Mesh;
      if (!m.material || !m.geometry) return;
      todos.push(m);
      const i = m as Partial<InstancedMesh>;
      const materiais = (Array.isArray(m.material) ? m.material : [m.material]).map((x) => x.uuid).join();
      const chave = [materiais, i.isInstancedMesh, !!i.instanceColor, !!i.morphTexture, m.castShadow, m.receiveShadow,
        Object.keys(m.geometry.attributes).join(), m.geometry.morphAttributes['position']?.length].join(' ');
      // Prefere um que esteja à vista: só ele pode ser desenhado.
      if (!modelos.has(chave) || (m.visible && !modelos.get(chave)!.visible)) modelos.set(chave, m);
    });
    const lista = [...modelos.values()];
    const camadas = todos.map((m) => m.layers.mask);
    // O Three.js só quer percorrer o objeto: este entrega um lote no lugar de filhos.
    const lote = new Object3D();
    let agora: Mesh[] = [];
    lote.traverse = (f) => agora.forEach(f);
    lote.traverseVisible = () => undefined;
    // Com o brilho ligado, a cena é desenhada em uma imagem à parte, e os shaders são outros.
    const alvo = this.compositor?.readBuffer ?? null;
    this.preparando = true;
    try {
      for (let k = 0; k < lista.length; k += VIDEO.lote) {
        agora = lista.slice(k, k + VIDEO.lote);
        r.setRenderTarget(alvo);
        const prontos = r.compileAsync(lote, this.camera, this.cena);
        r.setRenderTarget(null);
        await esperarPlaca(gl);
        await prontos;
        if (desenhar) {
          for (const m of todos) m.layers.mask = 0;
          const corte = agora.map((m) => m.frustumCulled);
          for (const m of agora) {
            m.layers.mask = 1;
            m.frustumCulled = false;
          }
          r.setRenderTarget(alvo);
          r.render(this.cena, this.camera);
          r.setRenderTarget(null);
          agora.forEach((m, i) => (m.frustumCulled = corte[i]!));
          await esperarPlaca(gl);
        }
        aoAvancar(Math.min(1, (k + VIDEO.lote) / lista.length));
      }
    } finally {
      todos.forEach((m, i) => (m.layers.mask = camadas[i]!));
      // As sombras ficaram só com o último lote.
      this.feitas = [];
      this.preparando = false;
    }
  }

  /** O navegador devolveu a placa de vídeo: refaz o que só existia nela. O resto o Three.js manda de novo sozinho. */
  async recuperarVideo(aoAvancar?: (fracao: number) => void): Promise<void> {
    this.ceu.refazer();
    this.montarSombras();
    this.montarBrilho();
    this.ajustarTamanho();
    await this.aquecer(aoAvancar);
  }

  /** Até onde vale desenhar as coisas do mundo (m); só a qualidade de celular tem limite. */
  get alcance(): number {
    return leve() ? Math.ceil(this.neblina.far / 5) * 5 : Infinity;
  }

  desenhar(foco: Ponto): void {
    if (this.preparando) return;
    this.camera.updateMatrixWorld();
    guardarVista(this.camera, this.alcance);
    this.ceu.malha.position.copy(this.camera.position);
    if (this.cascatas) {
      this.cameraSombra.matrixWorld.copy(this.camera.matrixWorld);
      this.cascatas.update();
      this.revezarCascatas(this.cascatas);
    } else {
      // O sol acompanha o personagem de metro em metro, para a sombra não tremer.
      this.sol.target.position.set(Math.round(foco.x), Math.round(foco.y), Math.round(foco.z));
      this.sol.position.copy(this.sol.target.position).addScaledVector(this.direcao, 70);
    }
    this.renderizador.info.reset();
    if (this.compositor) this.compositor.render();
    else this.renderizador.render(this.cena, this.camera);
  }

  /** As sombras de longe mudam pouco de um quadro para o outro: cada uma é refeita de vez em quando, em quadros diferentes. */
  private revezarCascatas(csm: CSM): void {
    this.contagem++;
    const { position, quaternion } = this.camera;
    csm.lights.forEach(({ shadow }, i) => {
      const cada = SOMBRA.intervalos[i] ?? 1;
      const antes = this.feitas[i];
      const refazer = !antes || this.contagem - antes.quadro >= cada * 2 || (this.contagem + (i >> 1)) % cada === 0 ||
        antes.posicao.distanceTo(position) > SOMBRA.andarMaximo || antes.giro.angleTo(quaternion) > SOMBRA.giroMaximo;
      shadow.autoUpdate = false;
      shadow.needsUpdate = refazer;
      if (!refazer) return;
      if (antes) {
        antes.quadro = this.contagem;
        antes.posicao.copy(position);
        antes.giro.copy(quaternion);
      } else this.feitas[i] = { quadro: this.contagem, posicao: position.clone(), giro: quaternion.clone() };
    });
  }

  private readonly esquecer = (e: { target: Material }): void => {
    e.target.removeEventListener('dispose', this.esquecer);
    this.materiais.delete(e.target);
    this.cascatas?.shaders.delete(e.target);
  };

  private ligarNasCascatas(m: Material): void {
    if (!this.cascatas) return;
    this.cascatas.setupMaterial(m);
    // O CSM troca `onBeforeCompile`; quem tem um próprio na classe (a paleta) precisa dos dois.
    const daClasse = (Object.getPrototypeOf(m) as Material).onBeforeCompile;
    const doCsm = m.onBeforeCompile;
    m.onBeforeCompile = (shader, renderizador) => {
      daClasse.call(m, shader, renderizador);
      doCsm.call(m, shader, renderizador);
    };
    // Força um shader novo a cada montagem. Sem isto, trocar para um nível com o mesmo número de
    // cascatas reaproveitaria o shader antigo, já sem os valores que o CSM apagou, e o desenho pararia.
    m.defines = { ...m.defines, CSM_MONTAGEM: this.montagem };
    m.needsUpdate = true;
  }

  private montarSombras(): void {
    const q = QUALIDADE[this.nivel];
    if (this.cascatas) {
      this.cascatas.remove();
      this.cascatas.dispose();
      for (const m of this.materiais) delete m.defines?.['CSM_MONTAGEM'];
      for (const luz of this.cascatas.lights) luz.dispose();
      this.cascatas = null;
    }
    // Apaga o mapa antigo: o tamanho pode ter mudado.
    this.sol.shadow.map?.dispose();
    this.sol.shadow.map = null;

    if (q.cascatas.length === 0) {
      const s = this.sol.shadow;
      s.mapSize.set(q.resolucaoSombra, q.resolucaoSombra);
      s.camera.left = s.camera.bottom = -q.alcanceSombra;
      s.camera.right = s.camera.top = q.alcanceSombra;
      s.camera.updateProjectionMatrix();
      s.bias = -SOMBRA.folga / (s.camera.far - s.camera.near);
      s.normalBias = ((q.alcanceSombra * 2) / q.resolucaoSombra) * SOMBRA.folgaPixels;
      this.cena.add(this.sol, this.sol.target);
      return;
    }

    this.cena.remove(this.sol, this.sol.target);
    const alcance = q.cascatas[q.cascatas.length - 1] ?? 1;
    this.ajustarCameraSombra();
    const csm = new CSM({
      camera: this.cameraSombra,
      parent: this.cena,
      cascades: q.cascatas.length,
      maxFar: alcance,
      mode: 'custom',
      customSplitsCallback: (_quantas, _perto, _longe, cortes) => {
        for (const fim of q.cascatas) cortes.push(fim / alcance);
      },
      shadowMapSize: q.resolucaoSombra,
      lightDirection: this.direcao.clone().negate(),
      lightIntensity: V.intensidadeSol,
      lightNear: 1,
      lightFar: SOMBRA.profundidade,
      lightMargin: SOMBRA.margem,
    });
    csm.fade = true; // emenda suave entre uma cascata e outra
    for (const luz of csm.lights) luz.color.set(V.corSol);
    this.cascatas = csm;
    this.feitas = [];
    this.montagem++;
    this.ajustarCascatas();
    for (const m of this.materiais) this.ligarNasCascatas(m);
  }

  /** Campo de visão escolhido nas opções: as sombras precisam cobrir a tela toda. */
  mudarVisao(graus: number): void {
    if (graus === this.visao) return;
    this.visao = graus;
    this.camera.fov = graus;
    this.camera.updateProjectionMatrix();
    this.ajustarCascatas();
  }

  private ajustarCameraSombra(): void {
    const c = this.cameraSombra;
    c.fov = this.visao + CAMERA_MOTO.visaoMaxima;
    c.aspect = this.camera.aspect;
    c.near = 0.1;
    c.far = ALCANCE_VISAO;
    c.updateProjectionMatrix();
  }

  /** Recalcula o tamanho das cascatas, e a folga de cada uma conforme o tamanho do pixel dela. */
  private ajustarCascatas(): void {
    if (!this.cascatas) return;
    this.feitas = [];
    this.ajustarCameraSombra();
    this.cascatas.updateFrustums();
    for (const luz of this.cascatas.lights) {
      const c = luz.shadow.camera;
      luz.shadow.bias = -SOMBRA.folga / (c.far - c.near);
      luz.shadow.normalBias = ((c.right - c.left) / luz.shadow.mapSize.x) * SOMBRA.folgaPixels;
    }
  }

  private montarBrilho(): void {
    const q = QUALIDADE[this.nivel];
    if (this.compositor) {
      for (const p of this.compositor.passes) p.dispose();
      this.compositor.dispose();
      this.compositor = null;
    }
    if (!q.bloom) return;
    const alvo = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: q.amostras });
    if (q.contato) alvo.depthTexture = new DepthTexture(1, 1, UnsignedIntType);
    this.compositor = new EffectComposer(this.renderizador, alvo);
    this.compositor.addPass(new RenderPass(this.cena, this.camera));
    if (q.contato) this.compositor.addPass(new SombraDeContato(this.camera));
    this.compositor.addPass(new UnrealBloomPass(new Vector2(1, 1), BRILHO.forca, BRILHO.raio, BRILHO.limiar));
    this.compositor.addPass(new OutputPass());
  }

  private ajustarTamanho(): void {
    const { densidadeMaxima, pixelsMaximos } = QUALIDADE[this.nivel];
    const cheia = Math.min(devicePixelRatio, densidadeMaxima, Math.sqrt(pixelsMaximos / Math.max(1, innerWidth * innerHeight)));
    const densidade = cheia * this.resolucao.escala;
    this.renderizador.setPixelRatio(densidade);
    this.renderizador.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / Math.max(1, innerHeight);
    this.camera.updateProjectionMatrix();
    this.compositor?.setPixelRatio(densidade);
    this.compositor?.setSize(innerWidth, innerHeight);
    this.ajustarCascatas();
  }
}
