import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCadastros } from '../../duplas/montar-cadastros.js';

const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
const campo = (fn) => { try { fn(); return null; } catch (e) { return e.campo; } };
const ok = { nome: 'Escova', categoria: 'Cabelos', preco: 55.5, duracao: 45, profs: ['p1'] };

test('RN-31: salvar cria ativo com preço em 2 casas e remove duplicidade de profissionais; editar mantém o id', () => {
  const { servicos, estado } = montarCadastros();
  const s = servicos.salvar({ ...ok, nome: '  Escova  ', preco: 55.499999, profs: ['p1', 'p1'] });
  assert.deepEqual(s, { id: 'n1', nome: 'Escova', categoria: 'Cabelos', preco: 55.5, duracao: 45, profs: ['p1'], ativo: true });
  assert.equal(servicos.salvar({ ...ok, preco: 60 }, 'n1').preco, 60); assert.equal(estado.db.servicos.length, 2);
  assert.equal(msg(() => servicos.salvar(ok, 'zzz')), 'Serviço não encontrado.');
});

test('RN-31: validação de nome, categoria, preço, duração e profissionais', () => {
  const { servicos } = montarCadastros(); const v = (o) => msg(() => servicos.validar({ ...ok, ...o }));
  assert.equal(v({ nome: 'E' }), 'Preencha nome e categoria.'); assert.equal(v({ categoria: ' ' }), 'Preencha nome e categoria.'); assert.equal(v({ nome: undefined }), 'Preencha nome e categoria.');
  assert.equal(v({ nome: 'x'.repeat(121) }), 'Nome (até 120) ou categoria (até 80) grande demais.'); assert.equal(v({ categoria: 'x'.repeat(81) }), 'Nome (até 120) ou categoria (até 80) grande demais.');
  for (const p of [0, -1, NaN, '5', 1e6 + 1]) assert.equal(campo(() => servicos.validar({ ...ok, preco: p })), 'preco');
  assert.equal(v({ preco: 1e6 }), null);
  for (const d of [4, 725, 7, 5.5, '30']) assert.equal(campo(() => servicos.validar({ ...ok, duracao: d })), 'duracao');
  assert.equal(v({ duracao: 5 }), null); assert.equal(v({ duracao: 720 }), null);
  assert.equal(v({ profs: 'p1' }), 'Lista de profissionais inválida.'); assert.equal(v({ profs: ['zzz'] }), 'Profissional não encontrado.');
  assert.deepEqual(servicos.validar({ nome: 'Ab', categoria: 'C', preco: 1, duracao: 5 }).profs, []);
});

test('excluir: só se nunca foi usado (e leva as regras de comissão); senão orienta a desativar; ativar liga e desliga', () => {
  const { servicos, estado } = montarCadastros((db) => { db.regrasComissao.push({ id: 'r1', profId: 'p1', servicoId: 's2', pct: 10 }); });
  const novo = servicos.salvar(ok); assert.equal(servicos.servicoUsado('s1'), true); assert.equal(servicos.servicoUsado(novo.id), false);
  assert.match(msg(() => servicos.excluir('s1')), /já foi usado em agendamentos e não pode ser excluído\. Desative-o/);
  estado.db.regrasComissao.push({ id: 'r2', profId: 'p1', servicoId: novo.id, pct: 5 });
  servicos.excluir(novo.id); assert.equal(estado.db.servicos.length, 1); assert.deepEqual(estado.db.regrasComissao.map((r) => r.id), ['r1']);
  assert.equal(msg(() => servicos.excluir('zzz')), 'Serviço não encontrado.');
  servicos.ativar('s1', 0); assert.equal(estado.db.servicos[0].ativo, false); servicos.ativar('s1', true); assert.equal(estado.db.servicos[0].ativo, true);
  assert.equal(msg(() => servicos.ativar('zzz', true)), 'Serviço não encontrado.');
});
