import test from 'node:test';
import assert from 'node:assert/strict';
import { CalculoDeComissao } from '../../../../src/domain/comissoes/calculo-de-comissao.js';

const calc = new CalculoDeComissao();
const itens = (...precos) => precos.map((p, i) => ({ profId: 'p' + (i % 2), servicoNome: 'S' + i, preco: p }));

test('RN-33: 40% de R$ 100 = R$ 40,00 e o desconto reduz a base do item', () => {
  assert.deepEqual(calc.distribuir(itens(100), 10000, 0, 0, [40]).map((x) => x.centavos), [4000]);
  assert.deepEqual(calc.distribuir(itens(100), 10000, 2000, 0, [40]).map((x) => x.centavos), [3200]); // 40% de 80
  assert.deepEqual(calc.distribuir(itens(100), 10000, 10000, 0, [40]).map((x) => x.centavos), [0]); // desconto total
});

test('B-09: o arredondamento é acumulado e a soma é o arredondamento do total (3 x R$ 10,00 a 33,33%)', () => {
  const r = calc.distribuir(itens(10, 10, 10), 3000, 0, 0, [33.33, 33.33, 33.33]).map((x) => x.centavos);
  assert.deepEqual(r, [333, 334, 333]); // 333,3 -> 333; 666,6 -> 667; 999,9 -> 1000
  assert.equal(r.reduce((a, b) => a + b, 0), 1000);
  assert.deepEqual(calc.distribuir(itens(33.33, 33.33, 33.33), 9999, 0, 0, [33.33, 33.33, 33.33]).map((x) => x.centavos), [1111, 1111, 1111]);
});

test('gorjeta: partes iguais e o resto vai para o último item (RN-37: histórico)', () => {
  const r = calc.distribuir(itens(10, 10, 10), 3000, 0, 1000, [0, 0, 0]).map((x) => x.centavos);
  assert.deepEqual(r, [333, 333, 334]);
  assert.deepEqual(calc.distribuir(itens(100), 10000, 0, 500, [10]).map((x) => x.centavos), [1500]);
});

test('subtotal zero: só a gorjeta é distribuída, sem dividir por zero', () => {
  assert.deepEqual(calc.distribuir(itens(0, 0), 0, 0, 100, [50, 50]).map((x) => x.centavos), [50, 50]);
});

test('o resultado guarda o profissional e o nome do serviço de cada item', () => {
  const r = calc.distribuir(itens(50, 50), 10000, 0, 0, [10, 20]);
  assert.deepEqual(r.map((x) => [x.profId, x.servicoNome]), [['p0', 'S0'], ['p1', 'S1']]);
});

/* Referência independente: aritmética racional exata com BigInt, por item, sem o arredondamento acumulado. */
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
test('400 cenários aleatórios (semente fixa): soma exata, cada item a no máximo 1 centavo do exato, gorjeta inteira distribuída', () => {
  const rnd = mulberry32(20261203), inteiro = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  for (let k = 0; k < 400; k++) {
    const n = inteiro(1, 6), precosC = Array.from({ length: n }, () => inteiro(1, 500000)), pcts = Array.from({ length: n }, () => inteiro(0, 10000) / 100);
    const subC = precosC.reduce((a, b) => a + b, 0), descC = rnd() < 0.5 ? 0 : inteiro(0, subC), gorjC = rnd() < 0.7 ? 0 : inteiro(0, 5000);
    const r = calc.distribuir(precosC.map((c, i) => ({ profId: 'p', servicoNome: 's' + i, preco: c / 100 })), subC, descC, gorjC, pcts).map((x) => x.centavos);
    const gBase = Math.floor(gorjC / n);
    // valor exato da comissão do item (racional): preco * (sub-desc) / sub * pct/100, em centavos
    const exatoNum = (i) => BigInt(precosC[i]) * BigInt(subC - descC) * BigInt(Math.round(pcts[i] * 100)), exatoDen = BigInt(subC) * 10000n;
    let somaNum = 0n;
    for (let i = 0; i < n; i++) {
      somaNum += exatoNum(i);
      const parteGorj = i === n - 1 ? gorjC - gBase * (n - 1) : gBase, com = BigInt(r[i] - parteGorj);
      const dif = (com * exatoDen - exatoNum(i)); // |com - exato| <= 1 centavo  <=>  |dif| <= exatoDen
      assert.ok(dif <= exatoDen && -dif <= exatoDen, `cenário ${k} item ${i}: ${r[i]}`);
    }
    const totalCom = r.reduce((a, b) => a + b, 0) - gorjC;
    assert.equal(BigInt(totalCom), (2n * somaNum + exatoDen) / (2n * exatoDen), `cenário ${k}: soma`);
    assert.ok(r.every((x) => Number.isInteger(x)));
  }
});
