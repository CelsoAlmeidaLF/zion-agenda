import test from 'node:test';
import assert from 'node:assert/strict';
import { enc, dec, b64e, b64d, b64url, aleatorio, iguais, normSenha, derivarBits } from '../../../../src/infrastructure/seguranca/webcrypto.adapter.js';
import { cifrarBackup, decifrarBackup, envelopeDe, validarEnvelope, aadBackup, ErroBackup } from '../../../../src/infrastructure/seguranca/backup-cifrado.js';
import { LocalStorageCofreBloqueio, SEG_KEY } from '../../../../src/infrastructure/seguranca/local-storage-cofre-bloqueio.adapter.js';
import { CriptoPinWebCrypto } from '../../../../src/infrastructure/seguranca/cripto-pin.adapter.js';
import { WebAuthnBiometria } from '../../../../src/infrastructure/seguranca/webauthn-biometria.adapter.js';
import { ArmazenamentoFalso } from '../../duplas/armazenamento-falso.js';

test('webcrypto: base64, base64url, aleatório, comparação e normalização', () => {
  const u = Uint8Array.from([0, 1, 250, 255, 62, 63]);
  assert.deepEqual(b64d(b64e(u)), u);
  assert.equal(b64url(Uint8Array.from([251, 255])), '-_8');
  assert.equal(aleatorio(16).length, 16);
  assert.notDeepEqual(aleatorio(16), aleatorio(16));
  assert.equal(iguais(Uint8Array.of(1, 2), Uint8Array.of(1, 2)), true);
  assert.equal(iguais(Uint8Array.of(1, 2), Uint8Array.of(1, 3)), false);
  assert.equal(iguais(Uint8Array.of(1), Uint8Array.of(1, 2)), false);
  assert.throws(() => b64d('abc'), /base64/); assert.throws(() => b64d(5), /base64/);
  assert.equal(normSenha('ﬁ'), 'fi'); // NFKC
  assert.equal(dec.decode(enc.encode('ação')), 'ação');
  assert.throws(() => dec.decode(Uint8Array.of(0xff, 0xfe)));
});

test('webcrypto: derivarBits é determinístico para o mesmo sal e muda com a senha', async () => {
  const sal = Uint8Array.from({ length: 16 }, (_, i) => i);
  const a = await derivarBits('senha', sal, 1000), b = await derivarBits('senha', sal, 1000), c = await derivarBits('outra', sal, 1000);
  assert.deepEqual(a, b); assert.notDeepEqual(a, c); assert.equal(a.length, 32);
});

test('backup cifrado: ida e volta, cabeçalho, AAD e senha errada', async () => {
  const txt = JSON.stringify({ v: 5, clientes: [{ nome: 'Ação' }] });
  const arq = await cifrarBackup(txt, 'frase secreta 123', 'x.y.z');
  const env = envelopeDe(arq);
  assert.equal(env.formato, 'zion-agenda-backup-cifrado'); assert.equal(env.app, 'x.y.z'); assert.equal(env.kdf.iteracoes, 1000000);
  assert.doesNotThrow(() => validarEnvelope(env));
  assert.equal(await decifrarBackup(env, 'frase secreta 123'), txt);
  await assert.rejects(decifrarBackup(env, 'errada errada'), (e) => e instanceof ErroBackup && e.senhaErrada === true);
  assert.equal(dec.decode(aadBackup(3)), 'zion-agenda-backup-cifrado|1|PBKDF2-SHA256|3|AES-256-GCM');
});

test('backup cifrado: envelopeDe e validarEnvelope recusam o que não é um backup cifrado válido', async () => {
  assert.equal(envelopeDe('não é json'), null); assert.equal(envelopeDe('[]'), null); assert.equal(envelopeDe('{"v":5}'), null); assert.equal(envelopeDe('null'), null);
  const env = envelopeDe(await cifrarBackup('{}', 'frase secreta 123', '1'));
  const clone = (f) => { const o = structuredClone(env); f(o); return o; };
  const ruim = /corrompido ou usa parâmetros/;
  assert.throws(() => validarEnvelope(clone((o) => { o.versao = 0; })), ruim);
  assert.throws(() => validarEnvelope(clone((o) => { o.versao = 2; })), /versão mais nova/);
  assert.throws(() => validarEnvelope(clone((o) => { o.kdf.iteracoes = 10; })), ruim);
  assert.throws(() => validarEnvelope(clone((o) => { o.kdf.iteracoes = 9e9; })), ruim);
  assert.throws(() => validarEnvelope(clone((o) => { o.kdf.alg = 'X'; })), ruim);
  assert.throws(() => validarEnvelope(clone((o) => { o.cifra.alg = 'X'; })), ruim);
  assert.throws(() => validarEnvelope(clone((o) => { o.kdf.sal = 'AAAA'; })), ruim);
  assert.throws(() => validarEnvelope(clone((o) => { o.dados = '@@'; })), ruim);
  assert.throws(() => validarEnvelope(JSON.parse('{"formato":"zion-agenda-backup-cifrado","versao":1,"__proto__":{"x":1},"constructor":1}')), ruim);
  await assert.rejects(decifrarBackup(clone((o) => { o.dados = b64e(Uint8Array.from({ length: 40 }, () => 7)); }), 'frase secreta 123'), /Senha incorreta/);
});

