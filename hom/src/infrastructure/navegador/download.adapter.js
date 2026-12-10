// @ts-nocheck
import { ArquivosPort } from '../../application/ports/arquivos.port.js';
/** Entrega de arquivo por download do navegador (link temporário). */
export class DownloadNavegador extends ArquivosPort {
    baixar(conteudo, nome, mime = 'application/json') {
        const blob = new Blob([conteudo], { type: mime });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = nome;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
}
