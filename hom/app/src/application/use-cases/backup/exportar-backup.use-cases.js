// @ts-nocheck
import { EVENTOS } from '../../eventos/nomes-eventos.js';
import { EventoDeDominio } from '../../eventos/evento-de-dominio.js';
/** Monta o texto e o nome do backup (a entrega, com ou sem senha, é da tela). Com a base bloqueada, o conteúdo é o texto original guardado. */
export class ExportarBackupUseCase {
    #estado;
    #relogio;
    /** @param {{estado: import('../../estado/estado-da-aplicacao.js').EstadoDaAplicacao, relogio: import('../../../domain/compartilhado/relogio.js').Relogio}} deps */
    constructor({ estado, relogio }) { this.#estado = estado; this.#relogio = relogio; }
    /** @returns {{texto: string, nome: string}|null} null se a base está bloqueada e não há texto original */
    executar() {
        const e = this.#estado, hoje = this.#relogio.hoje();
        if (e.locked)
            return e.locked.raw != null ? { texto: e.locked.raw, nome: `zion-agenda-dados-originais-${hoje}.json` } : null;
        return { texto: JSON.stringify(e.db, null, 2), nome: `zion-agenda-backup-${hoje}.json` };
    }
}
/** Texto do backup dos dados originais ilegíveis (tela de recuperação, "Exportar dados originais"). */
export class ExportarDadosOriginaisUseCase {
    #estado;
    #relogio;
    constructor({ estado, relogio }) { this.#estado = estado; this.#relogio = relogio; }
    /** @returns {{texto: string, nome: string}|null} */
    executar() { const l = this.#estado.locked; return l?.raw != null ? { texto: l.raw, nome: `zion-agenda-dados-originais-${this.#relogio.hoje()}.json` } : null; }
}
/** Cópia automática guardada antes de operações destrutivas (restaurar, demo, apagar, importar). */
export class ExportarCopiaAutomaticaUseCase {
    #repositorio;
    constructor({ repositorio }) { this.#repositorio = repositorio; }
    /** @returns {{texto: string, nome: string}|null} null se não há cópia ou ela está ilegível */
    executar() {
        try {
            const b = this.#repositorio.lerCopiaAutomatica();
            return { texto: typeof b.dados === 'string' ? b.dados : JSON.stringify(b.dados), nome: `zion-agenda-copia-automatica-${String(b.em).slice(0, 10)}.json` };
        }
        catch {
            return null;
        }
    }
}
/** Registra que o backup foi entregue: some o lembrete e "Último backup" passa a ser agora. */
export class RegistrarBackupExportadoUseCase {
    #estado;
    #repositorio;
    #bus;
    #relogio;
    constructor({ estado, repositorio, bus, relogio }) { this.#estado = estado; this.#repositorio = repositorio; this.#bus = bus; this.#relogio = relogio; }
    executar({ comSenha = false } = {}) {
        this.#repositorio.gravarMeta({ lastBackup: this.#relogio.agoraIso() });
        this.#estado.lembreteAdiado = true;
        this.#bus.emit(new EventoDeDominio(EVENTOS.BACKUP_EXPORTADO, { comSenha }, this.#relogio.agoraIso()));
    }
}
