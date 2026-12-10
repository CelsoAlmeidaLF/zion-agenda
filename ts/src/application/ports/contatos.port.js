// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta dos contatos do celular (Contact Picker API, Chrome/Android). */
export class ContatosPort {
    suporta() { throw new ErroNaoImplementado('ContatosPort.suporta'); }
    /** @returns {Promise<Array<{name?: string[], tel?: string[]}>|null>} null se o usuário cancelou */
    async selecionar() { throw new ErroNaoImplementado('ContatosPort.selecionar'); }
    /** @returns {'indisponivel'|'permissao'|'ocupado'|'bloqueado-so'|'desconhecido'} */
    classificarErro(erro) { throw new ErroNaoImplementado('ContatosPort.classificarErro'); }
}
