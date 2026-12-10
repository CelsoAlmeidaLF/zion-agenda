import test from 'node:test';
import assert from 'node:assert/strict';
import { Hora, pad } from '../../../../src/domain/compartilhado/hora.js';
import { Telefone } from '../../../../src/domain/compartilhado/telefone.js';
import { Percentual } from '../../../../src/domain/compartilhado/percentual.js';
import { iniciais, normalizarTexto, normalizarCabecalho } from '../../../../src/domain/compartilhado/texto.js';

test('Hora: formatar e paraMinutos fazem ida e volta; RE só aceita 00:00 a 23:59', () => {
  assert.equal(pad(7), '07');
  assert.equal(Hora.formatar(0), '00:00');
  assert.equal(Hora.formatar(8 * 60 + 5), '08:05');
  assert.equal(Hora.formatar(1439), '23:59');
  assert.equal(Hora.paraMinutos('19:45'), 1185);
  for (let m = 0; m < 1440; m += 37) assert.equal(Hora.paraMinutos(Hora.formatar(m)), m);
  for (const h of ['00:00', '09:30', '23:59']) assert.equal(Hora.ehValida(h), true, h);
  for (const h of ['24:00', '9:30', '12:60', '', null, 'ab:cd']) assert.equal(Hora.ehValida(h), false, String(h));
});

test('Telefone.mascarar: máscara enquanto digita, até 11 dígitos', () => {
  const casos = [['', ''], ['1', '(1'], ['11', '(11'], ['119', '(11) 9'], ['119123', '(11) 9123'], ['1191234', '(11) 9123-4'], ['11912345678', '(11) 91234-5678'], ['1134567890', '(11) 3456-7890'], ['119123456789999', '(11) 91234-5678']];
  for (const [entrada, esperado] of casos) assert.equal(Telefone.mascarar(entrada), esperado, entrada);
});

test('Telefone.RE: celular (11) 9XXXX-XXXX e fixo (11) XXXX-XXXX; recusa o resto', () => {
  for (const t of ['(11) 91234-5678', '(11) 3456-7890']) assert.equal(Telefone.ehValido(t), true, t);
  for (const t of ['11912345678', '(11) 1234-567', '(11)91234-5678', '(1) 91234-5678', '']) assert.equal(Telefone.ehValido(t), false, t);
  assert.equal(Telefone.digitos('(11) 91234-5678'), '11912345678');
});

test('Telefone.normalizarImportado: tira +55, exige 10 ou 11 dígitos, devolve null se inválido (RN-58)', () => {
  assert.deepEqual(Telefone.normalizarImportado('+55 11 91234-5678'), { tel: '(11) 91234-5678', dig: '11912345678' });
  assert.deepEqual(Telefone.normalizarImportado('(11) 3456-7890'), { tel: '(11) 3456-7890', dig: '1134567890' });
  assert.deepEqual(Telefone.normalizarImportado(5511912345678), { tel: '(11) 91234-5678', dig: '11912345678' });
  for (const v of ['12345', '', null, '119123456789', '55119123']) assert.equal(Telefone.normalizarImportado(v), null, String(v));
});

test('Percentual: até 2 casas, de 0 a 100', () => {
  for (const v of [0, 40, 12.5, 100, 33.33]) assert.equal(Percentual.ehValido(v), true, String(v));
  for (const v of [-1, 100.01, 40.555, NaN, Infinity, '40', null]) assert.equal(Percentual.ehValido(v), false, String(v));
  assert.equal(Percentual.interpretar('12,5'), 12.5);
  assert.equal(Percentual.interpretar(' 40% '), 40);
  assert.equal(Percentual.interpretar('100'), 100);
  for (const v of ['100,01', '1000', '-5', 'abc', '12,555', '']) assert.ok(Number.isNaN(Percentual.interpretar(v)), v);
});

test('texto: iniciais, normalizarTexto e normalizarCabecalho', () => {
  assert.equal(iniciais('Ana Paula Souza'), 'AP');
  assert.equal(iniciais('  camila  '), 'Ca');
  assert.equal(normalizarTexto('  Mão   & Pé  Casadinho '), 'mao & pe casadinho');
  assert.equal(normalizarTexto(null), '');
  assert.equal(normalizarCabecalho(' Observações (livre) '), 'observacoes_livre');
  assert.equal(normalizarCabecalho('CRIADO EM'), 'criado_em');
});
