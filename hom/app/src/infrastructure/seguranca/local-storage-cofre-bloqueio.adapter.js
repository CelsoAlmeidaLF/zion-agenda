// @ts-nocheck
import { CofreBloqueioPort } from '../../application/ports/cofre-bloqueio.port.js';
import { MINUTOS_OPCOES, MINUTOS_PADRAO } from '../../domain/seguranca/politica-pin.js';
import { BACKUP_ITER_MIN, BACKUP_ITER_MAX } from '../../domain/seguranca/parametros-cripto.js';
import { b64d } from './webcrypto.adapter.js';
import { CHAVES } from '../persistencia/prefixo-armazenamento.js';
export const SEG_KEY = CHAVES.SEG_KEY;
/** Cofre do bloqueio sobre o localStorage (chave <prefixo>seg; ver prefixo-armazenamento.js). Lógica movida do app.js 0.8.0 sem alteração (revisão do Pedro). */
export class LocalStorageCofreBloqueio extends CofreBloqueioPort {
    #acesso;
    #chave;
    /** fallback em memória para impedir bypass do lockout quando o localStorage está cheio */
    #mem = { ativo: false, falhas: 0, ate: 0 };
    /** @param {{storage: Storage | (() => Storage), chave?: string}} deps (`chave`: injetável por ambiente, ZA-SEC-02) */
    constructor({ storage, chave = SEG_KEY }) { super(); this.#acesso = typeof storage === 'function' ? storage : () => storage; this.#chave = chave; }
    ler() {
        let raw;
        try {
            raw = this.#acesso().getItem(this.#chave);
        }
        catch {
            return null;
        }
        if (raw === null)
            return null;
        const segMem = this.#mem;
        try {
            const o = JSON.parse(raw);
            if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1)
                throw 0;
            let pin = null, bio = null;
            if (o.pin != null) {
                const p = o.pin;
                if (!p || !Number.isInteger(p.iter) || p.iter < BACKUP_ITER_MIN || p.iter > BACKUP_ITER_MAX || b64d(p.salt).length !== 16 || b64d(p.hash).length !== 32)
                    throw 0;
                pin = { iter: p.iter, salt: p.salt, hash: p.hash };
            }
            if (o.bio != null) {
                if (typeof o.bio.id !== 'string' || !b64d(o.bio.id).length)
                    throw 0;
                bio = { id: o.bio.id };
            }
            const falhas = Number.isInteger(o.falhas) && o.falhas >= 0 ? Math.min(o.falhas, 1000) : 0;
            const ate = Number.isFinite(o.ate) ? o.ate : 0;
            return { v: 1, pin, bio, minutos: MINUTOS_OPCOES.includes(o.minutos) ? o.minutos : MINUTOS_PADRAO, backupSenha: o.backupSenha === true,
                falhas: segMem.ativo ? Math.max(falhas, segMem.falhas) : falhas, ate: segMem.ativo ? Math.max(ate, segMem.ate) : ate };
        }
        catch {
            return { v: 1, corrompido: true, pin: null, bio: null, minutos: MINUTOS_PADRAO, backupSenha: false, falhas: 0, ate: 0 };
        } // ilegível: continua trancado (fail-closed); o caminho é "Esqueci o PIN"
    }
    novo() { return { v: 1, pin: null, bio: null, minutos: MINUTOS_PADRAO, backupSenha: false, falhas: 0, ate: 0 }; }
    gravar(est) {
        const { corrompido, ...limpo } = est;
        this.#acesso().setItem(this.#chave, JSON.stringify({ v: 1, pin: limpo.pin, bio: limpo.bio, minutos: limpo.minutos, backupSenha: limpo.backupSenha, falhas: limpo.falhas, ate: limpo.ate }));
        this.#mem.ativo = false;
        this.#mem.falhas = limpo.falhas;
        this.#mem.ate = limpo.ate;
    }
    gravarFalha(est) {
        try {
            this.gravar(est);
        }
        catch {
            const m = this.#mem;
            m.ativo = true;
            m.falhas = Math.max(m.falhas, est.falhas);
            m.ate = Math.max(m.ate, est.ate);
        }
    }
    registrarAcerto(est) {
        const m = this.#mem;
        m.ativo = false;
        m.falhas = 0;
        m.ate = 0;
        try {
            this.gravar({ ...(this.ler() || est), falhas: 0, ate: 0 });
        }
        catch { /* idem */ }
    }
    zerarMemoria() { const m = this.#mem; m.ativo = false; m.falhas = 0; m.ate = 0; }
}
