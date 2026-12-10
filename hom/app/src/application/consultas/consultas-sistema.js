// @ts-nocheck
import { lembreteDeBackupVencido } from '../../domain/backup/lembrete-de-backup.js';
/** Leituras do sistema para as telas: meta do backup, lembrete, cópia automática, primeiro acesso e estado da tranca (cofre do PIN). */
export class ConsultasSistema {
    #estado;
    #repositorio;
    #cofre;
    #consulta;
    #relogio;
    /** @param {{estado: object, repositorio: object, cofre: object, consulta: import('../../domain/estado/consulta-estado.js').ConsultaEstado, relogio: object}} deps */
    constructor({ estado, repositorio, cofre, consulta, relogio }) { this.#estado = estado; this.#repositorio = repositorio; this.#cofre = cofre; this.#consulta = consulta; this.#relogio = relogio; }
    lerMeta() { return this.#repositorio.lerMeta(); }
    temCopiaAutomatica() { return this.#repositorio.temCopiaAutomatica(); }
    /** N-03: lembrete discreto se o último backup tem mais de N dias (N = config.lembreteBackupDias; 0 desliga) ou, sem nenhum, desde o primeiro uso com dados */
    lembreteBackup() {
        const e = this.#estado;
        if (e.locked || e.lembreteAdiado || !e.db.config.lembreteBackupDias)
            return false;
        if (!(e.db.clientes.length || e.db.agendamentos.length || e.db.movimentos.length))
            return false;
        const m = this.lerMeta();
        return lembreteDeBackupVencido({ ultimoBackup: m.lastBackup, desde: m.since, hoje: this.#relogio.hoje(), dias: e.db.config.lembreteBackupDias });
    }
    /** estado do cofre do bloqueio (PIN, biometria, minutos, backup com senha); null se nunca houve */
    estadoDoCofre() { return this.#cofre.ler(); }
    novoEstadoDoCofre() { return this.#cofre.novo(); }
    segurancaAtiva() { const e = this.#cofre.ler(); return !!(e && (e.pin || e.corrompido)); }
    senhaBackupLigada() { return this.#cofre.ler()?.backupSenha === true; }
    precisaPrimeiroAcesso() { return this.#consulta.precisaPrimeiroAcesso(this.lerMeta(), this.segurancaAtiva()); }
}
