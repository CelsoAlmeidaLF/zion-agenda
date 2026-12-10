// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
export class SalvarServicoUseCase extends CasoDeUsoBase {
    #servicos;
    constructor({ servicos, ...base }) { super(base); this.#servicos = servicos; }
    executar(dados, id = null) { return this.transacao(() => this.#servicos.salvar(dados, id)); }
}
export class AtivarServicoUseCase extends CasoDeUsoBase {
    #servicos;
    constructor({ servicos, ...base }) { super(base); this.#servicos = servicos; }
    executar(id, ativo) { return this.transacao(() => this.#servicos.ativar(id, ativo)); }
}
export class ExcluirServicoUseCase extends CasoDeUsoBase {
    #servicos;
    constructor({ servicos, ...base }) { super(base); this.#servicos = servicos; }
    executar(id) { return this.transacao(() => this.#servicos.excluir(id)); }
}
