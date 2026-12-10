// @ts-nocheck
import { DataISO } from '../compartilhado/data-iso.js';
import { Dinheiro, LIMITE_DINHEIRO, MSG_LIMITE } from '../compartilhado/dinheiro.js';
import { pad } from '../compartilhado/hora.js';
import { falha } from '../compartilhado/erros.js';
import { FORMAS } from '../catalogos.js';
import { V } from '../estado/validadores.js';
const { paraCentavos: toC, deCentavos: fromC, somarCentavos: somaC } = Dinheiro;
/** Comissões: saldo, % efetivo, pagamento (RN-35), regras específicas (RN-32) e período (RN-36). Muta o estado; não grava. */
export class ComissoesService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    saldo(profId) { return fromC(somaC(this.#db.comissoes.filter((x) => x.profId === profId), (x) => x.valor)); }
    /** RN-32/33: % de comissão do item = regra específica (profissional x serviço) ou, sem ela, o % padrão do profissional. */
    pctEfetivo(profId, servicoId) {
        return this.#db.regrasComissao.find((r) => r.profId === profId && r.servicoId === servicoId)?.pct ?? this.#consulta.porId('profissionais', profId).comissao;
    }
    /* RN-35: o gestor decide o valor. Valor livre > 0 (até o limite de dinheiro), menor ou maior que o saldo: maior que o saldo é adiantamento
       e deixa o saldo negativo (descontado das próximas comissões). Sem `valor`, paga o saldo inteiro (comportamento antigo; exige saldo positivo). */
    pagar(profId, forma, valor = null, obs = '') {
        const db = this.#db, p = this.#consulta.porId('profissionais', profId);
        if (!p)
            throw new Error('Profissional não encontrado.');
        if (typeof forma !== 'string' || !Object.hasOwn(FORMAS, forma) || forma === 'conta')
            throw falha('Escolha a forma do pagamento (Pix, dinheiro, crédito ou débito).', 'forma');
        let vC;
        if (valor === null || valor === undefined) {
            vC = toC(this.saldo(profId));
            if (vC <= 0)
                throw new Error('Nenhuma comissão pendente para pagar.');
        }
        else {
            if (typeof valor !== 'number' || !isFinite(valor))
                throw falha(MSG_LIMITE, 'valor');
            vC = toC(valor);
            if (vC < 1)
                throw falha('Informe um valor maior que zero.', 'valor');
            if (vC > LIMITE_DINHEIRO * 100)
                throw falha(MSG_LIMITE, 'valor');
        }
        const o = String(obs ?? '').trim();
        if (o.length > 200)
            throw falha('A observação pode ter até 200 caracteres.', 'obs');
        const v = fromC(vC), data = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM();
        db.comissoes.push({ id: this.#ids.novo(), profId, data, hora, desc: 'Pagamento de comissões', ref: FORMAS[forma].nome + (o ? ` · ${o}` : ''), cliente: '', valor: -v });
        db.movimentos.push({ id: this.#ids.novo(), data, hora, tipo: 'saida', cat: 'Comissão', titulo: 'Pagamento de comissões', desc: `Por: ${p.nome}` + (o ? ` · ${o}` : ''), valor: v, forma });
    }
    /* RN-32: comissão específica de um profissional para um serviço. Sobrepõe o % padrão do profissional; sem regra vale o padrão.
       Só vale para fechamentos futuros (RN-33): o % de cada item fica congelado quando o fechamento é feito. */
    salvarRegra({ profId, servicoId, pct }, id = null) {
        const db = this.#db, byId = (c, i) => this.#consulta.porId(c, i);
        if (!byId('profissionais', profId))
            throw falha('Escolha o profissional.', 'prof');
        if (!byId('servicos', servicoId))
            throw falha('Escolha o serviço.', 'servico');
        if (typeof pct !== 'number' || !V.pct(pct))
            throw falha('O percentual deve ficar entre 0 e 100, com até 2 casas decimais.', 'pct');
        if (id && !byId('regrasComissao', id))
            throw new Error('Regra não encontrada.');
        if (db.regrasComissao.some((r) => r.id !== id && r.profId === profId && r.servicoId === servicoId))
            throw falha('Já existe uma regra para este profissional e serviço: edite a existente.', 'servico');
        if (!id) {
            const r = { id: this.#ids.novo(), profId, servicoId, pct };
            db.regrasComissao.push(r);
            return r;
        }
        return Object.assign(byId('regrasComissao', id), { profId, servicoId, pct });
    }
    removerRegra(id) {
        if (!this.#consulta.porId('regrasComissao', id))
            throw new Error('Regra não encontrada.');
        this.#db.regrasComissao = this.#db.regrasComissao.filter((r) => r.id !== id);
    }
    /* RN-36: periodicidade do pagamento de comissões (Configurações). Semanal: segunda a domingo; quinzenal: dia 1-15 e 16-fim do mês; mensal: o mês.
       O período só organiza a tela (saldo gerado no período e vencimento = último dia do período); o pagamento continua de valor livre (RN-35). */
    periodo(data = this.#relogio.hoje(), tipo = this.#db.config.comissaoPeriodo) {
        const [y, m, d] = data.split('-').map(Number), ultimo = new Date(y, m, 0).getDate(), ymd = (dia) => `${y}-${pad(m)}-${pad(dia)}`;
        if (tipo === 'semanal') {
            const dow = (DataISO.paraDate(data).getDay() + 6) % 7;
            return { ini: DataISO.somarDias(data, -dow), fim: DataISO.somarDias(data, 6 - dow) };
        }
        if (tipo === 'quinzenal')
            return d <= 15 ? { ini: ymd(1), fim: ymd(15) } : { ini: ymd(16), fim: ymd(ultimo) };
        return { ini: ymd(1), fim: ymd(ultimo) };
    }
    /** comissão gerada no período (fechamentos e estornos; os pagamentos não entram) */
    doPeriodo(profId, per) {
        return fromC(somaC(this.#db.comissoes.filter((c) => c.profId === profId && c.data >= per.ini && c.data <= per.fim && c.desc !== 'Pagamento de comissões'), (c) => c.valor));
    }
}
