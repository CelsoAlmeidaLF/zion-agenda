// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): shell/componentes. Veja docs/arquitetura sobre o contexto da UI.
import { $, EH_HOMOLOGACAO, ICON, STATUS, esc, estado, hex, initials, registrar, sessao, tela } from '../contexto.js';
// gancho: o e2e troca esta função
/* ---------- UI helpers ---------- */
const avatar = (p, size = 's') => `<span class="av ${size}" style="background:${hex(p.cor)};box-shadow:0 0 0 ${size === 's' ? 1.5 : 2.5}px ${hex(p.anel)}" title="${esc(p.nome)}">${esc(initials(p.nome))}</span>`;
const pill = st => `<span class="pill" style="color:${STATUS[st].cor}"><i></i><span style="color:var(--text-primary)">${STATUS[st].nome}</span></span>`;
function toast__impl(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tela.toastT); tela.toastT = setTimeout(() => t.classList.remove('on'), 2600); }
const isWide = () => matchMedia('(min-width:1440px)').matches;
const isMobile = () => matchMedia('(max-width:599px)').matches;
/* T-06: a escala da grade vem de uma fonte só, a variável CSS --h-hour (muda em 360 px e no celular deitado) */
const hourPx = () => parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--h-hour')) || 72;
function setBar({ sup = '', title = '', back = null, actions = '' }) {
    $('#sup').textContent = sup;
    $('#ttl').textContent = title;
    $('#back').innerHTML = back ? `<a class="ibtn" href="${esc(back)}" aria-label="Voltar">${ICON.back}</a>` : '';
    document.querySelector('.menu-btn').style.display = back && isMobile() ? 'none' : '';
    $('#acts').innerHTML = actions;
    document.title = sessao.bloqueado ? nomeApp() + ' bloqueado' : (title ? title + ' · ' : '') + nomeApp();
}
const profsAgenda = () => estado.db.profissionais.filter(p => p.ativo && p.atende);
/** nome do app na aba; a homologação marca o ambiente (HOM-02) */
const nomeApp = () => EH_HOMOLOGACAO ? 'ZION Agenda (HOMOLOGAÇÃO)' : 'ZION Agenda';
registrar({ nomeApp, avatar, pill, toast: toast__impl, isWide, isMobile, hourPx, setBar, profsAgenda });
