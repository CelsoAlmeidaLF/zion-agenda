// @ts-nocheck
import { Dinheiro, LIMITE_PRECO } from '../compartilhado/dinheiro.js';
import { falha } from '../compartilhado/erros.js';
const { paraCentavos: toC, deCentavos: fromC } = Dinheiro;
/** RN-31: serviços. Duração livre de 5 a 720 min, de 5 em 5. Excluir de verdade só se nunca foi usado em agendamento; se já foi, desativa. */
export class ServicosService {
    #estado;
    #ids;
    #consulta;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, ids, consulta }) { this.#estado = estado; this.#ids = ids; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    /** o serviço já foi usado em algum agendamento? */
    servicoUsado(id) { return this.#db.agendamentos.some((a) => a.servicoId === id); }
    validar({ nome, categoria, preco, duracao, profs = [] }) {
        const n = String(nome ?? '').trim(), c = String(categoria ?? '').trim();
        if (n.length < 2 || !c)
            throw new Error('Preencha nome e categoria.');
        if (n.length > 120 || c.length > 80)
            throw new Error('Nome (até 120) ou categoria (até 80) grande demais.');
        if (typeof preco !== 'number' || !isFinite(preco) || !(toC(preco) > 0 && toC(preco) <= LIMITE_PRECO * 100))
            throw falha('Preço deve ser maior que zero e de até R$ 1.000.000,00.', 'preco');
        if (!Number.isInteger(duracao) || duracao < 5 || duracao > 720 || duracao % 5)
            throw falha('A duração deve ser de 5 a 720 minutos, de 5 em 5.', 'duracao');
        if (!Array.isArray(profs))
            throw new Error('Lista de profissionais inválida.');
        if (profs.some((id) => !this.#consulta.porId('profissionais', id)))
            throw new Error('Profissional não encontrado.');
        return { nome: n, categoria: c, preco: fromC(toC(preco)), duracao, profs: [...new Set(profs)] };
    }
    salvar(dados, id = null) {
        const v = this.validar(dados);
        if (!id) {
            const s = { id: this.#ids.novo(), ...v, ativo: true };
            this.#db.servicos.push(s);
            return s;
        }
        const s = this.#consulta.porId('servicos', id);
        if (!s)
            throw new Error('Serviço não encontrado.');
        return Object.assign(s, v); // agendamentos já feitos têm preço e duração congelados: não mudam
    }
    excluir(id) {
        const s = this.#consulta.porId('servicos', id);
        if (!s)
            throw new Error('Serviço não encontrado.');
        if (this.servicoUsado(id))
            throw new Error('Este serviço já foi usado em agendamentos e não pode ser excluído. Desative-o: ele deixa de aparecer para novos agendamentos e o histórico fica.');
        this.#db.servicos = this.#db.servicos.filter((x) => x.id !== id);
        this.#db.regrasComissao = this.#db.regrasComissao.filter((r) => r.servicoId !== id);
    }
    ativar(id, ativo) {
        const s = this.#consulta.porId('servicos', id);
        if (!s)
            throw new Error('Serviço não encontrado.');
        s.ativo = !!ativo;
    }
}
