// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/clientes. Veja docs/arquitetura sobre o contexto da UI.
import { Aniversariantes } from '../../domain/mensagens/aniversariantes.js';
import { WhatsAppLink, ultimaMensagemTexto } from '../../domain/mensagens/mensagem.js';
import { ICON, STATUS, VIEWS, acoesFech, avatar, brl, byId, clientes, dayText, dlgCliente, esc, estado, formaNome, hhmm, initials, pill, registrar, saldoCliente, selecaoClientesHTML, setBar, tela, today, ultimaMsgHTML } from '../contexto.js';
/* ---------- VIEW: Clientes ---------- */
VIEWS.clientes = ({ q }) => {
    const nAniv = Aniversariantes.deHoje(estado.db.clientes, today()).length;
    setBar({ title: 'Clientes', actions: `<button class="ibtn" data-act="wa-sel-ligar" aria-label="Selecionar clientes para enviar mensagem" aria-pressed="${tela.cliSelecao ? 'true' : 'false'}">${ICON.listChecks}</button><a class="ibtn ibtn-aniv" href="#/aniversariantes" aria-label="Aniversariantes${nAniv ? ` (${nAniv} hoje)` : ''}">${ICON.cakeLg}${nAniv ? `<span class="ibtn-n" aria-hidden="true">${nAniv}</span>` : ''}</a><button class="btn ghost" style="min-height:40px;padding:0 12px" data-act="imp-contatos-menu" aria-label="Importar contatos">${ICON.up} Importar</button>` });
    if (q.novo)
        setTimeout(() => { history.replaceState(null, '', '#/clientes'); dlgCliente(); });
    const termo = tela.cliBusca || '';
    return `<div class="wrap stack">
    <label class="search">${ICON.search}<span class="sr">Buscar cliente</span><input type="search" id="cliBusca" placeholder="Buscar por nome ou telefone" value="${esc(termo)}" data-act-input="busca-cli" autocomplete="off"></label>
    <div id="cliLista">${listaClientes(termo)}</div></div><div id="selBarra">${selecaoClientesHTML(clientes.buscar(termo).length)}</div>
  ${tela.cliSelecao ? '' : `<button class="fab" data-act="new-cli" aria-label="Novo cliente">${ICON.plus}</button>`}`;
};
function listaClientes(term) {
    const l = clientes.buscar(term);
    if (!l.length)
        return `<div class="empty"><b>Nenhum cliente encontrado</b>Tente outro termo ou cadastre um novo.</div>`;
    const sel = tela.cliSelecao;
    return `<div class="grid-cards">${l.map(c => {
        const s = saldoCliente(c.id), saldo = s ? `<span class="money ${s > 0 ? 'pos' : 'neg'}" style="font-weight:800">${brl(s)}</span>` : '';
        const dados = `<span class="av m" style="background:#8b8e96">${esc(initials(c.nome))}</span><span class="grow"><b>${esc(c.nome)}</b><small>${esc(c.tel)}${c.aniversario ? ` · ${ICON.cake} ${esc(c.aniversario)}` : ''}</small>${ultimaMsgHTML(c)}</span>${saldo}`;
        if (sel) { // modo seleção: a linha inteira é uma caixa de marcação (sem ações de linha)
            const marcado = sel.has(c.id), semCel = !WhatsAppLink.valido(c.tel);
            return `<div class="li card cli-card" style="border-radius:var(--radius-lg)"><label class="cli-link cli-sel"><input type="checkbox" data-wa-sel="${esc(c.id)}" ${marcado ? 'checked' : ''} aria-label="Selecionar ${esc(c.nome)}${semCel ? ' (celular inválido, não recebe mensagem)' : ''}">${dados}</label></div>`;
        }
        const wa = WhatsAppLink.valido(c.tel) ? `<button type="button" class="ibtn cli-wa" data-act="wa-cli" data-id="${esc(c.id)}" aria-label="Mandar mensagem no WhatsApp para ${esc(c.nome)}">${ICON.wa}</button>` : '';
        return `<div class="li card cli-card" style="border-radius:var(--radius-lg)"><a class="cli-link" href="#/cliente/${esc(c.id)}">${dados}</a><span class="cli-acoes">${wa}<button type="button" class="ibtn cli-del" data-act="del-cli" data-id="${esc(c.id)}" aria-label="Excluir ${esc(c.nome)}">${ICON.trash}</button></span></div>`;
    }).join('')}</div>`;
}
VIEWS.cliente = ({ params: [cid], q }) => {
    const c = byId('clientes', cid);
    if (!c) {
        setBar({ title: 'Cliente', back: '#/clientes' });
        return `<div class="empty"><b>Cliente não encontrado</b></div>`;
    }
    const tab = q.tab || 'geral', saldo = saldoCliente(cid);
    setBar({ sup: 'Ficha de cliente', title: c.nome, back: '#/clientes', actions: `<button class="ibtn" data-act="edit-cli" data-id="${esc(cid)}" aria-label="Editar cliente">${ICON.edit}</button>` });
    const tabs = [['geral', 'Visão geral'], ['agendamentos', 'Agendamentos'], ['conta', 'Conta corrente'], ['fechamentos', 'Fechamentos']]
        .map(([k, n]) => `<a class="tab" href="#/cliente/${esc(cid)}?tab=${k}" ${tab === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
    const ags = estado.db.agendamentos.filter(a => a.clienteId === cid);
    const t = today();
    const passadas = ags.filter(a => (a.data < t || a.fechamentoId) && a.status !== 'cancelado').sort((a, b) => b.data.localeCompare(a.data) || b.inicio - a.inicio);
    const futuras = ags.filter(a => a.data >= t && !a.fechamentoId && a.status !== 'cancelado').sort((a, b) => a.data.localeCompare(b.data) || a.inicio - b.inicio);
    const visita = (lista, titulo) => {
        if (!lista.length)
            return `<div class="card"><h3>${titulo}</h3><span class="muted">Nenhuma.</span></div>`;
        const d = lista[0].data, it = lista.filter(a => a.data === d);
        return `<div class="card"><h3>${titulo}</h3><div class="between" style="font-size:18px;padding-bottom:8px;border-bottom:1px solid var(--border-default)"><span>${dayText(d, true)}</span><span><b>${hhmm(Math.min(...it.map(a => a.inicio)))}</b></span></div>
      ${it.map(a => `<div class="row" style="padding:6px 0"><span class="dot" style="background:${STATUS[a.status].cor}"></span><span class="grow">${esc(byId('servicos', a.servicoId).nome)}</span>${avatar(byId('profissionais', a.profId))}</div>`).join('')}</div>`;
    };
    let body = '';
    if (tab === 'geral') {
        body = `<div class="grid-cards" style="grid-template-columns:repeat(auto-fill,minmax(300px,1fr))">
      <div class="card"><h3>Dados do cliente</h3><div class="between"><div><div class="muted">Celular</div><div style="font-size:19px">${esc(c.tel)}</div></div>
        <div class="row"><button type="button" class="ibtn cli-wa" data-act="wa-cli" data-id="${esc(cid)}" aria-label="Mandar mensagem no WhatsApp para ${esc(c.nome)}">${ICON.wa}</button><a class="ibtn" style="border:1.5px solid var(--color-action);color:var(--color-action)" href="tel:${esc(c.tel.replace(/\D/g, ''))}" aria-label="Ligar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg></a></div></div>
        ${c.ultimaMsg ? `<p style="margin:12px 0 0" class="row">${ICON.wa}<span><b>Última mensagem:</b> ${esc(ultimaMensagemTexto(c.ultimaMsg, today()))}</span></p>` : ''}
        ${c.aniversario ? `<p style="margin:12px 0 0" class="row">${ICON.cake}<span><b>Aniversário:</b> ${esc(c.aniversario)}</span></p>` : ''}
        ${c.obs ? `<p style="margin:12px 0 0"><b>Obs.:</b> ${esc(c.obs)}</p>` : ''}</div>
      ${visita(passadas, 'Última visita')}${visita(futuras, 'Próxima visita')}</div>`;
    }
    else if (tab === 'agendamentos') {
        const all = ags.slice().sort((a, b) => b.data.localeCompare(a.data) || b.inicio - a.inicio);
        body = all.length ? `<div class="list">${all.map(a => `<button class="li" data-act="open-comanda-route" data-c="${esc(cid)}" data-d="${esc(a.data)}"><span class="grow"><b>${dayText(a.data, true)} · ${hhmm(a.inicio)}</b><small>${esc(byId('servicos', a.servicoId).nome)} · ${esc(byId('profissionais', a.profId).nome)}</small></span><span class="val">${pill(a.status)}<br><span class="money">${brl(a.preco)}</span></span></button>`).join('')}</div>` : `<div class="empty"><b>Sem agendamentos</b></div>`;
    }
    else if (tab === 'conta') {
        const l = estado.db.contaCliente.filter(x => x.clienteId === cid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
        body = `<div class="card between"><span><span class="muted">Saldo atual</span><br><b class="money ${saldo >= 0 ? 'pos' : 'neg'}" style="font-size:22px">${brl(saldo)}</b></span><button class="btn primary" data-act="add-credito" data-id="${esc(cid)}">Adicionar crédito</button></div>
    ${l.length ? `<div class="list">${l.map(x => `<div class="li"><span class="grow"><small>${dayText(x.data, true)} · ${esc(x.hora)}</small><b>${esc(x.desc)}</b><small>Por: ${esc(x.por)}${x.forma ? ' · ' + formaNome(x.forma) : ''}</small></span><span class="val money ${x.valor >= 0 ? 'pos' : 'neg'}">${x.valor >= 0 ? '+' : ''}${brl(x.valor)}</span></div>`).join('')}</div>` : `<div class="empty"><b>Sem lançamentos</b></div>`}`;
    }
    else {
        const l = estado.db.fechamentos.filter(f => f.clienteId === cid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
        body = l.length ? `<div class="list">${l.map(f => `<div class="li" style="flex-wrap:wrap"><span class="grow"><small>${dayText(f.data, true)}</small><b>#${esc(f.numero)} · ${brl(f.total)}</b><small>${f.itens.map(id => esc(byId('servicos', byId('agendamentos', id)?.servicoId)?.nome || '')).join(' · ')}${f.forma ? ' · ' + formaNome(f.forma) : ''}</small></span>${acoesFech(f)}</div>`).join('')}</div>` : `<div class="empty"><b>Sem fechamentos</b></div>`;
    }
    return `<div style="background:var(--surface-0);padding:12px 16px 0"><span class="badge" style="background:${saldo < 0 ? 'var(--fin-negative)' : saldo > 0 ? 'var(--fin-positive)' : 'var(--badge-neutral)'}">${brl(saldo)}</span></div>
    <nav class="tabs" aria-label="Seções da ficha">${tabs}</nav><div class="wrap stack">${body}</div>
    <button class="fab" data-act="new-ag" data-d="${esc(today())}" data-c="${esc(cid)}" aria-label="Novo agendamento para ${esc(c.nome)}">${ICON.plus}</button>`;
};
registrar({ listaClientes });
