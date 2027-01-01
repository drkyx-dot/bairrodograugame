import type { Acao } from '../config/controles';
import { TUTORIAL as T } from '../config/efeitos';

/** O que o tutorial observa a cada passo. */
export interface Observado {
  modo: 'pe' | 'moto' | 'carro' | 'queda';
  /** m/s. */
  velocidade: number;
  /** Guidão de -1 a 1. */
  guidao: number;
  freando: boolean;
  /** Ângulo da frente e duração do grau atual. */
  th: number;
  grauTempo: number;
  capacete: boolean;
  celularAberto: boolean;
}

type Texto = (t: (a: Acao) => string) => string;

interface Passo {
  id: string;
  titulo: string;
  texto: Texto;
  /** O mesmo passo com os botões na tela. */
  toque: Texto;
  /** Quanto avança neste instante; ao chegar em 1, o passo está feito. */
  avanco: (o: Observado, dt: number, m: Memoria) => number;
  /** Só faz sentido em cima da moto: fora dela, a dica manda subir. */
  naMoto?: boolean;
}

interface Memoria {
  feito: number;
  esquerda: boolean;
  direita: boolean;
  capacete: boolean | null;
  rapido: boolean;
}

/** Os passos, em ordem. Nenhum depende de missão: trabalho só existe se o jogador abrir o celular e aceitar. */
const PASSOS: readonly Passo[] = [
  {
    id: 'andar', titulo: 'Ande um pouco',
    texto: (t) => `${t('frente')} ${t('esquerda')} ${t('tras')} ${t('direita')} para andar, ${t('freioTraseiro')} para correr. O mouse gira a câmera. Se estiver em casa, siga para a porta: ela sai na rua.`,
    toque: () => 'Arraste o polegar do lado esquerdo: até o fim, ele corre. Do lado direito, gira a câmera. Em casa, siga para a porta.',
    avanco: (o, dt, m) => (o.modo !== 'pe' ? 1 : m.feito + (o.velocidade * dt) / T.metrosAndando),
  },
  {
    id: 'subir', titulo: 'Suba na moto',
    texto: (t) => `Quando você acorda, a moto está na vaga em frente à sua casa. Chegue perto dela e aperte ${t('entrar')}. Se ela estiver longe, ${t('chamarMoto')} a traz até você.`,
    toque: () => 'A moto está na vaga em frente à sua casa. Chegue perto e toque em Subir na moto. Se estiver longe: Mais, Chamar moto.',
    avanco: (o) => (o.modo === 'moto' ? 1 : 0),
  },
  {
    id: 'acelerar', titulo: 'Acelere', naMoto: true,
    texto: (t) => `Segure ${t('frente')} até passar de ${Math.round(T.velAcelerar * 3.6)} km/h.`,
    toque: () => `Segure Acelerar até passar de ${Math.round(T.velAcelerar * 3.6)} km/h. Descer o dedo alivia o gás.`,
    avanco: (o) => o.velocidade / T.velAcelerar,
  },
  {
    id: 'virar', titulo: 'Faça curvas', naMoto: true,
    texto: (t) => `Andando, vire para os dois lados com ${t('esquerda')} e ${t('direita')}. Devagar o guidão vira mais; depressa, a moto deita e a curva abre.`,
    toque: () => 'Andando, arraste o polegar esquerdo para os dois lados. Quanto mais longe, mais vira.',
    avanco: (o, _dt, m) => {
      if (o.velocidade > 1.5) {
        m.esquerda ||= o.guidao < -T.guidao;
        m.direita ||= o.guidao > T.guidao;
      }
      return (Number(m.esquerda) + Number(m.direita)) / 2;
    },
  },
  {
    id: 'frear', titulo: 'Freie', naMoto: true,
    texto: (t) => `${t('tras')} freia com a roda da frente e ${t('freioTraseiro')} com a de trás. Ande um pouco e pare.`,
    toque: () => 'Freio segura a roda da frente; Trás, a de trás. Ande um pouco e pare.',
    avanco: (o, _dt, m) => {
      m.rapido ||= o.velocidade > 5;
      return !m.rapido ? 0 : o.freando && o.velocidade < 1.5 ? 1 : 0.5;
    },
  },
  {
    id: 'grau', titulo: 'Dê um grau', naMoto: true,
    texto: (t) => `Acelere com ${t('frente')}, segure ${t('puxar')} e solte quando o ponteiro entrar no verde. A frente precisa sair do chão.`,
    toque: () => 'Segure Grau: a moto acelera e a frente sobe. Com o ponteiro perto do verde, desça o dedo sem soltar.',
    avanco: (o) => o.th / T.anguloGrau,
  },
  {
    id: 'segurar', titulo: 'Segure o grau', naMoto: true,
    texto: (t) => `Mantenha o ponteiro no verde por ${String(T.segundosGrau).replace('.', ',')} s: toques em ${t('frente')} sobem a frente, toques em ${t('freioTraseiro')} baixam. Só vale o que pousar.`,
    toque: () => `Fique no verde por ${String(T.segundosGrau).replace('.', ',')} s, sem soltar: dedo para cima levanta a frente, para baixo abaixa. Só vale o que pousar.`,
    avanco: (o) => o.grauTempo / T.segundosGrau,
  },
  {
    id: 'capacete', titulo: 'Capacete',
    texto: (t) => `${t('capacete')} põe e tira o capacete. Sem ele, a polícia que te vir na moto vem atrás. Experimente uma vez.`,
    toque: () => 'Em Mais, Capacete põe e tira. Sem ele, a polícia que te vir na moto vem atrás. Experimente uma vez.',
    avanco: (o, _dt, m) => {
      m.capacete ??= o.capacete;
      return o.capacete === m.capacete ? 0 : 1;
    },
  },
  {
    id: 'celular', titulo: 'O celular',
    texto: (t) => `Missões, entregas e passageiros só começam quando você quiser, pelos aplicativos do celular. Abra com ${t('celular')}.`,
    toque: () => 'Missões, entregas e passageiros só começam quando você quiser, pelo Celular: na beirada direita da tela ou em Mais.',
    avanco: (o) => (o.celularAberto ? 1 : 0),
  },
];

