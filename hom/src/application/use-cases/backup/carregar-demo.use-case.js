// @ts-nocheck
import { EVENTOS } from '../../eventos/nomes-eventos.js';
import { EventoDeDominio } from '../../eventos/evento-de-dominio.js';
/** B-02: dados de exemplo só atrás de `?demo=1`, com confirmação e cópia automática antes. Com o app trancado ou a base bloqueada, não faz nada. */
export class CarregarDemoUseCase {
    #estado;
    #uow;
    #repositorio;
    #demo;
    #sessao;
    #bus;
    #relogio;
    /** @param {{demo: import('../../ports/dados-demo.port.js').DadosDemoPort}} deps */
    constructor({ estado, uow, repositorio, demo, sessao, bus, relogio }) { this.#estado = estado; this.#uow = uow; this.#repositorio = repositorio; this.#demo = demo; this.#sessao = sessao; this.#bus = bus; this.#relogio = relogio; }
    /** @param {{confirmar: () => Promise<boolean>}} ganchos confirmar só é chamado quando já há dados @returns {Promise<'ignorado'|'cancelado'|'sem-espaco'|'ok'|'falhou'>} */
    async executar({ confirmar }) {
        const e = this.#estado, db = e.db;
        if (e.locked || this.#sessao.bloqueado)
            return 'ignorado'; // com o app trancado, a URL ?demo=1 não pode apagar dados
        if (db.clientes.length || db.agendamentos.length || db.movimentos.length) {
            if (!(await confirmar()))
                return 'cancelado';
            if (!this.#repositorio.guardarCopiaAutomatica('antes-da-demo', JSON.stringify(e.db)))
                return 'sem-espaco';
        }
        const antes = e.db;
        try {
            this.#demo.montar();
            if (!this.#uow.salvar())
                throw new Error('save');
        }
        catch {
            if (!e.conflitoAba)
                e.db = antes;
            return 'falhou';
        }
        this.#bus.emit(new EventoDeDominio(EVENTOS.ESTADO_SUBSTITUIDO, { origem: 'demo' }, this.#relogio.agoraIso()));
        return 'ok';
    }
}
