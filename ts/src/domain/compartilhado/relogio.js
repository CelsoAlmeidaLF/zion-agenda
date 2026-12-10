// @ts-nocheck
import { ErroNaoImplementado } from './erros.js';
/**
 * Relógio do domínio (interface). O domínio nunca lê o relógio do sistema: recebe um Relogio.
 * A implementação real fica em infrastructure/navegador/relogio-sistema.adapter.js; os testes usam um relógio fixo.
 */
export class Relogio {
    /** @returns {string} hoje, "AAAA-MM-DD" (legado: today) */
    hoje() { throw new ErroNaoImplementado('Relogio.hoje'); }
    /** @returns {number} minutos desde 00:00 de agora (legado: nowMin) */
    agoraMin() { throw new ErroNaoImplementado('Relogio.agoraMin'); }
    /** @returns {string} agora, "HH:MM" (legado: nowHHMM) */
    agoraHHMM() { throw new ErroNaoImplementado('Relogio.agoraHHMM'); }
    /** @returns {string} agora em ISO-8601 UTC (new Date().toISOString()) */
    agoraIso() { throw new ErroNaoImplementado('Relogio.agoraIso'); }
    /** @returns {number} agora em milissegundos desde 1970 (Date.now()) */
    agoraMs() { throw new ErroNaoImplementado('Relogio.agoraMs'); }
}
