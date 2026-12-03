import test from 'node:test';
import assert from 'node:assert/strict';
import { Dinheiro, LIMITE_DINHEIRO, LIMITE_PRECO, MSG_LIMITE } from '../../../../src/domain/compartilhado/dinheiro.js';

test('Dinheiro.interpretar: formatos aceitos (vírgula decimal, milhar com ponto, ponto decimal de 1 ou 2 casas, R$ e sinal)', () => {
  const casos = [['1.234,56', 1234.56], ['1234,56', 1234.56], ['73,5', 73.5], ['1.234', 1234], ['73.5', 73.5], ['73.50', 73.5], ['R$ 12,30', 12.3], ['-R$ 5,00', -5], ['-7', -7], ['  42 ', 42], ['0', 0], [1000, 1000], [12.5, 12.5]];
  for (const [entrada, esperado] of casos) assert.equal(Dinheiro.interpretar(entrada), esperado, String(entrada));
});

test('Dinheiro.interpretar: vazio vale 0 e texto fora do formato vale NaN (nunca adivinha)', () => {
  for (const v of ['', '   ', null, undefined]) assert.equal(Dinheiro.interpretar(v), 0);
  for (const v of ['abc', '1,2,3', '1.2.3', '12,', '1.2345', '1e3', '--5', '5%']) assert.ok(Number.isNaN(Dinheiro.interpretar(v)), String(v));
});

test('Dinheiro.interpretar: acima do teto do validador (R$ 1.000.000.000,00) é NaN, no teto passa (QA-B-07)', () => {
  assert.equal(LIMITE_DINHEIRO, 1e9);
  assert.equal(Dinheiro.interpretar('1.000.000.000,00'), 1e9);
  assert.ok(Number.isNaN(Dinheiro.interpretar('1.000.000.000,01')));
  assert.ok(Number.isNaN(Dinheiro.interpretar('-1.000.000.001')));
  assert.match(MSG_LIMITE, /1\.000\.000\.000,00/);
  assert.equal(LIMITE_PRECO, 1e6);
});

test('Dinheiro.paraCentavos / deCentavos: arredonda sem erro de ponto flutuante', () => {
  assert.equal(Dinheiro.paraCentavos(1.005), 101); // 1.005 em float é 1.00499999...: o ajuste de 1e-9 corrige
  assert.equal(Dinheiro.paraCentavos(0.1 + 0.2), 30);
  assert.equal(Dinheiro.paraCentavos(-1.005), -101);
  assert.equal(Dinheiro.paraCentavos(135), 13500);
  assert.equal(Dinheiro.deCentavos(13550), 135.5);
});

test('Dinheiro.somarCentavos: soma em centavos inteiros, não em float', () => {
  assert.equal(Dinheiro.somarCentavos([{ v: 0.1 }, { v: 0.2 }, { v: 0.3 }], (x) => x.v), 60);
  assert.equal(Dinheiro.somarCentavos([], (x) => x), 0);
});

test('Dinheiro.rateio: a*b/c arredondado para cima no meio, sem estourar o float', () => {
  assert.equal(Dinheiro.rateio(3, 1, 2), 2); // 1,5 -> 2
  assert.equal(Dinheiro.rateio(1, 1, 3), 0);
  assert.equal(Dinheiro.rateio(10_000_000_000, 9_999_999_999, 10_000_000_000), 9_999_999_999);
});

test('Dinheiro.rateioAcumulado: n/d em BigInt, meio para cima', () => {
  assert.equal(Dinheiro.rateioAcumulado(3n, 2n), 2);
  assert.equal(Dinheiro.rateioAcumulado(1n, 3n), 0);
  assert.equal(Dinheiro.rateioAcumulado(5n, 10n), 1);
});

test('Dinheiro.formatar: R$ com vírgula decimal e sinal à frente', () => {
  assert.equal(Dinheiro.formatar(1234.5).replace(/\s/g, ' '), 'R$ 1.234,50');
  assert.equal(Dinheiro.formatar(0).replace(/\s/g, ' '), 'R$ 0,00');
  assert.equal(Dinheiro.formatar(-8).replace(/\s/g, ' '), '-R$ 8,00');
});
