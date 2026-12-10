// @ts-nocheck
// Dinheiro: todo cálculo é feito em CENTAVOS INTEIROS (sem somar float); o armazenamento segue em reais com 2 casas.
/** Mesmo teto do validador (DIN, estorno, caixaInicial): o que passa daqui não pode ser gravado. */
export const LIMITE_DINHEIRO = 1e9;
/** Teto do preço de serviço e de agendamento (o validador recusa acima disso). */
export const LIMITE_PRECO = 1e6;
export const MSG_LIMITE = 'Valor inválido: use um valor de até R$ 1.000.000.000,00.';
export class Dinheiro {
    /** reais -> centavos inteiros (legado: toC) */
    static paraCentavos(v) { return Math.round(v * 100 + 1e-9 * Math.sign(v)); }
    /** centavos -> reais (legado: fromC) */
    static deCentavos(c) { return c / 100; }
    /** soma, em centavos, o valor em reais que `f` extrai de cada item (legado: somaC) */
    static somarCentavos(lista, f) { return lista.reduce((s, x) => s + Dinheiro.paraCentavos(f(x)), 0); }
    /** a * b / c arredondado (meio para cima), sem estourar o limite do float (BigInt); a, b >= 0 e c > 0 (legado: rateio) */
    static rateio(a, b, c) { return Number((2n * BigInt(a) * BigInt(b) + BigInt(c)) / (2n * BigInt(c))); }
    /** n / d arredondado (meio para cima), n >= 0 e d > 0, ambos BigInt (legado: rateio2) */
    static rateioAcumulado(n, d) { return Number((2n * n + d) / (2n * d)); }
    /** "R$ 1.234,56" com sinal à frente quando negativo (legado: brl) */
    static formatar(v) { return (v < 0 ? '-' : '') + 'R$ ' + Math.abs(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
    /* Valor digitado -> número em reais (2 casas). Vazio vale 0; texto fora do formato vale NaN (nunca adivinha).
       Aceita: "1.234,56", "1234,56", "73,5" (vírgula decimal, ponto só como milhar em grupos de 3), "1.234" (milhar completo)
       e um único ponto decimal sem vírgula com 1 ou 2 casas ("73.5", "73.50"). Sinal "-" e prefixo "R$" são tolerados. (legado: parseMoney) */
    static interpretar(v) {
        const s = String(v ?? '').trim().replace(/^(-?)\s*R\$\s*/i, '$1');
        if (s === '')
            return 0;
        let n;
        if (/^-?(\d{1,3}(\.\d{3})+|\d*),\d+$/.test(s))
            n = s.replace(/\./g, '').replace(',', '.');
        else if (/^-?\d{1,3}(\.\d{3})+$/.test(s))
            n = s.replace(/\./g, '');
        else if (/^-?(\d+|\d*\.\d{1,2})$/.test(s))
            n = s;
        else
            return NaN;
        n = Number(n);
        return isFinite(n) && Math.abs(n) <= LIMITE_DINHEIRO ? Dinheiro.deCentavos(Dinheiro.paraCentavos(n)) : NaN; // acima do limite do validador = inválido (QA-B-07)
    }
}
