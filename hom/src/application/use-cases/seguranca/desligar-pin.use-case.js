// @ts-nocheck
/** Desliga o PIN e a biometria. Quem chama já conferiu o PIN atual (ConferirPinUseCase). */
export class DesligarPinUseCase {
    #cofre;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort}} deps */
    constructor({ cofre }) { this.#cofre = cofre; }
    executar() {
        const est = this.#cofre.ler() || this.#cofre.novo();
        try {
            this.#cofre.gravar({ ...est, pin: null, bio: null, falhas: 0, ate: 0 });
        }
        catch {
            throw new Error('Não foi possível gravar a alteração. O PIN continua ligado.');
        }
    }
}
