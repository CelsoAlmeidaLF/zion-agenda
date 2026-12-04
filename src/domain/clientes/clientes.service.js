/** Clientes. Nesta versão: exclusão segura (v0.11.0). Conta, crédito e cadastro entram nas etapas 6 e 7 da migração hexagonal. */
export class ClientesService {
  #estado; #consulta;
  /** @param {{estado: {db: object}, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
  constructor({ estado, consulta }) { this.#estado = estado; this.#consulta = consulta; }
  get #db() { return this.#estado.db; }

  /** Verifica se o cliente possui vínculos que impedem exclusão direta (integridade referencial). */
  emUso(clienteId) {
    const db = this.#db;
    return db.agendamentos.some((a) => a.clienteId === clienteId)
      || db.fechamentos.some((f) => f.clienteId === clienteId)
      || db.contaCliente.some((c) => c.clienteId === clienteId);
  }

  /** Exclui um cliente sem histórico vinculado (agendamentos, fechamentos ou conta corrente). */
  excluir(clienteId) {
    const cli = this.#consulta.porId('clientes', clienteId);
    if (!cli) throw new Error('Cliente não encontrado.');
    if (this.emUso(clienteId)) {
      throw new Error('Este cliente possui agendamentos, fechamentos ou movimentações na conta e não pode ser excluído.');
    }
    this.#db.clientes = this.#db.clientes.filter((c) => c.id !== clienteId);
    return cli;
  }
}
