import test from 'node:test';
import assert from 'node:assert/strict';
import { destinatariosDoDia, destinatariosDeClientes, agendamentoPadraoDoCliente } from '../../../../src/domain/mensagens/destinatarios.js';

const cl = (id, tel) => ({ id, nome: id, tel });
const ag = (id, clienteId, data, inicio, status = 'marcado', fechamentoId = null) => ({ id, clienteId, data, inicio, status, fechamentoId });
const db = {
  clientes: [cl('c1', '(11) 91234-5678'), cl('c2', '(11) 81234-5678'), cl('c3', '(21) 98765-4321'), cl('c4', '(21) 98765-0000')],
  agendamentos: [ag('a1', 'c1', '2026-12-11', 600), ag('a2', 'c1', '2026-12-11', 540), ag('a3', 'c2', '2026-12-11', 480), ag('a4', 'c3', '2026-12-11', 700, 'cancelado'),
    ag('a5', 'c4', '2026-12-11', 800, 'pago', 'f1'), ag('a6', 'c3', '2026-12-12', 600), ag('a7', 'c3', '2026-12-20', 600), ag('a8', 'c3', '2026-12-09', 600)]
};

test('destinatariosDoDia: um por cliente (primeiro horário), sem cancelado nem pago, sem celular inválido (contado)', () => {
  const r = destinatariosDoDia(db, '2026-12-11');
  assert.deepEqual(r.itens, [{ clienteId: 'c1', agendamentoId: 'a2' }]);
  assert.equal(r.semCelular, 1); assert.equal(r.total, 2);
});

test('destinatariosDoDia: dia sem agendamento devolve fila vazia', () => {
  assert.deepEqual(destinatariosDoDia(db, '2026-01-01'), { itens: [], semCelular: 0, total: 0 });
});

test('destinatariosDeClientes: separa quem tem celular válido', () => {
  const r = destinatariosDeClientes(db.clientes);
  assert.equal(r.itens.length, 3); assert.equal(r.semCelular, 1); assert.equal(r.total, 4);
  assert.ok(r.itens.every((i) => i.agendamentoId === null));
});

test('agendamentoPadraoDoCliente: o próximo horário em aberto a partir de hoje; passado, cancelado e fechado não valem', () => {
  assert.equal(agendamentoPadraoDoCliente(db, 'c3', '2026-12-10').id, 'a6');
  assert.equal(agendamentoPadraoDoCliente(db, 'c3', '2026-12-13').id, 'a7');
  assert.equal(agendamentoPadraoDoCliente(db, 'c3', '2026-12-21'), null);
  assert.equal(agendamentoPadraoDoCliente(db, 'c4', '2026-12-01'), null);
  assert.equal(agendamentoPadraoDoCliente(db, 'c1', '2026-12-11').id, 'a2');
});
