// @ts-nocheck
/** Marca o fluxo de primeiro acesso como feito (ou pulado): não volta a abrir. */
export class MarcarPrimeiroAcessoFeitoUseCase {
    #repositorio;
    constructor({ repositorio }) { this.#repositorio = repositorio; }
    executar() { this.#repositorio.gravarMeta({ onboardingFeito: true }); }
}
/** Guarda a data do primeiro uso (o lembrete de backup conta a partir dela quando nunca houve backup). */
export class RegistrarPrimeiroUsoUseCase {
    #repositorio;
    #relogio;
    constructor({ repositorio, relogio }) { this.#repositorio = repositorio; this.#relogio = relogio; }
    executar() { if (!this.#repositorio.lerMeta().since)
        this.#repositorio.gravarMeta({ since: this.#relogio.hoje() }); }
}
