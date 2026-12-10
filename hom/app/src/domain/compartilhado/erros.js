// @ts-nocheck
// Erros do domínio. Mensagens ao usuário são em português e saem exatamente como na 0.8.0.
/** Regra de negócio violada. `campo` diz qual campo da tela deve receber o foco (substitui o antigo `falha(msg, campo)`). */
export class ErroDeDominio extends Error {
    /** @param {string} mensagem @param {{campo?: string}} [extra] */
    constructor(mensagem, { campo } = {}) {
        super(mensagem);
        this.name = 'ErroDeDominio';
        this.campo = campo;
    }
}
/** Dado persistido ou importado que não passa pela validação do esquema (backup recusado, base ilegível). */
export class DadosInvalidos extends Error {
}
/** Método de porta ou de classe base abstrata que a implementação concreta esqueceu de sobrescrever. */
export class ErroNaoImplementado extends Error {
    /** @param {string} nome ex.: 'RepositorioEstadoPort.carregar' */
    constructor(nome) {
        super(`${nome} não implementado`);
        this.name = 'ErroNaoImplementado';
    }
}
/** Atalho para a regra violada de um campo da tela (legado: falha). */
export const falha = (mensagem, campo) => new ErroDeDominio(mensagem, { campo });
