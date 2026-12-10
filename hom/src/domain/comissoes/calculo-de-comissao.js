// @ts-nocheck
import { Dinheiro } from '../compartilhado/dinheiro.js';
/**
 * Cálculo da comissão de um fechamento, em centavos, sem perder centavo no rateio (B-09). Função pura.
 *  - % do item (regra específica ou padrão do profissional) sobre o valor líquido do item; o arredondamento é acumulado, então a soma
 *    das comissões do fechamento é exatamente o arredondamento do total (o resto cai no último item). Conta em BigInt (exata);
 *  - gorjeta rateada em partes iguais; o resto vai para o último item.
 */
export class CalculoDeComissao {
    /**
     * @param {{profId: string, servicoNome: string, preco: number}[]} itens itens do fechamento, na ordem
     * @param {number} subC subtotal em centavos
     * @param {number} descC desconto em centavos
     * @param {number} gorjC gorjeta em centavos
     * @param {number[]} pctPorItem % de comissão congelado de cada item (2 casas)
     * @returns {{profId: string, servicoNome: string, centavos: number}[]} um por item; `centavos` pode ser 0 (quem grava ignora)
     */
    distribuir(itens, subC, descC, gorjC, pctPorItem) {
        const n = itens.length, gBase = Math.floor(gorjC / n);
        let acumN = 0n, pagoC = 0;
        return itens.map((a, i) => {
            if (subC)
                acumN += BigInt(Dinheiro.paraCentavos(a.preco)) * BigInt(subC - descC) * BigInt(Math.round(pctPorItem[i] * 100));
            const ate = subC ? Dinheiro.rateioAcumulado(acumN, BigInt(subC) * 10000n) : 0, comC = ate - pagoC;
            pagoC = ate;
            const centavos = comC + (i === n - 1 ? gorjC - gBase * (n - 1) : gBase);
            return { profId: a.profId, servicoNome: a.servicoNome, centavos };
        });
    }
}
