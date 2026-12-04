import test from 'node:test';
import assert from 'node:assert/strict';
import { montarFinanceiro, msg } from '../../duplas/montar-financeiro.js';

/** fechamento pago de R$ 100 no Pix com comissão de 40 (p1) */
function comFechamento(ajusta) {
  const t = montarFinanceiro(ajusta); t.item('a1');
  const f = t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', forma: 'pix' });
  return { t, f };
}
const camp = (fn) => { try { fn(); return null; } catch (e) { return e.campo; } };

test('RN-10: estorno parcial devolve comissão proporcional, lança saída no caixa e mantém o fechamento pago', () => {
  const { t, f } = comFechamento();
  const e = t.estornos.estornar(f.id, { valor: 25, forma: 'pix', motivo: 'Cliente insatisfeita' }, { data: '2026-12-04', hora: '09:00' });
  assert.deepEqual(e, { id: e.id, data: '2026-12-04', hora: '09:00', valor: 25, forma: 'pix', motivo: 'Cliente insatisfeita', por: 'ZION', comissoes: [{ profId: 'p1', valor: 10 }] });
  assert.equal(f.status, 'pago'); assert.equal(t.estornos.saldoEstornavel(f), 75); assert.equal(t.estornos.estornadoC(f), 2500);
  assert.deepEqual(t.estado.db.movimentos.at(-1), { id: t.estado.db.movimentos.at(-1).id, data: '2026-12-04', hora: '09:00', tipo: 'saida', cat: 'Estorno', titulo: 'Estorno do fechamento nº 000001', desc: 'Cliente insatisfeita', valor: 25, forma: 'pix' });
  const c = t.estado.db.comissoes.at(-1); assert.equal(c.valor, -10); assert.equal(c.ref, 'Estorno do fechamento nº 000001'); assert.equal(t.comissoes.saldo('p1'), 30);
});

test('RN-10: o último estorno zera o fechamento (estornado) e devolve toda a comissão que faltava', () => {
  const { t, f } = comFechamento();
  t.estornos.estornar(f.id, { valor: 33.33, forma: 'dinheiro', motivo: 'primeiro' });
  t.estornos.estornar(f.id, { valor: 66.67, forma: 'dinheiro', motivo: 'segundo' });
  assert.equal(f.status, 'estornado'); assert.equal(t.estornos.saldoEstornavel(f), 0);
  assert.equal(t.comissoes.saldo('p1'), 0); // 40 recebido, 40 devolvido no total
  assert.equal(msg(() => t.estornos.planejar(f.id, { valor: 1, forma: 'pix', motivo: 'abc' })), 'Este fechamento já foi estornado por inteiro.');
});

test('estorno para a conta do cliente vira crédito (não sai do caixa)', () => {
  const { t, f } = comFechamento(); const movs = t.estado.db.movimentos.length;
  t.estornos.estornar(f.id, { valor: 40, forma: 'conta', motivo: 'crédito para próxima' });
  assert.equal(t.estado.db.movimentos.length, movs); assert.equal(t.clientes.saldo('c1'), 40);
  assert.equal(t.estado.db.contaCliente.at(-1).desc, 'Estorno do fechamento nº 000001 · crédito para próxima');
});

test('o gestor escolhe a comissão a devolver por profissional (de 0 até o que falta)', () => {
  const { t, f } = comFechamento();
  const e = t.estornos.estornar(f.id, { valor: 50, forma: 'pix', motivo: 'ajuste', comissoes: { p1: 5 } });
  assert.deepEqual(e.comissoes, [{ profId: 'p1', valor: 5 }]);
  const z = t.estornos.estornar(f.id, { valor: 10, forma: 'pix', motivo: 'ajuste 2', comissoes: { p1: 0 } });
  assert.deepEqual(z.comissoes, []); // devolver 0 não grava linha
  const p = t.estornos.planejar(f.id, { valor: 10, forma: 'pix', motivo: 'abc' });
  assert.equal(p.comissoes[0].faltaC, 3500); assert.equal(p.saldoC, 4000);
});

