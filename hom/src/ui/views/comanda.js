// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/comanda. Veja docs/arquitetura sobre o contexto da UI.
import { FORMAS } from '../../domain/catalogos.js';
import { $, ICON, STATUS, VIEWS, avatar, brl, byId, comandaItens, dayText, esc, estAjudaForma, estornadoC, formaNome, fromC, hhmm, itensAbertos, parseMoney, pill, registrar, saldoCliente, setBar, somaC, tela, toC } from '../contexto.js';
/* ---------- VIEW: Comanda ---------- */
const estornoRotulo = f => f.status === 'estornado' ? 'Estornado' : (f.estornos?.length ? `Estorno parcial ${brl(fromC(estornadoC(f)))}` : '');
/* RN-10: selo de estorno (ícone + texto, nunca só cor): "Estornado" (total) ou "Estorno parcial R$ X" */
const seloEstorno = f => !f.estornos?.length ? '' : `<span class="selo ${f.status === 'estornado' ? 'selo-total' : 'selo-parcial'}">${ICON.undo}${esc(estornoRotulo(f))}</span>`;
const tagsFech = f => f.status === 'pendente' ? '<span class="muted">Pendente</span>'
    : `${f.status === 'pago' ? pill('pago') : ''}${seloEstorno(f)}<span class="muted">${formaNome(f.forma)}</span>`;
