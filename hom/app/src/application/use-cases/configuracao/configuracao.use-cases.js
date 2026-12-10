// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
export class SalvarIdentificacaoUseCase extends CasoDeUsoBase {
    #configuracao;
    constructor({ configuracao, ...base }) { super(base); this.#configuracao = configuracao; }
    /** preserva horário e período de comissão */
    executar(dados) { return this.transacao(() => this.#configuracao.salvarIdentificacao(dados)); }
}
/** Passo 1 do primeiro acesso: nome do estúdio e de quem usa (regras próprias, mais simples que a edição em Configurações). */
export class IdentificarUsuarioUseCase extends CasoDeUsoBase {
    #configuracao;
    constructor({ configuracao, ...base }) { super(base); this.#configuracao = configuracao; }
    executar(dados) { return this.transacao(() => this.#configuracao.identificarPrimeiroAcesso(dados)); }
}
export class SalvarHorarioUseCase extends CasoDeUsoBase {
    #configuracao;
    #agenda;
    constructor({ configuracao, agenda, ...base }) { super(base); this.#configuracao = configuracao; this.#agenda = agenda; }
    /** @returns {number} quantos atendimentos futuros ficam fora do novo horário (continuam na agenda) */
    executar(horario) { this.transacao(() => this.#configuracao.salvarHorario(horario)); return this.#agenda.contarFuturosForaDoHorario(); }
}
export class SalvarPeriodoComissaoUseCase extends CasoDeUsoBase {
    #configuracao;
    constructor({ configuracao, ...base }) { super(base); this.#configuracao = configuracao; }
    executar(tipo) { return this.transacao(() => this.#configuracao.salvarPeriodoComissao(tipo)); }
}
export class SalvarLembreteBackupUseCase extends CasoDeUsoBase {
    #configuracao;
    constructor({ configuracao, ...base }) { super(base); this.#configuracao = configuracao; }
    executar(dias) { return this.transacao(() => this.#configuracao.salvarLembreteBackup(dias)); }
}
