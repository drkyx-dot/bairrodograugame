/** Veículos parados que dá para destravar: os que têm o marcador em cima. Metros e segundos. */
export const DESTRAVAR = {
  /** Um a cada tantos carros parados tem o marcador. */
  cada: 3,
  /** Motos estacionadas no bairro; todas têm o marcador. */
  motos: 12,
  /** O marcador aparece a esta distância e flutua a esta altura acima do veículo. */
  mostra: 42,
  altura: 0.55,
  /** Depois do alarme, aquele veículo não deixa tentar de novo por este tempo. */
  espera: 120,
  alarme: {
    duracao: 14,
    /** Alguém vê e liga: tempo até a polícia saber. */
    ligacao: 7,
    alcance: 90,
    volume: 0.16,
  },
  /** O jogo: um ponteiro roda, e é preciso apertar quando ele passa pela parte verde de cada pino. */
  jogo: {
    pinos: { moto: 3, carro: 4 },
    /** Voltas por segundo no primeiro pino, e quanto acelera a cada um. */
    giro: 0.42,
    acelera: 0.1,
    /** Tamanho da parte verde (fração da volta) no primeiro pino, quanto encolhe a cada um, e o mínimo. */
    verde: 0.15,
    encolhe: 0.02,
    minimo: 0.07,
    /** Com a chave mixa, a parte verde é maior. */
    mixa: 1.35,
    /** Erros permitidos: no seguinte, o alarme toca. */
    erros: 1,
    tempo: 18,
  },
} as const;
