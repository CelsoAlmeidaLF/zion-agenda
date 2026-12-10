// @ts-nocheck
/**
 * Sessão da tranca do app: o que na 0.8.0 eram as variáveis `bloqueado`, `ultimaAtividade`, `pinEmConferencia` e `bioEmCurso`.
 * Só guarda o estado (a tela de bloqueio desenha, os casos de uso de PIN conferem). Um objeto só, injetado em quem precisa.
 */
export class SessaoDeBloqueio {
    /** o app está trancado (a tela de PIN está na frente) */
    bloqueado = false;
    /** instante (ms) da última interação, para o "bloquear sozinho depois de N minutos" */
    ultimaAtividade;
    /** uma conferência de PIN está em andamento (impede dois envios) */
    pinEmConferencia = false;
    pinDerivando = false;
    /** uma verificação de biometria está em andamento */
    bioEmCurso = false;
    #agoraMs;
    /** @param {{agoraMs: () => number}} deps */
    constructor({ agoraMs }) { this.#agoraMs = agoraMs; this.ultimaAtividade = agoraMs(); }
    /** registra interação do usuário (não conta com o app trancado) */
    registrarAtividade() { if (!this.bloqueado)
        this.ultimaAtividade = this.#agoraMs(); }
    /** @param {{pin?: object, corrompido?: boolean, minutos?: number}|null} est estado do cofre @returns {boolean} está na hora de trancar? */
    devePrecisarTrancar(est) {
        if (this.bloqueado)
            return false;
        if (!est || !(est.pin || est.corrompido))
            return false;
        return !!est.corrompido || (est.minutos > 0 && this.#agoraMs() - this.ultimaAtividade >= est.minutos * 60000);
    }
}
