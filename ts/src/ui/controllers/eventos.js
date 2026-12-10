// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): controllers/eventos. Veja docs/arquitetura sobre o contexto da UI.
import { DataISO } from '../../domain/compartilhado/data-iso.js';
import { $, SEG_FORMS, recAgir, STATUS, abrirImportarPlanilha, abrirImportarVCard, act, addCreditoCliente, agenda, agendamentosNoBloqueio, alternarSenha, apagarTudoDoAparelho, ativarServico, baixarModeloCsv, baixarModeloExcel, brl, byId, caixa, cleanDate, clientes, closeDlg, comecarVazio, configuracao, confirmarImportacaoPlanilha, criarAgendamento, dlg, dlgAgendamento, dlgApagarTudo, dlgBloqueio, dlgCliente, dlgConfig, dlgConfirmar, dlgEditarAgendamento, dlgErr, dlgEsqueciPin, dlgEstorno, dlgHorario, dlgInativar, dlgLicencaFonte, dlgMenuImportarClientes, dlgMov, dlgNovidades, dlgPagarComissao, dlgPeriodoComissao, dlgProf, dlgRegra, dlgServ, dlgStatus, dlgTrocarPin, dlgValor, editarAgendamento, entregarBackup, equipe, esc, escolherForma, estCalc, estComAvisos, estPasso, estado, estornar, excluirServico, exportar, exportarBackupAutomatico, falha, fechar, fecharPrimeiroAcesso, foraDoHorario, fromC, hex, hhmm, hourPx, hzRender, importarContatosDoCelular, inativarProfissional, instalarApp, isDate, isMobile, lembreteNome, limparAviso, listaAgs, listaClientes, maskTel, minutosNome, moedaCampo, mostrarAviso, mostrarPrimeiroAcesso, mudarStatus, nomeDe, nowMin, opcoesBloqueio, openComanda, optionsHoras, optionsServ, pagarComissoes, parseMoney, parsePct, passoGrade, pcCalc, pedirPersistencia, planejarEstorno, profServContar, profServFiltrar, profServToggle, reativarProfissional, recalcFech, receberPendente, registrar, removerBloqueio, removerRegraComissao, render, renderAlertas, renderDetail, renderSafe, salvarBloqueio, salvarHorario, salvarLembreteBackup, salvarPeriodoComissao, salvarRegraComissao, salvarServico, segBackupSenhaAlternar, segBioAlternar, segBioLock, segBloquear, segGravar, segLer, segurancaConfigurar, segurancaDesativar, servProfContar, servProfFiltrar, servProfToggle, sessao, sessaoUi, tela, toMin, toast, today, tx, validarBloqueio } from '../contexto.js';
/* ---------- Eventos (delegação) ---------- */
function act__impl(fn) { try {
    tx(fn);
    render();
    return true;
}
catch (e) {
    toast(e.message);
    dlgErr(e.message);
    return false;
} }
const setInertFora = on => { for (const el of document.querySelectorAll('.main,#detail'))
    el.inert = on; };
