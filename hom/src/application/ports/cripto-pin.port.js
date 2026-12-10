// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta da derivação do PIN (PBKDF2). O PIN nunca é guardado: só sal, iterações e hash. */
export class CriptoPinPort {
    /** deriva o hash do PIN com o sal e as iterações guardados e compara em tempo constante com o hash guardado */
    async conferir(pin, { salt, iter, hash }) { throw new ErroNaoImplementado('CriptoPinPort.conferir'); }
    /** @returns {Promise<{iter: number, salt: string, hash: string}>} verificador novo (sal aleatório) */
    async novoVerificador(pin) { throw new ErroNaoImplementado('CriptoPinPort.novoVerificador'); }
}
