// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): dialogs/cadastros. Veja docs/arquitetura sobre o contexto da UI.
import { DIAS_ORDEM, NOME_DIA } from '../../domain/catalogos.js';
import { ICON, almocoDoEstudio, brl, byId, dayText, dlg, esc, estado, formaNome, fromC, futurosAbertosDoProf, hex, hhmm, horasDaGrade, moedaCampo, nomeDe, openDlg, parseMoney, passoGrade, profsAgenda, registrar, saldoProf, toC, toast } from '../contexto.js';
// horários do almoço: os da grade de Configurações; o valor salvo que não cai nela continua marcado, como "(fora da grade)"
function optionsAlmoco(atual) {
    const g = horasDaGrade(), l = atual != null && !g.includes(atual) ? [...g, atual].sort((a, b) => a - b) : g;
    return `<option value="" ${atual == null ? 'selected' : ''}>Sem almoço</option>` + l.map(m => `<option value="${hhmm(m)}" ${m === atual ? 'selected' : ''}>${hhmm(m)}${g.includes(m) ? '' : ' (fora da grade)'}</option>`).join('');
}
// Combo box multi-seleção personalizado (Design System ZION Agenda): usado em "Serviços que faz" e "Quem executa (opcional)"
function textoResumoCombo(nomes, vazio) {
    if (!nomes.length)
        return vazio;
    return nomes.slice(0, 2).join(', ') + (nomes.length > 2 ? ` +${nomes.length - 2}` : '');
}
function camposServicosProf(id) {
    const ativos = estado.db.servicos.filter(s => s.ativo).sort((a, b) => a.categoria.localeCompare(b.categoria, 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR'));
    const inativos = id ? estado.db.servicos.filter(s => !s.ativo && s.profs.includes(id)).length : 0;
    const marcadosL = id ? ativos.filter(s => s.profs.includes(id)) : [];
    const marcados = marcadosL.length;
    const cats = [...new Set(ativos.map(s => s.categoria))];
    const muitos = ativos.length > 6;
    const durCurta = m => (m >= 60 ? (m / 60).toLocaleString('pt-BR') + ' h' : m + ' min');
    const grupos = cats.map(c => `<div class="serv-grupo" data-grupo><b class="serv-cat">${esc(c)}</b>${ativos.filter(s => s.categoria === c).map(s => `<label class="serv-item" data-serv-nome="${esc(s.nome.toLowerCase())}" data-serv-label="${esc(s.nome)}"><input type="checkbox" name="servicos" value="${esc(s.id)}" ${id && s.profs.includes(id) ? 'checked' : ''}><span class="serv-item-nome">${esc(s.nome)}</span><span class="serv-item-meta">${brl(s.preco)} · ${durCurta(s.duracao)}</span></label>`).join('')}</div>`).join('');
    const resumo = textoResumoCombo(marcadosL.map(s => s.nome), 'Selecionar serviços…');
    return `<fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0" id="pServ" data-combo-vazio="Selecionar serviços…"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Serviços que faz</legend>
    ${ativos.length ? `<div class="serv-combo">
      <button type="button" class="serv-trigger" id="pServBtn" data-act="prof-serv-toggle" aria-expanded="false" aria-controls="pServDrop">
        <span class="serv-trigger-txt${marcados ? '' : ' vazio'}" id="pServResumo">${esc(resumo)}</span>
        <span class="serv-trigger-dir">${ICON.chevDown}</span>
      </button>
      <div class="serv-drop" id="pServDrop" hidden>
        ${muitos ? `<div class="serv-ferr"><label class="search">${ICON.search}<span class="sr">Filtrar serviços</span><input type="search" id="pServBusca" placeholder="Filtrar serviços" data-act-input="prof-serv-filtro" autocomplete="off"></label><button type="button" class="btn ghost" data-act="prof-serv-todos">Marcar todos</button><button type="button" class="btn ghost" data-act="prof-serv-nenhum">Limpar</button></div>` : ''}
        <div class="serv-lista" role="group" aria-label="Lista de serviços">${grupos}</div><p class="hint serv-vazio" hidden>Nenhum serviço com esse nome.</p>
      </div>
    </div>
    <p class="hint" id="pServCont" aria-live="polite" style="margin:6px 0 0">${marcados} de ${ativos.length} marcado${marcados === 1 ? '' : 's'}</p>` : '<p class="hint" style="margin:0">Nenhum serviço ativo cadastrado. Cadastre em Serviços e volte aqui para marcar.</p>'}
    ${inativos ? `<p class="hint" style="margin:6px 0 0">Também faz ${inativos} serviço${inativos > 1 ? 's' : ''} desativado${inativos > 1 ? 's' : ''}: o vínculo continua ao salvar.</p>` : ''}</fieldset>`;
}
function camposProfsServ(visiveis, selecionados, extra) {
    const ordenados = [...visiveis].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    const marcadosL = ordenados.filter(p => selecionados.includes(p.id));
    const marcados = marcadosL.length;
    const muitos = ordenados.length > 6;
    const itens = ordenados.map(p => `<label class="serv-item" data-serv-nome="${esc(p.nome.toLowerCase())}" data-serv-label="${esc(p.nome)}"><input type="checkbox" name="profs" value="${esc(p.id)}" ${selecionados.includes(p.id) ? 'checked' : ''}><span class="dot" style="background:${hex(p.cor)}" aria-hidden="true"></span><span class="serv-item-nome">${esc(p.nome)}</span><span class="serv-item-meta">${esc(p.comissao)}% comissão</span></label>`).join('');
    const resumo = textoResumoCombo(marcadosL.map(p => p.nome), 'Selecionar profissionais…');
    return `<fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0" id="sProfs" data-combo-vazio="Selecionar profissionais…"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Quem executa (opcional)</legend>
    ${ordenados.length ? `<div class="serv-combo">
      <button type="button" class="serv-trigger" id="sProfsBtn" data-act="serv-prof-toggle" aria-expanded="false" aria-controls="sProfsDrop">
        <span class="serv-trigger-txt${marcados ? '' : ' vazio'}" id="sProfsResumo">${esc(resumo)}</span>
        <span class="serv-trigger-dir">${ICON.chevDown}</span>
      </button>
      <div class="serv-drop" id="sProfsDrop" hidden>
        ${muitos ? `<div class="serv-ferr"><label class="search">${ICON.search}<span class="sr">Filtrar profissionais</span><input type="search" id="sProfsBusca" placeholder="Filtrar profissionais" data-act-input="serv-prof-filtro" autocomplete="off"></label><button type="button" class="btn ghost" data-act="serv-prof-todos">Marcar todos</button><button type="button" class="btn ghost" data-act="serv-prof-nenhum">Limpar</button></div>` : ''}
        <div class="serv-lista" role="group" aria-label="Lista de profissionais">${itens}</div><p class="hint serv-vazio" hidden>Nenhum profissional com esse nome.</p>
      </div>
    </div>
    <p class="hint" id="sProfsCont" aria-live="polite" style="margin:6px 0 0">${marcados} de ${ordenados.length} marcado${marcados === 1 ? '' : 's'}</p>` : '<p class="hint" style="margin:0">Nenhum profissional ativo. Você pode vincular depois no cadastro do profissional.</p>'}
    ${extra.length ? `<input type="hidden" name="profsExtra" value="${esc(extra.join(','))}">` : ''}</fieldset>`;
}
function dlgProf__impl(id) {
    const p = id ? byId('profissionais', id) : { nome: '', cor: '#2f9a83', comissao: 40, atende: true, folgaDias: [], almoco: almocoDoEstudio(), tel: '', aniversario: '' };
    const al = p.almoco ? p.almoco : [null, null];
    openDlg(id ? 'Editar profissional' : 'Novo profissional', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="pNome">Nome</label><input id="pNome" name="nome" value="${esc(p.nome)}" maxlength="120" required></div>
    <div class="field"><label for="pTel">Celular (opcional)</label><input id="pTel" name="tel" value="${esc(p.tel || '')}" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel" autocomplete="off"></div>
    <div class="field"><label for="pAniv">Aniversário (opcional)</label><input id="pAniv" name="aniversario" value="${esc(p.aniversario || '')}" inputmode="numeric" placeholder="dd/mm ou dd/mm/aaaa" maxlength="10" data-act-input="mask-aniv" autocomplete="off"></div>
    ${camposServicosProf(id)}
    <div class="field"><label for="pCom">Comissão (%)</label><input id="pCom" name="comissao" type="number" min="0" max="100" step="0.01" value="${esc(p.comissao)}" required></div>
    <div class="field"><label for="pCor">Cor do avatar</label><input id="pCor" name="cor" type="color" value="${hex(p.cor)}"></div>
    <div class="field"><label for="pAt">Aparece na agenda?</label><select id="pAt" name="atende"><option value="1" ${p.atende ? 'selected' : ''}>Sim</option><option value="0" ${!p.atende ? 'selected' : ''}>Não</option></select></div>
    <fieldset class="field" style="grid-column:1/-1;border:0;padding:0;margin:0"><legend style="font-size:14.5px;font-weight:900;color:var(--text-secondary);margin-bottom:6px">Folga fixa (dias em que não trabalha)</legend><div class="chips" style="flex-wrap:wrap">${DIAS_ORDEM.map(i => `<label class="chip"><input type="checkbox" name="folga" value="${i}" ${(p.folgaDias || []).includes(i) ? 'checked' : ''}>${esc(NOME_DIA[i].split('-')[0])}</label>`).join('')}</div></fieldset>
    <div class="field"><label for="pAlI">Almoço: início</label><select id="pAlI" name="almocoIni" data-act-change="prof-almoco">${optionsAlmoco(al[0])}</select></div>
    <div class="field"><label for="pAlF">Almoço: fim</label><select id="pAlF" name="almocoFim" data-act-change="prof-almoco">${optionsAlmoco(al[1])}</select></div>
    <p class="hint" style="grid-column:1/-1;margin:0">Os horários do almoço seguem a grade de Configurações (${passoGrade()} em ${passoGrade()} min). Folga e almoço se repetem toda semana: a grade mostra como indisponível e não permite agendar. Para uma folga em um dia só, use Bloquear horário na agenda. Escolha Sem almoço se não houver.</p>
    <div id="dlgAviso" style="grid-column:1/-1"></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="prof" data-id="${esc(id || '')}"`);
}
// helpers genéricos para os combo boxes multi-seleção (#pServ e #sProfs)
function comboToggle(sel, abrir) {
    const root = dlg.querySelector(sel);
    if (!root)
        return;
    const btn = root.querySelector('.serv-trigger'), drop = root.querySelector('.serv-drop');
    if (!btn || !drop)
        return;
    const vaiAbrir = abrir === undefined ? drop.hidden : !!abrir;
    drop.hidden = !vaiAbrir;
    btn.setAttribute('aria-expanded', String(vaiAbrir));
}
function comboFiltrar(sel, q) {
    const root = dlg.querySelector(sel);
    if (!root)
        return;
    const t = String(q || '').trim().toLowerCase();
    let vis = 0;
    root.querySelectorAll('[data-serv-nome]').forEach(l => { const escnd = !!t && !l.dataset.servNome.includes(t); l.hidden = escnd; if (!escnd)
        vis++; });
    root.querySelectorAll('[data-grupo]').forEach(g => { g.hidden = !g.querySelector('[data-serv-nome]:not([hidden])'); });
    const vz = root.querySelector('.serv-vazio');
    if (vz)
        vz.hidden = vis > 0;
}
function comboContar(sel) {
    const root = dlg.querySelector(sel);
    if (!root)
        return;
    const el = root.querySelector('[id$="Cont"]'), res = root.querySelector('.serv-trigger-txt');
    const todos = [...root.querySelectorAll('input[type="checkbox"]')], marc = todos.filter(c => c.checked);
    if (el)
        el.textContent = `${marc.length} de ${todos.length} marcado${marc.length === 1 ? '' : 's'}`;
    if (res) {
        const nomes = marc.map(c => c.closest('[data-serv-label]')?.dataset.servLabel || '').filter(Boolean);
        res.textContent = textoResumoCombo(nomes, root.dataset.comboVazio || 'Selecionar…');
        res.classList.toggle('vazio', !nomes.length);
    }
}
const profServToggle = abrir => comboToggle('#pServ', abrir);
const profServFiltrar = q => comboFiltrar('#pServ', q);
const profServContar = () => comboContar('#pServ');
const servProfToggle = abrir => comboToggle('#sProfs', abrir);
const servProfFiltrar = q => comboFiltrar('#sProfs', q);
const servProfContar = () => comboContar('#sProfs');
function dlgServ__impl(id) {
    const s = id ? byId('servicos', id) : { nome: '', categoria: '', preco: '', duracao: 30, profs: [], ativo: true };
    const cats = [...new Set(estado.db.servicos.map(x => x.categoria))];
    const usado = id ? estado.db.agendamentos.filter(a => a.servicoId === id).length : 0;
    // profissionais fora da lista (inativos, sem agenda) continuam executando o serviço: não saem ao salvar
    const visiveis = profsAgenda();
    const extra = id ? s.profs.filter(pid => !visiveis.some(p => p.id === pid)) : [];
    const botoes = !id ? '' : (usado
        ? (s.ativo ? '<button type="button" class="btn danger" data-act="desativar-serv" data-id="' + esc(id) + '">Desativar</button>' : '<button type="button" class="btn primary" data-act="reativar-serv" data-id="' + esc(id) + '">Reativar</button>')
        : '<button type="button" class="btn danger" data-act="excluir-serv" data-id="' + esc(id) + '">Excluir</button>' + (s.ativo ? '' : '<button type="button" class="btn primary" data-act="reativar-serv" data-id="' + esc(id) + '">Reativar</button>'));
    const explica = !id ? '' : (usado
        ? `<p class="serv-aviso"><b>Este serviço já foi usado em ${usado} agendamento${usado > 1 ? 's' : ''}</b>, por isso não pode ser excluído: o histórico e as comissões dependem dele. ${s.ativo ? 'Use <b>Desativar</b>: ele deixa de aparecer para novos agendamentos e o histórico fica como está.' : 'Ele está desativado. Use <b>Reativar</b> para voltar a oferecê-lo.'}</p>`
        : `<p class="serv-aviso">Este serviço nunca foi usado em um agendamento, então pode ser <b>excluído de vez</b>.${s.ativo ? '' : ' Ele está desativado: reative para voltar a oferecê-lo.'}</p>`);
    openDlg(id ? 'Editar serviço' : 'Novo serviço', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="sNome">Nome</label><input id="sNome" name="nome" value="${esc(s.nome)}" required maxlength="120"></div>
    <div class="field"><label for="sCat">Categoria</label><input id="sCat" name="categoria" list="catList" value="${esc(s.categoria)}" required maxlength="80"><datalist id="catList">${cats.map(c => `<option value="${esc(c)}">`).join('')}</datalist></div>
    <div class="field"><label for="sPreco">Preço (R$)</label><input id="sPreco" name="preco" inputmode="decimal" value="${esc(s.preco === '' ? '' : String(s.preco).replace('.', ','))}" required></div>
    <div class="field"><label for="sDur">Duração (minutos)</label><input id="sDur" name="duracao" type="number" inputmode="numeric" min="5" max="720" step="5" value="${esc(s.duracao)}" required data-desc="sDurDica" aria-describedby="sDurDica"><span class="hint" id="sDurDica">De 5 a 720, de 5 em 5.</span></div>
    ${camposProfsServ(visiveis, s.profs, extra)}
    ${explica ? `<div style="grid-column:1/-1">${explica}</div>` : ''}
  </div><p class="err" role="alert"></p>`, `${botoes}<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="serv" data-id="${esc(id || '')}"`);
}
/* RN-32: regra de comissão profissional x serviço */
function dlgRegra({ profId, id = null }) {
    const p = byId('profissionais', profId), r = id ? byId('regrasComissao', id) : null;
    if (!p || (id && !r)) {
        toast('Regra não encontrada.');
        return;
    }
    const tem = new Set(estado.db.regrasComissao.filter(x => x.profId === profId && x.id !== id).map(x => x.servicoId));
    const servs = estado.db.servicos.filter(s => (s.ativo && !tem.has(s.id)) || (r && s.id === r.servicoId)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    if (!servs.length) {
        toast('Todos os serviços já têm regra para este profissional.');
        return;
    }
    openDlg(id ? 'Editar regra de comissão' : 'Nova regra de comissão', `<div class="form-grid">
    <p class="muted" style="margin:0">${esc(p.nome)} · padrão <b>${p.comissao}%</b></p>
    <div class="field"><label for="rServ">Serviço</label><select id="rServ" name="servico" required>${servs.map(s => `<option value="${esc(s.id)}" ${r && s.id === r.servicoId ? 'selected' : ''}>${esc(s.nome)} — ${esc(s.categoria)}</option>`).join('')}</select></div>
    <div class="field"><label for="rPct">Comissão neste serviço (%)</label><input id="rPct" name="pct" inputmode="decimal" value="${esc(r ? String(r.pct).replace('.', ',') : '')}" required data-desc="rPctDica" aria-describedby="rPctDica"><span class="hint" id="rPctDica">De 0 a 100, até 2 casas (ex.: 12,5). Vale no lugar do padrão de ${p.comissao}% só para este serviço, nos próximos fechamentos. Os fechamentos já feitos não mudam.</span></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="regra" data-prof="${esc(profId)}" data-id="${esc(id || '')}"`);
}
/* RN-35: pagar comissões com qualquer valor */
function pcCalc() {
    const f = dlg.querySelector('form[data-form="paycomm"]'), el = dlg.querySelector('#pcSaldoDepois');
    if (!f || !el)
        return;
    const saldoC = Number(f.dataset.saldoc), n = parseMoney(f.elements.valor.value || ''), vC = isNaN(n) ? NaN : toC(n);
    if (isNaN(vC) || vC < 1) {
        el.textContent = 'Informe um valor maior que zero.';
        el.classList.remove('over');
        return;
    }
    const dep = saldoC - vC;
    el.textContent = dep < 0 ? `Adiantamento: o saldo fica ${brl(fromC(dep))} e é descontado das próximas comissões.` : `Saldo depois do pagamento: ${brl(fromC(dep))}`;
    el.classList.toggle('over', dep < 0);
}
function dlgPagarComissao(pid) {
    const p = byId('profissionais', pid);
    if (!p)
        return;
    const saldo = saldoProf(pid);
    openDlg(`Pagar comissões · ${esc(p.nome.split(' ')[0])}`, `<div class="form-grid">
    <p class="est-resumo"><span class="it">Saldo a receber <b>${brl(saldo)}</b></span></p>
    <div class="field"><label for="pcVal">Valor a pagar (R$)</label><input id="pcVal" name="valor" inputmode="decimal" autocomplete="off" value="${saldo > 0 ? esc(moedaCampo(saldo)) : ''}" placeholder="0,00" required data-act-input="pc-calc" data-desc="pcDica pcSaldoDepois" aria-describedby="pcDica pcSaldoDepois"><span class="hint" id="pcDica">Você decide o valor: pode ser menos que o saldo, o saldo todo ou mais (adiantamento).</span><span class="est-saldo" id="pcSaldoDepois"></span></div>
    <div class="field"><label for="pcForma">Forma de pagamento</label><select id="pcForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>
    <div class="field"><label for="pcObs">Observação (opcional)</label><input id="pcObs" name="obs" maxlength="200" autocomplete="off" placeholder="Ex.: adiantamento, vale"></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Pagar</button>`, `data-form="paycomm" data-id="${esc(pid)}" data-saldoc="${toC(saldo)}"`);
    pcCalc();
}
/* RN-30: inativar profissional, com a lista dos atendimentos futuros ainda abertos */
function dlgInativar__impl(pid) {
    const p = byId('profissionais', pid);
    if (!p || !p.ativo)
        return;
    const fut = futurosAbertosDoProf(pid);
    openDlg(`Inativar ${esc(p.nome.split(' ')[0])}?`, `<div class="form-grid">
    ${fut.length ? `<div class="aviso" role="alert"><b>${esc(p.nome.split(' ')[0])} tem ${fut.length} atendimento${fut.length > 1 ? 's' : ''} futuro${fut.length > 1 ? 's' : ''} em aberto:</b><ul>${fut.slice(0, 15).map(a => `<li>${esc(dayText(a.data))} ${hhmm(a.inicio)} · ${esc(nomeDe(a))} · ${esc(byId('servicos', a.servicoId)?.nome || '')}</li>`).join('')}${fut.length > 15 ? `<li>e mais ${fut.length - 15}</li>` : ''}</ul><p>Eles <b>continuam marcados</b> e aparecem nas comandas, mas saem da grade da agenda. Remarque para outro profissional antes, se for o caso.</p></div>` : '<p>Nenhum atendimento futuro em aberto.</p>'}
    <p class="muted" style="margin:0">${esc(p.nome)} some da agenda e das listas de novo agendamento. O histórico, as comissões e o extrato ficam guardados, e dá para reativar depois.</p>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button type="button" class="btn danger solid" data-act="confirm-inativar" data-id="${esc(pid)}">${fut.length ? 'Inativar mesmo assim' : 'Inativar'}</button>`);
}
function dlgMov__impl(d) {
    openDlg('Lançar no caixa', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="mTipo">Tipo</label><select id="mTipo" name="tipo"><option value="saida">Saída (despesa)</option><option value="entrada">Entrada avulsa</option></select></div>
    <div class="field" style="grid-column:1/-1"><label for="mDesc">Descrição</label><input id="mDesc" name="titulo" maxlength="200" placeholder="Ex.: Compra de materiais" required></div>
    <div class="field"><label for="mVal">Valor (R$)</label><input id="mVal" name="valor" inputmode="decimal" placeholder="0,00" required></div>
    <div class="field"><label for="mForma">Forma</label><select id="mForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Lançar</button>`, `data-form="mov" data-d="${esc(d)}"`);
}
function dlgValor__impl(title, label, formName, attrs, comForma = false, valorIni = '') {
    openDlg(title, `<div class="form-grid"><div class="field"><label for="vVal">${esc(label)}</label><input id="vVal" name="valor" inputmode="decimal" value="${esc(valorIni)}" placeholder="0,00" ${comForma === 'only' ? 'hidden' : ''}></div>
    ${comForma ? `<div class="field"><label for="vForma">Forma de pagamento</label><select id="vForma" name="forma">${['pix', 'dinheiro', 'credito', 'debito'].map(k => `<option value="${esc(k)}">${formaNome(k)}</option>`).join('')}</select></div>` : ''}
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Confirmar</button>`, `data-form="${esc(formName)}" ${attrs}`);
}
registrar({ optionsAlmoco, textoResumoCombo, camposServicosProf, camposProfsServ, dlgProf: dlgProf__impl, comboToggle, comboFiltrar, comboContar, profServToggle, profServFiltrar, profServContar, servProfToggle, servProfFiltrar, servProfContar, dlgServ: dlgServ__impl, dlgRegra, pcCalc, dlgPagarComissao, dlgInativar: dlgInativar__impl, dlgMov: dlgMov__impl, dlgValor: dlgValor__impl });
