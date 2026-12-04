import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateRawSync } from 'node:zlib';
import { neutralizarCelula, desneutralizarCelula, escXml, FORMULA_RE } from '../../../../src/infrastructure/planilhas/neutralizacao.js';
import { gerarCsv, lerCsv } from '../../../../src/infrastructure/planilhas/csv.js';
import { crc32, gerarZip, lerZip, inflarRaw, CRC32_TAB } from '../../../../src/infrastructure/planilhas/zip.js';
import { gerarXlsx, colLetra, colIndice } from '../../../../src/infrastructure/planilhas/xlsx.js';
import { escolherAbaXlsx } from '../../../../src/infrastructure/planilhas/leitor-planilha.js';
import { PLAN_MAX_ZIP_ENTRADAS } from '../../../../src/domain/importacao/limites-planilha.js';

const enc = new TextEncoder(), dec = new TextDecoder();
const buf = (u8) => u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);

test('neutralização: prefixa fórmulas com apóstrofo (inclusive após espaços) e desfaz na leitura; escXml escapa e remove controles', () => {
  for (const f of ['=1+1', '+1', '-1', '@x', '\tx', ' =cmd']) assert.equal(neutralizarCelula(f), "'" + f);
  assert.equal(neutralizarCelula('Ana'), 'Ana'); assert.equal(neutralizarCelula(null), ''); assert.equal(neutralizarCelula(''), '');
  assert.equal(desneutralizarCelula("'=1+1"), '=1+1'); assert.equal(desneutralizarCelula("'Ana"), "'Ana"); assert.equal(desneutralizarCelula("'"), "'"); assert.equal(desneutralizarCelula(undefined), '');
  assert.equal(escXml(`<a href="x">&'</a>\u0001`), '&lt;a href=&quot;x&quot;&gt;&amp;&apos;&lt;/a&gt;');
  assert.ok(FORMULA_RE.test('=a'));
});

test('CSV: gera com BOM, ; e aspas; lê com ; ou , e aspas escapadas; ignora linhas vazias; ida e volta', () => {
  const linhas = [['nome', 'obs'], ['Ana; "A"', 'linha1\nlinha2'], ['=SOMA(1)', '']];
  const txt = gerarCsv(linhas);
  assert.ok(txt.startsWith('﻿') && txt.endsWith('\r\n'));
  assert.deepEqual(lerCsv(txt), linhas);
  assert.deepEqual(lerCsv('a,b\n1,2\n\n3,"4,5"'), [['a', 'b'], ['1', '2'], ['3', '4,5']]);
  assert.deepEqual(lerCsv('a;b\r\n"x""y";z'), [['a', 'b'], ['x"y', 'z']]);
  assert.deepEqual(lerCsv(''), []); assert.deepEqual(lerCsv('   '), []); assert.deepEqual(lerCsv(null), []);
});

test('CSV: corta a leitura além do limite de linhas', () => {
  const grande = 'a\n' + '1\n'.repeat(50005);
  assert.ok(lerCsv(grande).length <= 50003);
});

test('ZIP: crc32 conhecido, ida e volta (só .xml/.rels entram no mapa), limites e arquivos inválidos', async () => {
  assert.equal(crc32(enc.encode('123456789')), 0xCBF43926); assert.equal(CRC32_TAB.length, 256);
  const zip = gerarZip([{ nome: 'a.xml', bytes: enc.encode('<a/>') }, { nome: 'dir/b.rels', bytes: enc.encode('<b/>') }, { nome: 'c.txt', bytes: enc.encode('x') }, { nome: 'pasta/', bytes: new Uint8Array(0) }]);
  const m = await lerZip(buf(zip));
  assert.deepEqual([...m.keys()].sort(), ['a.xml', 'dir/b.rels']); assert.equal(dec.decode(m.get('a.xml')), '<a/>');
  await assert.rejects(lerZip(buf(enc.encode('isto não é um zip, nem de longe, nem um pouco mesmo'))), /inválido ou corrompido/);
  const muitos = gerarZip(Array.from({ length: PLAN_MAX_ZIP_ENTRADAS + 1 }, (_, i) => ({ nome: `f${i}.xml`, bytes: enc.encode('x') })));
  await assert.rejects(lerZip(buf(muitos)), /limite de entradas/);
});