const openMenu = () => {
    tela.menuOrigem = document.activeElement;
    $('#side').classList.add('open');
    $('#scrim').classList.add('open');
    $('.menu-btn').setAttribute('aria-expanded', 'true');
    if (isMobile()) {
        setInertFora(true);
        $('#side .mi')?.focus();
    }
};
const closeMenu = ({ devolverFoco = true } = {}) => {
    const estavaAberto = $('#side').classList.contains('open');
    $('#side').classList.remove('open');
    $('#scrim').classList.remove('open');
    $('.menu-btn').setAttribute('aria-expanded', 'false');
    setInertFora(false);
    if (estavaAberto && devolverFoco)
        (tela.menuOrigem?.isConnected ? tela.menuOrigem : $('.menu-btn')).focus();
};
function goDay(d) { const q = new URLSearchParams(tela.route.q); q.set('d', d); location.hash = `#/${tela.route.name}?${q}`; }
const SEG_LOCK_ACTS = new Set(['seg-bio-lock', 'seg-esqueci', 'ver-senha', 'close-dlg']); // + rec-*: recAgir (SPEC-002) só deixa passar a recuperação em curso
document.addEventListener('click', async (e) => {
    if (dlg.open && !e.target.closest('.serv-combo')) {
        profServToggle(false);
        servProfToggle(false);
    }
    const el = e.target.closest('[data-act]');
    if (!el)
        return;
    const a = el.dataset.act, ds = el.dataset;
    if (sessao.bloqueado && !SEG_LOCK_ACTS.has(a) && !a.startsWith('rec-'))
        return;
    switch (a) {
        case 'menu':
            openMenu();
            break;
        case 'close-menu':
            closeMenu();
            break;
        case 'close-dlg':
            closeDlg();
            break;
        case 'close-detail':
            tela.detailSel = null;
            sessaoUi?.gravar({ detailSel: null });
            renderDetail();
            break;
        case 'day':
            goDay(ds.d);
            break;
        case 'toggle-prof':
            tela.filtroProfs.has(ds.id) ? tela.filtroProfs.delete(ds.id) : tela.filtroProfs.add(ds.id);
            sessaoUi?.gravar({ filtroProfs: [...tela.filtroProfs] });
            render();
            break;
        case 'open-comanda':
            e.stopPropagation();
            openComanda(ds.c, ds.d);
            break;
        case 'open-comanda-route':
            location.hash = `#/comanda/${ds.c}/${ds.d}`;
            break;
        case 'slot': {
            if (e.target !== el)
                return;
            const step = Math.max(30, passoGrade()), m = Number(ds.ini) + Math.floor((e.offsetY / hourPx()) * 60 / step) * step; // RN-11: o clique cai num ponto da grade
            const fora = foraDoHorario(ds.d, m, m + passoGrade());
            if (fora) {
                toast(fora);
                return;
            }
            dlgAgendamento({ d: ds.d, prof: ds.prof, inicio: m });
            break;
        }
        case 'new-slot':
            e.stopPropagation();
            dlgAgendamento({ d: ds.d, prof: ds.prof });
            break;
        case 'new-ag':
            dlgAgendamento({ d: ds.d || today(), c: ds.c || '' });
            break;
        case 'status':
            dlgStatus(ds.id);
            break;
        case 'set-status':
            if (act(() => mudarStatus(ds.id, ds.s))) {
                closeDlg();
                toast(`Status: ${STATUS[ds.s].nome}`);
            }
            break;
        case 'del-ag':
            if (await dlgConfirmar({ titulo: 'Excluir item', mensagem: 'Excluir este item da comanda?', confirmar: 'Excluir', perigo: true }))
                act(() => agenda.excluirItem(ds.id));
            break;
        case 'new-blk':
            dlgBloqueio({ d: ds.d });
            break;
        case 'edit-blk':
            e.stopPropagation();
            dlgBloqueio({ id: ds.id });
            break;
        case 'del-blk':
            e.stopPropagation();
            if (await dlgConfirmar({ titulo: 'Remover bloqueio', mensagem: 'Remover este bloqueio de agenda?', confirmar: 'Remover', perigo: true }) && act(() => removerBloqueio(ds.id)))
                closeDlg();
            break;
        case 'edit-ag':
            dlgEditarAgendamento(ds.id);
            break;
        case 'horario':
            dlgHorario();
            break;
        case 'periodo-comissao':
            dlgPeriodoComissao();
            break;
        case 'inativar-prof':
            dlgInativar(ds.id);
            break;
        case 'confirm-inativar':
            if (act(() => inativarProfissional(ds.id))) {
                tela.filtroProfs = null;
                closeDlg();
                toast('Profissional inativado');
            }
            break;
        case 'reativar-prof':
            if (act(() => reativarProfissional(ds.id))) {
                tela.filtroProfs = null;
                toast('Profissional reativado');
            }
            break;
        case 'new-regra':
            dlgRegra({ profId: ds.id });
            break;
        case 'edit-regra': {
            const r = byId('regrasComissao', ds.id);
            if (r)
                dlgRegra({ profId: r.profId, id: r.id });
            break;
        }
        case 'del-regra':
            if (await dlgConfirmar({ titulo: 'Excluir regra de comissão', mensagem: 'Excluir esta regra? O serviço volta a usar o percentual padrão do profissional nos próximos fechamentos.', confirmar: 'Excluir', perigo: true }) && act(() => removerRegraComissao(ds.id)))
                toast('Regra excluída');
            break;
        case 'forma':
            escolherForma(el);
            break;
        case 'fechar-pendente': {
            const desc = parseMoney($('#fDesc').value || 0);
            if (!(await dlgConfirmar({ titulo: 'Fechar sem pagamento', mensagem: 'Fechar sem pagamento? O valor ficará como débito na conta do cliente.', confirmar: 'Fechar pendente' })))
                break;
            try {
                const f = tx(() => fechar({ clienteId: ds.c, data: ds.d, desconto: desc, pagarAgora: false }));
                toast(`Fechamento nº ${f.numero} pendente`);
                location.hash = `#/cliente/${ds.c}?tab=fechamentos`;
            }
            catch (er) {
                $('#fErr').textContent = er.message;
            }
            break;
        }
        case 'caixa-filtro':
            tela.caixaFiltro = ds.k;
            sessaoUi?.gravar({ caixaFiltro: tela.caixaFiltro });
            render();
            break;
        case 'edit-inicial':
            dlgValor('Valor inicial do caixa', 'Valor em caixa na abertura (R$)', 'inicial', `data-d="${esc(ds.d)}"`, false, String(estado.db.caixaInicial[ds.d] || '').replace('.', ','));
            break;
        case 'new-mov':
            dlgMov(ds.d);
            break;
        case 'new-cli':
            dlgCliente();
            break;
        case 'del-cli': {
            const cli = byId('clientes', ds.id);
            if (!cli)
                break;
            if (clientes.emUso(ds.id)) {
                toast('Este cliente tem agendamentos, fechamentos ou conta corrente e não pode ser excluído.');
                dlgErr('Este cliente tem agendamentos, fechamentos ou conta corrente e não pode ser excluído.');
                break;
            }
            if (!(await dlgConfirmar({ titulo: 'Excluir cliente', mensagem: `Excluir o cliente ${cli.nome}? Isto não pode ser desfeito.`, confirmar: 'Excluir', perigo: true })))
                break;
            if (act(() => clientes.excluir(ds.id))) {
                closeDlg();
                if (tela.route.name === 'cliente')
                    location.hash = '#/clientes';
                toast('Cliente excluído');
            }
            break;
        }
        case 'edit-cli':
            dlgCliente(ds.id);
            break;
        case 'add-credito':
            dlgValor('Adicionar crédito', 'Valor do crédito / sinal (R$)', 'credito', `data-id="${esc(ds.id)}"`, true);
            break;
        case 'estornar':
            dlgEstorno(ds.id);
            break;
        case 'est-max': {
            const i = el.closest('form').elements.valor;
            i.value = (Number(el.closest('form').dataset.maxc) / 100).toFixed(2).replace('.', ',');
            estCalc();
            dlg.querySelector('#eSaldoLive').textContent = dlg.querySelector('#eSaldo').textContent;
            i.focus();
            break;
        }
        case 'est-com-prop':
        case 'est-com-zero': {
            const form = el.closest('form'), c = form.elements['com-' + ds.prof];
            if (a === 'est-com-prop') {
                c.value = moedaCampo(fromC(Number(c.dataset.sug)));
                delete c.dataset.sujo;
            }
            else {
                c.value = '0,00';
                c.dataset.sujo = '1';
            }
            estComAvisos(form);
            c.focus();
            break;
        }
        case 'est-voltar':
            estPasso(el.closest('form'), 'edita');
            break;
        case 'receber':
            dlgValor('Receber fechamento', 'Valor', 'receber', `data-id="${esc(ds.id)}"`, 'only');
            break;
        case 'prof-serv-toggle':
            profServToggle();
            break;
        case 'prof-serv-todos':
        case 'prof-serv-nenhum': {
            dlg.querySelectorAll('#pServ input[name=servicos]').forEach(c => { if (!c.closest('[hidden]'))
                c.checked = a === 'prof-serv-todos'; }); // só os listados (respeita o filtro)
            limparAviso(el.closest('form'));
            profServContar();
            break;
        }
        case 'serv-prof-toggle':
            servProfToggle();
            break;
        case 'serv-prof-todos':
        case 'serv-prof-nenhum': {
            dlg.querySelectorAll('#sProfs input[name=profs]').forEach(c => { if (!c.closest('[hidden]'))
                c.checked = a === 'serv-prof-todos'; });
            servProfContar();
            break;
        }
        case 'new-prof':
            dlgProf();
            break;
        case 'edit-prof':
            dlgProf(ds.id);
            break;
        case 'pay-comm':
            dlgPagarComissao(ds.id);
            break;
        case 'new-serv':
            dlgServ();
            break;
        case 'edit-serv':
            dlgServ(ds.id);
            break;
        case 'desativar-serv':
            if (await dlgConfirmar({ titulo: 'Desativar serviço', mensagem: 'Desativar este serviço? Ele deixa de aparecer para novos agendamentos e o histórico fica.', confirmar: 'Desativar', perigo: true }) && act(() => ativarServico(ds.id, false))) {
                closeDlg();
                toast('Serviço desativado');
            }
            break;
        case 'reativar-serv':
            if (act(() => ativarServico(ds.id, true))) {
                closeDlg();
                toast('Serviço reativado');
            }
            break;
        case 'excluir-serv':
            if (await dlgConfirmar({ titulo: 'Excluir serviço', mensagem: 'Excluir este serviço de vez? Ele nunca foi usado, então nada do histórico é perdido. Isto não pode ser desfeito.', confirmar: 'Excluir', perigo: true }) && act(() => excluirServico(ds.id))) {
                closeDlg();
                toast('Serviço excluído');
            }
            break;
        case 'export':
            exportar();
            break;
        case 'import':
            $('#fileIn').click();
            break;
        case 'imp-plan':
            abrirImportarPlanilha(ds.tipo);
            break;
        case 'imp-contatos-menu':
            dlgMenuImportarClientes();
            break;
        case 'imp-contatos-celular':
            importarContatosDoCelular();
            break;
        case 'imp-vcf':
            abrirImportarVCard();
            break;
        case 'mod-xlsx':
            baixarModeloExcel();
            break;
        case 'mod-csv':
            baixarModeloCsv(ds.tipo);
            break;
        case 'confirm-plan':
            confirmarImportacaoPlanilha();
            break;
        case 'novidades':
            dlgNovidades();
            break;
        case 'licenca-fonte':
            dlgLicencaFonte();
            break;
        case 'pedir-persistencia':
            pedirPersistencia();
            break;
        case 'apagar-tudo':
            dlgApagarTudo();
            break;
        case 'apagar-exportar': {
            const marcar = () => { const fm = dlg.querySelector('form[data-form="apagar"]'); if (fm) {
                fm.dataset.exportado = '1';
                dlg.querySelector('#apagarBk').textContent = 'Backup exportado. Confira o arquivo na pasta de downloads.';
            } };
            const r = exportar();
            if (r === true)
                marcar();
            else if (r)
                r.then(ok => { if (ok) {
                    dlgApagarTudo();
                    marcar();
                } }); // o diálogo de senha tomou o lugar deste: reabre já marcado
            break;
        }
        case 'seguranca-config':
            segurancaConfigurar();
            break;
        case 'seguranca-desligar':
            segurancaDesativar();
            break;
        case 'seguranca-trocar':
            dlgTrocarPin();
            break;
        case 'seguranca-bloquear':
            segBloquear();
            break;
        case 'seguranca-bio':
            segBioAlternar();
            break;
        case 'seguranca-backup-senha':
            segBackupSenhaAlternar();
            break;
        case 'seg-bio-lock':
            segBioLock();
            break;
        case 'seg-esqueci':
            dlgEsqueciPin();
            break;
        case 'rec-codigo-abrir':
        case 'rec-bio-usar':
        case 'rec-cancelar':
        case 'rec-adiar':
        case 'rec-rever':
        case 'rec-pdf':
        case 'rec-qr':
        case 'rec-pdf-abrir':
        case 'rec-qr-arquivo':
        case 'rec-qr-cam':
        case 'rec-qr-parar':
        case 'rec-conferir':
        case 'rec-depois':
        case 'rec-gerar':
        case 'rec-bio-config':
        case 'rec-vista':
            recAgir(a);
            break;
        case 'onb-voltar':
            mostrarPrimeiroAcesso(1);
            break;
        case 'onb-pular':
            fecharPrimeiroAcesso(true);
            toast('Você pode configurar o PIN depois em Configurações');
            break;
        case 'ver-senha':
            alternarSenha(el);
            break;
        case 'config':
            dlgConfig();
            break;
        case 'export-bak':
            exportarBackupAutomatico();
            break;
        case 'dismiss-lembrete':
            estado.lembreteAdiado = true;
            renderAlertas();
            break;
        case 'rescue-export':
            if (estado.locked?.raw != null)
                entregarBackup(estado.locked.raw, `zion-agenda-dados-originais-${today()}.json`);
            break;
        case 'rescue-empty':
            comecarVazio();
            break;
        case 'install':
            instalarApp();
            break;
    }
});
function fecharComboAberto() {
    const drop = dlg.querySelector('.serv-drop:not([hidden])');
    if (!drop)
        return false;
    const combo = drop.closest('.serv-combo'), btn = combo?.querySelector('.serv-trigger');
    drop.hidden = true;
    if (btn) {
        btn.setAttribute('aria-expanded', 'false');
        btn.focus();
    }
    return true;
}
document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && dlg.open && fecharComboAberto()) {
        e.preventDefault();
        e.stopPropagation();
    }
});
dlg.addEventListener('cancel', e => {
    if (fecharComboAberto())
        e.preventDefault();
});
document.addEventListener('input', e => {
    if (sessao.bloqueado)
        return;
    const a = e.target.dataset.actInput;
    if (!a)
        return;
    if (a === 'recalc')
        recalcFech();
    if (a === 'pc-calc')
        pcCalc();
    if (a === 'ed-preco')
        e.target.dataset.sujo = '1'; // o preço foi editado à mão: trocar o serviço não o sobrescreve
    if (a === 'est-calc')
        estCalc();
    if (a === 'est-com') {
        e.target.dataset.sujo = '1';
        estComAvisos(e.target.closest('form'));
    }
    if (a === 'est-mot')
        dlg.querySelector('#eMotCont').textContent = e.target.value.length;
    if (a === 'mask-tel')
        e.target.value = maskTel(e.target.value);
    if (a === 'mask-aniv')
        e.target.value = DataISO.mascararAniversario(e.target.value);
    if (a === 'busca-cli') {
        tela.cliBusca = e.target.value;
        sessaoUi?.gravar({ cliBusca: tela.cliBusca });
        $('#cliLista').innerHTML = listaClientes(e.target.value);
    }
    if (a === 'prof-serv-filtro')
        profServFiltrar(e.target.value);
    if (a === 'serv-prof-filtro')
        servProfFiltrar(e.target.value);
});
document.addEventListener('input', e => { const fm = e.target.closest?.('form[data-form="prof"]'); if (fm && e.target.id !== 'pServBusca')
    limparAviso(fm); });
