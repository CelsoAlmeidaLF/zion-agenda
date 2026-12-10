// @ts-nocheck
import { BACKUP_ITER, BACKUP_ITER_MIN, BACKUP_ITER_MAX, BACKUP_FORMATO } from '../../domain/seguranca/parametros-cripto.js';
import { ErroBackup } from '../../domain/seguranca/erro-backup.js';
import { temChaveProibida } from '../../domain/estado/validadores.js';
import { enc, dec, b64e, b64d, aleatorio, derivarChaveAes } from './webcrypto.adapter.js';
/* Backup cifrado (formato v1): PBKDF2-SHA256 1.000.000 iterações, AES-256-GCM, sal 16 B, IV 12 B, cabeçalho autenticado (AAD).
   Movido do app.js 0.8.0 sem alteração de algoritmo (revisão do Pedro). `appVersion` entra no cabeçalho do arquivo e vem injetado. */
export { ErroBackup };
export const aadBackup = (iter) => enc.encode(`${BACKUP_FORMATO}|1|PBKDF2-SHA256|${iter}|AES-256-GCM`);
export async function cifrarBackup(texto, senha, appVersion) {
    const sal = aleatorio(16), iv = aleatorio(12), iter = BACKUP_ITER, additionalData = aadBackup(iter);
    const chave = await derivarChaveAes(senha, sal, iter);
    const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData, tagLength: 128 }, chave, enc.encode(texto)));
    const volta = dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData, tagLength: 128 }, chave, ct)); // confere a ida e volta antes de entregar o arquivo
    if (volta !== texto)
        throw new ErroBackup('A conferência do backup cifrado falhou. Nada foi baixado.');
    return JSON.stringify({ formato: BACKUP_FORMATO, versao: 1, app: appVersion, kdf: { alg: 'PBKDF2-SHA256', iteracoes: iter, sal: b64e(sal) }, cifra: { alg: 'AES-256-GCM', iv: b64e(iv) }, dados: b64e(ct) }, null, 2);
}
/** null quando o arquivo não é um backup cifrado (backup antigo, em claro) */
export function envelopeDe(texto) {
    let o;
    try {
        o = JSON.parse(texto);
    }
    catch {
        return null;
    }
    return o && typeof o === 'object' && !Array.isArray(o) && o.formato === BACKUP_FORMATO ? o : null;
}
export function validarEnvelope(o) {
    const ruim = () => new ErroBackup('O arquivo de backup cifrado está corrompido ou usa parâmetros não aceitos. Nada foi alterado.');
    if (temChaveProibida(o))
        throw ruim();
    if (!Number.isInteger(o.versao) || o.versao < 1)
        throw ruim();
    if (o.versao > 1)
        throw new ErroBackup('Este backup cifrado foi criado por uma versão mais nova do ZION Agenda. Atualize o app para abri-lo. Nada foi alterado.');
    try {
        const it = o.kdf?.iteracoes;
        if (o.kdf?.alg !== 'PBKDF2-SHA256' || o.cifra?.alg !== 'AES-256-GCM' || !Number.isInteger(it) || it < BACKUP_ITER_MIN || it > BACKUP_ITER_MAX)
            throw 0;
        if (b64d(o.kdf.sal).length !== 16 || b64d(o.cifra.iv).length !== 12 || b64d(o.dados).length < 17)
            throw 0;
    }
    catch {
        throw ruim();
    }
}
export async function decifrarBackup(o, senha) {
    const iter = o.kdf.iteracoes;
    try {
        const chave = await derivarChaveAes(senha, b64d(o.kdf.sal), iter);
        const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64d(o.cifra.iv), additionalData: aadBackup(iter), tagLength: 128 }, chave, b64d(o.dados));
        return dec.decode(pt);
    }
    catch {
        throw new ErroBackup('Senha incorreta, ou o arquivo foi alterado.', { senhaErrada: true });
    } // GCM não distingue as duas coisas, e não deve
}
