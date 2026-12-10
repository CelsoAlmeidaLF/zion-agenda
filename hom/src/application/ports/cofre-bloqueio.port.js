// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/**
 * Porta do cofre do bloqueio: o estado do PIN (verificador, tentativas, espera, biometria, opção de backup com senha) por aparelho.
 * Fica FORA do estado v5 e do backup (RN-41). O estado lido tem a forma {v:1, pin, bio, minutos, backupSenha, falhas, ate, corrompido?}.
 */
export class CofreBloqueioPort {
    /** @returns {object|null} null se nunca houve bloqueio neste aparelho; {corrompido:true} se ilegível (fail-closed) */
    ler() { throw new ErroNaoImplementado('CofreBloqueioPort.ler'); }
    /** grava o estado; lança se não couber */
    gravar(est) { throw new ErroNaoImplementado('CofreBloqueioPort.gravar'); }
    novo() { throw new ErroNaoImplementado('CofreBloqueioPort.novo'); }
    /** grava a falha; se o armazenamento recusar, guarda em memória para que o limite de tentativas não possa ser contornado */
    gravarFalha(est) { throw new ErroNaoImplementado('CofreBloqueioPort.gravarFalha'); }
    /** zera falhas e espera depois de um acerto (PIN ou biometria) */
    registrarAcerto(est) { throw new ErroNaoImplementado('CofreBloqueioPort.registrarAcerto'); }
    /** esquece o fallback em memória (Esqueci o PIN) */
    zerarMemoria() { throw new ErroNaoImplementado('CofreBloqueioPort.zerarMemoria'); }
}
