// @ts-nocheck
// Modelos de mensagem e data da última mensagem aberta. Muta o estado; não grava (quem chama usa a unidade de trabalho).
import { falha } from '../compartilhado/erros.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { validarModelo } from './modelo-mensagem.js';
export class MensagensService {
    #estado;
    #ids;
    #relogio;
    #consulta;
    /** @param {{estado: {db: object}, ids: {novo(): string}, relogio: {hoje(): string}, consulta: {porId(c: string, id: string): object|undefined}}} deps */
    constructor({ estado, ids, relogio, consulta }) { this.#estado = estado; this.#ids = ids; this.#relogio = relogio; this.#consulta = consulta; }
    get #db() { return this.#estado.db; }
    /** Modelos em ordem alfabética (pt-BR). */
    modelos() { return this.#db.modelosMensagem.slice().sort((a, b) => a.titulo.localeCompare(b.titulo, 'pt-BR')); }
    /** Valida sem gravar (a tela mostra o erro no campo). Devolve {titulo, corpo} limpos. */
    validarModelo(dados, idAtual = null) { return validarModelo(dados, this.#db.modelosMensagem, idAtual); }
    /** Cria (idAtual nulo) ou edita um modelo. Devolve o modelo gravado. */
    salvarModelo(dados, idAtual = null) {
        const limpos = this.validarModelo(dados, idAtual);
        if (idAtual) {
            const m = this.#consulta.porId('modelosMensagem', idAtual);
            if (!m)
                throw new Error('Modelo não encontrado.');
            return Object.assign(m, limpos);
        }
        if (this.#db.modelosMensagem.length >= 100)
            throw falha('Limite de 100 modelos atingido. Exclua algum para criar outro.', 'titulo');
        const novo = { id: this.#ids.novo(), ...limpos };
        this.#db.modelosMensagem.push(novo);
        return novo;
    }
    excluirModelo(id) {
        const m = this.#consulta.porId('modelosMensagem', id);
        if (!m)
            throw new Error('Modelo não encontrado.');
        this.#db.modelosMensagem = this.#db.modelosMensagem.filter((x) => x.id !== id);
        return m;
    }
    /** Grava só a DATA de hoje no cliente (o texto nunca é guardado). Devolve a data, ou null se o cliente não existe mais. */
    registrarAbertura(clienteId) {
        const c = this.#consulta.porId('clientes', clienteId);
        if (!c)
            return null;
        const hoje = this.#relogio.hoje();
        if (!DataISO.ehValida(hoje))
            return null;
        c.ultimaMsg = hoje;
        return hoje;
    }
}
