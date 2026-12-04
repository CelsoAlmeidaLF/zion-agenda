import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCadastros } from '../../duplas/montar-cadastros.js';
import { ImportacaoPlanilhaService } from '../../../../src/domain/importacao/importacao-planilha.service.js';
import { IdsSequenciais } from '../../duplas/ids-sequenciais.js';
import { RelogioFixo } from '../../duplas/relogio-fixo.js';
import { parseBoolPlan, parseFolgasPlan, colIdx, DIA_MAPA } from '../../../../src/domain/importacao/celulas.js';
import { MODELOS_PLANILHA, TIPOS_PLANILHA } from '../../../../src/domain/importacao/modelos-planilha.js';
import { PLAN_MAX_BYTES, PLAN_MAX_LINHAS, PLAN_MAX_ZIP_ENTRADAS, PLAN_MAX_XML_BYTES, PALETA_PROF } from '../../../../src/domain/importacao/limites-planilha.js';

const montar = () => {
  const b = montarCadastros();
  const svc = new ImportacaoPlanilhaService({ estado: b.estado, ids: new IdsSequenciais('i'), relogio: new RelogioFixo('2026-12-03', '10:00'), consulta: b.consulta });
  return { ...b, svc };
};
const msg = (fn) => { try { fn(); return null; } catch (e) { return e.message; } };

test('limites e modelos: valores da 0.8.0', () => {
  assert.equal(PLAN_MAX_BYTES, 10 * 1024 * 1024); assert.equal(PLAN_MAX_LINHAS, 50000); assert.equal(PLAN_MAX_ZIP_ENTRADAS, 200); assert.equal(PLAN_MAX_XML_BYTES, 15 * 1024 * 1024);
  assert.equal(PALETA_PROF.length, 7);
  assert.deepEqual([...TIPOS_PLANILHA], ['profissionais', 'servicos', 'clientes']);
  assert.deepEqual(MODELOS_PLANILHA.clientes.linhas[0], ['nome', 'celular', 'aniversario', 'observacoes']);
  assert.throws(() => { TIPOS_PLANILHA.push('x'); }, TypeError);
});

test('células: booleanos, folgas e colunas por apelido', () => {
  assert.equal(parseBoolPlan('Sim'), true); assert.equal(parseBoolPlan('NÃO'), false); assert.equal(parseBoolPlan(''), true); assert.equal(parseBoolPlan('', false), false); assert.equal(parseBoolPlan('talvez'), null);
  assert.deepEqual(parseFolgasPlan('dom, Segunda|sábado'), [0, 1, 6]); assert.deepEqual(parseFolgasPlan(''), []); assert.deepEqual(parseFolgasPlan(null), []); assert.equal(parseFolgasPlan('xyz'), null);
  assert.deepEqual(parseFolgasPlan('seg;seg,1'), [1]);
  assert.equal(DIA_MAPA.dom, 0);
  assert.equal(colIdx(['a', 'fone', 'b'], 'celular', 'fone'), 1); assert.equal(colIdx(['a'], 'z'), -1);
});

test('planejar clientes: dedupe pelo celular, +55, aniversário, erro por linha, cabeçalho e tipo inválidos', () => {
  const { svc } = montar();
  const p = svc.planejar('clientes', [['nome', 'celular', 'aniversario', 'observacoes'], ['Maria Oliveira', '11999991111', '15/03', 'x'], ['Renata', '(11) 91234-5678', '', ''], ['Sem Tel', '123', '', ''], ['Ab', '5511988887777', '', ''], ['Dup', '11999991111', '', '']]);
  assert.equal(p.tipo, 'clientes'); assert.equal(p.totalLinhas, 5); assert.equal(p.existentes, 2); // Renata (já existia) e Dup (repetida na planilha)
  assert.deepEqual(p.novos.map((c) => [c.nome, c.tel, c.aniversario, c.criadoEm]), [['Maria Oliveira', '(11) 99999-1111', '15/03', '2026-12-03'], ['Ab', '(11) 98888-7777', '', '2026-12-03']]);
  assert.deepEqual(p.erros, ['Linha 4 (Sem Tel): celular inválido ("123").']);
  assert.equal(msg(() => svc.planejar('outro', [[], []])), 'Tipo de importação inválido.');
  assert.equal(msg(() => svc.planejar('clientes', [])), 'A planilha está vazia ou sem linhas de dados.');
  assert.equal(msg(() => svc.planejar('clientes', [['a', 'b'], ['1', '2']])), 'Cabeçalho inválido: a planilha de clientes precisa das colunas "nome" e "celular".');
});

