// @ts-nocheck
/**
 * Lê o texto de um arquivo de backup: em claro (v1 a v5) devolve como está; cifrado pede a senha pela tela (`pedirSenha`) e decifra.
 * Os erros são `ErroBackup` (envelope inválido, senha incorreta, cancelado).
 */
export class AbrirBackupUseCase {
    #cifra;
    /** @param {{cifra: import('../../ports/cifra-backup.port.js').CifraBackupPort}} deps */
    constructor({ cifra }) { this.#cifra = cifra; }
    /** @param {string} texto @param {(envelope: object) => Promise<string>} pedirSenha devolve o texto decifrado (a tela abre o diálogo de senha) */
    async executar(texto, pedirSenha) {
        const env = this.#cifra.envelopeDe(texto);
        if (!env)
            return texto;
        this.#cifra.validarEnvelope(env);
        return pedirSenha(env);
    }
}
