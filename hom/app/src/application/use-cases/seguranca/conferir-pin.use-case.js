// @ts-nocheck
import { PoliticaDePin, TENTATIVAS_LIVRES } from '../../../domain/seguranca/politica-pin.js';
/**
 * Confere o PIN contando a tentativa (RN-42). Resultado: {ok:true} ou {ok:false, msg, espera?, curto?}.
 * ORDEM OBRIGATÓRIA: a falha é gravada ANTES de derivar o hash (fechar a aba no meio da conferência não zera a contagem).
 * Compartilhado pela tela de bloqueio, trocar e desligar. Lógica movida do app.js 0.8.0 sem alteração (revisão do Pedro).
 */
export class ConferirPinUseCase {
    #cofre;
    #cripto;
    #relogioMs;
    #derivando = false;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort, cripto: import('../../ports/cripto-pin.port.js').CriptoPinPort, agoraMs: () => number}} deps */
    constructor({ cofre, cripto, agoraMs }) { this.#cofre = cofre; this.#cripto = cripto; this.#relogioMs = agoraMs; }
    async executar(pin) {
        if (this.#derivando)
            return { ok: false, msg: 'Aguarde a conferência em andamento.' };
        const est = this.#cofre.ler();
        if (!est)
            return { ok: true };
        if (est.corrompido)
            return { ok: false, msg: 'A configuração do bloqueio está ilegível neste aparelho. Use "Esqueci o PIN".' };
        if (!est.pin)
            return { ok: true };
        const espera = PoliticaDePin.esperaMs(est, this.#relogioMs());
        if (espera > 0)
            return { ok: false, espera, msg: `Muitas tentativas erradas. Aguarde ${PoliticaDePin.formatarEspera(espera)} para tentar de novo.`, curto: 'Muitas tentativas erradas.' };
        if (!/^\d{6}$/.test(pin))
            return { ok: false, msg: 'Digite os 6 números do PIN.' };
        this.#derivando = true;
        try {
            PoliticaDePin.registrarFalha(est, this.#relogioMs());
            this.#cofre.gravarFalha(est);
            if (await this.#cripto.conferir(pin, est.pin)) {
                this.#cofre.registrarAcerto(est);
                return { ok: true };
            }
            if (est.falhas < TENTATIVAS_LIVRES)
                return { ok: false, msg: `PIN incorreto. Mais ${TENTATIVAS_LIVRES - est.falhas} tentativa${TENTATIVAS_LIVRES - est.falhas > 1 ? 's' : ''} antes de uma espera.` };
            const espera2 = PoliticaDePin.esperaMs(est, this.#relogioMs());
            return { ok: false, espera: espera2, msg: `PIN incorreto. Aguarde ${PoliticaDePin.formatarEspera(espera2)} para tentar de novo.`, curto: 'PIN incorreto.' };
        }
        finally {
            this.#derivando = false;
        }
    }
}
