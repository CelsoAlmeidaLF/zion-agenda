// @ts-nocheck
import { ErroNaoImplementado } from '../../domain/compartilhado/erros.js';
/**
 * Porta do cofre da recuperação do PIN (SPEC-002): fica numa chave PRÓPRIA (<prefixo>seg.rec), fora do cofre do bloqueio e do backup.
 * Registro: {v:1, rec:{iter,salt,hash,falhas,ate,criadoEm,viaBio}|null, bioPk:{id,alg,spki}|null, bioRec, bioFalhas, bioAte,
 *            ultima:{quando,via,vista}|null, adiarAte, corrompido?}.
 */
export class CofreRecuperacaoPort {
    /** @returns {object|null} null se nunca houve; {corrompido:true, ...vazio} se ilegível (nunca vale como "código aceito") */
    ler() { throw new ErroNaoImplementado('CofreRecuperacaoPort.ler'); }
    vazio() { throw new ErroNaoImplementado('CofreRecuperacaoPort.vazio'); }
    gravar(reg) { throw new ErroNaoImplementado('CofreRecuperacaoPort.gravar'); }
    /** grava só se o verificador atual (rec.hash, ou null) ainda é o esperado; devolve false se outra aba mudou (compare-and-set) */
    gravarSe(hashEsperado, reg) { throw new ErroNaoImplementado('CofreRecuperacaoPort.gravarSe'); }
    /** grava a falha; se o armazenamento recusar, guarda em memória (o limite de tentativas não pode ser contornado) */
    gravarFalha(reg) { throw new ErroNaoImplementado('CofreRecuperacaoPort.gravarFalha'); }
    limpar() { throw new ErroNaoImplementado('CofreRecuperacaoPort.limpar'); }
}
