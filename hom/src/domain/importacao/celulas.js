// @ts-nocheck
import { normalizarTexto as normTxt } from '../compartilhado/texto.js';
/* Células de planilha: booleanos, folgas e colunas por apelido. Movido do legado sem alteração. */
export function parseBoolPlan(v, padrao = true) {
    const s = normTxt(v);
    if (!s)
        return padrao;
    if (['sim', 's', 'true', '1', 'yes', 'y', 'ativo'].includes(s))
        return true;
    if (['nao', 'n', 'false', '0', 'no', 'inativo'].includes(s))
        return false;
    return null;
}
export const DIA_MAPA = { 0: 0, dom: 0, domingo: 0, 1: 1, seg: 1, segunda: 1, 'segunda-feira': 1, 2: 2, ter: 2, terca: 2, 'terca-feira': 2, 3: 3, qua: 3, quarta: 3, 'quarta-feira': 3, 4: 4, qui: 4, quinta: 4, 'quinta-feira': 4, 5: 5, sex: 5, sexta: 5, 'sexta-feira': 5, 6: 6, sab: 6, sabado: 6 };
export function parseFolgasPlan(v) {
    const s = String(v ?? '').trim();
    if (!s)
        return [];
    const out = [];
    for (const p of s.split(/[,|;]+/).map(x => normTxt(x)).filter(Boolean)) {
        if (!Object.hasOwn(DIA_MAPA, p))
            return null;
        out.push(DIA_MAPA[p]);
    }
    return [...new Set(out)].sort();
}
export function colIdx(cab, ...aliases) {
    for (const a of aliases) {
        const i = cab.indexOf(a);
        if (i >= 0)
            return i;
    }
    return -1;
}
