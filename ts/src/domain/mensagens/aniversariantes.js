// @ts-nocheck
// Aniversariantes por dia e mês, com ou sem ano de nascimento (o ano é ignorado). "Semana" = hoje e os 6 dias seguintes (atravessa a virada do ano).
// Regra do 29/02: em ano não bissexto o aniversário é comemorado em 28/02.
import { DataISO } from '../compartilhado/data-iso.js';
export const DIAS_DA_SEMANA = 7;
const bissexto = (a) => (a % 4 === 0 && a % 100 !== 0) || a % 400 === 0;
/** "dd/mm" ou "dd/mm/aaaa" -> {dia, mes, ano|null}, ou null se vazio ou inválido. */
export function lerAniversario(texto) {
    if (!DataISO.ehAniversarioValido(texto))
        return null;
    const [dia, mes, ano] = texto.split('/').map(Number);
    return { dia, mes, ano: ano ?? null };
}
/** Data (AAAA-MM-DD) em que o aniversário cai no `ano` informado; 29/02 em ano comum cai em 28/02. */
export function ocorrenciaEm(texto, ano) {
    const a = lerAniversario(texto);
    if (!a)
        return null;
    const dia = a.mes === 2 && a.dia === 29 && !bissexto(ano) ? 28 : a.dia;
    return `${String(ano).padStart(4, '0')}-${String(a.mes).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
}
const porNome = (x, y) => x.nome.localeCompare(y.nome, 'pt-BR');
export const Aniversariantes = {
    /** Clientes que fazem aniversário em `hoje` (AAAA-MM-DD), por nome. */
    deHoje(clientes, hoje) {
        const ano = Number(hoje.slice(0, 4));
        return clientes.filter((c) => ocorrenciaEm(c.aniversario, ano) === hoje).sort(porNome);
    },
    /** Hoje e os 6 dias seguintes: [{data, clientes}] só dos dias que têm aniversariante. */
    daSemana(clientes, hoje) {
        const out = [];
        for (let n = 0; n < DIAS_DA_SEMANA; n++) {
            const data = DataISO.somarDias(hoje, n), ano = Number(data.slice(0, 4));
            const lista = clientes.filter((c) => ocorrenciaEm(c.aniversario, ano) === data).sort(porNome);
            if (lista.length)
                out.push({ data, clientes: lista });
        }
        return out;
    }
};
