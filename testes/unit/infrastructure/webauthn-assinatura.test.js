import test from 'node:test';
import assert from 'node:assert/strict';
import { derParaRaw, verificarAssinatura } from '../../../src/infrastructure/seguranca/webauthn-assinatura.js';
import { LocalStorageCofreRecuperacao } from '../../../src/infrastructure/seguranca/local-storage-cofre-recuperacao.adapter.js';
import { b64e } from '../../../src/infrastructure/seguranca/webcrypto.adapter.js';

function rawParaDer(raw) {
  const encInt = (buf) => {
    let i = 0;
    while (i < buf.length - 1 && buf[i] === 0) i++;
    let v = buf.subarray(i);
    if (v[0] & 0x80) { const p = new Uint8Array(v.length + 1); p[0] = 0; p.set(v, 1); v = p; }
    return new Uint8Array([0x02, v.length, ...v]);
  };
  const r = encInt(raw.subarray(0, 32));
  const s = encInt(raw.subarray(32, 64));
  return new Uint8Array([0x30, r.length + s.length, ...r, ...s]);
}

test('SPEC-002 #21: derParaRaw trata r/s com zero à esquerda (33 bytes) e recusa DER inválido', () => {
  const raw = new Uint8Array(64);
  raw[0] = 0x80; raw[31] = 0x01; // exige 0x00 de sinal no DER (33 bytes)
  raw[32] = 0x00; raw[33] = 0x7f; raw[63] = 0x02; // 31 bytes no DER
  const der = rawParaDer(raw);
  assert.deepEqual(derParaRaw(der), raw);
  assert.throws(() => derParaRaw(new Uint8Array([0x31, 0x00])), /DER inválida/);
  assert.throws(() => derParaRaw(der.subarray(0, der.length - 1)), /DER inválida/);
});

test('SPEC-002 #21: verificarAssinatura valida ES256 (-7) e RS256 (-257) reais e recusa assinatura adulterada', async () => {
  const authData = new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]);
  const clientDataJSON = new TextEncoder().encode('{"type":"webauthn.get","challenge":"abc"}');
  const hashCd = new Uint8Array(await crypto.subtle.digest('SHA-256', clientDataJSON));
  const dados = new Uint8Array(authData.length + hashCd.length);
  dados.set(authData, 0); dados.set(hashCd, authData.length);

  // ES256 (-7)
  const ec = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const ecSpki = b64e(new Uint8Array(await crypto.subtle.exportKey('spki', ec.publicKey)));
  const ecRawSig = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, ec.privateKey, dados));
  const ecDerSig = rawParaDer(ecRawSig);
  assert.equal(await verificarAssinatura({ alg: -7, spki: ecSpki, authData, clientDataJSON, assinatura: ecDerSig }), true);
  const ecAdulterada = new Uint8Array(ecDerSig); ecAdulterada[ecAdulterada.length - 1] ^= 0xff;
  assert.equal(await verificarAssinatura({ alg: -7, spki: ecSpki, authData, clientDataJSON, assinatura: ecAdulterada }), false);

  // RS256 (-257)
  const rsa = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const rsaSpki = b64e(new Uint8Array(await crypto.subtle.exportKey('spki', rsa.publicKey)));
  const rsaSig = new Uint8Array(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', rsa.privateKey, dados));
  assert.equal(await verificarAssinatura({ alg: -257, spki: rsaSpki, authData, clientDataJSON, assinatura: rsaSig }), true);
  const rsaAdulterada = new Uint8Array(rsaSig); rsaAdulterada[0] ^= 0x01;
  assert.equal(await verificarAssinatura({ alg: -257, spki: rsaSpki, authData, clientDataJSON, assinatura: rsaAdulterada }), false);

  // Algoritmo desconhecido -> false (nunca lança)
  assert.equal(await verificarAssinatura({ alg: -999, spki: ecSpki, authData, clientDataJSON, assinatura: ecDerSig }), false);
});

test('SPEC-002: LocalStorageCofreRecuperacao persiste, faz compare-and-set (gravarSe) e é fail-closed se corrompido', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v), removeItem: (k) => mem.delete(k) };
  const cofre = new LocalStorageCofreRecuperacao({ storage, chave: 'zion-agenda-hom.seg.rec' });

  assert.equal(cofre.ler(), null);
  const salt16 = b64e(new Uint8Array(16).fill(7));
  const hash32 = b64e(new Uint8Array(32).fill(9));
  const base = { ...cofre.vazio(), rec: { iter: 600000, salt: salt16, hash: hash32, falhas: 0, ate: 0, criadoEm: '2026-12-04T00:00:00Z', viaBio: false } };
  assert.equal(cofre.gravarSe(null, base), true);
  assert.equal(cofre.gravarSe('outro', base), false);
  assert.equal(cofre.ler().rec.hash, hash32);

  mem.set('zion-agenda-hom.seg.rec', '{json quebrado');
  assert.equal(cofre.ler().corrompido, true);
  cofre.limpar();
  assert.equal(cofre.ler(), null);
});
