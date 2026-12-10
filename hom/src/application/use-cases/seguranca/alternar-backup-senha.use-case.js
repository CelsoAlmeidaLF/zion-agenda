// @ts-nocheck
/** Liga e desliga o "backup sempre com senha" (RN-44). A confirmação de desligar e o diálogo de ciência são da tela. */
export class AlternarBackupSenhaUseCase {
    #cofre;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort}} deps */
    constructor({ cofre }) { this.#cofre = cofre; }
    /** @returns {boolean} está ligado? */
    ligado() { return this.#cofre.ler()?.backupSenha === true; }
    ligar() {
        const atual = this.#cofre.ler();
        if (atual?.corrompido)
            throw new Error('A configuração do bloqueio está ilegível neste aparelho. Use "Esqueci o PIN".');
        try {
            this.#cofre.gravar({ ...(atual || this.#cofre.novo()), backupSenha: true });
        }
        catch {
            throw new Error('Não foi possível gravar a alteração.');
        }
    }
    /** @returns {boolean} false se não conseguiu gravar (o estado não mudou) */
    desligar() {
        const est = this.#cofre.ler();
        try {
            this.#cofre.gravar({ ...est, backupSenha: false });
            return true;
        }
        catch {
            return false;
        }
    }
}
