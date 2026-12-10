// @ts-nocheck
import { b64d } from './webcrypto.adapter.js';
/** Assinatura ES256 do WebAuthn vem em DER (SEQUENCE { INTEGER r, INTEGER s }); o WebCrypto quer r||s com 32 bytes cada. */
export function derParaRaw(der) {
    const u = der instanceof Uint8Array ? der : new Uint8Array(der);
    let i = 0;
    const byte = () => { if (i >= u.length)
        throw new Error('assinatura DER inválida'); return u[i++]; };
    const compr = () => { const b = byte(); if (b < 0x80)
        return b; const n = b & 0x7f; if (n < 1 || n > 2)
        throw new Error('assinatura DER inválida'); let v = 0; for (let k = 0; k < n; k++)
        v = (v << 8) | byte(); return v; };
    if (byte() !== 0x30)
        throw new Error('assinatura DER inválida');
    if (compr() !== u.length - i)
        throw new Error('assinatura DER inválida');
    const inteiro = () => {
        if (byte() !== 0x02)
            throw new Error('assinatura DER inválida');
        const n = compr();
        if (n < 1 || i + n > u.length)
            throw new Error('assinatura DER inválida');
        let v = u.subarray(i, i + n);
        i += n;
        while (v.length > 1 && v[0] === 0)
            v = v.subarray(1); // zero à esquerda (sinal) sai
        if (v.length > 32)
            throw new Error('assinatura DER inválida');
        const out = new Uint8Array(32);
        out.set(v, 32 - v.length);
        return out;
    };
    const r = inteiro(), s = inteiro();
    if (i !== u.length)
        throw new Error('assinatura DER inválida');
    const raw = new Uint8Array(64);
    raw.set(r, 0);
    raw.set(s, 32);
    return raw;
}
/**
 * Valida a assinatura de uma asserção WebAuthn com a chave pública guardada (SPKI base64).
 * Dados assinados = authenticatorData || SHA-256(clientDataJSON). ES256 (-7) e RS256 (-257).
 * @returns {Promise<boolean>} nunca lança: qualquer falha de formato ou de chave é "não confere"
 */
export async function verificarAssinatura({ alg, spki, authData, clientDataJSON, assinatura }) {
    try {
        const hashCd = new Uint8Array(await crypto.subtle.digest('SHA-256', clientDataJSON));
        const dados = new Uint8Array(authData.length + hashCd.length);
        dados.set(authData, 0);
        dados.set(hashCd, authData.length);
        const chave = b64d(spki);
        if (alg === -7) {
            const k = await crypto.subtle.importKey('spki', chave, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
            return await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, k, derParaRaw(assinatura), dados);
        }
        if (alg === -257) {
            const k = await crypto.subtle.importKey('spki', chave, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
            return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', k, assinatura, dados);
        }
        return false;
    }
    catch {
        return false;
    }
}
