// @ts-nocheck
/** Leituras do caixa, das comissões e dos estornos para as telas. Não mudam o estado. */
export class ConsultasFinanceiro {
    #caixa;
    #comissoes;
    #estornos;
    #fechamentos;
    /** @param {{caixa: object, comissoes: object, estornos: object, fechamentos: object}} deps */
    constructor({ caixa, comissoes, estornos, fechamentos }) { this.#caixa = caixa; this.#comissoes = comissoes; this.#estornos = estornos; this.#fechamentos = fechamentos; }
    resumoCaixa(data) { return this.#caixa.resumo(data); }
    periodoComissao(data, tipo) { return this.#comissoes.periodo(data, tipo); }
    comissaoDoPeriodo(profId, periodo) { return this.#comissoes.doPeriodo(profId, periodo); }
    estornadoC(fechamento) { return this.#estornos.estornadoC(fechamento); }
    saldoEstornavel(fechamento) { return this.#estornos.saldoEstornavel(fechamento); }
    comissaoEstorno(fechamento, valorC) { return this.#estornos.comissaoEstorno(fechamento, valorC); }
}