/* horário de funcionamento: cada campo atualiza o estado em edição (hzEdit) */
document.addEventListener('input', e => {
    const t = e.target, k = t.dataset.hz;
    if (!k || !tela.hzEdit || !['entrada', 'saida', 'ali', 'alf'].includes(k))
        return;
    const m = /^\d{2}:\d{2}$/.test(t.value) ? toMin(t.value) : NaN, dia = tela.hzEdit.dias[t.dataset.dia];
    if (k === 'entrada' || k === 'saida')
        dia[k] = m;
    else
        dia.almoco[k === 'ali' ? 0 : 1] = m;
});
document.addEventListener('input', e => { const fm = e.target.closest?.('form[data-form="bloqueio"]'); if (fm)
    limparAviso(fm); });
document.addEventListener('change', e => {
    if (sessao.bloqueado)
        return;
    const t = e.target;
    const fm = t.closest?.('form[data-form="bloqueio"]');
    if (fm)
        limparAviso(fm);
    if (t.dataset.hz === 'aberto' || t.dataset.hz === 'almoco') {
        const dia = tela.hzEdit.dias[t.dataset.dia];
        if (t.dataset.hz === 'aberto')
            dia.aberto = t.checked;
        else
            dia.almoco = t.checked ? [12 * 60, 13 * 60] : null;
        hzRender(`[data-hz="${t.dataset.hz}"][data-dia="${t.dataset.dia}"]`);
    }
    const fp = t.closest?.('form[data-form="prof"]');
    if (fp && t.name === 'servicos') {
        limparAviso(fp);
        profServContar();
    }
    const fs = t.closest?.('form[data-form="serv"]');
    if (fs && t.name === 'profs')
        servProfContar();
    if (fp && t.dataset.actChange === 'prof-almoco' && t.value === '') { // Sem almoço vale para os dois campos
        const outro = fp.elements[t.name === 'almocoIni' ? 'almocoFim' : 'almocoIni'];
        outro.value = '';
    }
    if (t.dataset.actChange === 'lembrete-dias') {
        if (act(() => salvarLembreteBackup(Number(t.value))))
            toast(`Lembrete de backup: ${lembreteNome(Number(t.value)).toLowerCase()}`);
    }
    if (t.dataset.actChange === 'seg-minutos') {
        const est = segLer();
        if (est?.pin) {
            try {
                segGravar({ ...est, minutos: Number(t.value) });
                sessao.ultimaAtividade = Date.now();
                toast(`Bloqueio: ${minutosNome(Number(t.value)).toLowerCase()}`);
            }
            catch {
                toast('Não foi possível gravar a alteração.');
            }
        }
    }
    if (t.dataset.actChange === 'hz-passo') {
        tela.hzEdit.passo = Number(t.value);
        hzRender('#hzPasso');
    }
    if (t.dataset.actChange === 'ag-data' || t.dataset.actChange === 'ed-data') {
        const hSel = t.dataset.actChange === 'ag-data' ? $('#aHora') : $('#eHora'), ant = Number(hSel.value);
        const origem = hSel.dataset.origD === t.value ? Number(hSel.dataset.origI) : null; // editar: a hora original continua na lista se a data não mudou
        hSel.innerHTML = optionsHoras(ant, t.value, origem);
    }
    if (t.dataset.actChange === 'ed-prof') {
        const fm2 = t.closest('form'), atual = byId('agendamentos', fm2.dataset.id)?.servicoId;
        $('#eServ').innerHTML = optionsServ(t.value, atual);
    }
    if (t.dataset.actChange === 'ed-serv') {
        const pr = $('#ePreco'), o = t.selectedOptions[0];
        if (pr && o?.dataset.preco && pr.dataset.sujo !== '1')
            pr.value = moedaCampo(Number(o.dataset.preco));
    }
    if (t.dataset.actChange === 'blk-data') {
        const o = opcoesBloqueio(t.value, Number($('#bIni').value), Number($('#bFim').value));
        $('#bIni').innerHTML = o.ini;
        $('#bFim').innerHTML = o.fim;
    }
    if (t.dataset.act === 'pick-day' && t.value)
        goDay(t.value);
    if (t.dataset.actChange === 'ag-prof')
        $('#aServ').innerHTML = optionsServ(t.value);
    if (t.dataset.actInput === 'est-calc')
        dlg.querySelector('#eSaldoLive').textContent = dlg.querySelector('#eSaldo').textContent;
    if (t.id === 'aCli') {
        $('#aNovoWrap').hidden = t.value !== '__novo';
        if (t.value === '__novo')
            $('#aNovoNome').focus();
    } // cadastro rápido: só nome e celular
});
document.addEventListener('submit', async (e) => {
    const f = e.target, kind = f.dataset.form;
    if (!kind || Object.hasOwn(SEG_FORMS, kind))
        return;
    e.preventDefault();
    if (sessao.bloqueado)
        return;
    const fd = new FormData(f), v = k => (fd.get(k) || '').toString().trim();
    try {
        switch (kind) {
            case 'agendar': {
                let cid = v('cliente');
                if (!cid)
                    throw falha('Escolha o cliente.', 'cliente');
                if (!v('servico'))
                    throw falha('Escolha um serviço.', 'servico');
                if (!isDate(v('data')))
                    throw falha('Data inválida.', 'data');
                if (cid === '__novo')
                    clientes.validarNovoNoAgendamento({ nome: v('novoNome'), tel: v('novoTel') });
                // B-11: hoje em horário que já passou pede confirmação (como a decisão R5 da agenda genérica)
                // RN-22: data passada é permitida, com confirmação (às vezes se lança um atendimento esquecido)
                if (v('data') < today() && !(await dlgConfirmar({ titulo: 'Data passada', mensagem: 'Esta data já passou. Agendar mesmo assim?', confirmar: 'Agendar mesmo assim' })))
                    return;
                if (v('data') === today() && Number(v('inicio')) < nowMin() && !(await dlgConfirmar({ titulo: 'Horário passado', mensagem: 'Esse horário de hoje já passou. Agendar mesmo assim?', confirmar: 'Agendar mesmo assim' })))
                    return;
                // B-07: cliente novo e agendamento na mesma transação: se der conflito, nada é criado
                const ag = tx(() => {
                    if (cid === '__novo')
                        cid = clientes.cadastrar({ nome: v('novoNome'), tel: v('novoTel'), obs: '' }).id;
                    return criarAgendamento({ data: v('data'), clienteId: cid, profId: v('prof'), servicoId: v('servico'), inicio: Number(v('inicio')), status: v('status') });
                });
                closeDlg();
                toast(`Agendado: ${hhmm(ag.inicio)} · ${nomeDe(ag)}`);
                if (tela.route.name === 'agenda' && (tela.route.q.d || today()) !== ag.data)
                    goDay(ag.data);
                else
                    render();
                break;
            }
            case 'editar-ag': {
                const a0 = byId('agendamentos', f.dataset.id);
                if (!a0)
                    throw new Error('Agendamento não encontrado.');
                if (v('inicio') === '')
                    throw falha('Escolha o horário.', 'inicio');
                if (!isDate(v('data')))
                    throw falha('Data inválida.', 'data');
                const dados = { data: v('data'), inicio: Number(v('inicio')), profId: v('prof'), servicoId: v('servico'), preco: parseMoney(v('preco')) };
                const remarcou = dados.data !== a0.data || dados.inicio !== a0.inicio;
                if (remarcou && dados.data < today() && !(await dlgConfirmar({ titulo: 'Data passada', mensagem: 'Esta data já passou. Remarcar mesmo assim?', confirmar: 'Remarcar mesmo assim' })))
                    return;
                if (remarcou && dados.data === today() && dados.inicio < nowMin() && !(await dlgConfirmar({ titulo: 'Horário passado', mensagem: 'Esse horário de hoje já passou. Remarcar mesmo assim?', confirmar: 'Remarcar mesmo assim' })))
                    return;
                const dataAntes = a0.data;
                const a = tx(() => editarAgendamento(f.dataset.id, dados));
                closeDlg();
                toast('Agendamento atualizado');
                if (a.data !== dataAntes) { // RN-22: o item foi para a comanda do novo dia
                    if (tela.route.name === 'comanda')
                        location.hash = `#/comanda/${a.clienteId}/${a.data}`;
                    else if (tela.route.name === 'agenda')
                        goDay(a.data);
                    else {
                        if (tela.detailSel && tela.detailSel.c === a.clienteId)
                            tela.detailSel.d = a.data;
                        render();
                    }
                }
                else
                    render();
                break;
            }
            case 'bloqueio': {
                const dados = { profId: v('prof'), data: v('data'), inicio: Number(v('inicio')), fim: Number(v('fim')), motivo: v('motivo') };
                const atual = f.dataset.id ? byId('bloqueios', f.dataset.id) : null;
                const b = validarBloqueio(dados, atual);
                const conf = agendamentosNoBloqueio(b);
                if (conf.length && !f.dataset.avisado) { // RN-24: bloquear sobre atendimento marcado é permitido, com aviso
                    mostrarAviso(f, `<b>Há ${conf.length} atendimento${conf.length > 1 ? 's' : ''} neste horário:</b>${listaAgs(conf)}<p>Eles continuam marcados. Bloquear mesmo assim?</p>`, 'Bloquear mesmo assim');
                    return;
                }
                tx(() => salvarBloqueio(dados, f.dataset.id || null));
                closeDlg();
                if (tela.route.name === 'agenda' && (tela.route.q.d || today()) !== b.data)
                    goDay(b.data);
                else
                    render();
                toast(f.dataset.id ? 'Bloqueio atualizado' : 'Horário bloqueado');
                break;
            }
            case 'horario': {
                tx(() => salvarHorario(tela.hzEdit));
                const fora = agenda.contarFuturosForaDoHorario();
                closeDlg();
                render();
                toast(fora ? `Horário salvo. ${fora} atendimento${fora > 1 ? 's' : ''} futuro${fora > 1 ? 's' : ''} ficam fora do novo horário e continuam na agenda.` : 'Horário de funcionamento salvo');
                break;
            }
            case 'apagar': {
                if (f.dataset.exportado !== '1' && !fd.get('jaTenho'))
                    throw falha('Exporte um backup agora ou marque "Já tenho um backup recente".', 'jaTenho');
                if (v('confirma') !== 'APAGAR')
                    throw falha('Digite APAGAR, em letras maiúsculas, para confirmar.', 'confirma');
                apagarTudoDoAparelho(f.dataset.exportado === '1');
                closeDlg();
                location.hash = '#/agenda';
                renderSafe();
                toast('Todos os dados deste aparelho foram apagados');
                break;
            }
            case 'periodo':
                tx(() => salvarPeriodoComissao(v('periodo')));
                closeDlg();
                render();
                toast('Periodicidade salva');
                break;
            case 'regra': {
                const pct = parsePct(v('pct'));
                if (isNaN(pct))
                    throw falha('Percentual inválido: use de 0 a 100, com até 2 casas (ex.: 12,5).', 'pct');
                tx(() => salvarRegraComissao({ profId: f.dataset.prof, servicoId: v('servico'), pct }, f.dataset.id || null));
                closeDlg();
                render();
                toast('Regra de comissão salva');
                break;
            }
            case 'fechar': {
                const desc = parseMoney(v('desconto') || 0);
                if (isNaN(desc))
                    throw new Error('Valor inválido no desconto (use até R$ 1.000.000.000,00).');
                const fc = tx(() => fechar({ clienteId: f.dataset.c, data: f.dataset.d, desconto: desc, forma: tela.fechForm.forma }));
                toast(`Fechamento nº ${fc.numero} pago · ${brl(fc.total)}`);
                location.hash = `#/comandas?d=${f.dataset.d}`;
                break;
            }
            case 'cliente': {
                const dadosCli = { nome: v('nome'), tel: v('tel'), obs: v('obs'), aniversario: v('aniversario') };
                const aniv = clientes.validarCadastro(dadosCli, f.dataset.id || null);
                if (f.dataset.id) {
                    tx(() => clientes.editar(f.dataset.id, { ...dadosCli, aniversario: aniv }));
                    closeDlg();
                    render();
                    toast('Cliente atualizado');
                }
                else {
                    const id = tx(() => clientes.cadastrar({ ...dadosCli, aniversario: aniv }).id);
                    closeDlg();
                    location.hash = `#/cliente/${id}`;
                    toast('Cliente cadastrado');
                }
                break;
            }
            case 'prof': {
                const cor = hex(v('cor')), hm = x => (/^\d{2}:\d{2}$/.test(x) ? toMin(x) : null), semIni = v('almocoIni') === '', semFim = v('almocoFim') === '';
                const dadosProf = equipe.validarProfissional({ nome: v('nome'), comissao: Number(v('comissao')), cor, atende: v('atende') === '1', folgaDias: fd.getAll('folga').map(Number), almoco: semIni ? null : [hm(v('almocoIni')), hm(v('almocoFim'))], almocoIncompleto: semIni !== semFim ? (semIni ? 'almocoIni' : 'almocoFim') : null }, f.dataset.id || null);
                const marcados = new Set(fd.getAll('servicos'));
                // sem serviço o profissional não aparece ao agendar: avisa, mas deixa salvar (segundo envio)
                if (!marcados.size && !f.dataset.avisado) {
                    mostrarAviso(f, '<b>Sem serviços, ele não aparece ao agendar.</b><p>Você pode salvar assim e marcar os serviços depois.</p>', 'Salvar mesmo assim');
                    return;
                }
                const dados = { ...dadosProf, ...equipe.validarContato({ tel: v('tel'), aniversario: v('aniversario') }) };
                tx(() => equipe.salvarProfissional(dados, f.dataset.id || null, marcados)); // profissional e vínculos com os serviços na mesma gravação
                if (!f.dataset.id)
                    tela.filtroProfs = null;
                closeDlg();
                render();
                toast('Profissional salvo');
                break;
            }
            case 'serv': {
                const dados = { nome: v('nome'), categoria: v('categoria'), preco: parseMoney(v('preco')), duracao: Number(v('duracao')), profs: [...fd.getAll('profs'), ...(v('profsExtra') ? v('profsExtra').split(',') : [])] };
                tx(() => salvarServico(dados, f.dataset.id || null));
                closeDlg();
                render();
                toast('Serviço salvo');
                break;
            }
            case 'mov': {
                tx(() => caixa.lancarMovimento({ data: cleanDate(f.dataset.d), tipo: v('tipo'), titulo: v('titulo'), valor: parseMoney(v('valor')), forma: v('forma') }));
                closeDlg();
                render();
                toast('Lançamento registrado');
                break;
            }
            case 'inicial': {
                tx(() => caixa.definirValorInicial(cleanDate(f.dataset.d), parseMoney(v('valor') || 0)));
                closeDlg();
                render();
                break;
            }
            case 'credito':
                tx(() => addCreditoCliente(f.dataset.id, parseMoney(v('valor')), v('forma')));
                closeDlg();
                render();
                toast('Crédito adicionado');
                break;
            case 'estorno': {
                if (f.dataset.passo === 'confirma' && f.dataset.enviando)
                    return; // QA-B-04: trava de reentrada (dois submits seguidos)
                const dados = { valor: parseMoney(v('valor')), forma: v('forma'), motivo: v('motivo') };
                const campos = [...f.elements].filter(x => x.name && x.name.startsWith('com-'));
                if (campos.length)
                    dados.comissoes = Object.fromEntries(campos.map(x => [x.name.slice(4), parseMoney(x.value || '')]));
                const pl = planejarEstorno(f.dataset.id, dados); // valida tudo antes de pedir a confirmação
                if (f.dataset.passo !== 'confirma') {
                    estPasso(f, 'confirma', pl);
                    return;
                } // passo 2: conferir dentro do diálogo
                f.dataset.enviando = '1';
                dlg.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = true; });
                tx(() => estornar(f.dataset.id, dados)); // a trava só cai se falhar; em caso de sucesso o diálogo fecha
                closeDlg();
                render();
                toast(`Estorno de ${brl(fromC(pl.vC))} registrado`);
                break;
            }
            case 'receber':
                tx(() => receberPendente(f.dataset.id, v('forma')));
                closeDlg();
                render();
                toast('Fechamento quitado');
                break;
            case 'paycomm': {
                if (v('valor') === '')
                    throw falha('Informe o valor a pagar.', 'valor');
                const val = parseMoney(v('valor'));
                tx(() => pagarComissoes(f.dataset.id, v('forma'), val, v('obs')));
                closeDlg();
                render();
                toast(`Pagamento de ${brl(val)} registrado`);
                break;
            }
            case 'config': {
                tx(() => configuracao.salvarIdentificacao({ estabelecimento: v('estabelecimento'), usuario: v('usuario') })); // preserva horario e comissaoPeriodo
                closeDlg();
                render();
                toast('Identificação salva');
                break;
            }
        }
    }
    catch (er) {
        if (f.dataset.enviando) {
            delete f.dataset.enviando;
            dlg.querySelectorAll('button[type="submit"]').forEach(b => { b.disabled = false; });
        }
        if (er.falhaGravacao)
            toast(er.message); // B-06: falha de gravação nunca passa em silêncio (e há o aviso fixo no topo)
        if (kind === 'fechar')
            $('#fErr').textContent = er.message;
        else
            dlgErr(er.message, er.campo);
    }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !dlg.open)
    closeMenu(); });
registrar({ act: act__impl, setInertFora, openMenu, closeMenu, goDay, SEG_LOCK_ACTS, fecharComboAberto });
