// @ts-nocheck
/**
 * Ticket em MEMÓRIA, de uso único e validade curta, que autoriza o passo "PIN novo" depois de provar o código ou a biometria (SPEC-002, seção 3).
 * Nunca é gravado. É descartado ao bloquear, ao sair da tela e ao ser consumido.
 */
export const VALIDADE_TICKET_MS = 5 * 60 * 1000;
export class EmissorDeTicket {
    #atual = null;
    #agoraMs;
    #token;
    /** @param {{agoraMs: () => number, token: () => string}} deps */
    constructor({ agoraMs, token }) { this.#agoraMs = agoraMs; this.#token = token; }
    emitir(dados) { const t = this.#token(); this.#atual = { t, dados, ate: this.#agoraMs() + VALIDADE_TICKET_MS }; return t; }
    /** @returns {object|null} os dados, uma única vez; null se desconhecido, expirado ou já usado */
    consumir(t) {
        const a = this.#atual;
        this.#atual = null;
        return a && typeof t === 'string' && t === a.t && this.#agoraMs() <= a.ate ? a.dados : null;
    }
    invalidar() { this.#atual = null; }
    ativo() { return !!this.#atual && this.#agoraMs() <= this.#atual.ate; }
}
