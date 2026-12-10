// @ts-nocheck
import { DataISO } from '../compartilhado/data-iso.js';
import { falha } from '../compartilhado/erros.js';
import { V } from '../estado/validadores.js';
/**
 * RN-34: folga e almoço fixos (recorrentes) do profissional. Devolve {folgaDias, almoco} limpos.
 * @param {{folgaDias?: number[], almoco?: [number, number]|null}} dados
 * @param {[number, number]|null} atual almoço já gravado (RN-47: pode ser mantido mesmo fora da grade)
 * @param {number} passo intervalo da grade em minutos
 */
export function validarDisponibilidade({ folgaDias, almoco }, atual, passo) {
    const f = [...new Set(folgaDias || [])].sort();
    if (!V.diasSemana(f))
        throw new Error('Dias de folga inválidos.');
    let al = almoco ?? null;
    if (al) {
        if (!Number.isInteger(al[0]) || !Number.isInteger(al[1]))
            throw falha('Preencha o início e o fim do almoço, ou deixe os dois vazios.', 'almocoIni');
        if (al[0] >= al[1])
            throw falha('O fim do almoço deve ser depois do início.', 'almocoFim');
        const igualAtual = atual && atual[0] === al[0] && atual[1] === al[1]; // RN-47: o almoço já gravado fora da grade pode ser mantido como está
        if (!igualAtual && (al[0] % passo || al[1] % passo))
            throw falha(`O almoço deve usar horários múltiplos de ${passo} min (intervalo da grade).`, 'almocoIni');
        al = [al[0], al[1]];
    }
    return { folgaDias: f, almoco: al };
}
/** o profissional folga neste dia da semana? */
export const folgaFixa = (pr, data) => !!pr && (pr.folgaDias || []).includes(DataISO.paraDate(data).getDay());
/** almoço fixo do profissional ([início, fim]) ou null */
export const almocoFixo = (pr) => (pr && pr.almoco) || null;
