import test from 'node:test';
import assert from 'node:assert/strict';
import { montarFinanceiro, msg } from '../../duplas/montar-financeiro.js';

const camp = (fn) => { try { fn(); return null; } catch (e) { return e.campo; } };

test('saldo e % efetivo: a regra específica vence o padrão do profissional', () => {
  const t = montarFinanceiro((db) => { db.comissoes.push({ id: 'k', profId: 'p1', valor: 40.1 }, { id: 'k2', profId: 'p1', valor: -10.05 }, { id: 'k3', profId: 'outro', valor: 9 }); });
  assert.equal(t.comissoes.saldo('p1'), 30.05);
  assert.equal(t.comissoes.pctEfetivo('p1', 's1'), 40);
  t.comissoes.salvarRegra({ profId: 'p1', servicoId: 's1', pct: 12.5 }); assert.equal(t.comissoes.pctEfetivo('p1', 's1'), 12.5);
  assert.throws(() => t.comissoes.pctEfetivo('zzz', 's1'), TypeError); // profissional inexistente: o legado também estourava
});

test('RN-35: pagar valor livre, adiantamento (saldo negativo) e saldo inteiro; lança a saída no caixa', () => {
  const t = montarFinanceiro((db) => { db.comissoes.push({ id: 'k', profId: 'p1', valor: 40 }); });
  t.comissoes.pagar('p1', 'pix', 15, 'parcial');
  assert.equal(t.comissoes.saldo('p1'), 25);
  assert.deepEqual(t.estado.db.movimentos.at(-1), { id: t.estado.db.movimentos.at(-1).id, data: '2026-12-03', hora: '11:00', tipo: 'saida', cat: 'Comissão', titulo: 'Pagamento de comissões', desc: 'Por: Ana · parcial', valor: 15, forma: 'pix' });
  assert.equal(t.estado.db.comissoes.at(-1).ref, 'Pix · parcial');
  t.comissoes.pagar('p1', 'dinheiro'); assert.equal(t.comissoes.saldo('p1'), 0); // sem valor: paga o saldo
  t.comissoes.pagar('p1', 'dinheiro', 50); assert.equal(t.comissoes.saldo('p1'), -50); // adiantamento
  assert.equal(msg(() => t.comissoes.pagar('p1', 'dinheiro')), 'Nenhuma comissão pendente para pagar.');
});

test('pagar: recusas com mensagem e campo', () => {
  const t = montarFinanceiro((db) => { db.comissoes.push({ id: 'k', profId: 'p1', valor: 40 }); });
  assert.equal(msg(() => t.comissoes.pagar('zzz', 'pix', 1)), 'Profissional não encontrado.');
  for (const f of ['conta', 'boleto', 5, undefined]) assert.equal(camp(() => t.comissoes.pagar('p1', f, 1)), 'forma');
  assert.equal(camp(() => t.comissoes.pagar('p1', 'pix', NaN)), 'valor'); assert.equal(camp(() => t.comissoes.pagar('p1', 'pix', '5')), 'valor');
  assert.equal(msg(() => t.comissoes.pagar('p1', 'pix', 0.001)), 'Informe um valor maior que zero.');
  assert.equal(msg(() => t.comissoes.pagar('p1', 'pix', 1e9 + 1)), 'Valor inválido: use um valor de até R$ 1.000.000.000,00.');
  assert.equal(camp(() => t.comissoes.pagar('p1', 'pix', 1, 'x'.repeat(201))), 'obs');
  assert.equal(t.estado.db.movimentos.length, 0);
});

