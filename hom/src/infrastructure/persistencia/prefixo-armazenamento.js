// @ts-nocheck
/**
 * Prefixo das chaves do localStorage (ZA-SEC-02): produção e homologação (/hom/) são a MESMA origem e o MESMO localStorage,
 * então cada ambiente precisa do seu prefixo. Fonte única: dados, cópia automática, meta, resgates e o cofre do PIN (`seg`).
 * NÃO confundir com BACKUP_FORMATO (é o AAD do backup cifrado e não pode mudar entre ambientes).
 * `tools/publicar-hom.mjs` troca PREFIXO_PRODUCAO e OLD_KEY_PRODUCAO na cópia /hom/ e falha se sobrar o literal de produção.
 */
export const PREFIXO_PRODUCAO = 'zion-agenda.';
export const PREFIXO_HOM = 'zion-agenda-hom.';
/** chave da 0.1.x (migrada e removida no primeiro save). ZA-SEC-06: o hom usa a sua ('zion-agenda-hom.antigo', como na 0.12.0); a de produção nunca é lida nem removida pelo hom. */
export const OLD_KEY_PRODUCAO = 'studioAgenda.v1';
/** @param {string} [caminho] location.pathname */
export function prefixoDoCaminho(caminho = '') { return /(^|\/)hom(\/|$)/.test(caminho) ? PREFIXO_HOM : PREFIXO_PRODUCAO; }
/** @returns {{prefixo: string, KEY: string, OLD_KEY: string, BAK_KEY: string, META_KEY: string, RESCUE_PREFIX: string, SEG_KEY: string, SEG_REC_KEY: string}} */
export function chavesDe(prefixo) {
    return Object.freeze({ prefixo, KEY: `${prefixo}v1`, OLD_KEY: prefixo === PREFIXO_HOM ? `${PREFIXO_HOM}antigo` : OLD_KEY_PRODUCAO, BAK_KEY: `${prefixo}bak`, META_KEY: `${prefixo}meta`, RESCUE_PREFIX: `${prefixo}corrompido.`, SEG_KEY: `${prefixo}seg`, SEG_REC_KEY: `${prefixo}seg.rec` });
}
/** chaves deste ambiente, derivadas do caminho em que o app foi aberto (o program.js importa este módulo antes de tudo) */
export const CHAVES = chavesDe(prefixoDoCaminho(globalThis.location?.pathname ?? ''));
/** este é o ambiente de homologação (/hom/)? A tela marca isso no título da aba (HOM-02). */
export const EH_HOMOLOGACAO = CHAVES.prefixo === PREFIXO_HOM;
