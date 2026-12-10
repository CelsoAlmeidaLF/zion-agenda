// @ts-nocheck
import { Dinheiro, LIMITE_DINHEIRO, MSG_LIMITE } from '../compartilhado/dinheiro.js';
import { Telefone } from '../compartilhado/telefone.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { falha } from '../compartilhado/erros.js';
import { formaValida } from '../catalogos.js';
const { paraCentavos: toC, deCentavos: fromC, somarCentavos: somaC } = Dinheiro;
/** Clientes: cadastro, edição, exclusão segura e conta (saldo e crédito). Muta o estado; não grava. */
export class ClientesService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    /** saldo da conta do cliente (crédito positivo, dívida negativa) */
    saldo(clienteId) { return fromC(somaC(this.#db.contaCliente.filter((x) => x.clienteId === clienteId), (x) => x.valor)); }
    /** Crédito / sinal: entra na conta do cliente e no caixa. */
    adicionarCredito(clienteId, valor, forma, desc) {
        const db = this.#db, cli = this.#consulta.porId('clientes', clienteId);
        if (!cli)
            throw new Error('Cliente não encontrado.');
        if (typeof valor !== 'number' || !isFinite(valor))
            throw new Error(MSG_LIMITE);
        const vC = toC(valor);
        if (vC < 1)
            throw new Error('Informe um valor maior que zero.');
        if (vC > LIMITE_DINHEIRO * 100)
            throw new Error(MSG_LIMITE);
        if (!formaValida(forma) || forma === 'conta')
            throw new Error('Forma de pagamento inválida.');
        const d = String(desc ?? '').trim() || 'Crédito / sinal';
        if (d.length > 200)
            throw new Error('Descrição grande demais (máximo de 200 caracteres).');
        const v = fromC(vC), data = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM(), autor = this.#consulta.autor();
        db.contaCliente.push({ id: this.#ids.novo(), clienteId, data, hora, desc: d, por: autor, valor: v, forma });
        db.movimentos.push({ id: this.#ids.novo(), data, hora, tipo: 'entrada', cat: 'Crédito', titulo: d, desc: `Cliente: ${cli.nome}`, valor: v, forma });
    }
    #duplicado(tel, idAtual) {
        const dig = tel.replace(/\D/g, '');
        return this.#db.clientes.find((c) => c.tel.replace(/\D/g, '') === dig && c.id !== idAtual);
    }
    /**
     * Valida o cadastro e a edição de cliente (nome 3-120, obs até 5000, celular, duplicidade, aniversário).
     * `idAtual`: o cliente sendo editado. Devolve o aniversário normalizado ('' se vazio).
     */
    validarCadastro({ nome, tel, obs, aniversario = '' }, idAtual = null) {
        if (nome.length < 3)
            throw falha('Nome deve ter ao menos 3 caracteres.', 'nome');
        if (nome.length > 120)
            throw falha('Nome pode ter até 120 caracteres.', 'nome');
        if (obs.length > 5000)
            throw falha('Observação pode ter até 5000 caracteres.', 'obs');
        if (!Telefone.RE.test(tel))
            throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX.', 'tel');
        const dup = this.#duplicado(tel, idAtual);
        if (dup)
            throw new Error(`Celular já cadastrado para ${dup.nome}.`);
        const aniv = DataISO.normalizarAniversario(aniversario);
        if (aniv === null)
            throw falha('Aniversário inválido. Use dd/mm ou dd/mm/aaaa.', 'aniversario');
        return aniv;
    }
    /** Cliente novo criado dentro do agendamento: mesmas regras de nome e celular, com as mensagens e campos do diálogo de agendar. */
    validarNovoNoAgendamento({ nome, tel }) {
        if (nome.length < 3)
            throw falha('Informe o nome do novo cliente.', 'novoNome');
        if (nome.length > 120)
            throw falha('Nome pode ter até 120 caracteres.', 'novoNome');
        if (!Telefone.RE.test(tel))
            throw falha('Celular inválido. Use (DDD) 9XXXX-XXXX.', 'novoTel');
        const dup = this.#duplicado(tel, null);
        if (dup)
            throw new Error(`Celular já cadastrado para ${dup.nome}.`);
    }
    /** Grava um cliente novo (nasce completo: aniversario ''). Quem chama já validou. */
    cadastrar({ nome, tel, obs = '', aniversario = '' }) {
        const cliente = { id: this.#ids.novo(), nome, tel, obs, criadoEm: this.#relogio.hoje(), aniversario };
        this.#db.clientes.push(cliente);
        return cliente;
    }
    editar(id, { nome, tel, obs, aniversario = '' }) {
        const cli = this.#consulta.porId('clientes', id);
        if (!cli)
            throw new Error('Cliente não encontrado.');
        return Object.assign(cli, { nome, tel, obs, aniversario });
    }
    /** Verifica se o cliente possui vínculos que impedem exclusão direta (integridade referencial). */
    emUso(clienteId) {
        const db = this.#db;
        return db.agendamentos.some((a) => a.clienteId === clienteId)
            || db.fechamentos.some((f) => f.clienteId === clienteId)
            || db.contaCliente.some((c) => c.clienteId === clienteId);
    }
    /** clientes cujo nome ou telefone contém o termo (sem termo: todos), em ordem alfabética (pt-BR) */
    buscar(termo = '') {
        const t = String(termo).trim().toLowerCase(), td = t.replace(/\D/g, '');
        return this.#db.clientes.filter((c) => !t || c.nome.toLowerCase().includes(t) || (td && c.tel.replace(/\D/g, '').includes(td))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    }
    /** Exclui um cliente sem histórico vinculado (agendamentos, fechamentos ou conta corrente). */
    excluir(clienteId) {
        const cli = this.#consulta.porId('clientes', clienteId);
        if (!cli)
            throw new Error('Cliente não encontrado.');
        if (this.emUso(clienteId)) {
            throw new Error('Este cliente possui agendamentos, fechamentos ou movimentações na conta e não pode ser excluído.');
        }
        this.#db.clientes = this.#db.clientes.filter((c) => c.id !== clienteId);
        return cli;
    }
}
