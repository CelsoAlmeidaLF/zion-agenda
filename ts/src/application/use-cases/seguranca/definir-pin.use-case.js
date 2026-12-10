// @ts-nocheck
/** Grava um PIN novo (ativar ou trocar). A validação do formato e a confirmação "digite de novo" são da tela/PoliticaDePin. */
export class DefinirPinUseCase {
    #cofre;
    #cripto;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort, cripto: import('../../ports/cripto-pin.port.js').CriptoPinPort}} deps */
    constructor({ cofre, cripto }) { this.#cofre = cofre; this.#cripto = cripto; }
    /** @param {string} pin @param {{troca?: boolean}} [opcoes] troca=true só depois de conferir o PIN atual (ZA-SEC-04: sem isso, um PIN existente nunca é sobrescrito) */
    async executar(pin, { troca = false } = {}) {
        const verificador = await this.#cripto.novoVerificador(pin);
        const ant = this.#cofre.ler();
        if (ant?.pin && !troca)
            throw new Error('Já existe um PIN neste aparelho. Para trocar, confirme o PIN atual.');
        const base = ant && !ant.corrompido ? ant : this.#cofre.novo();
        try {
            this.#cofre.gravar({ ...base, pin: verificador, falhas: 0, ate: 0 });
        }
        catch {
            throw new Error('Não foi possível guardar o PIN neste aparelho (falta de espaço?). O bloqueio NÃO foi ativado.');
        }
    }
}