const PIN = { iter: 600000, salt: b64e(new Uint8Array(16)), hash: b64e(new Uint8Array(32)) };
const gravarBruto = (st, o) => st.setItem(SEG_KEY, typeof o === 'string' ? o : JSON.stringify(o));

test('cofre: sem chave devolve null; storage que lança devolve null; novo() é o estado vazio', () => {
  const st = new ArmazenamentoFalso(), cofre = new LocalStorageCofreBloqueio({ storage: st });
  assert.equal(cofre.ler(), null);
  st.falharAoLer = true; assert.equal(cofre.ler(), null);
  assert.deepEqual(cofre.novo(), { v: 1, pin: null, bio: null, minutos: 5, backupSenha: false, falhas: 0, ate: 0 });
});

test('cofre: gravar e ler preservam PIN, biometria e opções; "corrompido" nunca é gravado; storage como função', () => {
  const st = new ArmazenamentoFalso(), cofre = new LocalStorageCofreBloqueio({ storage: () => st });
  cofre.gravar({ ...cofre.novo(), pin: PIN, bio: { id: b64e(Uint8Array.of(1)) }, minutos: 15, backupSenha: true, corrompido: false });
  const est = cofre.ler();
  assert.deepEqual(est.pin, PIN); assert.equal(est.minutos, 15); assert.equal(est.backupSenha, true); assert.equal(est.bio.id, b64e(Uint8Array.of(1)));
  assert.equal(JSON.parse(st.getItem(SEG_KEY)).corrompido, undefined);
});

test('cofre: valores fora do esperado voltam ao padrão; ilegível vira corrompido (fail-closed)', () => {
  const st = new ArmazenamentoFalso(), cofre = new LocalStorageCofreBloqueio({ storage: st });
  gravarBruto(st, { v: 1, pin: null, bio: null, minutos: 7, backupSenha: 'sim', falhas: -3, ate: 'x' });
  const est = cofre.ler(); assert.equal(est.minutos, 5); assert.equal(est.backupSenha, false); assert.equal(est.falhas, 0); assert.equal(est.ate, 0);
  gravarBruto(st, { v: 1, pin: null, bio: null, falhas: 99999 }); assert.equal(cofre.ler().falhas, 1000);
  for (const ruim of ['{lixo', '[]', 'null', { v: 2 }, { v: 1, pin: { iter: 5, salt: PIN.salt, hash: PIN.hash } }, { v: 1, pin: { ...PIN, salt: 'AAAA' } }, { v: 1, pin: null, bio: { id: 5 } }, { v: 1, pin: null, bio: { id: '' } }]) {
    gravarBruto(st, ruim); const e = cofre.ler();
    assert.equal(e.corrompido, true, JSON.stringify(ruim)); assert.equal(e.pin, null);
  }
});

test('cofre (RN-42): falha que não cabe no storage fica em memória e não deixa contornar o limite; acerto e zerarMemoria limpam', () => {
  const st = new ArmazenamentoFalso(), cofre = new LocalStorageCofreBloqueio({ storage: st });
  cofre.gravar({ ...cofre.novo(), pin: PIN });
  st.falharAoGravar = true;
  cofre.gravarFalha({ ...cofre.ler(), falhas: 4, ate: 777 });
  const lido = cofre.ler(); assert.equal(lido.falhas, 4); assert.equal(lido.ate, 777);
  cofre.zerarMemoria(); assert.equal(cofre.ler().falhas, 0);
  cofre.gravarFalha({ ...cofre.ler(), falhas: 3, ate: 5 }); assert.equal(cofre.ler().falhas, 3);
  st.falharAoGravar = false;
  cofre.registrarAcerto(cofre.ler()); const ok = cofre.ler(); assert.equal(ok.falhas, 0); assert.equal(ok.ate, 0);
  st.falharAoGravar = true; assert.doesNotThrow(() => cofre.registrarAcerto({ ...cofre.novo(), pin: PIN })); // idem: nunca lança
  st.falharAoGravar = false;
  cofre.gravarFalha({ ...cofre.ler(), falhas: 2, ate: 0 }); assert.equal(cofre.ler().falhas, 2); // gravou de verdade
});

