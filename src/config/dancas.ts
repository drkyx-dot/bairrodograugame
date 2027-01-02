import type { PassoDeDanca } from '../player/modelo';

/** As danças do jogador, na ordem das teclas 1 a 9 e 0. */
export const DANCAS: readonly { id: PassoDeDanca; nome: string }[] = [
  { id: 'passinho', nome: 'Passinho' },
  { id: 'gingado', nome: 'Balanço' },
  { id: 'pulo', nome: 'Pula-pula' },
  { id: 'maos-pro-alto', nome: 'Mãos pro alto' },
  { id: 'robo', nome: 'Robô' },
  { id: 'moonwalk', nome: 'Passo da lua' },
  { id: 'samba', nome: 'Samba no pé' },
  { id: 'frevo', nome: 'Frevo' },
  { id: 'ginga', nome: 'Ginga de capoeira' },
  { id: 'treme', nome: 'Treme-treme' },
];

/** Batidas por minuto longe do baile; perto dele, a dança segue a música até esta distância das caixas (m). */
export const DANCAR = { bpm: 130, seguirMusica: 60 } as const;
