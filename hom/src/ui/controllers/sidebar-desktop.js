// Controller exclusivo para Desktop (>= 1024px): menu lateral redimensionável, compactável e ocultável.
// Não interfere em Mobile (< 600px) nem em Tablet/Mobile paisagem (600px–1023px).
const CHAVE_PREF = 'zion_desktop_sidebar_v1';
const LARGURA_COMPACTA = 76;
const LARGURA_MIN = 180;
const LARGURA_PADRAO = 248;
const LARGURA_MAX = 340;
const LIMIAR_COMPACTO = 132;
const PASSO_PX = 24;
const SVG_COMPACTAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/></svg>';
const SVG_EXPANDIR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 17l5-5-5-5M6 17l5-5-5-5"/></svg>';
const SVG_OCULTAR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M16 15l-3-3 3-3"/></svg>';
const SVG_EXIBIR = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18M14 9l3 3-3 3"/></svg>';
function ehViewportDesktop() {
    return typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches;
}
function carregarPref() {
    const padrao = { oculto: false, compacto: false, largura: LARGURA_PADRAO };
    try {
        const bruto = localStorage.getItem(CHAVE_PREF);
        if (!bruto)
            return padrao;
        const obj = JSON.parse(bruto);
        return {
            oculto: typeof obj.oculto === 'boolean' ? obj.oculto : false,
            compacto: typeof obj.compacto === 'boolean' ? obj.compacto : false,
            largura: typeof obj.largura === 'number' && Number.isFinite(obj.largura)
                ? Math.min(LARGURA_MAX, Math.max(LARGURA_MIN, Math.round(obj.largura)))
                : LARGURA_PADRAO,
        };
    }
    catch {
        return padrao;
    }
}
function salvarPref(pref) {
    try {
        localStorage.setItem(CHAVE_PREF, JSON.stringify(pref));
    }
    catch {
        // ignora quota/privacidade
    }
}
export function iniciarSidebarDesktop() {
    const app = document.querySelector('.app');
    const side = document.getElementById('side');
    const btnDeskMenu = document.getElementById('btnDeskMenu');
    const btnCompact = document.getElementById('btnSideCompact');
    const btnDec = document.getElementById('btnSideDec');
    const btnInc = document.getElementById('btnSideInc');
    const btnHide = document.getElementById('btnSideHide');
    const resizer = document.getElementById('sideResizer');
    if (!app || !side)
        return;
    const pref = carregarPref();
    const aplicar = () => {
        const desk = ehViewportDesktop();
        if (!desk) {
            app.classList.remove('side-oculto', 'side-compacto', 'side-redimensionando');
            app.style.removeProperty('--side-w');
            side.removeAttribute('inert');
            return;
        }
        const larguraEfetiva = pref.oculto ? 0 : (pref.compacto ? LARGURA_COMPACTA : pref.largura);
        app.classList.toggle('side-oculto', pref.oculto);
        app.classList.toggle('side-compacto', pref.compacto && !pref.oculto);
        app.style.setProperty('--side-w', `${larguraEfetiva}px`);
        if (pref.oculto) {
            side.setAttribute('aria-hidden', 'true');
            side.setAttribute('inert', '');
        }
        else {
            side.removeAttribute('aria-hidden');
            side.removeAttribute('inert');
        }
        if (btnDeskMenu) {
            btnDeskMenu.innerHTML = pref.oculto ? SVG_EXIBIR : SVG_OCULTAR;
            btnDeskMenu.title = pref.oculto ? 'Exibir menu lateral (Ctrl+B)' : 'Ocultar menu lateral (Ctrl+B)';
            btnDeskMenu.setAttribute('aria-label', pref.oculto ? 'Exibir menu lateral' : 'Ocultar menu lateral');
            btnDeskMenu.setAttribute('aria-expanded', String(!pref.oculto));
        }
        if (btnCompact) {
            btnCompact.innerHTML = pref.compacto ? SVG_EXPANDIR : SVG_COMPACTAR;
            btnCompact.title = pref.compacto ? 'Expandir menu lateral' : 'Compactar menu lateral';
            btnCompact.setAttribute('aria-label', pref.compacto ? 'Expandir menu lateral' : 'Compactar menu lateral');
        }
        if (btnDec) {
            btnDec.hidden = pref.compacto;
            btnDec.disabled = pref.oculto || pref.compacto;
        }
        if (btnInc) {
            btnInc.hidden = pref.compacto;
            btnInc.disabled = pref.oculto || pref.largura >= LARGURA_MAX;
        }
    };
    const alternarOcultar = () => {
        if (!ehViewportDesktop())
            return;
        pref.oculto = !pref.oculto;
        salvarPref(pref);
        aplicar();
    };
    btnDeskMenu?.addEventListener('click', alternarOcultar);
    btnHide?.addEventListener('click', alternarOcultar);
    btnCompact?.addEventListener('click', () => {
        if (!ehViewportDesktop())
            return;
        if (pref.oculto)
            pref.oculto = false;
        pref.compacto = !pref.compacto;
        salvarPref(pref);
        aplicar();
    });
    btnDec?.addEventListener('click', () => {
        if (!ehViewportDesktop() || pref.oculto || pref.compacto)
            return;
        const prox = pref.largura - PASSO_PX;
        if (prox < LARGURA_MIN) {
            pref.compacto = true;
        }
        else {
            pref.largura = prox;
        }
        salvarPref(pref);
        aplicar();
    });
    btnInc?.addEventListener('click', () => {
        if (!ehViewportDesktop() || pref.oculto)
            return;
        if (pref.compacto) {
            pref.compacto = false;
            pref.largura = Math.max(LARGURA_MIN, pref.largura);
        }
        else {
            pref.largura = Math.min(LARGURA_MAX, pref.largura + PASSO_PX);
        }
        salvarPref(pref);
        aplicar();
    });
    resizer?.addEventListener('dblclick', () => {
        if (!ehViewportDesktop())
            return;
        pref.oculto = false;
        pref.compacto = false;
        pref.largura = LARGURA_PADRAO;
        salvarPref(pref);
        aplicar();
    });
    resizer?.addEventListener('pointerdown', (ev) => {
        if (!ehViewportDesktop() || pref.oculto || ev.button !== 0)
            return;
        ev.preventDefault();
        app.classList.add('side-redimensionando');
        const aoMover = (moveEv) => {
            const x = Math.round(moveEv.clientX);
            if (x < LIMIAR_COMPACTO) {
                pref.compacto = true;
            }
            else {
                pref.compacto = false;
                pref.largura = Math.min(LARGURA_MAX, Math.max(LARGURA_MIN, x));
            }
            aplicar();
        };
        const aoSoltar = () => {
            app.classList.remove('side-redimensionando');
            window.removeEventListener('pointermove', aoMover);
            window.removeEventListener('pointerup', aoSoltar);
            window.removeEventListener('pointercancel', aoSoltar);
            salvarPref(pref);
        };
        window.addEventListener('pointermove', aoMover);
        window.addEventListener('pointerup', aoSoltar);
        window.addEventListener('pointercancel', aoSoltar);
    });
    window.addEventListener('keydown', (ev) => {
        if (!ehViewportDesktop())
            return;
        if ((ev.ctrlKey || ev.metaKey) && !ev.shiftKey && !ev.altKey && ev.key.toLowerCase() === 'b') {
            const alvo = ev.target;
            const tag = alvo?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || alvo?.isContentEditable)
                return;
            ev.preventDefault();
            alternarOcultar();
        }
    });
    window.addEventListener('resize', aplicar, { passive: true });
    aplicar();
}
