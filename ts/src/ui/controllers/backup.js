// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): controllers/backup. Veja docs/arquitetura sobre o contexto da UI.
import { SENHA_BACKUP_MIN } from '../../domain/seguranca/politica-senha-backup.js';
import { ErroBackup } from '../../domain/seguranca/erro-backup.js';
import { $, ICON, recFaixaHTML, abrirBackup, baixar, campoSenhaHTML, carregarDemoCaso, comecarVazioCaso, consultasSistema, dlg, dlgConfirmar, estado, exportar, exportarBackup, exportarCopiaAutomatica, openDlg, registrar, registrarBackupExportado, render, renderAlertas, renderSafe, restaurar, restaurarBackup, senhaBackupLigada, sessao, tela, textoDoBackup, toast } from '../contexto.js';
function dlgSenhaExportar(texto, nome, depois) {
    return new Promise(res => {
        tela.exportPendente = { texto, nome, depois, res, feito: false };
        openDlg('Exportar backup com senha', `<div class="form-grid"><p style="margin:0">Escolha a senha deste backup. <b>Anote em um lugar seguro: sem ela, o arquivo não abre, nem para a Systekna.</b></p>
      ${campoSenhaHTML({ id: 'bakSenha', name: 'senha', rotulo: 'Senha do backup', auto: 'new-password', hint: `Pelo menos ${SENHA_BACKUP_MIN} caracteres. Uma frase curta funciona bem. Não é o PIN.` })}${campoSenhaHTML({ id: 'bakSenha2', name: 'senha2', rotulo: 'Repita a senha', auto: 'new-password' })}
      <p class="hint" id="segStatus" role="status" aria-live="polite"></p></div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">${ICON.down} Exportar com senha</button>`, 'data-form="seg-exportar"');
    });
}
function dlgSenhaImportar(env) {
    return new Promise((res, rej) => {
        tela.importPendente = { env, res, rej, feito: false };
        openDlg('Backup com senha', `<div class="form-grid"><p style="margin:0">Este backup está protegido por senha. Digite a senha que foi escolhida ao exportá-lo.</p>
      ${campoSenhaHTML({ id: 'impSenha', name: 'senha', rotulo: 'Senha do backup', auto: 'current-password' })}<p class="hint" id="segStatus" role="status" aria-live="polite"></p></div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">${ICON.up} Abrir backup</button>`, 'data-form="seg-importar"');
    });
}
/* Ganchos do backup: exportar() e restaurar() passam por aqui. */
const serializarBackup = dados => JSON.stringify(dados, null, 2);
// texto em claro; a cifra é aplicada por entregarBackup() quando "backup com senha" está ligado
async function textoDoBackup__impl(file) { return abrirBackup.executar(await file.text(), env => dlgSenhaImportar(env)); }
/* Entrega um arquivo de backup: em claro (sync, devolve true) ou cifrado (abre o diálogo de senha, devolve Promise<boolean>). */
function entregarBackup(texto, nome, depois) {
    if (sessao.bloqueado) {
        toast('O app está trancado. Digite o PIN primeiro.');
        return false;
    }
    if (!senhaBackupLigada()) {
        baixar(texto, nome);
        depois?.(false);
        return true;
    }
    return dlgSenhaExportar(texto, nome.replace(/\.json$/, '-cifrado.json'), depois);
}
/* Devolve true (backup em claro, sincrono) ou uma Promise<boolean> (backup com senha: depende do diálogo). */
function exportar__impl() {
    const r = exportarBackup.executar();
    if (estado.locked)
        return r ? entregarBackup(r.texto, r.nome) : false;
    return entregarBackup(r.texto, r.nome, comSenha => {
        registrarBackupExportado.executar({ comSenha });
        renderAlertas();
        toast(comSenha ? 'Backup exportado com senha' : 'Backup exportado');
        if (tela.route?.name === 'config' && !dlg.open)
            renderSafe(); // atualiza "Último backup"
    });
}
function exportarBackupAutomatico__impl() {
    const r = exportarCopiaAutomatica.executar();
    if (!r) {
        toast('Nenhuma cópia automática disponível.');
        return;
    }
    entregarBackup(r.texto, r.nome);
}
/* N-03: lembrete discreto se o último backup tem mais de N dias (N = estado.db.config.lembreteBackupDias; 0 desliga) ou, sem nenhum, desde o primeiro uso com dados */
function lembreteBackup() { return consultasSistema.lembreteBackup(); }
function renderAlertas__impl() {
    const el = $('#alertas');
    if (!el)
        return;
    let html = '';
    if (estado.saveFailed && !estado.locked)
        html = `<div class="alerta erro" role="alert"><span class="grow"><b>Não foi possível salvar no aparelho.</b> As últimas alterações podem se perder ao recarregar. Exporte um backup agora.</span><button class="btn ghost" data-act="export">Exportar backup</button></div>`;
    else if (lembreteBackup())
        html = `<div class="alerta" role="status"><span class="grow">Faz mais de ${estado.db.config.lembreteBackupDias} dias desde o último backup.</span><button class="link" data-act="export">Exportar backup</button><button class="link muted" data-act="dismiss-lembrete">Depois</button></div>`;
    el.innerHTML = html + recFaixaHTML();
}
/* S-04/B-04: valida o backup INTEIRO, guarda cópia da base atual, só então troca; reverte se a tela não renderizar. */
async function restaurar__impl(file) {
    restaurarBackup.verificarArquivo(file.size);
    let texto;
    try {
        texto = await textoDoBackup(file);
    }
    catch (er) {
        throw new Error(er instanceof ErroBackup ? er.message : 'Arquivo de backup inválido. Nada foi alterado.');
    }
    const { novo, resumo } = restaurarBackup.preparar(texto);
    if (!(await dlgConfirmar({ titulo: 'Restaurar backup', mensagem: `Restaurar este backup (${resumo})?\n\nTODOS os dados atuais serão substituídos. Antes, uma cópia da base atual é guardada automaticamente no aparelho.`, confirmar: 'Restaurar backup', perigo: true })))
        return;
    const feito = await restaurarBackup.executar(novo, {
        confirmarBaixarCopia: () => dlgConfirmar({ titulo: 'Baixar cópia antes', mensagem: 'Não há espaço para a cópia automática. Baixar agora uma cópia da base atual e continuar?', confirmar: 'Baixar e continuar' }),
        exportarAgora: () => exportar(),
        aoTrocar: () => { tela.filtroProfs = null; tela.detailSel = null; render(); },
        aoReverter: () => renderSafe(),
    });
    if (feito)
        toast('Backup restaurado');
}
$('#fileIn').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file)
        return;
    try {
        await restaurar(file);
    }
    catch (er) {
        toast(er.message);
    }
});
async function comecarVazio__impl() {
    const r = await comecarVazioCaso.executar({ confirmar: () => dlgConfirmar({ titulo: 'Começar com base vazia', mensagem: 'Começar com uma base vazia? O conteúdo original NÃO é apagado: continua guardado no aparelho e pode ser exportado.', confirmar: 'Começar vazio', perigo: true }) });
    if (r === 'ok')
        renderSafe();
    else if (r === 'falhou')
        toast('Não foi possível gravar. Nada foi alterado.');
}
/* B-02: dados de exemplo só atrás de ?demo=1, com confirmação e cópia automática antes */
async function carregarDemo() {
    const r = await carregarDemoCaso.executar({ confirmar: () => dlgConfirmar({ titulo: 'Modo demonstração', mensagem: 'MODO DEMONSTRAÇÃO: isto substitui TODOS os dados atuais por dados fictícios. Uma cópia da base atual é guardada antes. Continuar?', confirmar: 'Carregar demonstração', perigo: true }) });
    if (r === 'sem-espaco')
        toast('Sem espaço para a cópia de segurança. Exporte um backup antes.');
    else if (r === 'falhou')
        toast('Não foi possível carregar os dados de exemplo. Nada foi alterado.');
    else if (r === 'ok') {
        tela.filtroProfs = null;
        tela.detailSel = null;
        renderSafe();
        toast('Dados de exemplo carregados');
    }
}
registrar({ dlgSenhaExportar, dlgSenhaImportar, serializarBackup, textoDoBackup: textoDoBackup__impl, entregarBackup, exportar: exportar__impl, exportarBackupAutomatico: exportarBackupAutomatico__impl, lembreteBackup, renderAlertas: renderAlertas__impl, restaurar: restaurar__impl, comecarVazio: comecarVazio__impl, carregarDemo });
