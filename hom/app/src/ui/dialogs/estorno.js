// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): dialogs/estorno. Veja docs/arquitetura sobre o contexto da UI.
import { formaValida, FORMAS } from '../../domain/catalogos.js';
import { ICON, brl, byId, comissaoEstorno, dlg, esc, estCalc, estornadoC, fromC, isMobile, moedaCampo, openDlg, parseMoney, registrar, saldoEstornavel, saldoProf, toC, toast } from '../contexto.js';
/* RN-10: diálogo de estorno em dois passos dentro do próprio <dialog>: 1) valor, forma e motivo; 2) conferência e confirmação final
   (substitui o confirm() nativo: some em alguns PWAs/celulares e não dá para estilizar nem ler com contexto). */
const EST_FORMA_SUB = () => 'Vira saldo, não sai do caixa';
function estAjudaForma() {
    const k = dlg.querySelector('input[name="forma"]')?.value, el = dlg.querySelector('#eFormaAjuda');
    if (!el || !formaValida(k))
        return;
    el.textContent = k === 'conta' ? 'Crédito do cliente: devolve como saldo na conta corrente do cliente e não sai do caixa.' : `${FORMAS[k].nome}: lança uma saída no caixa de hoje com o valor estornado.`;
}
/* "Saldo depois deste estorno", recalculado a cada tecla (em centavos). O leitor de tela recebe o texto só ao sair do campo. */
function estCalc__impl() {
    const f = dlg.querySelector('form[data-form="estorno"]'), el = dlg.querySelector('#eSaldo');
    if (!f || !el)
        return;
    const maxC = Number(f.dataset.maxc), n = parseMoney(f.elements.valor.value || ''), vC = isNaN(n) ? NaN : toC(n);
    let txt, over = false;
    if (isNaN(vC) || vC < 1)
        txt = 'Informe um valor a partir de R$ 0,01.';
    else if (vC > maxC) {
        txt = `Passa do máximo em ${brl(fromC(vC - maxC))}.`;
        over = true;
    }
    else if (vC === maxC)
        txt = 'Estorno total: o fechamento passa a Estornado e não sobra saldo.';
    else
        txt = `Saldo depois deste estorno: ${brl(fromC(maxC - vC))}`;
    el.textContent = txt;
    el.classList.toggle('over', over);
    if (!isNaN(vC) && vC >= 1 && vC <= maxC)
        estComSugestao(f, vC); // a sugestão de comissão acompanha o valor do estorno
    estComAvisos(f);
}
/* RN-10: comissão a devolver por profissional. Sugestão proporcional (comissaoEstorno); o campo é do gestor: se ele já mexeu (data-sujo), a sugestão não o sobrescreve. */
function estComSugestao(f, vC) {
    const fech = byId('fechamentos', f.dataset.id);
    if (!fech)
        return;
    for (const c of comissaoEstorno(fech, vC)) {
        const campo = f.elements['com-' + c.profId];
        if (!campo)
            continue;
        campo.dataset.sug = c.sugC;
        campo.dataset.falta = c.faltaC;
        if (campo.dataset.sujo !== '1')
            campo.value = moedaCampo(fromC(c.sugC));
    }
}
function estComAvisos(f) {
    f.querySelectorAll('.est-com').forEach(box => {
        const campo = box.querySelector('input'), av = box.querySelector('.est-com-aviso'), nome = box.dataset.nome;
        const n = parseMoney(campo.value || ''), dC = isNaN(n) ? NaN : toC(n), falta = Number(campo.dataset.falta), saldoC = Number(box.dataset.saldoc);
        box.querySelector('.est-com-sug').textContent = `Sugerido: ${brl(fromC(Number(campo.dataset.sug)))}`;
        let t = '', over = false;
        if (isNaN(dC) || dC < 0) {
            t = 'Valor inválido.';
            over = true;
        }
        else if (dC > falta) {
            t = `Passa do máximo em ${brl(fromC(dC - falta))}.`;
            over = true;
        }
        else if (dC === 0)
            t = `${nome} não devolve comissão neste estorno.`;
        else if (saldoC - dC < 0) {
            t = `Comissão já paga: o saldo de ${nome} ficará negativo em ${brl(fromC(dC - saldoC))} e será descontado no próximo pagamento.`;
            over = true;
        }
        else
            t = `Saldo de ${nome} depois: ${brl(fromC(saldoC - dC))}.`;
        av.textContent = t;
        av.classList.toggle('over', over);
    });
}
function estPasso(f, passo, pl) {
    const conf = passo === 'confirma', pc = dlg.querySelector('#eConfirma');
    f.dataset.passo = passo;
    dlg.querySelector('#eEdit').hidden = conf;
    pc.hidden = !conf;
    dlg.querySelector('#dlgTitle').textContent = conf ? 'Confirmar estorno' : f.dataset.titulo;
    dlg.querySelector('.dlg-foot').innerHTML = conf
        ? `<button type="button" class="btn ghost" data-act="est-voltar">Voltar e editar</button><button class="btn danger solid" type="submit">Confirmar estorno</button>`
        : `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger" type="submit">Revisar estorno</button>`;
    const e = dlg.querySelector('.err');
    if (e)
        e.textContent = '';
    dlg.scrollTo?.({ top: 0 });
    if (conf) {
        const set = (id, t) => { dlg.querySelector(id).textContent = t; };
        set('#cVal', brl(fromC(pl.vC)));
        set('#cForma', FORMAS[pl.forma].nome + (pl.forma === 'conta' ? ' (vira saldo, não sai do caixa)' : ' (sai do caixa de hoje)'));
        set('#cMot', pl.motivo);
        set('#cSaldo', brl(fromC(pl.saldoC - pl.vC)));
        dlg.querySelector('#cComWrap').hidden = !pl.comissoes.length;
        set('#cComs', pl.comissoes.map(c => `${byId('profissionais', c.profId)?.nome.split(' ')[0] || 'Profissional'}: ${c.escolhidoC > 0 ? brl(fromC(c.escolhidoC)) : 'não devolve'}`).join(' · '));
        pc.focus();
    }
    else
        (isMobile() ? dlg.querySelector('#dlgTitle') : f.elements.valor).focus();
}
function dlgEstorno__impl(fid) {
    const f = byId('fechamentos', fid);
    if (!f || f.status !== 'pago') {
        toast('Só dá para estornar um fechamento pago.');
        return;
    }
    const max = saldoEstornavel(f), forma0 = Object.hasOwn(FORMAS, f.forma) ? f.forma : 'pix', titulo = `Estornar fechamento nº ${esc(f.numero)}`;
    // RN-10: comissão a devolver por profissional (sugestão proporcional editável; o gestor decide)
    const comBloco = (() => {
        const l = comissaoEstorno(f, toC(max));
        if (!l.length)
            return '';
        return `<div class="field" id="eComBloco" role="group" aria-labelledby="eComLbl"><span class="lbl" id="eComLbl">Comissão a devolver</span>
      <span class="hint" id="eComAjuda">Sugerida na proporção do estorno. Quem decide é você: informe quanto cada profissional devolve, de R$ 0,00 até o que ainda não foi devolvido.</span>
      ${l.map(c => {
            const pr = byId('profissionais', c.profId), nome = pr ? pr.nome.split(' ')[0] : 'Profissional';
            return `<div class="est-com" data-nome="${esc(nome)}" data-saldoc="${toC(saldoProf(c.profId))}"><div class="between"><label for="eCom-${esc(c.profId)}"><b>${esc(nome)}</b></label><span class="muted est-com-meta">recebeu ${brl(fromC(c.recC))} · máx. ${brl(fromC(c.faltaC))}</span></div>
          <div class="est-com-linha"><input id="eCom-${esc(c.profId)}" name="com-${esc(c.profId)}" inputmode="decimal" autocomplete="off" value="${esc(moedaCampo(fromC(c.sugC)))}" data-act-input="est-com" data-sug="${c.sugC}" data-falta="${c.faltaC}" aria-describedby="eComAv-${esc(c.profId)}"><button type="button" class="link" data-act="est-com-prop" data-prof="${esc(c.profId)}">Proporcional</button><button type="button" class="link" data-act="est-com-zero" data-prof="${esc(c.profId)}">Não devolver</button></div>
          <span class="est-com-sug muted"></span><span class="est-com-aviso" id="eComAv-${esc(c.profId)}" role="status"></span></div>`;
        }).join('')}
    </div>`;
    })();
    openDlg(titulo, `<div id="eEdit" class="form-grid">
    <p class="est-resumo" id="eResumo"><span class="it">Total <b>${brl(f.total)}</b></span><span class="sep" aria-hidden="true"> · </span><span class="it">já estornado <b>${brl(fromC(estornadoC(f)))}</b></span><span class="sep" aria-hidden="true"> · </span><span class="it">máximo <b>${brl(max)}</b></span></p>
    <div class="field est-valor">
      <div class="between"><label for="eVal">Valor a estornar (R$)</label><button type="button" class="link" data-act="est-max">Usar o máximo</button></div>
      <div class="est-input"><input id="eVal" name="valor" inputmode="decimal" autocomplete="off" value="${esc(max.toFixed(2).replace('.', ','))}" placeholder="0,00" required data-act-input="est-calc" data-desc="eValAjuda eSaldo" aria-describedby="eValAjuda eSaldo">${ICON.edit}</div>
      <span class="hint" id="eValAjuda">Você pode editar. Já vem com o máximo (${brl(max)}); diminua para estornar só uma parte.</span>
      <span class="est-saldo" id="eSaldo"></span><span class="sr" id="eSaldoLive" role="status" aria-live="polite"></span>
    </div>
    <div class="field"><span class="lbl" id="eFormaLbl">Devolver como</span>
      <div class="paygrid compact" role="radiogroup" aria-labelledby="eFormaLbl" aria-describedby="eFormaAjuda">
        ${Object.entries(FORMAS).map(([k, x]) => `<button type="button" class="payopt" role="radio" aria-checked="${k === forma0}" tabindex="${k === forma0 ? 0 : -1}" data-act="forma" data-k="${esc(k)}"><b>${esc(x.nome)}</b>${k === 'conta' ? `<small>${EST_FORMA_SUB(k)}</small>` : ''}${k === f.forma ? '<small>Forma do pagamento</small>' : ''}</button>`).join('')}
      </div>
      <input type="hidden" name="forma" value="${esc(forma0)}">
      <p class="est-ajuda" id="eFormaAjuda" role="status"></p>
    </div>
    ${comBloco}
    <div class="field"><label for="eMot">Motivo do estorno</label><textarea id="eMot" name="motivo" maxlength="200" required data-act-input="est-mot" data-desc="eMotAj" aria-describedby="eMotAj"></textarea><span class="hint" id="eMotAj">De 3 a 200 caracteres · <span id="eMotCont">0</span>/200</span></div>
  </div>
  <div id="eConfirma" role="group" aria-labelledby="dlgTitle" tabindex="-1" class="form-grid" hidden>
    <dl class="est-dl"><div><dt>Valor</dt><dd id="cVal"></dd></div><div><dt>Devolução</dt><dd id="cForma"></dd></div><div><dt>Motivo</dt><dd id="cMot"></dd></div><div><dt>Saldo do fechamento depois</dt><dd id="cSaldo"></dd></div><div id="cComWrap"><dt>Comissão devolvida</dt><dd id="cComs"></dd></div></dl>
    <p class="est-aviso">Isso não pode ser desfeito.</p>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger" type="submit">Revisar estorno</button>`, `data-form="estorno" data-id="${esc(f.id)}" data-maxc="${toC(max)}" data-titulo="${esc(titulo)}" data-passo="edita"`);
    estCalc();
    estAjudaForma();
    if (!isMobile())
        dlg.querySelector('#eVal').select();
}
registrar({ EST_FORMA_SUB, estAjudaForma, estCalc: estCalc__impl, estComSugestao, estComAvisos, estPasso, dlgEstorno: dlgEstorno__impl });
