// @ts-nocheck
/** Leituras de clientes, equipe e serviços para as telas. Não mudam o estado. */
export class ConsultasCadastros {
    #estado;
    #clientes;
    #equipe;
    #servicos;
    #comissoes;
    /** @param {{estado: object, clientes: object, equipe: object, servicos: object, comissoes: object}} deps */
    constructor({ estado, clientes, equipe, servicos, comissoes }) { this.#estado = estado; this.#clientes = clientes; this.#equipe = equipe; this.#servicos = servicos; this.#comissoes = comissoes; }
    saldoCliente(clienteId) { return this.#clientes.saldo(clienteId); }
    /** clientes que casam com o termo (nome ou telefone), por nome */
    buscarClientes(termo) { return this.#clientes.buscar(termo); }
    clienteEmUso(clienteId) { return this.#clientes.emUso(clienteId); }
    servicosDoProf(profId) { return this.#equipe.servicosDoProf(profId); }
    futurosAbertosDoProf(profId) { return this.#equipe.futurosAbertosDoProf(profId); }
    servicoUsado(servicoId) { return this.#servicos.servicoUsado(servicoId); }
    saldoProf(profId) { return this.#comissoes.saldo(profId); }
    pctEfetivo(profId, servicoId) { return this.#comissoes.pctEfetivo(profId, servicoId); }
}
