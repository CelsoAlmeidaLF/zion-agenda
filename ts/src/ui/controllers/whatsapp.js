// @ts-nocheck
// Módulo de interface (v0.18.0): controllers/whatsapp. Diálogos de envio, fila um a um, modelos e seleção de clientes.
// Princípio: o app NUNCA envia nada. Ele abre o WhatsApp (wa.me) ou a folha de compartilhar com a conversa e o texto prontos, e a pessoa toca em Enviar.
// Privacidade: o texto da mensagem vive só na tela e na memória. No storage da sessão vão apenas ids e contadores da fila; no cliente, só a DATA da última abertura.
import { FilaEnvio } from '../../domain/mensagens/fila-envio.js';
import { Mensagem, WhatsAppLink } from '../../domain/mensagens/mensagem.js';
import { CORPO_MAX, ID_MODELO_ANIVERSARIO, ID_MODELO_CONFIRMACAO, ID_MODELO_LEMBRETE, TITULO_MAX } from '../../domain/mensagens/modelo-mensagem.js';
import { agendamentoPadraoDoCliente, destinatariosDeClientes, destinatariosDoDia } from '../../domain/mensagens/destinatarios.js';
import { Aniversariantes } from '../../domain/mensagens/aniversariantes.js';
import { DataISO } from '../../domain/compartilhado/data-iso.js';
import { $, ICON, abertura, addDays, byId, clientes, closeDlg, dayText, dlg, dlgConfirmar, dlgErr, esc, estado, hhmm, listaClientes, mensagens, openDlg, render, selecaoClientesHTML, sessao, sessaoUi, tela, toast, today, registrar } from '../contexto.js';
const AVISO_IMAGEM = 'Com imagem, o Android abre a lista de aplicativos: escolha o WhatsApp e depois o contato. O app não consegue abrir a conversa do cliente sozinho.';
/* ---------- apoio ---------- */
/** Valores das variáveis de um cliente (e do agendamento, se houver), lidos do estado na hora de abrir. */
function valoresPara(clienteId, agendamentoId = null) {
    const cliente = byId('clientes', clienteId);
    if (!cliente)
        return null;
    const ag = agendamentoId ? byId('agendamentos', agendamentoId) : null;
    return Mensagem.valoresDe({ cliente, agendamento: ag, servico: ag ? byId('servicos', ag.servicoId) : null, profissional: ag ? byId('profissionais', ag.profId) : null, estabelecimento: estado.db.config.estabelecimento });
}
const modeloPorId = id => mensagens.modelos().find(m => m.id === id) || null;
const optionsModelos = sel => `<option value="">Mensagem livre</option>${mensagens.modelos().map(m => `<option value="${esc(m.id)}" ${m.id === sel ? 'selected' : ''}>${esc(m.titulo)}</option>`).join('')}`;
function liberarImagem() { if (tela.waImagemUrl)
    URL.revokeObjectURL(tela.waImagemUrl); tela.waImagem = null; tela.waImagemUrl = null; }