test('RN-32: regras de comissão: criar, editar, duplicidade, percentual e remoção', () => {
  const t = montarFinanceiro((db) => { db.servicos.push({ id: 's2', categoria: 'x', nome: 'Escova', preco: 10, duracao: 30, profs: ['p1'], ativo: true }); });
  const r = t.comissoes.salvarRegra({ profId: 'p1', servicoId: 's1', pct: 30 });
  assert.deepEqual(r, { id: 'id1', profId: 'p1', servicoId: 's1', pct: 30 });
  assert.equal(t.comissoes.salvarRegra({ profId: 'p1', servicoId: 's1', pct: 35 }, r.id).pct, 35);
  assert.equal(camp(() => t.comissoes.salvarRegra({ profId: 'p1', servicoId: 's1', pct: 1 })), 'servico'); // duplicada
  assert.equal(camp(() => t.comissoes.salvarRegra({ profId: 'zzz', servicoId: 's1', pct: 1 })), 'prof');
  assert.equal(camp(() => t.comissoes.salvarRegra({ profId: 'p1', servicoId: 'zzz', pct: 1 })), 'servico');
  for (const pct of [101, -1, 10.555, '10', NaN]) assert.equal(camp(() => t.comissoes.salvarRegra({ profId: 'p1', servicoId: 's2', pct })), 'pct');
  assert.equal(msg(() => t.comissoes.salvarRegra({ profId: 'p1', servicoId: 's2', pct: 5 }, 'zzz')), 'Regra não encontrada.');
  t.comissoes.removerRegra(r.id); assert.equal(t.estado.db.regrasComissao.length, 0);
  assert.equal(msg(() => t.comissoes.removerRegra(r.id)), 'Regra não encontrada.');
});

test('RN-36: período semanal (segunda a domingo), quinzenal e mensal, inclusive virada de mês e ano bissexto', () => {
  const t = montarFinanceiro();
  assert.deepEqual(t.comissoes.periodo('2026-12-03', 'semanal'), { ini: '2026-11-30', fim: '2026-12-06' }); // quinta
  assert.deepEqual(t.comissoes.periodo('2026-12-06', 'semanal'), { ini: '2026-11-30', fim: '2026-12-06' }); // domingo fecha a semana
  assert.deepEqual(t.comissoes.periodo('2026-12-07', 'semanal'), { ini: '2026-12-07', fim: '2026-12-13' });
  assert.deepEqual(t.comissoes.periodo('2026-12-15', 'quinzenal'), { ini: '2026-12-01', fim: '2026-12-15' });
  assert.deepEqual(t.comissoes.periodo('2026-12-16', 'quinzenal'), { ini: '2026-12-16', fim: '2026-12-31' });
  assert.deepEqual(t.comissoes.periodo('2028-02-20', 'quinzenal'), { ini: '2028-02-16', fim: '2028-02-29' });
  assert.deepEqual(t.comissoes.periodo('2027-02-10', 'mensal'), { ini: '2027-02-01', fim: '2027-02-28' });
  assert.deepEqual(t.comissoes.periodo(), { ini: '2026-12-01', fim: '2026-12-31' }); // hoje e a periodicidade da configuração (mensal)
  t.estado.db.config.comissaoPeriodo = 'semanal'; assert.deepEqual(t.comissoes.periodo('2026-12-03'), { ini: '2026-11-30', fim: '2026-12-06' });
});

test('comissão do período: soma fechamentos e estornos e não conta os pagamentos', () => {
  const t = montarFinanceiro((db) => { db.comissoes.push(
    { id: '1', profId: 'p1', data: '2026-12-01', desc: 'Corte', valor: 40 }, { id: '2', profId: 'p1', data: '2026-12-10', desc: 'Estorno', valor: -10 },
    { id: '3', profId: 'p1', data: '2026-12-05', desc: 'Pagamento de comissões', valor: -30 }, { id: '4', profId: 'p1', data: '2026-11-30', desc: 'Corte', valor: 99 }, { id: '5', profId: 'p2', data: '2026-12-02', desc: 'Corte', valor: 7 }); });
  assert.equal(t.comissoes.doPeriodo('p1', { ini: '2026-12-01', fim: '2026-12-31' }), 30);
  assert.equal(t.comissoes.doPeriodo('p1', { ini: '2026-12-01', fim: '2026-12-09' }), 40);
});
