// @ts-nocheck
import { CifraBackupPort } from '../../application/ports/cifra-backup.port.js';
import { cifrarBackup, envelopeDe, validarEnvelope, decifrarBackup } from './backup-cifrado.js';
/** Backup cifrado sobre a WebCrypto (as funções de backup-cifrado.js, sem alteração de algoritmo). `appVersion` entra no cabeçalho do arquivo. */
export class CifraBackupWebCrypto extends CifraBackupPort {
    #appVersion;
    /** @param {{appVersion: string|(() => string)}} deps (a função permite ler a versão só na hora de cifrar) */
    constructor({ appVersion }) { super(); this.#appVersion = appVersion; }
    envelopeDe(texto) { return envelopeDe(texto); }
    validarEnvelope(envelope) { validarEnvelope(envelope); }
    decifrar(envelope, senha) { return decifrarBackup(envelope, senha); }
    cifrar(texto, senha) { return cifrarBackup(texto, senha, typeof this.#appVersion === 'function' ? this.#appVersion() : this.#appVersion); }
}
