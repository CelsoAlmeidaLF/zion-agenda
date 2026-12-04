// Módulo de interface (SPEC-001, etapa 11): views/clientes. Veja docs/arquitetura sobre o contexto da UI.
import {Telefone} from '../../domain/compartilhado/telefone.js';
import {ICON, STATUS, VIEWS, acoesFech, avatar, brl, byId, dayText, dlgCliente, esc, estado, formaNome, hhmm, initials, pill, registrar, saldoCliente, setBar, tela, today} from '../contexto.js';

/* ---------- VIEW: Clientes ---------- */
VIEWS.clientes = ({q}) => {
  setBar({title: 'Clientes', actions: `<button class="btn ghost" style="min-height:40px;padding:0 12px" data-act="imp-contatos-menu" aria-label="Importar contatos">${ICON.up} Importar</button>`});
  if (q.novo) setTimeout(() => { history.replaceState(null, '', '#/clientes'); dlgCliente(); });
  const termo = tela.cliBusca || '';
  return `<div class="wrap stack">
    <label class="search">${ICON.search}<span class="sr">Buscar cliente</span><input type="search" id="cliBusca" placeholder="Buscar por nome ou telefone" value="${esc(termo)}" data-act-input="busca-cli" autocomplete="off"></label>
    <div id="cliLista">${listaClientes(termo)}</div></div>
  <button class="fab" data-act="new-cli" aria-label="Novo cliente">${ICON.plus}</button>`;
};
function listaClientes(term) {
  const t = term.trim().toLowerCase(), td = t.replace(/\D/g, '');
  const l = estado.db.clientes.filter(c => !t || c.nome.toLowerCase().includes(t) || (td && c.tel.replace(/\D/g, '').includes(td))).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  if (!l.length) return `<div class="empty"><b>Nenhum cliente encontrado</b>Tente outro termo ou cadastre um novo.</div>`;
  return `<div class="grid-cards">${l.map(c => { const s = saldoCliente(c.id), wa = Telefone.linkWhatsApp(c.tel); return `<div class="li card cli-card" style="border-radius:var(--radius-lg)"><a class="cli-link" href="#/cliente/${esc(c.id)}"><span class="av m" style="background:#8b8e96">${esc(initials(c.nome))}</span><span class="grow"><b>${esc(c.nome)}</b><small>${esc(c.tel)}${c.aniversario ? ` · ${ICON.cake} ${esc(c.aniversario)}` : ''}</small></span>${s ? `<span class="money ${s > 0 ? 'pos' : 'neg'}" style="font-weight:800">${brl(s)}</span>` : ''}</a><span class="cli-acoes">${wa ? `<a class="ibtn cli-wa" href="${esc(wa)}" target="_blank" rel="noopener noreferrer" aria-label="Mandar mensagem no WhatsApp para ${esc(c.nome)}">${ICON.wa}</a>` : ''}<button type="button" class="ibtn cli-del" data-act="del-cli" data-id="${esc(c.id)}" aria-label="Excluir ${esc(c.nome)}">${ICON.trash}</button></span></div>`; }).join('')}</div>`;
}
VIEWS.cliente = ({params: [cid], q}) => {
  const c = byId('clientes', cid);
  if (!c) { setBar({title: 'Cliente', back: '#/clientes'}); return `<div class="empty"><b>Cliente não encontrado</b></div>`; }
  const tab = q.tab || 'geral', saldo = saldoCliente(cid);
  setBar({sup: 'Ficha de cliente', title: c.nome, back: '#/clientes', actions: `<button class="ibtn" data-act="edit-cli" data-id="${esc(cid)}" aria-label="Editar cliente">${ICON.edit}</button>`});
  const tabs = [['geral', 'Visão geral'], ['agendamentos', 'Agendamentos'], ['conta', 'Conta corrente'], ['fechamentos', 'Fechamentos']]
    .map(([k, n]) => `<a class="tab" href="#/cliente/${esc(cid)}?tab=${k}" ${tab === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
  const ags = estado.db.agendamentos.filter(a => a.clienteId === cid);
  const t = today();
  const passadas = ags.filter(a => (a.data < t || a.fechamentoId) && a.status !== 'cancelado').sort((a, b) => b.data.localeCompare(a.data) || b.inicio - a.inicio);
  const futuras = ags.filter(a => a.data >= t && !a.fechamentoId && a.status !== 'cancelado').sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
  const visita = (lista, titulo) => {
    if (!lista.length) return `<div class="card"><h3>${titulo}</h3><span class="muted">Nenhuma.</span></div>`;
    const d = lista[0].data, it = lista.filter(a => a.data === d);
    return `<div class="card"><h3>${titulo}</h3><div class="between" style="font-size:18px;padding-bottom:8px;border-bottom:1px solid var(--border-default)"><span>${dayText(d, true)}</span><span><b>${hhmm(Math.min(...it.map(a => a.inicio)))}</b></span></div>
      ${it.map(a => `<div class="row" style="padding:6px 0"><span class="dot" style="background:${STATUS[a.status].cor}"></span><span class="grow">${esc(byId('servicos', a.servicoId).nome)}</span>${avatar(byId('profissionais', a.profId))}</div>`).join('')}</div>`;
  };
  let body = '';
  if (tab === 'geral') {
    body = `<div class="grid-cards" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
      <div class="card"><h3>Dados do cliente</h3><div class="between"><div><div class="muted">Celular</div><div style="font-size:19px">${esc(c.tel)}</div></div>
        <div class="row"><a class="ibtn" style="border:1.5px solid var(--whatsapp,#3fa34d);color:#3fa34d" href="https://wa.me/55${esc(c.tel.replace(/\D/g, ''))}" target="_blank" rel="noopener noreferrer" aria-label="Chamar no WhatsApp">${ICON.wa}</a><a class="ibtn" style="border:1.5px solid var(--color-action);color:var(--color-action)" href="tel:${esc(c.tel.replace(/\D/g, ''))}" aria-label="Ligar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></a></div></div>
        ${c.aniversario ? `<p style="margin:12px 0 0" class="row">${ICON.cake}<span><b>Aniversário:</b> ${esc(c.aniversario)}</span></p>` : ''}
        ${c.obs ? `<p style="margin:12px 0 0"><b>Obs.:</b> ${esc(c.obs)}</p>` : ''}</div>
      ${visita(passadas, 'Última visita')}${visita(futuras, 'Próxima visita')}</div>`;
  } else if (tab === 'agendamentos') {
    const all = ags.slice().sort((a, b) => b.data.localeCompare(a.data) || b.inicio - a.inicio);
    body = all.length ? `<div class="list">${all.map(a => `<button class="li" data-act="open-comanda-route" data-c="${esc(cid)}" data-d="${esc(a.data)}"><span class="grow"><b>${dayText(a.data, true)} · ${hhmm(a.inicio)}</b><small>${esc(byId('servicos', a.servicoId).nome)} · ${esc(byId('profissionais', a.profId).nome)}</small></span><span class="val">${pill(a.status)}<br><span class="money">${brl(a.preco)}</span></span></button>`).join('')}</div>` : `<div class="empty"><b>Sem agendamentos</b></div>`;
  } else if (tab === 'conta') {
    const l = estado.db.contaCliente.filter(x => x.clienteId === cid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    body = `<div class="card between"><span><span class="muted">Saldo atual</span><br><b class="money ${saldo >= 0 ? 'pos' : 'neg'}" style="font-size:22px">${brl(saldo)}</b></span><button class="btn primary" data-act="add-credito" data-id="${esc(cid)}">Adicionar crédito</button></div>
    ${l.length ? `<div class="list">${l.map(x => `<div class="li"><span class="grow"><small>${dayText(x.data, true)} · ${esc(x.hora)}</small><b>${esc(x.desc)}</b><small>Por: ${esc(x.por)}${x.forma ? ' · ' + formaNome(x.forma) : ''}</small></span><span class="val money ${x.valor >= 0 ? 'pos' : 'neg'}">${x.valor >= 0 ? '+' : ''}${brl(x.valor)}</span></div>`).join('')}</div>` : `<div class="empty"><b>Sem lançamentos</b></div>`}`;
  } else {
    const l = estado.db.fechamentos.filter(f => f.clienteId === cid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    body = l.length ? `<div class="list">${l.map(f => `<div class="li" style="flex-wrap:wrap"><span class="grow"><small>${dayText(f.data, true)}</small><b>#${esc(f.numero)} · ${brl(f.total)}</b><small>${f.itens.map(id => esc(byId('servicos', byId('agendamentos', id)?.servicoId)?.nome || '')).join(' · ')}${f.forma ? ' · ' + formaNome(f.forma) : ''}</small></span>${acoesFech(f)}</div>`).join('')}</div>` : `<div class="empty"><b>Sem fechamentos</b></div>`;
  }
  return `<div style="background:var(--surface-0);padding:12px 16px 0"><span class="badge" style="background:${saldo < 0 ? 'var(--fin-negative)' : saldo > 0 ? 'var(--fin-positive)' : 'var(--badge-neutral)'}">${brl(saldo)}</span></div>
    <nav class="tabs" aria-label="Seções da ficha">${tabs}</nav><div class="wrap stack">${body}</div>
    <button class="fab" data-act="new-ag" data-d="${esc(today())}" data-c="${esc(cid)}" aria-label="Novo agendamento para ${esc(c.nome)}">${ICON.plus}</button>`;
};

registrar({listaClientes});
