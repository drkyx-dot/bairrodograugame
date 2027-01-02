/** Aparência das motos: verniz, pneus, luzes e painel. Nada aqui muda como elas andam. */

/** Número de cada desenho de superfície; vai em cada vértice, no atributo `desenho`. */
export const DESENHO = { liso: 0, pneu: 1, trilha: 2, disco: 3, painel: 4, farol: 5, lanterna: 6, pintura: 7, corrente: 8, placa: 9, tanque: 10, bico: 11, costura: 12 } as const;

export const MOTO_VISUAL = {
  /** Verniz por cima da pintura: quanto espelha o céu (0 a 1) e quanto o reflexo é borrado. */
  verniz: 0.9,
  vernizBorrado: 0.05,
  /** Gomos em volta do pneu de rua e tacos do de trilha. */
  gomos: 46,
  tacos: 30,
  /** Fundo dos sulcos: relevo (m) e quanto escurece. */
  sulco: 0.004,
  sulcoEscuro: 0.6,
  /** Rodando entre estas velocidades (m/s), o desenho do pneu vai virando um borrão. */
  borraDe: 3,
  borraAte: 9,
  /** Raio das pontas das tampas e abas, vistas de perto (m). */
  cantoDaChapa: 0.035,
  /** Furos em cada volta do disco de freio. */
  furos: 24,
  /** Elos da corrente por metro. */
  elos: 63,
  /** Lado de cada losango costurado no banco (m). */
  losango: 0.042,
  /** Luz da lanterna com o freio solto e apertado, em relação à cor dela. */
  lanternaSolta: 0.5,
  lanternaFreando: 2.6,
  /** Fundo de escala do velocímetro do painel (m/s). */
  fundoDeEscala: 45,
  /** Quanto escurece o miolo da moto, onde a luz não chega (0 a 1). */
  miolo: 0.55,
} as const;

/** Motos do trânsito: aspereza de cada acabamento. Abaixo de 0,5, a peça é de metal. */
export const ACABAMENTO = { metal: 0.3, motor: 0.45, disco: 0.34, aro: 0.38, farol: 0.5, vidro: 0.5, lanterna: 0.5, pisca: 0.5, detalhe: 0.5, placa: 0.6, preto: 0.72, pneu: 1, ouro: 0.34, cinza: 0.4, queimado: 0.4, filete: 0.34, protetor: 0.34, garfo: 0.4 } as const;
