// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
import { EVENTOS } from '../../eventos/nomes-eventos.js';
/** Agendar um atendimento; com `novoCliente` o cadastro rápido e o agendamento entram na MESMA transação (B-07: se der conflito, nada é criado). */
export class AgendarAtendimentoUseCase extends CasoDeUsoBase {
    #agenda;
    #clientes;
    constructor({ agenda, clientes, ...base }) { super(base); this.#agenda = agenda; this.#clientes = clientes; }
    /** valida o cadastro rápido antes da tela pedir as confirmações de data passada */
    validarNovoCliente(novoCliente) { this.#clientes.validarNovoNoAgendamento(novoCliente); }
    /** @param {{clienteId?: string, novoCliente?: {nome: string, tel: string}, data: string, profId: string, servicoId: string, inicio: number, status: string}} e */
    executar({ clienteId, novoCliente = null, data, profId, servicoId, inicio, status }) {
        const ag = this.transacao(() => {
            const cid = novoCliente ? this.#clientes.cadastrar({ nome: novoCliente.nome, tel: novoCliente.tel, obs: '' }).id : clienteId;
            return this.#agenda.criarAgendamento({ data, clienteId: cid, profId, servicoId, inicio, status });
        });
        this.emitir(EVENTOS.AGENDAMENTO_CRIADO, { id: ag.id, data: ag.data });
        return ag;
    }
}
export class EditarAgendamentoUseCase extends CasoDeUsoBase {
    #agenda;
    constructor({ agenda, ...base }) { super(base); this.#agenda = agenda; }
    /** @param {string} id @param {{data: string, inicio: number, profId: string, servicoId: string, preco: number}} dados */
    executar(id, dados) {
        const a = this.transacao(() => this.#agenda.editarAgendamento(id, dados));
        this.emitir(EVENTOS.AGENDAMENTO_REMARCADO, { id: a.id, data: a.data });
        return a;
    }
}
export class MudarStatusUseCase extends CasoDeUsoBase {
    #agenda;
    constructor({ agenda, ...base }) { super(base); this.#agenda = agenda; }
    executar(id, status) {
        const r = this.transacao(() => this.#agenda.mudarStatus(id, status));
        this.emitir(EVENTOS.AGENDAMENTO_STATUS_ALTERADO, { id, status });
        return r;
    }
}
export class ExcluirItemComandaUseCase extends CasoDeUsoBase {
    #agenda;
    constructor({ agenda, ...base }) { super(base); this.#agenda = agenda; }
    executar(id) { const r = this.transacao(() => this.#agenda.excluirItem(id)); this.emitir(EVENTOS.AGENDAMENTO_EXCLUIDO, { id }); return r; }
}
/** Salvar bloqueio (RN-23/24): `verificar` valida e lista os atendimentos já marcados no horário (a tela avisa, RN-24); `executar` grava. */
export class SalvarBloqueioUseCase extends CasoDeUsoBase {
    #agenda;
    constructor({ agenda, ...base }) { super(base); this.#agenda = agenda; }
    /** @returns {{bloqueio: object, conflitos: object[]}} lança ErroDeDominio se inválido */
    verificar(dados, atual = null) { const bloqueio = this.#agenda.validarBloqueio(dados, atual); return { bloqueio, conflitos: this.#agenda.agendamentosNoBloqueio(bloqueio) }; }
    executar(dados, id = null) { const r = this.transacao(() => this.#agenda.salvarBloqueio(dados, id)); this.emitir(EVENTOS.BLOQUEIO_SALVO, { id }); return r; }
}
export class RemoverBloqueioUseCase extends CasoDeUsoBase {
    #agenda;
    constructor({ agenda, ...base }) { super(base); this.#agenda = agenda; }
    executar(id) { const r = this.transacao(() => this.#agenda.removerBloqueio(id)); this.emitir(EVENTOS.BLOQUEIO_REMOVIDO, { id }); return r; }
}
