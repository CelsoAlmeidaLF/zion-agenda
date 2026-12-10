// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/**
 * Porta de persistência do estado. Hoje: localStorage (adaptador em infrastructure/persistencia). Amanhã: IndexedDB ou API (ADR-001),
 * sem tocar no domínio. Os métodos só falam de TEXTO e de revisão: validar e migrar é do domínio.
 */
export class RepositorioEstadoPort {
    /** @returns {{raw: string|null, chave: 'atual'|'antiga'}} texto bruto guardado. Lança se o armazenamento está ilegível. */
    lerBruto() { throw new ErroNaoImplementado('RepositorioEstadoPort.lerBruto'); }
    /** @returns {number} revisão gravada junto com o texto bruto (0 se não houver) */
    revisaoDe(raw) { throw new ErroNaoImplementado('RepositorioEstadoPort.revisaoDe'); }
    /**
     * Grava os dados com revisão+1 se o armazenamento ainda está na revisão que esta aba carregou.
     * @returns {{status: 'ok', rev: number} | {status: 'conflito-aba'}} lança se a gravação falhar
     */
    gravar(dados, revCarregada) { throw new ErroNaoImplementado('RepositorioEstadoPort.gravar'); }
    /** Remove a chave antiga depois do primeiro save bom (T-04). @returns {boolean} */
    removerChaveAntiga() { throw new ErroNaoImplementado('RepositorioEstadoPort.removerChaveAntiga'); }
    /** Guarda uma cópia do texto ilegível e devolve o nome da cópia (ou null). */
    guardarResgate(raw) { throw new ErroNaoImplementado('RepositorioEstadoPort.guardarResgate'); }
    /** @returns {boolean} */
    guardarCopiaAutomatica(motivo, conteudo) { throw new ErroNaoImplementado('RepositorioEstadoPort.guardarCopiaAutomatica'); }
    /** @returns {boolean} */
    temCopiaAutomatica() { throw new ErroNaoImplementado('RepositorioEstadoPort.temCopiaAutomatica'); }
    /** @returns {{em: string, motivo: string, dados: string|object}|null} */
    lerCopiaAutomatica() { throw new ErroNaoImplementado('RepositorioEstadoPort.lerCopiaAutomatica'); }
    /** @returns {object} metadados de conveniência (lastBackup, since) */
    lerMeta() { throw new ErroNaoImplementado('RepositorioEstadoPort.lerMeta'); }
    gravarMeta(patch) { throw new ErroNaoImplementado('RepositorioEstadoPort.gravarMeta'); }
    /** Grava texto bruto na chave de dados (reversão de restauração). Lança se falhar. */
    gravarBruto(raw) { throw new ErroNaoImplementado('RepositorioEstadoPort.gravarBruto'); }
    /** @returns {string|null} texto bruto atual da chave de dados */
    lerBrutoAtual() { throw new ErroNaoImplementado('RepositorioEstadoPort.lerBrutoAtual'); }
    /** Apaga TUDO do app neste aparelho (dados, cópia, resgates, meta, PIN). Usado por "Esqueci o PIN". */
    apagarTudoDoApp() { throw new ErroNaoImplementado('RepositorioEstadoPort.apagarTudoDoApp'); }
}
