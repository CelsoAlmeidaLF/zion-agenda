// @ts-nocheck
export const SENHA_BACKUP_MIN = 10;
/** @returns {string} '' se a senha do backup é aceita; senão a mensagem */
export function validarSenhaBackup(s) {
    if (s.length < SENHA_BACKUP_MIN)
        return `A senha precisa ter pelo menos ${SENHA_BACKUP_MIN} caracteres. Uma frase curta funciona bem.`;
    if (s.length > 200)
        return 'A senha é longa demais (máximo de 200 caracteres).';
    if (/^(.)\1*$/su.test(s))
        return 'Essa senha é fácil de adivinhar (o mesmo caractere repetido). Escolha outra.';
    if (/^\d+$/.test(s))
        return 'Use também letras na senha (por exemplo, uma frase). Só números é fácil de adivinhar.';
    return '';
}
