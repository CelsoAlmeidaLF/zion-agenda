// @ts-nocheck
import { comandaItens, itensAbertos } from '../../domain/comanda/comanda.js';
/** Leituras da agenda para as telas: grade, horários e comandas do dia. Não mudam o estado. */
export class ConsultasAgenda {
    #estado;
    #horario;
    #equipe;
    #conflitos;
    #relogio;
    /** @param {{estado: object, horario: import('../../domain/agenda/horario-funcionamento.js').HorarioFuncionamento, equipe: object, conflitos: object, relogio: object}} deps */
    constructor({ estado, horario, equipe, conflitos, relogio }) { this.#estado = estado; this.#horario = horario; this.#equipe = equipe; this.#conflitos = conflitos; this.#relogio = relogio; }
    /** profissionais que aparecem na agenda (ativos e que atendem) */
    profsAgenda() { return this.#estado.db.profissionais.filter((p) => p.ativo && p.atende); }
    passoGrade() { return this.#horario.passo(); }
    faixasDoDia(data) { return this.#horario.faixasDoDia(data); }
    foraDoHorario(data, ini, fim) { return this.#horario.foraDoHorario(data, ini, fim); }
    janelaDoDia(data) { const db = this.#estado.db; return this.#horario.janelaDoDia(data, db.agendamentos.filter((a) => a.data === data), db.bloqueios.filter((b) => b.data === data)); }
    iniciosDoDia(data) { return this.#horario.iniciosDoDia(data); }
    horasDaGrade() { return this.#horario.horasDaGrade(); }
    almocoDoEstudio() { return this.#horario.almocoDoEstudio(); }
    conflito(agendamento, ignorarId) { return this.#conflitos.verificar(agendamento, ignorarId); }
    comandaItens(clienteId, data) { return comandaItens(this.#estado.db.agendamentos, clienteId, data); }
    itensAbertos(clienteId, data) { return itensAbertos(this.#estado.db.agendamentos, clienteId, data); }
    agendamentosDoDia(data) { return this.#estado.db.agendamentos.filter((a) => a.data === data); }
    /** início padrão de um novo agendamento: hoje, o próximo ponto da grade a partir de agora; outros dias, o primeiro a partir das 9h */
    inicioPadrao(data) {
        const l = this.iniciosDoDia(data);
        if (!l.length)
            return null;
        if (data === this.#relogio.hoje())
            return l.find((m) => m >= this.#relogio.agoraMin()) ?? l[l.length - 1];
        return l.find((m) => m >= 9 * 60) ?? l[0];
    }
}
