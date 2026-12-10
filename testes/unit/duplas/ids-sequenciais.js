import { GeradorDeId } from '../../../src/domain/compartilhado/gerador-id.js';

/** Ids previsíveis: id1, id2, id3... (válidos para /^[A-Za-z0-9_-]{1,40}$/). */
export class IdsSequenciais extends GeradorDeId {
  #n = 0;
  constructor(prefixo = 'id') { super(); this.prefixo = prefixo; }
  novo() { return `${this.prefixo}${++this.#n}`; }
}
