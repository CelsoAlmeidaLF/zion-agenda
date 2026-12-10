// @ts-nocheck
import { CHAVES } from './prefixo-armazenamento.js';
/**
 * Persistência efêmera de estado visual da aba atual (sessionStorage) para que atualizar a página (F5)
 * mantenha exatamente a rota, filtros ativos, busca, painel de detalhe e posição de rolagem.
 * Nunca armazena segredos (PIN, palavras ou tickets).
 */
export class SessaoUiNavegador {
    #chave;
    #storage;
    #janela;
    constructor({ storage = () => globalThis.sessionStorage, janela = globalThis, chave = `${CHAVES.prefixo}ui-sessao` } = {}) {
        this.#storage = storage;
        this.#janela = janela;
        this.#chave = chave;
    }
    ler() {
        try {
            const raw = this.#storage()?.getItem(this.#chave);
            if (!raw)
                return {};
            const parsed = JSON.parse(raw);
            return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
        }
        catch {
            return {};
        }
    }
    gravar(patch) {
        try {
            const st = this.#storage();
            if (!st)
                return;
            const proximo = { ...this.ler(), ...patch };
            st.setItem(this.#chave, JSON.stringify(proximo));
        }
        catch {
            /* sessionStorage indisponível ou cheio: falha silenciosa sem afetar o uso */
        }
    }
    limpar() {
        try {
            this.#storage()?.removeItem(this.#chave);
        }
        catch {
            /* idem */
        }
    }
    ehReload() {
        try {
            const nav = this.#janela?.performance?.getEntriesByType?.('navigation')?.[0];
            return nav?.type === 'reload';
        }
        catch {
            return false;
        }
    }
}
