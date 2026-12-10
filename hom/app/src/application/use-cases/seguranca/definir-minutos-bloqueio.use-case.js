// @ts-nocheck
/** "Bloquear sozinho depois de N minutos" (RN-43). Só vale com PIN ligado. */
export class DefinirMinutosBloqueioUseCase {
    #cofre;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort}} deps */
    constructor({ cofre }) { this.#cofre = cofre; }
    /** @returns {'sem-pin'|'ok'|'falhou'} */
    executar(minutos) {
        const est = this.#cofre.ler();
        if (!est?.pin)
            return 'sem-pin';
        try {
            this.#cofre.gravar({ ...est, minutos });
            return 'ok';
        }
        catch {
            return 'falhou';
        }
    }
}
