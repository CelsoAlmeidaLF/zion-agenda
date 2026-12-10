// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): controllers/primeiro-acesso. Veja docs/arquitetura sobre o contexto da UI.
import { $, ICON, SEGURANCA, pinCamposHTML, closeDlg, closeMenu, esc, estado, gravarMeta, registrar, renderSafe, sessao, tela } from '../contexto.js';
function onbBioHTML() {
    if (!SEGURANCA.disponivel)
        return '';
    if (SEGURANCA.bio === true) {
        return `<div class="onb-bio-box"><label class="check" style="padding-top:0"><input type="checkbox" name="ativarBio" checked> <span><b>Ativar biometria do aparelho</b> (digital ou rosto) como atalho junto com o PIN.</span></label>
      <label class="check"><input type="checkbox" name="recuperarBio"> <span><b>Usar a biometria também para recuperar o PIN</b> (qualquer digital cadastrada neste celular poderá criar um PIN novo).</span></label></div>`;
    }
    if (SEGURANCA.bio === false) {
        return `<p class="hint" style="margin:0">Biometria indisponível neste aparelho/navegador. O desbloqueio será feito pelo PIN de 6 números.</p>`;
    }
    return `<p class="hint" style="margin:0">Verificando suporte à biometria deste aparelho...</p>`;
}
function onbAtualizarBio() {
    const wrap = $('#onbBioWrap');
    if (wrap)
        wrap.innerHTML = onbBioHTML();
}
function fecharPrimeiroAcesso(marcarFeito = true) {
    if (marcarFeito)
        gravarMeta({ onboardingFeito: true });
    $('#onbScr')?.remove();
    $('.app').inert = false;
    renderSafe();
}
function mostrarPrimeiroAcesso(passo = 1) {
    if (sessao.bloqueado || estado.locked)
        return;
    tela.onbPassoAtual = passo;
    closeDlg();
    closeMenu({ devolverFoco: false });
    $('.app').inert = true;
    let el = $('#onbScr');
    if (!el) {
        el = document.createElement('div');
        el.id = 'onbScr';
        el.className = 'lock';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-labelledby', 'onbTit');
        document.body.appendChild(el);
    }
    const c = estado.db.config;
    const passosHtml = `<div class="onb-steps" aria-label="Etapas do primeiro acesso"><span class="onb-step ${passo === 1 ? 'on' : 'ok'}">1. Quem usa</span><span class="onb-step ${passo === 2 ? 'on' : ''}">2. PIN e biometria</span></div>`;
    if (passo === 1) {
        el.innerHTML = `<div class="lock-card onb-card">${passosHtml}<span class="lock-ic">${ICON.contacts}</span><h1 id="onbTit">Bem-vindo ao ZION Agenda</h1>
      <p class="onb-sub">Antes de começar, informe o nome do estúdio e quem irá usar o app neste aparelho.</p>
      <form data-form="onb-usuario" novalidate class="stack">
        <div class="field"><label for="onbEst">Nome do estúdio ou negócio</label><input id="onbEst" name="estabelecimento" value="${esc(c.estabelecimento || 'ZION')}" maxlength="60" required autocomplete="organization"></div>
        <div class="field"><label for="onbUsr">Quem vai usar o app</label><input id="onbUsr" name="usuario" value="${esc(c.usuario || '')}" maxlength="60" placeholder="Ex.: Fabiane" required autocomplete="name"></div>
        <p class="err" role="alert"></p>
        <button class="btn primary block" type="submit">Continuar</button>
      </form></div>`;
        $('#onbUsr')?.focus();
    }
    else {
        el.innerHTML = `<div class="lock-card onb-card">${passosHtml}<span class="lock-ic">${ICON.lock}</span><h1 id="onbTit">PIN e biometria</h1>
      <p class="onb-sub">Proteja o ZION Agenda neste aparelho com um PIN de 6 números${SEGURANCA.bio === true ? ' e biometria' : ''}.</p>
      <form data-form="onb-pin" novalidate class="stack">
        ${SEGURANCA.disponivel ? `${pinCamposHTML({ campos: [{ id: 'onbPin', name: 'pin', rotulo: 'Criar PIN (6 números)' }, { id: 'onbPin2', name: 'pin2', rotulo: 'Repita o PIN' }] })}
        <div id="onbBioWrap">${onbBioHTML()}</div>
        <p class="hint" style="margin:0">O PIN tranca o app neste celular. Anote em local seguro: se esquecer, só um backup recupera os dados.</p>` : `<p class="aviso" style="margin:0">Este navegador não suporta bloqueio por PIN. Você pode prosseguir normalmente.</p>`}
        <p class="err" role="alert"></p>
        ${SEGURANCA.disponivel ? `<button class="btn primary block" type="submit">${ICON.lock} Ativar PIN e entrar</button>` : ''}
        <div class="pin-screen-actions"><button type="button" class="btn ghost" data-act="onb-voltar">Voltar</button><button type="button" class="btn ${SEGURANCA.disponivel ? 'ghost' : 'primary'}" data-act="onb-pular">${SEGURANCA.disponivel ? 'Configurar depois' : 'Entrar no app'}</button></div>
      </form></div>`;
        $('#onbPin')?.focus();
    }
}
registrar({ onbBioHTML, onbAtualizarBio, fecharPrimeiroAcesso, mostrarPrimeiroAcesso });
