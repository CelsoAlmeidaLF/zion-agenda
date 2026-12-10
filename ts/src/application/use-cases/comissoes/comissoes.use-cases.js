// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
import { EVENTOS } from '../../eventos/nomes-eventos.js';
export class PagarComissoesUseCase extends CasoDeUsoBase {
    #comissoes;
    constructor({ comissoes, ...base }) { super(base); this.#comissoes = comissoes; }
    executar(profId, forma, valor, obs) { const r = this.transacao(() => this.#comissoes.pagar(profId, forma, valor, obs)); this.emitir(EVENTOS.COMISSAO_PAGA, { profId }); return r; }
}
export class SalvarRegraComissaoUseCase extends CasoDeUsoBase {
    #comissoes;
    constructor({ comissoes, ...base }) { super(base); this.#comissoes = comissoes; }
    executar(dados, id = null) { return this.transacao(() => this.#comissoes.salvarRegra(dados, id)); }
}
export class RemoverRegraComissaoUseCase extends CasoDeUsoBase {
    #comissoes;
    constructor({ comissoes, ...base }) { super(base); this.#comissoes = comissoes; }
    executar(id) { return this.transacao(() => this.#comissoes.removerRegra(id)); }
}
