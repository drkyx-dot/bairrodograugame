import { CAMERA, GRAU, LOOP, MOTO_DA_POLICIA, MOTO_DA_RUA, MOTOR_CARRO } from './config/ajustes';
import { DESAFIOS, ESCAPES, GRAVAR_A_CADA, VISUAL_POLICIA } from './config/economia';
import { ehToque } from './core/aparelho';
import { Audio } from './core/audio';
import { Entrada } from './core/entrada';
import { CIDADE } from './config/cidade';
import { CASA } from './config/locais';
import { LOCAIS_VISUAL } from './config/locais-visual';
import { PERSONAGENS } from './config/missoes';
import { CORES_MAPA } from './config/mapa';
import RAPIER from '@dimforge/rapier3d-compat';
import { criarMundoFisico, SO_CENARIO } from './core/fisica';
import { guardarParaOffline, repararERecarregar, usarVersaoPendente } from './core/instalacao';
import { emFatias } from './core/preparo';
import { adiantarGente } from './gameplay/adiantar';
import { iniciarLoop, PassoFixo, respirar } from './core/loop';
import { carregarModelo } from './core/modelos';
import {
  guardarAjustes, guardarInstalarVisto, guardarQualidade, guardarQualidadeAutomatica, guardarRitmo, guardarTeclas, guardarTutorialVisto,
  escolheuQualidade, lerAjustes, lerQualidade, lerQualidadeAutomatica, lerRitmo, lerTeclas, instalarVisto, tutorialVisto,
} from './core/preferencias';
import { explicarFalha, temWebGL2, VIDEO_PERDIDO } from './core/requisitos';
import { gravarProgresso, lerProgresso, progressoInicial, type Progresso } from './core/save';
import { conviteAntesDeJogar, TelaCheia } from './core/tela-cheia';
import { abrirVideo, podeRecarregar, recargasDoVideo, SemVideo, videoFirme } from './core/video';
import { tecla, usarNomesDoToque, usarTeclas } from './core/teclas';
import { vibraDaBatida, vibrar } from './core/toque';
import { OPCOES_CLIMA, OPCOES_HORA } from './config/clima';
import { FPS_DO_RITMO, OPCOES_RITMO, VIDEO, type NivelQualidade } from './config/qualidade';
import { BOTOES_MENU } from './config/controles';
import type { Ajustes } from './config/opcoes';
import { VIBRA } from './config/toque';
import { Carreira } from './gameplay/carreira';
import { PEDESTRES, REACAO } from './config/pedestres';
import { misturar } from './core/matematica';
import { Clima, quantoNoite } from './gameplay/clima';
import { Corridas } from './gameplay/corridas';
import { EfeitosDoJogo } from './gameplay/efeitos';
import { Elenco } from './gameplay/elenco';
import { Entregas } from './gameplay/entregas';
import { Gps } from './gameplay/gps';
import { comprarCasa, escolherMoto, fichaCompleta, morar, motoDaLoja, visualDa } from './gameplay/garagem';
import { GaragemVisivel } from './gameplay/garagem-visivel';
import { DANCAR } from './config/dancas';
import { moradiaDe, type IdMoradia } from './config/moradias';
import { aparenciaDe } from './gameplay/guarda-roupa';
import { Missoes, premiar } from './gameplay/missoes';
import { Sessao } from './gameplay/sessao';
import { Tutorial } from './gameplay/tutorial';
import { FORMA_POLICIA, formaDaRua, FORMAS, medidasDa } from './config/motos';
import { motorDaRua, Vida } from './gameplay/vida';
import { CameraTerceiraPessoa } from './player/camera';
import { ModeloPersonagem, qualidadeDasPessoas } from './player/modelo';
import { Personagem } from './player/personagem';
import { BoletimUI } from './ui/boletim';
import { CelularUI } from './ui/celular';
import { DancasUI } from './ui/dancas';
import { DialogoUI } from './ui/dialogo';
import { GpsUI } from './ui/gps';
import { GuardaRoupaUI, SonoUI } from './ui/guarda-roupa';
import { GirarUI } from './ui/girar';
import { Interface } from './ui/interface';
import { Mapa } from './ui/mapa';
import { ApagadoUI } from './ui/apagado';
import { PresoUI } from './ui/preso';
import { Favor } from './gameplay/morro';
import { MORRO } from './config/morro';
import { portaDoHospital } from './world/morro-vivo';
import { SmsUI } from './ui/sms';
import { Prova } from './gameplay/prova';
import { listarRadares } from './gameplay/radares';
import { ConesDaProva } from './world/autoescola-visual';
import { RadaresVisual } from './world/radares-visual';
import { OficinaUI } from './ui/oficina';
import { criarAjustes, criarEscolha, criarOpcoes, marcar } from './ui/opcoes';
import { PainelJogo } from './ui/painel';
import { TelaTeclas } from './ui/teclas';
import { TelefoneUI } from './ui/telefone';
import { ToqueUI } from './ui/toque';
import { TutorialUI } from './ui/tutorial';
import { Cambio } from './vehicles/cambio';
import { passosDosCarros } from './vehicles/desenho-carros';
import { passosDasMotos } from './vehicles/desenho-motos';
import { ModeloMoto } from './vehicles/modelo-moto';
import { Moto } from './vehicles/moto';
import { Cenario, LUZ_DO_DIA } from './world/cenario';
import { qualidadeDoChao } from './world/chao-material';
import { qualidadeDasFachadas } from './world/fachada-material';
import { HELICOPTERO } from './config/helicoptero';
import { CAMPOS } from './config/cidade';
import { NOMES_LUGARES } from './config/mapa';
import { Baile } from './gameplay/baile';
import { DestravarUI } from './ui/destravar';
import { MarcasDeRoubo } from './world/marca-roubo';
import { Chuva } from './world/chuva';
import { TelaInicio } from './world/tela-inicio';
import { TelaSelecao } from './world/tela-selecao';
import { SelecaoUI } from './ui/selecao';
import { trocarPersonagem } from './gameplay/guarda-roupa';
import { NivelAutomatico } from './world/nivel-automatico';
import { acordarEm, dentroDoLocal, doLocal, motoEm, type Lar } from './world/cidade-dados';
import { MarcadorLocal } from './world/locais';
import { criarBairro, criarPista } from './world/lugares';
import { MarcasDePneu, Particulas } from './world/particulas';
import { Passaros } from './world/passaros';
import { pisoEm } from './world/piso';
import { Soltos } from './world/soltos';

type Estado = 'menu' | 'jogando' | 'pausado';

