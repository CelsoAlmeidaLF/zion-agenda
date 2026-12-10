import test from 'node:test';
import assert from 'node:assert/strict';
import { montarFinanceiro, msg } from '../../duplas/montar-financeiro.js';

test('saldo da conta do cliente soma créditos e débitos em centavos', () => {
  const t = montarFinanceiro((db) => { db.contaCliente.push({ id: '1', clienteId: 'c1', valor: 0.1 }, { id: '2', clienteId: 'c1', valor: 0.2 }, { id: '3', clienteId: 'outro', valor: 5 }); });
  assert.equal(t.clientes.saldo('c1'), 0.3); assert.equal(t.clientes.saldo('zzz'), 0);
});

test('adicionarCredito: grava a conta e o caixa; descrição padrão e autor', () => {
  const t = montarFinanceiro();
  t.clientes.adicionarCredito('c1', 80, 'pix');
  assert.deepEqual(t.estado.db.contaCliente[0], { id: 'id1', clienteId: 'c1', data: '2026-12-03', hora: '11:00', desc: 'Crédito / sinal', por: 'ZION', valor: 80, forma: 'pix' });
  assert.deepEqual(t.estado.db.movimentos[0], { id: 'id2', data: '2026-12-03', hora: '11:00', tipo: 'entrada', cat: 'Crédito', titulo: 'Crédito / sinal', desc: 'Cliente: Renata', valor: 80, forma: 'pix' });
  t.clientes.adicionarCredito('c1', 10, 'dinheiro', '  Sinal do noivado  '); assert.equal(t.estado.db.contaCliente[1].desc, 'Sinal do noivado');
});

test('adicionarCredito: recusas', () => {
  const t = montarFinanceiro(); const c = (...a) => msg(() => t.clientes.adicionarCredito(...a));
  assert.equal(c('zzz', 1, 'pix'), 'Cliente não encontrado.');
  assert.equal(c('c1', NaN, 'pix'), 'Valor inválido: use um valor de até R$ 1.000.000.000,00.'); assert.equal(c('c1', '5', 'pix'), 'Valor inválido: use um valor de até R$ 1.000.000.000,00.');
  assert.equal(c('c1', 0.004, 'pix'), 'Informe um valor maior que zero.'); assert.equal(c('c1', -5, 'pix'), 'Informe um valor maior que zero.');
  assert.equal(c('c1', 1e9 + 1, 'pix'), 'Valor inválido: use um valor de até R$ 1.000.000.000,00.');
  assert.equal(c('c1', 5, 'conta'), 'Forma de pagamento inválida.'); assert.equal(c('c1', 5, 'boleto'), 'Forma de pagamento inválida.');
  assert.equal(c('c1', 5, 'pix', 'x'.repeat(201)), 'Descrição grande demais (máximo de 200 caracteres).');
  assert.equal(t.estado.db.contaCliente.length, 0);
});
