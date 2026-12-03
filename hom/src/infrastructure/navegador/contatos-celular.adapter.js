// Adaptador de Infraestrutura: Contact Picker API (Chrome/Android em HTTPS ou PWA).
// Quando indisponível (iOS Safari, Firefox ou desktop), informa false para acionar o fluxo guiado por .vcf / CSV.

export function suportaSeletorContatos() {
  const temApi = typeof navigator !== 'undefined' && !!navigator.contacts && typeof navigator.contacts.select === 'function';
  if (!temApi) return false;
  if (typeof window !== 'undefined' && !('ContactsManager' in window)) return false;
  return true;
}

/**
 * Abre o seletor nativo de contatos do celular.
 * @returns {Promise<Array<{name?:string[], tel?:string[]}>|null>} lista escolhida, ou null se o usuário cancelou.
 */
export async function selecionarContatosDoCelular() {
  if (!suportaSeletorContatos()) {
    const err = new Error('SELETOR_INDISPONIVEL');
    err.code = 'SELETOR_INDISPONIVEL';
    throw err;
  }
  try {
    const escolhidos = await navigator.contacts.select(['name', 'tel'], { multiple: true });
    if (!Array.isArray(escolhidos) || !escolhidos.length) return null;
    return escolhidos;
  } catch (err) {
    // Cancelamento do usuário na Contact Picker API resolve com [] ou AbortError.
    // Erros reais do navegador/PWA (NotAllowedError, SecurityError, InvalidStateError, TypeError) propagam para fallback guiado.
    if (err && err.name === 'AbortError') return null;
    throw err;
  }
}
