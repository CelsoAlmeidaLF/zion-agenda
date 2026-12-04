import test from 'node:test';
import assert from 'node:assert/strict';
import { comandaItens, itensAbertos } from '../../../../src/domain/comanda/comanda.js';
import { montarFinanceiro, msg } from '../../duplas/montar-financeiro.js';

test('RN-05: a comanda é o cliente no dia, em ordem de horário; abertos excluem fechados e cancelados', () => {
  const t = montarFinanceiro();
  t.item('b', { inicio: 700 }); t.item('a', { inicio: 600 }); t.item('c', { status: 'cancelado', inicio: 800 }); t.item('d', { fechamentoId: 'f', status: 'pago', inicio: 900 }); t.item('e', { clienteId: 'outro' }); t.item('f', { data: '2026-12-04' });
  const db = t.estado.db;
  assert.deepEqual(comandaItens(db.agendamentos, 'c1', '2026-12-03').map((x) => x.id), ['a', 'b', 'c', 'd']);
  assert.deepEqual(itensAbertos(db.agendamentos, 'c1', '2026-12-03').map((x) => x.id), ['a', 'b']);
});

test('RN-06/07: fechar paga agora no Pix: fechamento, status, % congelado, comissão, caixa', () => {
  const t = montarFinanceiro(); const a = t.item('a1');
  const f = t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'pix' });
  assert.deepEqual(f, { id: 'id1', numero: '000001', data: '2026-12-03', hora: '11:00', clienteId: 'c1', dataAtendimento: '2026-12-03', itens: ['a1'], subtotal: 100, desconto: 0, gorjeta: 0, total: 100, forma: 'pix', status: 'pago', estornos: [] });
  assert.equal(a.status, 'pago'); assert.equal(a.fechamentoId, 'id1'); assert.equal(a.comissaoPct, 40);
  assert.deepEqual(t.estado.db.comissoes, [{ id: 'id2', profId: 'p1', data: '2026-12-03', hora: '11:00', desc: 'Corte', ref: 'Fechamento nº 000001', cliente: 'Renata', valor: 40 }]);
  assert.deepEqual(t.estado.db.movimentos, [{ id: 'id3', data: '2026-12-03', hora: '11:00', tipo: 'entrada', cat: 'Fechamento', titulo: 'Fechamento nº 000001', desc: 'Cliente: Renata', valor: 100, forma: 'pix' }]);
  assert.equal(t.estado.db.seq, 1);
});

test('RN-33: o % de regra específica prevalece e fica congelado mesmo se a regra mudar depois', () => {
  const t = montarFinanceiro((db) => { db.regrasComissao.push({ id: 'r1', profId: 'p1', servicoId: 's1', pct: 50 }); }); const a = t.item('a1');
  t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'pix' });
  assert.equal(a.comissaoPct, 50); assert.equal(t.estado.db.comissoes[0].valor, 50);
  t.estado.db.regrasComissao[0].pct = 10; t.estado.db.profissionais[0].comissao = 5;
  assert.equal(a.comissaoPct, 50);
});

test('desconto reduz o total e a comissão; dois itens rateiam sem perder centavo', () => {
  const t = montarFinanceiro((db) => { db.servicos.push({ id: 's2', categoria: 'Cabelos', nome: 'Escova', preco: 33.33, duracao: 30, profs: ['p1'], ativo: true }); });
  t.item('a1', { preco: 66.67 }); t.item('a2', { servicoId: 's2', preco: 33.33, inicio: 700 });
  const f = t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'dinheiro', desconto: 10 });
  assert.equal(f.subtotal, 100); assert.equal(f.total, 90);
  assert.equal(t.estado.db.comissoes.reduce((s, c) => Math.round(s * 100 + c.valor * 100) / 100, 0), 36); // 40% de 90
  assert.deepEqual(t.estado.db.comissoes.map((c) => c.desc), ['Corte', 'Escova']);
});

test('pendente: não entra no caixa, vira dívida na conta do cliente e depois é quitado (receberPendente)', () => {
  const t = montarFinanceiro(); t.item('a1');
  const f = t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', pagarAgora: false });
  assert.equal(f.status, 'pendente'); assert.equal(f.forma, null); assert.equal(t.estado.db.movimentos.length, 0);
  assert.deepEqual(t.estado.db.contaCliente.map((x) => [x.desc, x.valor, x.forma]), [['Fechamento pendente nº 000001', -100, null]]);
  assert.equal(t.estado.db.agendamentos[0].status, 'pendente'); assert.equal(t.clientes.saldo('c1'), -100);
  t.fechamentos.receberPendente(f.id, 'pix');
  assert.equal(f.status, 'pago'); assert.equal(f.forma, 'pix'); assert.equal(t.estado.db.agendamentos[0].status, 'pago'); assert.equal(t.clientes.saldo('c1'), 0);
  assert.equal(t.estado.db.movimentos[0].titulo, 'Quitação nº 000001');
  assert.equal(msg(() => t.fechamentos.receberPendente(f.id, 'pix')), 'Fechamento não está pendente.');
});

