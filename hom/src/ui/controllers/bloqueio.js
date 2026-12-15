// Módulo de interface (SPEC-001, etapa 11): controllers/bloqueio. Veja docs/arquitetura sobre o contexto da UI.
import { MINUTOS_OPCOES } from '../../domain/seguranca/politica-pin.js';
import { validarSenhaBackup } from '../../domain/seguranca/politica-senha-backup.js';
import { ErroBackup } from '../../domain/seguranca/erro-backup.js';
import { $, pinAtualizar, pinCamposHTML, pinTravar, nomeApp, ICON, SEG_KEY, SEG_REC_KEY, recuperacao, recLimpar, recIniciarCriacao, recMigracaoAoLiberar, recAbrirEsqueci, apagarTudoPorEsquecimento, backupSenha, baixar, bioCriar, bioVerificar, biometria, biometriaAlternar, cifraBackup, cifrarBackup, closeDlg, closeMenu, cofre, definirPin, desligarPin, dlg, dlgConfirmar, esc, estado, falha, fecharConfirmacao, fecharPrimeiroAcesso, fmtEspera, formErr, limparDlg, mostrarPrimeiroAcesso, onbAtualizarBio, openDlg, profServToggle, reRenderConfig, registrar, renderChrome, renderSafe, segBloquear, segChecar, segConferirPin, segEsperaMs, segGravar, segLer, segLiberar, segNovo, sessao, tela, toast, tx, validarPinNovo } from '../contexto.js';
// vem do src/program.js (fonte única da versão), injetado por configurar()
/* RN-11: horário de funcionamento. dias[0] = domingo ... dias[6] = sábado (Date.getDay). Faixas em minutos desde 00:00, [início, fim).
   Cada dia: aberto, entrada, almoço opcional [início, fim] e saída (fechamento), em minutos desde 00:00. Faixas atendíveis: entrada–almoço e almoço–saída.
   O padrão é o comportamento da v0.3.0: 08:00-20:00 todos os dias, sem almoço, grade de 15 min. */
/* ---------- validação e migração dos dados (S-02, S-04, B-03, B-13) ---------- */
/* ---------- domínio / regras de negócio ---------- */
/* ===== Bloqueio do app e backup com senha (v0.5.0 parte 2, Pedro) =====
   DECISÕES DE SEGURANÇA (ver relatório e MANUAL):
   - O PIN é uma TRAVA DE TELA, não cifra os dados guardados. Com 10^6 combinações, uma chave derivada do PIN seria quebrada offline
     em horas por quem copiasse o armazenamento; prometer "dados cifrados" seria falso, e esquecer o PIN destruiria os dados. A cifra
     forte fica no BACKUP COM SENHA (senha livre, escolhida por quem exporta). Cifra dos dados em repouso: ver ADR-007 (backlog).
   - O estado do bloqueio fica em localStorage "<prefixo>seg", FORA de estado.db e do backup: o verificador do PIN (alvo de força bruta de
     10^6) nunca vai para arquivo de backup, e restaurar um backup nunca liga, desliga nem derruba o PIN. estado.db.config.seguranca fica
     reservado e sempre {ativo:false} (o validador descarta o resto: um PIN em claro num backup é descartado, nunca gravado).
   - PIN: PBKDF2-SHA256, 600.000 iterações, sal de 16 bytes; guarda só sal, iterações e hash. Nunca o PIN.
   - Tentativas: a 5a falha seguida impõe espera (30 s, 1, 5, 15, 30 min). O contador é gravado ANTES de conferir (fechar a aba no meio
     da conferência não zera). Nunca apaga dados sozinho. Só um acerto zera.
   - Esqueci o PIN: sem porta dos fundos. O único caminho é apagar TUDO deste aparelho (inclusive cópia automática e resgates) e importar um backup.
   - Biometria: WebAuthn, autenticador da plataforma, userVerification "required". É atalho da tranca (o celular diz sim ou não); não cifra nada.
   - Backup cifrado: PBKDF2-SHA256 1.000.000 iterações, AES-256-GCM, sal 16 B, IV 12 B, cabeçalho autenticado (AAD), formato versionado. */
