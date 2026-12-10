// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): controllers/importacao. Veja docs/arquitetura sobre o contexto da UI.
import { MODELOS_PLANILHA } from '../../domain/importacao/modelos-planilha.js';
import { contatosPickerParaLinhas } from '../../domain/clientes/contatos-externos.js';
import { PLAN_MAX_LINHAS } from '../../domain/importacao/limites-planilha.js';
import { $, ICON, aplicarImportacao, baixarModelo, brl, closeDlg, contatos, dlgErr, download, esc, estado, lerArquivoPlanilha, lerPlanilha, openDlg, planejarImportacao, registrar, renderSafe, sessao, tela, toast } from '../contexto.js';
/* ---------- Backup ---------- */
function baixar__impl(texto, nome, mime = 'application/json') { download.baixar(texto, nome, mime); }
// gancho: o e2e troca esta função
/* ---------- Importação em massa (Excel .xlsx / CSV / ZION Clientes) ---------- */
/* Modelos prontos para Excel (.xlsx multi-aba) e CSV */
function baixarModeloExcel() {
    if (baixarModelo.excel() === 'trancado') {
        toast('O app está trancado. Digite o PIN primeiro.');
        return;
    }
    toast('Modelo Excel (.xlsx) baixado');
}
function baixarModeloCsv(tipo) {
    const r = baixarModelo.csv(tipo);
    if (r.situacao === 'trancado')
        toast('O app está trancado. Digite o PIN primeiro.');
    else if (r.situacao === 'ok')
        toast(`Modelo CSV (${r.rotulo}) baixado`);
}
const planejarImportacaoPlanilha = (tipo, linhas) => planejarImportacao.executar(tipo, linhas);
function aplicarImportacaoPlanilha(plano) {
    const n = aplicarImportacao.executar(plano);
    if (n && plano.tipo === 'profissionais')
        tela.filtroProfs = null;
    return n;
}
const lerArquivoPlanilha__impl = (file, tipo) => lerPlanilha.executar(file, tipo);
function abrirImportarPlanilha(tipo) {
    if (sessao.bloqueado || estado.locked || !Object.hasOwn(MODELOS_PLANILHA, tipo))
        return;
    tela.planTipoAtivo = tipo;
    const inp = $('#planIn');
    inp.accept = tipo === 'clientes'
        ? '.vcf,.vcard,.csv,.xlsx,.json,text/vcard,text/x-vcard,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/json'
        : '.xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv';
    inp.click();
}
function abrirImportarVCard() {
    if (sessao.bloqueado || estado.locked)
        return;
    tela.planTipoAtivo = 'clientes';
    const inp = $('#planIn');
    inp.accept = '.vcf,.vcard,text/vcard,text/x-vcard';
    inp.click();
}
function dlgMenuImportarClientes() {
    if (sessao.bloqueado || estado.locked)
        return;
    const temPicker = contatos.suporta();
    openDlg('Importar clientes', `<div class="form-grid">
    <p class="muted" style="margin:0">Escolha como prefere puxar seus contatos. Antes de salvar, o app mostra uma prévia e ignora telefones que já existem.</p>
    <button type="button" class="btn primary" data-act="imp-contatos-celular">${ICON.contacts} ${temPicker ? 'Escolher contatos do celular' : 'Contatos do celular (passo a passo)'}</button>
    <button type="button" class="btn ghost" data-act="imp-vcf">${ICON.up} Arquivo vCard (.vcf) do Android ou iPhone</button>
    <button type="button" class="btn ghost" data-act="imp-plan" data-tipo="clientes">${ICON.table} Google Contatos (.csv), Excel (.xlsx) ou JSON</button>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Fechar</button>`);
}
function dlgGuiaContatosCelular(tipoErro = '') {
    const textoErro = tipoErro === 'permissao'
        ? 'O acesso à agenda foi bloqueado pelas permissões do celular ou do navegador.'
        : tipoErro === 'ocupado'
            ? 'O seletor de contatos já está aberto ou ocupado. Aguarde um instante e tente novamente.'
            : 'Este navegador/PWA não conseguiu abrir a agenda nativa do celular.';
    const avisoHtml = tipoErro
        ? `<div class="aviso" role="alert"><b>${esc(textoErro)}</b><p>Para liberar no Android: abra <b>Configurações › Apps › Chrome › Permissões › Contatos › Permitir</b> (ou abra o link direto no Google Chrome) e tente novamente.</p><p>Se preferir, importe agora todos os contatos via arquivo <b>.vcf</b> ou <b>Google Contatos</b> abaixo:</p><button type="button" class="btn ghost" style="margin-top:10px;width:100%;background:var(--surface-0)" data-act="imp-contatos-celular">${ICON.contacts} Tentar novamente</button></div>`
        : `<p style="margin:0">Este navegador não permite abrir a agenda do celular diretamente, mas você pode importar todos os contatos em segundos usando um arquivo <b>.vcf</b> ou o <b>Google Contatos</b>:</p>`;
    openDlg('Importar contatos do celular', `<div class="form-grid">
    ${avisoHtml}
    <dl class="passos" style="margin:0">
      <dt>No Android</dt>
      <dd>Abra o app <b>Contatos</b> › <b>Corrigir e gerenciar</b> › <b>Exportar para arquivo (.vcf)</b>. Depois toque em <b>Escolher arquivo</b>.</dd>
      <dt>No iPhone</dt>
      <dd>Abra o app <b>Contatos</b> › toque em <b>Listas</b> › segure em <b>Todos os Contatos</b> › <b>Exportar</b> e salve em <b>Arquivos</b> (.vcf).</dd>
      <dt>Pelo Google Contatos (computador ou celular)</dt>
      <dd>Acesse <b>contacts.google.com</b> › <b>Exportar</b> › <b>CSV do Google</b> (ou <b>vCard</b>) e importe sem precisar alterar nenhuma coluna.</dd>
    </dl>
  </div>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button type="button" class="btn primary" data-act="imp-plan" data-tipo="clientes">${ICON.up} Escolher arquivo</button>`);
}
async function importarContatosDoCelular() {
    if (sessao.bloqueado || estado.locked || tela.selecionandoContatos)
        return;
    if (!contatos.suporta()) {
        dlgGuiaContatosCelular();
        return;
    }
    tela.selecionandoContatos = true;
    // Invoca navigator.contacts.select sincronamente ANTES de qualquer mutação de DOM para preservar 100% do gesto do usuário
    const prom = contatos.selecionar();
    let escolhidos;
    try {
        escolhidos = await prom;
    }
    catch (er) {
        tela.selecionandoContatos = false;
        dlgGuiaContatosCelular(contatos.classificarErro(er));
        return;
    }
    tela.selecionandoContatos = false;
    if (!escolhidos)
        return;
    try {
        const linhas = contatosPickerParaLinhas(escolhidos, PLAN_MAX_LINHAS);
        const plano = planejarImportacaoPlanilha('clientes', linhas);
        dlgPreviewPlanilha(plano, `Contatos do celular (${escolhidos.length} selecionado${escolhidos.length > 1 ? 's' : ''})`);
    }
    catch (er) {
        closeDlg();
        toast(er.message || 'Não foi possível ler os contatos selecionados.');
    }
}
function dlgPreviewPlanilha(plano, nomeArq) {
    tela.planPendente = plano;
    const rot = MODELOS_PLANILHA[plano.tipo].rotulo;
    const amostra = plano.novos.slice(0, 6).map(x => `<li><b>${esc(x.nome)}</b>${x.tel ? ' · ' + esc(x.tel) : ''}${x.categoria ? ' · ' + esc(x.categoria) + ' · ' + brl(x.preco) + ' · ' + x.duracao + ' min' : ''}${x.comissao !== undefined ? ` · ${x.comissao}%` : ''}</li>`).join('');
    const errosHtml = plano.erros.length ? `<div class="aviso" role="alert"><b>${plano.erros.length} linha${plano.erros.length > 1 ? 's' : ''} ignorada${plano.erros.length > 1 ? 's' : ''} por erro:</b><ul>${plano.erros.slice(0, 8).map(e => `<li>${esc(e)}</li>`).join('')}${plano.erros.length > 8 ? `<li>e mais ${plano.erros.length - 8}</li>` : ''}</ul></div>` : '';
    openDlg(`Importar ${esc(rot)}`, `<div class="form-grid">
    <p class="muted" style="margin:0">${esc(nomeArq)}</p>
    <p class="est-resumo"><span class="it">Novos <b>${plano.novos.length}</b></span><span class="it">Já existentes <b>${plano.existentes}</b></span><span class="it">Erros <b>${plano.erros.length}</b></span></p>
    ${amostra ? `<div><span class="lbl">Prévia</span><ul class="lista-simples" style="margin-top:6px">${amostra}${plano.novos.length > 6 ? `<li class="muted">e mais ${plano.novos.length - 6}...</li>` : ''}</ul></div>` : '<p class="muted" style="margin:0">Nenhum registro novo para importar.</p>'}
    ${errosHtml}
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button>${plano.novos.length ? `<button type="button" class="btn primary" data-act="confirm-plan">Importar ${plano.novos.length}</button>` : ''}`);
}
function confirmarImportacaoPlanilha() {
    const plano = tela.planPendente;
    if (!plano)
        return;
    try {
        const n = aplicarImportacaoPlanilha(plano);
        tela.planPendente = null;
        closeDlg();
        renderSafe();
        toast(`${n} ${MODELOS_PLANILHA[plano.tipo].rotulo.toLowerCase()} importado${n > 1 ? 's' : ''}`);
    }
    catch (er) {
        dlgErr(er.message);
    }
}
$('#planIn')?.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    const tipo = tela.planTipoAtivo;
    tela.planTipoAtivo = null;
    if (!file || !tipo)
        return;
    try {
        const linhas = await lerArquivoPlanilha(file, tipo);
        const plano = planejarImportacaoPlanilha(tipo, linhas);
        dlgPreviewPlanilha(plano, file.name);
    }
    catch (er) {
        closeDlg();
        toast(er.message || 'Não foi possível ler a planilha.');
    }
});
registrar({ baixar: baixar__impl, baixarModeloExcel, baixarModeloCsv, planejarImportacaoPlanilha, aplicarImportacaoPlanilha, lerArquivoPlanilha: lerArquivoPlanilha__impl, abrirImportarPlanilha, abrirImportarVCard, dlgMenuImportarClientes, dlgGuiaContatosCelular, importarContatosDoCelular, dlgPreviewPlanilha, confirmarImportacaoPlanilha });
