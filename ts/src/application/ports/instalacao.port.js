// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta da instalação do app (PWA). */
export class InstalacaoPort {
    jaInstalado() { throw new ErroNaoImplementado('InstalacaoPort.jaInstalado'); }
    podeInstalar() { throw new ErroNaoImplementado('InstalacaoPort.podeInstalar'); }
    async instalar() { throw new ErroNaoImplementado('InstalacaoPort.instalar'); }
    /** @param {(evento: 'instalavel'|'instalado') => void} ouvinte */
    aoMudar(ouvinte) { throw new ErroNaoImplementado('InstalacaoPort.aoMudar'); }
}
