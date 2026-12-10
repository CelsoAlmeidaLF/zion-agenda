// @ts-nocheck
// Redução de imagem para o envio (a conta é pura; o canvas fica na infraestrutura). Mesmas medidas do APK: lado maior até 1600 px, JPEG ~85.
export const LADO_MAXIMO = 1600;
export const QUALIDADE_JPEG = 0.85;
/** Mantém a proporção com o lado maior em no máximo `max`; nunca amplia; nunca devolve lado menor que 1. */
export function dimensoesFinais(largura, altura, max = LADO_MAXIMO) {
    if (![largura, altura, max].every((n) => Number.isFinite(n) && n > 0))
        throw new RangeError(`Dimensões inválidas: ${largura}x${altura} (máximo ${max})`);
    const maior = Math.max(largura, altura);
    if (maior <= max)
        return { largura: Math.round(largura), altura: Math.round(altura) };
    const f = max / maior;
    return { largura: Math.max(1, Math.round(largura * f)), altura: Math.max(1, Math.round(altura * f)) };
}
