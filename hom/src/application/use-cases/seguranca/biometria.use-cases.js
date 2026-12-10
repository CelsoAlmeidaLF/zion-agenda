// @ts-nocheck
/** Biometria como atalho da tranca (RN-45): ativar, desligar e desbloquear. Lógica movida do app.js 0.8.0 sem alteração (revisão do Pedro). */
export class AlternarBiometriaUseCase {
    #cofre;
    #biometria;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort, biometria: import('../../ports/biometria.port.js').BiometriaPort}} deps */
    constructor({ cofre, biometria }) { this.#cofre = cofre; this.#biometria = biometria; }
    /** @returns {'sem-pin'|'ligada'|'desligada'|'nao-gravou'} 'sem-pin': não há PIN ativo, nada foi feito */
    estadoAtual() { const est = this.#cofre.ler(); if (!est?.pin || est.corrompido)
        return 'sem-pin'; return est.bio ? 'ligada' : 'desligada'; }
    /** @returns {boolean} false se não conseguiu gravar */
    desligar() { const est = this.#cofre.ler(); try {
        this.#cofre.gravar({ ...est, bio: null });
        return true;
    }
    catch {
        return false;
    } }
    /** @returns {Promise<'ativada'|'pin-inativo'>} lança se o usuário cancelou ou a confirmação falhou (o erro original do navegador é preservado) */
    async ativar() {
        const id = await this.#biometria.criar();
        if (!(await this.#biometria.verificar(id)))
            throw new Error('não confirmada');
        const atual = this.#cofre.ler();
        if (!atual?.pin || atual.corrompido)
            return 'pin-inativo';
        this.#cofre.gravar({ ...atual, bio: { id } });
        return 'ativada';
    }
}
export class DesbloquearPorBiometriaUseCase {
    #cofre;
    #biometria;
    /** @param {{cofre: import('../../ports/cofre-bloqueio.port.js').CofreBloqueioPort, biometria: import('../../ports/biometria.port.js').BiometriaPort}} deps */
    constructor({ cofre, biometria }) { this.#cofre = cofre; this.#biometria = biometria; }
    /** @returns {Promise<'sem-biometria'|'liberado'|'nao-confirmada'>} lança o erro do navegador (NotAllowedError etc.) */
    async executar() {
        const est = this.#cofre.ler();
        if (!est?.bio || est.corrompido)
            return 'sem-biometria';
        if (await this.#biometria.verificar(est.bio.id)) {
            this.#cofre.registrarAcerto(est);
            return 'liberado';
        }
        return 'nao-confirmada';
    }
}
