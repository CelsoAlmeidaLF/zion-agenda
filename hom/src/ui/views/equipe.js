// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/equipe. Veja docs/arquitetura sobre o contexto da UI.
import { Telefone } from '../../domain/compartilhado/telefone.js';
import { NOME_DIA, PERIODOS_COMISSAO } from '../../domain/catalogos.js';
import { ICON, VIEWS, avatar, brl, byId, comissaoDoPeriodo, dateObj, dayText, esc, estado, fromC, hhmm, periodoComissao, registrar, saldoProf, servicosDoProf, setBar, somaC, today } from '../contexto.js';
// "Corte, Escova +3" (até 2 nomes); sem serviço: "Nenhum serviço" em tom muted
function resumoServicos(pid) {
    const l = servicosDoProf(pid);
    if (!l.length)
        return '<span class="muted">Nenhum serviço</span>';
    return esc(l.slice(0, 2).map(s => s.nome).join(', ')) + (l.length > 2 ? ` +${l.length - 2}` : '');
}
/* ---------- VIEW: Equipe / Profissional ---------- */
VIEWS.equipe = () => {
    setBar({ title: 'Equipe' });
    const l = estado.db.profissionais.filter(p => p.ativo), inativos = estado.db.profissionais.filter(p => !p.ativo);
    const linha = p => `<a class="li card" href="#/profissional/${esc(p.id)}" style="border-radius:var(--radius-lg)">${avatar(p, 'm')}<span class="grow"><b>${esc(p.nome)}</b><small>${resumoServicos(p.id)} · ${p.comissao}% comissão${p.ativo ? '' : ' · inativo'}</small></span><span class="money" style="font-weight:800">${brl(saldoProf(p.id))}</span>${ICON.chev}</a>`;
    const vazio = !l.length ? `<div class="empty"><b>${inativos.length ? 'Nenhum profissional ativo' : 'Nenhum profissional cadastrado'}</b>Toque em + para cadastrar${inativos.length ? ' ou reative um profissional abaixo' : ' o primeiro'}.</div>` : '';
    return `<div class="wrap stack">${vazio}${l.length ? `<div class="grid-cards">${l.map(linha).join('')}</div>` : ''}
    ${inativos.length ? `<div class="sec-title">Inativos (${inativos.length})</div><p class="muted" style="margin:0">Não aparecem na agenda nem ao agendar. O histórico, as comissões e o extrato continuam aqui.</p><div class="grid-cards">${inativos.map(linha).join('')}</div>` : ''}</div>
  <button class="fab" data-act="new-prof" aria-label="Novo profissional">${ICON.plus}</button>`;
};
VIEWS.profissional = ({ params: [pid] }) => {
    const p = byId('profissionais', pid);
    if (!p) {
        setBar({ title: 'Profissional', back: '#/equipe' });
        return `<div class="empty"><b>Profissional não encontrado</b></div>`;
    }
    setBar({ sup: 'Ficha do profissional', title: p.nome, back: '#/equipe', actions: `<button class="ibtn" data-act="edit-prof" data-id="${esc(pid)}" aria-label="Editar profissional">${ICON.edit}</button>` });
    const l = estado.db.comissoes.filter(x => x.profId === pid).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
    const ent = l.filter(x => x.valor > 0), sai = l.filter(x => x.valor < 0), saldo = saldoProf(pid);
    const per = periodoComissao();
    const regras = estado.db.regrasComissao.filter(r => r.profId === pid).map(r => ({ r, s: byId('servicos', r.servicoId) })).sort((x, y) => x.s.nome.localeCompare(y.s.nome, 'pt-BR'));
    return `<div class="wrap stack">
    <div class="card row">${avatar(p, 'l')}<span class="grow"><b style="font-size:23px;font-weight:900;display:block">${esc(p.nome)}</b>${p.tel || p.aniversario ? `<span class="row" style="gap:8px;flex-wrap:wrap;margin:4px 0">${p.tel ? `<span>${esc(p.tel)}</span>${Telefone.linkWhatsApp(p.tel) ? `<a class="ibtn cli-wa" style="width:36px;height:36px" href="${esc(Telefone.linkWhatsApp(p.tel))}" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp de ${esc(p.nome)}">${ICON.wa}</a>` : ''}` : ''}${p.aniversario ? `<span class="row" style="gap:4px">${ICON.cake} ${esc(p.aniversario)}</span>` : ''}</span>` : ''}<span class="muted">${resumoServicos(p.id)} · ${p.comissao}% · ${!p.ativo ? '<b>inativo</b>' : p.atende ? 'na agenda' : 'fora da agenda'}${(p.folgaDias || []).length ? ' · folga: ' + p.folgaDias.map(i => NOME_DIA[i].split('-')[0]).join(', ') : ''}${p.almoco ? ` · almoço ${hhmm(p.almoco[0])}–${hhmm(p.almoco[1])}` : ''}</span></span>
      <span style="text-align:right"><span class="badge" style="background:var(--fin-commission);font-size:15px">${brl(saldo)}</span><br><button class="link" data-act="pay-comm" data-id="${esc(pid)}" style="margin-top:8px">Pagar comissões</button></span></div>
    <div class="card" aria-labelledby="perTit"><h3 id="perTit" style="margin:0 0 6px">Comissões do período (${esc(PERIODOS_COMISSAO[estado.db.config.comissaoPeriodo].toLowerCase())})</h3>
      <div class="between"><span class="muted">${esc(dayText(per.ini))} a ${esc(dayText(per.fim))}</span><b class="money">${brl(comissaoDoPeriodo(pid, per))}</b></div>
      <p class="muted" style="margin:6px 0 0">Próximo pagamento: <b>${esc(dayText(per.fim, true))}</b>${per.fim === today() ? ' (hoje)' : ` (em ${Math.round((dateObj(per.fim) - dateObj(today())) / 864e5)} dia(s))`}. O saldo total a receber é ${brl(saldo)}; você decide o valor a pagar.</p></div>
    <div class="card summary"><div><div class="k" style="color:var(--fin-income)">Entradas | ${ent.length}</div><div class="money" style="font-size:18px">${brl(fromC(somaC(ent, x => x.valor)))}</div></div><div><div class="k" style="color:var(--fin-outcome)">Saídas | ${sai.length}</div><div class="money" style="font-size:18px">${brl(fromC(somaC(sai, x => x.valor)))}</div></div></div>
    <div class="card" aria-labelledby="regTit"><div class="between"><h3 id="regTit" style="margin:0">Comissão por serviço</h3><button class="link" data-act="new-regra" data-id="${esc(pid)}">${ICON.plus} Nova regra</button></div>
      <p class="muted" style="margin:6px 0 0">Padrão de ${esc(p.nome.split(' ')[0])}: <b>${p.comissao}%</b>. Uma regra vale no lugar do padrão só para aquele serviço, nos próximos fechamentos (os já feitos não mudam).</p>
      ${regras.length ? `<div class="list" style="margin-top:10px">${regras.map(({ r, s: sv }) => `<div class="li"><span class="grow"><b>${esc(sv.nome)}</b><small>${esc(sv.categoria)}${sv.ativo ? '' : ' · serviço desativado'}</small></span><b class="money">${r.pct}%</b><button class="ibtn" data-act="edit-regra" data-id="${esc(r.id)}" aria-label="Editar regra de ${esc(sv.nome)}">${ICON.edit}</button><button class="ibtn" data-act="del-regra" data-id="${esc(r.id)}" aria-label="Excluir regra de ${esc(sv.nome)}">${ICON.trash}</button></div>`).join('')}</div>` : `<p class="muted" style="margin:10px 0 0">Nenhuma regra: todos os serviços usam ${p.comissao}%.</p>`}</div>
    ${l.length ? `<div class="list">${l.map(x => `<div class="li"><span class="grow"><small>${dayText(x.data, true)} · ${esc(x.hora)}</small><b>${esc(x.desc)}</b><small>${esc(x.ref)}${x.cliente ? ' · Cliente: ' + esc(x.cliente) : ''}</small></span><span class="val money ${x.valor >= 0 ? 'pos' : 'neg'}">${x.valor >= 0 ? '+' : ''}${brl(x.valor)}</span></div>`).join('')}</div>` : `<div class="empty"><b>Sem resultados</b>Nenhuma comissão registrada.</div>`}
    <div class="card"><b>${p.ativo ? 'Inativar profissional' : 'Reativar profissional'}</b><p class="muted" style="margin:6px 0 10px">${p.ativo ? 'Quem sai da equipe some da agenda e das listas de novo agendamento. O histórico, as comissões e o extrato ficam guardados.' : 'Volta para a equipe e para a agenda (se estiver marcado como "aparece na agenda").'}</p>
      <button class="btn ${p.ativo ? 'danger' : 'primary'} block" data-act="${p.ativo ? 'inativar-prof' : 'reativar-prof'}" data-id="${esc(pid)}">${p.ativo ? 'Inativar' : 'Reativar'} ${esc(p.nome.split(' ')[0])}</button></div>
  </div>`;
};
/* ---------- VIEW: Serviços ---------- */
VIEWS.servicos = () => {
    setBar({ title: 'Serviços' });
    const linha = s => {
        const ps = s.profs.map(id => byId('profissionais', id)).filter(p => p && p.ativo);
        return `<button class="li" data-act="edit-serv" data-id="${esc(s.id)}"><span class="grow"><b>${esc(s.nome)}</b>${s.ativo ? '' : ' <span class="tag-avulso">Desativado</span>'}<small>${brl(s.preco)} | ${s.duracao >= 60 ? (s.duracao / 60).toLocaleString('pt-BR') + ' h' : s.duracao + ' min'}${ps.length ? '' : ' · Sem profissional'}</small></span><span class="row" style="gap:2px">${ps.map(p => avatar(p)).join('')}</span>${ICON.chev}</button>`;
    };
    const cats = {};
    estado.db.servicos.filter(s => s.ativo).forEach(s => (cats[s.categoria] ||= []).push(s));
    const inativos = estado.db.servicos.filter(s => !s.ativo);
    if (!Object.keys(cats).length && !inativos.length)
        return `<div class="wrap"><div class="empty"><b>Nenhum serviço cadastrado</b>Toque em + para cadastrar o primeiro.</div></div><button class="fab" data-act="new-serv" aria-label="Novo serviço">${ICON.plus}</button>`;
    return `<div class="wrap">${Object.entries(cats).map(([cat, l]) => `<div class="sec-title">${esc(cat)}</div><div class="list">${l.map(linha).join('')}</div>`).join('')}
    ${inativos.length ? `<div class="sec-title">Desativados (${inativos.length})</div><p class="muted" style="margin:0 2px 8px">Não aparecem ao agendar. O histórico continua. Toque para reativar ou editar.</p><div class="list">${inativos.map(linha).join('')}</div>` : ''}</div>
  <button class="fab" data-act="new-serv" aria-label="Novo serviço">${ICON.plus}</button>`;
};
registrar({ resumoServicos });
