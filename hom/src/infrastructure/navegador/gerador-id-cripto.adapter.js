// @ts-nocheck
import { GeradorDeId } from '../../domain/compartilhado/gerador-id.js';
/** Ids aleatórios: 9 bytes do WebCrypto em base64url (SEC-09). Sem WebCrypto, cai para Math.random (aparelho muito antigo). */
export class GeradorIdCripto extends GeradorDeId {
    novo() {
        if (globalThis.crypto?.getRandomValues) {
            const b = crypto.getRandomValues(new Uint8Array(9));
            let s = '';
            for (let i = 0; i < b.length; i++)
                s += String.fromCharCode(b[i]);
            return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        }
        return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
    }
}
