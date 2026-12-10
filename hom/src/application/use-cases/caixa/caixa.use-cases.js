// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
export class LancarMovimentoUseCase extends CasoDeUsoBase {
    #caixa;
    constructor({ caixa, ...base }) { super(base); this.#caixa = caixa; }
    executar(movimento) { return this.transacao(() => this.#caixa.lancarMovimento(movimento)); }
}
export class DefinirCaixaInicialUseCase extends CasoDeUsoBase {
    #caixa;
    constructor({ caixa, ...base }) { super(base); this.#caixa = caixa; }
    executar(data, valor) { return this.transacao(() => this.#caixa.definirValorInicial(data, valor)); }
}
