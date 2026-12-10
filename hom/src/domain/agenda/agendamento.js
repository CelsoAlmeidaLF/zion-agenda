// @ts-nocheck
/** Entidade que envolve o registro de db.agendamentos (o registro não é copiado: o estado v5 continua sendo um objeto simples). */
export class Agendamento {
    #r;
    /** @param {object} registro o próprio objeto de db.agendamentos */
    constructor(registro) { this.#r = registro; }
    get registro() { return this.#r; }
    get id() { return this.#r.id; }
    get fim() { return this.#r.inicio + this.#r.duracao; }
    get estaFechado() { return !!this.#r.fechamentoId; }
    get estaCancelado() { return this.#r.status === 'cancelado'; }
    get estaAberto() { return !this.estaFechado && !this.estaCancelado; }
    /** encostar não é sobrepor (RN-02) */
    sobrepoe(inicio, fim) { return this.#r.inicio < fim && inicio < this.fim; }
}
