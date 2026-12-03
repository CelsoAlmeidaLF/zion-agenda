import test from 'node:test';
import assert from 'node:assert/strict';
import { STATUS_NOMES, STATUS_MANUAIS, FORMAS, formaValida, PASSOS_GRADE, PERIODOS_COMISSAO, LEMBRETE_OPCOES, LEMBRETE_PADRAO, NOME_DIA, DIAS_ORDEM } from '../../../src/domain/catalogos.js';
import { ErroDeDominio, ErroNaoImplementado, DadosInvalidos } from '../../../src/domain/compartilhado/erros.js';
import { Relogio } from '../../../src/domain/compartilhado/relogio.js';
import { GeradorDeId } from '../../../src/domain/compartilhado/gerador-id.js';

test('catálogos: a ordem e os textos são os da 0.8.0 (a ordem de STATUS vira a ordem dos campos validados)', () => {
  assert.deepEqual(Object.keys(STATUS_NOMES), ['marcado', 'confirmado', 'espera', 'iniciado', 'atrasado', 'cancelado', 'pago', 'pendente']);
  assert.equal(STATUS_NOMES.pendente, 'Fechado (pendente)');
  assert.deepEqual([...STATUS_MANUAIS], ['marcado', 'confirmado', 'espera', 'iniciado', 'atrasado', 'cancelado']); // RN-04: pago e pendente só pelo fechamento
  assert.deepEqual(Object.keys(FORMAS), ['pix', 'dinheiro', 'credito', 'debito', 'conta']);
  assert.equal(FORMAS.conta.nome, 'Crédito do cliente');
  assert.deepEqual([...PASSOS_GRADE], [15, 30, 60]);
  assert.deepEqual(Object.keys(PERIODOS_COMISSAO), ['semanal', 'quinzenal', 'mensal']);
  assert.deepEqual([...LEMBRETE_OPCOES], [0, 7, 15, 30]);
  assert.equal(LEMBRETE_PADRAO, 7);
  assert.equal(NOME_DIA[0], 'domingo');
  assert.deepEqual([...DIAS_ORDEM], [1, 2, 3, 4, 5, 6, 0]);
});

test('catálogos são imutáveis', () => {
  assert.throws(() => { 'use strict'; STATUS_MANUAIS.push('x'); }, TypeError);
  assert.throws(() => { 'use strict'; FORMAS.pix.nome = 'x'; }, TypeError);
});

test('formaValida: só as chaves de FORMAS (nada herdado do protótipo)', () => {
  for (const k of ['pix', 'dinheiro', 'credito', 'debito', 'conta']) assert.equal(formaValida(k), true);
  for (const k of ['boleto', '', null, undefined, 'toString', '__proto__', 'constructor', 1]) assert.equal(formaValida(k), false, String(k));
});

test('erros: ErroDeDominio guarda o campo; DadosInvalidos e ErroNaoImplementado são Error', () => {
  const e = new ErroDeDominio('Data inválida.', { campo: 'data' });
  assert.ok(e instanceof Error);
  assert.equal(e.message, 'Data inválida.');
  assert.equal(e.campo, 'data');
  assert.equal(new ErroDeDominio('x').campo, undefined);
  assert.ok(new DadosInvalidos('x') instanceof Error);
  assert.match(new ErroNaoImplementado('Porta.metodo').message, /Porta\.metodo/);
});

test('Relogio e GeradorDeId são abstratos: chamar sem implementar lança ErroNaoImplementado', () => {
  const r = new Relogio();
  for (const m of ['hoje', 'agoraMin', 'agoraHHMM', 'agoraIso', 'agoraMs']) assert.throws(() => r[m](), ErroNaoImplementado, m);
  assert.throws(() => new GeradorDeId().novo(), ErroNaoImplementado);
});
