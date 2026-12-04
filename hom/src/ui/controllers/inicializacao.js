// Módulo de interface (SPEC-001, etapa 11): controllers/inicializacao. Veja docs/arquitetura sobre o contexto da UI.
import {$, armazenamento, carregarDemo, closeMenu, consulta, dlg, estado, gravarMeta, hourPx, iniciarPwa, isMobile, isWide, janelaDoDia, lerMeta, load, mostrarPrimeiroAcesso, nowMin, registrar, renderSafe, segurancaAoAbrir, segurancaAtiva, sessao, tela, today} from '../contexto.js';

/* ---------- boot ---------- */
/** Chamado pelo src/program.js depois de instalar a ponte de globais (os testes e2e esperam por `db`). */
function boot() {
  iniciarPwa();
  load();
  addEventListener('hashchange', renderSafe);
  let lastWide = isWide(), lastHour = hourPx();
  addEventListener('resize', () => { if (!isMobile()) closeMenu({devolverFoco: false}); if (isWide() !== lastWide || hourPx() !== lastHour) { lastWide = isWide(); lastHour = hourPx(); renderSafe(); } });
  /* U-20: a cada 60 s só a linha "agora" anda quando o foco está na grade; fora dela o redesenho preserva foco e rolagem */
  setInterval(() => {
    if (sessao.bloqueado || tela.route.name !== 'agenda' || dlg.open || estado.locked) return;
    if ($('#agendaScroll')?.contains(document.activeElement)) {
      const n = $('.nowline'); if (n) n.style.top = ((nowMin() - janelaDoDia(tela.route.q.d || today()).ini) / 60) * hourPx() + 'px';
      return;
    }
    renderSafe();
  }, 60000);
  if (!estado.locked) { const m = lerMeta(); if (!m.since) gravarMeta({since: today()}); }
  segurancaAoAbrir();
  renderSafe();
  if (!estado.locked && !sessao.bloqueado && consulta.precisaPrimeiroAcesso(lerMeta(), segurancaAtiva())) {
    mostrarPrimeiroAcesso(1);
  }
  // T-04: pede armazenamento persistente (o navegador pode apagar dados do site sob pressão de espaço)
  armazenamento.pedirSilencioso();
  if (new URLSearchParams(location.search).get('demo') === '1') {
    history.replaceState(null, '', location.pathname + location.hash);
    setTimeout(carregarDemo, 0);
  }
}

registrar({boot});
