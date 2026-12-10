// @ts-nocheck
export const MINUTOS_OPCOES = Object.freeze([1, 5, 15, 30, 0]); // 0 = nunca (só pede o PIN quando o app é aberto)
export const MINUTOS_PADRAO = 5;
export const TENTATIVAS_LIVRES = 5;
export const ESPERAS_S = Object.freeze([30, 60, 300, 900, 1800]);
export const PIN_FRACO = /^(\d)\1{5}$|^(?:012345|123456|234567|345678|456789|567890|098765|987654|876543|765432|654321|543210)$|^(\d\d)\2\2$|^(\d\d\d)\3$/;
/** Regras do PIN de 6 números: formato, PIN fraco e espera após falhas (RN-41 a RN-43). Funções puras, sem relógio nem armazenamento. */
export class PoliticaDePin {
    /** @returns {string} '' se o PIN novo é aceito; senão a mensagem */
    static validarNovo(pin) {
        if (!/^\d{6}$/.test(pin))
            return 'O PIN tem exatamente 6 números.';
        if (PIN_FRACO.test(pin))
            return 'Esse PIN é fácil de adivinhar (como 123456 ou 111111). Escolha outro.';
        return '';
    }
    /** ms de espera que ainda faltam; o teto garante que um relógio adiantado nunca trava para sempre */
    static esperaMs(est, agoraMs) {
        return est.falhas >= TENTATIVAS_LIVRES ? Math.max(0, Math.min(est.ate - agoraMs, ESPERAS_S[ESPERAS_S.length - 1] * 1000)) : 0;
    }
    /** conta uma falha em `est` (muta) e, a partir da 5a seguida, fixa a espera (30 s, 1, 5, 15, 30 min) */
    static registrarFalha(est, agoraMs) {
        est.falhas += 1;
        if (est.falhas >= TENTATIVAS_LIVRES)
            est.ate = agoraMs + ESPERAS_S[Math.min(est.falhas - TENTATIVAS_LIVRES, ESPERAS_S.length - 1)] * 1000;
        return est;
    }
    /** "45 s" ou "2 min 30 s" (legado: fmtEspera) */
    static formatarEspera(ms) { const s = Math.ceil(ms / 1000); return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min${s % 60 ? ` ${s % 60} s` : ''}`; }
}
