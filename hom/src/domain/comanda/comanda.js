// @ts-nocheck
/** RN-05: a comanda é o conjunto de agendamentos do mesmo cliente no mesmo dia. Funções puras sobre a lista de agendamentos. */
export const comandaItens = (agendamentos, clienteId, data) => agendamentos.filter((a) => a.clienteId === clienteId && a.data === data).sort((a, b) => a.inicio - b.inicio);
/** itens ainda abertos da comanda: sem fechamento e não cancelados */
export const itensAbertos = (agendamentos, clienteId, data) => comandaItens(agendamentos, clienteId, data).filter((a) => !a.fechamentoId && a.status !== 'cancelado');
