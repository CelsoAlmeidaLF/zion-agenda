// @ts-nocheck
import { RepositorioEstadoPort } from '../../application/ports/repositorio-estado.port.js';
import { CHAVES } from './prefixo-armazenamento.js';
export const KEY = CHAVES.KEY; // chave de dados (T-04); o esquema real fica em db.v
export const OLD_KEY = CHAVES.OLD_KEY; // chave antiga (por ambiente, ZA-SEC-06): migrada automaticamente e só então removida
export const BAK_KEY = CHAVES.BAK_KEY; // cópia automática antes de operações destrutivas (restaurar, demo, migração)
export const META_KEY = CHAVES.META_KEY;
export const RESCUE_PREFIX = CHAVES.RESCUE_PREFIX;
/** Adaptador da porta de persistência sobre o localStorage. O formato guardado é idêntico ao da 0.8.0. */
export class LocalStorageRepositorioEstado extends RepositorioEstadoPort {
    #acesso;
    #relogio;
    /**
     * @param {{storage: Storage | (() => Storage), relogio: import('../../domain/compartilhado/relogio.js').Relogio}} deps
     * `storage` pode ser uma função: acessar `localStorage` já pode lançar (dados do site bloqueados), então o acesso é feito na hora, dentro dos try.
     */
    constructor({ storage, relogio }) { super(); this.#acesso = typeof storage === 'function' ? storage : () => storage; this.#relogio = relogio; }
    get #ls() { return this.#acesso(); }
    lerBruto() {
        let raw = this.#ls.getItem(KEY), chave = 'atual';
        if (raw === null) {
            raw = this.#ls.getItem(OLD_KEY);
            chave = 'antiga';
        }
        return { raw, chave };
    }
    /* Revisão gravada junto com os dados (campo "rev" só no localStorage: não entra no db em memória nem no backup exportado). */
    revisaoDe(raw) { try {
        const r = JSON.parse(raw)?.rev;
        return Number.isInteger(r) && r >= 0 ? r : 0;
    }
    catch {
        return 0;
    } }
    /* Duas abas (QA-B-05): cada gravação leva um contador de revisão. Se o armazenamento já está numa revisão diferente da que
       esta aba carregou, outra aba gravou antes: recusa (nunca sobrescreve em silêncio). */
    gravar(dados, revCarregada) {
        const atual = this.#ls.getItem(KEY);
        if (atual !== null && this.revisaoDe(atual) !== revCarregada)
            return { status: 'conflito-aba' };
        const prox = revCarregada + 1;
        this.#ls.setItem(KEY, JSON.stringify({ ...dados, rev: prox }));
        return { status: 'ok', rev: prox };
    }
    removerChaveAntiga() { try {
        this.#ls.removeItem(OLD_KEY);
        return true;
    }
    catch {
        return false;
    } /* tenta de novo no próximo save */ }
    guardarResgate(raw) {
        try {
            const ls = this.#ls;
            for (let i = 0; i < ls.length; i++) {
                const k = ls.key(i);
                if (k && k.startsWith(RESCUE_PREFIX) && ls.getItem(k) === raw)
                    return k;
            }
            const k = RESCUE_PREFIX + this.#relogio.agoraIso().replace(/\D/g, '').slice(0, 14);
            ls.setItem(k, raw);
            return k;
        }
        catch {
            return null;
        }
    }
    guardarCopiaAutomatica(motivo, conteudo) {
        try {
            this.#ls.setItem(BAK_KEY, JSON.stringify({ em: this.#relogio.agoraIso(), motivo, dados: conteudo }));
            return true;
        }
        catch {
            return false;
        }
    }
    temCopiaAutomatica() { try {
        return this.#ls.getItem(BAK_KEY) !== null;
    }
    catch {
        return false;
    } }
    lerCopiaAutomatica() { try {
        return JSON.parse(this.#ls.getItem(BAK_KEY));
    }
    catch {
        return null;
    } }
    lerMeta() { try {
        return JSON.parse(this.#ls.getItem(META_KEY)) || {};
    }
    catch {
        return {};
    } }
    gravarMeta(patch) { try {
        this.#ls.setItem(META_KEY, JSON.stringify({ ...this.lerMeta(), ...patch }));
    }
    catch { /* meta é só conveniência */ } }
    gravarBruto(raw) { this.#ls.setItem(KEY, raw); }
    lerBrutoAtual() { return this.#ls.getItem(KEY); }
    /* "Esqueci o PIN": apaga TUDO deste aparelho (inclusive cópia automática e resgates: senão seriam uma porta dos fundos). */
    apagarTudoDoApp() {
        const ls = this.#ls, ks = [];
        for (let i = 0; i < ls.length; i++) {
            const k = ls.key(i);
            if (k && (k.startsWith(CHAVES.prefixo) || k === OLD_KEY))
                ks.push(k);
        }
        ks.forEach((k) => ls.removeItem(k));
    }
}