const listaEstornos = f => f.estornos?.length ? `<ul class="estornos" aria-label="Estornos deste fechamento">${f.estornos.map(e => `<li><span class="e-val money">Estorno de ${brl(e.valor)}</span><span class="e-meta">${esc(dayText(e.data, true))}, ${esc(e.hora)} · ${formaNome(e.forma)}</span><span class="e-mot">Motivo: ${esc(e.motivo)}</span></li>`).join('')}</ul>` : '';
function comandaHTML(cid, d, inPanel = false) {
    const c = byId('clientes', cid);
    if (!c)
        return `<div class="empty"><b>Cliente não encontrado</b></div>`;
    const itens = comandaItens(cid, d);
    const abertos = itens.filter(a => !a.fechamentoId && a.status !== 'cancelado');
    const total = fromC(somaC(abertos, a => a.preco));
    const saldo = saldoCliente(cid);
    const fechs = [...new Set(itens.map(a => a.fechamentoId).filter(Boolean))].map(id => byId('fechamentos', id));
    return `<div class="${inPanel ? 'dlg-body' : 'wrap'} stack">
    <div class="between"><div class="grow nome-cli"><div style="font-size:23px;font-weight:900">${esc(c.nome)}</div>
      <span class="badge" style="background:${saldo < 0 ? 'var(--fin-negative)' : saldo > 0 ? 'var(--fin-positive)' : 'var(--badge-neutral)'}">${brl(saldo)}</span> <span class="muted" style="font-size:14.5px">${dayText(d, true)}</span></div>
      <a class="btn ghost" href="#/cliente/${esc(cid)}" style="min-height:42px;padding:0 14px">Ficha</a></div>
    ${itens.length ? itens.map(a => {
        const s = byId('servicos', a.servicoId), p = byId('profissionais', a.profId);
        return `<div class="card" style="padding:14px 16px">
        <div class="between"><span style="font-size:20px;font-weight:900">${hhmm(a.inicio)} <span class="muted" style="font-weight:600;font-size:16px">- ${hhmm(a.inicio + a.duracao)}</span></span>
        ${a.fechamentoId ? pill(a.status) : `<button class="pill" data-act="status" data-id="${esc(a.id)}" style="color:${STATUS[a.status].cor};cursor:pointer" aria-label="Mudar status (atual: ${STATUS[a.status].nome})"><i></i><span style="color:var(--text-primary)">${STATUS[a.status].nome}</span>${ICON.chevDown}</button>`}</div>
        <div class="row" style="margin-top:10px"><span class="grow" style="font-size:17px;${a.status === 'cancelado' ? 'text-decoration:line-through;color:var(--text-muted)' : ''}">${esc(s.nome)}</span><span class="money" style="font-weight:800">${brl(a.preco)}</span></div>
        <div class="row" style="margin-top:8px">${avatar(p)}<span class="grow muted">${esc(p.nome)}${p.ativo ? '' : ' (inativo)'}</span> ${a.status !== 'cancelado' ? `<button class="link" data-act="wa-ag" data-id="${esc(a.id)}" style="font-size:14.5px" aria-label="Mandar mensagem de WhatsApp sobre este horário">${ICON.wa} WhatsApp</button>` : ''}${!a.fechamentoId && a.status !== 'cancelado' ? `<button class="link" data-act="edit-ag" data-id="${esc(a.id)}" style="font-size:14.5px">${ICON.edit} Editar</button>` : ''}${!a.fechamentoId ? `<button class="link" data-act="del-ag" data-id="${esc(a.id)}" style="color:var(--color-danger);font-size:14.5px">Excluir</button>` : ''}</div></div>`;
    }).join('') : `<div class="empty"><b>Comanda vazia</b>Adicione um serviço.</div>`}
    ${c.obs ? `<div class="card" style="background:#fffbea;border-color:#f0dc8a"><b>Observação:</b> ${esc(c.obs)}</div>` : ''}
    ${fechs.map(f => `<div class="card"><div class="fech-top"><b>Fechamento nº ${esc(f.numero)}</b><span class="money fech-total">${brl(f.total)}</span></div>
      ${f.gorjeta > 0 ? `<p class="muted" style="margin:4px 0 0">Gorjeta lançada na época: ${brl(f.gorjeta)} (histórico, só leitura)</p>` : ''}
      <div class="fech-tags">${tagsFech(f)}</div>
      ${listaEstornos(f)}
      ${f.status === 'pago' ? `<button class="btn ghost block" style="margin-top:10px" data-act="estornar" data-id="${esc(f.id)}">${ICON.undo} Estornar</button>` : ''}</div>`).join('')}
    <button class="btn ghost block" data-act="new-ag" data-d="${esc(d)}" data-c="${esc(cid)}">${ICON.plus} Adicionar serviço</button>
    ${abertos.length ? `<a class="btn primary block" href="#/fechamento/${esc(cid)}/${esc(d)}">Fechamento · ${brl(total)}</a>` : ''}
  </div>`;
}
VIEWS.comanda = ({ params: [cid, d] }) => {
    setBar({ sup: 'Comanda', title: dayText(d), back: `#/comandas?d=${d}` });
    return comandaHTML(cid, d);
};
VIEWS.fechamento = ({ params: [cid, d] }) => {
    const itens = itensAbertos(cid, d);
    const c = byId('clientes', cid);
    setBar({ sup: 'Fechamento', title: c ? c.nome : '', back: `#/comanda/${cid}/${d}` });
    if (!c || !itens.length)
        return `<div class="wrap"><div class="empty"><b>Nada para fechar</b>Todos os itens desta comanda já foram fechados.</div><a class="btn ghost block" href="#/comandas?d=${esc(d)}">Voltar às comandas</a></div>`;
    tela.fechForm = { forma: null };
    const subtotal = fromC(somaC(itens, a => a.preco));
    const saldo = saldoCliente(cid);
    const semConta = saldo <= 0;
    const primeira = Object.keys(FORMAS).find(k => !(k === 'conta' && semConta));
    return `<form class="wrap stack" data-form="fechar" data-c="${esc(cid)}" data-d="${esc(d)}" novalidate>
    <div class="card"><div class="between" style="margin-bottom:6px"><b style="font-size:17px">${dayText(d, true)}</b><span class="muted">${itens.length} ${itens.length > 1 ? 'itens' : 'item'}</span></div>
      ${itens.map(a => `<div class="row" style="padding:8px 0;border-top:1px solid var(--border-default)"><span class="grow"><span style="font-size:17px">${esc(byId('servicos', a.servicoId).nome)}</span><br><small class="muted">${esc(byId('profissionais', a.profId).nome)}</small></span><span class="money">${brl(a.preco)}</span></div>`).join('')}
    </div>
    <div class="form-grid">
      <div class="field"><label for="fDesc">Desconto (R$)</label><input id="fDesc" name="desconto" inputmode="decimal" placeholder="0,00" data-act-input="recalc"></div>
    </div>
    <div class="card summary"><span class="k">Subtotal</span><span class="k" style="text-align:right">Total a pagar</span><span class="v money" id="fSub" data-v="${esc(subtotal)}">${brl(subtotal)}</span><span class="v money" id="fTot" style="text-align:right;color:var(--color-brand)">${brl(subtotal)}</span></div>
    <div><div class="sec-title" style="margin-top:4px">Forma de pagamento</div>
      <div class="paygrid" role="radiogroup" aria-label="Forma de pagamento">
      ${Object.entries(FORMAS).map(([k, f]) => `<button type="button" class="payopt" role="radio" aria-checked="false" tabindex="${k === primeira ? 0 : -1}" data-act="forma" data-k="${esc(k)}" ${k === 'conta' && semConta ? 'disabled' : ''}><b>${f.nome}</b><small>${k === 'conta' ? 'Saldo: ' + brl(saldo) : f.sub}</small></button>`).join('')}
      </div></div>
    <p class="err" id="fErr" role="alert"></p>
    <button class="btn primary block" type="submit">Confirmar pagamento</button>
    <button class="btn ghost block" type="button" data-act="fechar-pendente" data-c="${esc(cid)}" data-d="${esc(d)}">Continuar sem pagamento</button>
  </form>`;
};
/* U-25: radiogroup de verdade: só aria-checked, roving tabindex e setas */
function escolherForma(el) {
    const grupo = el.closest('[role="radiogroup"]');
    grupo.querySelectorAll('.payopt').forEach(b => { const on = b === el; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
    const alvo = grupo.parentElement.querySelector('input[type="hidden"][name="forma"]'); // diálogo de estorno: o valor vive num campo oculto
    if (alvo) {
        alvo.value = el.dataset.k;
        estAjudaForma();
        return;
    }
    tela.fechForm.forma = el.dataset.k;
    $('#fErr').textContent = '';
}
document.addEventListener('keydown', e => {
    const el = e.target.closest?.('.payopt[role="radio"]');
    if (!el)
        return;
    const k = e.key, prox = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[k];
    if (k === ' ' || k === 'Enter') {
        e.preventDefault();
        escolherForma(el);
        return;
    }
    if (!prox)
        return;
    e.preventDefault();
    const l = [...el.closest('[role="radiogroup"]').querySelectorAll('.payopt:not([disabled])')];
    let i = l.indexOf(el);
    i = (i + prox + l.length) % l.length;
    l[i].focus();
    escolherForma(l[i]);
});
function recalcFech() {
    const sub = Number($('#fSub').dataset.v);
    const desc = parseMoney($('#fDesc').value || 0);
    const tot = fromC(toC(sub) - (isNaN(desc) || desc < 0 ? 0 : toC(desc)));
    $('#fTot').textContent = brl(tot);
    $('#fErr').textContent = isNaN(desc) ? 'Valor inválido.' : desc < 0 ? 'O desconto não pode ser negativo.' : desc > sub ? 'O desconto não pode ser maior que o subtotal.' : '';
}
/* lado direito de cada fechamento na ficha do cliente: receber (pendente), pago + estornar, ou estornado */
const acoesFech = f => f.status === 'pendente' ? `<button class="btn brand" style="min-height:40px" data-act="receber" data-id="${esc(f.id)}">Receber</button>`
    : f.status === 'estornado' ? `<span class="li-acoes">${seloEstorno(f)}</span>`
        : `<span class="li-acoes">${pill('pago')}${seloEstorno(f)}<button class="btn ghost" style="min-height:40px" data-act="estornar" data-id="${esc(f.id)}">${ICON.undo} Estornar</button></span>`;
registrar({ estornoRotulo, seloEstorno, tagsFech, listaEstornos, comandaHTML, escolherForma, recalcFech, acoesFech });
