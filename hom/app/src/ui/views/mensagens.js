// @ts-nocheck
// Módulo de interface (v0.18.0): views/mensagens. Configurações > Mensagens, aniversariantes e a barra de seleção de clientes.
// O app só ABRE o WhatsApp com o texto pronto: nada é enviado sozinho e o texto das mensagens nunca é guardado.
import { Aniversariantes, lerAniversario } from '../../domain/mensagens/aniversariantes.js';
import { VARIAVEIS_MENSAGEM, ultimaMensagemTexto } from '../../domain/mensagens/mensagem.js';
import { ID_MODELO_ANIVERSARIO } from '../../domain/mensagens/modelo-mensagem.js';
import { ICON, VIEWS, dayText, esc, estado, initials, mensagens, registrar, setBar, tela, today } from '../contexto.js';
/* ---------- Última mensagem (só a data em que o WhatsApp foi aberto) ---------- */
function ultimaMsgHTML(c) {
    const t = ultimaMensagemTexto(c.ultimaMsg, today());
    return t ? `<small class="ult-msg">Última mensagem: ${esc(t)}</small>` : '';
}
/* ---------- Seleção múltipla na lista de clientes ---------- */
function selecaoClientesHTML(totalFiltrados = 0) {
    if (!tela.cliSelecao)
        return '';
    const n = tela.cliSelecao.size;
    return `<div class="sel-bar" id="selBar" role="region" aria-label="Seleção de clientes">
    <span class="sel-cont" id="selCont" aria-live="polite"><b>${n}</b> ${n === 1 ? 'selecionado' : 'selecionados'}</span>
    <div class="sel-acoes"><button type="button" class="btn ghost" data-act="wa-sel-todos">Selecionar todos os filtrados${totalFiltrados ? ` (${totalFiltrados})` : ''}</button>
    <button type="button" class="btn primary" data-act="wa-sel-enviar" ${n ? '' : 'disabled'}>${ICON.wa} Enviar mensagem</button>
    <button type="button" class="btn ghost" data-act="wa-sel-sair">Cancelar</button></div></div>`;
}
/* ---------- Configurações > Mensagens ---------- */
function secMensagensHTML() {
    const modelos = mensagens.modelos();
    const lista = modelos.length ? `<div class="list" id="listaModelos">${modelos.map(m => `<div class="li modelo-li"><span class="grow"><b>${esc(m.titulo)}</b><small class="modelo-previa">${esc(m.corpo)}</small></span>
      <span class="modelo-acoes"><button type="button" class="ibtn" data-act="wa-modelo-edit" data-id="${esc(m.id)}" aria-label="Editar o modelo ${esc(m.titulo)}">${ICON.edit}</button><button type="button" class="ibtn cli-del" data-act="wa-modelo-del" data-id="${esc(m.id)}" aria-label="Excluir o modelo ${esc(m.titulo)}">${ICON.trash}</button></span></div>`).join('')}</div>`
        : `<p class="muted" style="margin:0 0 10px">Nenhum modelo. Você ainda pode escrever uma mensagem livre em cada envio.</p>`;
    const vars = VARIAVEIS_MENSAGEM.map(v => `<dt><code>{${esc(v.nome)}}</code></dt><dd>${esc(v.descricao)}</dd>`).join('');
    return `<section class="card" aria-labelledby="secMsg" id="cfgMensagens"><h2 id="secMsg">${ICON.wa} Mensagens (WhatsApp)</h2>
    <p style="margin:0 0 12px">O app <b>não envia nada sozinho</b>. Ele abre o WhatsApp com a conversa e o texto prontos, e você toca em <b>Enviar</b>. Para vários clientes, a fila abre um de cada vez. O texto das mensagens não fica guardado: só a data da última mensagem de cada cliente.</p>
    <h3 class="sub">Modelos de mensagem</h3>${lista}
    <div class="cfg-acoes" style="margin-top:10px"><button type="button" class="btn primary" data-act="wa-modelo-novo">${ICON.plus} Novo modelo</button></div>
    <h3 class="sub">Variáveis</h3>
    <p class="muted" style="margin:0 0 6px;font-size:14px">Escreva a variável entre chaves e o app troca pelo dado de cada cliente. Variável que não existe fica como foi escrita. As de horário ficam vazias quando a mensagem não nasce de um agendamento.</p>
    <dl class="passos">${vars}</dl>
    <h3 class="sub">WhatsApp ou WhatsApp Business</h3>
    <p style="margin:0">Na versão web o app não escolhe qual WhatsApp abrir: quem decide é o Android. Se você tem os dois instalados, ele pergunta ou usa o que estiver como padrão para links do WhatsApp (nas configurações do Android, em Aplicativos padrão). Com imagem, o Android mostra a lista de aplicativos e você escolhe o WhatsApp desejado.</p></section>`;
}
/* ---------- Aniversariantes ---------- */
function linhaAniv(c, quando = '') {
    const ok = lerAniversario(c.aniversario);
    return `<div class="li card cli-card" style="border-radius:var(--radius-lg)"><a class="cli-link" href="#/cliente/${esc(c.id)}"><span class="av m" style="background:#8b8e96">${esc(initials(c.nome))}</span><span class="grow"><b>${esc(c.nome)}</b><small>${esc(c.tel)} · ${ICON.cake} ${esc(c.aniversario.slice(0, 5))}${ok?.ano ? ' (nasc. ' + ok.ano + ')' : ''}${quando ? ' · ' + esc(quando) : ''}</small>${ultimaMsgHTML(c)}</span></a>
    <span class="cli-acoes"><button type="button" class="ibtn cli-wa" data-act="wa-cli" data-id="${esc(c.id)}" data-modelo="${ID_MODELO_ANIVERSARIO}" aria-label="Mandar parabéns no WhatsApp para ${esc(c.nome)}">${ICON.wa}</button></span></div>`;
}
const rotuloDia = (data, hoje) => (data === hoje ? 'Hoje' : dayText(data, true));
VIEWS.aniversariantes = ({ q }) => {
    const hoje = today(), aba = q.aba === 'semana' ? 'semana' : 'hoje';
    const deHoje = Aniversariantes.deHoje(estado.db.clientes, hoje), semana = Aniversariantes.daSemana(estado.db.clientes, hoje);
    const totalSemana = semana.reduce((n, g) => n + g.clientes.length, 0);
    setBar({ sup: 'Clientes', title: 'Aniversariantes', back: '#/clientes' });
    const tabs = [['hoje', `Hoje (${deHoje.length})`], ['semana', `Esta semana (${totalSemana})`]]
        .map(([k, n]) => `<a class="tab" href="#/aniversariantes?aba=${k}" ${aba === k ? 'aria-current="page"' : ''}>${n}</a>`).join('');
    const todos = aba === 'hoje' ? deHoje : semana.flatMap(g => g.clientes);
    let corpo;
    if (!todos.length)
        corpo = `<div class="empty"><b>${aba === 'hoje' ? 'Ninguém faz aniversário hoje' : 'Ninguém faz aniversário nesta semana'}</b>${estado.db.clientes.some(c => c.aniversario) ? 'A semana vai de hoje até daqui a 6 dias.' : 'Cadastre o aniversário na ficha do cliente para ele aparecer aqui.'}</div>`;
    else if (aba === 'hoje')
        corpo = `<div class="grid-cards">${deHoje.map(c => linhaAniv(c)).join('')}</div>`;
    else
        corpo = semana.map(g => `<h2 class="aniv-dia">${esc(rotuloDia(g.data, hoje))}</h2><div class="grid-cards">${g.clientes.map(c => linhaAniv(c)).join('')}</div>`).join('');
    const enviar = todos.length ? `<button type="button" class="btn primary block" data-act="wa-aniv-todos" data-aba="${aba}">${ICON.send} Enviar para todos (${todos.length})</button>` : '';
    return `<nav class="tabs" aria-label="Período">${tabs}</nav><div class="wrap stack">${enviar}${corpo}</div>`;
};
registrar({ ultimaMsgHTML, selecaoClientesHTML, secMensagensHTML });
