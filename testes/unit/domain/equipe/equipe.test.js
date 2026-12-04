import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCadastros } from '../../duplas/montar-cadastros.js';

const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };
const campo = (fn) => { try { fn(); return null; } catch (e) { return e.campo; } };
const dados = { nome: 'Bia', comissao: 35, cor: '#ff0000', atende: true, folgaDias: [0], almoco: [720, 780] };

test('RN-47: servicosDoProf só os ativos, em ordem alfabética; vincularServicos não toca nos desativados', () => {
  const { equipe, estado } = montarCadastros((db) => { db.servicos.push({ id: 's2', categoria: 'x', nome: 'Barba', preco: 1, duracao: 5, profs: ['p1'], ativo: true }, { id: 's3', categoria: 'x', nome: 'Antigo', preco: 1, duracao: 5, profs: ['p1'], ativo: false }); });
  assert.deepEqual(equipe.servicosDoProf('p1').map((s) => s.nome), ['Barba', 'Corte']);
  equipe.vincularServicos('p1', new Set(['s2']));
  assert.deepEqual(estado.db.servicos.map((s) => s.profs.includes('p1')), [false, true, true]); // s3 desativado continua vinculado
  equipe.vincularServicos('p1', new Set(['s1', 's2', 's3'])); assert.deepEqual(estado.db.servicos.map((s) => s.profs.includes('p1')), [true, true, true]);
});

test('validarProfissional: nome, comissão, almoço incompleto, disponibilidade e almoço já gravado (RN-47)', () => {
  const { equipe } = montarCadastros();
  assert.deepEqual(equipe.validarProfissional(dados), { nome: 'Bia', comissao: 35, cor: '#ff0000', atende: true, folgaDias: [0], almoco: [720, 780] });
  assert.equal(msg(() => equipe.validarProfissional({ ...dados, nome: 'B' })), 'Informe o nome.');
  assert.equal(msg(() => equipe.validarProfissional({ ...dados, nome: 'x'.repeat(121) })), 'Nome pode ter até 120 caracteres.');
  for (const c of [-1, 100.5, 10.555, NaN]) assert.equal(campo(() => equipe.validarProfissional({ ...dados, comissao: c })), 'comissao');
  assert.equal(msg(() => equipe.validarProfissional({ ...dados, almocoIncompleto: 'almocoFim' })), 'Escolha o início e o fim do almoço, ou Sem almoço nos dois.');
  assert.equal(campo(() => equipe.validarProfissional({ ...dados, almocoIncompleto: 'almocoFim' })), 'almocoFim');
  assert.equal(msg(() => equipe.validarProfissional({ ...dados, almoco: [725, 780] })), 'O almoço deve usar horários múltiplos de 15 min (intervalo da grade).');
  const { equipe: e2, estado } = montarCadastros(); estado.db.profissionais[0].almoco = [725, 780];
  assert.deepEqual(e2.validarProfissional({ ...dados, almoco: [725, 780] }, 'p1').almoco, [725, 780]); // já gravado: mantém
  assert.equal(msg(() => e2.validarProfissional({ ...dados, almoco: [725, 780] }, 'zzz')), 'O almoço deve usar horários múltiplos de 15 min (intervalo da grade).');
});

test('salvarProfissional: cria com anel/bg/area/ativo na ordem da 0.8.0, vincula serviços e edita', () => {
  const { equipe, estado } = montarCadastros();
  const id = equipe.salvarProfissional(equipe.validarProfissional(dados), null, new Set(['s1']));
  assert.equal(id, 'n1');
  assert.deepEqual(Object.keys(estado.db.profissionais.at(-1)), ['id', 'area', 'nome', 'comissao', 'cor', 'atende', 'folgaDias', 'almoco', 'tel', 'aniversario', 'anel', 'bg', 'ativo']); // nasce completo (0.11.0)
  assert.deepEqual(estado.db.profissionais.at(-1), { id: 'n1', area: '', nome: 'Bia', comissao: 35, cor: '#ff0000', atende: true, folgaDias: [0], almoco: [720, 780], tel: '', aniversario: '', anel: '#ff0000', bg: '#f7f7f9', ativo: true });
  assert.deepEqual(estado.db.servicos[0].profs, ['p1', 'n1']);
  equipe.salvarProfissional({ ...dados, nome: 'Bianca', folgaDias: [], almoco: null }, 'n1', new Set());
  assert.equal(estado.db.profissionais.at(-1).nome, 'Bianca'); assert.deepEqual(estado.db.servicos[0].profs, ['p1']);
  assert.equal(msg(() => equipe.salvarProfissional(dados, 'zzz', new Set())), 'Profissional não encontrado.');
});

test('validarContato (0.11.0): celular e aniversário opcionais; recusa inválidos com campo', () => {
  const { equipe } = montarCadastros();
  assert.deepEqual(equipe.validarContato({}), { tel: '', aniversario: '' });
  assert.deepEqual(equipe.validarContato({ tel: '(11) 98888-7777', aniversario: '1990-05-12' }), { tel: '(11) 98888-7777', aniversario: '12/05/1990' });
  assert.equal(msg(() => equipe.validarContato({ tel: '123' })), 'Celular inválido. Use (DDD) 9XXXX-XXXX ou deixe em branco.');
  assert.equal(msg(() => equipe.validarContato({ aniversario: '99/99' })), 'Aniversário inválido. Use dd/mm ou dd/mm/aaaa.');
  const { equipe: e2, estado } = montarCadastros();
  const id = e2.salvarProfissional({ ...dados, ...e2.validarContato({ tel: '(11) 98888-7777', aniversario: '12/05' }) }, null, new Set());
  assert.equal(estado.db.profissionais.at(-1).tel, '(11) 98888-7777'); assert.equal(id, 'n1');
});

test('RN-30: inativar devolve os atendimentos futuros abertos (em ordem); reativar volta ao normal', () => {
  const { equipe, agenda, estado } = montarCadastros();
  const x = agenda.criarAgendamento({ data: '2026-12-05', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 600 });
  const y = agenda.criarAgendamento({ data: '2026-12-04', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 660 });
  const z = agenda.criarAgendamento({ data: '2026-12-04', clienteId: 'c1', profId: 'p1', servicoId: 's1', inicio: 540 }); agenda.mudarStatus(z.id, 'cancelado');
  estado.db.agendamentos.push({ ...x, id: 'passado', data: '2026-12-01' });
  assert.deepEqual(equipe.inativarProfissional('p1').map((a) => a.id), [y.id, x.id]);
  assert.equal(estado.db.profissionais[0].ativo, false); equipe.reativarProfissional('p1'); assert.equal(estado.db.profissionais[0].ativo, true);
  assert.equal(msg(() => equipe.inativarProfissional('zzz')), 'Profissional não encontrado.'); assert.equal(msg(() => equipe.reativarProfissional('zzz')), 'Profissional não encontrado.');
});
