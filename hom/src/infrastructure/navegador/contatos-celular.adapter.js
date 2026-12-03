// Adaptador de Infraestrutura: Contact Picker API (Chrome/Android em HTTPS ou PWA).
// Quando indisponível (iOS Safari, Firefox ou desktop), informa false para acionar o fluxo guiado por .vcf / CSV.

export function suportaSeletorContatos() {
  return typeof navigator !== 'undefined' && !!navigator.contacts && typeof navigator.contacts.select === 'function';
}

/**
 * Abre o seletor nativo de contatos do celular.
 * @returns {Promise<Array<{name?:string[], tel?:string[]}>|null>} lista escolhida, ou null se o usuário cancelou.
 */
export async function selecionarContatosDoCelular() {
  if (!suportaSeletorContatos()) {
    throw new Error('SELETOR_INDISPONIVEL');
  }
  try {
    const escolhidos = await navigator.contacts.select(['name', 'tel'], { multiple: true });
    if (!Array.isArray(escolhidos) || !escolhidos.length) return null;
    return escolhidos;
  } catch (err) {
    if (err && (err.name === 'AbortError' || err.name === 'NotAllowedError')) return null;
    throw err;
  }
}
