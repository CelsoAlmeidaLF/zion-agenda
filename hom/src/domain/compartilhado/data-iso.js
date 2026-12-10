// @ts-nocheck
// Data civil como texto "AAAA-MM-DD" (a que fica gravada). Sem fuso: tudo em hora local, como na 0.8.0.
import { pad } from './hora.js';
export class DataISO {
    static RE = /^\d{4}-\d{2}-\d{2}$/;
    /** true só para uma data que existe no calendário (31/02 não passa). legado: isDate */
    static ehValida(s) {
        if (typeof s !== 'string' || !DataISO.RE.test(s))
            return false;
        const [y, m, d] = s.split('-').map(Number), o = new Date(y, m - 1, d);
        return o.getFullYear() === y && o.getMonth() === m - 1 && o.getDate() === d;
    }
    /** Date -> "AAAA-MM-DD" (legado: iso) */
    static deDate(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
    /** "AAAA-MM-DD" -> Date à meia-noite local (legado: dateObj) */
    static paraDate(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
    /** Soma (ou subtrai) dias corridos; o `new Date(y, m, d + n)` cuida de virada de mês, ano bissexto e horário de verão. */
    static somarDias(s, n) { const [y, m, d] = s.split('-').map(Number); return DataISO.deDate(new Date(y, m - 1, d + n)); }
    /** Dia da semana, 0 = domingo ... 6 = sábado (Date.getDay). */
    static diaDaSemana(s) { return DataISO.paraDate(s).getDay(); }
    /** A própria data se válida; senão `hoje` (legado: cleanDate, que lia o relógio; agora recebe o hoje). */
    static limpar(s, hoje) { return DataISO.ehValida(s) ? s : hoje; }
    /** Máscara de aniversário enquanto digita: "dd/mm" ou "dd/mm/aaaa". */
    static mascararAniversario(raw) {
        const d = String(raw ?? '').replace(/\D/g, '').slice(0, 8);
        if (d.length <= 2)
            return d;
        if (d.length <= 4)
            return `${d.slice(0, 2)}/${d.slice(2)}`;
        return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
    }
    /** Valida aniversário no formato "dd/mm" (aceita 29/02) ou "dd/mm/aaaa" (calendário real). */
    static ehAniversarioValido(s) {
        if (typeof s !== 'string')
            return false;
        let m = /^(\d{2})\/(\d{2})$/.exec(s);
        if (m)
            return DataISO.ehValida(`2024-${m[2]}-${m[1]}`);
        m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
        if (!m)
            return false;
        const ano = Number(m[3]);
        return ano >= 1900 && ano <= 2100 && DataISO.ehValida(`${m[3]}-${m[2]}-${m[1]}`);
    }
    /** Normaliza entrada de aniversário (vazio, dd/mm, dd/mm/aaaa ou AAAA-MM-DD). Devolve '' se vazio ou null se inválido. */
    static normalizarAniversario(raw) {
        const s = String(raw ?? '').trim();
        if (!s)
            return '';
        const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
        const fmt = iso ? `${iso[3]}/${iso[2]}/${iso[1]}` : s;
        return DataISO.ehAniversarioValido(fmt) ? fmt : null;
    }
}
