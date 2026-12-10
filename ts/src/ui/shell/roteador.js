// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): shell/roteador. Veja docs/arquitetura sobre o contexto da UI.
import { $, APP_VERSION, ICON, byId, cleanDate, closeMenu, comandaHTML, esc, estado, faixasDoDia, initials, isDate, isWide, registrar, render, renderAlertas, scrollAgenda, sessao, sessaoUi, setBar, tela, today } from '../contexto.js';
// {c, d} no painel de detalhe (telas grandes)
function parseHash() {
    if ((!location.hash || location.hash === '#') && sessaoUi?.ehReload()) {
        const salvo = sessaoUi.ler();
        if (typeof salvo.hash === 'string' && salvo.hash.startsWith('#/')) {
            try {
                history.replaceState(null, '', salvo.hash);
            }
            catch { }
        }
    }
    const h = location.hash.replace(/^#\/?/, '') || 'agenda';
    const [path, qs] = h.split('?');
    let parts;
    try {
        parts = path.split('/').map(decodeURIComponent);
    }
    catch {
        parts = ['agenda'];
    } // B-10: URI malformada
    const q = Object.fromEntries(new URLSearchParams(qs || ''));
    if ('d' in q && !isDate(q.d))
        delete q.d; // S-01/B-10: data só no formato AAAA-MM-DD válido (cai para hoje)
    const name = Object.hasOwn(VIEWS, parts[0]) ? parts[0] : 'agenda';
    const params = parts[0] === name ? parts.slice(1) : [];
    if (name === 'comanda' || name === 'fechamento')
        params[1] = cleanDate(params[1]);
    return { name, params, q };
}
const VIEWS = {};
function renderChrome() {
    const c = estado.db.config;
    $('#studioNome').textContent = c.estabelecimento || 'ZION';
    $('#whoAv').textContent = initials(c.usuario || c.estabelecimento || 'ZION');
    $('#whoNome').textContent = c.usuario || 'Identificar quem usa';
    $('#ver').textContent = `ZION Agenda v${APP_VERSION}`;
}
function recuperacaoHTML() {
    setBar({ title: 'Recuperação de dados' });
    if (estado.locked.motivo === 'storage')
        return `<div class="wrap stack"><div class="card"><h3>Armazenamento indisponível</h3><p>O navegador não deixou ler os dados deste aparelho (modo privado ou dados do site bloqueados). Nada foi alterado e nada será gravado enquanto isso continuar. Libere o armazenamento do site e recarregue a página.</p></div></div>`;
    return `<div class="wrap stack"><div class="card"><h3>Os dados guardados não puderam ser lidos</h3>
    <p>Seus dados <b>não foram apagados nem substituídos</b>. ${estado.locked.resgate ? 'Uma cópia do conteúdo original foi guardada no aparelho.' : 'Não foi possível guardar uma cópia no aparelho: exporte o arquivo abaixo antes de qualquer outra ação.'}</p>
    <p class="muted">Motivo: ${esc(estado.locked.erro)}</p>
    <div class="stack"><button class="btn primary block" data-act="rescue-export">Exportar dados originais</button>
    <button class="btn ghost block" data-act="import">Importar um backup</button>
    <button class="btn danger block" data-act="rescue-empty">Começar com base vazia</button></div></div></div>`;
}
/* U-20: o render() recria o DOM; guarda e devolve o foco (e a rolagem da grade) pelo seletor do elemento ativo */
const FOCUS_ROOTS = '#view,#detail,#alertas,#side,.appbar';
const attrSel = (n, v) => `[${n}="${String(v).replace(/["\\]/g, '\\$&')}"]`;
function focusKey(el) {
    if (!el || el === document.body || !el.closest)
        return null;
    const root = el.closest(FOCUS_ROOTS);
    if (!root)
        return null;
    const rootSel = root.id ? '#' + root.id : '.' + root.classList[0];
    if (el.id)
        return '#' + CSS.escape(el.id);
    let sel = el.tagName.toLowerCase();
    const ds = Object.entries(el.dataset);
    for (const [k, v] of ds)
        sel += attrSel('data-' + k.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), v);
    if (!ds.length) {
        const al = el.getAttribute('aria-label'), hr = el.getAttribute('href');
        if (al)
            sel += attrSel('aria-label', al);
        else if (hr)
            sel += attrSel('href', hr);
        else
            return null;
    }
    return `${rootSel} ${sel}`;
}
function restoreFocus(key) {
    if (!key)
        return false;
    let el = null;
    try {
        el = document.querySelector(key);
    }
    catch {
        return false;
    }
    if (!el || el.disabled)
        return false;
    el.focus({ preventScroll: true });
    return document.activeElement === el;
}
function render__impl() {
    tela.route = parseHash();
    const rKey = tela.route.name + '/' + tela.route.params.join('/');
    const trocouTela = tela.lastRouteKey !== null && tela.lastRouteKey !== rKey;
    const foco = trocouTela ? null : focusKey(document.activeElement);
    const ag = $('#agendaScroll'), agAntes = ag && tela.lastAgendaKey === (tela.route.q.d || today()) ? { t: ag.scrollTop, l: ag.scrollLeft } : null;
    tela.lastRouteKey = rKey;
    renderChrome();
    renderAlertas();
    if (estado.locked) {
        $('#acts').innerHTML = '';
        $('#view').innerHTML = recuperacaoHTML();
        $('#detail').innerHTML = '';
        closeMenu();
        return;
    }
    const v = VIEWS[tela.route.name];
    document.querySelectorAll('[data-nav]').forEach(a => a.toggleAttribute('aria-current', false));
    const navKey = { comanda: 'comandas', fechamento: 'comandas', cliente: 'clientes', aniversariantes: 'clientes', profissional: 'equipe' }[tela.route.name] || tela.route.name;
    const nav = document.querySelector(`[data-nav="${esc(navKey)}"]`);
    if (nav)
        nav.setAttribute('aria-current', 'page');
    $('#view').innerHTML = v(tela.route) || '';
    renderDetail();
    closeMenu({ devolverFoco: false });
    if (tela.route.name === 'agenda') {
        scrollAgenda();
        const nag = $('#agendaScroll');
        tela.lastAgendaKey = tela.route.q.d || today();
        if (agAntes && nag) {
            nag.scrollTop = agAntes.t;
            nag.scrollLeft = agAntes.l;
        }
    }
    else
        tela.lastAgendaKey = null;
    if (!sessao.bloqueado && tela.route.name !== 'pin') {
        const hashCanon = location.hash && location.hash.startsWith('#/') ? location.hash : `#/${tela.route.name}`;
        sessaoUi?.gravar({
            hash: hashCanon,
            caixaFiltro: tela.caixaFiltro,
            filtroProfs: tela.filtroProfs ? [...tela.filtroProfs] : null,
            detailSel: tela.detailSel,
            cliBusca: tela.cliBusca || ''
        });
    }
    if (!tela.restaurouScrollInicial && !sessao.bloqueado) {
        tela.restaurouScrollInicial = true;
        const sc = sessaoUi?.ler()?.scroll;
        if (sc && sc.rotaKey === rKey) {
            const vw = $('#view'), nag = $('#agendaScroll');
            if (vw && Number.isFinite(sc.viewTop))
                vw.scrollTop = sc.viewTop;
            if (nag && Number.isFinite(sc.agTop)) {
                nag.scrollTop = sc.agTop;
                if (Number.isFinite(sc.agLeft))
                    nag.scrollLeft = sc.agLeft;
            }
        }
    }
    if (trocouTela)
        $('#view').focus({ preventScroll: true }); // U-28: a navegação leva o foco ao conteúdo novo
    else
        restoreFocus(foco);
}
function renderSafe__impl() {
    try {
        render();
    }
    catch (e) {
        console.error(e);
        $('#view').innerHTML = '<div class="wrap"><div class="empty"><b>Não foi possível exibir esta tela</b>Volte para a <a href="#/agenda">agenda</a>.</div></div>';
    }
}
function renderDetail() {
    const el = $('#detail'), app = $('.app');
    const rotaComDetalhe = tela.route.name === 'agenda' || tela.route.name === 'comandas';
    if (app)
        app.classList.toggle('sem-detail', !rotaComDetalhe);
    if (!isWide() || !rotaComDetalhe) {
        el.innerHTML = '';
        return;
    }
    if (tela.detailSel && byId('clientes', tela.detailSel.c)) {
        el.innerHTML = `<div class="dlg-head" style="background:var(--surface-header)"><h2>Comanda</h2><button class="ibtn" data-act="close-detail" aria-label="Fechar painel">${ICON.close}</button></div>` + comandaHTML(tela.detailSel.c, tela.detailSel.d, true);
    }
    else {
        el.innerHTML = `<div class="detail-empty"><div><b style="display:block;font-size:18px;color:var(--text-primary)">Nenhuma comanda selecionada</b>Toque em um agendamento para ver os detalhes aqui.</div></div>`;
    }
}
function openComanda(c, d) {
    if (isWide() && (tela.route.name === 'agenda' || tela.route.name === 'comandas')) {
        tela.detailSel = { c, d };
        sessaoUi?.gravar({ detailSel: tela.detailSel });
        renderDetail();
        $('#detail').focus?.({ preventScroll: true });
    }
    else
        location.hash = `#/comanda/${encodeURIComponent(c)}/${d}`;
}
/* ---------- VIEW: Agenda ---------- */
/* RN-11: trechos da janela da grade fora do horário de funcionamento (almoço, antes de abrir, dia fechado) */
function trechosFechados(d, J) {
    const out = [];
    let cur = J.ini;
    for (const [a, b] of faixasDoDia(d)) {
        if (a > cur)
            out.push([cur, Math.min(a, J.fim)]);
        cur = Math.max(cur, b);
    }
    if (cur < J.fim)
        out.push([cur, J.fim]);
    return out.filter(([a, b]) => b > a);
}
registrar({ parseHash, VIEWS, renderChrome, recuperacaoHTML, FOCUS_ROOTS, attrSel, focusKey, restoreFocus, render: render__impl, renderSafe: renderSafe__impl, renderDetail, openComanda, trechosFechados });
