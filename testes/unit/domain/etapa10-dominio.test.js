import test from 'node:test';
import assert from 'node:assert/strict';
import { montarCadastros } from '../duplas/montar-cadastros.js';

test('ClientesService.buscar: nome ou telefone por dígitos; sem termo lista todos em pt-BR', () => {
  const { clientes, estado } = montarCadastros();
  estado.db.clientes.push({ id: 'c2', nome: 'Ângela Pires', tel: '(21) 98765-4321', obs: '', criadoEm: '2026-12-01', aniversario: '' }, { id: 'c3', nome: 'Beatriz', tel: '(11) 90000-0000', obs: '', criadoEm: '2026-12-01', aniversario: '' });
  assert.deepEqual(clientes.buscar().map((c) => c.id), ['c2', 'c3', 'c1']);
  assert.deepEqual(clientes.buscar('BEAT').map((c) => c.id), ['c3']);
  assert.deepEqual(clientes.buscar('98765').map((c) => c.id), ['c2']);
  assert.deepEqual(clientes.buscar('(21) 98765').map((c) => c.id), ['c2']);
  assert.deepEqual(clientes.buscar('inexistente'), []);
});

test('ConfiguracaoService.identificarPrimeiroAcesso: exige 2 letras em cada campo, apara e corta em 60; erro traz o campo', () => {
  const { configuracao, estado } = montarCadastros();
  const e = (d) => { try { configuracao.identificarPrimeiroAcesso(d); return null; } catch (er) { return er; } };
  assert.equal(e({ estabelecimento: 'A', usuario: 'Bia' }).campo, 'estabelecimento');
  assert.equal(e({ estabelecimento: 'Studio', usuario: ' ' }).campo, 'usuario');
  assert.equal(e({ estabelecimento: undefined, usuario: 'Bia' }).campo, 'estabelecimento');
  const antes = estado.db.config.horario; configuracao.identificarPrimeiroAcesso({ estabelecimento: `  ${'x'.repeat(80)} `, usuario: ' Bia ' });
  assert.equal(estado.db.config.estabelecimento.length, 60); assert.equal(estado.db.config.usuario, 'Bia'); assert.equal(estado.db.config.horario, antes, 'preserva o horário');
});