const SEGURANCA = { disponivel: !!(globalThis.crypto?.subtle), bio: null };
const PIN_SESSAO_KEY = 'zion_pin_sessao_ok';
function sessaoPinDestravada() {
    try {
        return sessionStorage.getItem(PIN_SESSAO_KEY) === '1';
    }
    catch {
        return false;
    }
}
function marcarSessaoPinDestravada(ativa) {
    try {
        if (ativa)
            sessionStorage.setItem(PIN_SESSAO_KEY, '1');
        else
            sessionStorage.removeItem(PIN_SESSAO_KEY);
    }
    catch { /* sessionStorage indisponível */ }
}
// a tranca (antes: bloqueado, ultimaAtividade, pinEmConferencia, pinDerivando, bioEmCurso)
const segurancaAtiva = () => { const e = segLer(); return !!(e && (e.pin || e.corrompido)); };
const senhaBackupLigada = () => segLer()?.backupSenha === true;
/* ---- biometria (WebAuthn, só atalho da tranca) ---- */
function lerBiometria() {
    biometria.disponivel().catch(() => false).then(v => { SEGURANCA.bio = !!v; }).then(() => {
        if (typeof reRenderConfig === 'function')
            reRenderConfig();
        if (typeof onbAtualizarBio === 'function')
            onbAtualizarBio();
        if (tela.route?.name === 'pin' && tela.route.params[0] === 'novo' && !estado.locked)
            renderSafe();
    });
}
function segBloquear__impl() {
    if (sessao.bloqueado)
        return;
    marcarSessaoPinDestravada(false);
    sessao.bloqueado = true;
    closeDlg();
    fecharConfirmacao();
    closeMenu({ devolverFoco: false }); // ZA-SEC-01: o dlgConfirm também não pode sobreviver à tranca
    recLimpar(); // SPEC-002: telas, código em memória e ticket da recuperação também não (um fluxo de recuperação nasce DEPOIS da tranca)
    document.body.classList.add('bloqueado');
    $('.app').inert = true;
    document.title = nomeApp() + ' bloqueado';
    segMostrarBloqueio();
}
function segLiberar__impl() {
    if (tela.lockTick !== null)
        clearInterval(tela.lockTick);
    marcarSessaoPinDestravada(true);
    sessao.bloqueado = false;
    sessao.ultimaAtividade = Date.now();
    document.body.classList.remove('bloqueado', 'oculto');
    $('.app').inert = false;
    $('#lockScr')?.remove();
    renderSafe();
    $('#view')?.focus({ preventScroll: true });
    recMigracaoAoLiberar(); // SPEC-002: quem já tinha PIN é convidada a gerar o código (com "Lembrar depois")
}
function segMostrarBloqueio(msg = '') {
    let el = $('#lockScr');
    if (!el) {
        el = document.createElement('div');
        el.id = 'lockScr';
        el.className = 'lock';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-labelledby', 'lockTit');
        document.body.appendChild(el);
    }
    const est = segLer();
    const bio = !!(est?.bio && SEGURANCA.bio !== false);
    el.innerHTML = `<div class="lock-card"><span class="lock-ic">${ICON.lock}</span><h1 id="lockTit">ZION Agenda bloqueado</h1>
    ${est?.corrompido ? `<p class="muted" style="margin:0">A configuração do bloqueio está ilegível neste aparelho.</p>` : `<p class="muted" style="margin:0">Digite o PIN de 6 números para abrir.</p>
    <form data-form="seg-lock" novalidate class="stack" style="text-align:left">${pinCamposHTML({ campos: [{ id: 'lockPin', name: 'pin', rotulo: 'PIN' }], bio })}
      <p class="err" id="lockErr" role="alert">${esc(msg)}</p><p class="err" id="lockEspera" aria-hidden="true"></p>
      <button class="btn primary block" id="lockOk" type="submit">${ICON.lock} Abrir</button></form>`}
    <button class="link" type="button" data-act="seg-esqueci" style="align-self:center">Esqueci o PIN</button></div>`;
    segAtualizarEspera();
    $('#lockPin')?.focus();
}
function segAtualizarEspera() {
    if (tela.lockTick !== null)
        clearInterval(tela.lockTick);
    const est = segLer();
    if (!est?.pin || segEsperaMs(est) <= 0)
        return;
    const tick = () => {
        const inp = $('#lockPin'), btn = $('#lockOk');
        if (!inp || !btn) {
            if (tela.lockTick !== null)
                clearInterval(tela.lockTick);
            return;
        }
        const ms = segEsperaMs(segLer() || { falhas: 0, ate: 0 });
        const scr = $('#lockScr');
        if (ms > 0) {
            inp.disabled = true;
            btn.disabled = true;
            if (scr)
                pinTravar(scr, true);
            const esp = $('#lockEspera');
            if (esp)
                esp.textContent = `Tente de novo em ${fmtEspera(ms)}.`;
        }
        else {
            if (tela.lockTick !== null)
                clearInterval(tela.lockTick);
            inp.disabled = false;
            btn.disabled = false;
            if (scr)
                pinTravar(scr, false);
            inp.value = '';
            pinAtualizar(inp);
            const esp = $('#lockEspera');
            if (esp)
                esp.textContent = '';
            const err = $('#lockErr');
            if (err)
                err.textContent = '';
            inp.focus();
        }
    };
    tick();
    tela.lockTick = setInterval(tick, 1000);
}
async function segTentarPinLock(pin) {
    if (sessao.pinEmConferencia)
        return;
    sessao.pinEmConferencia = true;
    const erro = (m) => { const e = $('#lockErr'); if (e)
        e.textContent = m; };
    try {
        if (!segurancaAtiva()) {
            segLiberar();
            return;
        } // o PIN foi desligado em outra aba
        const r = await segConferirPin(pin);
        if (r.ok) {
            segLiberar();
            return;
        }
        erro(r.curto || r.msg); // na espera, o tempo aparece uma vez só, na contagem (#lockEspera)
        const i = $('#lockPin');
        if (i) {
            i.value = '';
            pinAtualizar(i);
            i.focus();
        }
        segAtualizarEspera();
    }
    catch {
        erro('Não foi possível conferir o PIN agora. Tente de novo.');
    }
    finally {
        sessao.pinEmConferencia = false;
    }
}
async function segBioLock__impl() {
    if (sessao.bioEmCurso)
        return;
    const est = segLer();
    if (!est?.bio || est.corrompido)
        return;
    sessao.bioEmCurso = true;
    const erro = (m) => { const e = $('#lockErr'); if (e)
        e.textContent = m; };
    try {
        if (await bioVerificar(est.bio.id)) {
            cofre.registrarAcerto(est);
            segLiberar();
            return;
        }
        erro('A biometria não foi confirmada. Use o PIN.');
    }
    catch (er) {
        erro(er instanceof Error && er.name === 'NotAllowedError' ? 'Biometria cancelada. Use o PIN.' : 'Não foi possível usar a biometria. Use o PIN.');
    }
    finally {
        sessao.bioEmCurso = false;
    }
}
function segChecar__impl() {
    if (sessao.bloqueado)
        return;
    const est = segLer();
    if (!est || !(est.pin || est.corrompido))
        return;
    if (est.corrompido || (est.minutos > 0 && Date.now() - sessao.ultimaAtividade >= est.minutos * 60000))
        segBloquear();
}
function segurancaAoAbrir__impl() {
    lerBiometria();
    const est = segLer();
    if (segurancaAtiva() && (est?.corrompido || !sessaoPinDestravada()))
        segBloquear();
    setInterval(segChecar, 5000);
}
/* Campo de senha (ou PIN avulso): SEMPRE com o botão de mostrar/ocultar (regra do workspace). pin: delega ao teclado de PIN. */
function campoSenhaHTML({ id, name, rotulo, pin = false, auto = 'off', hint = '' }) {
    if (pin)
        return pinCamposHTML({ campos: [{ id, name, rotulo }] }); // PIN: teclado da tela (shell/teclado-pin.js); só a senha do backup usa o teclado do celular
    const dica = hint ? `<span class="hint" id="${id}Dica">${hint}</span>` : '';
    return `<div class="field"><label for="${id}">${esc(rotulo)}</label><div class="pw"><input id="${id}" name="${name}" type="password" autocomplete="${auto}" autocapitalize="off" spellcheck="false" ${hint ? `data-desc="${id}Dica" aria-describedby="${id}Dica"` : ''}>
    <button type="button" class="ibtn pw-eye" data-act="ver-senha" aria-label="Mostrar ${esc(rotulo)}" aria-pressed="false">${ICON.eye}</button></div>${dica}</div>`;
}
const minutosNome = (m) => (m === 0 ? 'Nunca (só ao abrir o app)' : m === 1 ? '1 minuto' : `${m} minutos`);
function blocoBloqueioHTML__impl() {
    if (!SEGURANCA.disponivel)
        return `<div id="blocoBloqueio" role="group" aria-labelledby="bloqTit"><h3 class="sub" id="bloqTit">Bloqueio do app com PIN <span class="pill" style="color:var(--text-muted)">Indisponível</span></h3></div>`;
    const est = segLer() || segNovo(), ativo = !!(est.pin || est.corrompido);
    const pill = (on, t1) => `<span class="pill" style="color:${on ? 'var(--fin-positive)' : 'var(--text-muted)'}">${on ? ICON.check : ''} ${t1}</span>`;
    const bioLinha = ativo && SEGURANCA.bio === true ? `<div class="field"><span class="lbl">Biometria</span>
      <div class="row">${est.bio ? `${pill(true, 'Ligada')}<button class="btn ghost" data-act="seguranca-bio" id="bioBtn">Desligar biometria</button>` : `<button class="btn ghost" data-act="seguranca-bio" id="bioBtn">${ICON.fingerprint} Ativar biometria</button>`}</div></div>` : '';
    const rc = recuperacao.consulta.estado();
    const recLinha = ativo ? `<div class="field"><span class="lbl">Código de recuperação</span><div class="row">${rc.temCodigo ? pill(true, 'Gerado') : `<span class="pill" style="color:var(--text-muted)">Não gerado</span>`}<button class="btn ghost" data-act="rec-gerar" id="recGerar">${ICON.shield} ${rc.temCodigo ? 'Gerar novo código' : 'Gerar código'}</button></div></div>
      ${SEGURANCA.bio === true ? `<div class="field"><span class="lbl">Recuperar o PIN com a biometria</span><div class="row">${rc.bioRecuperacao ? pill(true, 'Ligada') : `<span class="pill" style="color:var(--text-muted)">Desligada</span>`}<button class="btn ghost" data-act="rec-bio-config" id="recBioBtn">${rc.bioRecuperacao ? 'Desligar' : `${ICON.fingerprint} Ligar`}</button></div>
        <span class="hint">Ligada, qualquer digital cadastrada neste celular pode criar um PIN novo.</span></div>` : ''}` : '';
    const pinParte = !ativo ? `<button class="btn primary" data-act="seguranca-config" id="pinAtivar">${ICON.lock} Ativar PIN</button>`
        : `<div class="field"><label for="segMin">Bloquear sozinho depois de</label><select id="segMin" data-act-change="seg-minutos">${MINUTOS_OPCOES.map(m => `<option value="${m}" ${m === est.minutos ? 'selected' : ''}>${minutosNome(m)}</option>`).join('')}</select></div>
      ${bioLinha}
      ${recLinha}
      <div class="cfg-acoes" style="margin-top:12px"><button class="btn ghost" data-act="seguranca-bloquear" id="pinBloquear">${ICON.lock} Bloquear agora</button><button class="btn ghost" data-act="seguranca-trocar" id="pinTrocar">Trocar PIN</button><button class="btn danger" data-act="seguranca-desligar" id="pinDesligar">Desligar o PIN</button></div>`;
    return `<div id="blocoBloqueio" role="group" aria-labelledby="bloqTit"><h3 class="sub" id="bloqTit">Bloqueio do app com PIN ${ativo ? pill(true, 'Ligado') : `<span class="pill" style="color:var(--text-muted)">Desligado</span>`}</h3>${pinParte}
    <h3 class="sub" id="bakSenhaTit">Backup com senha ${est.backupSenha ? pill(true, 'Ligado') : `<span class="pill" style="color:var(--text-muted)">Desligado</span>`}</h3>
    <button class="btn ghost" data-act="seguranca-backup-senha" id="bakSenhaBtn">${est.backupSenha ? 'Desligar backup com senha' : `${ICON.lock} Ativar backup com senha`}</button></div>`;
}
function segurancaConfigurar__impl() {
    if (!SEGURANCA.disponivel) {
        toast('Este navegador não permite o PIN.');
        return;
    }
    closeDlg();
    if (segurancaAtiva()) {
        location.hash = '#/pin/trocar';
        return;
    }
    location.hash = '#/pin/ativar';
}
function dlgPinNovo() {
    closeDlg();
    location.hash = '#/pin/novo';
}
function dlgTrocarPin() {
    closeDlg();
    location.hash = '#/pin/trocar';
}
function segurancaDesativar__impl() {
    if (!segurancaAtiva())
        return;
    closeDlg();
    location.hash = '#/pin/desligar';
}
function dlgEsqueciPin() { recAbrirEsqueci(); } // as três saídas (SPEC-002): código, biometria e, por último, apagar tudo
function dlgBackupSenhaCiente() {
    openDlg('Ligar o backup com senha', `<div class="form-grid"><p style="margin:0">Com isto ligado, cada backup exportado sai <b>embaralhado</b> e só abre com uma senha que você escolhe na hora de exportar.</p>
    <ul class="lista-simples"><li><b>Se você esquecer a senha</b>, aquele arquivo de backup nunca mais abre, para ninguém, nem para a Systekna.</li><li>A senha <b>não é o PIN</b>. São duas coisas separadas.</li><li>Importar um backup com senha pede a senha. Backups antigos, sem senha, continuam abrindo.</li></ul>
    <label class="check"><input type="checkbox" name="ciente"> <span>Entendi: sem a senha, o arquivo de backup não abre, e a senha do backup não é o PIN.</span></label></div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Ligar</button>`, 'data-form="seg-backup-ciente"');
}
/* ---------- Bloqueio do app: eventos e formulários (v0.5.0 parte 2) ---------- */
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, () => { if (!sessao.bloqueado)
    sessao.ultimaAtividade = Date.now(); }, { capture: true, passive: true }));
