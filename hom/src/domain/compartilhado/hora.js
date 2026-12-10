// @ts-nocheck
// Hora do dia em minutos desde 00:00 e em texto "HH:MM".
/** Completa com zero à esquerda até 2 dígitos. */
export const pad = (n) => String(n).padStart(2, '0');
export class Hora {
    /** "HH:MM" válido (00:00 a 23:59). */
    static RE = /^([01]\d|2[0-3]):[0-5]\d$/;
    /** minutos desde 00:00 -> "HH:MM" (legado: hhmm) */
    static formatar(minutos) { return `${pad(Math.floor(minutos / 60))}:${pad(minutos % 60)}`; }
    /** "HH:MM" -> minutos desde 00:00 (legado: toMin) */
    static paraMinutos(texto) { const [h, m] = texto.split(':').map(Number); return h * 60 + m; }
    static ehValida(texto) { return typeof texto === 'string' && Hora.RE.test(texto); }
}
