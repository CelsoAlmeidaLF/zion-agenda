// @ts-nocheck
import { CasoDeUsoBase } from '../caso-de-uso.js';
export class SalvarProfissionalUseCase extends CasoDeUsoBase {
    #equipe;
    constructor({ equipe, ...base }) { super(base); this.#equipe = equipe; }
    /** valida os campos do formulário; devolve os dados prontos (sem os do contato) */
    validar(campos, idAtual = null) { return this.#equipe.validarProfissional(campos, idAtual); }
    validarContato(contato) { return this.#equipe.validarContato(contato); }
    /** profissional e vínculos com os serviços na mesma gravação */
    executar(dados, id, servicosMarcados) { return this.transacao(() => this.#equipe.salvarProfissional(dados, id, servicosMarcados)); }
}
export class InativarProfissionalUseCase extends CasoDeUsoBase {
    #equipe;
    constructor({ equipe, ...base }) { super(base); this.#equipe = equipe; }
    executar(id) { return this.transacao(() => this.#equipe.inativarProfissional(id)); }
}
export class ReativarProfissionalUseCase extends CasoDeUsoBase {
    #equipe;
    constructor({ equipe, ...base }) { super(base); this.#equipe = equipe; }
    executar(id) { return this.transacao(() => this.#equipe.reativarProfissional(id)); }
}
