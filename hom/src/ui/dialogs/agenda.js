// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): dialogs/agenda. Veja docs/arquitetura sobre o contexto da UI.
import { MOTIVO_BLOQUEIO_PADRAO } from '../../domain/catalogos.js';
import { STATUS, brl, byId, dlg, esc, estado, foraDoHorario, fromC, hhmm, iniciosDoDia, janelaDoDia, nomeDe, nowMin, openDlg, optionsServ, passoGrade, profsAgenda, registrar, servicosDoProf, toC, toast, today } from '../contexto.js';
/* RN-11: horas de início possíveis no dia (faixas abertas, de passo em passo). `extra`: um início já gravado fora da grade/horário,
   mantido na lista para não sumir ao editar. */
function optionsHoras(sel, d, extra = null) {
    const l = iniciosDoDia(d);
    if (extra !== null && !l.includes(extra)) {
        l.push(extra);
        l.sort((a, b) => a - b);
    }
    if (!l.length)
        return `<option value="">${esc(foraDoHorario(d, 0, 1) || 'Sem horário')}</option>`;
    return l.map(m => `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${hhmm(m)}${iniciosDoDia(d).includes(m) ? '' : ' (fora do horário)'}</option>`).join('');
}
// início padrão de um novo agendamento: hoje, o próximo ponto da grade a partir de agora; outros dias, o primeiro do dia
function inicioPadrao(d) {
    const l = iniciosDoDia(d);
    if (!l.length)
        return null;
    if (d === today())
        return l.find(m => m >= nowMin()) ?? l[l.length - 1];
    return l.find(m => m >= 9 * 60) ?? l[0];
}
function dlgAgendamento__impl({ d = today(), prof = '', inicio = null, c = '' }) {
    const profs = profsAgenda().filter(x => servicosDoProf(x.id).length); // RN-47: sem serviço marcado, o profissional não é oferecido ao agendar
    if (!profs.length || !estado.db.servicos.some(s => s.ativo)) {
        toast(profsAgenda().length && estado.db.servicos.some(s => s.ativo) ? 'Marque os serviços de ao menos um profissional (no cadastro dele) antes de agendar.' : 'Cadastre ao menos um profissional e um serviço antes de agendar.');
        return;
    }
    const p0 = profs.some(x => x.id === prof) ? prof : profs[0].id;
    const ini = inicio ?? inicioPadrao(d);
    openDlg('Novo agendamento', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="aCli">Cliente</label><select id="aCli" name="cliente" required><option value="">Escolher cliente…</option><option value="__novo">+ Novo cliente</option>${estado.db.clientes.slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map(x => `<option value="${esc(x.id)}" ${x.id === c ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field" id="aNovoWrap" hidden style="grid-column:1/-1"><label for="aNovoNome">Nome do novo cliente</label><input id="aNovoNome" name="novoNome" maxlength="120" autocomplete="off"><label for="aNovoTel">Celular</label><input id="aNovoTel" name="novoTel" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel"></div>
    <div class="field"><label for="aProf">Profissional</label><select id="aProf" name="prof" data-act-change="ag-prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === p0 ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field"><label for="aServ">Serviço</label><select id="aServ" name="servico" required>${optionsServ(p0)}</select></div>
    <div class="field"><label for="aData">Data</label><input id="aData" type="date" name="data" value="${esc(d)}" required data-act-change="ag-data"></div>
    <div class="field"><label for="aHora">Início</label><select id="aHora" name="inicio">${optionsHoras(ini, d)}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="aSt">Status inicial</label><select id="aSt" name="status"><option value="marcado">Marcado</option><option value="confirmado">Confirmado</option></select></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Agendar</button>`, 'data-form="agendar"');
}
// serviços que o profissional executa; `atual` mantém na lista o serviço já gravado (mesmo desativado) ao editar
function optionsServ__impl(pid, atual = null) {
    const l = estado.db.servicos.filter(s => (s.ativo && s.profs.includes(pid)) || s.id === atual);
    return l.length ? l.map(s => `<option value="${esc(s.id)}" data-preco="${esc(s.preco)}" ${s.id === atual ? 'selected' : ''}>${esc(s.nome)} — ${brl(s.preco)} · ${s.duracao} min${s.ativo ? '' : ' (desativado)'}</option>`).join('') : '<option value="">Nenhum serviço para este profissional</option>';
}
const moedaCampo = v => fromC(toC(v)).toFixed(2).replace('.', ',');
/* RN-19..22: editar/remarcar. Preço e duração ficam congelados; mudam ao trocar o serviço ou ao editar o preço. */
function dlgEditarAgendamento(id) {
    const a = byId('agendamentos', id);
    if (!a || a.fechamentoId || a.status === 'cancelado') {
        toast('Este item não pode mais ser editado.');
        return;
    }
    const profs = estado.db.profissionais.filter(x => (x.ativo && x.atende) || x.id === a.profId);
    openDlg('Editar agendamento', `<div class="form-grid two">
    <p class="muted" style="grid-column:1/-1;margin:0"><b>${esc(nomeDe(a))}</b> · ${esc(STATUS[a.status].nome)}</p>
    <div class="field"><label for="eProf">Profissional</label><select id="eProf" name="prof" data-act-change="ed-prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === a.profId ? 'selected' : ''}>${esc(x.nome)}${x.ativo ? '' : ' (inativo)'}</option>`).join('')}</select></div>
    <div class="field"><label for="eServ">Serviço</label><select id="eServ" name="servico" required data-act-change="ed-serv">${optionsServ(a.profId, a.servicoId)}</select></div>
    <div class="field"><label for="eData">Data</label><input id="eData" type="date" name="data" value="${esc(a.data)}" required data-act-change="ed-data"></div>
    <div class="field"><label for="eHora">Início</label><select id="eHora" name="inicio" data-orig-d="${esc(a.data)}" data-orig-i="${esc(a.inicio)}">${optionsHoras(a.inicio, a.data, a.inicio)}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="ePreco">Preço deste atendimento (R$)</label><input id="ePreco" name="preco" inputmode="decimal" value="${esc(moedaCampo(a.preco))}" required data-act-input="ed-preco" data-desc="ePrecoDica" aria-describedby="ePrecoDica"><span class="hint" id="ePrecoDica">Vale só para este atendimento; o preço do serviço no cadastro não muda. Ao trocar o serviço, o preço acompanha o novo serviço (você pode editar em seguida).</span></div>
    <p class="hint" style="grid-column:1/-1;margin:0">Mudar data, hora ou profissional de um item Confirmado volta o status para Marcado.</p>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="editar-ag" data-id="${esc(id)}"`);
}
/* RN-23/24: bloqueio de agenda (folga, almoço). Criar, editar e remover pela tela. */
function opcoesBloqueio(d, ini, fim) {
    const J = janelaDoDia(d), p = passoGrade(), ini0 = ini ?? J.ini;
    const pontos = [], fins = [];
    for (let m = J.ini; m <= J.fim; m += p) {
        if (m < J.fim)
            pontos.push(m);
        if (m > J.ini)
            fins.push(m);
    }
    for (const v of [ini, ini0])
        if (v !== null && !pontos.includes(v))
            pontos.push(v);
    if (fim !== null && !fins.includes(fim))
        fins.push(fim);
    pontos.sort((x, y) => x - y);
    fins.sort((x, y) => x - y);
    const o = (l, sel) => l.map(m => `<option value="${esc(m)}" ${m === sel ? 'selected' : ''}>${hhmm(m)}</option>`).join('');
    return { ini: o(pontos, ini0), fim: o(fins, fim ?? Math.min(ini0 + 60, J.fim)) };
}
function dlgBloqueio({ id = null, d = today(), prof = '' } = {}) {
    const b = id ? byId('bloqueios', id) : null;
    if (id && !b) {
        toast('Bloqueio não encontrado.');
        return;
    }
    const profs = estado.db.profissionais.filter(x => (x.ativo && x.atende) || (b && x.id === b.profId));
    if (!profs.length) {
        toast('Cadastre ao menos um profissional antes de bloquear a agenda.');
        return;
    }
    const data = b ? b.data : d, o = opcoesBloqueio(data, b ? b.inicio : (iniciosDoDia(data)[0] ?? null), b ? b.fim : null);
    openDlg(b ? 'Editar bloqueio' : 'Bloquear horário', `<div class="form-grid two">
    <div class="field" style="grid-column:1/-1"><label for="bProf">Profissional</label><select id="bProf" name="prof">${profs.map(x => `<option value="${esc(x.id)}" ${x.id === (b ? b.profId : (prof || profs[0].id)) ? 'selected' : ''}>${esc(x.nome)}</option>`).join('')}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="bData">Data</label><input id="bData" type="date" name="data" value="${esc(data)}" required data-act-change="blk-data"></div>
    <div class="field"><label for="bIni">Início</label><select id="bIni" name="inicio">${o.ini}</select></div>
    <div class="field"><label for="bFim">Fim</label><select id="bFim" name="fim">${o.fim}</select></div>
    <div class="field" style="grid-column:1/-1"><label for="bMot">Motivo (até 60 letras)</label><input id="bMot" name="motivo" maxlength="60" value="${esc(b ? b.motivo : '')}" placeholder="${esc(MOTIVO_BLOQUEIO_PADRAO)}" autocomplete="off" data-desc="bMotDica" aria-describedby="bMotDica"><span class="hint" id="bMotDica">Ex.: folga, almoço, curso. Vazio vale "${esc(MOTIVO_BLOQUEIO_PADRAO)}".</span></div>
  </div><div id="dlgAviso" aria-live="polite"></div><p class="err" role="alert"></p>`, `${b ? '<button type="button" class="btn danger" data-act="del-blk" data-id="' + esc(b.id) + '">Remover</button>' : ''}<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit" id="bSalvar">Salvar</button>`, `data-form="bloqueio" data-id="${esc(id || '')}"`);
}
/* Aviso dentro do diálogo (RN-24 e RN-30): primeiro envio mostra a lista e troca o botão; o segundo confirma. Qualquer mudança no formulário cancela o aviso. */
function mostrarAviso(f, html, rotuloBotao) {
    f.dataset.avisado = '1';
    const el = dlg.querySelector('#dlgAviso');
    el.innerHTML = `<div class="aviso" role="alert">${html}</div>`;
    const btn = f.querySelector('button[type="submit"]');
    f.dataset.rotuloOriginal = btn.textContent;
    btn.textContent = rotuloBotao;
    el.scrollIntoView?.({ block: 'nearest' });
}
function limparAviso(f) {
    if (!f.dataset.avisado)
        return;
    delete f.dataset.avisado;
    const el = dlg.querySelector('#dlgAviso');
    if (el)
        el.innerHTML = '';
    const btn = f.querySelector('button[type="submit"]');
    if (btn && f.dataset.rotuloOriginal)
        btn.textContent = f.dataset.rotuloOriginal;
}
const listaAgs = l => `<ul>${l.map(a => `<li>${hhmm(a.inicio)} ${esc(nomeDe(a))} · ${esc(byId('servicos', a.servicoId)?.nome || '')}</li>`).join('')}</ul>`;
registrar({ optionsHoras, inicioPadrao, dlgAgendamento: dlgAgendamento__impl, optionsServ: optionsServ__impl, moedaCampo, dlgEditarAgendamento, opcoesBloqueio, dlgBloqueio, mostrarAviso, limparAviso, listaAgs });
