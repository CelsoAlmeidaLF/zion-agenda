import test from 'node:test';
import assert from 'node:assert/strict';
import { ClientesService } from '../../../../src/domain/clientes/clientes.service.js';
import { EstadoDaAplicacao } from '../../../../src/application/estado/estado-da-aplicacao.js';
import { ConsultaEstado } from '../../../../src/domain/estado/consulta-estado.js';
import { baseV5 } from '../../duplas/base-exemplo.js';

/* Teste escrito pelo Gemini (Antigravity), v0.11.0: exclusão segura de cliente. Adaptado pelo João para não depender da dupla da etapa 6. */
function montar(ajusta) {
  const estado = new EstadoDaAplicacao(); estado.db = baseV5(); ajusta?.(estado.db);
  return { estado, clientes: new ClientesService({ estado, consulta: new ConsultaEstado(estado) }) };
}

test('ClientesService.excluir: remove cliente sem histórico e recusa cliente em uso', () => {
  const t = montar((db) => { db.clientes.push({ id: 'c9', nome: 'Livre', tel: '(11) 97777-0000', obs: '', criadoEm: '', aniversario: '' }); });
  assert.equal(t.clientes.emUso('c9'), false);
  assert.equal(t.clientes.excluir('c9').id, 'c9');
  assert.equal(t.estado.db.clientes.some((c) => c.id === 'c9'), false);
  assert.throws(() => t.clientes.excluir('zzz'), /Cliente não encontrado/);
  assert.equal(t.clientes.emUso('c1'), true); // c1 tem agendamento e fechamento na base de exemplo
  assert.throws(() => t.clientes.excluir('c1'), /não pode ser excluído/);
});

test('emUso: cada vínculo isolado impede a exclusão (agendamento, fechamento, conta corrente)', () => {
  for (const [colecao, registro] of [['agendamentos', { id: 'x', clienteId: 'c9' }], ['fechamentos', { id: 'x', clienteId: 'c9' }], ['contaCliente', { id: 'x', clienteId: 'c9' }]]) {
    const t = montar((db) => { db.clientes.push({ id: 'c9', nome: 'Livre', tel: '(11) 97777-0000', obs: '', criadoEm: '', aniversario: '' }); db[colecao].push(registro); });
    assert.equal(t.clientes.emUso('c9'), true, colecao);
  }
});
