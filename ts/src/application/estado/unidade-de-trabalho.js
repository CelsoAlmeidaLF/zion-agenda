// @ts-nocheck
import { EVENTOS } from '../eventos/nomes-eventos.js';
import { EventoDeDominio } from '../eventos/evento-de-dominio.js';
import { estadoVazio, SCHEMA } from '../../domain/estado/estado-inicial.js';
export const MSG_OUTRA_ABA = 'Os dados foram alterados em outra aba. A tela foi atualizada; refaça a operação.';
const MSG_FALHA = 'Não foi possível salvar no aparelho. A alteração NÃO foi feita.';
export const MSG_ATUALIZADO_OUTRA_ABA = 'Dados atualizados: outra aba fez uma alteração.';
/**
 * Carrega, grava e desfaz o estado. Reúne o que na 0.8.0 eram load(), save(), tx() e recarregarDeOutraAba().
 * Avisa a tela por eventos (antes chamava renderAlertas() e toast() direto).
 */
export class UnidadeDeTrabalho {
    #estado;
    #repo;
    #bus;
    #relogio;
    #validador;
    /** @param {{estado: import('./estado-da-aplicacao.js').EstadoDaAplicacao, repositorio: import('../ports/repositorio-estado.port.js').RepositorioEstadoPort, bus: import('../eventos/event-bus.js').EventBus, relogio: import('../../domain/compartilhado/relogio.js').Relogio, validador: import('../../domain/estado/validador-estado.js').ValidadorDeEstado}} deps */
    constructor({ estado, repositorio, bus, relogio, validador }) { this.#estado = estado; this.#repo = repositorio; this.#bus = bus; this.#relogio = relogio; this.#validador = validador; }
    /** B-03: leitura falhou. NUNCA semeia exemplo: preserva o texto bruto, zera a memória e bloqueia gravações. */
    bloquear(motivo, raw, erro) {
        const e = this.#estado;
        e.revCarregada = raw !== null ? this.#repo.revisaoDe(raw) : 0;
        e.db = estadoVazio();
        e.locked = { motivo, raw, erro: erro ? erro.message : '', resgate: raw !== null ? this.#repo.guardarResgate(raw) : null };
    }
    /** B-03: NUNCA semeia dados de exemplo ao falhar a leitura. A ordem das gravações é a da 0.8.0 (cópia antes de migrar; chave antiga só sai depois do primeiro save bom). */
    carregar() {
        const e = this.#estado, repo = this.#repo;
        let lido;
        try {
            lido = repo.lerBruto();
        }
        catch {
            this.bloquear('storage', null);
            return;
        }
        const { raw, chave } = lido;
        if (raw === null) {
            e.db = estadoVazio();
            e.revCarregada = 0;
            return;
        } // primeira abertura: base vazia
        let bruto;
        try {
            bruto = JSON.parse(raw);
            e.db = this.#validador.validar(bruto);
        }
        catch (er) {
            this.bloquear('dados', raw, er);
            return;
        }
        e.revCarregada = chave === 'atual' ? repo.revisaoDe(raw) : 0;
        // Antes de migrar o esquema (v1/v2 -> v3...) guarda o texto original na cópia automática (uma vez: não repete se a cópia já é esta)
        if (chave === 'atual' && bruto.v < SCHEMA) {
            const jaTem = repo.lerCopiaAutomatica()?.dados === raw;
            if (!jaTem)
                repo.guardarCopiaAutomatica(`migracao-esquema-v${bruto.v}`, raw);
        }
        if (chave === 'antiga') { // T-04: ler, gravar na nova, conferir; só então remover a antiga (no próximo save bem-sucedido)
            e.oldPendente = true;
            if (this.salvar())
                repo.guardarCopiaAutomatica('migracao-chave-antiga', raw);
        }
    }
    /** Grava. Devolve boolean e avisa a tela por evento. */
    salvar() {
        const e = this.#estado;
        e.conflitoAba = false;
        if (e.locked) {
            e.saveFailed = true;
            this.#emitir(EVENTOS.ESTADO_GRAVACAO_FALHOU);
            return false;
        }
        let r;
        try {
            r = this.#repo.gravar(e.db, e.revCarregada);
        }
        catch {
            e.saveFailed = true;
            this.#emitir(EVENTOS.ESTADO_GRAVACAO_FALHOU);
            return false;
        }
        if (r.status === 'conflito-aba') {
            e.conflitoAba = true;
            this.#recarregar();
            e.saveFailed = false;
            this.#emitir(EVENTOS.ESTADO_ALTERADO_EM_OUTRA_ABA, { mensagem: MSG_OUTRA_ABA });
            return false;
        }
        e.revCarregada = r.rev;
        e.saveFailed = false;
        if (e.oldPendente && this.#repo.removerChaveAntiga())
            e.oldPendente = false;
        this.#emitir(EVENTOS.ESTADO_GRAVADO);
        return true;
    }
    /** Mutação atômica (B-06, B-07): se a regra lançar erro ou a gravação falhar, a memória volta ao estado anterior. */
    executar(fn) {
        const e = this.#estado, antes = JSON.stringify(e.db);
        let r;
        try {
            r = fn();
        }
        catch (er) {
            e.db = JSON.parse(antes);
            throw er;
        }
        if (!this.salvar()) {
            if (e.conflitoAba)
                throw Object.assign(new Error(MSG_OUTRA_ABA), { falhaGravacao: true }); // db já é o recarregado da outra aba: não desfazer por cima
            e.db = JSON.parse(antes);
            throw Object.assign(new Error(MSG_FALHA), { falhaGravacao: true });
        }
        return r;
    }
    /** Outra aba gravou: recarrega os dados e avisa a tela. */
    recarregarDeOutraAba(mensagem = MSG_ATUALIZADO_OUTRA_ABA) {
        this.#recarregar();
        this.#emitir(EVENTOS.ESTADO_ALTERADO_EM_OUTRA_ABA, { mensagem });
    }
    /** Evento `storage` da chave de dados, vindo do adaptador. */
    aoGravarOutraAba(novoValor) {
        const e = this.#estado;
        if (novoValor === null || e.locked)
            return;
        if (this.#repo.revisaoDe(novoValor) === e.revCarregada)
            return;
        this.recarregarDeOutraAba();
    }
    #recarregar() { const e = this.#estado; e.locked = null; e.oldPendente = false; this.carregar(); }
    #emitir(nome, dados) { this.#bus.emit(new EventoDeDominio(nome, dados, this.#relogio.agoraIso())); }
}
