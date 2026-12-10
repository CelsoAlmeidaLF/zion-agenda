// @ts-nocheck
import { KEY } from './local-storage-repositorio-estado.adapter.js';
/**
 * Escuta o evento `storage` do navegador: quando OUTRA aba grava os dados, esta recarrega (a aba parada não fica com dados velhos
 * nem sobrescreve depois, QA-B-05). A decisão (revisão igual? base trancada?) é da unidade de trabalho.
 */
export class SincronizacaoAbas {
    #janela;
    #storage;
    #unidade;
    /** @param {{janela: Window, storage: () => Storage, unidadeDeTrabalho: {aoGravarOutraAba(novoValor: string|null): void}}} deps */
    constructor({ janela, storage, unidadeDeTrabalho }) { this.#janela = janela; this.#storage = storage; this.#unidade = unidadeDeTrabalho; }
    iniciar() {
        this.#janela.addEventListener('storage', (e) => {
            if (e.storageArea !== this.#storage() || e.key !== KEY)
                return;
            this.#unidade.aoGravarOutraAba(e.newValue);
        });
    }
}
