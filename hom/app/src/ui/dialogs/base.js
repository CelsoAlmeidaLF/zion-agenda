// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): dialogs/base. Veja docs/arquitetura sobre o contexto da UI.
import { $, ICON, esc, focusKey, isMobile, registrar, restoreFocus, sessao, tela } from '../contexto.js';
/* ---------- Dialogs ---------- */
const dlg = $('#dlg');
function openDlg__impl(title, body, foot = '', formAttrs = '') {
    if (!dlg.open)
        tela.dlgOrigem = focusKey(document.activeElement);
    dlg.innerHTML = `<form method="dialog" ${formAttrs} novalidate><div class="dlg-head"><h2 id="dlgTitle" tabindex="-1">${title}</h2><button type="button" class="ibtn" data-act="close-dlg" aria-label="Fechar">${ICON.close}</button></div><div class="dlg-body">${body}</div>${foot ? `<div class="dlg-foot">${foot}</div>` : ''}</form>`;
    if (!dlg.open)
        dlg.showModal();
    /* Foco inicial: no desktop, o primeiro campo. No celular, o título (o teclado não abre sozinho e cobre o diálogo; o leitor de tela lê o contexto em vez de "Fechar") */
    const f = dlg.querySelector('input:not([type=hidden]),select,textarea');
    if (f && !isMobile())
        f.focus();
    else
        dlg.querySelector('#dlgTitle').focus();
}
/* Fechar o diálogo apaga o conteúdo: senha ou PIN digitados não ficam no DOM depois de fechar nem de trancar (B-50-01). */
function limparDlg() { dlg.querySelectorAll('input').forEach(i => { try {
    i.value = '';
}
catch { /* ignora */ } }); dlg.innerHTML = ''; }
const closeDlg = () => { if (dlg.open) {
    dlg.close();
    limparDlg();
} };
/* U-20: se o render() trocou o elemento que abriu o diálogo, o foco volta ao equivalente novo */
dlg.addEventListener('close', () => { if (!document.activeElement || document.activeElement === document.body)
    restoreFocus(tela.dlgOrigem); });
/* U-27: o erro sobe para o topo do corpo do diálogo/formulário, o campo inválido ganha aria-invalid + aria-describedby e recebe o foco */
const formErr = (root, m, campo) => {
    const e = root?.querySelector('.err');
    if (!e)
        return;
    root.querySelectorAll('[aria-invalid]').forEach(x => { x.removeAttribute('aria-invalid'); x.dataset.desc ? x.setAttribute('aria-describedby', x.dataset.desc) : x.removeAttribute('aria-describedby'); });
    e.id = e.id || 'dlgErrMsg';
    const corpo = e.closest('.dlg-body');
    if (corpo && corpo.firstElementChild !== e)
        corpo.prepend(e);
    e.textContent = m;
    const f = (campo && root.querySelector(`[name="${campo}"]`)) || [...root.querySelectorAll('input[required],select[required],textarea[required]')].find(x => !x.value && !x.closest('[hidden]'));
    if (f) {
        f.setAttribute('aria-invalid', 'true');
        f.setAttribute('aria-describedby', [e.id, f.dataset.desc].filter(Boolean).join(' '));
        f.focus();
    }
    else
        (corpo || root).scrollTo?.({ top: 0 });
};
const dlgErr = (m, campo) => formErr(dlg, m, campo);
/** fecha a confirmação aberta (se houver) resolvendo false: usada pela tranca (ZA-SEC-01) */
function fecharConfirmacao() { if (tela.confirmEncerrar)
    tela.confirmEncerrar(false); }
function ensureConfirmDlg() {
    if (tela.confirmDlgEl && tela.confirmDlgEl.isConnected)
        return tela.confirmDlgEl;
    tela.confirmDlgEl = document.createElement('dialog');
    tela.confirmDlgEl.id = 'dlgConfirm';
    tela.confirmDlgEl.className = 'dlg-confirm';
    tela.confirmDlgEl.setAttribute('aria-labelledby', 'dlgConfirmTitle');
    document.body.appendChild(tela.confirmDlgEl);
    return tela.confirmDlgEl;
}
function dlgConfirmar({ titulo = 'Confirmar ação', mensagem = '', confirmar = 'Confirmar', cancelar = 'Cancelar', perigo = false } = {}) {
    return new Promise(resolve => {
        if (sessao.bloqueado) {
            resolve(false);
            return;
        } // ZA-SEC-01: com o app trancado nenhuma confirmação abre
        const cd = ensureConfirmDlg();
        let resolvido = false;
        const encerrar = val => {
            if (resolvido)
                return;
            resolvido = true;
            if (tela.confirmEncerrar === encerrar)
                tela.confirmEncerrar = null;
            if (cd.open)
                cd.close();
            cd.innerHTML = '';
            resolve(val && !sessao.bloqueado); // rechecar: um "sim" depois da tranca vale não
        };
        tela.confirmEncerrar = encerrar;
        cd.innerHTML = `<div class="dlg-head"><h2 id="dlgConfirmTitle" tabindex="-1">${esc(titulo)}</h2><button type="button" class="ibtn" data-confirm-act="cancel" aria-label="Fechar">${ICON.close}</button></div>
      <div class="dlg-body"><p class="dlg-confirm-msg">${esc(mensagem)}</p></div>
      <div class="dlg-foot"><button type="button" class="btn ghost" data-confirm-act="cancel">${esc(cancelar)}</button><button type="button" class="btn ${perigo ? 'danger solid' : 'primary'}" data-confirm-act="ok">${esc(confirmar)}</button></div>`;
        cd.onclick = ev => {
            const btn = ev.target.closest('[data-confirm-act]');
            if (!btn)
                return;
            encerrar(btn.dataset.confirmAct === 'ok');
        };
        cd.oncancel = ev => { ev.preventDefault(); encerrar(false); };
        if (!cd.open)
            cd.showModal();
        cd.querySelector('[data-confirm-act="ok"]')?.focus();
    });
}
registrar({ dlg, openDlg: openDlg__impl, limparDlg, closeDlg, formErr, dlgErr, fecharConfirmacao, ensureConfirmDlg, dlgConfirmar });
