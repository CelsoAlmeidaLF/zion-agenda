// @ts-nocheck
import { ArmazenamentoPersistentePort } from '../../application/ports/armazenamento-persistente.port.js';
/** navigator.storage.persisted/persist (T-04). */
export class ArmazenamentoPersistenteNavegador extends ArmazenamentoPersistentePort {
    async estaProtegido() {
        try {
            return navigator.storage?.persisted ? await navigator.storage.persisted() : 'indisponivel';
        }
        catch {
            return 'indisponivel';
        }
    }
    async pedirProtecao() {
        if (!navigator.storage?.persist)
            throw Object.assign(new Error('Este navegador não permite pedir proteção do armazenamento.'), { naoSuportado: true });
        return navigator.storage.persist();
    }
    pedirSilencioso() { try {
        navigator.storage?.persist?.().catch(() => { });
    }
    catch { /* sem suporte */ } }
}
