import test from 'node:test';
import assert from 'node:assert/strict';
import { MensagensService } from '../../../../src/domain/mensagens/mensagens.service.js';
import { dimensoesFinais } from '../../../../src/domain/mensagens/imagem.js';
import { estadoVazio } from '../../../../src/domain/estado/estado-inicial.js';
import { ConsultaEstado } from '../../../../src/domain/estado/consulta-estado.js';
import { RelogioFixo } from '../../duplas/relogio-fixo.js';
import { IdsSequenciais } from '../../duplas/ids-sequenciais.js';

function montar() {
  const estado = { db: estadoVazio() };
  estado.db.clientes.push({ id: 'c1', nome: 'Renata', tel: '(11) 91234-5678', obs: '', criadoEm: '2026-12-01', aniversario: '', ultimaMsg: '' });
  const s = new MensagensService({ estado, ids: new IdsSequenciais('m'), relogio: new RelogioFixo('2026-12-10', '10:00'), consulta: new ConsultaEstado(estado) });
  return { estado, s };
}

test('base nova já traz os 4 modelos iniciais, em ordem alfabética na lista', () => {
  const { s } = montar();
  assert.deepEqual(s.modelos().map((m) => m.titulo), ['Aniversário', 'Confirmação de horário', 'Lembrete de horário', 'Promoção']);
});

test('criar, editar e excluir modelo; título repetido e vazio são recusados', () => {
  const { s, estado } = montar();
  const novo = s.salvarModelo({ titulo: 'Retorno', corpo: 'Oi {primeiro_nome}!' });
  assert.equal(estado.db.modelosMensagem.length, 5);
  s.salvarModelo({ titulo: 'Retorno 2', corpo: 'Novo texto' }, novo.id);
  assert.equal(estado.db.modelosMensagem.find((m) => m.id === novo.id).titulo, 'Retorno 2');
  assert.throws(() => s.salvarModelo({ titulo: 'promoção', corpo: 'x' }), /Já existe/);
  assert.throws(() => s.salvarModelo({ titulo: '', corpo: 'x' }), /título/);
  assert.throws(() => s.salvarModelo({ titulo: 'Ok', corpo: 'x' }, 'naoexiste'), /não encontrado/);
  s.excluirModelo(novo.id);
  assert.equal(estado.db.modelosMensagem.length, 4);
  assert.throws(() => s.excluirModelo(novo.id), /não encontrado/);
});

test('os modelos iniciais também podem ser excluídos (todos) e não voltam sozinhos', () => {
  const { s, estado } = montar();
  for (const m of [...estado.db.modelosMensagem]) s.excluirModelo(m.id);
  assert.deepEqual(estado.db.modelosMensagem, []);
});

test('limite de 100 modelos', () => {
  const { s } = montar();
  for (let i = 0; i < 96; i++) s.salvarModelo({ titulo: `Modelo ${i}`, corpo: 'x' });
  assert.throws(() => s.salvarModelo({ titulo: 'Mais um', corpo: 'x' }), /Limite de 100/);
});

test('registrarAbertura grava só a data de hoje no cliente; cliente inexistente devolve null', () => {
  const { s, estado } = montar();
  assert.equal(s.registrarAbertura('c1'), '2026-12-10');
  assert.equal(estado.db.clientes[0].ultimaMsg, '2026-12-10');
  assert.equal(s.registrarAbertura('zz'), null);
  assert.equal(JSON.stringify(estado.db.clientes[0]).includes('Oi'), false);
});

test('imagem: lado maior até 1600 px, mantém a proporção, nunca amplia', () => {
  assert.deepEqual(dimensoesFinais(4000, 3000), { largura: 1600, altura: 1200 });
  assert.deepEqual(dimensoesFinais(3000, 4000), { largura: 1200, altura: 1600 });
  assert.deepEqual(dimensoesFinais(800, 600), { largura: 800, altura: 600 });
  assert.deepEqual(dimensoesFinais(1600, 1600), { largura: 1600, altura: 1600 });
  assert.deepEqual(dimensoesFinais(100000, 10), { largura: 1600, altura: 1 });
  for (const [l, a] of [[0, 10], [10, -1], [NaN, 1]]) assert.throws(() => dimensoesFinais(l, a), RangeError);
});
