import {test} from 'node:test';
import assert from 'node:assert/strict';
import {PIN_TAMANHO, aplicarTecla, proximoAtivo, soDigitos, teclaDoTeclado, textoProgresso} from '../../../src/ui/shell/teclado-pin-logica.js';

test('o PIN tem 6 dígitos', () => assert.equal(PIN_TAMANHO, 6));

test('aplicarTecla acrescenta dígitos na ordem', () => {
  let v = '';
  for (const k of '735190') v = aplicarTecla(v, k);
  assert.equal(v, '735190');
});

test('aplicarTecla respeita o limite de 6: o 7o dígito é ignorado', () => {
  assert.equal(aplicarTecla('123456', '7'), '123456');
  assert.equal(aplicarTecla('12345', '6'), '123456');
});

test('apagar tira o último dígito e em campo vazio não faz nada', () => {
  assert.equal(aplicarTecla('123456', 'apagar'), '12345');
  assert.equal(aplicarTecla('1', 'apagar'), '');
  assert.equal(aplicarTecla('', 'apagar'), '');
});

test('tecla desconhecida ou texto não numérico não altera o valor', () => {
  assert.equal(aplicarTecla('12', 'a'), '12');
  assert.equal(aplicarTecla('12', '10'), '12');
  assert.equal(aplicarTecla('12', undefined), '12');
  assert.equal(aplicarTecla('1a2-3', '4'), '1234'); // valor sujo é saneado antes
});

test('soDigitos limpa e corta em 6 (e aceita null)', () => {
  assert.equal(soDigitos('12 34-56789'), '123456');
  assert.equal(soDigitos(null), '');
});

test('textoProgresso diz só a contagem, nunca os dígitos', () => {
  assert.equal(textoProgresso(3), '3 de 6 dígitos');
  assert.equal(textoProgresso(0), '0 de 6 dígitos');
  assert.equal(textoProgresso(6), '6 de 6 dígitos');
  assert.doesNotMatch(textoProgresso(3), /\d{2,}/);
});

test('teclaDoTeclado mapeia dígitos e Backspace; o resto é null', () => {
  assert.equal(teclaDoTeclado('7'), '7');
  assert.equal(teclaDoTeclado('Backspace'), 'apagar');
  for (const k of ['Enter', 'a', 'Tab', 'F5', '10', undefined]) assert.equal(teclaDoTeclado(k), null);
});

test('proximoAtivo: campo incompleto fica; completo passa ao próximo incompleto; o último fica', () => {
  assert.equal(proximoAtivo(['123', '', ''], 0), 0);
  assert.equal(proximoAtivo(['123456', '', ''], 0), 1);
  assert.equal(proximoAtivo(['123456', '123456', ''], 0), 2);
  assert.equal(proximoAtivo(['123456', '123456'], 1), 1);
});
