// @ts-nocheck
// Validadores de campo do esquema v5 (S-02, S-04): cada um recebe o valor e devolve true/false.
import { DadosInvalidos } from '../compartilhado/erros.js';
import { DataISO } from '../compartilhado/data-iso.js';
import { Hora } from '../compartilhado/hora.js';
import { Percentual } from '../compartilhado/percentual.js';
import { FORMAS } from '../catalogos.js';
export const ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
export const COR_RE = /^#[0-9a-fA-F]{6}$/;
export const CHAVES_PROIBIDAS = new Set(['__proto__', 'constructor', 'prototype']);
export const invalido = (msg) => { throw new DadosInvalidos(msg); };
export const V = {
    id: v => typeof v === 'string' && ID_RE.test(v),
    idOuNulo: v => v === null || (typeof v === 'string' && ID_RE.test(v)),
    ids: v => Array.isArray(v) && v.length <= 500 && v.every(x => typeof x === 'string' && ID_RE.test(x)),
    txt: max => v => typeof v === 'string' && v.length <= max,
    data: DataISO.ehValida,
    dataOuVazia: v => v === '' || DataISO.ehValida(v),
    aniversarioOuVazio: v => v === '' || DataISO.ehAniversarioValido(v),
    hora: v => typeof v === 'string' && Hora.RE.test(v),
    cor: v => typeof v === 'string' && COR_RE.test(v),
    bool: v => typeof v === 'boolean',
    int: (min, max) => v => Number.isInteger(v) && v >= min && v <= max,
    num: (min, max) => v => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max,
    em: lista => v => lista.includes(v),
    formaOuNula: v => v === null || (typeof v === 'string' && Object.hasOwn(FORMAS, v)),
    motivo: v => typeof v === 'string' && v.length >= 3 && v.length <= 200,
    lista: max => v => Array.isArray(v) && v.length <= max, // só o formato da lista; cada item é limpo em limparEstornos
    pct: Percentual.ehValido, // percentual com até 2 casas
    pctOuNulo: v => v === null || V.pct(v),
    diasSemana: v => Array.isArray(v) && v.length <= 7 && v.every(x => Number.isInteger(x) && x >= 0 && x <= 6) && new Set(v).size === v.length,
    almocoOuNulo: v => v === null || (Array.isArray(v) && v.length === 2 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] <= 1440 && v[0] < v[1])
};
export function temChaveProibida(x, nivel = 0) {
    if (nivel > 12)
        return true;
    if (Array.isArray(x))
        return x.some(i => temChaveProibida(i, nivel + 1));
    if (x && typeof x === 'object')
        return Object.keys(x).some(k => CHAVES_PROIBIDAS.has(k) || temChaveProibida(x[k], nivel + 1));
    return false;
}
