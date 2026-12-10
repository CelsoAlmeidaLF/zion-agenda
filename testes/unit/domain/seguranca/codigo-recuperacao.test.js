import test from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { LISTA_PALAVRAS_PT } from '../../../../src/domain/seguranca/lista-palavras-pt.js';
import { CodigoDeRecuperacao, PALAVRAS_NO_CODIGO, POSICOES_CONFERENCIA } from '../../../../src/domain/seguranca/codigo-recuperacao.js';

test('SPEC-002 #4: lista de palavras PT-BR tem 2048 entradas, sem duplicata, sem acento e prefixo de 4 letras único', () => {
  assert.equal(LISTA_PALAVRAS_PT.length, 2048);
  assert.ok(Object.isFrozen(LISTA_PALAVRAS_PT));
  const palavras = new Set();
  const prefixos = new Set();
  for (const p of LISTA_PALAVRAS_PT) {
    assert.match(p, /^[a-z]+$/, `palavra inválida (acento/maiúscula/símbolo): ${p}`);
    assert.ok(!palavras.has(p), `palavra duplicada: ${p}`);
    palavras.add(p);
    const pref = p.slice(0, 4);
    assert.ok(!prefixos.has(pref), `prefixo de 4 letras duplicado: ${pref} (${p})`);
    prefixos.add(pref);
  }
});

test('SPEC-002 #3: gerar 1000 códigos reais produz sempre 8 palavras válidas da lista', () => {
  const vistas = new Set();
  for (let i = 0; i < 1000; i++) {
    const cod = CodigoDeRecuperacao.gerar(randomBytes(16));
    assert.equal(cod.length, PALAVRAS_NO_CODIGO);
    for (const w of cod) {
      assert.equal(CodigoDeRecuperacao.lerPalavra(w), w);
      vistas.add(w);
    }
  }
  assert.ok(vistas.size > 1500, `baixa cobertura de palavras em 1000 sorteios: ${vistas.size}`);
  assert.throws(() => CodigoDeRecuperacao.gerar(new Uint8Array(15)), /aleatoriedade insuficiente/);
});

test('SPEC-002 #5: normalizar aceita maiúsculas, espaços duplos, vírgulas, hífens, acentos e prefixo de 4 letras', () => {
  const amostra = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => LISTA_PALAVRAS_PT[i * 100]);
  const entrada = [
    amostra[0].toUpperCase(),
    amostra[1].slice(0, 4),
    amostra[2].slice(0, 4).toUpperCase(),
    amostra[3],
    amostra[4],
    amostra[5],
    amostra[6],
    amostra[7]
  ].join(' ,  - ');
  const r = CodigoDeRecuperacao.normalizar(entrada);
  assert.equal(r.ok, true);
  assert.deepEqual(r.palavras, amostra);
  assert.equal(CodigoDeRecuperacao.canonico(r.palavras), amostra.join(' '));
});

test('SPEC-002 #5: normalizar recusa contagem errada ou palavra fora da lista', () => {
  assert.equal(CodigoDeRecuperacao.normalizar('abacate').ok, false);
  const oito = [0, 1, 2, 3, 4, 5, 6].map((i) => LISTA_PALAVRAS_PT[i]).concat(['zzzzzz']);
  const r = CodigoDeRecuperacao.normalizar(oito.join(' '));
  assert.equal(r.ok, false);
  assert.match(r.msg, /não está na lista/);
});

test('SPEC-002: posicoes sorteia 3 índices distintos em ordem crescente e conferir valida por prefixo', () => {
  const pos = CodigoDeRecuperacao.posicoes(randomBytes(8));
  assert.equal(pos.length, POSICOES_CONFERENCIA);
  assert.equal(new Set(pos).size, POSICOES_CONFERENCIA);
  assert.ok(pos[0] < pos[1] && pos[1] < pos[2]);
  const cod = CodigoDeRecuperacao.gerar(randomBytes(16));
  const digitadas = pos.map((p) => cod[p].slice(0, 4).toUpperCase());
  assert.equal(CodigoDeRecuperacao.conferir(cod, pos, digitadas), true);
  assert.equal(CodigoDeRecuperacao.conferir(cod, pos, ['zzzz', digitadas[1], digitadas[2]]), false);
});

test('SPEC-002+: lerEntrada aceita 8 palavras, Hash SHA-256 (com/sem espaços) e payload QR Code (ZIONREC1:)', () => {
  const cod = [0, 10, 20, 30, 40, 50, 60, 70].map((i) => LISTA_PALAVRAS_PT[i]);
  const qr = CodigoDeRecuperacao.payloadQr(cod);
  assert.ok(qr.startsWith('ZIONREC1:'));
  const rQr = CodigoDeRecuperacao.lerEntrada(qr);
  assert.equal(rQr.ok, true);
  assert.equal(rQr.tipo, 'palavras');
  assert.equal(rQr.segredo, cod.join(' '));

  const hashFormatado = 'SHA-256: A1B2C3D4  E5F60718  99AABBCC  DDEEFF00\n11223344  55667788  9900AABB  CCDDEEFF';
  const rHash = CodigoDeRecuperacao.lerEntrada(hashFormatado);
  assert.equal(rHash.ok, true);
  assert.equal(rHash.tipo, 'hash');
  assert.equal(rHash.segredo, 'a1b2c3d4e5f6071899aabbccddeeff0011223344556677889900aabbccddeeff');
});
