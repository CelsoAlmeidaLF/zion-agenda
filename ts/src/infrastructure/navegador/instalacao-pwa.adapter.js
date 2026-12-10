// @ts-nocheck
import { InstalacaoPort } from '../../application/ports/instalacao.port.js';
/** Instalação do PWA: guarda o `beforeinstallprompt` e avisa quando muda. `evento` é público para os testes e2e. */
export class InstalacaoPwa extends InstalacaoPort {
    /** o evento `beforeinstallprompt` guardado (ou null) */
    evento = null;
    #ouvintes = [];
    /** @param {{janela: Window}} deps */
    constructor({ janela }) {
        super();
        janela.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); this.evento = e; this.#avisar('instalavel'); });
        janela.addEventListener('appinstalled', () => { this.evento = null; this.#avisar('instalado'); });
    }
    jaInstalado() { try {
        return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: window-controls-overlay)').matches || navigator.standalone === true;
    }
    catch {
        return false;
    } }
    podeInstalar() { return !!this.evento; }
    async instalar() {
        if (!this.evento)
            return;
        const p = this.evento;
        this.evento = null;
        try {
            await p.prompt();
            await p.userChoice;
        }
        catch { /* o navegador recusou o pedido: as instruções manuais aparecem */ }
    }
    aoMudar(ouvinte) { this.#ouvintes.push(ouvinte); }
    #avisar(evento) { this.#ouvintes.forEach((f) => f(evento)); }
}
