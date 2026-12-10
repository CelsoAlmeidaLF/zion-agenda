// @ts-nocheck
import { CofreRecuperacaoPort } from '../../application/ports/cofre-recuperacao.port.js';
import { BACKUP_ITER_MIN, BACKUP_ITER_MAX } from '../../domain/seguranca/parametros-cripto.js';
import { b64d } from './webcrypto.adapter.js';
import { CHAVES } from '../persistencia/prefixo-armazenamento.js';
export const SEG_REC_KEY = CHAVES.SEG_REC_KEY;
const vazio = () => ({ v: 1, rec: null, bioPk: null, bioRec: false, bioFalhas: 0, bioAte: 0, ultima: null, adiarAte: 0 });
const num = (x, max) => (Number.isFinite(x) && x >= 0 ? Math.min(x, max) : 0);
/**
 * Cofre da recuperação do PIN sobre o localStorage, em chave PRÓPRIA (<prefixo>seg.rec, ZA-SEC-02): uma aba ou versão antiga que grave
 * `seg` não apaga o verificador do código nem a chave pública da biometria. Nunca entra no backup. Registro inválido = "corrompido" (sem código).
 */
export class LocalStorageCofreRecuperacao extends CofreRecuperacaoPort {
    #acesso;
    #chave;
    #mem = { rec: null, bio: null };
    /** @param {{storage: Storage | (() => Storage), chave?: string}} deps */
    constructor({ storage, chave = SEG_REC_KEY }) { super(); this.#acesso = typeof storage === 'function' ? storage : () => storage; this.#chave = chave; }
    vazio() { return vazio(); }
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
        try {
            const o = JSON.parse(raw);
            if (!o || typeof o !== 'object' || Array.isArray(o) || o.v !== 1)
                throw 0;
            let rec = null, bioPk = null, ultima = null;
            if (o.rec != null) {
                const r = o.rec;
                if (!Number.isInteger(r.iter) || r.iter < BACKUP_ITER_MIN || r.iter > BACKUP_ITER_MAX || b64d(r.salt).length !== 16 || b64d(r.hash).length !== 32)
                    throw 0;
                let verifHash = null;
                if (r.verifHash != null) {
                    const vh = r.verifHash;
                    if (!Number.isInteger(vh.iter) || vh.iter < BACKUP_ITER_MIN || vh.iter > BACKUP_ITER_MAX || b64d(vh.salt).length !== 16 || b64d(vh.hash).length !== 32)
                        throw 0;
                    verifHash = { iter: vh.iter, salt: vh.salt, hash: vh.hash };
                }
                rec = { iter: r.iter, salt: r.salt, hash: r.hash, verifHash, falhas: Math.floor(num(r.falhas, 1000)), ate: num(r.ate, 8.64e15), criadoEm: String(r.criadoEm || '').slice(0, 40), viaBio: r.viaBio === true };
                const m = this.#mem.rec;
                if (m && m.hash === rec.hash) {
                    rec.falhas = Math.max(rec.falhas, m.falhas);
                    rec.ate = Math.max(rec.ate, m.ate);
                }
            }
            if (o.bioPk != null) {
                const k = o.bioPk;
                if (typeof k.id !== 'string' || !b64d(k.id).length || ![-7, -257].includes(k.alg) || typeof k.spki !== 'string' || !b64d(k.spki).length || k.spki.length > 2048)
                    throw 0;
                bioPk = { id: k.id, alg: k.alg, spki: k.spki };
            }
            if (o.ultima != null) {
                const u = o.ultima;
                if (!['codigo', 'bio'].includes(u.via))
                    throw 0;
                ultima = { quando: String(u.quando || '').slice(0, 40), via: u.via, vista: u.vista === true };
            }
            const reg = { v: 1, rec, bioPk, bioRec: o.bioRec === true && !!bioPk, bioFalhas: Math.floor(num(o.bioFalhas, 1000)), bioAte: num(o.bioAte, 8.64e15), ultima, adiarAte: num(o.adiarAte, 8.64e15) };
            const mb = this.#mem.bio;
            if (mb) {
                reg.bioFalhas = Math.max(reg.bioFalhas, mb.falhas);
                reg.bioAte = Math.max(reg.bioAte, mb.ate);
            }
            return reg;
        }
        catch {
            return { ...vazio(), corrompido: true };
        }
    }
    gravar(reg) {
        const { corrompido, ...r } = reg;
        this.#acesso().setItem(this.#chave, JSON.stringify({ v: 1, rec: r.rec, bioPk: r.bioPk, bioRec: r.bioRec, bioFalhas: r.bioFalhas, bioAte: r.bioAte, ultima: r.ultima, adiarAte: r.adiarAte }));
        this.#mem = { rec: null, bio: null };
    }
    gravarSe(hashEsperado, reg) {
        const atual = this.ler();
        if ((atual?.rec?.hash ?? null) !== hashEsperado)
            return false;
        this.gravar(reg);
        return true;
    }
    gravarFalha(reg) {
        try {
            this.gravar(reg);
        }
        catch {
            if (reg.rec)
                this.#mem.rec = { hash: reg.rec.hash, falhas: reg.rec.falhas, ate: reg.rec.ate };
            this.#mem.bio = { falhas: reg.bioFalhas, ate: reg.bioAte };
        }
    }
    limpar() { this.#mem = { rec: null, bio: null }; try {
        this.#acesso().removeItem(this.#chave);
    }
    catch { /* sem acesso: nada a limpar */ } }
}
