// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
/** Cadastrar ou editar cliente. `validar` roda antes (a tela mostra o erro no campo); `executar` grava e devolve o id. */
export class SalvarClienteUseCase extends CasoDeUsoBase {
    #clientes;
    constructor({ clientes, ...base }) { super(base); this.#clientes = clientes; }
    /** @returns {string} o aniversário normalizado */
    validar(dados, idAtual = null) { return this.#clientes.validarCadastro(dados, idAtual); }
    /** @returns {{id: string, novo: boolean}} */
    executar(dados, idAtual = null) {
        const aniversario = this.validar(dados, idAtual);
        if (idAtual) {
            this.transacao(() => this.#clientes.editar(idAtual, { ...dados, aniversario }));
            return { id: idAtual, novo: false };
        }
        return { id: this.transacao(() => this.#clientes.cadastrar({ ...dados, aniversario }).id), novo: true };
    }
}
export class ExcluirClienteUseCase extends CasoDeUsoBase {
    #clientes;
    constructor({ clientes, ...base }) { super(base); this.#clientes = clientes; }
    /** cliente com agendamento, fechamento ou conta corrente não pode ser excluído */
    emUso(id) { return this.#clientes.emUso(id); }
    executar(id) { return this.transacao(() => this.#clientes.excluir(id)); }
}
export class AdicionarCreditoUseCase extends CasoDeUsoBase {
    #clientes;
    constructor({ clientes, ...base }) { super(base); this.#clientes = clientes; }
    executar(clienteId, valor, forma, desc) { return this.transacao(() => this.#clientes.adicionarCredito(clienteId, valor, forma, desc)); }
}
