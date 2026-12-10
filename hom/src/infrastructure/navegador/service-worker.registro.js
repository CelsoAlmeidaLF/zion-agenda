// @ts-nocheck
/** Registra o service worker depois do load (não em file://). Falha em silêncio: o app funciona sem SW. */
export function registrarServiceWorker(janela = globalThis) {
    if ('serviceWorker' in janela.navigator && janela.location.protocol !== 'file:') {
        janela.addEventListener('load', () => janela.navigator.serviceWorker.register('sw.js').catch(() => { }));
    }
}