test('cripto do PIN: verificador novo confere; PIN errado não; sal muda a cada chamada', async () => {
  const c = new CriptoPinWebCrypto();
  const v = await c.novoVerificador('820417');
  assert.equal(v.iter, 600000); assert.equal(b64d(v.salt).length, 16); assert.equal(b64d(v.hash).length, 32);
  assert.equal(await c.conferir('820417', v), true); assert.equal(await c.conferir('820418', v), false);
  assert.notEqual((await c.novoVerificador('820417')).salt, v.salt);
});

/** janela falsa mínima para o WebAuthn */
function janela({ seguro = true, pk = true, disponivel = true, get, create, host = 'app.exemplo', origem = 'https://app.exemplo' } = {}) {
  return {
    isSecureContext: seguro, location: { hostname: host, origin: origem },
    PublicKeyCredential: pk ? { isUserVerifyingPlatformAuthenticatorAvailable: async () => { if (disponivel === 'erro') throw new Error('x'); return disponivel; } } : undefined,
    navigator: { credentials: { get, create } },
  };
}
const sha = async (t) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(t)));

test('biometria: disponivel cobre contexto inseguro, sem API, sem autenticador e erro', async () => {
  assert.equal(await new WebAuthnBiometria({ janela: janela() }).disponivel(), true);
  assert.equal(await new WebAuthnBiometria({ janela: janela({ seguro: false }) }).disponivel(), false);
  assert.equal(await new WebAuthnBiometria({ janela: janela({ pk: false }) }).disponivel(), false);
  assert.equal(await new WebAuthnBiometria({ janela: janela({ disponivel: false }) }).disponivel(), false);
  assert.equal(await new WebAuthnBiometria({ janela: janela({ disponivel: 'erro' }) }).disponivel(), false);
});

test('biometria: criar devolve o id em base64 e recusa credencial sem rawId', async () => {
  const raw = Uint8Array.of(9, 8, 7).buffer;
  assert.equal(await new WebAuthnBiometria({ janela: janela({ create: async () => ({ rawId: raw }) }) }).criar(), b64e(new Uint8Array(raw)));
  await assert.rejects(new WebAuthnBiometria({ janela: janela({ create: async () => ({}) }) }).criar(), /sem credencial/);
});

test('biometria (SEC-05): verificar confere RP, origem, challenge, tipo e flags UP+UV', async () => {
  const idBytes = Uint8Array.of(1, 2, 3, 4), id = b64e(idBytes);
  async function tentar({ tipo = 'webauthn.get', origem = 'https://app.exemplo', cross, flags = 0x05, rp = 'app.exemplo', rawId = idBytes.buffer, curto = false, challengeErrado = false }) {
    const get = async ({ publicKey }) => {
      const ad = new Uint8Array(curto ? 10 : 37); if (!curto) { ad.set(await sha(rp), 0); ad[32] = flags; }
      const cd = { type: tipo, origin: origem, challenge: challengeErrado ? 'xxxx' : b64url(publicKey.challenge) }; if (cross !== undefined) cd.crossOrigin = cross;
      return { rawId, response: { clientDataJSON: enc.encode(JSON.stringify(cd)), authenticatorData: ad.buffer } };
    };
    return new WebAuthnBiometria({ janela: janela({ get }) }).verificar(id);
  }
  assert.equal(await tentar({}), true);
  assert.equal(await tentar({ tipo: 'webauthn.create' }), false);
  assert.equal(await tentar({ origem: 'https://mal.exemplo' }), false);
  assert.equal(await tentar({ cross: true }), false);
  assert.equal(await tentar({ flags: 0x01 }), false);
  assert.equal(await tentar({ flags: 0x04 }), false);
  assert.equal(await tentar({ rp: 'outro.host' }), false);
  assert.equal(await tentar({ rawId: Uint8Array.of(9, 9, 9, 9).buffer }), false);
  assert.equal(await tentar({ rawId: null }), false);
  assert.equal(await tentar({ curto: true }), false);
  assert.equal(await tentar({ challengeErrado: true }), false);
});
