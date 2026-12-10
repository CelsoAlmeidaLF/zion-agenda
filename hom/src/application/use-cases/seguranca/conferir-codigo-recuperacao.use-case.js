// @ts-nocheck
import { PoliticaDePin, TENTATIVAS_LIVRES } from '../../../domain/seguranca/politica-pin.js';
import { CodigoDeRecuperacao } from '../../../domain/seguranca/codigo-recuperacao.js';
/**
 * Confere o código de recuperação contando a tentativa (SPEC-002, seção 3). Contador PRÓPRIO, separado do PIN, na mesma tabela de esperas.
 * ORDEM OBRIGATÓRIA (igual à RN-42): a falha é gravada ANTES de derivar o hash. Palavra fora da lista não gasta tentativa.
 * @returns {Promise<{ok:true, hash:string, palavras:string[]}|{ok:false, msg:string, espera?:number, semCodigo?:boolean}>}
 */
export class ConferirCodigoRecuperacaoUseCase {
    #cofreRec;
    #cripto;
    #agoraMs;
    #derivando = false;
    /** @param {{cofreRec: import('../../ports/cofre-recuperacao.port.js').CofreRecuperacaoPort, cripto: import('../../ports/cripto-pin.port.js').CriptoPinPort, agoraMs: () => number}} deps */
    constructor({ cofreRec, cripto, agoraMs }) { this.#cofreRec = cofreRec; this.#cripto = cripto; this.#agoraMs = agoraMs; }
    async executar(texto) {
        if (this.#derivando)
            return { ok: false, msg: 'Aguarde a conferência em andamento.' };
        const reg = this.#cofreRec.ler();
        if (!reg?.rec || reg.corrompido)
            return { ok: false, semCodigo: true, msg: 'Este celular ainda não tem um código de recuperação.' };
        const lido = CodigoDeRecuperacao.lerEntrada(texto);
        if (!lido.ok)
            return { ok: false, msg: lido.msg };
        if (lido.tipo === 'hash' && !reg.rec.verifHash) {
            return { ok: false, msg: 'Este código foi gerado em versão anterior sem suporte a hash isolado. Use as 8 palavras ou importe o PDF gerado.' };
        }
        const espera = PoliticaDePin.esperaMs(reg.rec, this.#agoraMs());
        if (espera > 0)
            return { ok: false, espera, msg: `Muitas tentativas erradas. Aguarde ${PoliticaDePin.formatarEspera(espera)} para tentar de novo.` };
        this.#derivando = true;
        try {
            PoliticaDePin.registrarFalha(reg.rec, this.#agoraMs());
            this.#cofreRec.gravarFalha(reg);
            const alvoVerif = lido.tipo === 'hash' ? reg.rec.verifHash : reg.rec;
            if (await this.#cripto.conferir(lido.segredo, alvoVerif)) {
                const atual = this.#cofreRec.ler() ?? reg;
                if (atual.rec && atual.rec.hash === reg.rec.hash) {
                    atual.rec.falhas = 0;
                    atual.rec.ate = 0;
                    try {
                        this.#cofreRec.gravar(atual);
                    }
                    catch { /* o ticket vale mesmo assim; o concluir regrava */ }
                }
                return { ok: true, hash: reg.rec.hash, palavras: lido.palavras || [] };
            }
            if (reg.rec.falhas < TENTATIVAS_LIVRES)
                return { ok: false, msg: `Código incorreto. Mais ${TENTATIVAS_LIVRES - reg.rec.falhas} tentativa${TENTATIVAS_LIVRES - reg.rec.falhas > 1 ? 's' : ''} antes de uma espera.` };
            const e2 = PoliticaDePin.esperaMs(reg.rec, this.#agoraMs());
            return { ok: false, espera: e2, msg: `Código incorreto. Aguarde ${PoliticaDePin.formatarEspera(e2)} para tentar de novo.` };
        }
        finally {
            this.#derivando = false;
        }
    }
}
