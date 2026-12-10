// @ts-nocheck
import { PLAN_MAX_BYTES } from '../../../domain/importacao/limites-planilha.js';
import { MODELOS_PLANILHA } from '../../../domain/importacao/modelos-planilha.js';
import { contatosPickerParaLinhas } from '../../../domain/clientes/contatos-externos.js';
import { PLAN_MAX_LINHAS } from '../../../domain/importacao/limites-planilha.js';
const MSG_TRANCADO = 'O app está trancado. Digite o PIN primeiro.';
/** Lê o arquivo escolhido (xlsx, csv, vcf, json) e devolve as linhas. Recusa com o app trancado e arquivos acima de 10 MB. */
export class LerPlanilhaUseCase {
    #planilhas;
    #sessao;
    /** @param {{planilhas: import('../../ports/planilhas.port.js').PlanilhasPort, sessao: import('../../estado/sessao-de-bloqueio.js').SessaoDeBloqueio}} deps */
    constructor({ planilhas, sessao }) { this.#planilhas = planilhas; this.#sessao = sessao; }
    async executar(arquivo, tipo) {
        if (this.#sessao.bloqueado)
            throw new Error(MSG_TRANCADO);
        if (arquivo.size > PLAN_MAX_BYTES)
            throw new Error('Arquivo grande demais (máximo 10 MB).');
        return this.#planilhas.lerArquivo(arquivo, tipo);
    }
}
/** Planeja a importação (sem gravar): o que entra, o que já existe e os erros por linha. */
export class PlanejarImportacaoPlanilhaUseCase {
    #importacao;
    constructor({ importacao }) { this.#importacao = importacao; }
    executar(tipo, linhas) { return this.#importacao.planejar(tipo, linhas); }
    /** contatos escolhidos no seletor nativo do celular -> plano de clientes */
    executarContatos(escolhidos) { return this.#importacao.planejar('clientes', contatosPickerParaLinhas(escolhidos, PLAN_MAX_LINHAS)); }
}
/** Aplica o plano: checa a tranca e a base bloqueada, guarda a cópia automática e grava numa transação. @returns {number} quantos registros entraram */
export class AplicarImportacaoPlanilhaUseCase {
    #estado;
    #uow;
    #repositorio;
    #importacao;
    #sessao;
    constructor({ estado, uow, repositorio, importacao, sessao }) { this.#estado = estado; this.#uow = uow; this.#repositorio = repositorio; this.#importacao = importacao; this.#sessao = sessao; }
    executar(plano) {
        if (this.#sessao.bloqueado)
            throw new Error(MSG_TRANCADO);
        if (this.#estado.locked)
            throw new Error('Os dados estão bloqueados. Resolva a tela de recuperação antes.');
        if (!plano?.novos?.length)
            return 0;
        this.#repositorio.guardarCopiaAutomatica('antes-de-importar-planilha', JSON.stringify(this.#estado.db));
        let n = 0;
        this.#uow.executar(() => { n = this.#importacao.aplicar(plano); });
        return n;
    }
}
/** Baixa os modelos de planilha (Excel e CSV). */
export class BaixarModeloPlanilhaUseCase {
    #planilhas;
    #arquivos;
    #sessao;
    constructor({ planilhas, arquivos, sessao }) { this.#planilhas = planilhas; this.#arquivos = arquivos; this.#sessao = sessao; }
    /** @returns {'trancado'|'ok'} */
    excel() {
        if (this.#sessao.bloqueado)
            return 'trancado';
        this.#arquivos.baixar(this.#planilhas.gerarModeloXlsx(), 'zion-agenda-modelo.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        return 'ok';
    }
    /** @returns {{situacao: 'trancado'|'invalido'|'ok', rotulo?: string}} */
    csv(tipo) {
        if (this.#sessao.bloqueado)
            return { situacao: 'trancado' };
        if (!Object.hasOwn(MODELOS_PLANILHA, tipo))
            return { situacao: 'invalido' };
        const m = this.#planilhas.gerarModeloCsv(tipo);
        this.#arquivos.baixar(m.texto, m.arquivo, 'text/csv;charset=utf-8');
        return { situacao: 'ok', rotulo: m.rotulo };
    }
}
