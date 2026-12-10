// @ts-nocheck
// Lógica pura do teclado de PIN (sem DOM, testada em testes/unit/ui/teclado-pin-logica.test.js). O desenho está em teclado-pin.js.
export const PIN_TAMANHO = 6;
/** Só dígitos, no máximo `max`. */
export const soDigitos = (texto, max = PIN_TAMANHO) => String(texto ?? '').replace(/\D/g, '').slice(0, max);
/** Aplica uma tecla ('0'..'9' ou 'apagar') ao valor atual. Passou do limite: ignora. Tecla desconhecida: ignora. */
export function aplicarTecla(valor, tecla, max = PIN_TAMANHO) {
    const v = soDigitos(valor, max);
    if (tecla === 'apagar')
        return v.slice(0, -1);
    if (/^\d$/.test(String(tecla)))
        return v.length >= max ? v : v + tecla;
    return v;
}
/** Texto para o leitor de tela: só a contagem, nunca os dígitos. */
export const textoProgresso = (n, max = PIN_TAMANHO) => `${n} de ${max} dígitos`;
/** Tecla do teclado físico -> tecla do componente ('0'..'9', 'apagar') ou null para o que não é do PIN. */
export function teclaDoTeclado(key) {
    if (/^\d$/.test(String(key)))
        return key;
    return key === 'Backspace' ? 'apagar' : null;
}
/** Qual campo fica ativo depois de uma tecla: ao completar um campo, vai para o próximo que ainda não está completo. */
export function proximoAtivo(valores, atual, max = PIN_TAMANHO) {
    if ((valores[atual] || '').length < max)
        return atual;
    for (let i = atual + 1; i < valores.length; i++)
        if ((valores[i] || '').length < max)
            return i;
    return atual;
}
