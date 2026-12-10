// @ts-nocheck
// Módulo de interface (SPEC-002): controllers/recuperacao. Recuperação do PIN por 8 palavras, Hash SHA-256, QR Code, PDF gerado e biometria assinada.
// Tudo que mostra ou digita segredo vive no overlay #recScr, SEM rota (nada de segredo em location.hash) e é apagado ao bloquear (ZA-SEC-01).
import { CodigoDeRecuperacao } from '../../domain/seguranca/codigo-recuperacao.js';
import { $, ICON, SEG_FORMS, SEGURANCA, baixar, closeDlg, dlg, esc, estado, falha, openDlg, pinCamposHTML, recuperacao, registrar, renderAlertas, renderSafe, segConferirPin, segLiberar, sessao, toast, today, validarPinNovo } from '../contexto.js';
/** Estado do fluxo em andamento. Só na memória; vira null ao concluir, cancelar, bloquear ou sair do app. */
let fluxo = null;
let pararCamAtiva = null;
function encerrarCamera() {
    if (typeof pararCamAtiva === 'function') {
        try {
            pararCamAtiva();
        }
        catch { }
        pararCamAtiva = null;
    }
}
function cartao(html, rotuloFoco) {
    let el = $('#recScr');
    if (!el) {
        el = document.createElement('div');
        el.id = 'recScr';
        el.className = 'lock';
        el.setAttribute('role', 'dialog');
        el.setAttribute('aria-modal', 'true');
        el.setAttribute('aria-labelledby', 'recTit');
        document.body.appendChild(el);
    }
    $('.app').inert = true;
    el.innerHTML = `<div class="lock-card rec-card">${html}</div>`;
    const alvo = el.querySelector(rotuloFoco || 'input:not([readonly]), textarea, button.primary');
    alvo?.focus();
}
const cabeca = (icone, titulo, sub = '') => `<span class="lock-ic">${icone}</span><h1 id="recTit">${esc(titulo)}</h1>${sub ? `<p class="muted" style="margin:0">${sub}</p>` : ''}`;
/** Apaga as telas, o ticket e tudo o que estava na memória (inclusive o código e a câmera). Chamado ao bloquear, ao sair do app e ao concluir. */
function recLimpar() {
    encerrarCamera();
    fluxo = null;
    recuperacao.emissor.invalidar();
    const el = $('#recScr');
    if (!el)
        return;
    el.remove();
    if (!sessao.bloqueado && !$('#onbScr'))
        $('.app').inert = false;
}
const emRecuperacao = () => !!fluxo && fluxo.tipo === 'recuperacao';
const exigirFluxo = () => { if (!fluxo)
    throw new Error('Esta tela expirou. Comece de novo.'); if (sessao.bloqueado && !emRecuperacao())
    throw new Error('O app está trancado. Digite o PIN primeiro.'); return fluxo; };
