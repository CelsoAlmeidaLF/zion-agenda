import test from 'node:test';
import assert from 'node:assert/strict';
import { montarFinanceiro, msg } from '../../duplas/montar-financeiro.js';

const camp = (fn) => { try { fn(); return null; } catch (e) { return e.campo; } };

test('resumo: entradas, saídas, inicial, final e total por forma, em centavos', () => {
  const t = montarFinanceiro((db) => { db.caixaInicial['2026-12-03'] = 50.1; db.movimentos.push(
    { id: '1', data: '2026-12-03', tipo: 'entrada', valor: 100.1, forma: 'pix' }, { id: '2', data: '2026-12-03', tipo: 'entrada', valor: 0.2, forma: 'dinheiro' },
    { id: '3', data: '2026-12-03', tipo: 'saida', valor: 20.05, forma: 'dinheiro' }, { id: '4', data: '2026-12-02', tipo: 'entrada', valor: 999, forma: 'pix' }); });
  const r = t.caixa.resumo('2026-12-03');
  assert.deepEqual([r.nEnt, r.nSai, r.sEnt, r.sSai, r.inicial, r.final], [2, 1, 100.3, 20.05, 50.1, 130.35]);
  assert.deepEqual(r.porForma, { pix: 100.1, dinheiro: -19.85 }); assert.equal(r.mv.length, 3);
  const v = t.caixa.resumo('2026-12-09'); assert.deepEqual([v.nEnt, v.nSai, v.inicial, v.final, v.porForma], [0, 0, 0, 0, {}]);
});

test('lancarMovimento: entrada e saída com categoria, autor e hora do relógio', () => {
  const t = montarFinanceiro();
  const m = t.caixa.lancarMovimento({ data: '2026-12-03', tipo: 'entrada', titulo: 'Venda de produto', valor: 35.5, forma: 'pix' });
  assert.deepEqual(m, { id: 'id1', data: '2026-12-03', hora: '11:00', tipo: 'entrada', cat: 'Entrada', titulo: 'Venda de produto', desc: 'Por: ZION', valor: 35.5, forma: 'pix' });
  assert.equal(t.caixa.lancarMovimento({ data: '2026-12-03', tipo: 'saida', titulo: 'Material', valor: 10, forma: 'dinheiro' }).cat, 'Saída');
  assert.equal(t.estado.db.movimentos.length, 2);
});

test('lancarMovimento: recusas, na ordem da 0.8.0 (título, valor, tipo/forma)', () => {
  const t = montarFinanceiro(); const base = { data: '2026-12-03', tipo: 'entrada', titulo: 'Material', valor: 10, forma: 'pix' };
  const l = (o) => msg(() => t.caixa.lancarMovimento({ ...base, ...o }));
  assert.equal(l({ titulo: 'ab' }), 'Descreva o lançamento.'); assert.equal(camp(() => t.caixa.lancarMovimento({ ...base, titulo: '' })), 'titulo');
  assert.equal(l({ titulo: 'x'.repeat(201) }), 'Descrição pode ter até 200 caracteres.');
  assert.equal(l({ valor: NaN }), 'Valor inválido: use um valor de até R$ 1.000.000.000,00.');
  assert.equal(l({ valor: 0 }), 'Valor deve ser maior que zero.'); assert.equal(l({ valor: -1 }), 'Valor deve ser maior que zero.');
  assert.equal(l({ tipo: 'outro' }), 'Tipo ou forma inválidos.'); assert.equal(l({ forma: 'conta' }), 'Tipo ou forma inválidos.'); assert.equal(l({ forma: 'boleto' }), 'Tipo ou forma inválidos.');
  assert.equal(l({ titulo: 'ab', valor: NaN }), 'Descreva o lançamento.'); // o primeiro erro vence
  assert.equal(t.estado.db.movimentos.length, 0);
});

test('definirValorInicial: grava o valor do dia; negativo e NaN são recusados', () => {
  const t = montarFinanceiro();
  t.caixa.definirValorInicial('2026-12-03', 120.5); assert.equal(t.estado.db.caixaInicial['2026-12-03'], 120.5);
  t.caixa.definirValorInicial('2026-12-03', 0); assert.equal(t.estado.db.caixaInicial['2026-12-03'], 0);
  for (const v of [-1, NaN]) assert.equal(msg(() => t.caixa.definirValorInicial('2026-12-03', v)), 'Valor inválido: use um valor de até R$ 1.000.000.000,00.');
});
