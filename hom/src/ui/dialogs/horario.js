// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): dialogs/horario. Veja docs/arquitetura sobre o contexto da UI.
import { PASSOS_GRADE, DIAS_ORDEM, NOME_DIA, PERIODOS_COMISSAO, STATUS_MANUAIS } from '../../domain/catalogos.js';
import { ICON, STATUS, byId, dlg, esc, estado, focusKey, hhmm, openDlg, registrar, tela } from '../contexto.js';
const hzHora = m => (Number.isInteger(m) ? hhmm(m) : '');
const hzCampo = (id, rotulo, dia, k, m) => `<div class="hz-campo"><label for="${id}">${rotulo}</label><input id="${id}" type="time" step="${tela.hzEdit.passo * 60}" value="${esc(hzHora(m))}" data-hz="${k}" data-dia="${dia}"></div>`;
function hzCorpo() {
    return `<div class="field"><label for="hzPasso">Intervalo da grade</label><select id="hzPasso" name="passo" data-act-change="hz-passo">${PASSOS_GRADE.map(n => `<option value="${esc(n)}" ${n === tela.hzEdit.passo ? 'selected' : ''}>${n} minutos</option>`).join('')}</select><span class="hint">Os horários de início da agenda e os horários abaixo seguem este intervalo.</span></div>
    ${DIAS_ORDEM.map(i => {
        const dia = tela.hzEdit.dias[i], nm = esc(NOME_DIA[i]);
        return `<fieldset class="hz-dia"><legend>${nm}</legend>
        <label class="hz-aberto"><input type="checkbox" data-hz="aberto" data-dia="${i}" ${dia.aberto ? 'checked' : ''}> Aberto</label>
        ${dia.aberto ? `<div class="hz-linha">${hzCampo(`hz${i}e`, 'Entrada', i, 'entrada', dia.entrada)}${hzCampo(`hz${i}s`, 'Fechamento', i, 'saida', dia.saida)}</div>
          <label class="hz-aberto"><input type="checkbox" data-hz="almoco" data-dia="${i}" ${dia.almoco ? 'checked' : ''}> Fecha para o almoço</label>
          ${dia.almoco ? `<div class="hz-linha">${hzCampo(`hz${i}ai`, 'Almoço: início', i, 'ali', dia.almoco[0])}${hzCampo(`hz${i}af`, 'Almoço: fim', i, 'alf', dia.almoco[1])}</div>` : ''}` : '<p class="muted" style="margin:4px 0 0">Fechado.</p>'}
      </fieldset>`;
    }).join('')}`;
}
function hzRender(foco) {
    dlg.querySelector('#hzCorpo').innerHTML = hzCorpo();
    if (foco)
        dlg.querySelector(foco)?.focus();
}
/* O horário de funcionamento fica em Configurações (regra de organização: o que vale para todos fica lá; o que é de um profissional, na tela dele). */
function dlgHorario() {
    tela.hzEdit = JSON.parse(JSON.stringify(estado.db.config.horario));
    openDlg('Horário de funcionamento', `<div class="form-grid" id="hzCorpo">${hzCorpo()}</div><p class="hint">Atendimentos já marcados fora do novo horário continuam na agenda. O horário vale para novos agendamentos e remarcações.</p><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, 'data-form="horario"');
}
function dlgPeriodoComissao() {
    openDlg('Pagamento de comissões', `<div class="form-grid"><div class="field"><label for="cpPer">Periodicidade</label><select id="cpPer" name="periodo">${Object.entries(PERIODOS_COMISSAO).map(([k, n]) => `<option value="${esc(k)}" ${k === estado.db.config.comissaoPeriodo ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><span class="hint">Semanal: segunda a domingo. Quinzenal: dia 1 a 15 e dia 16 ao fim do mês. Mensal: o mês todo. Só organiza o saldo do período e o vencimento na tela da equipe; o gestor continua decidindo quanto e quando pagar.</span></div></div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, 'data-form="periodo"');
}
function dlgConfig__impl() {
    openDlg('Identificação', `<div class="form-grid">
    <div class="field"><label for="kEst">Nome do estabelecimento</label><input id="kEst" name="estabelecimento" value="${esc(estado.db.config.estabelecimento)}" maxlength="60" required autocomplete="off"></div>
    <div class="field"><label for="kUsu">Quem está usando (opcional)</label><input id="kUsu" name="usuario" value="${esc(estado.db.config.usuario)}" maxlength="60" autocomplete="off"><span class="hint">Aparece em &quot;Por:&quot; nos lançamentos. Vazio usa o nome do estabelecimento.</span></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, 'data-form="config"');
}
function dlgStatus__impl(id) {
    const a = byId('agendamentos', id), s = byId('servicos', a.servicoId), p = byId('profissionais', a.profId);
    dlg.innerHTML = `<div class="dlg-head" style="flex-direction:column;gap:0"><h2 id="dlgTitle">${hhmm(a.inicio)} - ${hhmm(a.inicio + a.duracao)}</h2><span class="muted"><b>${esc(s.nome)}</b> | ${esc(p.nome)}</span></div>
    ${STATUS_MANUAIS.map(k => `<button class="opt" data-act="set-status" data-id="${esc(id)}" data-s="${esc(k)}" ${a.status === k ? 'aria-current="true"' : ''}><i style="background:${STATUS[k].cor}"></i>${STATUS[k].nome}</button>`).join('')}
    <button class="opt" data-act="close-dlg" style="font-weight:900;border-bottom:0">Sair</button>`;
    tela.dlgOrigem = focusKey(document.activeElement);
    dlg.showModal();
}
function dlgCliente__impl(id) {
    const c = id ? byId('clientes', id) : { nome: '', tel: '', obs: '', aniversario: '' };
    openDlg(id ? 'Editar cliente' : 'Novo cliente', `<div class="form-grid">
    <div class="field"><label for="cNome">Nome completo</label><input id="cNome" name="nome" value="${esc(c.nome)}" maxlength="120" required autocomplete="off"></div>
    <div class="field"><label for="cTel">Celular</label><input id="cTel" name="tel" value="${esc(c.tel)}" inputmode="tel" placeholder="(11) 90000-0000" data-act-input="mask-tel" required><span class="hint">Formato (DDD) 9XXXX-XXXX</span></div>
    <div class="field"><label for="cAniv">Aniversário (opcional)</label><input id="cAniv" name="aniversario" value="${esc(c.aniversario || '')}" inputmode="numeric" placeholder="dd/mm ou dd/mm/aaaa" maxlength="10" data-act-input="mask-aniv" autocomplete="off"><span class="hint">Ex.: 15/03 ou 15/03/1990</span></div>
    <div class="field"><label for="cObs">Observações internas</label><textarea id="cObs" name="obs" maxlength="5000">${esc(c.obs)}</textarea></div>
  </div><p class="err" role="alert"></p>`, `${id ? `<button type="button" class="btn danger" data-act="del-cli" data-id="${esc(id)}">${ICON.trash} Excluir</button>` : ''}<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar</button>`, `data-form="cliente" data-id="${esc(id || '')}"`);
}
registrar({ hzHora, hzCampo, hzCorpo, hzRender, dlgHorario, dlgPeriodoComissao, dlgConfig: dlgConfig__impl, dlgStatus: dlgStatus__impl, dlgCliente: dlgCliente__impl });
