// @ts-nocheck
import { CriptoPinPort } from '../../application/ports/cripto-pin.port.js';
import { SEG_PIN_ITER } from '../../domain/seguranca/parametros-cripto.js';
import { aleatorio, b64d, b64e, derivarBits, iguais } from './webcrypto.adapter.js';
/** PBKDF2-SHA256, 600.000 iterações, sal de 16 bytes (sem alteração em relação à 0.8.0). */
export class CriptoPinWebCrypto extends CriptoPinPort {
    async conferir(pin, { salt, iter, hash }) { return iguais(await derivarBits(pin, b64d(salt), iter), b64d(hash)); }
    async novoVerificador(pin) { const sal = aleatorio(16), hash = await derivarBits(pin, sal, SEG_PIN_ITER); return { iter: SEG_PIN_ITER, salt: b64e(sal), hash: b64e(hash) }; }
}
