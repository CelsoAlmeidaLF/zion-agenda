import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';

/** Porta da biometria do aparelho (WebAuthn). É só um atalho da tranca: não cifra nada. */
export class BiometriaPort {
  /** @returns {Promise<boolean>} o aparelho tem autenticador de plataforma? */
  async disponivel() { throw new ErroNaoImplementado('BiometriaPort.disponivel'); }
  /** @returns {Promise<string>} id (base64) da credencial criada */
  async criar() { throw new ErroNaoImplementado('BiometriaPort.criar'); }
  /** @returns {Promise<boolean>} o usuário confirmou, com RP, origem, challenge e flags conferidos (SEC-05) */
  async verificar(id) { throw new ErroNaoImplementado('BiometriaPort.verificar'); }
}
