// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/**
 * Porta de abertura do WhatsApp. O app nunca envia nada: abre a conversa (link wa.me) ou a folha de compartilhar do aparelho
 * com o texto pronto, e a pessoa toca em Enviar. Sem servidor, sem API externa.
 */
export class AberturaWhatsAppPort {
    /** Abre o link numa nova janela/aplicativo. Chamar dentro do toque da pessoa (senão o navegador bloqueia). @returns {void} */
    abrirLink(url) { throw new ErroNaoImplementado('AberturaWhatsAppPort.abrirLink'); }
    /** O navegador consegue compartilhar arquivos (Web Share API Level 2)? Sem isso a opção de imagem nem aparece. @returns {boolean} */
    podeCompartilharArquivos() { throw new ErroNaoImplementado('AberturaWhatsAppPort.podeCompartilharArquivos'); }
    /**
     * Abre a folha de compartilhar com a imagem e o texto.
     * @returns {Promise<'compartilhado'|'cancelado'>} 'cancelado' quando a pessoa fecha a folha sem escolher
     * @throws Error com `.codigo` = 'nao-suportado' | 'falhou'
     */
    async compartilhar({ arquivo, texto }) { throw new ErroNaoImplementado('AberturaWhatsAppPort.compartilhar'); }
    /** Reduz a imagem escolhida (lado maior até 1600 px, JPEG ~85). @returns {Promise<File>} */
    async prepararImagem(arquivo) { throw new ErroNaoImplementado('AberturaWhatsAppPort.prepararImagem'); }
}
