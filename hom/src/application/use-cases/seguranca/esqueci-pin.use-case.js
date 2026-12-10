// @ts-nocheck
/**
 * "Esqueci o PIN": não existe recuperação do PIN. Apaga TUDO deste aparelho (inclusive cópia automática e resgates: senão seriam uma
 * porta dos fundos). O único caminho depois é importar um backup (RN-46).
 */
export class EsqueciPinUseCase {
    #repositorio;
    #cofre;
    /** @param {{repositorio: import('../../ports/repositorio-estado.port.js').RepositorioEstadoPort, cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort}} deps */
    constructor({ repositorio, cofre }) { this.#repositorio = repositorio; this.#cofre = cofre; }
    executar() { this.#cofre.zerarMemoria(); this.#repositorio.apagarTudoDoApp(); }
}
