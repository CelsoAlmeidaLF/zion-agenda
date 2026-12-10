// @ts-nocheck
/** Erro do backup (cifrado ou não): `senhaErrada` quando a senha não abre o arquivo, `cancelado` quando o usuário desistiu. A mensagem é para o usuário. */
export class ErroBackup extends Error {
    constructor(msg, extra = {}) { super(msg); Object.assign(this, extra); }
}