test('ZIP: lê entradas comprimidas (deflate-raw) e recusa zip-bomb, compressão desconhecida e truncamento', async () => {
  const dados = enc.encode('<x>' + 'abc'.repeat(100) + '</x>'), comp = deflateRawSync(dados);
  assert.deepEqual(await inflarRaw(new Uint8Array(comp), 1e6), new Uint8Array(dados));
  await assert.rejects(inflarRaw(new Uint8Array(deflateRawSync(new Uint8Array(1e6))), 1000), /grande demais ao descompactar/);
  const montarZip = ({ metodo = 8, dadosC = comp, uSz = dados.length, cSzDecl = dadosC.length }) => {
    const nome = enc.encode('a.xml'), lh = new Uint8Array(30 + nome.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(26, nome.length, true); lh.set(nome, 30);
    const ch = new Uint8Array(46 + nome.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(10, metodo, true); cv.setUint32(20, cSzDecl, true); cv.setUint32(24, uSz, true); cv.setUint16(28, nome.length, true); cv.setUint32(42, 0, true); ch.set(nome, 46);
    const eocd = new Uint8Array(22), ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, 1, true); ev.setUint16(10, 1, true); ev.setUint32(12, ch.length, true); ev.setUint32(16, lh.length + dadosC.length, true);
    const out = new Uint8Array(lh.length + dadosC.length + ch.length + 22); out.set(lh, 0); out.set(dadosC, lh.length); out.set(ch, lh.length + dadosC.length); out.set(eocd, lh.length + dadosC.length + ch.length);
    return buf(out);
  };
  assert.equal(dec.decode((await lerZip(montarZip({}))).get('a.xml')), dec.decode(dados));
  await assert.rejects(lerZip(montarZip({ metodo: 99 })), /Compressão do Excel não suportada/);
  await assert.rejects(lerZip(montarZip({ uSz: 16 * 1024 * 1024 })), /excede o limite de tamanho/);
  await assert.rejects(lerZip(montarZip({ cSzDecl: 99999 })), /truncado/);
});

test('XLSX: colunas A..ZZ; gerarXlsx cria um zip com as abas e neutraliza fórmulas', async () => {
  assert.equal(colLetra(0), 'A'); assert.equal(colLetra(25), 'Z'); assert.equal(colLetra(26), 'AA'); assert.equal(colLetra(701), 'ZZ');
  assert.equal(colIndice('A1'), 0); assert.equal(colIndice('AA10'), 26); assert.equal(colIndice(''), -1); assert.equal(colIndice('12'), -1); assert.equal(colIndice(null), -1);
  const bytes = gerarXlsx([{ nome: 'Clientes', linhas: [['nome'], ['=1+1'], ['Ação & <b>']] }, { nome: 'B', linhas: [['x']] }]);
  const m = await lerZip(buf(bytes));
  assert.ok(m.has('xl/workbook.xml') && m.has('xl/worksheets/sheet1.xml') && m.has('xl/worksheets/sheet2.xml') && m.has('[Content_Types].xml') && m.has('_rels/.rels'));
  const s1 = dec.decode(m.get('xl/worksheets/sheet1.xml'));
  assert.match(s1, /<t>&apos;=1\+1<\/t>/); assert.match(s1, /Ação &amp; &lt;b&gt;/);
  assert.match(dec.decode(m.get('xl/workbook.xml')), /name="Clientes"/);
});

test('escolherAbaXlsx: uma aba, aba pelo nome conhecido, ou a primeira', () => {
  const a = { nome: 'Equipe' }, b = { nome: 'Clientes' }, c = { nome: 'Outra' };
  assert.equal(escolherAbaXlsx([c], 'clientes'), c);
  assert.equal(escolherAbaXlsx([a, b, c], 'clientes'), b); assert.equal(escolherAbaXlsx([c, a], 'profissionais'), a);
  assert.equal(escolherAbaXlsx([c, a], 'servicos'), c); assert.equal(escolherAbaXlsx([c, a], 'desconhecido'), c);
});
