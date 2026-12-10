// @ts-nocheck
import { DataISO } from '../compartilhado/data-iso.js';
import { Hora } from '../compartilhado/hora.js';
import { NOME_DIA } from '../catalogos.js';
import { folgaFixa, almocoFixo } from './disponibilidade.js';
/** RN-01..03 e RN-34: um horário cabe na agenda? Mesma ordem de checagem e mesmas mensagens da 0.8.0. */
export class PoliticaDeConflito {
    #estado;
    #horario;
    #consulta;
    /** @param {{estado: {db: object}, horario: import('./horario-funcionamento.js').HorarioFuncionamento, consulta: import('../estado/consulta-estado.js').ConsultaEstado}} deps */
    constructor({ estado, horario, consulta }) { this.#estado = estado; this.#horario = horario; this.#consulta = consulta; }
    /** @returns {string|null} mensagem do impedimento, ou null se está livre */
    verificar(ag, ignoreId) {
        const db = this.#estado.db, fim = ag.inicio + ag.duracao;
        const fora = this.#horario.foraDoHorario(ag.data, ag.inicio, fim);
        if (fora)
            return fora;
        const choque = db.agendamentos.find((a) => a.id !== ignoreId && a.data === ag.data && a.profId === ag.profId && a.status !== 'cancelado' && a.inicio < fim && ag.inicio < a.inicio + a.duracao);
        if (choque)
            return `Conflito com ${this.#consulta.nomeDoCliente(choque) || 'outro cliente'} às ${Hora.formatar(choque.inicio)}.`;
        const b = db.bloqueios.find((x) => x.data === ag.data && x.profId === ag.profId && x.inicio < fim && ag.inicio < x.fim);
        if (b)
            return `Profissional bloqueado: ${b.motivo} (${Hora.formatar(b.inicio)}–${Hora.formatar(b.fim)}).`;
        const pr = this.#consulta.porId('profissionais', ag.profId); // RN-34: folga e almoço fixos
        if (folgaFixa(pr, ag.data))
            return `Profissional bloqueado: folga fixa (${NOME_DIA[DataISO.paraDate(ag.data).getDay()]}).`;
        const al = almocoFixo(pr);
        if (al && al[0] < fim && ag.inicio < al[1])
            return `Profissional bloqueado: almoço (${Hora.formatar(al[0])}–${Hora.formatar(al[1])}).`;
        return null;
    }
}
