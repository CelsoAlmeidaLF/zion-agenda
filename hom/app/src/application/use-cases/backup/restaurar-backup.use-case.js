// @ts-nocheck
import { MSG_OUTRA_ABA } from '../../estado/unidade-de-trabalho.js';
import { DadosInvalidos } from '../../../domain/compartilhado/erros.js';
import { ErroBackup } from '../../../domain/seguranca/erro-backup.js';
import { EVENTOS } from '../../eventos/nomes-eventos.js';
import { EventoDeDominio } from '../../eventos/evento-de-dominio.js';
/**
 * Restaurar backup (S-04/B-04): valida o backup INTEIRO, guarda cópia da base atual, só então troca; reverte se a tela não renderizar.
 * As confirmações e o redesenho são da tela, injetados em `ganchos`.
 */
export class RestaurarBackupUseCase {
    #estado;
    #uow;
    #repositorio;
    #validador;
    #sessao;
    #bus;
    #relogio;
    /** @param {{estado: object, uow: object, repositorio: object, validador: import('../../../domain/estado/validador-estado.js').ValidadorDeEstado, sessao: import('../../estado/sessao-de-bloqueio.js').SessaoDeBloqueio, bus: object, relogio: object}} deps */
    constructor({ estado, uow, repositorio, validador, sessao, bus, relogio }) {
        this.#estado = estado;
        this.#uow = uow;
        this.#repositorio = repositorio;
        this.#validador = validador;
        this.#sessao = sessao;
        this.#bus = bus;
        this.#relogio = relogio;
    }
    /** primeiras recusas, antes de ler o arquivo ou pedir a senha: app trancado e arquivo grande demais */
    verificarArquivo(tamanho = 0) {
        if (this.#sessao.bloqueado)
            throw new Error('O app está trancado. Digite o PIN primeiro.');
        if (tamanho > 20e6)
            throw new Error('Arquivo grande demais para ser um backup do ZION Agenda.');
    }
    /** @returns {{novo: object, resumo: string}} lança Error com a mensagem para o usuário se o app está trancado, o arquivo é grande demais ou o backup é inválido */
    preparar(texto, tamanho = 0) {
        this.verificarArquivo(tamanho);
        let novo;
        try {
            novo = this.#validador.validar(JSON.parse(texto));
        }
        catch (er) {
            throw new Error(er instanceof ErroBackup ? er.message : er instanceof DadosInvalidos ? `Backup recusado: ${er.message}. Nada foi alterado.` : 'Arquivo de backup inválido. Nada foi alterado.');
        }
        return { novo, resumo: `${novo.clientes.length} clientes, ${novo.agendamentos.length} agendamentos, ${novo.fechamentos.length} fechamentos` };
    }
    /**
     * @param {object} novo o estado validado por `preparar`
     * @param {{confirmarBaixarCopia: () => Promise<boolean>, exportarAgora: () => Promise<boolean>, aoTrocar: () => void, aoReverter: () => void}} ganchos
     *   confirmarBaixarCopia/exportarAgora: sem espaço para a cópia automática; aoTrocar: redesenha (se lançar, reverte); aoReverter: redesenha a base anterior
     * @returns {Promise<boolean>} false se o usuário desistiu (nada foi alterado)
     */
    async executar(novo, ganchos) {
        const e = this.#estado, dbAntes = e.db, lockAntes = e.locked, repo = this.#repositorio;
        if (!lockAntes && !repo.guardarCopiaAutomatica('antes-de-restaurar', JSON.stringify(e.db))) {
            if (!(await ganchos.confirmarBaixarCopia()))
                return false;
            if (!(await ganchos.exportarAgora()))
                return false; // com backup com senha, cancelar o diálogo cancela a importação
        }
        const reverter = () => {
            e.db = dbAntes;
            e.locked = lockAntes;
            try {
                if (lockAntes && lockAntes.raw != null) {
                    repo.gravarBruto(lockAntes.raw);
                    e.revCarregada = repo.revisaoDe(lockAntes.raw);
                }
                else if (!lockAntes) {
                    e.revCarregada = repo.revisaoDe(repo.lerBrutoAtual());
                    const r = repo.gravar(dbAntes, e.revCarregada);
                    if (r.status === 'ok')
                        e.revCarregada = r.rev;
                }
            }
            catch { /* o backup automático e o resgate continuam guardados */ }
        };
        e.db = novo;
        e.locked = null;
        if (!this.#uow.salvar()) {
            if (e.conflitoAba)
                throw new Error(MSG_OUTRA_ABA); // os dados já foram recarregados da outra aba: nada a reverter
            reverter();
            throw new Error('Não foi possível salvar o backup no aparelho. A base anterior foi mantida.');
        }
        try {
            ganchos.aoTrocar();
        }
        catch (er) {
            console.error(er);
            reverter();
            ganchos.aoReverter();
            throw new Error('O backup não pôde ser exibido. A base anterior foi restaurada.');
        }
        this.#bus.emit(new EventoDeDominio(EVENTOS.ESTADO_SUBSTITUIDO, { origem: 'restauracao' }, this.#relogio.agoraIso()));
        return true;
    }
}