document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
        if (segurancaAtiva()) {
            fecharConfirmacao();
            document.body.classList.add('oculto');
        }
    }
    else {
        document.body.classList.remove('oculto');
        segChecar();
    }
});
addEventListener('pageshow', e => { if (e.persisted)
    segChecar(); });
addEventListener('storage', e => {
    if (e.storageArea === localStorage && e.key === SEG_REC_KEY) {
        recuperacao.emissor.invalidar();
        if (!sessao.bloqueado && tela.route?.name === 'config' && !dlg.open && !estado.locked)
            renderSafe();
        return;
    } // SPEC-002: o código mudou em outra aba: o ticket não vale mais
    if (e.storageArea !== localStorage || e.key !== SEG_KEY)
        return;
    if (sessao.bloqueado && !segurancaAtiva())
        segLiberar();
    else if (!sessao.bloqueado && tela.route?.name === 'config' && !dlg.open && !estado.locked)
        renderSafe();
});
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && dlg.open) {
        const drop = dlg.querySelector('#pServDrop');
        if (drop && !drop.hidden) {
            e.preventDefault();
            e.stopPropagation();
            profServToggle(false);
            dlg.querySelector('#pServBtn')?.focus();
        }
    }
});
document.addEventListener('input', e => { const t = e.target; if (t instanceof HTMLInputElement && t.dataset?.pin) {
    const l = t.value.replace(/\D/g, '').slice(0, 6);
    if (l !== t.value)
        t.value = l;
    if (t.id === 'lockPin' && l.length === 6)
        t.form?.requestSubmit();
} });
function alternarSenha(btn) {
    const inp = btn.parentElement?.querySelector('input');
    if (!inp)
        return;
    const ver = inp.type === 'password', rot = (btn.getAttribute('aria-label') || '').replace(/^(Mostrar|Ocultar)/, '');
    inp.type = ver ? 'text' : 'password';
    btn.innerHTML = ver ? ICON.eyeOff : ICON.eye;
    btn.setAttribute('aria-pressed', String(ver));
    btn.setAttribute('aria-label', (ver ? 'Ocultar' : 'Mostrar') + rot);
    inp.focus();
}
const segTrava = (f, on) => f.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = on; });
const segStatus = (t) => { const s = $('#segStatus'); if (s)
    s.textContent = t; };
