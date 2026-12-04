import test from 'node:test';
import assert from 'node:assert/strict';
import { gerarPdfCodigoRecuperacao } from '../../../src/infrastructure/arquivos/pdf-codigo-recuperacao.js';
import { gerarMatrizQr, gerarSvgQr } from '../../../src/infrastructure/arquivos/qrcode-matriz.js';
import { sha256Hex } from '../../../src/infrastructure/seguranca/webcrypto.adapter.js';
import { CodigoDeRecuperacao } from '../../../src/domain/seguranca/codigo-recuperacao.js';
import { LISTA_PALAVRAS_PT } from '../../../src/domain/seguranca/lista-palavras-pt.js';

test('PDF código de recuperação: gera PDF 1.4 válido contendo as 8 palavras, o hash SHA-256 completo e fingerprint', async () => {
  const palavras = [0, 50, 120, 300, 700, 1024, 1500, 2000].map((i) => LISTA_PALAVRAS_PT[i]);
  const canonico = CodigoDeRecuperacao.canonico(palavras);
  const hashHex = await sha256Hex(canonico);
  assert.match(hashHex, /^[0-9a-f]{64}$/);

  const bytes = gerarPdfCodigoRecuperacao({
    estabelecimento: 'Estúdio ZION',
    usuario: 'Fabiane',
    palavras,
    hashHex,
    emitidoEm: new Date('2026-12-04T12:45:00Z'),
    versao: '0.16.0'
  });

  assert.ok(bytes instanceof Uint8Array);
  assert.ok(bytes.length > 800);

  const texto = Buffer.from(bytes).toString('latin1');
  assert.ok(texto.startsWith('%PDF-1.4\n'), 'deve começar com cabeçalho PDF-1.4');
  assert.ok(texto.trimEnd().endsWith('%%EOF'), 'deve terminar com %%EOF');
  assert.ok(texto.includes('xref\n0 9\n'), 'deve ter tabela xref com 9 entradas');

  for (let i = 0; i < 8; i++) {
    assert.ok(texto.includes(`(${palavras[i]})`), `deve conter a palavra ${i + 1}: ${palavras[i]}`);
  }
  assert.ok(texto.includes(`SHA-256: ${hashHex}`), 'deve conter o hash SHA-256 completo no rodapé');
  const fp = (hashHex.slice(0, 16).toUpperCase().match(/.{1,4}/g) || []).join('-');
  assert.ok(texto.includes(fp), `deve conter o fingerprint curto ${fp}`);

  // Verifica que o offset startxref aponta exatamente para a palavra "xref"
  const m = texto.match(/startxref\n(\d+)\n%%EOF/);
  assert.ok(m, 'deve conter startxref');
  const xrefPos = Number(m[1]);
  assert.equal(texto.slice(xrefPos, xrefPos + 4), 'xref');

  // Extrai do PDF gerado de volta para as 8 palavras canônicas
  const ext = CodigoDeRecuperacao.extrairDePdfTexto(texto);
  assert.equal(ext.ok, true);
  assert.equal(ext.entrada, canonico);

  // QR Code vetorial ISO/IEC 18004 válido
  const payload = CodigoDeRecuperacao.payloadQr(palavras);
  const mat = gerarMatrizQr(payload);
  assert.ok(mat.length >= 29 && mat.length === mat[0].length);
  const svg = gerarSvgQr(payload, { incluirMetadado: true });
  assert.ok(svg.startsWith('<svg') && svg.includes('data-qr-payload="ZIONREC1:'));
});

test('PDF código de recuperação: recusa lista diferente de 8 palavras ou hash inválido', () => {
  const palavras = LISTA_PALAVRAS_PT.slice(0, 8);
  assert.throws(() => gerarPdfCodigoRecuperacao({ palavras: palavras.slice(0, 7), hashHex: 'a'.repeat(64) }), /8 palavras/);
  assert.throws(() => gerarPdfCodigoRecuperacao({ palavras, hashHex: 'invalido' }), /SHA-256/);
});