test('pagamento com crédito do cliente: usa saldo, não entra no caixa, e recusa saldo insuficiente', () => {
  const t = montarFinanceiro(); t.item('a1');
  assert.equal(msg(() => t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'conta' })), 'Saldo do cliente insuficiente.');
  t.clientes.adicionarCredito('c1', 150, 'pix');
  const f = t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'conta' });
  assert.equal(f.forma, 'conta'); assert.equal(t.clientes.saldo('c1'), 50);
  assert.equal(t.estado.db.movimentos.length, 1); // só o crédito inicial
  assert.equal(t.estado.db.contaCliente.at(-1).desc, 'Pagamento com crédito do cliente · nº 000001');
  assert.equal(msg(() => t.fechamentos.receberPendente('zzz', 'pix')), 'Fechamento não está pendente.');
});

test('fechar: validações com as mesmas mensagens e sem efeito colateral antes de passar', () => {
  const t = montarFinanceiro(); t.item('a1');
  const base = { clienteId: 'c1', data: '2026-12-03', forma: 'pix' }, f = (o) => msg(() => t.fechamentos.fechar({ ...base, ...o }));
  assert.equal(f({ clienteId: 'zzz' }), 'Não há itens em aberto nesta comanda.');
  assert.equal(f({ desconto: 'x' }), 'Desconto inválido.'); assert.equal(f({ desconto: NaN }), 'Desconto inválido.');
  assert.equal(f({ gorjeta: Infinity }), 'Gorjeta inválida.');
  assert.equal(f({ dataFech: '2026-02-31' }), 'Data ou hora do fechamento inválida.'); assert.equal(f({ hora: '25:00' }), 'Data ou hora do fechamento inválida.'); assert.equal(f({ hora: 5 }), 'Data ou hora do fechamento inválida.');
  assert.equal(f({ desconto: 100.01 }), 'Desconto deve estar entre R$ 0,00 e o subtotal.'); assert.equal(f({ desconto: -1 }), 'Desconto deve estar entre R$ 0,00 e o subtotal.');
  assert.equal(f({ gorjeta: -1 }), 'Gorjeta inválida.');
  assert.equal(f({ forma: 'boleto' }), 'Escolha a forma de pagamento.'); assert.equal(f({ forma: undefined }), 'Escolha a forma de pagamento.');
  assert.equal(f({ desconto: 100, pagarAgora: false }), 'Com total R$ 0,00, finalize sem deixar pendente.');
  assert.equal(t.estado.db.seq, 0); assert.equal(t.estado.db.fechamentos.length, 0);
  assert.equal(f({ desconto: 100 }), null); // total zero pago agora: permitido, não gera movimento
  assert.equal(t.estado.db.movimentos.length, 0); assert.equal(t.estado.db.comissoes.length, 0);
});

test('fechar: total acima do limite é recusado', () => {
  const t = montarFinanceiro(); t.item('a1', { preco: 999999.99 }); t.item('a2', { preco: 999999.99, inicio: 700 });
  assert.equal(msg(() => t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'pix', gorjeta: 1e9 })), 'O total do fechamento passa do limite de R$ 1.000.000.000,00.');
});

test('proximoNumero tem 6 dígitos e a numeração é contínua', () => {
  const t = montarFinanceiro((db) => { db.seq = 41; });
  assert.equal(t.fechamentos.proximoNumero(), '000042'); assert.equal(t.fechamentos.proximoNumero(), '000043');
});

test('registrarPagamento: total zero não faz nada; data e hora padrão vêm do relógio', () => {
  const t = montarFinanceiro();
  t.fechamentos.registrarPagamento({ total: 0, clienteId: 'c1', numero: '1' }, 'pix'); assert.equal(t.estado.db.movimentos.length, 0);
  t.fechamentos.registrarPagamento({ total: 10, clienteId: 'c1', numero: '1' }, 'pix');
  assert.deepEqual([t.estado.db.movimentos[0].data, t.estado.db.movimentos[0].hora], ['2026-12-03', '11:00']);
});

test('fechar com dataFech e hora próprias (histórico) grava essa data na comissão e no caixa', () => {
  const t = montarFinanceiro(); t.item('a1');
  t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'debito', dataFech: '2026-11-30', hora: '09:15' });
  assert.deepEqual([t.estado.db.comissoes[0].data, t.estado.db.comissoes[0].hora, t.estado.db.movimentos[0].data], ['2026-11-30', '09:15', '2026-11-30']);
});
