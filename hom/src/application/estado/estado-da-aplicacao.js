// @ts-nocheck
/**
 * Estado mutável da aplicação (o que na 0.8.0 eram variáveis globais soltas). Um objeto só, injetado em quem precisa.
 * `db` é o objeto simples do esquema v5 (o mesmo que vai para o backup); quem lê deve ler `estado.db` a cada uso, nunca guardar a referência,
 * porque restaurar backup, recarregar de outra aba e desfazer uma transação trocam o objeto.
 */
export class EstadoDaAplicacao {
    /** @type {object|null} dados no esquema v5 */
    db = null;
    /** {motivo, raw, erro, resgate} quando a leitura falhou e as gravações estão bloqueadas (B-03) */
    locked = null;
    /** a última gravação falhou (B-06) */
    saveFailed = false;
    /** o último salvar() foi recusado porque outra aba gravou antes (QA-B-05) */
    conflitoAba = false;
    /** revisão dos dados que ESTA aba carregou ou gravou por último (proteção contra duas abas) */
    revCarregada = 0;
    /** a chave antiga de dados ainda precisa ser removida (T-04) */
    oldPendente = false;
    /** "Depois" no lembrete de backup: adiado até recarregar */
    lembreteAdiado = false;
}