const gravarPinNovo = (pin, opcoes) => definirPin.executar(pin, opcoes);
/** Grava o PIN (com o código, se a pessoa conferiu; sem, se escolheu "Fazer depois") e a biometria. SPEC-002: a biometria como recuperação usa credencial COM chave pública. */
async function concluirCriacaoPin({ pin, palavras, bio, bioRec, ok, okBio, falhaBio }) {
    if (palavras)
        await recuperacao.ativarComCodigo.executar({ pin, palavras });
    else
        await gravarPinNovo(pin);
    marcarSessaoPinDestravada(true);
    sessao.ultimaAtividade = Date.now();
    if (!bio)
        return ok;
    try {
        if (bioRec) {
            const cred = await biometria.criarComChave();
            if (!(await biometria.verificarAssinado(cred.id, cred)))
                return falhaBio;
            return recuperacao.bioConfig.registrar(cred).ok ? okBio + ' A biometria também recupera o PIN.' : falhaBio;
        }
        const id = await bioCriar();
        if (await bioVerificar(id)) {
            const atual = segLer();
            if (atual?.pin && !atual.corrompido) {
                segGravar({ ...atual, bio: { id } });
                return okBio;
            }
        }
        return falhaBio;
    }
    catch {
        return falhaBio;
    }
}
/* Formulários que rodam com o app trancado: o PIN, o "Esqueci" e os passos da recuperação (cada um exige o fluxo e o ticket: recuperacao.js). */
const SEG_FORMS_TRANCADO = new Set(['seg-lock', 'seg-esqueci', 'rec-codigo', 'rec-pin', 'rec-conferir']);
const SEG_FORMS = {
    async 'seg-ciente'(f, fd) {
        if (fd.getAll('ciente').length < 4)
            throw falha('Marque as quatro caixas para confirmar que você entendeu.', 'ciente');
        dlgPinNovo();
    },
    async 'seg-pin-novo'(f, fd) {
        if (segurancaAtiva())
            throw falha('Já existe um PIN neste aparelho. Para mudar, use "Trocar PIN" nas Configurações.');
        const pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || '');
        const m = validarPinNovo(pin);
        if (m)
            throw falha(m, 'pin');
        if (pin !== pin2)
            throw falha('Os dois PIN não são iguais. Digite de novo.', 'pin2');
        const bio = !!fd.get('ativarBio') && SEGURANCA.bio === true, bioRec = bio && !!fd.get('recuperarBio');
        recIniciarCriacao({ pin, aoConcluir: async (palavras) => {
                const msg = await concluirCriacaoPin({ pin, palavras, bio, bioRec, ok: 'PIN ativado. O app vai pedir o PIN ao abrir.', okBio: 'PIN e biometria ativados.', falhaBio: 'PIN ativado. A biometria não foi confirmada e pode ser ligada em Configurações.' });
                closeDlg();
                location.hash = '#/config';
                renderSafe();
                toast(msg);
            } });
    },
    async 'seg-pin-trocar'(f, fd) {
        const r = await segConferirPin(String(fd.get('atual') || ''));
        if (!r.ok)
            throw falha(r.msg, 'atual');
        const pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || '');
        const m = validarPinNovo(pin);
        if (m)
            throw falha(m, 'pin');
        if (pin !== pin2)
            throw falha('Os dois PIN não são iguais. Digite de novo.', 'pin2');
        await gravarPinNovo(pin, { troca: true });
        closeDlg();
        location.hash = '#/config';
        renderSafe();
        toast('PIN trocado');
    },
    async 'seg-pin-desligar'(f, fd) {
        const r = await segConferirPin(String(fd.get('atual') || ''));
        if (!r.ok)
            throw falha(r.msg, 'atual');
        desligarPin.executar();
        closeDlg();
        location.hash = '#/config';
        renderSafe();
        toast('PIN desligado');
    },
    async 'onb-usuario'(f, fd) {
        const est = String(fd.get('estabelecimento') || '').trim();
        const usr = String(fd.get('usuario') || '').trim();
        if (est.length < 2)
            throw falha('Informe o nome do estúdio ou negócio.', 'estabelecimento');
        if (usr.length < 2)
            throw falha('Informe quem vai usar o aplicativo.', 'usuario');
        tx(() => { Object.assign(estado.db.config, { estabelecimento: est.slice(0, 60), usuario: usr.slice(0, 60) }); });
        renderChrome();
        mostrarPrimeiroAcesso(2);
    },
    async 'onb-pin'(f, fd) {
        if (segurancaAtiva())
            throw falha('Já existe um PIN neste aparelho. Para mudar, use "Trocar PIN" nas Configurações.');
        const pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || '');
        const m = validarPinNovo(pin);
        if (m)
            throw falha(m, 'pin');
        if (pin !== pin2)
            throw falha('Os dois PIN não são iguais. Digite de novo.', 'pin2');
        const bio = !!fd.get('ativarBio') && SEGURANCA.bio === true, bioRec = bio && !!fd.get('recuperarBio');
        recIniciarCriacao({ pin, aoConcluir: async (palavras) => {
                const msg = await concluirCriacaoPin({ pin, palavras, bio, bioRec, ok: 'Tudo pronto! PIN ativado.', okBio: 'Tudo pronto! PIN e biometria ativados.', falhaBio: 'PIN ativado. Você pode ativar a biometria depois em Configurações.' });
                fecharPrimeiroAcesso(true);
                toast(msg);
            } });
    },
    async 'seg-backup-ciente'(f, fd) {
        if (!fd.get('ciente'))
            throw falha('Marque a caixa para confirmar que você entendeu.', 'ciente');
        backupSenha.ligar();
        closeDlg();
        renderSafe();
        toast('Backup com senha ligado');
    },
    async 'seg-exportar'(f, fd) {
        const s = String(fd.get('senha') || ''), s2 = String(fd.get('senha2') || ''), p = tela.exportPendente;
        if (!p)
            throw new Error('Esta janela de senha expirou. Feche e exporte de novo.');
        const m = validarSenhaBackup(s);
        if (m)
            throw falha(m, 'senha');
        if (s !== s2)
            throw falha('As duas senhas não são iguais. Digite de novo.', 'senha2');
        segStatus('Embaralhando o backup... isto leva alguns segundos.');
        let env;
        try {
            env = await cifrarBackup(p.texto, s);
        }
        catch (er) {
            segStatus('');
            throw new Error(er instanceof ErroBackup ? er.message : 'Não foi possível cifrar o backup neste navegador. Nada foi baixado.');
        }
        baixar(env, p.nome);
        p.feito = true;
        closeDlg();
        p.depois?.(true);
        p.res(true);
    },
    async 'seg-importar'(f, fd) {
        const s = String(fd.get('senha') || ''), p = tela.importPendente;
        if (!p)
            throw new Error('Esta janela de senha expirou. Feche e importe de novo.');
        if (!s)
            throw falha('Digite a senha do backup.', 'senha');
        segStatus('Abrindo o backup... isto leva alguns segundos.');
        let texto;
        try {
            texto = await cifraBackup.decifrar(p.env, s);
        }
        catch (er) {
            segStatus('');
            if (er instanceof ErroBackup && er.senhaErrada)
                throw falha('Senha incorreta, ou o arquivo foi alterado. Confira a senha e tente de novo.', 'senha');
            throw er;
        }
        p.feito = true;
        closeDlg();
        p.res(texto);
    },
    async 'seg-esqueci'(f, fd) {
        if (!fd.get('ciente'))
            throw falha('Marque a caixa para confirmar que você entendeu.', 'ciente');
        if (String(fd.get('confirma') || '').trim() !== 'APAGAR')
            throw falha('Digite APAGAR, em letras maiúsculas, para confirmar.', 'confirma');
        apagarTudoPorEsquecimento();
        location.hash = '#/agenda';
        location.reload();
    },
    async 'seg-lock'(f, fd) { await segTentarPinLock(String(fd.get('pin') || '')); }
};
document.addEventListener('submit', async (e) => {
    const f = e.target;
    if (!(f instanceof HTMLFormElement))
        return;
    const kind = f.dataset?.form;
    if (!kind || !Object.hasOwn(SEG_FORMS, kind))
        return;
    e.preventDefault();
    if (f.dataset.enviando)
        return;
    f.dataset.enviando = '1';
    segTrava(f, true);
    try {
        if (sessao.bloqueado && !SEG_FORMS_TRANCADO.has(kind))
            throw new Error('O app está trancado. Digite o PIN primeiro.');
        await SEG_FORMS[kind](f, new FormData(f));
    }
    catch (er) {
        const msg = er instanceof Error ? er.message : String(er);
        const campo = typeof er === 'object' && er !== null && 'campo' in er && typeof er.campo === 'string' ? er.campo : undefined;
        if (kind === 'seg-lock') {
            const x = $('#lockErr');
            if (x)
                x.textContent = msg;
        }
        else
            formErr(f, msg, campo);
    }
    finally {
        delete f.dataset.enviando;
        segTrava(f, false);
        if (kind === 'seg-lock')
            segAtualizarEspera();
    }
});
dlg.addEventListener('close', () => {
    if (dlg.open)
        return; // este close é de um diálogo anterior: já há outro aberto (talvez o da senha), que não pode ser cancelado por ele
    limparDlg();
    const ex = tela.exportPendente, im = tela.importPendente;
    if (ex && !ex.feito)
        ex.res(false);
    if (im && !im.feito)
        im.rej(new ErroBackup('Importação cancelada. Nada foi alterado.', { cancelado: true }));
    if (tela.exportPendente === ex)
        tela.exportPendente = null;
    if (tela.importPendente === im)
        tela.importPendente = null;
    tela.planPendente = null;
});
function segBioAlternar() {
    if (sessao.bioEmCurso)
        return;
    const situacao = biometriaAlternar.estadoAtual();
    if (situacao === 'sem-pin')
        return;
    if (situacao === 'ligada') {
        if (!biometriaAlternar.desligar()) {
            toast('Não foi possível gravar a alteração.');
            return;
        }
        renderSafe();
        toast('Biometria desligada');
        return;
    }
    sessao.bioEmCurso = true;
    (async () => {
        try {
            if (await biometriaAlternar.ativar() === 'pin-inativo') {
                toast('O PIN não está mais ativo. Nada foi alterado.');
                return;
            }
            renderSafe();
            toast('Biometria ativada. O PIN continua valendo.');
        }
        catch (er) {
            toast(er instanceof Error && er.name === 'NotAllowedError' ? 'Biometria cancelada. Nada foi alterado.' : 'Não foi possível ativar a biometria neste aparelho. Continue usando o PIN.');
        }
        finally {
            sessao.bioEmCurso = false;
        }
    })();
}
async function segBackupSenhaAlternar() {
    const est = segLer();
    if (est?.backupSenha) {
        if (!(await dlgConfirmar({ titulo: 'Desligar backup com senha', mensagem: 'Desligar o backup com senha? Os próximos backups saem sem senha. Backups antigos com senha continuam pedindo a senha para abrir.', confirmar: 'Desligar', perigo: true })))
            return;
        if (!backupSenha.desligar()) {
            toast('Não foi possível gravar a alteração.');
            return;
        }
        renderSafe();
        toast('Backup com senha desligado');
        return;
    }
    if (!SEGURANCA.disponivel) {
        toast('Este navegador não permite o backup com senha.');
        return;
    }
    dlgBackupSenhaCiente();
}
registrar({ SEGURANCA, segurancaAtiva, senhaBackupLigada, lerBiometria, segBloquear: segBloquear__impl, segLiberar: segLiberar__impl, segMostrarBloqueio, segAtualizarEspera, segTentarPinLock, segBioLock: segBioLock__impl, segChecar: segChecar__impl, segurancaAoAbrir: segurancaAoAbrir__impl, campoSenhaHTML, minutosNome, blocoBloqueioHTML: blocoBloqueioHTML__impl, segurancaConfigurar: segurancaConfigurar__impl, dlgPinNovo, dlgTrocarPin, segurancaDesativar: segurancaDesativar__impl, dlgEsqueciPin, dlgBackupSenhaCiente, alternarSenha, segTrava, segStatus, gravarPinNovo, SEG_FORMS, segBioAlternar, segBackupSenhaAlternar });