function registrarAbertura(clienteId) { try {
    mensagens.registrarAbertura.executar(clienteId);
}
catch (er) {
    toast(er.message);
} }
const contador = n => `${n}/${Mensagem.LIMITE}`;
/** Bloco de imagem (só aparece se o navegador compartilha arquivos). `aviso`: texto do aviso do Android com imagem. */
function blocoImagemHTML(aviso) {
    if (!abertura.podeCompartilharArquivos())
        return '';
    const corpo = tela.waImagem
        ? `<div class="wa-img-prev"><img src="${esc(tela.waImagemUrl)}" alt="Imagem anexada"><div class="wa-img-acoes"><button type="button" class="btn ghost" data-act="wa-img-add">Trocar</button><button type="button" class="btn ghost" data-act="wa-img-remover">Remover</button></div></div><p class="aviso" id="waAvisoImg">${esc(aviso)}</p>`
        : `<button type="button" class="btn ghost" data-act="wa-img-add">${ICON.image} Anexar imagem</button>`;
    return `<div class="field" id="waImg"><span class="lbl">Imagem (opcional)</span>${corpo}<input type="file" id="waArq" accept="image/*" hidden tabindex="-1" aria-hidden="true"></div>`;
}
function atualizarBlocoImagem(aviso) {
    const alvo = dlg.querySelector('#waImg');
    if (!alvo)
        return;
    alvo.outerHTML = blocoImagemHTML(aviso);
    const btn = dlg.querySelector('#waBtnTxt');
    if (btn && dlg.querySelector('form[data-form="wa-enviar"]'))
        btn.textContent = tela.waImagem ? 'Compartilhar com imagem' : 'Abrir WhatsApp';
}
/* ---------- um cliente ---------- */
function dlgWhatsApp({ clienteId, agendamentoId = null, modeloId = null }) {
    const c = byId('clientes', clienteId);
    if (!c)
        return;
    liberarImagem();
    const ag = (agendamentoId && byId('agendamentos', agendamentoId)) || agendamentoPadraoDoCliente(estado.db, clienteId, today());
    const inicial = modeloId && modeloPorId(modeloId) ? modeloId : (agendamentoId && modeloPorId(ID_MODELO_CONFIRMACAO) ? ID_MODELO_CONFIRMACAO : '');
    const texto = inicial ? Mensagem.renderizar(modeloPorId(inicial).corpo, valoresPara(clienteId, ag?.id)) : '';
    const telOk = WhatsAppLink.valido(c.tel);
    const resumoAg = ag ? `<p class="hint" id="waResumoAg">Horário usado nas variáveis: ${esc(dayText(ag.data, true))} às ${hhmm(ag.inicio)} · ${esc(byId('servicos', ag.servicoId)?.nome || '')} · ${esc(byId('profissionais', ag.profId)?.nome || '')}</p>` : '';
    openDlg(`Mensagem para ${esc(c.nome)}`, `<div class="form-grid">
    <p class="err" role="alert">${telOk ? '' : `O celular "${esc(c.tel)}" não é válido, então o app não consegue abrir o WhatsApp. Corrija na ficha do cliente.`}</p>
    <div class="field"><label for="waModelo">Modelo</label><select id="waModelo" name="modelo" data-wa-change="modelo">${optionsModelos(inicial)}</select>${resumoAg}</div>
    <p class="aviso" id="waAvisoHorario" hidden></p>
    <div class="field"><label for="waTexto">Mensagem</label><textarea id="waTexto" name="texto" rows="7" data-wa-input="texto" aria-describedby="waCont">${esc(texto)}</textarea><span class="hint" id="waCont" aria-live="polite">${contador(texto.length)}</span></div>
    ${blocoImagemHTML(AVISO_IMAGEM)}
    <p class="hint">O app não envia nada: ele abre o WhatsApp e você toca em Enviar.</p></div>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit" ${telOk ? '' : 'disabled'}>${ICON.wa} <span id="waBtnTxt">Abrir WhatsApp</span></button>`, `data-form="wa-enviar" data-c="${esc(clienteId)}" data-ag="${esc(ag?.id || '')}"`);
    avisarHorario();
}
/** Modelo com variável de horário num envio sem agendamento: os trechos ficam vazios, e a pessoa é avisada. */
function avisarHorario() {
    const f = dlg.querySelector('form[data-form="wa-enviar"]'), av = dlg.querySelector('#waAvisoHorario');
    if (!f || !av)
        return;
    const m = modeloPorId(f.elements.modelo.value), falta = m && Mensagem.usaHorario(m.corpo) && !f.dataset.ag;
    av.hidden = !falta;
    av.textContent = falta ? 'Este modelo usa dados de horário (data, hora, serviço), mas este cliente não tem horário marcado. Esses trechos ficam vazios: confira e complete o texto antes de abrir.' : '';
}
async function enviarUm(f) {
    const clienteId = f.dataset.c, c = byId('clientes', clienteId);
    if (!c)
        throw new Error('Cliente não encontrado.');
    const texto = f.elements.texto.value;
    if (!Mensagem.dentroDoLimite(texto))
        throw Object.assign(new Error(`A mensagem passa de ${Mensagem.LIMITE} caracteres (tem ${texto.length}). Encurte o texto.`), { campo: 'texto' });
    const url = WhatsAppLink.url(c.tel, texto);
    if (!url)
        throw new Error('Celular inválido: o app não consegue abrir o WhatsApp. Corrija na ficha do cliente.');
    if (tela.waImagem) { // chamado direto do toque (a folha de compartilhar exige gesto da pessoa)
        const r = await abertura.compartilhar({ arquivo: tela.waImagem, texto });
        if (r === 'cancelado')
            return;
    }
    else
        abertura.abrirLink(url);
    registrarAbertura(clienteId);
    liberarImagem();
    closeDlg();
    render();
    toast(tela.waImagem === null && f.dataset.comImagem ? 'Escolha o WhatsApp e o contato na lista.' : 'WhatsApp aberto. Toque em Enviar na conversa.');
}
/* ---------- vários: prévia da fila ---------- */
let previa = null; // {itens, semCelular, total, titulo} do diálogo de prévia aberto (só ids)
function textoDe(item, corpo) { const v = valoresPara(item.clienteId, item.agendamentoId); return v ? Mensagem.renderizar(corpo, v) : null; }
function dlgFilaPrevia({ itens, semCelular, total, modeloId = null, titulo = 'Enviar para vários' }) {
    liberarImagem();
    previa = { itens, semCelular, total, titulo };
    const m = modeloId && modeloPorId(modeloId) ? modeloId : '', corpo = m ? modeloPorId(m).corpo : '';
    const avisos = [];
    if (semCelular)
        avisos.push(`${semCelular} ${semCelular === 1 ? 'cliente sem celular válido fica' : 'clientes sem celular válido ficam'} de fora da fila.`);
    const nomes = itens.map(i => esc(byId('clientes', i.clienteId)?.nome || '')).join(', ');
    openDlg(esc(titulo), `<div class="form-grid">
    <p class="err" role="alert">${itens.length ? '' : 'Ninguém na seleção tem celular válido. Não há o que enviar.'}</p>
    ${avisos.map(a => `<p class="aviso">${esc(a)}</p>`).join('')}
    <p class="aviso" id="waAvisoFila">A fila abre o WhatsApp <b>um cliente de cada vez</b>: o app nunca abre o próximo sozinho. Depois de enviar, volte ao app e toque em Próximo.</p>
    <div class="field"><label for="waModelo">Modelo</label><select id="waModelo" name="modelo" data-wa-change="modelo-fila">${optionsModelos(m)}</select></div>
    <div class="field"><label for="waTexto">Texto para todos</label><textarea id="waTexto" name="texto" rows="6" data-wa-input="texto-fila" aria-describedby="waDicaTexto waCont">${esc(corpo)}</textarea><span class="hint" id="waDicaTexto">As variáveis, como {primeiro_nome}, são trocadas para cada pessoa.</span><span class="hint" id="waCont" aria-live="polite">${contador(corpo.length)}</span></div>
    <div class="field"><span class="lbl">Prévia (primeiro da fila)</span><div class="wa-previa" id="waPrevia" tabindex="0" aria-live="polite"></div></div>
    ${blocoImagemHTML(AVISO_IMAGEM + ' Isso vale para cada cliente da fila.')}
    <details class="wa-lista"><summary>${itens.length} ${itens.length === 1 ? 'destinatário' : 'destinatários'}</summary><p class="muted" style="margin:6px 0 0">${nomes}</p></details></div>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit" ${itens.length ? '' : 'disabled'}>${ICON.send} Começar a fila</button>`, 'data-form="wa-fila-comecar"');
    atualizarPrevia();
}
function atualizarPrevia() {
    const f = dlg.querySelector('form[data-form="wa-fila-comecar"]');
    if (!f || !previa)
        return;
    const corpo = f.elements.texto.value, ex = previa.itens[0];
    const p = dlg.querySelector('#waPrevia'), cont = dlg.querySelector('#waCont');
    const t = ex ? textoDe(ex, corpo) : '';
    p.textContent = t || (ex ? '' : 'Sem destinatários.');
    if (ex && !corpo.trim() && !tela.waImagem)
        p.textContent = 'Escreva o texto da mensagem.';
    cont.textContent = contador(corpo.length);
}
function comecarFila(f) {
    const corpo = f.elements.texto.value;
    if (!corpo.trim() && !tela.waImagem)
        throw Object.assign(new Error('Escreva o texto da mensagem (ou anexe uma imagem).'), { campo: 'texto' });
    const longas = previa.itens.filter(i => { const t = textoDe(i, corpo); return t === null || !Mensagem.dentroDoLimite(t); }).length;
    if (longas)
        throw Object.assign(new Error(`A mensagem de ${longas} ${longas === 1 ? 'pessoa passa' : 'pessoas passa'} de ${Mensagem.LIMITE} caracteres depois de trocar as variáveis. Encurte o texto.`), { campo: 'texto' });
    const modeloId = f.elements.modelo.value || null;
    const fila = FilaEnvio.criar(previa.itens, { modeloId, comImagem: !!tela.waImagem });
    if (!fila)
        throw new Error('Não há ninguém na fila.');
    tela.waFila = fila;
    tela.waCorpo = corpo;
    previa = null;
    filaPasso();
    abrirAtual(); // o toque em "Começar a fila" já é o toque da primeira abertura
}
/* ---------- a fila, um a um ---------- */
const persistirFila = () => {
    const f = tela.waFila;
    const recuperavel = f && f.modeloId && modeloPorId(f.modeloId)?.corpo === tela.waCorpo; // texto editado não é recuperável: ele não é guardado
    sessaoUi?.gravar({ waFila: f && !f.encerrada ? { ...f.paraSessao(), modeloId: recuperavel ? f.modeloId : null } : null });
};
const nomeDoItem = i => byId('clientes', i?.clienteId)?.nome || '';
function filaPasso() {
    const f = tela.waFila;
    if (!f)
        return;
    const resumo = `${f.abertos} ${f.abertos === 1 ? 'aberto' : 'abertos'}${f.pulados ? ` · ${f.pulados} ${f.pulados === 1 ? 'pulado' : 'pulados'}` : ''}`;
    let corpo, rodape;
    if (f.encerrada) {
        corpo = `<p class="wa-prog" id="waProg"><b>Fila encerrada.</b> ${esc(resumo)}.</p>`;
        rodape = `<button type="button" class="btn primary" data-act="wa-fila-fim" data-wa-foco>Fechar</button>`;
    }
    else if (f.aberto) {
        const prox = f.proximo;
        corpo = `<progress class="wa-barra" max="${f.total}" value="${f.indice}" aria-label="Progresso da fila"></progress><p class="wa-prog" id="waProg">${f.posicao} de ${f.total} · ${esc(resumo)}</p>
      <h3 class="wa-pergunta" tabindex="-1" id="waPergunta">Enviado para ${esc(nomeDoItem(f.atual))}?</h3>
      ${prox ? `<p style="margin:0">Próximo: <b>${esc(nomeDoItem(prox))}</b> (${f.posicao + 1} de ${f.total})</p>` : `<p style="margin:0">Esta era a última pessoa da fila.</p>`}
      <p class="hint">Se o WhatsApp não abriu, toque em "Abrir de novo".</p><button type="button" class="btn ghost block" data-act="wa-fila-reabrir">${ICON.wa} Abrir de novo</button>`;
        rodape = prox
            ? `<button type="button" class="btn primary" data-act="wa-fila-proximo" data-wa-foco>${ICON.next} Próximo</button><button type="button" class="btn ghost" data-act="wa-fila-pular">${ICON.skip} Pular ${esc(nomeDoItem(prox))}</button><button type="button" class="btn danger" data-act="wa-fila-parar">${ICON.stop} Parar</button>`
            : `<button type="button" class="btn primary" data-act="wa-fila-concluir" data-wa-foco>${ICON.check} Concluir</button>`;
    }
    else {
        corpo = `<progress class="wa-barra" max="${f.total}" value="${f.indice}" aria-label="Progresso da fila"></progress><p class="wa-prog" id="waProg">${f.posicao} de ${f.total}${f.abertos || f.pulados ? ' · ' + esc(resumo) : ''}</p>
      <div class="card wa-atual"><span class="lbl">Próximo a receber</span><b class="wa-nome">${esc(nomeDoItem(f.atual))}</b></div>
      <p class="hint">Toque em "Abrir WhatsApp". A conversa abre com o texto pronto; toque em Enviar lá e volte para cá.</p>
      ${f.comImagem && !tela.waImagem ? '<p class="aviso">A imagem não está mais disponível. A fila segue só com o texto.</p>' : ''}`;
        rodape = `<button type="button" class="btn primary" data-act="wa-fila-abrir" data-wa-foco>${ICON.wa} Abrir WhatsApp</button><button type="button" class="btn ghost" data-act="wa-fila-pular-atual">${ICON.skip} Pular este</button><button type="button" class="btn danger" data-act="wa-fila-parar">${ICON.stop} Parar</button>`;
    }
    openDlg('Fila de mensagens', `<div class="form-grid wa-fila">${corpo}</div>`, rodape);
    dlg.dataset.wa = 'fila';
    (dlg.querySelector('#waPergunta') || dlg.querySelector('[data-wa-foco]'))?.focus();
    persistirFila();
}
/** Abre o WhatsApp do cliente atual. Chamar direto do toque. Quem não tem mais celular válido é pulado com aviso. */
async function abrirAtual() {
    let f = tela.waFila;
    if (!f || f.encerrada)
        return;
    let url = null, texto = '', item = f.atual;
    while (item) { // pula, sem abrir nada, quem sumiu ou ficou com celular inválido depois de montar a fila
        const c = byId('clientes', item.clienteId), t = textoDe(item, tela.waCorpo);
        url = c && t !== null ? WhatsAppLink.url(c.tel, t) : null;
        texto = t ?? '';
        if (url && Mensagem.dentroDoLimite(texto))
            break;
        toast(`${c ? c.nome : 'Um cliente'} foi pulado: celular inválido ou texto grande demais.`);
        f = f.pularAtual();
        tela.waFila = f;
        item = f.atual;
    }
    if (!item) {
        filaPasso();
        return;
    }
    if (tela.waImagem) {
        const r = await abertura.compartilhar({ arquivo: tela.waImagem, texto }).catch(er => { toast(er.message); return 'cancelado'; });
        if (r === 'cancelado') {
            filaPasso();
            return;
        }
    }
    else
        abertura.abrirLink(url);
    registrarAbertura(item.clienteId);
    tela.waFila = tela.waFila.abrirAtual();
    filaPasso();
    render();
}
function encerrarFila({ silencioso = false } = {}) {
    const f = tela.waFila;
    if (!f)
        return;
    tela.waFila = null;
    tela.waCorpo = '';
    previa = null;
    liberarImagem();
    sessaoUi?.gravar({ waFila: null });
    if (dlg.dataset.wa)
        delete dlg.dataset.wa;
    if (!silencioso && (f.abertos || f.pulados))
        toast(`Fila encerrada: ${f.abertos} ${f.abertos === 1 ? 'aberto' : 'abertos'}, ${f.pulados} ${f.pulados === 1 ? 'pulado' : 'pulados'}.`);
}
/** Fechar o diálogo da fila (X ou Esc) equivale a Parar: a fila não tem retomada e o texto não fica guardado. */
dlg.addEventListener('close', () => { if (dlg.dataset.wa === 'fila')
    encerrarFila();
else
    delete dlg.dataset.wa; });
