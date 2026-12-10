// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): shell/formatadores. Veja docs/arquitetura sobre o contexto da UI.
import { formaValida, FORMAS } from '../../domain/catalogos.js';
import { addDays, dateObj, dayLabel, registrar, today } from '../contexto.js';
/* ===== Etapa 10 da SPEC-001: backup, restauração, importação, base vazia, demonstração e apagar tudo são casos de uso em src/application ===== */
/* ===== Etapa 9 da SPEC-001: importação de planilhas (CSV, ZIP, XLSX) em src/infrastructure/planilhas; regras em src/domain/importacao ===== */
/* ---------- utils ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Dinheiro: todo cálculo é feito em CENTAVOS INTEIROS (sem somar float); o armazenamento segue em reais com 2 casas.
const hex = c => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888');
const MES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
const DIA = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
function dayLabel__impl(s, withYear = false) {
    const d = dateObj(s), t = today();
    const base = `${d.getDate()} ${MES[d.getMonth()]}` + (withYear ? ` ${d.getFullYear()}` : '');
    if (s === t)
        return { strong: 'Hoje', rest: base };
    if (s === addDays(t, 1))
        return { strong: 'Amanhã', rest: base };
    if (s === addDays(t, -1))
        return { strong: 'Ontem', rest: base };
    return { strong: DIA[d.getDay()], rest: base };
}
const dayText = (s, y) => { const l = dayLabel(s, y); return `${l.strong}, ${l.rest}`; };
const formaNome = k => esc(formaValida(k) ? FORMAS[k].nome : '');
registrar({ $, esc, hex, MES, DIA, dayLabel: dayLabel__impl, dayText, formaNome });
