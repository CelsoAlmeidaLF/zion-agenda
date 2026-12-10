// @ts-nocheck
import { DataISO } from '../compartilhado/data-iso.js';
import { Hora } from '../compartilhado/hora.js';
import { Dinheiro, LIMITE_DINHEIRO } from '../compartilhado/dinheiro.js';
import { formaValida } from '../catalogos.js';
import { itensAbertos } from './comanda.js';
const { paraCentavos: toC, deCentavos: fromC, somarCentavos: somaC } = Dinheiro;
/** RN-05..09 e RN-33: fechamento da comanda, pagamento e quitação de pendente. Muta o estado; não grava (quem grava é a UnidadeDeTrabalho). */
export class FechamentoService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    #comissoes;
    #calculo;
    #clientes;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado, comissoes: import('../comissoes/comissoes.service.js').ComissoesService, calculo: import('../comissoes/calculo-de-comissao.js').CalculoDeComissao, clientes: import('../clientes/clientes.service.js').ClientesService}} deps */
    constructor({ estado, ids, relogio, consulta, comissoes, calculo, clientes }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; this.#comissoes = comissoes; this.#calculo = calculo; this.#clientes = clientes; }
    get #db() { return this.#estado.db; }
    /** próximo número do fechamento, com 6 dígitos (incrementa db.seq) */
    proximoNumero() { return String(++this.#db.seq).padStart(6, '0'); }
    fechar({ clienteId, data, desconto = 0, gorjeta = 0, forma, pagarAgora = true, dataFech = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM() }) {
        const db = this.#db, byId = (c, i) => this.#consulta.porId(c, i);
        const itens = itensAbertos(db.agendamentos, clienteId, data);
        if (!itens.length)
            throw new Error('Não há itens em aberto nesta comanda.');
        if (typeof desconto !== 'number' || !isFinite(desconto))
            throw new Error('Desconto inválido.');
        if (typeof gorjeta !== 'number' || !isFinite(gorjeta))
            throw new Error('Gorjeta inválida.');
        if (!DataISO.ehValida(dataFech) || typeof hora !== 'string' || !Hora.RE.test(hora))
            throw new Error('Data ou hora do fechamento inválida.');
        const subC = somaC(itens, (a) => a.preco), descC = toC(desconto), gorjC = toC(gorjeta);
        if (!(descC >= 0) || descC > subC)
            throw new Error('Desconto deve estar entre R$ 0,00 e o subtotal.');
        if (!(gorjC >= 0))
            throw new Error('Gorjeta inválida.');
        const totalC = subC - descC + gorjC;
        if (totalC > LIMITE_DINHEIRO * 100)
            throw new Error('O total do fechamento passa do limite de R$ 1.000.000.000,00.');
        const subtotal = fromC(subC), total = fromC(totalC);
        if (pagarAgora && !formaValida(forma))
            throw new Error('Escolha a forma de pagamento.');
        if (!pagarAgora && totalC === 0)
            throw new Error('Com total R$ 0,00, finalize sem deixar pendente.');
        if (pagarAgora && forma === 'conta' && toC(this.#clientes.saldo(clienteId)) < totalC)
            throw new Error('Saldo do cliente insuficiente.');
        const nomeCli = this.#consulta.nomeDoCliente(itens[0]);
        const numero = this.proximoNumero();
        const f = { id: this.#ids.novo(), numero, data: dataFech, hora, clienteId, dataAtendimento: data, itens: itens.map((a) => a.id), subtotal, desconto: fromC(descC), gorjeta: fromC(gorjC), total, forma: pagarAgora ? forma : null, status: pagarAgora ? 'pago' : 'pendente', estornos: [] };
        db.fechamentos.push(f);
        // RN-33: o % de cada item é congelado aqui (2 casas); mudar a regra ou o % do profissional depois não altera este fechamento.
        itens.forEach((a) => { a.fechamentoId = f.id; a.status = pagarAgora ? 'pago' : 'pendente'; a.comissaoPct = Math.round(this.#comissoes.pctEfetivo(a.profId, a.servicoId) * 100) / 100; });
        // RN-37: o ZION não usa gorjeta (decisão do Celso, 02/12/2026): a tela não lança mais gorjeta e o fechamento novo grava 0. O parâmetro `gorjeta`
        // continua aqui só para reproduzir/testar o histórico (fechamentos antigos com gorjeta seguem como foram lançados).
        const partes = this.#calculo.distribuir(itens.map((a) => ({ profId: byId('profissionais', a.profId).id, servicoNome: byId('servicos', a.servicoId).nome, preco: a.preco })), subC, descC, gorjC, itens.map((a) => a.comissaoPct));
        for (const p of partes)
            if (p.centavos)
                db.comissoes.push({ id: this.#ids.novo(), profId: p.profId, data: dataFech, hora, desc: p.servicoNome, ref: `Fechamento nº ${numero}`, cliente: nomeCli, valor: fromC(p.centavos) });
        if (pagarAgora)
            this.registrarPagamento(f, forma, dataFech, hora);
        else
            db.contaCliente.push({ id: this.#ids.novo(), clienteId: f.clienteId, data: dataFech, hora, desc: `Fechamento pendente nº ${numero}`, por: this.#consulta.autor(), valor: -total, forma: null });
        return f;
    }
    registrarPagamento(f, forma, data = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM()) {
        const db = this.#db;
        if (toC(f.total) <= 0)
            return;
        if (forma === 'conta') {
            db.contaCliente.push({ id: this.#ids.novo(), clienteId: f.clienteId, data, hora, desc: `Pagamento com crédito do cliente · nº ${f.numero}`, por: this.#consulta.autor(), valor: -f.total, forma: 'conta' });
        }
        else {
            db.movimentos.push({ id: this.#ids.novo(), data, hora, tipo: 'entrada', cat: 'Fechamento', titulo: `Fechamento nº ${f.numero}`, desc: `Cliente: ${this.#consulta.nomeDoCliente(f)}`, valor: f.total, forma });
        }
    }
    receberPendente(fechamentoId, forma) {
        const db = this.#db, f = this.#consulta.porId('fechamentos', fechamentoId);
        if (!f || f.status !== 'pendente')
            throw new Error('Fechamento não está pendente.');
        if (!formaValida(forma) || forma === 'conta')
            throw new Error('Escolha uma forma de pagamento válida.');
        f.status = 'pago';
        f.forma = forma;
        f.itens.forEach((id) => { const a = this.#consulta.porId('agendamentos', id); if (a)
            a.status = 'pago'; });
        const data = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM();
        db.contaCliente.push({ id: this.#ids.novo(), clienteId: f.clienteId, data, hora, desc: `Quitação do fechamento nº ${f.numero}`, por: this.#consulta.autor(), valor: f.total, forma });
        db.movimentos.push({ id: this.#ids.novo(), data, hora, tipo: 'entrada', cat: 'Fechamento', titulo: `Quitação nº ${f.numero}`, desc: `Cliente: ${this.#consulta.nomeDoCliente(f)}`, valor: f.total, forma });
    }
}