test('planejar: cada recusa tem a mensagem e o campo certos e não grava nada', () => {
  const { t, f } = comFechamento(); const antes = JSON.stringify(t.estado.db);
  const p = (o) => msg(() => t.estornos.planejar(f.id, { valor: 10, forma: 'pix', motivo: 'motivo ok', ...o }));
  assert.equal(msg(() => t.estornos.planejar('zzz', {})), 'Fechamento não encontrado.');
  assert.equal(p({ valor: 'x' }), 'Informe o valor do estorno.'); assert.equal(camp(() => t.estornos.planejar(f.id, { valor: NaN })), 'valor');
  assert.equal(p({ valor: 0.001 }), 'O valor do estorno deve ser de pelo menos R$ 0,01.');
  assert.equal(p({ valor: 100.01 }), 'O valor passa do máximo que ainda pode ser estornado (R$ 100,00).');
  assert.equal(p({ forma: 'boleto' }), 'Escolha como o valor será devolvido.'); assert.equal(camp(() => t.estornos.planejar(f.id, { valor: 1, forma: 1 })), 'forma');
  assert.equal(p({ motivo: 'ab' }), 'Informe o motivo do estorno (de 3 a 200 caracteres).'); assert.equal(p({ motivo: 'x'.repeat(201) }), 'Informe o motivo do estorno (de 3 a 200 caracteres).');
  assert.equal(p({ comissoes: [] }), 'Comissões a devolver inválidas.'); assert.equal(p({ comissoes: 'x' }), 'Comissões a devolver inválidas.');
  assert.equal(p({ comissoes: { zzz: 1 } }), 'Comissão de um profissional que não recebeu neste fechamento.');
  assert.equal(p({ comissoes: { p1: 'x' } }), 'Valor inválido na comissão de Ana.');
  assert.equal(p({ comissoes: { p1: -1 } }), 'A comissão a devolver de Ana não pode ser negativa.');
  assert.equal(p({ comissoes: { p1: 40.01 } }), 'A comissão a devolver de Ana passa do que ainda não foi devolvido (R$ 40,00).');
  assert.equal(camp(() => t.estornos.planejar(f.id, { valor: 1, forma: 'pix', motivo: 'abc', comissoes: { p1: -1 } })), 'com-p1');
  assert.equal(p({ comissoes: null }), null); assert.equal(p({ comissoes: undefined }), null);
  assert.equal(JSON.stringify(t.estado.db), antes);
});

test('fechamento pendente não tem estorno; status incoerente sem saldo também recusa', () => {
  const t = montarFinanceiro(); t.item('a1');
  const f = t.fechamentos.fechar({ clienteId: 'c1', data: '2026-12-03', pagarAgora: false });
  assert.equal(msg(() => t.estornos.planejar(f.id, { valor: 1, forma: 'pix', motivo: 'abc' })), 'Fechamento pendente não tem estorno: ainda não entrou dinheiro.');
  f.status = 'pago'; f.total = 0; assert.equal(msg(() => t.estornos.planejar(f.id, { valor: 1, forma: 'pix', motivo: 'abc' })), 'Não há valor a estornar neste fechamento.');
});

test('comissaoEstorno: fechamento sem total não sugere nada; sugestão proporcional com arredondamento acumulado', () => {
  const { t, f } = comFechamento();
  assert.deepEqual(t.estornos.comissaoEstorno({ ...f, total: 0, estornos: [] }, 100), []);
  const s = t.estornos.comissaoEstorno(f, 3333); assert.equal(s[0].recC, 4000); assert.equal(s[0].sugC, 1333);
  const z = t.estornos.comissaoEstorno(f, 10000); assert.equal(z[0].sugC, 4000);
  assert.equal(t.estornos.referencia(f), 'Estorno do fechamento nº 000001');
  assert.equal(t.estornos.estornadoC({ estornos: undefined }), 0);
});
