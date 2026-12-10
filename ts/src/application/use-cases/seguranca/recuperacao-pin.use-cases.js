// @ts-nocheck
import { CodigoDeRecuperacao } from '../../../domain/seguranca/codigo-recuperacao.js';
import { PoliticaDePin, TENTATIVAS_LIVRES } from '../../../domain/seguranca/politica-pin.js';
const iso = (ms) => new Date(ms).toISOString();
const novoRec = (v, agoraMs, verifHash = null) => ({ iter: v.iter, salt: v.salt, hash: v.hash, verifHash: verifHash || null, falhas: 0, ate: 0, criadoEm: iso(agoraMs()), viaBio: false });
export const ADIAMENTO_MS = 7 * 24 * 3600 * 1000;
const MSG_OUTRA_ABA = 'O código de recuperação mudou em outra aba ou janela. Nada foi alterado: comece de novo.';
/** Sorteia o código (em memória; nada é gravado) e deriva o verificador das palavras e do hash SHA-256. SPEC-002, seção 1. */
export class GerarCodigoRecuperacaoUseCase {
    #cripto;
    #aleatorio;
    #sha256Hex;
    /** @param {{cripto: import('../../ports/cripto-pin.port.js').CriptoPinPort, aleatorio: (n:number) => Uint8Array, sha256Hex?: (s:string) => Promise<string>}} deps */
    constructor({ cripto, aleatorio, sha256Hex = null }) { this.#cripto = cripto; this.#aleatorio = aleatorio; this.#sha256Hex = sha256Hex; }
    preparar() { return { palavras: CodigoDeRecuperacao.gerar(this.#aleatorio(16)), posicoes: CodigoDeRecuperacao.posicoes(this.#aleatorio(8)) }; }
    verificador(palavras) { return this.#cripto.novoVerificador(CodigoDeRecuperacao.canonico(palavras)); }
    async verificadorHash(palavras) {
        if (typeof this.#sha256Hex !== 'function')
            return null;
        const h = await this.#sha256Hex(CodigoDeRecuperacao.canonico(palavras));
        return this.#cripto.novoVerificador(h.toLowerCase());
    }
}
/** Criação do PIN com o código: grava `seg.rec` primeiro e depois o PIN; se o PIN falhar, desfaz o código (sem estado meio gravado). */
export class AtivarPinComCodigoUseCase {
    #cofreRec;
    #definirPin;
    #gerar;
    #agoraMs;
    constructor({ cofreRec, definirPin, gerar, agoraMs }) { this.#cofreRec = cofreRec; this.#definirPin = definirPin; this.#gerar = gerar; this.#agoraMs = agoraMs; }
    async executar({ pin, palavras }) {
        const v = await this.#gerar.verificador(palavras);
        const vh = await this.#gerar.verificadorHash(palavras);
        const antes = this.#cofreRec.ler();
        const base = antes && !antes.corrompido ? antes : this.#cofreRec.vazio();
        try {
            this.#cofreRec.gravar({ ...base, rec: novoRec(v, this.#agoraMs, vh), adiarAte: 0 });
        }
        catch {
            throw new Error('Não foi possível guardar o código neste aparelho (falta de espaço?). O PIN NÃO foi ativado.');
        }
        try {
            await this.#definirPin.executar(pin);
        }
        catch (er) {
            if (antes && !antes.corrompido) {
                try {
                    this.#cofreRec.gravar(antes);
                }
                catch {
                    this.#cofreRec.limpar();
                }
            }
            else
                this.#cofreRec.limpar();
            throw er;
        }
    }
}
/** Gerar (migração) ou gerar de novo (Configurações): PIN atual sempre; código atual também se a última recuperação foi por biometria (viaBio). */
export class CadastrarCodigoRecuperacaoUseCase {
    #cofre;
    #cofreRec;
    #conferirPin;
    #conferirCodigo;
    #gerar;
    #agoraMs;
    constructor({ cofre, cofreRec, conferirPin, conferirCodigo, gerar, agoraMs }) { this.#cofre = cofre; this.#cofreRec = cofreRec; this.#conferirPin = conferirPin; this.#conferirCodigo = conferirCodigo; this.#gerar = gerar; this.#agoraMs = agoraMs; }
    /** @returns {Promise<{ok:true}|{ok:false, campo:string, msg:string}>} */
    async executar({ palavras, pin, codigoAtual = '' }) {
        const est = this.#cofre.ler();
        if (!est?.pin || est.corrompido)
            return { ok: false, campo: 'pin', msg: 'Não há PIN ativo neste aparelho.' };
        const rp = await this.#conferirPin.executar(pin);
        if (!rp.ok)
            return { ok: false, campo: 'pin', msg: rp.msg };
        const reg = this.#cofreRec.ler() ?? this.#cofreRec.vazio();
        if (reg.rec?.viaBio) {
            const rc = await this.#conferirCodigo.executar(codigoAtual);
            if (!rc.ok)
                return { ok: false, campo: 'codigo', msg: rc.msg };
        }
        const v = await this.#gerar.verificador(palavras);
        const vh = await this.#gerar.verificadorHash(palavras);
        const atual = this.#cofreRec.ler() ?? reg;
        try {
            if (!this.#cofreRec.gravarSe(reg.rec?.hash ?? null, { ...atual, rec: novoRec(v, this.#agoraMs, vh), adiarAte: 0 }))
                return { ok: false, campo: 'pin', msg: MSG_OUTRA_ABA };
        }
        catch {
            return { ok: false, campo: 'pin', msg: 'Não foi possível guardar o código neste aparelho (falta de espaço?). Nada foi alterado.' };
        }
        return { ok: true };
    }
}
/** "Esqueci o PIN" > código: prova o código e devolve um ticket de uso único para o passo do PIN novo. */
export class RecuperarPinPorCodigoUseCase {
    #conferirCodigo;
    #emissor;
    constructor({ conferirCodigo, emissor }) { this.#conferirCodigo = conferirCodigo; this.#emissor = emissor; }
    async executar(texto) {
        const r = await this.#conferirCodigo.executar(texto);
        return r.ok ? { ok: true, ticket: this.#emissor.emitir({ via: 'codigo', hash: r.hash }) } : r;
    }
}
/**
 * "Esqueci o PIN" > biometria: exige cerimônia WebAuthn NOVA (a sessão não vale) com a assinatura validada. Só com a credencial que tem
 * chave pública guardada, ligada à credencial atual do bloqueio e com o interruptor de recuperação ligado.
 * Contador próprio: falhas gravadas antes; cancelamento pela pessoa devolve a tentativa.
 */
export class RecuperarPinPorBiometriaUseCase {
    #cofre;
    #cofreRec;
    #biometria;
    #emissor;
    #agoraMs;
    constructor({ cofre, cofreRec, biometria, emissor, agoraMs }) { this.#cofre = cofre; this.#cofreRec = cofreRec; this.#biometria = biometria; this.#emissor = emissor; this.#agoraMs = agoraMs; }
    disponivel() { const est = this.#cofre.ler(), reg = this.#cofreRec.ler(); return !!(est?.pin && !est.corrompido && est.bio?.id && reg && !reg.corrompido && reg.bioRec && reg.bioPk && reg.bioPk.id === est.bio.id); }
    async executar() {
        if (!this.disponivel())
            return { ok: false, msg: 'A recuperação por biometria não está ligada neste celular.' };
        const est = this.#cofre.ler(), reg = this.#cofreRec.ler();
        const espera = PoliticaDePin.esperaMs({ falhas: reg.bioFalhas, ate: reg.bioAte }, this.#agoraMs());
        if (espera > 0)
            return { ok: false, espera, msg: `Muitas tentativas. Aguarde ${PoliticaDePin.formatarEspera(espera)} para tentar de novo.` };
        const est2 = { falhas: reg.bioFalhas, ate: reg.bioAte };
        PoliticaDePin.registrarFalha(est2, this.#agoraMs());
        this.#cofreRec.gravarFalha({ ...reg, bioFalhas: est2.falhas, bioAte: est2.ate });
        let ok = false;
        try {
            ok = await this.#biometria.verificarAssinado(est.bio.id, reg.bioPk);
        }
        catch (er) {
            if (er?.name === 'NotAllowedError') {
                this.#cofreRec.gravarFalha({ ...reg, bioFalhas: Math.max(0, est2.falhas - 1), bioAte: 0 });
                return { ok: false, cancelada: true, msg: 'Biometria cancelada. Nada foi alterado.' };
            }
            return { ok: false, msg: 'Não foi possível usar a biometria agora. Use o código.' };
        }
        if (!ok)
            return { ok: false, msg: est2.falhas < TENTATIVAS_LIVRES ? 'A biometria não foi confirmada. Use o código.' : 'A biometria não foi confirmada. Aguarde um pouco para tentar de novo.' };
        const atual = this.#cofreRec.ler() ?? reg;
        try {
            this.#cofreRec.gravar({ ...atual, bioFalhas: 0, bioAte: 0 });
        }
        catch { /* idem */ }
        return { ok: true, ticket: this.#emissor.emitir({ via: 'bio', hash: atual.rec?.hash ?? null }) };
    }
}
/**
 * Passo final comum às duas recuperações: PIN novo (e, pelo código, código NOVO) num commit único. O ticket é de uso único (compare-and-set no
 * verificador: duas abas consumindo o mesmo código, só a primeira vence). `DefinirPinUseCase` NÃO é usado (ZA-SEC-04 intacto): só quem tem ticket chega aqui.
 * Pelo código: rec novo, viaBio=false. Pela biometria: o código NÃO muda (viaBio=true).
 */
export class ConcluirRecuperacaoUseCase {
    #cofre;
    #cofreRec;
    #cripto;
    #gerar;
    #emissor;
    #agoraMs;
    constructor({ cofre, cofreRec, cripto, gerar, emissor, agoraMs }) { this.#cofre = cofre; this.#cofreRec = cofreRec; this.#cripto = cripto; this.#gerar = gerar; this.#emissor = emissor; this.#agoraMs = agoraMs; }
    /** @returns {Promise<{ok:true, via:string}|{ok:false, msg:string}>} */
    async executar({ ticket, pin, palavras }) {
        const m = PoliticaDePin.validarNovo(pin);
        if (m)
            return { ok: false, msg: m };
        const dados = this.#emissor.consumir(ticket);
        if (!dados)
            return { ok: false, msg: 'A recuperação expirou. Comece de novo.' };
        if (dados.via === 'codigo' && !(Array.isArray(palavras) && palavras.length === 8))
            return { ok: false, msg: 'Falta o código novo.' };
        const reg = this.#cofreRec.ler() ?? this.#cofreRec.vazio();
        if ((reg.rec?.hash ?? null) !== dados.hash)
            return { ok: false, msg: MSG_OUTRA_ABA };
        const agora = this.#agoraMs();
        const verifPin = await this.#cripto.novoVerificador(pin);
        const rec = dados.via === 'codigo' ? novoRec(await this.#gerar.verificador(palavras), this.#agoraMs, await this.#gerar.verificadorHash(palavras)) : reg.rec ? { ...reg.rec, viaBio: true } : null;
        const novo = { ...reg, rec, ultima: { quando: iso(agora), via: dados.via, vista: false }, bioFalhas: 0, bioAte: 0, adiarAte: 0 };
        try {
            if (!this.#cofreRec.gravarSe(dados.hash, novo))
                return { ok: false, msg: MSG_OUTRA_ABA };
        }
        catch {
            return { ok: false, msg: 'Não foi possível guardar no aparelho (falta de espaço?). Nada foi alterado.' };
        }
        const est = this.#cofre.ler(), base = est && !est.corrompido ? est : this.#cofre.novo();
        try {
            this.#cofre.gravar({ ...base, pin: verifPin, falhas: 0, ate: 0 });
        }
        catch {
            try {
                this.#cofreRec.gravar(reg);
            }
            catch { /* restaura o possível */ }
            return { ok: false, msg: 'Não foi possível guardar o PIN neste aparelho (falta de espaço?). Nada foi alterado.' };
        }
        this.#cofre.zerarMemoria();
        return { ok: true, via: dados.via };
    }
}
/** Biometria como recuperação: ligar (PIN atual + credencial nova com chave pública), desligar e registrar na criação do PIN. */
export class RecuperacaoPorBiometriaConfigUseCase {
    #cofre;
    #cofreRec;
    #biometria;
    #conferirPin;
    constructor({ cofre, cofreRec, biometria, conferirPin }) { this.#cofre = cofre; this.#cofreRec = cofreRec; this.#biometria = biometria; this.#conferirPin = conferirPin; }
    /** Configurações: pede o PIN atual, cria credencial NOVA com chave pública, prova a assinatura na hora e só então liga. Lança o erro do navegador se cancelou. */
    async ligar(pin) {
        const est = this.#cofre.ler();
        if (!est?.pin || est.corrompido)
            return { ok: false, msg: 'Não há PIN ativo neste aparelho.' };
        const rp = await this.#conferirPin.executar(pin);
        if (!rp.ok)
            return { ok: false, msg: rp.msg };
        const cred = await this.#biometria.criarComChave();
        if (!(await this.#biometria.verificarAssinado(cred.id, cred)))
            return { ok: false, msg: 'A biometria não foi confirmada. Nada foi alterado.' };
        return this.registrar(cred);
    }
    /** Grava a credencial (com a chave) como a da tranca e liga a recuperação. Usado também na criação do PIN, depois de o PIN existir. */
    registrar(cred) {
        const atual = this.#cofre.ler();
        if (!atual?.pin || atual.corrompido)
            return { ok: false, msg: 'O PIN não está mais ativo. Nada foi alterado.' };
        const reg = this.#cofreRec.ler() ?? this.#cofreRec.vazio();
        try {
            this.#cofreRec.gravar({ ...(reg.corrompido ? this.#cofreRec.vazio() : reg), bioPk: { id: cred.id, alg: cred.alg, spki: cred.spki }, bioRec: true, bioFalhas: 0, bioAte: 0 });
            this.#cofre.gravar({ ...atual, bio: { id: cred.id } });
        }
        catch {
            return { ok: false, msg: 'Não foi possível gravar a alteração.' };
        }
        return { ok: true };
    }
    desligar() { const reg = this.#cofreRec.ler(); if (!reg || reg.corrompido)
        return true; try {
        this.#cofreRec.gravar({ ...reg, bioRec: false });
        return true;
    }
    catch {
        return false;
    } }
}
/** Estado da recuperação para a tela (faixas, Configurações, migração). */
export class ConsultarRecuperacaoUseCase {
    #cofre;
    #cofreRec;
    #agoraMs;
    constructor({ cofre, cofreRec, agoraMs }) { this.#cofre = cofre; this.#cofreRec = cofreRec; this.#agoraMs = agoraMs; }
    estado() {
        const est = this.#cofre.ler(), reg = this.#cofreRec.ler();
        const pinAtivo = !!(est?.pin && !est.corrompido), r = reg && !reg.corrompido ? reg : null;
        return {
            pinAtivo, temCodigo: !!r?.rec, viaBio: !!r?.rec?.viaBio, bioRecuperacao: !!(r?.bioRec && r.bioPk && est?.bio?.id === r.bioPk.id),
            ultima: r?.ultima && !r.ultima.vista ? r.ultima : null,
            precisaMigrar: pinAtivo && !r?.rec && this.#agoraMs() >= (r?.adiarAte ?? 0),
            semCodigoComPin: pinAtivo && !r?.rec
        };
    }
    /** "Lembrar depois": volta a perguntar em 7 dias (a faixa continua) */
    adiar() { const reg = this.#cofreRec.ler(); if (reg?.corrompido)
        return; try {
        this.#cofreRec.gravar({ ...(reg ?? this.#cofreRec.vazio()), adiarAte: this.#agoraMs() + ADIAMENTO_MS });
    }
    catch { /* sem espaço: pergunta de novo, sem dano */ } }
    marcarUltimaVista() { const reg = this.#cofreRec.ler(); if (!reg?.ultima || reg.corrompido)
        return; try {
        this.#cofreRec.gravar({ ...reg, ultima: { ...reg.ultima, vista: true } });
    }
    catch { /* idem */ } }
}
