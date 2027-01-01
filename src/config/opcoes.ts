/** Opções do jogador. Cada uma vira um controle deslizante na tela de opções. */
export type NomeAjuste =
  | 'volume' | 'volumeMotor' | 'volumeEfeitos' | 'volumeAmbiente' | 'sensibilidade' | 'inverterY' | 'tremor' | 'visao'
  | 'toqueTamanho' | 'toqueTransparencia' | 'toqueCanhoto' | 'toqueCamera' | 'toqueVibra';

export type Ajustes = Record<NomeAjuste, number>;

export interface FichaAjuste {
  nome: string;
  grupo: 'Som' | 'Câmera' | 'Toque';
  min: number;
  max: number;
  passo: number;
  padrao: number;
  /** Como o valor aparece: em porcentagem, em graus ou como liga/desliga. */
  mostra: 'porcento' | 'graus' | 'sim';
}

export const AJUSTES: Readonly<Record<NomeAjuste, FichaAjuste>> = {
  volume: { nome: 'Volume geral', grupo: 'Som', min: 0, max: 1, passo: 0.05, padrao: 0.8, mostra: 'porcento' },
  volumeMotor: { nome: 'Motores', grupo: 'Som', min: 0, max: 1.5, passo: 0.05, padrao: 1, mostra: 'porcento' },
  volumeEfeitos: { nome: 'Efeitos', grupo: 'Som', min: 0, max: 1.5, passo: 0.05, padrao: 1, mostra: 'porcento' },
  volumeAmbiente: { nome: 'Chuva, vento e bichos', grupo: 'Som', min: 0, max: 1.5, passo: 0.05, padrao: 1, mostra: 'porcento' },
  sensibilidade: { nome: 'Sensibilidade', grupo: 'Câmera', min: 0.2, max: 3, passo: 0.1, padrao: 1, mostra: 'porcento' },
  visao: { nome: 'Campo de visão', grupo: 'Câmera', min: 50, max: 80, passo: 1, padrao: 60, mostra: 'graus' },
  tremor: { nome: 'Tremor nas pancadas', grupo: 'Câmera', min: 0, max: 1, passo: 0.1, padrao: 1, mostra: 'porcento' },
  inverterY: { nome: 'Inverter cima e baixo', grupo: 'Câmera', min: 0, max: 1, passo: 1, padrao: 0, mostra: 'sim' },
  toqueTamanho: { nome: 'Tamanho dos botões', grupo: 'Toque', min: 0.8, max: 1.4, passo: 0.05, padrao: 1, mostra: 'porcento' },
  toqueTransparencia: { nome: 'Transparência', grupo: 'Toque', min: 0, max: 0.8, passo: 0.05, padrao: 0.2, mostra: 'porcento' },
  toqueCamera: { nome: 'Girar a câmera', grupo: 'Toque', min: 0.2, max: 3, passo: 0.1, padrao: 1, mostra: 'porcento' },
  toqueCanhoto: { nome: 'Canhoto (troca os lados)', grupo: 'Toque', min: 0, max: 1, passo: 1, padrao: 0, mostra: 'sim' },
  toqueVibra: { nome: 'Vibração', grupo: 'Toque', min: 0, max: 1, passo: 1, padrao: 1, mostra: 'sim' },
};

export const mostrarAjuste = ({ mostra }: FichaAjuste, valor: number): string =>
  mostra === 'sim' ? (valor ? 'Sim' : 'Não') : mostra === 'graus' ? `${Math.round(valor)}°` : `${Math.round(valor * 100)}%`;
