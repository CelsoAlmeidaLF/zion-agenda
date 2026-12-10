// @ts-nocheck
/** Barramento de eventos síncrono. */
export class EventBus {
    #handlers = new Map(); // nome -> Set<fn>
    /** @returns {() => void} função que desinscreve */
    on(nome, handler) {
        if (typeof handler !== 'function')
            throw new TypeError('handler precisa ser função');
        if (!this.#handlers.has(nome))
            this.#handlers.set(nome, new Set());
        this.#handlers.get(nome).add(handler);
        return () => this.#handlers.get(nome)?.delete(handler);
    }
    /** Síncrono. Um handler com erro não impede os outros nem desfaz o caso de uso. */
    emit(evento) {
        for (const h of [...(this.#handlers.get(evento.nome) ?? [])]) {
            try {
                h(evento);
            }
            catch (e) {
                console.error(`[EventBus] ${evento.nome}`, e);
            }
        }
    }
}
