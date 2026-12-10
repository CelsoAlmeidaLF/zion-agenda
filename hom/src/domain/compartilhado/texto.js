// @ts-nocheck
// Normalização de texto (comparação sem acento e sem caixa) e iniciais de nome.
/** "Nome Completo" -> "NC"; nome único: as 2 primeiras letras, a primeira em maiúscula (legado: initials) */
export const iniciais = (n) => {
    const p = n.trim().split(/\s+/);
    return p.length > 1 ? (p[0][0] + p[1][0]).toUpperCase() : p[0].slice(0, 2).replace(/^./, (c) => c.toUpperCase());
};
/** texto para comparar: minúsculo, sem acento, espaços colapsados (legado: normTxt) */
export const normalizarTexto = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
/** cabeçalho de planilha: minúsculo, sem acento, só [a-z0-9_] (legado: normCab) */
export const normalizarCabecalho = (s) => String(s ?? '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
