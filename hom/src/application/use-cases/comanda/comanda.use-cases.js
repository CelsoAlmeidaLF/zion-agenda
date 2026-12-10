// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
import { EVENTOS } from '../../eventos/nomes-eventos.js';
export class FecharComandaUseCase extends CasoDeUsoBase {
    #fechamentos;
    constructor({ fechamentos, ...base }) { super(base); this.#fechamentos = fechamentos; }
    /** @param {{clienteId: string, data: string, desconto?: number, forma?: string, pagarAgora?: boolean}} entrada */
    executar(entrada) {
        const f = this.transacao(() => this.#fechamentos.fechar(entrada));
        this.emitir(EVENTOS.FECHAMENTO_REALIZADO, { id: f.id, numero: f.numero, status: f.status });
        return f;
    }
}
export class ReceberPendenteUseCase extends CasoDeUsoBase {
    #fechamentos;
    constructor({ fechamentos, ...base }) { super(base); this.#fechamentos = fechamentos; }
    executar(fechamentoId, forma) { const r = this.transacao(() => this.#fechamentos.receberPendente(fechamentoId, forma)); this.emitir(EVENTOS.FECHAMENTO_QUITADO, { id: fechamentoId }); return r; }
}
/** Valida tudo e devolve o plano do estorno, sem gravar (a tela mostra a conferência antes da confirmação final). */
export class PlanejarEstornoUseCase {
    #estornos;
    constructor({ estornos }) { this.#estornos = estornos; }
    executar(fechamentoId, dados) { return this.#estornos.planejar(fechamentoId, dados); }
}
export class EstornarFechamentoUseCase extends CasoDeUsoBase {
    #estornos;
    constructor({ estornos, ...base }) { super(base); this.#estornos = estornos; }
    executar(fechamentoId, dados, opcoes) { const r = this.transacao(() => this.#estornos.estornar(fechamentoId, dados, opcoes)); this.emitir(EVENTOS.ESTORNO_REGISTRADO, { fechamentoId }); return r; }
}
