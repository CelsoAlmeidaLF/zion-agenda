// @ts-nocheck
import { estadoVazio } from '../../../domain/estado/estado-inicial.js';
import { EVENTOS } from '../../eventos/nomes-eventos.js';
import { EventoDeDominio } from '../../eventos/evento-de-dominio.js';
/** Tela de recuperação: "Começar com base vazia". O conteúdo original NÃO é apagado (fica no resgate); sem resgate, o texto é baixado antes. */
export class ComecarVazioUseCase {
    #estado;
    #uow;
    #arquivos;
    #sessao;
    #bus;
    #relogio;
    constructor({ estado, uow, arquivos, sessao, bus, relogio }) { this.#estado = estado; this.#uow = uow; this.#arquivos = arquivos; this.#sessao = sessao; this.#bus = bus; this.#relogio = relogio; }
    /** @param {{confirmar: () => Promise<boolean>}} ganchos @returns {Promise<'ignorado'|'cancelado'|'ok'|'falhou'>} */
    async executar({ confirmar }) {
        const e = this.#estado;
        if (this.#sessao.bloqueado || !e.locked)
            return 'ignorado';
        if (!(await confirmar()))
            return 'cancelado';
        if (e.locked.raw != null && !e.locked.resgate)
            this.#arquivos.baixar(e.locked.raw, `zion-agenda-dados-originais-${this.#relogio.hoje()}.json`);
        const l = e.locked;
        e.locked = null;
        e.db = estadoVazio();
        if (!this.#uow.salvar()) {
            e.locked = l;
            e.db = estadoVazio();
            return 'falhou';
        }
        this.#bus.emit(new EventoDeDominio(EVENTOS.ESTADO_SUBSTITUIDO, { origem: 'comecar-vazio' }, this.#relogio.agoraIso()));
        return 'ok';
    }
}