async function iniciar(ui: Interface, raizInterface: HTMLElement, tela: HTMLCanvasElement): Promise<void> {
  // Placa de vídeo perdida: durante o carregamento, a página se recarrega; com o jogo aberto, ele espera por ela (mais abaixo).
  let semVideo = false;
  let aoPerderVideo = (): void => recomecarPeloVideo(ui);
  tela.addEventListener('webglcontextlost', () => {
    semVideo = true;
    aoPerderVideo();
  });
  // Antes de tudo, com a memória do aparelho ainda livre.
  const quedas = recargasDoVideo();
  const insistir = quedas > 0 ? VIDEO.insistir.depoisDeCair : ehToque() ? VIDEO.insistir.celular : 0;
  let esperandoVideo = false;
  const video = abrirVideo(tela, undefined, insistir, () => (esperandoVideo = true));
  video.catch(() => undefined); // a falha é tratada no await, mais abaixo
  const painel = new PainelJogo(raizInterface);
  const audio = new Audio();
  ui.carregar(0.1, 'Carregando as letras');
  // O que vem da rede começa junto; enquanto a física baixa e compila, o bairro já é montado.
  const fisica = criarMundoFisico();
  fisica.catch(() => undefined); // a falha é tratada no await, mais abaixo
  let telaInicio: TelaInicio | null = null;
  let telaSelecao: TelaSelecao | null = null;
  const imagemDoInicio = TelaInicio.carregar();
  const moto3D = carregarModelo('moto', (f) => ui.carregar(0.15 + f * 0.1, 'Carregando a moto'));
  await respirar();
  // Com ?pista no endereço, abre a pista de testes das fases 1 e 2.
  const lugar = new URLSearchParams(location.search).has('pista') ? criarPista() : criarBairro();
  // As placas são desenhadas com esta fonte, então ela precisa estar pronta antes. Sem ela, vale a do sistema.
  await document.fonts.load('64px "Lilita One"').catch(() => undefined);
  const modeloExterno = await moto3D;

  ui.carregar(0.25, 'Montando o bairro');
  const avisoDoVideo = setInterval(() => {
    if (esperandoVideo) ui.carregar(0.25, 'O aparelho ainda não liberou o vídeo. Tentando de novo, não feche');
  }, 500);
  await video.finally(() => clearInterval(avisoDoVideo));
  // Já caiu ao abrir: desta vez, com os gráficos mais leves, seja qual for a escolha guardada.
  const aliviado = quedas > 0;
  const cenario = new Cenario(tela, aliviado ? 'celular' : lerQualidade());
  await respirar();
  qualidadeDoChao(cenario.qualidade);
  qualidadeDasFachadas(cenario.qualidade);
  qualidadeDasPessoas(cenario.qualidade);
  const salvo = lerProgresso();
  const locais = lugar.planta?.quadras.flatMap((q) => q.locais) ?? [];
  /** A casa em que ele mora; na pista de testes, nenhuma. */
  const larDe = (p: Progresso): Lar | null => locais.find((l) => l.lar?.id === p.casa)?.lar ?? null;
  const larAoAbrir = larDe(salvo);
  const acorda = larAoAbrir ? acordarEm(larAoAbrir) : lugar.inicio;
  await lugar.montar(cenario, (f) => ui.carregar(0.25 + f * 0.53, 'Montando o bairro'), acorda);
  ui.carregar(0.78, 'Carregando a física');
  const mundo = await fisica;
  const casasDePerto = lugar.criarColisores(mundo);
  ui.carregar(0.8, 'Preparando a rua');
  await respirar();
  if (lugar.planta) {
    const passos = [...passosDosCarros(), ...passosDasMotos()];
    for (const [i, passoDaRua] of passos.entries()) {
      passoDaRua();
      ui.carregar(0.8 + (0.1 * (i + 1)) / passos.length, 'Preparando a rua');
      await respirar();
    }
  }
  const clima = new Clima(Math.random);
  const PARA_CIMA = { x: 0, y: 1, z: 0 };
  const PARA_BAIXO = { x: 0, y: -1, z: 0 };
  const chuva = new Chuva((x, z) => {
    const y = cenario.camera.position.y + 14;
    const bate = mundo.castRay(new RAPIER.Ray({ x, y, z }, PARA_BAIXO), 60, true, undefined, SO_CENARIO);
    return bate ? y - bate.timeOfImpact : null;
  });
  cenario.cena.add(chuva.malha);
  const particulas = new Particulas(cenario.qualidade);
  const marcas = new MarcasDePneu();
  cenario.cena.add(marcas.malha, particulas.malha);
  const gps = new Gps();
  const gpsUI = new GpsUI(raizInterface);
  const mapa = lugar.planta ? new Mapa(raizInterface, lugar.planta, gps) : null;
  const personagem = new Personagem(mundo, acorda);
  const avisar = (texto: string): void => painel.avisar(texto);
  const carreira = new Carreira(salvo, avisar);
  clima.hora = carreira.progresso.acordou;
  const modelo = new ModeloPersonagem(aparenciaDe(carreira.progresso.roupas.vestindo, carreira.progresso.roupas.quem));
  const minhaMoto = (p: Progresso) => {
    const guardada = p.garagem[p.moto]!;
    return { ficha: fichaCompleta(p.moto, guardada), modelo: new ModeloMoto(visualDa(p.moto, guardada), modeloExterno) };
  };
  const { ficha, modelo: modeloMoto } = minhaMoto(carreira.progresso);
  const moto = new Moto(mundo, larAoAbrir ? motoEm(larAoAbrir) : lugar.inicioMoto, ficha);
  cenario.cena.add(modelo.raiz, modeloMoto.raiz);
  // No menu, a câmera começa vendo o personagem de frente.
  const camera = new CameraTerceiraPessoa(cenario.camera, mundo, personagem.colisor, acorda.angulo + Math.PI * 0.85);
  const entregas = lugar.planta ? new Entregas(lugar.planta, acorda, Math.random) : null;
  const marcadorEntrega = new MarcadorLocal(CORES_MAPA.destino);
  marcadorEntrega.grupo.scale.set(2, 4, 2);
  if (entregas) cenario.cena.add(marcadorEntrega.grupo);
  const vida = lugar.planta
    ? new Vida({
        mundo, cena: cenario.cena, planta: lugar.planta, audio, avisar,
        prepararMateriais: (o) => cenario.prepararMateriais(o), qualidade: () => cenario.qualidade,
        noite: () => quantoNoite(clima.hora), camera: cenario.camera, carreira,
        movimento: () => misturar(1, PEDESTRES.noite, quantoNoite(clima.hora)) * misturar(1, PEDESTRES.chuva, clima.chuva),
      })
    : null;
  await respirar();
  vida?.preencher(acorda.x, acorda.z);
  if (vida) await emFatias(adiantarGente(), vida.bonde?.gente.preparando() ?? []);
  const baile = vida && new Baile({
    mundo, cena: cenario.cena, prepararMateriais: (o) => cenario.prepararMateriais(o), altura: (x, z) => vida.alturaChao(x, z), sorteio: Math.random, avisar,
    empurrar: (p, raio) => vida.solidos.empurrar(p, raio),
    campos: CAMPOS.map(([i, j]) => ({ x: (i + 0.5) * CIDADE.passo, z: (j + 0.5) * CIDADE.passo, nome: NOMES_LUGARES[`${i},${j}`] ?? 'campinho' })),
  });
  const marcasDeRoubo = new MarcasDeRoubo();
  cenario.cena.add(marcasDeRoubo.grupo);
  const soltos = new Soltos({
    mundo, cena: cenario.cena, coisas: lugar.coisas, colisores: casasDePerto, solidos: vida?.solidos ?? null, particulas,
  });
  const passaros = lugar.planta ? new Passaros(lugar.planta, (chave) => !soltos.caidas.has(chave)) : null;
  if (passaros) cenario.cena.add(passaros.malha);
  soltos.aoEstrondo = (onde, forca) => passaros?.assustar(onde.x, onde.z, forca);
  const missoes = lugar.planta && vida
    ? new Missoes(lugar.planta, (x, z) => !vida.solidos.empurrar({ x, z }, 0.6), () => carreira.progresso.missoes)
    : null;
  const corridas = lugar.planta && vida
    ? new Corridas(lugar.planta, Math.random, (x, z) => !vida.solidos.empurrar({ x, z }, 0.6))
    : null;
  const prova = lugar.planta ? new Prova(lugar.planta.quadras.find((q) => q.tipo === 'autoescola')!) : null;
  const cones = prova && new ConesDaProva(prova);
  if (cones) cenario.cena.add(cones.malha);
  const radares = vida && new RadaresVisual(listarRadares(), (x, z) => vida.alturaChao(x, z), mundo);
  if (radares) cenario.cena.add(radares.grupo);
  const elenco = new Elenco(cenario.cena, (x, z) => vida?.alturaChao(x, z) ?? 0, (o) => cenario.prepararMateriais(o));
  carreira.aoContar = (o, valor) => missoes?.receber(o, valor);
  const qg = locais.find((l) => l.tipo === 'qg');
  // Onde ele mora, os marcadores ficam na cama e no guarda-roupa; nas outras casas, na placa.
  const marcadores = locais.flatMap((local) => {
    const criar = (ponto: { x: number; z: number }, cor: string, mostra: () => boolean, pequeno = false) => {
      const marcador = new MarcadorLocal(cor);
      if (pequeno) marcador.grupo.scale.setScalar(CASA.marcador);
      cenario.cena.add(marcador.grupo);
      return { marcador, mostra, ponto: { x: ponto.x, z: ponto.z, y: CIDADE.calcada } };
    };
    const { lar } = local;
    if (!lar) return [criar(local.ponto, CORES_MAPA[local.tipo], () => true)];
    const mora = (): boolean => carreira.progresso.casa === lar.id;
    return [...(local.usos ?? []).map((uso) => criar(uso, CORES_MAPA.casa, mora, true)), criar(local.ponto, CORES_MAPA.morada, () => !mora(), true)];
  });
  const garagem = lugar.planta ? new GaragemVisivel(mundo, cenario.cena) : null;
  mapa?.morar(carreira.progresso.casa);
  const telefone = new TelefoneUI(raizInterface);
  telefone.aoSoar = (som) => {
    audio.efeitos?.[som]();
    // Os cliques da ligação já deixam a música da vitória pronta.
    if (som === 'clique') audio.vitoria?.preparar();
  };
  telefone.aoComemorar = (sim) => (sim ? audio.vitoria?.tocar() : audio.vitoria?.parar());
  await respirar();
  const bonde = vida?.bonde ?? null;
  const favor = lugar.planta && bonde ? new Favor(lugar.planta, Math.random) : null;
  const sessao = new Sessao({
    favor, hospital: lugar.planta ? portaDoHospital(lugar.planta.fora) : null,
    mundo, casasDePerto, cena: cenario.cena, personagem, moto, modeloPersonagem: modelo, modeloMoto, camera, audio,
    avisar, vida, soltos, locais, garagem, entregas, corridas, missoes, carreira, prova, hora: () => clima.relogio,
    criarMoto: (pose, cor, policial) => {
      const ficha = {
        ...(policial ? MOTO_DA_POLICIA : MOTO_DA_RUA), motor: motorDaRua(cor, policial),
        medidas: medidasDa(FORMAS[policial ? FORMA_POLICIA : formaDaRua(cor)]),
      };
      const nova = { moto: new Moto(mundo, pose, ficha), modelo: new ModeloMoto(policial ? VISUAL_POLICIA : cor, null) };
      cenario.cena.add(nova.modelo.raiz);
      return nova;
    },
    ...(lugar.resgate ? { lugarDeResgate: lugar.resgate } : {}),
  });
  await cenario.aquecer((f) => ui.carregar(0.9 + f * 0.1, 'Ligando os gráficos'));

  const entrada = new Entrada(tela);
  const passoFixo = new PassoFixo();

  const teclas = lerTeclas();
  usarTeclas(teclas);
  entrada.trocarMapa(teclas);
  new TelaTeclas(raizInterface.querySelector('#teclas')!, teclas, (mapaNovo) => {
    usarTeclas(mapaNovo);
    entrada.trocarMapa(mapaNovo);
    guardarTeclas(mapaNovo);
  });
  const ajustes = lerAjustes();
  const toqueUI = new ToqueUI(raizInterface, entrada.toque);
  const vibrarNoToque = (ms: number): void => {
    if (entrada.peloToque && ajustes.toqueVibra === 1) vibrar(ms);
  };
  entrada.toque.aoTocar = () => vibrarNoToque(VIBRA.botao);
  entrada.aoTrocarFonte = (toque) => {
    document.documentElement.classList.toggle('toque', toque);
    usarNomesDoToque(toque);
  };
  entrada.usarToque(ehToque());
  const aplicarAjustes = (a: Ajustes): void => {
    audio.ajustarVolumes(a);
    entrada.sensibilidade = a.sensibilidade;
    entrada.inverterY = a.inverterY === 1;
    entrada.toque.sensibilidade = a.toqueCamera;
    toqueUI.ajustar(a.toqueTamanho, a.toqueTransparencia, a.toqueCanhoto === 1);
    camera.visao = a.visao;
    camera.forcaTremor = a.tremor;
    cenario.mudarVisao(a.visao);
  };
  aplicarAjustes(ajustes);
  const soltarAjuste = (): void => {
    guardarAjustes(ajustes);
    audio.clique();
  };
  const usarQualidade = (nivel: NivelQualidade): void => {
    cenario.aplicarQualidade(nivel);
    qualidadeDoChao(nivel);
    qualidadeDasFachadas(nivel);
    qualidadeDasPessoas(nivel);
    particulas.definirQualidade(nivel);
  };
  /** Só em celular e tablet, e só enquanto ninguém escolheu a qualidade nas opções. */
  const automatica = lerQualidadeAutomatica();
  let automatico = !aliviado && ehToque() && !escolheuQualidade() ? new NivelAutomatico(automatica.nivel, automatica.decidido) : null;
  /** Nível pedido pela medição, à espera de um momento em que a troca não atrapalhe. */
  let nivelPedido: NivelQualidade | null = null;
  const trocarSozinho = (nivel: NivelQualidade): void => {
    nivelPedido = null;
    if (!automatico) return;
    usarQualidade(nivel);
    void cenario.prepararSemTravar();
    marcar(nivel);
    guardarQualidadeAutomatica(automatico);
    avisar('Gráficos ajustados para este aparelho');
  };
  let ritmo = lerRitmo();
  if (ehToque()) cenario.definirFps(FPS_DO_RITMO[ritmo]);
  raizInterface.querySelector('#opcoes')!.append(
    criarOpcoes((nivel) => {
      // Escolha da pessoa: dali em diante, nada a troca sozinho.
      automatico = null;
      usarQualidade(nivel);
      guardarQualidade(nivel);
    }, cenario.qualidade),
    ...(ehToque()
      ? [criarEscolha('Quadros por segundo', OPCOES_RITMO, ritmo, (r) => {
          ritmo = r;
          guardarRitmo(r);
          cenario.definirFps(FPS_DO_RITMO[r]);
        })]
      : []),
    criarEscolha('Hora do dia', OPCOES_HORA, clima.opcaoHora, (o) => clima.escolherHora(o)),
    criarEscolha('Tempo', OPCOES_CLIMA, clima.opcaoClima, (o) => (clima.opcaoClima = o)),
    criarAjustes('Som', ajustes, aplicarAjustes, soltarAjuste),
    criarAjustes('Toque', ajustes, aplicarAjustes, (nome) => {
      soltarAjuste();
      if (nome === 'toqueVibra') vibrarNoToque(VIBRA.batidaMin);
    }),
    criarAjustes('Câmera', ajustes, aplicarAjustes, soltarAjuste),
  );
  const efeitos = new EfeitosDoJogo(particulas, marcas, () => audio.efeitos, (x, z) => pisoEm(lugar.planta, x, z));
  sessao.aoBater = (onde, forca) => {
    efeitos.bater(onde, forca);
    vibrarNoToque(vibraDaBatida(forca));
    passaros?.assustar(onde.x, onde.z, forca);
  };
  const tutorial = new Tutorial();
  const tutorialUI = new TutorialUI(raizInterface, () => entrada.apertar('pular'));
  tutorial.aoCumprir = () => audio.efeitos?.conquista();
  tutorial.aoTerminar = (pulou) => {
    guardarTutorialVisto();
    avisar(pulou ? 'Tutorial encerrado. Ele fica no menu de pausa' : 'Você já sabe o básico. O bairro é seu!');
  };
  let estado: Estado = 'menu';

  const jogar = (): void => {
    if (estado === 'menu') {
      telaInicio?.descartar();
      telaInicio = null;
      telaSelecao?.descartar();
      telaSelecao = null;
      camera.angulo = personagem.posicao.angulo;
      camera.inclinacao = CAMERA.inclinacaoInicial;
      // Na primeira vez, o tutorial começa sozinho.
      if (!tutorial.ativo && !tutorialVisto() && carreira.progresso.estatisticas.grauTempo === 0) tutorial.comecar();
    }
    estado = 'jogando';
    entrada.limpar();
    entrada.ativa = true;
    ui.mostrar(null);
    painel.visivel(true);
    mapa?.visivel(true);
    audio.acordar();
    if (!mouseSolto()) entrada.travarMouse();
  };
  const pausar = (): void => {
    if (estado !== 'jogando') return;
    estado = 'pausado';
    mapa?.fechar();
    entrada.limpar();
    entrada.ativa = false;
    entrada.soltarMouse();
    audio.pausar();
    gravar();
    listarDesafios();
    ui.nomearTutorial(tutorial.ativo);
    ui.mostrar('pausa');
  };
  const telaCheia = new TelaCheia();
  const aparelhoDeToque = ehToque();
  /** O que começar depois da resposta ao convite: o jogo ou o tutorial. */
  let depoisDoConvite = jogar;
  /** No celular, antes da primeira vez, oferece a tela cheia. */
  const comecar = (acao: () => void): void => {
    const convite = estado === 'menu' ? conviteAntesDeJogar(telaCheia.situacao, aparelhoDeToque, instalarVisto()) : null;
    if (!convite) {
      acao();
      return;
    }
    if (convite === 'instalar') guardarInstalarVisto();
    depoisDoConvite = acao;
    ui.abrirDaqui(convite);
  };
  ui.aoResponderConvite = (cheia) => {
    if (cheia) void telaCheia.entrar();
    const acao = depoisDoConvite;
    depoisDoConvite = jogar;
    acao();
  };
  ui.aoTelaCheia = () => {
    if (telaCheia.situacao === 'nao-tem') ui.abrirDaqui('instalar');
    else telaCheia.alternar();
  };
  telaCheia.aoMudar = (cheia) => {
    ui.nomearTelaCheia(telaCheia.situacao);
    // No computador, sair da tela cheia é o Esc, que também pausa. No celular o jogo segue, e um botão deixa voltar.
    if (!cheia && !aparelhoDeToque && !mouseSolto()) pausar();
  };
  ui.nomearTelaCheia(telaCheia.situacao);
  ui.aoJogar = () => comecar(jogar);
  ui.aoClicar = () => audio.clique();
  ui.aoTutorial = () => comecar(() => {
    if (estado === 'pausado' && tutorial.ativo) tutorial.encerrar();
    else tutorial.comecar();
    jogar();
  });
  ui.aoTrocarSom = () => audio.alternar();
  // O telefone usa o mouse solto: soltar por causa dele não é pausa.
  entrada.aoSoltarMouse = () => {
    if (!mouseSolto()) pausar();
  };
  const oficina = new OficinaUI(raizInterface, carreira, (p) => {
    const nova = minhaMoto(p);
    sessao.trocarMoto(nova.ficha, nova.modelo, p.garagem[p.moto]?.dano);
  });
  /** Telas que param o jogo e usam o mouse solto. */
  const janelaDeMouse = (): boolean => dancas.aberta || telefone.aberto || oficina.aberta || boletim.aberto || celular?.aberto === true || mapa?.aberto === true || armario.aberto;
  const mouseSolto = (): boolean => janelaDeMouse() || girar.aberto;
  const janelaAberta = (): boolean => mouseSolto() || dialogo.aberto || sono.dormindo || destravar.aberto;
  const sono = new SonoUI(raizInterface);
  const armario = new GuardaRoupaUI(raizInterface, carreira, (roupa, comCapacete) => {
    modelo.vestir(roupa);
    modelo.usarCapacete(comCapacete);
  });
  const selecao = new SelecaoUI(raizInterface);
  /** Veste no personagem do jogo o que está no save: corpo, rosto e roupa de quem foi escolhido. */
  const vestirEscolhido = (): void => {
    const { vestindo, quem } = carreira.progresso.roupas;
    modelo.vestir(aparenciaDe(vestindo, quem));
    preso.chamar(quem === 'manu');
  };
  ui.aoPersonagem = () => {
    const { quem } = carreira.progresso.roupas;
    ui.mostrar(null);
    telaSelecao?.entrar(quem);
    selecao.abrir(quem);
  };
  selecao.aoDestacar = (quem) => {
    telaSelecao?.escolher(quem);
    audio.efeitos?.marcha();
  };
  selecao.aoConfirmar = (quem) => {
    telaSelecao?.confirmar();
    audio.efeitos?.conquista();
    if (!trocarPersonagem(carreira.progresso.roupas, quem)) return;
    carreira.mudou = true;
    gravar();
    vestirEscolhido();
  };
  selecao.aoSair = (roupas) => {
    if (!roupas) {
      ui.mostrar('menu');
      return;
    }
    sessao.irAoEspelho();
    armario.abrir(() => {
      gravar();
      ui.mostrar('menu');
    });
  };
  const dancas = new DancasUI(raizInterface, () => estado === 'jogando');
  sessao.batida = () => {
    const d = baile?.distancia(personagem.posicao);
    return d != null && d < DANCAR.seguirMusica ? audio.baile?.batida ?? null : null;
  };
  sessao.aoEscolherDanca = () => {
    dancas.abrir((passoEscolhido) => {
      entrada.limpar();
      if (passoEscolhido) sessao.dancar(passoEscolhido);
      if (estado === 'jogando') entrada.travarMouse();
    });
    entrada.limpar();
    entrada.soltarMouse();
  };
  sessao.aoTrocarNaGaragem = (id) => {
    const p = carreira.progresso;
    const lar = larDe(p);
    const antiga = p.moto;
    if (!lar || !escolherMoto(p, id)) return;
    carreira.mudou = true;
    garagem?.trocar(id, antiga);
    const nova = minhaMoto(p);
    sessao.trocarMoto(nova.ficha, nova.modelo, p.garagem[id]?.dano);
    const minha = sessao.motos[0]!.moto;
    if (minha.caida) minha.erguer();
    minha.colocar(motoEm(lar));
    avisar(`${motoDaLoja(id).nome} na calçada, pronta para sair`);
    gravar();
  };
  /** Comprou ou mudou de casa. */
  const mudouDeCasa = (texto: string): void => {
    carreira.mudou = true;
    mapa?.morar(carreira.progresso.casa);
    audio.efeitos?.conquista();
    avisar(texto);
    gravar();
  };
  const destravar = new DestravarUI(raizInterface, () => estado === 'jogando');
  destravar.aoSoar = (som) => audio.efeitos?.fechadura(som);
  const dialogo = new DialogoUI(raizInterface, () => estado === 'jogando');
  const celular = missoes && entregas && corridas
    ? new CelularUI(raizInterface, missoes, entregas, corridas, favor, {
        bonde: () => ({ valor: bonde?.amizade.valor ?? 0, situacao: bonde?.amizade.situacao ?? 'estranho', esquecem: bonde?.amizade.desconfianca ?? 0 }),
        pedirFavor: (sim) => {
          favor?.ligar(sim);
          avisar(sim ? `${favor?.objetivo}. Siga o marcador` : 'Favor cancelado');
        },
        mandarAgrado: () => {
          if (!bonde || carreira.dinheiro < MORRO.agrado) return;
          carreira.dinheiro -= MORRO.agrado;
          avisar(`O pessoal agradeceu a força na festa: amizade +${MORRO.ganha.agrado}`);
          bonde.amizade.ganhar(MORRO.ganha.agrado);
          gravar();
        },
        iniciarMissao: (id) => {
          entregas.ligar(false, sessao.jogador());
          missoes.iniciar(id);
        },
        desistir: () => missoes.desistir(),
        ligarEntregas: (sim) => {
          entregas.ligar(sim, sessao.jogador());
          const ganhou = sim && !carreira.progresso.bag;
          if (ganhou) {
            carreira.progresso.bag = true;
            carreira.mudou = true;
          }
          avisar(ganhou ? 'Você recebeu a bag do Já Levo! Agora siga o marcador' : sim ? 'Bag nas costas e pedido novo! Siga o marcador' : 'Entregas desligadas');
        },
        ligarCorridas: (sim) => {
          if (corridas.levando) deixarPassageiro(sessao.jogador());
          corridas.ligar(sim, sessao.jogador());
          avisar(sim ? `${corridas.passageiro.nome} chamou! Siga o marcador` : 'Você está fora do ar');
        },
        documentos: () => ({ cnh: carreira.progresso.cnh, multas: carreira.progresso.multas, dinheiro: carreira.dinheiro, taxa: carreira.taxaDaProva, mochila: carreira.progresso.mochila }),
        jogarFora: (item) => {
          carreira.tirar(item);
          avisar('Jogou fora');
        },
        pagarMultas: (qual) => {
          const pago = carreira.pagarMultas(qual);
          if (pago === null) return;
          avisar(`Multa paga: R$ ${pago.toLocaleString('pt-BR')}`);
          gravar();
        },
        irParaAutoescola: () => {
          const a = locais.find((l) => l.tipo === 'autoescola');
          if (!a) return;
          gps.marcar({ id: 'autoescola', nome: a.nome, x: a.ponto.x, z: a.ponto.z });
          avisar('Siga o GPS até a autoescola');
        },
        progresso: () => carreira.progresso,
        comprarCasa: (id) => {
          if (!comprarCasa(carreira.progresso, id)) return;
          const { nome } = moradiaDe(id);
          mudouDeCasa(carreira.progresso.casa === id ? `Casa comprada: ${nome}! Você já mora lá` : `Casa comprada: ${nome}! Venda motos para poder mudar`);
        },
        morar: (id) => {
          if (morar(carreira.progresso, id)) mudouDeCasa(`Agora você mora em: ${moradiaDe(id).nome}`);
        },
        verCasa: (id) => {
          const l = locais.find((x) => x.lar?.id === id);
          if (!l) return;
          gps.marcar({ id: `casa-${id}`, nome: l.nome, x: l.ponto.x, z: l.ponto.z });
          avisar(`Siga o GPS até: ${l.nome}`);
        },
        impedimento: () => prova?.ativa ? 'Termine a prova da CNH antes.' : ((vida?.procurado.nivel ?? 0) > 0 ? 'Despiste a polícia antes.' : null),
      })
    : null;
  const girar = new GirarUI(raizInterface, pausar);
  /** Corrida interrompida: o passageiro fica ao lado do veículo. */
  const deixarPassageiro = (p: { x: number; z: number }, quem = corridas?.passageiro): void => {
    const rua = sessao.jogador().angulo - Math.PI / 2;
    const lugar = { x: p.x + Math.sin(rua) * 1.3, z: p.z + Math.cos(rua) * 1.3 };
    vida?.solidos.empurrar(lugar, 0.4);
    if (quem) elenco.deixar({ ...lugar, roupa: quem.roupa, angulo: rua });
  };
  sessao.aoCorrida = (e) => {
    if (e.tipo === 'embarcou') elenco.tirar(e.quem.roupa);
    else if (e.tipo === 'chegou') elenco.deixar({ ...e.onde, roupa: e.quem.roupa });
    else deixarPassageiro(sessao.jogador(), e.quem);
  };
  const abrirMapa = (): void => {
    if (!mapa) return;
    mapa.abrir(() => {
      entrada.limpar();
      if (estado === 'jogando') entrada.travarMouse();
    });
    entrada.limpar();
    entrada.soltarMouse();
  };
  const abrirCelular = (casa?: IdMoradia): void => {
    if (!celular) return;
    celular.abrir(() => {
      entrada.limpar();
      if (estado === 'jogando') entrada.travarMouse();
    }, casa ? 'casas' : sms.visivel ? 'cnh' : undefined, casa);
    entrada.limpar();
    entrada.soltarMouse();
  };
  sessao.aoVerCasa = (id) => abrirCelular(id);
  if (missoes) {
    missoes.aoEvento = (e) => {
      if (e.tipo === 'objetivo') avisar(e.texto);
      else if (e.tipo === 'policia') sessao.provocarPolicia(e.estrelas);
      else if (e.tipo === 'falhou') avisar(`Missão perdida: ${e.motivo}`);
      else if (e.tipo === 'cumpriu') {
        avisar(`Missão cumprida! ${premiar(carreira, e.missao)}`);
        gravar();
      } else {
        dialogo.abrir(PERSONAGENS[e.quem], e.falas, () => {
          entrada.limpar();
          missoes.conversou();
        });
        entrada.limpar();
      }
    };
  }
  sessao.aoAbrirOficina = () => {
    sessao.exporMoto();
    oficina.abrir(() => {
      gravar();
      entrada.limpar();
      if (estado === 'jogando') entrada.travarMouse();
    });
    entrada.limpar();
    entrada.soltarMouse();
  };
  sessao.aoUsarCasa = (uso) => {
    entrada.limpar();
    if (uso === 'cama') {
      sono.dormir(() => {
        const manha = clima.dormir() === 'manha';
        carreira.progresso.acordou = clima.hora;
        carreira.mudou = true;
        gravar();
        return manha ? 'Bom dia!' : 'Boa noite!';
      }, () => {
        entrada.limpar();
        if (!carreira.mudou) avisar(`${clima.relogio}. Jogo salvo`);
      });
      return;
    }
    sessao.irAoEspelho();
    armario.abrir(() => {
      gravar();
      entrada.limpar();
      camera.angulo = personagem.posicao.angulo;
      if (estado === 'jogando') entrada.travarMouse();
    });
    entrada.soltarMouse();
  };
  const preso = new PresoUI(raizInterface, tela, personagem.colisor);
  preso.chamar(carreira.progresso.roupas.quem === 'manu');
  const apagado = new ApagadoUI(raizInterface);
  if (bonde) bonde.aoAtirar = (distancia) => audio.efeitos?.tiro(Math.max(0.25, 1 - distancia / 70));
  sessao.aoApagar = () => {
    dialogo.fechar();
    sms.fechar();
    favor?.ligar(false);
    if (corridas?.ativa) corridas.ligar(false, sessao.jogador());
    audio.efeitos?.preso();
    vibrarNoToque(VIBRA.batidaMin);
  };
  sessao.aoAcordar = () => {
    // Da rua, olhando para a fachada: atrás dele só há parede.
    camera.angulo = personagem.posicao.angulo + Math.PI - 0.5;
    entrada.limpar();
    gravar();
  };
  const sms = new SmsUI(raizInterface);
  sms.aoChegar = () => {
    audio.efeitos?.mensagem();
    vibrarNoToque(VIBRA.batidaMin);
  };
  let torceuEm = 0;
  if (vida) vida.aoTorcer = (distancia) => {
    const agora = performance.now();
    if (agora - torceuEm < REACAO.gritoEspera * 1000) return;
    torceuEm = agora;
    audio.efeitos?.torcida(1 - distancia / REACAO.grauLonge);
  };
  if (vida) vida.aoErguerCassetete = () => audio.efeitos?.golpe();
  sessao.aoRevista = (quem, falas, acabou) => {
    dialogo.abrir(quem, falas, () => {
      entrada.limpar();
      acabou();
      gravar();
    });
    entrada.limpar();
  };
  sessao.aoDestravar = (tipo, comMixa, acabou) => {
    destravar.abrir(tipo, comMixa, (r) => {
      entrada.limpar();
      acabou(r);
    });
    entrada.limpar();
  };
  sessao.aoRadar = (r, m) => {
    radares?.piscar(r.id);
    audio.efeitos?.radar();
    sms.multa(m);
    gravar();
  };
  sessao.aoRender = () => {
    dialogo.fechar();
    sms.fechar();
    audio.efeitos?.preso();
  };
  sessao.aoAprovar = () => {
    audio.efeitos?.conquista();
    gravar();
  };
  const boletim = new BoletimUI(raizInterface);
  sessao.aoPrender = (b) => {
    dialogo.fechar();
    camera.angulo = personagem.posicao.angulo;
    boletim.abrir(b, !carreira.progresso.cnh, carreira.taxaDaProva, () => {
      gravar();
      entrada.limpar();
      if (estado === 'jogando') entrada.travarMouse();
    });
    entrada.limpar();
    entrada.soltarMouse();
  };
  let desdeGravacao = 0;
  let avisouSemSave = false;
  const gravar = (): void => {
    desdeGravacao = 0;
    if (!carreira.mudou) return;
    if (gravarProgresso(carreira.progresso)) carreira.mudou = false;
    else if (!avisouSemSave) {
      avisouSemSave = true;
      avisar('O navegador não deixou salvar o progresso');
    }
  };
  addEventListener('pagehide', () => {
    // Fechou a página com o resultado da ligação na tela: o dinheiro já é dele.
    if (telefone.terminada) telefone.fechar();
    gravar();
  });
  ui.aoApagar = () => {
    missoes?.desistir();
    // Janela que ficou aberta por trás da pausa mostraria o progresso antigo.
    destravar.desistir();
    dancas.fechar();
    dialogo.fechar();
    mapa?.fechar();
    gps.tirar();
    sms.fechar();
    celular?.fechar();
    telefone.fechar();
    oficina.fechar();
    boletim.fechar();
    armario.fechar();
    sono.cancelar();
    entregas?.ligar(false, sessao.jogador());
    corridas?.ligar(false, sessao.jogador());
    favor?.ligar(false);
    bonde?.acabar();
    // Recomeça do zero, mas com o personagem que a pessoa escolheu.
    const { quem } = carreira.progresso.roupas;
    carreira.progresso = progressoInicial();
    trocarPersonagem(carreira.progresso.roupas, quem);
    carreira.mudou = true;
    gravar();
    const nova = minhaMoto(carreira.progresso);
    sessao.trocarMoto(nova.ficha, nova.modelo, carreira.progresso.garagem[carreira.progresso.moto]?.dano);
    if (clima.opcaoHora === 'passa') clima.hora = carreira.progresso.acordou;
    modelo.vestir(aparenciaDe(carreira.progresso.roupas.vestindo, carreira.progresso.roupas.quem));
    mapa?.morar(carreira.progresso.casa);
    sessao.voltarParaCasa(lugar.inicio, lugar.inicioMoto);
    camera.angulo = lugar.inicio.angulo;
    listarDesafios();
    jogar();
    avisar('Progresso apagado');
  };
  const listarDesafios = (): void => {
    const { desafios, estatisticas } = carreira.progresso;
    ui.listarDesafios(
      DESAFIOS.map((d) => ({
        nome: d.nome, premio: d.premio, feito: desafios.includes(d.id),
        quanto: `${Math.floor(estatisticas[d.conta]).toLocaleString('pt-BR')}/${d.meta.toLocaleString('pt-BR')}`,
      })),
    );
  };
  sessao.aoTelefonar = () => {
    telefone.abrir({ golpes: carreira.progresso.estatisticas.golpes, dinheiro: carreira.dinheiro }, (resultado) => {
      modelo.comCelular(false);
      modelo.reiniciarPose();
      sessao.receberGolpe(resultado);
      entrada.limpar();
      if (estado === 'jogando') entrada.travarMouse();
    });
    entrada.limpar();
    entrada.soltarMouse();
  };
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) return;
    pausar();
    audio.adormecer();
  });
  // Outra janela na frente: com o telefone ou o celular aberto, o mouse já estava solto e nada mais pausaria.
  addEventListener('blur', pausar);

  const cambio = new Cambio();
  const ronco = () => ESCAPES.find((e) => e.id === carreira.progresso.garagem[carreira.progresso.moto]?.escape);

  /** O trabalho aceito no celular, na mesma ordem em que o destino é escolhido. */
  const nomeDoTrabalho = (): string =>
    prova?.ativa ? 'Prova da CNH' : missoes?.destino ? (missoes.ativa?.nome ?? 'Missão')   : entregas?.ativa ? 'Entrega' : favor?.ativa ? 'Favor do Bonde' : (corridas?.passageiro.nome ?? 'Passageiro');

  const passarOTempo = (dt: number): void => {
    const evento = clima.passo(dt);
    if (evento === 'comecou') avisar('Começou a chover: o chão fica liso');
    else if (evento === 'parou') avisar('A chuva está passando');
    else if (evento === 'trovao') {
      cenario.relampago();
      audio.trovao();
    }
    baile?.passo(dt, clima.hora, clima.chuva);
    sessao.aderencia = clima.aderencia;
    sessao.molhado = clima.molhado;
  };
  /** Sons do que mudou desde o último quadro, venha de onde vier. */
  const visto = { dinheiro: carreira.dinheiro, estrelas: 0, capacete: true };
  const reagirAosSons = (): void => {
    const estrelas = vida?.procurado.nivel ?? 0;
    if (carreira.dinheiro > visto.dinheiro) audio.efeitos?.dinheiro();
    if (estrelas > visto.estrelas) audio.efeitos?.estrela();
    if (sessao.capacete !== visto.capacete) audio.efeitos?.capacete();
    Object.assign(visto, { dinheiro: carreira.dinheiro, estrelas, capacete: sessao.capacete });
  };
  /** Tem teto ou marquise em cima da câmera? */
  const coberto = (): boolean => {
    const { x, y, z } = cenario.camera.position;
    return mundo.castRay(new RAPIER.Ray({ x, y, z }, PARA_CIMA), 9, true, undefined, SO_CENARIO) !== null;
  };
  let semTeto = 1;
  let noGrau = false;
  /** 0 na rua, 1 embaixo das lâmpadas de um dos locais. */
  let iluminado = 0;

  const passo = (dt: number): void => {
    if (estado === 'jogando') passarOTempo(dt);
    const direcao = entrada.direcao();
    sessao.passo(
      {
        aPe: {
          x: direcao.x,
          y: direcao.y,
          correr: entrada.segurando('freioTraseiro'),
          pular: entrada.consumir('puxar'),
          agachar: entrada.consumir('agachar'),
          anguloCamera: camera.angulo,
        },
        moto: {
          gas: entrada.forca('frente'),
          freio: entrada.forca('tras'),
          freioTraseiro: entrada.forca('freioTraseiro'),
          puxar: entrada.forca('puxar'),
          guidao: entrada.guidao(),
          umaMao: entrada.segurando('umaMao'),
          alternarEmPe: entrada.consumir('emPe'),
        },
        entrar: entrada.consumir('entrar'),
        chamarMoto: entrada.consumir('chamarMoto'),
        buzina: entrada.consumir('buzina'),
        capacete: entrada.consumir('capacete'),
        dancar: entrada.consumir('dancar'),
      },
      dt,
    );
  };

  // Alguns passos sem comando, para personagem e moto já aparecerem apoiados no chão.
  for (let i = 0; i < 10; i++) passo(LOOP.passo);

  telaInicio = await imagemDoInicio;
  // A da seleção vem depois, sem atrasar o menu. Se o jogo começar antes, ela não é mais precisa.
  void TelaSelecao.carregar().then((t) => {
    if (estado === 'menu') {
      telaSelecao = t;
      if (selecao.aberta) t?.entrar(carreira.progresso.roupas.quem);
    } else t?.descartar();
  });
  if (semVideo) return;
  ui.carregar(1, 'Pronto');
  ui.mostrar('menu');
  if (aliviado) avisar('Gráficos no mais leve: o vídeo do aparelho falhou ao abrir');
  setTimeout(() => {
    if (!semVideo) videoFirme();
  }, VIDEO.firme);
  void guardarParaOffline((atualizar) => ui.versaoNova(atualizar));

  const pararLoop = iniciarLoop((dt) => {
    if (semVideo) return;
    const comeco = performance.now();
    entrada.atualizar(dt);
    if (entrada.consumir('fps')) ui.alternarFps();
    // O Esc que tirou da tela cheia já pausou: não pode também continuar o jogo.
    if (entrada.consumir('pausa') && !telaCheia.acabouDeSair) {
      if (estado === 'jogando' && destravar.aberto) destravar.desistir();
      else if (estado === 'jogando' && dancas.aberta) dancas.fechar();
      else if (estado === 'jogando' && celular?.aberto) celular.fechar();
      else if (estado !== 'pausado' && armario.aberto) armario.fechar();
      else if (estado === 'jogando' && telefone.escolhendo) telefone.fechar();
      else if (estado === 'jogando' && mapa?.aberto) mapa.fechar();
      else if (estado === 'jogando') pausar();
      else if (!ui.voltar() && estado === 'pausado') jogar();
    }
    // Com o celular em pé, o jogo espera. Nas janelas do jogo não precisa: elas funcionam em pé.
    if (girar.atualizar(estado === 'jogando' && aparelhoDeToque && !janelaDeMouse() && !dialogo.aberto && !sono.dormindo)) entrada.limpar();
    telaCheia.manterAcesa(estado === 'jogando');
    ui.oferecerTelaCheia(estado === 'jogando' && aparelhoDeToque && telaCheia.jaEntrou && telaCheia.situacao === 'pode' && !janelaAberta());
    if (estado !== 'jogando' || janelaAberta()) {
      // Pelo controle, as janelas do jogo funcionam como os menus.
      const B = BOTOES_MENU;
      if (entrada.botaoNovo(B.cima)) ui.mover(-1);
      if (entrada.botaoNovo(B.baixo)) ui.mover(1);
      if (entrada.botaoNovo(B.menos)) ui.acionar(-1);
      if (entrada.botaoNovo(B.mais)) ui.acionar(1);
      if (entrada.botaoNovo(B.voltar) && !ui.voltar() && estado !== 'pausado') {
        celular?.fechar();
        dancas.fechar();
        mapa?.fechar();
        armario.fechar();
        if (telefone.escolhendo) telefone.fechar();
      }
      if (entrada.botaoNovo(B.apertar)) {
        if (estado === 'jogando' && dialogo.aberto) dialogo.avancar();
        else if (destravar.aberto) destravar.apertar();
        // No mapa, sem botão em foco, o A é da mira.
        else if (!mapa?.aberto || mapa.focoNoPainel) ui.acionar();
      }
    }
    if (entrada.consumir('pular') && estado === 'jogando' && !janelaAberta()) tutorial.pular();

    if (estado === 'jogando') {
      if (entrada.consumir('mapa')) {
        if (mapa?.aberto) mapa.fechar();
        else if (!janelaAberta() && !sessao.rendendo && sessao.apagando === null) abrirMapa();
      }
      if (mapa?.aberto) {
        mapa.comandar({
          andar: entrada.direcao(), zoom: entrada.forca('umaMao') - entrada.forca('emPe'), botaoNovo: (i) => entrada.botaoNovo(i),
        }, dt);
        // Teclas apertadas com o mapa na tela não podem valer depois que ele fecha.
        entrada.esquecerApertos();
      }
      const giro = entrada.consumirGiro();
      if (!mapa?.aberto) camera.girar(giro.x, giro.y);
      if (entrada.consumir('camera')) {
        if (sessao.modo === 'pe') camera.trocarDistancia();
        else camera.trocarModoMoto();
      }
      if (entrada.consumir('celular') && !mapa?.aberto) {
        if (celular?.aberto) celular.fechar();
        else if (!janelaAberta() && !sessao.rendendo && sessao.apagando === null) {
          // Ao lado de um veículo com o marcador, a mesma tecla mexe na fechadura.
          if (sessao.podeDestravar) sessao.destravar();
          else abrirCelular();
        }
      }
      telefone.atualizar(dt);
      destravar.atualizar(dt);
      desdeGravacao += dt;
      if (desdeGravacao > GRAVAR_A_CADA) gravar();
      // Com o mapa, o telefone ou a oficina na tela, o jogo espera.
      if (!janelaAberta()) passoFixo.avancar(dt * sessao.ritmo, passo);
    } else if (estado === 'menu') {
      camera.girar(-CAMERA.giroNoMenu * dt, 0);
    }

    const parado = estado === 'pausado' || janelaAberta();
    if (parado) audio.sirene(0);
    if (estado === 'jogando') reagirAosSons();
    const { foco, alvoMoto } = sessao.desenhar(passoFixo.alfa, dt * sessao.ritmo, !parado);
    camera.atualizar(foco, parado ? 0 : dt, alvoMoto);
    // Na oficina, a câmera dá a volta na moto, que fica à direita do painel.
    painel.visivel(estado !== 'menu' && !oficina.aberta && !armario.aberto && !telefone.aberto && !sessao.rendendo);
    mapa?.visivel(estado !== 'menu' && !telefone.aberto && !sessao.rendendo);
    apagado.atualizar(sessao.apagando, estado === 'pausado' ? 0 : dt);
    preso.atualizar(sessao.rendendo, cenario.camera, mundo, cenario.qualidade);
    if (!parado) sms.atualizar(dt);
    cones?.atualizar(foco, cenario.alcance);
    radares?.atualizar(foco, cenario.alcance, parado ? 0 : dt);
    if (qg && telefone.aberto) telefone.encenar(cenario.camera, modelo, qg, CIDADE.calcada, estado === 'jogando' ? dt : 0);
    const lar = larDe(carreira.progresso);
    if (lar && armario.aberto) {
      modelo.raiz.rotation.y = armario.enquadrar(cenario.camera, lar, CIDADE.calcada, estado === 'pausado' ? 0 : dt);
    }
    if (lar && sono.deitado) {
      // Deitado na cama, com a cabeça no travesseiro.
      const cama = doLocal(lar, CASA.deitado.x, CASA.deitado.z);
      modelo.raiz.position.set(cama.x, CIDADE.calcada + CASA.colchao, cama.z);
      modelo.raiz.rotation.set(-Math.PI / 2, 0, lar.giro + Math.PI / 2);
    }
    garagem?.atualizar(lar, carreira.progresso, foco, sessao.motos[0]!.moto.posicao, parado ? 0 : dt);
    // A bag vai nas costas enquanto ele faz entregas.
    modelo.usarBag(entregas?.ativa === true && !armario.aberto && !telefone.aberto);
    if (estado === 'jogando') sono.atualizar(dt);
    if (oficina.aberta) oficina.enquadrar(cenario.camera, sessao.motos[0]!.moto.posicao, estado === 'jogando' ? dt : 0);
    lugar.atualizar(cenario, foco, parado ? 0 : dt);
    if (estado === 'jogando') {
      if (parado) audio.efeitos?.calar();
      else {
        efeitos.atualizar(sessao.cena(), clima.molhado, dt);
        audio.efeitos?.ambiente(quantoNoite(clima.hora), clima.chuva, dt);
        const alarme = vida?.alarmeMaisPerto(foco) ?? null;
        if (alarme !== null) audio.efeitos?.alarme(alarme, dt);
        const heli = vida?.heli?.voo.longeDe(foco);
        audio.efeitos?.helicoptero(heli === undefined ? 0 : Math.max(0, 1 - Math.hypot(heli, HELICOPTERO.altura) / HELICOPTERO.som.alcance) ** 2);
      }
      const { guidao, freio, freioTraseiro } = sessao.cena();
      tutorial.passo({
        modo: sessao.modo, velocidade: sessao.jogador().velocidade, guidao, freando: freio > 0 || freioTraseiro > 0,
        th: sessao.ativa.moto.grau.th, grauTempo: sessao.ativa.moto.grau.tempo, capacete: sessao.capacete,
        celularAberto: celular === null || celular.aberto,
      }, parado ? 0 : dt);
    }
    tutorialUI.atualizar(tutorial, sessao.modo, estado === 'jogando' && !janelaAberta());
    const { x, y, z, velocidade } = { ...foco, velocidade: sessao.jogador().velocidade };
    passaros?.atualizar(parado ? 0 : dt, { x, y, z, velocidade }, quantoNoite(clima.hora), clima.chuva, cenario.qualidade);
    marcas.atualizar(parado ? 0 : dt);
    particulas.atualizar(parado ? 0 : dt, LUZ_DO_DIA.claro.value);
    const abrigado = clima.chuva > 0 && coberto();
    semTeto += ((abrigado ? 0 : 1) - semTeto) * Math.min(1, dt * 5);
    chuva.atualizar(cenario.camera.position, clima.chuva * semTeto, quantoNoite(clima.hora), cenario.qualidade, parado ? 0 : dt);
    audio.chuva(parado ? 0 : clima.chuva, abrigado);
    cenario.ajustarLuz(clima.hora, clima.chuva, clima.molhado, clima.bruma, dt);
    iluminado += (Number(locais.some((l) => dentroDoLocal(l, foco))) - iluminado) * Math.min(1, dt * 6);
    modelo.clarear(Math.max(iluminado * quantoNoite(clima.hora) * LOCAIS_VISUAL.pessoaDeNoite, baile?.claridade(foco) ?? 0));
    const emVeiculo = sessao.modo === 'moto' || sessao.modo === 'carro';
    const chaoDoFarol = sessao.modo === 'carro' ? sessao.carro?.posicao : sessao.ativa.moto.posicao;
    cenario.apontarFarol(emVeiculo && chaoDoFarol ? { ...foco, y: chaoDoFarol.y, angulo: sessao.jogador().angulo } : null);
    soltos.desenhar(passoFixo.alfa, parado ? 0 : dt);
    if (baile && vida) {
      const eu = sessao.jogador();
      const { position: c, matrixWorld: { elements: e } } = cenario.camera;
      baile.desenhar(
        parado || estado !== 'jogando' ? 0 : dt * sessao.ritmo,
        { x: eu.x, z: eu.z, angulo: eu.angulo, velocidade: eu.velocidade, aPe: sessao.modo !== 'moto' && sessao.modo !== 'carro' },
        { x: c.x, z: c.z, olhaX: -e[8]!, olhaZ: -e[10]! }, audio.baile?.batida ?? null, cenario.qualidade, cenario.alcance,
        (x, z, raio) => [eu, moto.posicao].every((p) => Math.hypot(p.x - x, p.z - z) > raio),
        (x, z, raio) => !vida.transitoPerto(x, z, raio),
      );
      vida.carroDeSom = baile.carro;
      vida.doBaile = baile.naRua;
      if (estado === 'jogando' && !parado) audio.baile?.atualizar(audio.vitoria?.tocando ? null : baile.distancia(foco));
    }
    vida?.desenhar(passoFixo.alfa, foco, sessao.carro, !parado, dt * sessao.ritmo);
    marcasDeRoubo.atualizar(vida && sessao.modo === 'pe' && !oficina.aberta && !armario.aberto ? vida.marcados(foco) : [], foco, entrada.peloToque ? '' : tecla('celular'), parado ? 0 : dt);
    for (const { marcador, ponto, mostra } of marcadores) {
      const some = !mostra() || oficina.aberta || armario.aberto || telefone.aberto || Math.hypot(ponto.x - foco.x, ponto.z - foco.z) > cenario.alcance;
      marcador.atualizar(some ? null : ponto, parado ? 0 : dt);
    }
    // Um só destino por vez: o da missão ou o da entrega. Sem trabalho aceito, nenhum.
    const destino = prova?.destino ?? missoes?.destino ?? (entregas?.ativa ? entregas.destino : favor?.ativa ? favor.destino : corridas?.ativa ? corridas.destino : null);
    marcadorEntrega.atualizar(oficina.aberta || !destino ? null : { x: destino.x, y: vida?.alturaChao(destino.x, destino.z) ?? 0, z: destino.z }, parado ? 0 : dt);
    const fala = missoes?.esperando;
    const esperando = fala
      ? { ...fala.lugar, roupa: PERSONAGENS[fala.quem].roupa }
      : corridas?.ativa && !corridas.levando ? { ...corridas.destino, roupa: corridas.passageiro.roupa } : null;
    elenco.levarNaGarupa(corridas?.levando && sessao.modo === 'moto' ? corridas.passageiro.roupa : null, sessao.ativa.modelo.assento);
    elenco.atualizar(esperando, foco, estado === 'jogando' && !mouseSolto() ? dt : 0);
    // Na oficina, quem está a pé sai da frente da câmera.
    modelo.raiz.visible = armario.aberto || telefone.aberto || sessao.modo !== 'carro' && !(oficina.aberta && sessao.modo === 'pe') && (sessao.rendendo !== null || !camera.primeiraPessoa(alvoMoto) && camera.distancia > CAMERA.distanciaEsconder);
    if (estado === 'jogando') {
      const jogador = sessao.jogador();
      const dados = sessao.dadosPainel();
      const ceu = clima.chuva > 0.2 ? 'chuva' : quantoNoite(clima.hora) > 0.5 ? 'lua' : 'sol';
      painel.atualizar({ ...dados, marcha: cambio.marcha, giro: cambio.giro, relogio: clima.relogio, ceu }, dt);
      // Os botões das manobras aparecem quando o grau já vale e ficam até pousar.
      noGrau = sessao.modo === 'moto' && dados.th > (noGrau ? 0 : GRAU.anguloPontua);
      toqueUI.atualizar(entrada.peloToque && !janelaAberta() && !sessao.rendendo, sessao.modo, noGrau, dados.acao);
      // Moto escolhida como destino: o GPS vai atrás de onde ela está agora.
      if (gps.marcado?.id === 'moto') Object.assign(gps.marcado, { x: moto.posicao.x, z: moto.posicao.z });
      const chegou = gps.passo(jogador, destino && !prova?.ativa ? { x: destino.x, z: destino.z, nome: nomeDoTrabalho() } : null, sessao.modo === 'carro', dt);
      if (chegou && mapa?.aberto) mapa.jaEstaLa(chegou.nome);
      else if (chegou) {
        avisar(`Chegou: ${chegou.nome}`);
        audio.efeitos?.conquista();
      }
      gpsUI.atualizar(gps, !parado);
      mapa?.atualizar(dt, () => ({
        x: foco.x,
        z: foco.z,
        angulo: jogador.angulo,
        anguloCamera: camera.angulo,
        emCarro: sessao.modo === 'carro',
        marcadores: [
          ...(sessao.modo === 'moto' && !sessao.ativa.roubada ? [] : [{ x: moto.posicao.x, z: moto.posicao.z, tipo: 'moto' as const, nome: 'Sua moto' }]),
          ...(destino ? [{ x: destino.x, z: destino.z, tipo: 'destino' as const, nome: nomeDoTrabalho() }] : []),
          ...(vida?.policiaNoMapa() ?? []).map(({ x, z }) => ({ x, z, tipo: 'policia' as const })),
          ...(baile?.lugar ? [{ x: baile.lugar.x, z: baile.lugar.z, tipo: 'baile' as const, nome: 'Baile funk' }] : []),
          ...(vida?.blitzes ?? []).map(({ lugar: b }) => ({ x: b.x, z: b.z, tipo: 'blitz' as const, nome: 'Blitz' })),
          ...(vida?.bloqueios ?? []).map(({ lugar: b }) => ({ x: b.x, z: b.z, tipo: 'bloqueio' as const })),
        ],
      }));
      const emCarro = sessao.modo === 'carro' && sessao.carro;
      const { ficha, velocidade } = emCarro || sessao.ativa.moto;
      const motor = emCarro ? MOTOR_CARRO : sessao.ativa.moto.ficha.motor;
      const ligado = (sessao.modo === 'moto' || sessao.modo === 'carro') && !parado;
      if (ligado) {
        const marcha = cambio.marcha;
        cambio.passo(velocidade, ficha.velMaxima, motor, sessao.gas, dt);
        if (cambio.marcha !== marcha) audio.efeitos?.marcha();
        if (sessao.modo === 'moto') efeitos.escapamento(cambio.giro, sessao.gas);
      }
      const cena = sessao.cena();
      const pilotando = sessao.modo === 'moto';
      sessao.ativa.modelo.mostrar({
        velocidade: pilotando ? velocidade : 0, giro: pilotando ? cambio.giro : 0, freando: pilotando && (cena.freio > 0 || cena.freioTraseiro > 0),
      });
      audio.atualizarMotor(ligado, motor, cambio, sessao.gas, sessao.modo === 'moto' && !sessao.ativa.roubada ? ronco() : undefined);
      audio.atualizarOutro(parado ? null : (vida?.motoMaisPerto(jogador) ?? null));
    }
    if (estado !== 'jogando') toqueUI.atualizar(false, sessao.modo, false, '');
    if (!parado && estado === 'jogando') cenario.adaptarResolucao(dt);
    if (selecao.aberta && telaSelecao) telaSelecao.desenhar(cenario.renderizador, dt);
    else if (estado === 'menu' && telaInicio && !armario.aberto) telaInicio.desenhar(cenario.renderizador, dt);
    else cenario.desenhar(foco);
    if (automatico) {
      if (!parado && estado === 'jogando') {
        const trabalho = (performance.now() - comeco) / 1000;
        const { baixou, noLimite: noMinimo } = cenario;
        nivelPedido = automatico.passo({ dt, trabalho, alvo: 1 / FPS_DO_RITMO[ritmo], baixou, noMinimo }) ?? nivelPedido;
        if (automatico.decidido && !automatica.decidido) {
          automatica.decidido = true;
          guardarQualidadeAutomatica(automatico);
        }
      }
      // A troca engasga por um instante: espera a pessoa parar ou pausar.
      if (nivelPedido && (parado || sessao.jogador().velocidade < 0.5)) trocarSozinho(nivelPedido);
    }
    const { calls, triangles } = cenario.renderizador.info.render;
    ui.medir(dt, calls, triangles);
  }, () => (aparelhoDeToque ? FPS_DO_RITMO[ritmo] : Infinity));

  /** No menu não há nada a perder: recarrega sozinho. No meio do jogo, quem decide é a pessoa. */
  const videoPerdido = (): void => {
    if (estado === 'menu') recomecarPeloVideo(ui);
    else ui.erro(VIDEO_PERDIDO, () => location.reload());
  };
  /** Desiste só depois de um tempo com o jogo na tela: escondido, o navegador não devolve a placa. */
  const esperarVideo = (): void => {
    setTimeout(() => {
      if (!semVideo) return;
      if (document.hidden) {
        document.addEventListener('visibilitychange', esperarVideo, { once: true });
        return;
      }
      pararLoop();
      videoPerdido();
    }, VIDEO.espera);
  };
  aoPerderVideo = () => {
    pausar();
    ui.carregar(0, 'Recuperando o vídeo');
    ui.mostrar('carregando');
    esperarVideo();
  };
  // Registrado depois do Three.js, que precisa se refazer primeiro.
  tela.addEventListener('webglcontextrestored', () => {
    // Falta de memória é a causa mais comum: no automático, volta com o nível mais leve.
    if (automatico?.rebaixar()) trocarSozinho(automatico.nivel);
    cenario.recuperarVideo((f) => ui.carregar(f, 'Recuperando o vídeo')).then(() => {
      semVideo = false;
      ui.mostrar(estado === 'menu' ? 'menu' : 'pausa');
    }, (erro: unknown) => {
      console.error(erro);
      pararLoop();
      videoPerdido();
    });
  });

  // Só no modo de desenvolvimento: permite inspecionar o jogo pelo console (F12).
  if (import.meta.env.DEV) Object.assign(window, { jogo: { selecao, baile, bonde, favor, garagem, dancas, automatico: () => automatico, armario, destravar, sono, modeloPersonagem: modelo, soltos, passaros, personagem, moto, sessao, camera, cenario, lugar, vida, telefone, oficina, carreira, entregas, corridas, missoes, elenco, celular, clima, mapa, gps, dialogo, tutorial, particulas, marcas, audio, estado: () => estado, ui, painel, telaCheia, girar, boletim, pausar, jogar, abrirMapa, abrirCelular, prova, sms } });
}

