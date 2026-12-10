// @ts-nocheck
import { DataISO } from '../compartilhado/data-iso.js';
import { Hora } from '../compartilhado/hora.js';
import { falha } from '../compartilhado/erros.js';
import { NOME_DIA, PASSOS_GRADE, DIAS_ORDEM } from '../catalogos.js';
import { ValidadorDeEstado } from '../estado/validador-estado.js';
const validador = new ValidadorDeEstado();
const dobrar = (d) => (!d.aberto ? [] : d.almoco ? [[d.entrada, d.almoco[0]], [d.almoco[1], d.saida]] : [[d.entrada, d.saida]]);
/** RN-11: horário de funcionamento por dia da semana (aberto/fechado, uma ou mais faixas) e intervalo da grade. Lê `estado.db` a cada chamada. */
export class HorarioFuncionamento {
    #estado;
    /** @param {{db: object}} estado */
    constructor(estado) { this.#estado = estado; }
    get #h() { return this.#estado.db.config.horario; }
    passo() { return this.#h.passo; }
    faixasDoDia(data) { return dobrar(this.#h.dias[DataISO.paraDate(data).getDay()]); }
    static formatarFaixas(fx) { return fx.map(([i, e]) => `${Hora.formatar(i)}–${Hora.formatar(e)}`).join(' e '); }
    /** null se cabe no expediente; senão a mensagem. */
    foraDoHorario(data, ini, fim) {
        const fx = this.faixasDoDia(data);
        if (!fx.length)
            return `Fechado neste dia (${NOME_DIA[DataISO.paraDate(data).getDay()]}).`;
        return fx.some(([a, b]) => ini >= a && fim <= b) ? null : `Fora do expediente (${HorarioFuncionamento.formatarFaixas(fx)}).`;
    }
    /**
     * Janela da grade do dia: as faixas do dia (dia fechado: o menor e o maior horário da semana) ESTENDIDA para cobrir qualquer
     * agendamento ou bloqueio já gravado, para que nada fique invisível depois de mudar o horário (RN-11). Alinhada em horas cheias.
     * @param {object[]} agendamentosDoDia agendamentos da data
     * @param {object[]} bloqueiosDoDia bloqueios da data
     */
    janelaDoDia(data, agendamentosDoDia, bloqueiosDoDia) {
        let fx = this.faixasDoDia(data);
        if (!fx.length)
            fx = this.#h.dias.flatMap(dobrar);
        if (!fx.length)
            fx = [[8 * 60, 20 * 60]];
        let ini = Math.min(...fx.map((f) => f[0])), fim = Math.max(...fx.map((f) => f[1]));
        for (const a of agendamentosDoDia) {
            ini = Math.min(ini, a.inicio);
            fim = Math.max(fim, a.inicio + a.duracao);
        }
        for (const b of bloqueiosDoDia) {
            ini = Math.min(ini, b.inicio);
            fim = Math.max(fim, b.fim);
        }
        return { ini: Math.floor(ini / 60) * 60, fim: Math.min(1440, Math.ceil(fim / 60) * 60) };
    }
    /** pontos de início possíveis no dia (faixas abertas, de passo em passo) */
    iniciosDoDia(data) {
        const out = [], p = this.passo();
        for (const [a, b] of this.faixasDoDia(data))
            for (let m = a; m < b; m += p)
                out.push(m);
        return out;
    }
    /** horários oferecidos para o almoço: do menor horário de entrada ao maior de fechamento dos dias abertos, de passo em passo */
    horasDaGrade() {
        const abertos = this.#h.dias.filter((d) => d.aberto), p = this.passo();
        const ini = abertos.length ? Math.min(...abertos.map((d) => d.entrada)) : 8 * 60, fim = abertos.length ? Math.max(...abertos.map((d) => d.saida)) : 20 * 60;
        const out = [];
        for (let m = Math.ceil(ini / p) * p; m <= fim; m += p)
            out.push(m);
        return out;
    }
    /** almoço sugerido para profissional novo: o do estúdio (o do primeiro dia aberto, segunda a domingo) */
    almocoDoEstudio() {
        const abertos = DIAS_ORDEM.map((i) => this.#h.dias[i]).filter((d) => d.aberto);
        return abertos.length ? (abertos[0].almoco ? [abertos[0].almoco[0], abertos[0].almoco[1]] : null) : null;
    }
    /** Valida a edição inteira do horário (RN-11) e devolve o horário limpo, sem gravar. Mensagens idênticas às da 0.8.0. */
    static validarEdicao(h) {
        if (!h || !PASSOS_GRADE.includes(h.passo))
            throw falha('Escolha o intervalo da grade: 15, 30 ou 60 minutos.', 'passo');
        if (!Array.isArray(h.dias) || h.dias.length !== 7)
            throw new Error('Horário incompleto: faltam dias da semana.');
        const ok = Number.isInteger, hh = (m) => (ok(m) ? Hora.formatar(m) : '?');
        const dias = h.dias.map((d, i) => {
            const nome = NOME_DIA[i], { entrada, saida } = d, al = d.almoco ?? null;
            if (d.aberto) {
                if (!ok(entrada) || !ok(saida))
                    throw new Error(`${nome}: preencha a entrada e o fechamento, ou marque o dia como fechado.`);
                if (entrada < 0 || saida > 1440 || entrada >= saida)
                    throw new Error(`${nome}: o fechamento (${hh(saida)}) deve ser depois da entrada (${hh(entrada)}), no mesmo dia.`);
                if (al) {
                    if (!ok(al[0]) || !ok(al[1]))
                        throw new Error(`${nome}: preencha o início e o fim do almoço, ou retire o almoço.`);
                    if (al[0] >= al[1])
                        throw new Error(`${nome}: o fim do almoço (${hh(al[1])}) deve ser depois do início (${hh(al[0])}).`);
                    if (al[0] <= entrada || al[1] >= saida)
                        throw new Error(`${nome}: o almoço deve ficar entre a entrada (${hh(entrada)}) e o fechamento (${hh(saida)}).`);
                }
                for (const m of [entrada, saida, ...(al || [])])
                    if (m % h.passo)
                        throw new Error(`${nome}: os horários devem ser múltiplos de ${h.passo} min (intervalo da grade).`);
            }
            // dia fechado guarda os valores anteriores (ou o padrão) para o caso de reabrir
            const v = d.aberto ? { entrada, saida, almoco: al ? [al[0], al[1]] : null } : { entrada: ok(entrada) && ok(saida) && entrada < saida ? entrada : 8 * 60, saida: ok(entrada) && ok(saida) && entrada < saida ? saida : 20 * 60, almoco: null };
            return { aberto: !!d.aberto, ...v };
        });
        return validador.limparHorario({ passo: h.passo, dias });
    }
}
