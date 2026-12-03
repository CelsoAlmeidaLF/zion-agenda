// Data civil como texto "AAAA-MM-DD" (a que fica gravada). Sem fuso: tudo em hora local, como na 0.8.0.
import { pad } from './hora.js';

export class DataISO {
  static RE = /^\d{4}-\d{2}-\d{2}$/;

  /** true só para uma data que existe no calendário (31/02 não passa). legado: isDate */
  static ehValida(s) {
    if (typeof s !== 'string' || !DataISO.RE.test(s)) return false;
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
}
