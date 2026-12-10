// @ts-nocheck
/* Primitivas de WebCrypto, sem dependência externa. Movidas do app.js 0.8.0 SEM alteração de algoritmo (revisão do Pedro). */
export const enc = new TextEncoder(), dec = new TextDecoder('utf-8', { fatal: true });
export const b64e = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000)
    s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
export const b64d = (s) => { if (typeof s !== 'string' || s.length % 4 || !/^[A-Za-z0-9+/]*={0,2}$/.test(s))
    throw new Error('base64 inválido'); return Uint8Array.from(atob(s), (c) => c.charCodeAt(0)); };
export const b64url = (u8) => b64e(u8).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const aleatorio = (n) => crypto.getRandomValues(new Uint8Array(n));
/** comparação em tempo constante */
export const iguais = (a, b) => { if (a.length !== b.length)
    return false; let d = 0; for (let i = 0; i < a.length; i++)
    d |= a[i] ^ b[i]; return d === 0; };
export const normSenha = (t) => String(t).normalize('NFKC');
export async function baseKdf(texto) { return crypto.subtle.importKey('raw', enc.encode(normSenha(texto)), 'PBKDF2', false, ['deriveBits', 'deriveKey']); }
export async function derivarBits(texto, sal, iter) { return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, await baseKdf(texto), 256)); }
export async function derivarChaveAes(senha, sal, iter) { return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: iter }, await baseKdf(senha), { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']); }
export async function sha256Hex(texto) {
    const buf = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(String(texto ?? ''))));
    return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}
