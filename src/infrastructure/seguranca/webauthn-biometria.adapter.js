import { BiometriaPort } from '../../application/ports/biometria.port.js';
import { aleatorio, b64d, b64e, b64url, dec, enc, iguais } from './webcrypto.adapter.js';

/** Biometria via WebAuthn (autenticador da plataforma, userVerification "required"). Movido do app.js 0.8.0 sem alteração (revisão do Pedro; SEC-05). */
export class WebAuthnBiometria extends BiometriaPort {
  #janela;
  /** @param {{janela: Window}} deps */
  constructor({ janela }) { super(); this.#janela = janela; }

  async disponivel() {
    const w = this.#janela, n = w.navigator;
    try {
      if (!w.isSecureContext || !w.PublicKeyCredential || !n.credentials) return false;
      return !!(await w.PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
    } catch { return false; }
  }

  async criar() {
    const cred = await this.#janela.navigator.credentials.create({ publicKey: {
      rp: { name: 'ZION Agenda' }, user: { id: aleatorio(16), name: 'zion-agenda', displayName: 'ZION Agenda' }, challenge: aleatorio(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' }, attestation: 'none', timeout: 60000 } });
    if (!cred?.rawId) throw new Error('sem credencial');
    return b64e(new Uint8Array(cred.rawId));
  }

  async verificar(id) {
    const w = this.#janela, challenge = aleatorio(32), credId = b64d(id);
    const a = await w.navigator.credentials.get({ publicKey: { challenge, allowCredentials: [{ type: 'public-key', id: credId, transports: ['internal'] }], userVerification: 'required', timeout: 60000 } });
    const cd = JSON.parse(dec.decode(a.response.clientDataJSON)), ad = new Uint8Array(a.response.authenticatorData);
    if (ad.length < 37 || !a.rawId || !iguais(new Uint8Array(a.rawId), credId)) return false;
    const rpHash = new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(w.location.hostname)));
    return cd.type === 'webauthn.get' && cd.origin === w.location.origin && cd.crossOrigin !== true && cd.challenge === b64url(challenge) && iguais(ad.subarray(0, 32), rpHash) && (ad[32] & 0x05) === 0x05; // RP + UP + UV
  }
}