/** Ao voltar do WhatsApp (aba visível de novo, ou página restaurada do cache), refaz a pergunta da fila. */
function aoVoltar() {
    if (!tela.waFila || sessao.bloqueado || document.visibilityState === 'hidden')
        return;
    if (dlg.dataset.wa === 'fila')
        filaPasso();
    else if (!dlg.open)
        filaPasso();
}
document.addEventListener('visibilitychange', aoVoltar);
addEventListener('pageshow', aoVoltar);
/** Depois de recarregar a página (o Android pode descartá-la enquanto o WhatsApp está aberto): retoma só o que dá sem guardar texto. */
function waRestaurarFila() {
    const bruto = sessaoUi?.ler()?.waFila;
    if (!bruto)
        return;
    sessaoUi.gravar({ waFila: null });
    if (sessao.bloqueado || estado.locked)
        return;
    const f = FilaEnvio.restaurar(bruto), m = f?.modeloId ? modeloPorId(f.modeloId) : null;
    if (!f || !m) {
        toast('A fila foi interrompida porque o app foi recarregado. O texto não é guardado: monte a fila de novo.');
        return;
    }
    tela.waFila = f;
    tela.waCorpo = m.corpo;
    filaPasso();
}
addEventListener('hashchange', () => { if (tela.cliSelecao && !location.hash.startsWith('#/clientes'))
    tela.cliSelecao = null; });