/* ---------- 1) Esqueci o PIN: as três saídas ---------- */
function recAbrirEsqueci() {
    const est = recuperacao.consulta.estado();
    const bio = recuperacao.porBio.disponivel() && SEGURANCA.bio !== false;
    openDlg('Esqueci o PIN', `<div class="form-grid"><p style="margin:0">Escolha como voltar a usar o app neste celular. Os dados só são apagados na última opção.</p>
    <div class="rec-saida"><button type="button" class="btn primary block" data-act="rec-codigo-abrir"${est.temCodigo ? '' : ' disabled'}>${ICON.shield} Usar meu código de recuperação</button>
      ${est.temCodigo ? '<span class="hint">Aceita as 8 palavras, o Hash SHA-256, o QR Code ou o PDF gerado.</span>' : '<span class="hint">Você ainda não gerou um código neste celular.</span>'}</div>
    ${bio ? `<div class="rec-saida"><button type="button" class="btn ghost block" data-act="rec-bio-usar">${ICON.fingerprint} Usar a biometria do celular</button>
      <span class="hint">Qualquer digital cadastrada neste celular poderá criar um PIN novo. Se outras pessoas têm digital aqui, use o código.</span></div>` : ''}
    <section class="rec-ultimo"><h3 style="margin:8px 0 0">Último recurso: apagar tudo e importar o backup</h3>
    <p style="margin:6px 0">Apaga <b>todos os dados deste aparelho</b> (clientes, agendamentos, caixa, comissões, configurações e a cópia automática). Depois, <b>importe um backup</b>.</p>
    <p class="aviso" style="margin:0"><b>Sem um arquivo de backup, os dados não voltam.</b> Se você acha que lembra do PIN, cancele e tente de novo: nada é apagado sem a sua confirmação.</p>
    <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que isto apaga tudo deste celular e que só um backup traz os dados de volta.</span></label>
    <div class="field"><label for="esqTxt">Digite APAGAR para confirmar</label><input id="esqTxt" name="confirma" autocomplete="off" autocapitalize="characters" spellcheck="false"></div></section>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger solid" type="submit">${ICON.trash} Apagar tudo e recomeçar</button>`, 'data-form="seg-esqueci"');
}
function telaCodigoEntrada() {
    encerrarCamera();
    const temCam = !!recuperacao.leitor?.suportaCameraQr?.();
    cartao(`${cabeca(ICON.shield, 'Recuperar acesso', 'Informe as 8 palavras ou o Hash SHA-256, leia o QR Code ou importe o PDF gerado.')}
    <form data-form="rec-codigo" novalidate class="stack" style="text-align:left">
      <div class="field"><label for="recCodigo">8 palavras ou Hash SHA-256</label><textarea id="recCodigo" name="codigo" rows="3" placeholder="Digite as 8 palavras na ordem ou cole o Hash SHA-256 (64 caracteres)" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done"></textarea>
        <span class="hint">Nas 8 palavras, pode digitar só as 4 primeiras letras de cada uma. No Hash, espaços e quebras são ignorados.</span></div>
      <div class="rec-import-bar">
        <button type="button" class="btn ghost" data-act="rec-pdf-abrir">${ICON.file} Importar PDF gerado</button>
        <button type="button" class="btn ghost" data-act="rec-qr-arquivo">${ICON.qr} Ler QR Code (arquivo)</button>
        ${temCam ? `<button type="button" class="btn ghost" data-act="rec-qr-cam">${ICON.qr} Escanear QR na câmera</button>` : ''}
      </div>
      <div id="recCamBox" class="rec-cam-box" hidden>
        <video id="recCamVid" playsinline muted></video>
        <button type="button" class="btn ghost block" data-act="rec-qr-parar">Fechar câmera</button>
      </div>
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><button type="button" class="btn ghost" data-act="rec-cancelar">Cancelar</button><button class="btn primary" type="submit">Continuar</button></div></form>`);
}
function telaPinNovo() {
    const bio = fluxo.via === 'bio';
    cartao(`${cabeca(ICON.lock, 'Crie um PIN novo', bio ? 'A biometria foi confirmada. Escolha 6 números novos. O seu código de recuperação continua o mesmo.' : 'O código está certo. Escolha 6 números novos. Depois você recebe um código novo.')}
    <form data-form="rec-pin" novalidate class="stack" style="text-align:left">${pinCamposHTML({ campos: [{ id: 'recPin', name: 'pin', rotulo: 'PIN novo' }, { id: 'recPin2', name: 'pin2', rotulo: 'Repita o PIN' }] })}
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><button type="button" class="btn ghost" data-act="rec-cancelar">Cancelar</button><button class="btn primary" type="submit">${ICON.lock} Continuar</button></div></form>`, '#recPin');
}
function telaCodigoMostrar() {
    const f = fluxo;
    const aviso = f.tipo === 'recuperacao' ? '<p class="aviso" style="margin:0">O código anterior <b>deixou de valer</b>. Anote este agora.</p>' : '';
    const qrSvg = typeof recuperacao.svgQrDe === 'function' ? recuperacao.svgQrDe(f.palavras) : '';
    cartao(`${cabeca(ICON.shield, 'Seu código de recuperação', 'Guarde fora do celular: você recupera pelas 8 palavras, Hash SHA-256, QR Code ou PDF.')}
    ${aviso}<ol class="rec-palavras" aria-label="Código de recuperação">${f.palavras.map(p => `<li>${esc(p)}</li>`).join('')}</ol>
    <div class="rec-meios-box">
      <div class="rec-qr-frame" id="recQrBox">${qrSvg}</div>
      <div class="rec-hash-meta">
        <span class="rec-hash-lbl">Hash SHA-256 das 8 palavras</span>
        <p class="rec-hash-val" id="recHashVal">Calculando hash...</p>
      </div>
    </div>
    <div class="rec-downloads">
      <button type="button" class="btn ghost block" data-act="rec-pdf">${ICON.down} Baixar PDF completo</button>
      <button type="button" class="btn ghost block" data-act="rec-qr">${ICON.qr} Baixar QR Code (.svg)</button>
    </div>
    <p class="hint" style="margin:0">Quem tiver estas 8 palavras, o Hash, o QR Code ou o PDF pode trocar o seu PIN: trate como uma chave. Imprima e apague o arquivo do celular. Ninguém, nem a Systekna, consegue mostrar o código de novo.</p>
    <div class="pin-screen-actions"><button type="button" class="btn ghost" data-act="rec-cancelar">Cancelar</button>${f.podeAdiar ? '<button type="button" class="btn ghost" data-act="rec-depois">Fazer depois</button>' : ''}<button class="btn primary" data-act="rec-conferir">Anotei, conferir</button></div>
    ${f.podeAdiar ? '<p class="hint" style="margin:0">Sem o código, se você esquecer o PIN será preciso apagar os dados do celular e importar um backup.</p>' : ''}`, 'button.primary');
    if (typeof recuperacao.hashDe === 'function') {
        const palavrasRef = f.palavras;
        recuperacao.hashDe(palavrasRef).then(h => {
            if (fluxo?.palavras !== palavrasRef)
                return;
            const el = $('#recHashVal');
            if (el)
                el.textContent = h;
        }).catch(() => { });
    }
}
function telaConferencia(erro = '') {
    const f = fluxo;
    cartao(`${cabeca(ICON.check, 'Confira o código', `Olhe o seu papel e digite as palavras ${f.posicoes.map(p => `nº ${p + 1}`).join(', ')}.`)}
    <form data-form="rec-conferir" novalidate class="stack" style="text-align:left">
      ${f.posicoes.map((p, i) => `<div class="field"><label for="recC${i}">Palavra nº ${p + 1}</label><input id="recC${i}" name="c${i}" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></div>`).join('')}
      <p class="err" role="alert">${esc(erro)}</p>
      <div class="pin-screen-actions"><button type="button" class="btn ghost" data-act="rec-rever">Ver o código de novo</button><button class="btn primary" type="submit">Conferir</button></div></form>`, '#recC0');
}
/* ---------- 2) migração e "gerar novo código" (PIN atual; código atual se a última recuperação foi por biometria) ---------- */
function telaPinAtual(titulo, sub, { podeAdiar, exigeCodigo }) {
    cartao(`${cabeca(ICON.shield, titulo, sub)}
    <form data-form="rec-migrar" novalidate class="stack" style="text-align:left">${pinCamposHTML({ campos: [{ id: 'recPinAtual', name: 'atual', rotulo: 'PIN atual' }] })}
      ${exigeCodigo ? `<div class="field"><label for="recCodAtual">Chave de recuperação atual (8 palavras ou Hash SHA-256)</label><textarea id="recCodAtual" name="codigoAtual" rows="2" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></textarea>
        <span class="hint">A última recuperação foi por biometria. Para trocar o código, é preciso o código atual.</span></div>` : ''}
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions">${podeAdiar ? '<button type="button" class="btn ghost" data-act="rec-adiar">Lembrar depois</button>' : '<button type="button" class="btn ghost" data-act="rec-cancelar">Cancelar</button>'}<button class="btn primary" type="submit">Gerar o código</button></div></form>`, '#recPinAtual');
}
function recMigracaoAoLiberar() {
    if (fluxo || sessao.bloqueado || !SEGURANCA.disponivel)
        return;
    if ($('#onbScr') || !recuperacao.consulta.estado().precisaMigrar)
        return;
    fluxo = { tipo: 'migracao', podeAdiar: true };
    telaPinAtual('Proteja o seu PIN', 'Gere o seu código de recuperação: se esquecer o PIN, você volta a usar o app sem perder os dados. Informe o PIN atual para começar.', { podeAdiar: true, exigeCodigo: false });
}
function recGerarNovoCodigo() {
    if (fluxo || sessao.bloqueado)
        return;
    const e = recuperacao.consulta.estado();
    if (!e.pinAtivo)
        return;
    fluxo = { tipo: e.temCodigo ? 'regenerar' : 'migracao', podeAdiar: false, exigeCodigo: e.viaBio };
    telaPinAtual(e.temCodigo ? 'Gerar um novo código' : 'Gerar o código de recuperação', e.temCodigo ? 'O código atual deixa de valer assim que o novo for conferido.' : 'Informe o PIN atual para começar.', { podeAdiar: false, exigeCodigo: e.viaBio });
}
/* ---------- 3) biometria como recuperação (Configurações) ---------- */
function recLigarBio() {
    if (fluxo || sessao.bloqueado)
        return;
    if (recuperacao.consulta.estado().bioRecuperacao) { // desligar não pede PIN: só reduz o poder da biometria
        if (!recuperacao.bioConfig.desligar()) {
            toast('Não foi possível gravar a alteração.');
            return;
        }
        renderSafe();
        toast('Recuperação por biometria desligada');
        return;
    }
    fluxo = { tipo: 'bio-ligar' };
    cartao(`${cabeca(ICON.fingerprint, 'Recuperar o PIN com a biometria', 'Atenção antes de ligar.')}
    <p class="aviso" style="margin:0"><b>Qualquer digital ou rosto cadastrado neste celular poderá criar um PIN novo</b> e tomar o bloqueio do app. Só ligue se só você tem biometria cadastrada neste aparelho. O código de recuperação é a opção mais segura.</p>
    <form data-form="rec-bio-ligar" novalidate class="stack" style="text-align:left">${pinCamposHTML({ campos: [{ id: 'recPinBio', name: 'atual', rotulo: 'PIN atual' }] })}
      <label class="check"><input type="checkbox" name="ciente"> <span>Entendi que qualquer biometria cadastrada neste celular poderá trocar o meu PIN.</span></label>
      <p class="err" role="alert"></p>
      <div class="pin-screen-actions"><button type="button" class="btn ghost" data-act="rec-cancelar">Cancelar</button><button class="btn primary" type="submit">${ICON.fingerprint} Ligar e confirmar</button></div></form>`, '#recPinBio');
}
/* ---------- 4) criação do PIN (tela do PIN e primeiro acesso): código, conferência, "fazer depois" ---------- */
/** @param {{pin: string, aoConcluir: (palavras: string[]|null) => Promise<void>}} p palavras=null quando a pessoa escolheu "Fazer depois" */
function recIniciarCriacao({ pin, aoConcluir }) {
    if (fluxo)
        recLimpar();
    const g = recuperacao.gerar.preparar();
    fluxo = { tipo: 'criacao', pin, palavras: g.palavras, posicoes: g.posicoes, podeAdiar: true, aoConcluir };
    telaCodigoMostrar();
}
/* ---------- conclusão ---------- */
async function finalizar() {
    const f = fluxo;
    if (f.tipo === 'criacao') {
        const fn = f.aoConcluir, palavras = f.palavras;
        recLimpar();
        try {
            await fn(palavras);
        }
        catch (er) {
            toast(er?.message || 'Não foi possível concluir.');
        }
        return;
    }
    if (f.tipo === 'recuperacao') {
        const r = await recuperacao.concluir.executar({ ticket: f.ticket, pin: f.pin, palavras: f.via === 'codigo' ? f.palavras : null });
        if (!r.ok)
            throw new Error(r.msg);
        const via = r.via;
        recLimpar();
        sessao.pinEmConferencia = false;
        segLiberar();
        toast(via === 'codigo' ? 'PIN redefinido. O código novo já vale.' : 'PIN redefinido pela biometria. O seu código de recuperação continua o mesmo.');
        return;
    }
    // migracao / regenerar
    const r = await recuperacao.cadastrar.executar({ palavras: f.palavras, pin: f.pinAtual, codigoAtual: f.codigoAtual || '' });
    if (!r.ok)
        throw new Error(r.msg);
    recLimpar();
    renderSafe();
    renderAlertas();
    toast('Código de recuperação guardado. Mantenha o papel em lugar seguro.');
}
const Forms = {
    async 'rec-codigo'(f, fd) {
        exigirFluxo();
        const r = await recuperacao.porCodigo.executar(String(fd.get('codigo') || ''));
        if (!r.ok)
            throw falha(r.msg, 'codigo');
        fluxo.ticket = r.ticket;
        fluxo.via = 'codigo';
        telaPinNovo();
    },
    async 'rec-pin'(f, fd) {
        exigirFluxo();
        const pin = String(fd.get('pin') || ''), pin2 = String(fd.get('pin2') || '');
        const m = validarPinNovo(pin);
        if (m)
            throw falha(m, 'pin');
        if (pin !== pin2)
            throw falha('Os dois PIN não são iguais. Digite de novo.', 'pin2');
        fluxo.pin = pin;
        if (fluxo.via === 'bio') {
            await finalizar();
            return;
        } // pela biometria o código NÃO muda: sem código novo
        const g = recuperacao.gerar.preparar();
        fluxo.palavras = g.palavras;
        fluxo.posicoes = g.posicoes;
        fluxo.podeAdiar = false;
        telaCodigoMostrar();
    },
    async 'rec-conferir'(f, fd) {
        exigirFluxo();
        const dig = fluxo.posicoes.map((_, i) => String(fd.get('c' + i) || ''));
        if (!CodigoDeRecuperacao.conferir(fluxo.palavras, fluxo.posicoes, dig)) {
            telaConferencia('Alguma palavra não confere com o código mostrado. Olhe o seu papel e tente de novo, ou veja o código outra vez.');
            return;
        }
        await finalizar();
    },
    async 'rec-migrar'(f, fd) {
        exigirFluxo();
        const pin = String(fd.get('atual') || ''), cod = String(fd.get('codigoAtual') || '');
        const r = await segConferirPin(pin);
        if (!r.ok)
            throw falha(r.msg, 'atual');
        if (fluxo.exigeCodigo) {
            const c = await recuperacao.conferirCodigo.executar(cod);
            if (!c.ok)
                throw falha(c.msg, 'codigoAtual');
        }
        const g = recuperacao.gerar.preparar();
        Object.assign(fluxo, { pinAtual: pin, codigoAtual: cod, palavras: g.palavras, posicoes: g.posicoes });
        telaCodigoMostrar();
    },
    async 'rec-bio-ligar'(f, fd) {
        exigirFluxo();
        if (!fd.get('ciente'))
            throw falha('Marque a caixa para confirmar que você entendeu.', 'ciente');
        let r;
        try {
            r = await recuperacao.bioConfig.ligar(String(fd.get('atual') || ''));
        }
        catch (er) {
            throw new Error(er?.name === 'NotAllowedError' ? 'Biometria cancelada. Nada foi alterado.' : 'Não foi possível ligar a biometria neste aparelho. Nada foi alterado.');
        }
        if (!r.ok)
            throw falha(r.msg, 'atual');
        recLimpar();
        renderSafe();
        toast('Recuperação por biometria ligada');
    }
};
const Acoes = {
    'rec-codigo-abrir'() { if (sessao.bioEmCurso)
        return; closeDlg(); fluxo = { tipo: 'recuperacao' }; telaCodigoEntrada(); },
    async 'rec-bio-usar'() {
        if (sessao.bioEmCurso)
            return;
        sessao.bioEmCurso = true;
        const erro = m => { const e = dlg.querySelector('.err'); if (e)
            e.textContent = m; };
        try {
            const r = await recuperacao.porBio.executar();
            if (!r.ok) {
                erro(r.msg);
                return;
            }
            closeDlg();
            fluxo = { tipo: 'recuperacao', via: 'bio', ticket: r.ticket };
            telaPinNovo();
        }
        catch {
            erro('Não foi possível usar a biometria agora. Use o código.');
        }
        finally {
            sessao.bioEmCurso = false;
        }
    },
    'rec-cancelar'() { recLimpar(); },
    'rec-adiar'() { recuperacao.consulta.adiar(); recLimpar(); renderAlertas(); },
    'rec-rever'() { if (fluxo?.palavras)
        telaCodigoMostrar(); },
    async 'rec-pdf'() {
        if (!fluxo?.palavras)
            return;
        const est = estado.db?.config?.estabelecimento || 'ZION Agenda';
        const usr = estado.db?.config?.usuario || '';
        const { bytes } = await recuperacao.gerarPdf({ palavras: fluxo.palavras, estabelecimento: est, usuario: usr, emitidoEm: new Date() });
        baixar(bytes, `zion-agenda-codigo-recuperacao-${today()}.pdf`, 'application/pdf');
        toast('PDF com 8 palavras, Hash SHA-256 e QR Code baixado.');
    },
    'rec-qr'() {
        if (!fluxo?.palavras || typeof recuperacao.svgQrDe !== 'function')
            return;
        const svg = recuperacao.svgQrDe(fluxo.palavras, { incluirMetadado: true });
        baixar(svg, `zion-agenda-qrcode-recuperacao-${today()}.svg`, 'image/svg+xml;charset=utf-8');
        toast('QR Code de recuperação baixado.');
    },
    'rec-pdf-abrir'() {
        if (!emRecuperacao())
            return;
        const inp = $('#recFileIn');
        if (!inp)
            return;
        inp.accept = '.pdf,application/pdf';
        inp.value = '';
        inp.click();
    },
    'rec-qr-arquivo'() {
        if (!emRecuperacao())
            return;
        const inp = $('#recFileIn');
        if (!inp)
            return;
        inp.accept = '.svg,image/svg+xml,image/*';
        inp.value = '';
        inp.click();
    },
    async 'rec-qr-cam'() {
        if (!emRecuperacao() || !recuperacao.leitor?.suportaCameraQr?.())
            return;
        encerrarCamera();
        const box = $('#recCamBox'), vid = $('#recCamVid'), err = $('#recScr .err');
        if (!box || !vid)
            return;
        if (err)
            err.textContent = '';
        box.hidden = false;
        try {
            pararCamAtiva = await recuperacao.leitor.iniciarCameraQr(vid, valor => {
                pararCamAtiva = null;
                box.hidden = true;
                const campo = $('#recCodigo');
                if (campo) {
                    campo.value = valor;
                    campo.form?.requestSubmit();
                }
            });
        }
        catch (er) {
            box.hidden = true;
            if (err)
                err.textContent = er?.message || 'Não foi possível acessar a câmera.';
        }
    },
    'rec-qr-parar'() {
        encerrarCamera();
        const box = $('#recCamBox');
        if (box)
            box.hidden = true;
    },
    'rec-conferir'() { if (fluxo?.palavras)
        telaConferencia(); },
    async 'rec-depois'() {
        const f = fluxo;
        if (!f || !f.podeAdiar)
            return;
        if (f.tipo === 'criacao') {
            const fn = f.aoConcluir;
            recLimpar();
            try {
                await fn(null);
            }
            catch (er) {
                toast(er?.message || 'Não foi possível concluir.');
            }
        }
        else {
            recuperacao.consulta.adiar();
            recLimpar();
            renderAlertas();
        }
    },
    'rec-gerar'() { recGerarNovoCodigo(); },
    'rec-bio-config'() { recLigarBio(); },
    'rec-vista'() { recuperacao.consulta.marcarUltimaVista(); renderAlertas(); }
};
/** O despachante de cliques (eventos.js) chama isto para qualquer data-act "rec-*". Trancado, só as ações da recuperação em curso. */
async function recAgir(a) {
    const fn = Acoes[a];
    if (!fn)
        return;
    if (sessao.bloqueado && a !== 'rec-codigo-abrir' && a !== 'rec-bio-usar' && !emRecuperacao())
        return; // trancado: só a recuperação em curso (ZA-SEC-01)
    try {
        await fn();
    }
    catch (er) {
        toast(er?.message || 'Não foi possível concluir.');
    }
}
/** Faixas da Agenda: aviso de redefinição (foi você?) e lembrete de código. Só destrancado. */
function recFaixaHTML() {
    if (sessao.bloqueado)
        return '';
    const e = recuperacao.consulta.estado();
    let h = '';
    if (e.ultima) {
        const d = new Date(e.ultima.quando), q = isNaN(d) ? '' : ` em ${d.toLocaleDateString('pt-BR')} às ${d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
        h += `<div class="alerta erro" role="alert"><span class="grow"><b>O PIN foi redefinido${q} usando ${e.ultima.via === 'codigo' ? 'o código de recuperação' : 'a biometria'}.</b> Foi você? Se não foi, gere um código novo e troque o PIN${e.ultima.via === 'bio' ? ' e remova do celular as digitais que não são suas' : ''}.</span><button class="link" data-act="rec-vista">Foi eu</button></div>`;
    }
    if (e.semCodigoComPin)
        h += `<div class="alerta" role="status"><span class="grow">Seu PIN ainda não tem código de recuperação. Sem ele, esquecer o PIN apaga os dados do celular.</span><button class="link" data-act="rec-gerar">Gerar agora</button></div>`;
    return h;
}
// Formulários: os da recuperação em curso podem rodar com o app trancado (bloqueio.js decide); o ticket e o fluxo são conferidos em cada passo.
Object.assign(SEG_FORMS, Forms);
// Leitura de arquivo PDF ou QR Code na tela de recuperação
document.addEventListener('change', async (e) => {
    if (e.target?.id !== 'recFileIn')
        return;
    const arq = e.target.files?.[0];
    e.target.value = '';
    if (!arq || !emRecuperacao() || !recuperacao.leitor)
        return;
    const err = $('#recScr .err');
    if (err)
        err.textContent = '';
    try {
        const r = await recuperacao.leitor.lerArquivo(arq);
        if (!r.ok) {
            if (err)
                err.textContent = r.msg;
            return;
        }
        const campo = $('#recCodigo');
        if (campo) {
            campo.value = r.entrada;
            campo.form?.requestSubmit();
        }
    }
    catch (er) {
        if (err)
            err.textContent = er?.message || 'Não foi possível ler o arquivo selecionado.';
    }
});
// Visibilidade (ZA-SEC-01): ao sair do app o código some da tela e da memória; nada foi gravado, é só recomeçar.
document.addEventListener('visibilitychange', () => { if (document.hidden && fluxo) {
    recLimpar();
} });
registrar({ recLimpar, recIniciarCriacao, recMigracaoAoLiberar, recFaixaHTML, recAbrirEsqueci, recGerarNovoCodigo, recLigarBio, recAgir });
