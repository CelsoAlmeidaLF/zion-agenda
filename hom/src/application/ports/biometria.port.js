// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/** Porta da biometria do aparelho (WebAuthn). É só um atalho da tranca: não cifra nada. */
export class BiometriaPort {
    /** @returns {Promise<boolean>} o aparelho tem autenticador de plataforma? */
    async disponivel() { throw new ErroNaoImplementado('BiometriaPort.disponivel'); }
    /** @returns {Promise<string>} id (base64) da credencial criada */
    async criar() { throw new ErroNaoImplementado('BiometriaPort.criar'); }
    /** @returns {Promise<boolean>} o usuário confirmou, com RP, origem, challenge e flags conferidos (SEC-05) */
    async verificar(id) { throw new ErroNaoImplementado('BiometriaPort.verificar'); }
    /** @returns {Promise<{id: string, alg: number, spki: string}>} credencial nova COM a chave pública (base64 SPKI) para validar assinatura (SPEC-002, só na recuperação) */
    async criarComChave() { throw new ErroNaoImplementado('BiometriaPort.criarComChave'); }
    /** @returns {Promise<boolean>} cerimônia NOVA, com os mesmos conferires de verificar() e a ASSINATURA validada com a chave pública guardada */
    async verificarAssinado(id, pk) { throw new ErroNaoImplementado('BiometriaPort.verificarAssinado'); }
}