/* ---------- avisar os clientes do dia ---------- */
function dlgAvisarDia(dataAgenda) {
    const hoje = today(), amanha = addDays(hoje, 1);
    const opcoes = [[hoje, 'Hoje'], [amanha, 'Amanhã']];
    if (dataAgenda && dataAgenda !== hoje && dataAgenda !== amanha)
        opcoes.push([dataAgenda, 'Dia aberto na agenda']);
    const marca = dataAgenda === amanha ? amanha : (dataAgenda || hoje);
    const linhas = opcoes.map(([d, nome]) => {
        const r = destinatariosDoDia(estado.db, d);
        return `<label class="check"><input type="radio" name="dia" value="${esc(d)}" ${d === marca ? 'checked' : ''}> <span>${esc(nome)}: ${esc(dayText(d, true))}<br><small class="muted">${r.itens.length} ${r.itens.length === 1 ? 'cliente' : 'clientes'} com celular válido${r.semCelular ? `, ${r.semCelular} sem` : ''}</small></span></label>`;
    }).join('');
    openDlg('Avisar os clientes do dia', `<div class="form-grid"><p class="err" role="alert"></p>
    <fieldset class="field"><legend class="lbl">Qual dia?</legend>${linhas}</fieldset>
    <div class="field"><label for="waModelo">Modelo</label><select id="waModelo" name="modelo">${optionsModelos(modeloPorId(ID_MODELO_LEMBRETE) ? ID_MODELO_LEMBRETE : '')}</select></div>
    <p class="hint">Cada cliente recebe a mensagem com o seu horário (data, hora, serviço e profissional). Cancelados e já fechados ficam de fora.</p></div>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Continuar</button>`, 'data-form="wa-dia"');
}
/* ---------- modelos (Configurações > Mensagens) ---------- */
function dlgModelo(id = null) {
    const m = id ? modeloPorId(id) : null;
    if (id && !m)
        return;
    openDlg(m ? 'Editar modelo' : 'Novo modelo', `<div class="form-grid"><p class="err" role="alert"></p>
    <div class="field"><label for="mTitulo">Título</label><input id="mTitulo" name="titulo" maxlength="${TITULO_MAX}" autocomplete="off" required value="${esc(m?.titulo || '')}"></div>
    <div class="field"><label for="mCorpo">Texto</label><textarea id="mCorpo" name="corpo" rows="8" maxlength="${CORPO_MAX}" required aria-describedby="mDica">${esc(m?.corpo || '')}</textarea>
      <span class="hint" id="mDica">Variáveis: {nome}, {primeiro_nome}, {aniversario}, {data}, {hora}, {servico}, {profissional} e {estabelecimento}. Até ${CORPO_MAX} caracteres; o texto final de cada mensagem pode ter até ${Mensagem.LIMITE}.</span></div></div>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn primary" type="submit">Salvar modelo</button>`, `data-form="wa-modelo" ${m ? `data-id="${esc(m.id)}"` : ''}`);
}
/* ---------- eventos ---------- */
const itensSelecionados = () => destinatariosDeClientes([...tela.cliSelecao].map(id => byId('clientes', id)).filter(Boolean));
function atualizarSelecao() {
    const barra = $('#selBarra');
    if (barra)
        barra.innerHTML = selecaoClientesHTML(clientes.buscar(tela.cliBusca || '').length);
    const lista = $('#cliLista');
    if (lista)
        lista.innerHTML = listaClientes(tela.cliBusca || '');
}
document.addEventListener('click', async (e) => {
    const el = e.target.closest('[data-act^="wa-"]');
    if (!el || sessao.bloqueado)
        return;
    const a = el.dataset.act, ds = el.dataset;
    try {
        switch (a) {
            case 'wa-cli':
                dlgWhatsApp({ clienteId: ds.id, modeloId: ds.modelo || null });
                break;
            case 'wa-ag': {
                const ag = byId('agendamentos', ds.id);
                if (ag)
                    dlgWhatsApp({ clienteId: ag.clienteId, agendamentoId: ag.id });
                break;
            }
            case 'wa-dia':
                dlgAvisarDia(ds.d);
                break;
            case 'wa-img-add':
                dlg.querySelector('#waArq')?.click();
                break;
            case 'wa-img-remover':
                liberarImagem();
                atualizarBlocoImagem(AVISO_IMAGEM);
                atualizarPrevia();
                break;
            case 'wa-sel-ligar':
                tela.cliSelecao = tela.cliSelecao ? null : new Set();
                render();
                break;
            case 'wa-sel-sair':
                tela.cliSelecao = null;
                render();
                break;
            case 'wa-sel-todos':
                for (const c of clientes.buscar(tela.cliBusca || ''))
                    tela.cliSelecao.add(c.id);
                atualizarSelecao();
                break;
            case 'wa-sel-enviar':
                dlgFilaPrevia({ ...itensSelecionados(), titulo: 'Enviar para os selecionados' });
                break;
            case 'wa-aniv-todos': {
                const hoje = today(), l = ds.aba === 'semana' ? Aniversariantes.daSemana(estado.db.clientes, hoje).flatMap(g => g.clientes) : Aniversariantes.deHoje(estado.db.clientes, hoje);
                dlgFilaPrevia({ ...destinatariosDeClientes(l), modeloId: ID_MODELO_ANIVERSARIO, titulo: 'Parabéns para todos' });
                break;
            }
            case 'wa-modelo-novo':
                dlgModelo();
                break;
            case 'wa-modelo-edit':
                dlgModelo(ds.id);
                break;
            case 'wa-modelo-del': {
                const m = modeloPorId(ds.id);
                if (!m)
                    break;
                if (!(await dlgConfirmar({ titulo: 'Excluir modelo', mensagem: `Excluir o modelo "${m.titulo}"? As mensagens já abertas no WhatsApp não mudam.`, confirmar: 'Excluir', perigo: true })))
                    break;
                mensagens.excluirModelo.executar(ds.id);
                render();
                toast('Modelo excluído');
                break;
            }
            case 'wa-fila-abrir':
            case 'wa-fila-reabrir':
                abrirAtual();
                break;
            case 'wa-fila-proximo':
                if (tela.waFila) {
                    tela.waFila = tela.waFila.avancar();
                    abrirAtual();
                }
                break;
            case 'wa-fila-pular':
                if (tela.waFila) {
                    tela.waFila = tela.waFila.pular();
                    filaPasso();
                }
                break;
            case 'wa-fila-pular-atual':
                if (tela.waFila) {
                    tela.waFila = tela.waFila.pularAtual();
                    filaPasso();
                }
                break;
            case 'wa-fila-parar':
                if (tela.waFila) {
                    tela.waFila = tela.waFila.parar();
                    filaPasso();
                }
                break;
            case 'wa-fila-concluir':
                if (tela.waFila) {
                    tela.waFila = tela.waFila.avancar();
                    filaPasso();
                }
                break;
            case 'wa-fila-fim': {
                const f = tela.waFila;
                encerrarFila();
                closeDlg();
                if (f)
                    toast(`Fila encerrada: ${f.abertos} ${f.abertos === 1 ? 'aberto' : 'abertos'}, ${f.pulados} ${f.pulados === 1 ? 'pulado' : 'pulados'}.`);
                break;
            }
        }
    }
    catch (er) {
        toast(er.message);
    }
});
document.addEventListener('change', async (e) => {
    const t = e.target;
    if (sessao.bloqueado)
        return;
    if (t.dataset?.waSel !== undefined && tela.cliSelecao) {
        t.checked ? tela.cliSelecao.add(t.dataset.waSel) : tela.cliSelecao.delete(t.dataset.waSel);
        const barra = $('#selBarra');
        if (barra)
            barra.innerHTML = selecaoClientesHTML(clientes.buscar(tela.cliBusca || '').length);
        return;
    }
    const f = t.closest?.('form');
    if (t.dataset?.waChange === 'modelo' && f) {
        const m = modeloPorId(t.value), v = valoresPara(f.dataset.c, f.dataset.ag || null);
        f.elements.texto.value = m && v ? Mensagem.renderizar(m.corpo, v) : '';
        dlg.querySelector('#waCont').textContent = contador(f.elements.texto.value.length);
        avisarHorario();
    }
    if (t.dataset?.waChange === 'modelo-fila' && f) {
        const m = modeloPorId(t.value);
        f.elements.texto.value = m ? m.corpo : '';
        atualizarPrevia();
    }
    if (t.id === 'waArq' && t.files?.[0]) { // escolher a imagem: reduz na hora (1600 px, JPEG ~85) para o envio só precisar do toque
        const arquivo = t.files[0];
        t.value = '';
        try {
            const pronto = await abertura.prepararImagem(arquivo);
            liberarImagem();
            tela.waImagem = pronto;
            tela.waImagemUrl = URL.createObjectURL(pronto);
            const emFila = !!dlg.querySelector('form[data-form="wa-fila-comecar"]');
            atualizarBlocoImagem(emFila ? AVISO_IMAGEM + ' Isso vale para cada cliente da fila.' : AVISO_IMAGEM);
            if (emFila)
                atualizarPrevia();
            else {
                const fm = dlg.querySelector('form[data-form="wa-enviar"]');
                if (fm)
                    fm.dataset.comImagem = '1';
            }
        }
        catch (er) {
            dlgErr(er.message);
        }
    }
});
document.addEventListener('input', e => {
    const t = e.target;
    if (sessao.bloqueado)
        return;
    if (t.dataset?.waInput === 'texto') {
        const c = dlg.querySelector('#waCont');
        if (c) {
            c.textContent = contador(t.value.length);
            c.classList.toggle('err', t.value.length > Mensagem.LIMITE);
        }
    }
    if (t.dataset?.waInput === 'texto-fila')
        atualizarPrevia();
});
document.addEventListener('submit', async (e) => {
    const f = e.target, kind = f.dataset?.form;
    if (!kind?.startsWith('wa-') || sessao.bloqueado)
        return;
    e.preventDefault();
    try {
        if (kind === 'wa-enviar')
            await enviarUm(f);
        else if (kind === 'wa-fila-comecar')
            comecarFila(f);
        else if (kind === 'wa-dia') {
            const dia = new FormData(f).get('dia');
            if (!DataISO.ehValida(dia))
                throw new Error('Escolha o dia.');
            const r = destinatariosDoDia(estado.db, dia);
            if (!r.total)
                throw new Error('Não há agendamentos em aberto neste dia.');
            dlgFilaPrevia({ ...r, modeloId: f.elements.modelo.value || null, titulo: `Avisar clientes de ${dayText(dia, true)}` });
        }
        else if (kind === 'wa-modelo') {
            const dados = { titulo: f.elements.titulo.value, corpo: f.elements.corpo.value }, id = f.dataset.id || null;
            mensagens.salvarModelo.validar(dados, id);
            mensagens.salvarModelo.executar(dados, id);
            closeDlg();
            render();
            toast(id ? 'Modelo atualizado' : 'Modelo criado');
        }
    }
    catch (er) {
        if (er.falhaGravacao)
            toast(er.message);
        dlgErr(er.message, er.campo);
    }
});
registrar({ waRestaurarFila });
