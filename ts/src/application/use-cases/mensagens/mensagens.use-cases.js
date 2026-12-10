// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
/** Criar ou editar um modelo de mensagem. `validar` roda antes (a tela mostra o erro no campo). */
export class SalvarModeloMensagemUseCase extends CasoDeUsoBase {
    #mensagens;
    constructor({ mensagens, ...base }) { super(base); this.#mensagens = mensagens; }
    validar(dados, idAtual = null) { return this.#mensagens.validarModelo(dados, idAtual); }
    /** @returns {{id: string, novo: boolean}} */
    executar(dados, idAtual = null) {
        const m = this.transacao(() => this.#mensagens.salvarModelo(dados, idAtual));
        return { id: m.id, novo: !idAtual };
    }
}
export class ExcluirModeloMensagemUseCase extends CasoDeUsoBase {
    #mensagens;
    constructor({ mensagens, ...base }) { super(base); this.#mensagens = mensagens; }
    executar(id) { return this.transacao(() => this.#mensagens.excluirModelo(id)); }
}
/** O WhatsApp foi aberto para o cliente: grava só a data de hoje (nunca o texto). */
export class RegistrarMensagemAbertaUseCase extends CasoDeUsoBase {
    #mensagens;
    constructor({ mensagens, ...base }) { super(base); this.#mensagens = mensagens; }
    executar(clienteId) { return this.transacao(() => this.#mensagens.registrarAbertura(clienteId)); }
}
