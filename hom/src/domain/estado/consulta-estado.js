// @ts-nocheck
/** Leituras simples sobre o estado (o objeto db do esquema v5). Lê `estado.db` a cada chamada, nunca guarda a referência. */
export class ConsultaEstado {
    #estado;
    /** @param {{db: object}} estado provedor do estado (EstadoDaAplicacao) */
    constructor(estado) { this.#estado = estado; }
    /** registro de uma coleção pelo id (legado: byId) */
    porId(colecao, id) { return this.#estado.db[colecao].find((x) => x.id === id); }
    /** nome do cliente de um agendamento ou fechamento (legado: nomeDe) */
    nomeDoCliente(x) { return this.porId('clientes', x.clienteId)?.nome ?? ''; }
    /** quem usa o app: o nome da pessoa, senão o do estabelecimento, senão "ZION" (RN-57; legado: autor) */
    autor() { const c = this.#estado.db.config; return c.usuario || c.estabelecimento || 'ZION'; }
    /** Primeiro acesso guiado: só roda em base zerada sem usuário identificado, sem PIN ativo e sem onboarding concluído. */
    precisaPrimeiroAcesso(meta = {}, segAtiva = false) {
        if (meta?.onboardingFeito || segAtiva)
            return false;
        const db = this.#estado.db;
        if (db.config?.usuario)
            return false;
        if (db.clientes.length || db.agendamentos.length || db.movimentos.length)
            return false;
        return true;
    }
}