test('planejar clientes: aniversário inválido vira vazio e a data de criação do arquivo é respeitada', () => {
  const { svc } = montar();
  const p = svc.planejar('clientes', [['nome', 'celular', 'aniversario', 'criado_em'], ['Joana Lima', '11977776666', '99/99', '2026-10-01']]);
  assert.equal(p.novos[0].aniversario, ''); assert.equal(p.novos[0].criadoEm, '2026-10-01');
});

test('planejar profissionais: folgas, almoço, serviços por nome, cor padrão da paleta e nome inválido', () => {
  const { svc } = montar();
  const p = svc.planejar('profissionais', [['nome', 'comissao', 'cor', 'atende', 'folgas', 'almoco_inicio', 'almoco_fim', 'servicos'], ['Bia', '45', '#9a6fd0', 'sim', 'dom,seg', '12:00', '13:00', 'Corte'], ['Ana', '40', '', '', '', '', '', ''], ['X', 'abc', '', '', '', '', '', '']]);
  assert.deepEqual(p.novos, [{ nome: 'Bia', comissao: 45, cor: '#9a6fd0', atende: true, folgaDias: [0, 1], almoco: [720, 780], servIds: ['s1'] }]);
  assert.equal(p.existentes, 1); assert.deepEqual(p.erros, ['Linha 4: nome inválido.']);
  const q = svc.planejar('profissionais', [['nome', 'comissao'], ['Carla Dias', '30']]);
  assert.equal(q.novos[0].cor, PALETA_PROF[1]); // já existe 1 profissional na base: segunda cor da paleta
});

test('planejar serviços: dedupe por categoria+nome, preço e duração validados, profissionais por nome', () => {
  const { svc } = montar();
  const p = svc.planejar('servicos', [['nome', 'categoria', 'preco', 'duracao', 'profissionais'], ['Escova', 'Cabelos', '70,00', '45', 'Ana'], ['Corte', 'Cabelos', '10', '30', ''], ['Corte', 'x', '10', '30', ''], ['Zz', 'C', '0', '30', ''], ['Yy', 'C', 'abc', '30', '']]);
  assert.deepEqual(p.novos.map((s) => [s.nome, s.categoria, s.preco, s.duracao, s.profs]), [['Escova', 'Cabelos', 70, 45, ['p1']], ['Corte', 'x', 10, 30, []]]);
  assert.equal(p.existentes, 1); assert.equal(p.erros.length, 2); assert.match(p.erros[0], /preço inválido/); assert.match(p.erros[1], /preço inválido/);
});

test('aplicar: grava clientes, profissionais (com vínculo nos serviços) e serviços novos; nasce completo', () => {
  const { svc, estado } = montar();
  assert.equal(svc.aplicar(null), 0); assert.equal(svc.aplicar({ tipo: 'clientes', novos: [] }), 0);
  assert.equal(svc.aplicar({ tipo: 'clientes', novos: [{ nome: 'Joana', tel: '(11) 97777-6666', obs: 'o', criadoEm: '2026-12-03' }] }), 1);
  assert.deepEqual(estado.db.clientes.at(-1), { id: 'i1', nome: 'Joana', tel: '(11) 97777-6666', obs: 'o', criadoEm: '2026-12-03', aniversario: '' });
  svc.aplicar({ tipo: 'profissionais', novos: [{ nome: 'Bia', cor: '#9a6fd0', comissao: 45, atende: true, folgaDias: [0], almoco: null, servIds: ['s1', 'inexistente'] }] });
  const bia = estado.db.profissionais.at(-1);
  assert.deepEqual(bia, { id: 'i2', nome: 'Bia', area: '', cor: '#9a6fd0', anel: '#9a6fd0', bg: '#f7f7f9', comissao: 45, atende: true, ativo: true, folgaDias: [0], almoco: null, tel: '', aniversario: '' });
  assert.ok(estado.db.servicos[0].profs.includes('i2'));
  svc.aplicar({ tipo: 'servicos', novos: [{ nome: 'Escova', categoria: 'Cabelos', preco: 70, duracao: 45, profs: ['p1'] }] });
  assert.deepEqual(estado.db.servicos.at(-1), { id: 'i3', categoria: 'Cabelos', nome: 'Escova', preco: 70, duracao: 45, profs: ['p1'], ativo: true });
});
