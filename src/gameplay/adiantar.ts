import { LADRAO } from '../config/morro';
import { PASSAGEIROS } from '../config/corridas';
import { VISUAL_POLICIA } from '../config/economia';
import { PERSONAGENS } from '../config/missoes';
import { FORMAS_DA_RUA, corDaForma } from '../config/motos';
import { MORADORES } from '../config/pedestres';
import { ModeloPersonagem } from '../player/modelo';
import { ModeloMoto } from '../vehicles/modelo-moto';
import { Helicoptero } from './helicoptero';
import { FARDA } from './motoqueiro';

/**
 * A primeira moto ou pessoa de cada tipo custa caro, porque as peças são montadas ali; as seguintes reaproveitam.
 * Feito na tela de carregamento, ninguém sente: no meio do jogo, a primeira moto derrubada dava um tranco.
 */
export function* adiantarGente(): Generator<void> {
  for (const forma of FORMAS_DA_RUA) {
    new ModeloMoto(corDaForma(forma), null);
    yield;
  }
  new ModeloMoto(VISUAL_POLICIA, null);
  yield;
  Helicoptero.adiantar();
  yield;
  const roupas = [{}, FARDA, LADRAO, ...MORADORES, ...PASSAGEIROS.map((p) => p.roupa), ...Object.values(PERSONAGENS).map((p) => p.roupa)];
  for (const roupa of roupas) {
    new ModeloPersonagem(roupa);
    yield;
  }
}
