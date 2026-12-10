// @ts-nocheck
import { ErroNaoImplementado } from './erros.js';
/** Gerador de identificadores (interface). Implementação real: infrastructure/navegador/gerador-id-cripto.adapter.js. */
export class GeradorDeId {
    /** @returns {string} id novo no formato /^[A-Za-z0-9_-]{1,40}$/ (legado: uid) */
    novo() { throw new ErroNaoImplementado('GeradorDeId.novo'); }
}
