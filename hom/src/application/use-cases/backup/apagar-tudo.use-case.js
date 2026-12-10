// @ts-nocheck
import { MSG_OUTRA_ABA } from '../../estado/unidade-de-trabalho.js';
import { estadoVazio } from '../../../domain/estado/estado-inicial.js';
import { EVENTOS } from '../../eventos/nomes-eventos.js';
import { EventoDeDominio } from '../../eventos/evento-de-dominio.js';
/** Apagar todos os dados do aparelho: exige backup (exportado agora ou declarado, conferido pela tela) e guarda a cópia automática antes. */
export class ApagarTudoUseCase {
    #estado;
    #uow;
    #repositorio;
    #sessao;
    #bus;
    #relogio;
    constructor({ estado, uow, repositorio, sessao, bus, relogio }) { this.#estado = estado; this.#uow = uow; this.#repositorio = repositorio; this.#sessao = sessao; this.#bus = bus; this.#relogio = relogio; }
    /** @param {{exportado?: boolean}} [entrada] lança Error com a mensagem para o usuário (com `falhaGravacao` se a gravação falhou) */
    executar({ exportado = false } = {}) {
        const e = this.#estado;
        if (this.#sessao.bloqueado)
            throw new Error('O app está trancado. Digite o PIN primeiro.'); // defesa em profundidade: tela trancada não executa ações
        if (e.locked)
            throw new Error('Os dados estão bloqueados. Resolva a tela de recuperação antes.');
        if (!this.#repositorio.guardarCopiaAutomatica('antes-de-apagar-tudo', JSON.stringify(e.db)) && !exportado)
            throw new Error('Sem espaço para a cópia automática. Exporte um backup antes de apagar.');
        const antes = e.db;
        e.db = estadoVazio();
        if (!this.#uow.salvar()) {
            if (!e.conflitoAba)
                e.db = antes;
            throw Object.assign(new Error(e.conflitoAba ? MSG_OUTRA_ABA : 'Não foi possível apagar os dados. Nada foi alterado.'), { falhaGravacao: true });
        }
        this.#repositorio.gravarMeta({ since: this.#relogio.hoje(), lastBackup: undefined });
        e.lembreteAdiado = false;
        this.#bus.emit(new EventoDeDominio(EVENTOS.ESTADO_SUBSTITUIDO, { origem: 'apagar-tudo' }, this.#relogio.agoraIso()));
    }
}
