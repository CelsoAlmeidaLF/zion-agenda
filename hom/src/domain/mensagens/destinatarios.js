// @ts-nocheck
// Quem recebe a mensagem: seleção por agenda do dia e agendamento padrão de um cliente. Funções puras sobre o `db`.
import { WhatsAppLink } from './mensagem.js';
/** Agendamento que ainda "vai acontecer": não cancelado nem fechado/pago. */
const aberto = (a) => a.status !== 'cancelado' && a.status !== 'pago' && a.status !== 'pendente' && !a.fechamentoId;
/**
 * Fila do dia: um destinatário por cliente (vale o primeiro horário dele no dia), em ordem de horário.
 * Cliente sem celular válido não entra na fila e é contado em `semCelular`; cancelado e já fechado ficam de fora.
 * @returns {{itens: {clienteId: string, agendamentoId: string}[], semCelular: number, total: number}}
 */
export function destinatariosDoDia(db, data) {
    const doDia = db.agendamentos.filter((a) => a.data === data && aberto(a)).sort((x, y) => x.inicio - y.inicio);
    const vistos = new Set(), itens = [];
    let semCelular = 0;
    for (const a of doDia) {
        if (vistos.has(a.clienteId))
            continue;
        vistos.add(a.clienteId);
        const c = db.clientes.find((x) => x.id === a.clienteId);
        if (c && WhatsAppLink.valido(c.tel))
            itens.push({ clienteId: c.id, agendamentoId: a.id });
        else
            semCelular++;
    }
    return { itens, semCelular, total: vistos.size };
}
/** Fila de uma lista de clientes (seleção na tela ou aniversariantes): quem tem celular válido entra; o resto é contado. */
export function destinatariosDeClientes(clientes) {
    const itens = [];
    let semCelular = 0;
    for (const c of clientes)
        if (WhatsAppLink.valido(c.tel))
            itens.push({ clienteId: c.id, agendamentoId: null });
        else
            semCelular++;
    return { itens, semCelular, total: clientes.length };
}
/** O próximo horário em aberto do cliente a partir de `hoje` (dados das variáveis {data}, {hora}...); null se não houver. */
export function agendamentoPadraoDoCliente(db, clienteId, hoje) {
    return db.agendamentos.filter((a) => a.clienteId === clienteId && a.data >= hoje && aberto(a)).sort((x, y) => x.data.localeCompare(y.data) || x.inicio - y.inicio)[0] ?? null;
}
