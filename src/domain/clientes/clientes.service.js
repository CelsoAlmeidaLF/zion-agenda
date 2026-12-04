import { Dinheiro, LIMITE_DINHEIRO, MSG_LIMITE } from '../compartilhado/dinheiro.js';
import { formaValida } from '../catalogos.js';

const { paraCentavos: toC, deCentavos: fromC, somarCentavos: somaC } = Dinheiro;

/** Clientes. Nesta etapa: conta (saldo e crédito). Cadastro e edição entram na etapa 7. */
export class ClientesService {
  #estado; #ids; #relogio; #consulta;
  /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
  constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
  get #db() { return this.#estado.db; }

  /** saldo da conta do cliente (crédito positivo, dívida negativa) */
  saldo(clienteId) { return fromC(somaC(this.#db.contaCliente.filter((x) => x.clienteId === clienteId), (x) => x.valor)); }

  /** Crédito / sinal: entra na conta do cliente e no caixa. */
  adicionarCredito(clienteId, valor, forma, desc) {
    const db = this.#db, cli = this.#consulta.porId('clientes', clienteId);
    if (!cli) throw new Error('Cliente não encontrado.');
    if (typeof valor !== 'number' || !isFinite(valor)) throw new Error(MSG_LIMITE);
    const vC = toC(valor);
    if (vC < 1) throw new Error('Informe um valor maior que zero.');
    if (vC > LIMITE_DINHEIRO * 100) throw new Error(MSG_LIMITE);
    if (!formaValida(forma) || forma === 'conta') throw new Error('Forma de pagamento inválida.');
    const d = String(desc ?? '').trim() || 'Crédito / sinal';
    if (d.length > 200) throw new Error('Descrição grande demais (máximo de 200 caracteres).');
    const v = fromC(vC), data = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM(), autor = this.#consulta.autor();
    db.contaCliente.push({ id: this.#ids.novo(), clienteId, data, hora, desc: d, por: autor, valor: v, forma });
    db.movimentos.push({ id: this.#ids.novo(), data, hora, tipo: 'entrada', cat: 'Crédito', titulo: d, desc: `Cliente: ${cli.nome}`, valor: v, forma });
  }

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
