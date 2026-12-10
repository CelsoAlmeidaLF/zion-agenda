// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta de entrega de arquivos ao usuário (download). */
export class ArquivosPort {
    /** @param {string|Uint8Array} conteudo @param {string} nome @param {string} [mime] */
    baixar(conteudo, nome, mime = 'application/json') { throw new ErroNaoImplementado('ArquivosPort.baixar'); }
}