let recomecando = false;
/** O vídeo falhou antes de a pessoa jogar: recarrega sozinho algumas vezes e só então mostra o erro. */
function recomecarPeloVideo(ui: Interface): void {
  if (recomecando) return;
  recomecando = true;
  const tentar = (): void => {
    if (podeRecarregar()) {
      // Recarregar na mesma hora pega a placa ainda caída, e o navegador recusa.
      ui.carregar(0, 'O vídeo falhou. Tentando de novo');
      ui.mostrar('carregando');
      setTimeout(() => location.reload(), VIDEO.respiro * recargasDoVideo());
    }
    else ui.erro(VIDEO_PERDIDO, () => {
      videoFirme();
      location.reload();
    });
  };
  // Com a página escondida, o navegador recusaria de novo: espera a pessoa voltar.
  if (document.hidden) document.addEventListener('visibilitychange', tentar, { once: true });
  else tentar();
}

const tela = document.querySelector<HTMLCanvasElement>('#tela');
const raiz = document.querySelector<HTMLElement>('#interface');
if (!tela || !raiz) throw new Error('index.html está sem #tela ou #interface.');
const ui = new Interface(raiz);
void usarVersaoPendente(() => ui.carregando);
iniciar(ui, raiz, tela).catch((erro: unknown) => {
  console.error(erro);
  // A recarga já está a caminho: o erro é só consequência do vídeo que caiu.
  if (recomecando) return;
  if (erro instanceof SemVideo && erro.caiu) recomecarPeloVideo(ui);
  else if (erro instanceof SemVideo) ui.erro(explicarFalha(erro, false), () => location.reload());
  else ui.erro(explicarFalha(erro, temWebGL2()), () => void repararERecarregar());
});
