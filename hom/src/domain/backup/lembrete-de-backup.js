// @ts-nocheck
/**
 * Regra do lembrete de backup (N-03): avisa quando o último backup (ou, sem nenhum,
 * o primeiro uso) está há mais de `dias` dias. Funções puras, sem acesso ao navegador.
 */
const DATA_RE = /^\d{4}-\d{2}-\d{2}$/;
/**
 * Converte um instante ISO (ex.: o `lastBackup` gravado com `toISOString()`, em UTC)
 * para a data LOCAL `aaaa-mm-dd`. Fatiar o texto ISO erra um dia entre 21h e 24h em Brasília.
 * @returns {string|null} null se o texto não for uma data válida
 */
export function dataLocalDoInstante(instanteISO) {
    const d = new Date(instanteISO);
    if (Number.isNaN(d.getTime()))
        return null;
    const p = n => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}
/**
 * @param {{ultimoBackup?: string, desde?: string, hoje: string, dias: number}} p
 *   ultimoBackup: instante ISO (UTC); desde: data local do primeiro uso; hoje: data local.
 * @returns {boolean} true se o lembrete deve aparecer
 */
export function lembreteDeBackupVencido({ ultimoBackup, desde, hoje, dias }) {
    const ref = ultimoBackup ? dataLocalDoInstante(ultimoBackup) : desde;
    if (!ref || !DATA_RE.test(ref) || !DATA_RE.test(hoje))
        return false;
    const [y1, m1, d1] = ref.split('-').map(Number), [y2, m2, d2] = hoje.split('-').map(Number);
    return (Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 864e5 > dias;
}
