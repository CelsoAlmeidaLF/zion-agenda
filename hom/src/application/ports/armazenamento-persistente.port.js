// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta da proteção do armazenamento contra limpeza automática (T-04). */
export class ArmazenamentoPersistentePort {
    /** @returns {Promise<boolean|'indisponivel'>} */
    async estaProtegido() { throw new ErroNaoImplementado('ArmazenamentoPersistentePort.estaProtegido'); }
    /** @returns {Promise<boolean>} o navegador concedeu? Lança se o navegador não permite pedir. */
    async pedirProtecao() { throw new ErroNaoImplementado('ArmazenamentoPersistentePort.pedirProtecao'); }
    /** pedido silencioso no boot; nunca lança */
    pedirSilencioso() { throw new ErroNaoImplementado('ArmazenamentoPersistentePort.pedirSilencioso'); }
}
