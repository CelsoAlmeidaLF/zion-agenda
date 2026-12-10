// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/caixa. Veja docs/arquitetura sobre o contexto da UI.
import { ICON, VIEWS, addDays, brl, dayLabel, esc, formaNome, resumoCaixa, setBar, tela, today } from '../contexto.js';
VIEWS.caixa = ({ q }) => {
    const d = q.d || today();
    const r = resumoCaixa(d);
    setBar({ sup: 'Financeiro', title: 'Caixa' });
    const mv = r.mv.filter(m => tela.caixaFiltro === 'todos' || m.tipo === tela.caixaFiltro).sort((a, b) => b.hora.localeCompare(a.hora));
    return `<div class="daybar"><button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${dayLabel(d).strong},</b> ${dayLabel(d, true).rest}</span><input type="date" value="${esc(d)}" max="${esc(today())}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia" ${d >= today() ? 'disabled style="opacity:.35"' : ''}>${ICON.next}</button></div>
  <div class="wrap stack">
    <div class="card summary four">
      <div><div class="k">Saldo final</div><div class="v money ${r.final >= 0 ? 'pos' : 'neg'}">${brl(r.final)}</div></div>
      <div><div class="k">Valor inicial</div><div class="v money row" style="gap:6px">${brl(r.inicial)}<button class="ibtn" data-act="edit-inicial" data-d="${esc(d)}" aria-label="Editar valor inicial" style="color:var(--color-action)">${ICON.edit}</button></div></div>
      <div><div class="k" style="color:var(--fin-income)">Entradas | ${r.nEnt}</div><div class="money" style="font-size:18px">${brl(r.sEnt)}</div></div>
      <div><div class="k" style="color:var(--fin-outcome)">Saídas | ${r.nSai}</div><div class="money" style="font-size:18px">${brl(r.sSai)}</div></div>
    </div>
    <details class="card"><summary style="font-weight:900;cursor:pointer;color:var(--text-secondary)">Por forma de pagamento</summary>
      <div style="margin-top:10px">${Object.keys(r.porForma).length ? Object.entries(r.porForma).map(([k, v]) => `<div class="between" style="padding:6px 0;border-top:1px solid var(--border-default)"><span>${formaNome(k) || esc(k)}</span><span class="money">${brl(v)}</span></div>`).join('') : '<span class="muted">Sem movimentos.</span>'}</div></details>
    <div class="seg" role="group" aria-label="Filtrar movimentos">${['todos', 'entrada', 'saida'].map(k => `<button data-act="caixa-filtro" data-k="${esc(k)}" aria-pressed="${esc(tela.caixaFiltro === k)}">${{ todos: 'Todos', entrada: 'Entradas', saida: 'Saídas' }[k]}</button>`).join('')}</div>
    ${mv.length ? `<div class="list">${mv.map(m => `<div class="li" style="align-items:flex-start">
      <span style="display:flex;flex-direction:column;align-items:center;gap:6px;width:44px;flex:none;font-size:14.5px"><span class="mv-ic" style="background:${m.tipo === 'entrada' ? 'var(--fin-income-icon)' : 'var(--fin-outcome-icon)'}">${m.tipo === 'entrada' ? ICON.down : ICON.up}</span>${esc(m.hora)}</span>
      <span class="grow"><small style="font-weight:900">${esc(m.cat)}</small><b>${esc(m.titulo)}</b><small>${esc(m.desc)}</small></span>
      <span class="val"><small>${formaNome(m.forma)}</small><span class="money">${m.tipo === 'entrada' ? '+' : '-'} ${brl(m.valor)}</span></span></div>`).join('')}</div>` : `<div class="empty"><b>Sem movimentos</b>Nenhum lançamento para este filtro.</div>`}
  </div>
  <button class="fab" data-act="new-mov" data-d="${esc(d)}" aria-label="Lançar entrada ou saída">${ICON.plus}</button>`;
};