export const TOTAL_PASSOS = PASSOS.length;

/** Ensina uma coisa por vez, observando o que o jogador faz de verdade. */
export class Tutorial {
  private indice = -1;
  private memoria = Tutorial.memoriaNova();
  /** Depois de cumprir um passo, mostra "feito" por um instante. */
  private comemorando = 0;
  /** Chamado ao acabar; `pulou` se o jogador desistiu antes do fim. */
  aoTerminar: (pulou: boolean) => void = () => undefined;
  aoCumprir: () => void = () => undefined;

  get ativo(): boolean {
    return this.indice >= 0;
  }

  get passoAtual(): string | null {
    return PASSOS[this.indice]?.id ?? null;
  }

  comecar(): void {
    this.indice = 0;
    this.comemorando = 0;
    this.memoria = Tutorial.memoriaNova();
  }

  encerrar(): void {
    if (!this.ativo) return;
    this.indice = -1;
    this.aoTerminar(true);
  }

  pular(): void {
    if (this.ativo) this.proximo();
  }

  passo(o: Observado, dt: number): void {
    const p = PASSOS[this.indice];
    if (!p) return;
    if (this.comemorando > 0) {
      this.comemorando -= dt;
      if (this.comemorando <= 0) this.proximo();
      return;
    }
    if (p.naMoto && o.modo !== 'moto') return;
    this.memoria.feito = Math.min(1, Math.max(0, p.avanco(o, dt, this.memoria)));
    if (this.memoria.feito < 1) return;
    this.comemorando = T.comemorar;
    this.aoCumprir();
  }

  /** O que mostrar agora. `t` dá o nome da tecla de cada ação; com `toque`, os textos falam dos botões na tela. */
  tela(modo: Observado['modo'], t: (a: Acao) => string, toque = false): { titulo: string; texto: string; numero: number; feito: number; cumprido: boolean } | null {
    const p = PASSOS[this.indice];
    if (!p) return null;
    const cumprido = this.comemorando > 0;
    const fora = p.naMoto === true && modo !== 'moto' && !cumprido;
    const volte = toque
      ? 'Volte para a moto: toque em Subir perto dela, ou em Mais, Chamar moto.'
      : `Volte para a moto: ${t('entrar')} perto dela, ou ${t('chamarMoto')} para chamá-la.`;
    return {
      titulo: p.titulo, texto: fora ? volte : (toque ? p.toque : p.texto)(t),
      numero: this.indice + 1, feito: this.memoria.feito, cumprido,
    };
  }

  private proximo(): void {
    this.indice++;
    this.comemorando = 0;
    this.memoria = Tutorial.memoriaNova();
    if (this.indice < PASSOS.length) return;
    this.indice = -1;
    this.aoTerminar(false);
  }

  private static memoriaNova(): Memoria {
    return { feito: 0, esquerda: false, direita: false, capacete: null, rapido: false };
  }
}
