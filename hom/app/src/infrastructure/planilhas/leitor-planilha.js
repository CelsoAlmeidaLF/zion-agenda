// @ts-nocheck
import { normalizarCabecalho as normCab } from '../../domain/compartilhado/texto.js';
/** Escolhe a aba do Excel pelo tipo importado (uma aba só: ela; várias: a de nome conhecido, senão a primeira). Movido do legado sem alteração. */
export function escolherAbaXlsx(abas, tipo) {
    if (abas.length === 1)
        return abas[0];
    const alvos = { profissionais: ['profissionais', 'equipe', 'profissional'], servicos: ['servicos', 'servico'], clientes: ['clientes', 'cliente', 'zion_clientes'] }[tipo] || [];
    const hit = abas.find(a => alvos.includes(normCab(a.nome)));
    return hit || abas[0];
}
