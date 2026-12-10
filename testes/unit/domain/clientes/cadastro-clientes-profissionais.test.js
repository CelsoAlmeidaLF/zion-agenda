import test from 'node:test';
import assert from 'node:assert/strict';
import { DataISO } from '../../../../src/domain/compartilhado/data-iso.js';
import { Telefone } from '../../../../src/domain/compartilhado/telefone.js';
import { ValidadorDeEstado } from '../../../../src/domain/estado/validador-estado.js';
import { baseV5, clonar } from '../../duplas/base-exemplo.js';

test('DataISO aniversário: máscara, validação e normalização', () => {
  assert.equal(DataISO.mascararAniversario('1503'), '15/03');
  assert.equal(DataISO.mascararAniversario('15031990'), '15/03/1990');
  assert.equal(DataISO.ehAniversarioValido('29/02'), true);
  assert.equal(DataISO.ehAniversarioValido('31/02'), false);
  assert.equal(DataISO.ehAniversarioValido('29/02/2023'), false);
  assert.equal(DataISO.ehAniversarioValido('15/03/1990'), true);
  assert.equal(DataISO.normalizarAniversario(''), '');
  assert.equal(DataISO.normalizarAniversario('1990-03-15'), '15/03/1990');
  assert.equal(DataISO.normalizarAniversario('99/99'), null);
});

test('Telefone.linkWhatsApp: gera wa.me com DDI 55 e recusa número inválido', () => {
  assert.equal(Telefone.linkWhatsApp('(11) 91234-5678'), 'https://wa.me/5511912345678');
  assert.equal(Telefone.linkWhatsApp('+55 11 91234-5678'), 'https://wa.me/5511912345678');
  assert.equal(Telefone.linkWhatsApp('123'), '');
});

test('esquema: aniversário em clientes e tel/aniversário em profissionais são opcionais e validados', () => {
  const val = new ValidadorDeEstado();
  const antiga = clonar(baseV5());
  delete antiga.clientes[0].aniversario; delete antiga.profissionais[0].tel; delete antiga.profissionais[0].aniversario;
  const r = val.validar(antiga);
  assert.equal(r.clientes[0].aniversario, ''); assert.equal(r.profissionais[0].tel, ''); assert.equal(r.profissionais[0].aniversario, '');
  const ok = clonar(baseV5()); ok.clientes[0].aniversario = '15/03'; ok.profissionais[0].aniversario = '01/01/1990'; ok.profissionais[0].tel = '(11) 98888-7777';
  assert.equal(val.validar(ok).clientes[0].aniversario, '15/03');
  const ruim = clonar(baseV5()); ruim.clientes[0].aniversario = '31/02';
  assert.throws(() => val.validar(ruim), /"aniversario" inválido/);
});
