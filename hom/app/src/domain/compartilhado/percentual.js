// @ts-nocheck
// Percentual de 0 a 100 com até 2 casas decimais.
export class Percentual {
    /** validador do esquema (legado: V.pct) */
    static ehValido(v) { return typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 100 && Math.round(v * 100) / 100 === v; }
    /** texto digitado ("12,5", "40%") -> número, ou NaN (legado: parsePct) */
    static interpretar(v) {
        const t = String(v ?? '').trim().replace(/%$/, '').trim().replace(',', '.');
        return /^\d{1,3}(\.\d{1,2})?$/.test(t) && Number(t) <= 100 ? Number(t) : NaN;
    }
}
