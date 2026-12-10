// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/agenda. Veja docs/arquitetura sobre o contexto da UI.
import { pad } from '../../domain/compartilhado/hora.js';
import { folgaFixa, almocoFixo } from '../../domain/agenda/disponibilidade.js';
import { NOME_DIA } from '../../domain/catalogos.js';
import { $, ICON, STATUS, VIEWS, addDays, avatar, brl, byId, dateObj, dayLabel, dayText, esc, estado, faixasDoDia, fromC, hex, hhmm, hourPx, janelaDoDia, nowMin, pill, profsAgenda, registrar, setBar, somaC, tela, today, trechosFechados } from '../contexto.js';
VIEWS.agenda = ({ q }) => {
    const d = q.d || today();
    const lbl = dayLabel(d);
    const todos = profsAgenda();
    if (!tela.filtroProfs)
        tela.filtroProfs = new Set(todos.map(p => p.id));
    const profs = todos.filter(p => tela.filtroProfs.has(p.id));
    const nAg = estado.db.agendamentos.filter(a => a.data === d && a.status !== 'cancelado').length;
    setBar({ title: 'Agenda', actions: `<button class="ibtn" data-act="wa-dia" data-d="${esc(d)}" aria-label="Avisar os clientes do dia pelo WhatsApp">${ICON.wa}</button><button class="ibtn" data-act="new-blk" data-d="${esc(d)}" aria-label="Bloquear horário (folga, almoço)">${ICON.block}</button><a class="ibtn" href="#/comandas?d=${esc(d)}" aria-label="Ver comandas em lista">${ICON.list}</a>` });
    const J = janelaDoDia(d), H = J.fim - J.ini, HP = hourPx(), px = m => (m / 60) * HP;
    const horas = [];
    for (let m = J.ini; m < J.fim; m += 60)
        horas.push(`<div>${pad(m / 60)}</div>`);
    const fechados = trechosFechados(d, J).map(([a, b]) => `<div class="off" aria-hidden="true" style="top:${px(a - J.ini)}px;height:${px(b - a)}px"></div>`).join('');
    const cols = profs.map(p => {
        const ags = estado.db.agendamentos.filter(a => a.data === d && a.profId === p.id).sort((a, b) => a.inicio - b.inicio);
        const blks = estado.db.bloqueios.filter(b => b.data === d && b.profId === p.id);
        const items = ags.map(a => {
            const cli = byId('clientes', a.clienteId), nome = cli.nome, s = byId('servicos', a.servicoId);
            const top = px(a.inicio - J.ini) + 2, h = Math.max(px(a.duracao) - 5, 30), short = a.duracao <= 30;
            const sc = STATUS[a.status].cor;
            return `<button class="ap ${short ? 'short' : ''} ${a.status === 'cancelado' ? 'cancel' : ''} ${a.status === 'pago' ? 'paid' : ''}" style="top:${top}px;height:${h}px;--sc:${sc}" data-act="open-comanda" data-c="${esc(a.clienteId)}" data-d="${esc(d)}" aria-label="${esc(`${hhmm(a.inicio)} ${nome}, ${s.nome}, ${STATUS[a.status].nome}, com ${p.nome}`)}">
        ${short ? `<div><span class="t">${hhmm(a.inicio)}</span> <b>${esc(nome)}</b></div>` : `<div class="t">${hhmm(a.inicio)} - ${hhmm(a.inicio + a.duracao)}</div><b>${esc(nome)}</b>`}
        <span>${esc(s.nome)}</span>${cli.obs ? '<i class="flag" aria-hidden="true"></i>' : ''}</button>`;
        }).join('');
        const bl = blks.map(b => `<button class="blk" style="top:${px(b.inicio - J.ini) + 2}px;height:${px(b.fim - b.inicio) - 5}px" data-act="edit-blk" data-id="${esc(b.id)}" aria-label="Bloqueio: ${esc(b.motivo)}, ${hhmm(b.inicio)} às ${hhmm(b.fim)}. Toque para editar ou remover"><b>${b.fim - b.inicio >= H ? 'Bloqueio de agenda' : hhmm(b.inicio) + ' Bloqueio'}</b>${esc(b.motivo)}</button>`).join('');
        const fixo = folgaFixa(p, d) ? [[J.ini, J.fim, 'Folga']] : almocoFixo(p) ? [[Math.max(almocoFixo(p)[0], J.ini), Math.min(almocoFixo(p)[1], J.fim), 'Almoço']] : [];
        const fixos = fixo.filter(([a, b]) => b > a).map(([a, b, t]) => `<div class="off fixo" aria-hidden="true" style="top:${px(a - J.ini)}px;height:${px(b - a)}px"><span>${t} (fixo)</span></div>`).join('');
        const now = d === today() && nowMin() > J.ini && nowMin() < J.fim ? `<div class="nowline" style="top:${px(nowMin() - J.ini)}px"></div>` : '';
        /* U-18: por teclado e leitor de tela, o primeiro item de cada coluna é um botão que abre o agendamento já com o profissional */
        const novo = `<button type="button" class="ag-new" data-act="new-slot" data-prof="${esc(p.id)}" data-d="${esc(d)}">Novo horário com ${esc(p.nome)}</button>`;
        return `<div class="ag-col" role="group" aria-label="${esc(p.nome)}" style="--bg:${hex(p.bg)};height:${px(H)}px" data-act="slot" data-prof="${esc(p.id)}" data-d="${esc(d)}" data-ini="${esc(J.ini)}">${novo}${fechados}${fixos}${bl}${items}${now}</div>`;
    }).join('');
    const heads = profs.map(p => { const n = estado.db.agendamentos.filter(a => a.data === d && a.profId === p.id && a.status !== 'cancelado').length; return `<div class="ag-head" style="--c:${hex(p.anel)}">${esc(p.nome)}${n ? ` <span class="badge">${n}</span>` : ''}</div>`; }).join('');
    const chips = todos.map(p => `<button class="chip" data-act="toggle-prof" data-id="${esc(p.id)}" aria-pressed="${esc(tela.filtroProfs.has(p.id))}">${avatar(p)}${esc(p.nome.split(' ')[0])}${ICON.check}</button>`).join('');
    const fx = faixasDoDia(d);
    const aviso = fx.length ? '' : `<p class="dia-fechado" role="status">${ICON.block} Fechado neste dia (${NOME_DIA[dateObj(d).getDay()]}). ${nAg ? 'Os atendimentos já marcados continuam aparecendo.' : 'Para abrir, ajuste em Horário de funcionamento, no menu.'}</p>`;
    return `
  <div class="daybar">
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${lbl.strong}</b> ${lbl.rest}</span> <span class="badge" title="Agendamentos do dia">${nAg}</span><input type="date" value="${esc(d)}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia">${ICON.next}</button>
    ${d !== today() ? `<button class="link" data-act="day" data-d="${esc(today())}" style="padding:0 8px">Hoje</button>` : ''}
    <div class="chips" role="group" aria-label="Profissionais visíveis">${chips}</div>
  </div>
  ${aviso}
  ${profs.length ? `<div class="agenda" id="agendaScroll"><div class="ag-grid" style="--cols:${profs.length}">
    <div class="ag-corner"></div>${heads}
    <div class="ag-hours" style="height:${px(H)}px">${horas.join('')}</div>${cols}
  </div></div>` : (estado.db.profissionais.length ? `<div class="empty"><b>Nenhum profissional visível</b>Ative ao menos um profissional nos filtros acima.</div>` : `<div class="empty"><b>Primeiros passos</b>Para começar, cadastre a <a href="#/equipe">equipe</a> e os <a href="#/servicos">serviços</a>. Depois é só agendar.</div>`)}
  <button class="fab" data-act="new-ag" data-d="${esc(d)}" aria-label="Novo agendamento">${ICON.plus}</button>`;
};
function scrollAgenda() {
    const el = $('#agendaScroll');
    if (!el)
        return;
    const d = tela.route.q.d || today(), J = janelaDoDia(d);
    const ref = d === today() ? Math.max(nowMin() - 60, J.ini) : J.ini + 60;
    el.scrollTop = ((ref - J.ini) / 60) * hourPx();
}
/* ---------- VIEW: Comandas do dia ---------- */
VIEWS.comandas = ({ q }) => {
    const d = q.d || today();
    const grupos = {};
    estado.db.agendamentos.filter(a => a.data === d).forEach(a => (grupos[a.clienteId] ||= []).push(a));
    const lista = Object.entries(grupos).map(([cid, ags]) => ({ cid, ags: ags.sort((a, b) => a.inicio - b.inicio) })).sort((a, b) => a.ags[0].inicio - b.ags[0].inicio);
    const abertas = lista.filter(g => g.ags.some(a => !a.fechamentoId && a.status !== 'cancelado')).length;
    setBar({ sup: dayText(d), title: `Comandas · ${abertas} abertas`, actions: `<a class="ibtn" href="#/agenda?d=${esc(d)}" aria-label="Ver agenda em grade">${ICON.cal}</a>` });
    const html = lista.map(({ cid, ags }) => {
        const c = byId('clientes', cid);
        const aberto = ags.filter(a => !a.fechamentoId && a.status !== 'cancelado');
        const total = fromC(somaC(aberto, a => a.preco));
        const st = aberto.length ? `<span class="pill" style="color:var(--status-confirmado)"><i></i><span style="color:var(--text-primary)">Aberta · ${brl(total)}</span></span>` : (ags.some(a => a.status === 'pendente') ? pill('pendente') : ags.every(a => a.status === 'cancelado') ? pill('cancelado') : pill('pago'));
        return `<button class="li" data-act="open-comanda" data-c="${esc(cid)}" data-d="${esc(d)}" style="align-items:flex-start">
      <span style="font-weight:900;font-size:17px;width:52px;flex:none">${hhmm(ags[0].inicio)}</span>
      <span class="grow"><b>${esc(c.nome)}</b><small>${hhmm(ags[0].inicio)} - ${hhmm(Math.max(...ags.map(a => a.inicio + a.duracao)))}</small>
      ${ags.map(a => `<span class="row" style="gap:8px;margin-top:6px;font-size:15px"><span class="dot" style="background:${STATUS[a.status].cor}"></span><span class="grow" style="${esc(a.status === 'cancelado' ? 'text-decoration:line-through;color:var(--text-muted)' : '')}">${esc(byId('servicos', a.servicoId).nome)}</span>${avatar(byId('profissionais', a.profId))}</span>`).join('')}
      <span style="display:block;margin-top:8px">${st}</span></span></button>`;
    }).join('');
    return `<div class="daybar"><button class="ibtn" data-act="day" data-d="${esc(addDays(d, -1))}" aria-label="Dia anterior">${ICON.prev}</button>
    <label class="date"><span><b>${dayLabel(d).strong}</b> ${dayLabel(d).rest}</span><span class="badge">${lista.length}</span><input type="date" value="${esc(d)}" data-act="pick-day" aria-label="Escolher data"></label>
    <button class="ibtn" data-act="day" data-d="${esc(addDays(d, 1))}" aria-label="Próximo dia">${ICON.next}</button></div>
  <div class="wrap">${lista.length ? `<div class="list">${html}</div>` : `<div class="empty"><b>Sem comandas neste dia</b>Crie um agendamento para abrir uma comanda.</div>`}</div>
  <button class="fab" data-act="new-ag" data-d="${esc(d)}" aria-label="Novo agendamento">${ICON.plus}</button>`;
};
registrar({ scrollAgenda });
