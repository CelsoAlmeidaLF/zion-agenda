// @ts-nocheck
import { AberturaWhatsAppPort } from '../../application/ports/abertura-whatsapp.port.js';
import { LADO_MAXIMO, QUALIDADE_JPEG, dimensoesFinais } from '../../domain/mensagens/imagem.js';
const erroCom = (codigo, mensagem) => Object.assign(new Error(mensagem), { codigo });
/** Abre o WhatsApp pelo navegador: `window.open` no link wa.me e Web Share API Level 2 para imagem. Nada passa por servidor nosso. */
export class AberturaWhatsAppNavegador extends AberturaWhatsAppPort {
    #janela;
    #nav;
    constructor({ janela = globalThis.window, navegador = globalThis.navigator } = {}) { super(); this.#janela = janela; this.#nav = navegador; }
    abrirLink(url) {
        // noopener: a conversa não recebe referência ao app. O Android entrega o https://wa.me ao aplicativo do WhatsApp (ou Business) que estiver como padrão.
        this.#janela.open(url, '_blank', 'noopener,noreferrer');
    }
    podeCompartilharArquivos() {
        try {
            if (typeof this.#nav?.share !== 'function' || typeof this.#nav?.canShare !== 'function')
                return false;
            return this.#nav.canShare({ files: [new File([new Uint8Array(1)], 'teste.jpg', { type: 'image/jpeg' })] });
        }
        catch {
            return false;
        }
    }
    async compartilhar({ arquivo, texto }) {
        const dados = { files: [arquivo], text: texto };
        if (!this.podeCompartilharArquivos() || !this.#nav.canShare(dados))
            throw erroCom('nao-suportado', 'Este aparelho não compartilha imagens pelo navegador.');
        try {
            await this.#nav.share(dados);
            return 'compartilhado';
        }
        catch (er) {
            if (er?.name === 'AbortError')
                return 'cancelado';
            throw erroCom('falhou', 'Não foi possível abrir a lista de aplicativos para compartilhar.');
        }
    }
    async prepararImagem(arquivo) {
        if (!arquivo || !String(arquivo.type).startsWith('image/'))
            throw erroCom('nao-imagem', 'Escolha um arquivo de imagem.');
        let bmp;
        try {
            bmp = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
        }
        catch {
            throw erroCom('ilegivel', 'Não foi possível ler esta imagem. Tente outra.');
        }
        try {
            const { largura, altura } = dimensoesFinais(bmp.width, bmp.height, LADO_MAXIMO);
            const cv = this.#janela.document.createElement('canvas');
            cv.width = largura;
            cv.height = altura;
            const ctx = cv.getContext('2d');
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(0, 0, largura, altura); // transparência vira branco (JPEG não tem alfa)
            ctx.drawImage(bmp, 0, 0, largura, altura);
            const blob = await new Promise((ok) => cv.toBlob(ok, 'image/jpeg', QUALIDADE_JPEG));
            if (!blob)
                throw erroCom('ilegivel', 'Não foi possível preparar esta imagem.');
            return new File([blob], 'imagem.jpg', { type: 'image/jpeg' });
        }
        finally {
            bmp.close?.();
        }
    }
}
