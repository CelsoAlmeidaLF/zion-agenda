// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta do backup cifrado (RN-44): AES-256-GCM com PBKDF2, formato versionado. Os erros são `ErroBackup` (com `senhaErrada` ou `cancelado`). */
export class CifraBackupPort {
    /** @returns {object|null} o envelope se o texto é um backup cifrado; null se é um backup em claro (v1 a v5) */
    envelopeDe(texto) { throw new ErroNaoImplementado('CifraBackupPort.envelopeDe'); }
    /** lança ErroBackup se o envelope for inválido */
    validarEnvelope(envelope) { throw new ErroNaoImplementado('CifraBackupPort.validarEnvelope'); }
    /** @returns {Promise<string>} texto em claro; lança ErroBackup com senhaErrada */
    async decifrar(envelope, senha) { throw new ErroNaoImplementado('CifraBackupPort.decifrar'); }
    /** @returns {Promise<string>} texto do arquivo cifrado */
    async cifrar(texto, senha) { throw new ErroNaoImplementado('CifraBackupPort.cifrar'); }
}
