// @ts-nocheck
/** Fato ocorrido, imutável. Quem emite é sempre um caso de uso (ou a unidade de trabalho), depois de gravar. */
export class EventoDeDominio {
    /**
     * @param {string} nome ocorridoEm um valor de EVENTOS
     * @param {object} dados dados do fato (congelados)
     * @param {string} ocorridoEm ISO-8601, vindo do Relogio
     */
    constructor(nome, dados = {}, ocorridoEm) {
        this.nome = nome;
        this.dados = Object.freeze({ ...dados });
        this.ocorridoEm = ocorridoEm;
        Object.freeze(this);
    }
}
