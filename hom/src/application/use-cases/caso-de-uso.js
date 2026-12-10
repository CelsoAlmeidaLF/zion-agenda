// @ts-nocheck
import { EventoDeDominio } from '../eventos/evento-de-dominio.js';
/**
 * Base dos casos de uso que mudam o estado: abre a unidade de trabalho e emite o evento DEPOIS da gravação (rollback nunca vaza evento).
 * Um caso de uso por intenção do usuário; a tela só lê o formulário, pede as confirmações e chama `executar`.
 */
export class CasoDeUsoBase {
    #uow;
    #bus;
    #relogio;
    /** @param {{uow: import('../estado/unidade-de-trabalho.js').UnidadeDeTrabalho, bus: import('../eventos/event-bus.js').EventBus, relogio: import('../../domain/compartilhado/relogio.js').Relogio}} deps */
    constructor({ uow, bus, relogio }) { this.#uow = uow; this.#bus = bus; this.#relogio = relogio; }
    /** executa `fn` numa transação (grava e desfaz em erro) */
    transacao(fn) { return this.#uow.executar(fn); }
    emitir(nome, dados = {}) { this.#bus.emit(new EventoDeDominio(nome, dados, this.#relogio.agoraIso())); }
}
