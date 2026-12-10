// @ts-nocheck
import { Dinheiro, MSG_LIMITE } from '../compartilhado/dinheiro.js';
import { falha } from '../compartilhado/erros.js';
import { formaValida } from '../catalogos.js';
const { paraCentavos: toC, deCentavos: fromC, somarCentavos: somaC } = Dinheiro;
/** Caixa do dia: resumo, lançamento manual e valor inicial. Muta o estado; não grava. */
export class CaixaService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    /** @param {{estado: {db: object}, ids: import('../compartilhado/gerador-id.js').GeradorDeId, relogio: import('../compartilhado/relogio.js').Relogio, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    resumo(data) {
        const db = this.#db, mv = db.movimentos.filter((m) => m.data === data);
        const ent = mv.filter((m) => m.tipo === 'entrada'), sai = mv.filter((m) => m.tipo === 'saida');
        const cEnt = somaC(ent, (m) => m.valor), cSai = somaC(sai, (m) => m.valor);
        const cIni = toC(db.caixaInicial[data] || 0);
        const porFormaC = {};
        mv.forEach((m) => { porFormaC[m.forma] = (porFormaC[m.forma] || 0) + (m.tipo === 'entrada' ? toC(m.valor) : -toC(m.valor)); });
        const porForma = Object.fromEntries(Object.entries(porFormaC).map(([k, c]) => [k, fromC(c)]));
        return { mv, nEnt: ent.length, nSai: sai.length, sEnt: fromC(cEnt), sSai: fromC(cSai), inicial: fromC(cIni), final: fromC(cIni + cEnt - cSai), porForma };
    }
    /** Lançamento manual de entrada ou saída (antes a regra morava no submit "mov"). `valor`: número já interpretado (pode ser NaN). */
    lancarMovimento({ data, tipo, titulo, valor, forma }) {
        if (titulo.length < 3)
            throw falha('Descreva o lançamento.', 'titulo');
        if (titulo.length > 200)
            throw falha('Descrição pode ter até 200 caracteres.', 'titulo');
        if (!(valor > 0))
            throw falha(isNaN(valor) ? MSG_LIMITE : 'Valor deve ser maior que zero.', 'valor');
        if (!['entrada', 'saida'].includes(tipo) || !formaValida(forma) || forma === 'conta')
            throw new Error('Tipo ou forma inválidos.');
        const mov = { id: this.#ids.novo(), data, hora: this.#relogio.agoraHHMM(), tipo, cat: tipo === 'entrada' ? 'Entrada' : 'Saída', titulo, desc: `Por: ${this.#consulta.autor()}`, valor, forma };
        this.#db.movimentos.push(mov);
        return mov;
    }
    /** Valor em caixa no começo do dia. */
    definirValorInicial(data, valor) {
        if (!(valor >= 0))
            throw new Error(MSG_LIMITE);
        this.#db.caixaInicial[data] = valor;
    }
}
