// @ts-nocheck
// Módulo de interface (SPEC-001, etapa 11): views/config. Veja docs/arquitetura sobre o contexto da UI.
import { pad } from '../../domain/compartilhado/hora.js';
import { LEMBRETE_OPCOES, NOME_DIA, DIAS_ORDEM, PERIODOS_COMISSAO } from '../../domain/catalogos.js';
import { APP_VERSION, ICON, VIEWS, secMensagensHTML, apagarTudo, armazenamento, blocoBloqueioHTML, dateObj, dayText, esc, estado, hhmm, instalacao, iso, lerMeta, openDlg, registrar, renderSafe, setBar, tela, temBackupAutomatico, toast, today } from '../contexto.js';
/* ---------- VIEW: Configurações ---------- */
/* v0.5.0: em seções. Ordem fixa: Identificação, Horário de funcionamento, Pagamento de comissões, Backup, Instalar o app,
   Privacidade e Segurança, Sobre. O que é do estúdio e do gestor fica aqui. */
const NOVIDADES = [
    'Mensagens pelo WhatsApp: botão na ficha, na lista de clientes e no agendamento; modelos editáveis em Configurações > Mensagens; fila "um a um" para vários clientes (seleção na lista, avisar os clientes do dia e aniversariantes). O app só abre o WhatsApp com o texto pronto: você toca em Enviar. O texto não é guardado, só a data da última mensagem. Imagem pelo compartilhar do Android, quando o aparelho permite.',
    'Importar contatos direto do celular sem precisar de outro app: seletor nativo de contatos (Chrome/Android), arquivo .vcf (vCard de Android e iPhone) e CSV direto do Google Contatos, com acesso rápido na tela Clientes e em Configurações.',
    'Configurações agora tem seções: Backup, Instalar o app, Privacidade e Segurança e Sobre.',
    'Exportar e importar backup saíram do menu lateral e ficam em Configurações > Backup, com a data do último backup.',
    'Lembrete de backup configurável: a cada 7, 15 ou 30 dias, ou desligado.',
    'Instalar o app: botão de instalar quando o navegador permite, "Já instalado" quando já está instalado e passo a passo para Android, iPhone e computador.',
    'Privacidade: mostra onde ficam os dados, se o armazenamento é protegido contra limpeza automática (com botão para pedir) e permite apagar todos os dados do aparelho, só depois de um backup e digitando APAGAR.',
    'Novo esquema de dados (v5). Backups de versões anteriores continuam abrindo.',
    'Bloqueio do app com PIN de 6 números (Configurações > Privacidade e Segurança): trava o app neste celular. Ele não embaralha os dados guardados, e uma tela explica a diferença entre o PIN e a senha do backup antes de ativar.',
    'Biometria do celular (digital ou rosto) como atalho opcional, sempre com o PIN como alternativa; tempo até bloquear de 1, 5, 15 ou 30 minutos, ou nunca; 5 erros seguidos do PIN impõem espera crescente (nunca apaga dados).',
    'Backup com senha (opcional): o arquivo sai cifrado (AES-256) e pede a senha ao importar. Backups antigos, sem senha, continuam abrindo. Esquecer a senha do backup ou o PIN não tem recuperação: o MANUAL explica o que fazer.'
];
const INSTRUCOES_INSTALAR = [
    ['Android (Chrome)', 'Menu > Instalar app'],
    ['iPhone (Safari)', 'Compartilhar > Adicionar à Tela de Início'],
    ['Computador (Chrome/Edge)', 'Ícone de instalar na barra de endereço']
];
const jaInstalado = () => instalacao.jaInstalado();
// null = ainda não lido; true/false = navigator.storage.persisted(); 'indisponivel' = o navegador não tem a API
async function lerPersistencia() {
    const novo = await armazenamento.estaProtegido();
    if (novo !== tela.persistente) {
        tela.persistente = novo;
        if (tela.route?.name === 'config' && !estado.locked)
            renderSafe();
    }
}
async function pedirPersistencia() {
    try {
        const ok = await armazenamento.pedirProtecao();
        tela.persistente = ok;
        if (tela.route?.name === 'config')
            renderSafe();
        toast(ok ? 'Armazenamento protegido.' : 'O navegador não concedeu. Instalar o app e usá-lo com frequência ajuda.');
    }
    catch (er) {
        toast(er?.naoSuportado ? er.message : 'Não foi possível pedir a proteção do armazenamento.');
    }
}
function dataBackupTexto() {
    const m = lerMeta();
    if (!m.lastBackup)
        return null;
    const d = new Date(m.lastBackup);
    if (isNaN(d))
        return null;
    const dias = Math.round((dateObj(today()) - dateObj(iso(d))) / 864e5);
    return `${dayText(iso(d), true)} às ${pad(d.getHours())}:${pad(d.getMinutes())} (${dias <= 0 ? 'hoje' : dias === 1 ? 'ontem' : `há ${dias} dias`})`;
}
const lembreteNome = n => (n === 0 ? 'Desligado' : `A cada ${n} dias`);
function secBackupHTML() {
    const ult = dataBackupTexto(), n = estado.db.config.lembreteBackupDias;
    return `<section class="card" aria-labelledby="secBackup" id="cfgBackup"><h2 id="secBackup">${ICON.archive} Backup</h2>
    <p style="margin:0 0 12px">Último backup: <b id="ultBackup">${ult ? esc(ult) : 'nenhum ainda'}</b></p>
    <div class="cfg-acoes"><button class="btn primary" data-act="export">${ICON.down} Exportar backup</button><button class="btn ghost" data-act="import">${ICON.up} Importar backup</button>${temBackupAutomatico() ? `<button class="btn ghost" data-act="export-bak" id="bakBtn">${ICON.down} Baixar cópia automática</button>` : ''}</div>
    <div class="field" style="margin-top:14px"><label for="lembDias">Lembrete de backup</label><select id="lembDias" data-act-change="lembrete-dias">${LEMBRETE_OPCOES.map(o => `<option value="${o}" ${o === n ? 'selected' : ''}>${lembreteNome(o)}</option>`).join('')}</select></div></section>`;
}
function secPlanilhasHTML() {
    return `<section class="card" aria-labelledby="secPlan" id="cfgPlanilhas"><h2 id="secPlan">${ICON.table} Importar contatos e planilhas</h2>
    <div class="cfg-acoes">
      <button class="btn primary" data-act="imp-contatos-celular">${ICON.contacts} Contatos do celular</button>
      <button class="btn primary" data-act="imp-plan" data-tipo="clientes">${ICON.up} Clientes (.vcf, .csv, .xlsx)</button>
      <button class="btn primary" data-act="imp-plan" data-tipo="servicos">${ICON.up} Serviços</button>
      <button class="btn primary" data-act="imp-plan" data-tipo="profissionais">${ICON.up} Profissionais</button>
    </div>
    <p class="muted" style="margin:10px 0 0;font-size:13px">Em Clientes você pode importar contatos direto da agenda do celular, arquivo vCard (.vcf), CSV do Google Contatos, Excel (.xlsx) ou JSON.</p>
    <h3 class="sub">Modelos (Excel e CSV)</h3>
    <div class="cfg-acoes">
      <button class="btn ghost" data-act="mod-xlsx">${ICON.down} Modelo Excel (.xlsx)</button>
      <button class="btn ghost" data-act="mod-csv" data-tipo="servicos">${ICON.down} CSV Serviços</button>
      <button class="btn ghost" data-act="mod-csv" data-tipo="clientes">${ICON.down} CSV Clientes</button>
      <button class="btn ghost" data-act="mod-csv" data-tipo="profissionais">${ICON.down} CSV Profissionais</button>
    </div></section>`;
}
function secInstalarHTML() {
    let corpo;
    if (jaInstalado())
        corpo = `<p class="row" style="margin:0"><span class="pill" style="color:var(--fin-positive)">${ICON.check} Já instalado</span></p>`;
    else if (instalacao.podeInstalar())
        corpo = `<button class="btn primary" data-act="install">${ICON.install} Instalar</button>`;
    else
        corpo = `<dl class="passos">${INSTRUCOES_INSTALAR.map(([t, d]) => `<dt>${esc(t)}</dt><dd>${esc(d)}</dd>`).join('')}</dl>`;
    return `<section class="card" aria-labelledby="secInstalar" id="cfgInstalar"><h2 id="secInstalar">${ICON.install} Instalar o app</h2>${corpo}</section>`;
}
function secPrivacidadeHTML() {
    const est = tela.persistente === true ? `<span class="pill" style="color:var(--fin-positive)">${ICON.check} Protegido</span>`
        : tela.persistente === false ? `<span class="pill" style="color:#8a5a00">Não protegido</span>`
            : tela.persistente === 'indisponivel' ? `<span class="pill" style="color:var(--text-muted)">Indisponível</span>`
                : `<span class="muted">Verificando...</span>`;
    return `<section class="card" aria-labelledby="secPriv" id="cfgPrivacidade"><h2 id="secPriv">${ICON.shield} Privacidade e Segurança</h2>
    <p id="persEstado" style="margin:0 0 10px" class="row" aria-live="polite"><span style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><b>Armazenamento:</b> ${est}</span></p>
    ${tela.persistente === false ? `<button class="btn ghost" data-act="pedir-persistencia" id="persBtn">${ICON.shield} Proteger o armazenamento</button>` : ''}
    ${blocoBloqueioHTML()}
    <h3 class="sub">Mensagens pelo WhatsApp</h3>
    <p id="privWhatsApp" style="margin:0 0 6px">O app <b>só abre o WhatsApp</b> com a conversa e o texto prontos: quem envia é você, no WhatsApp. Ele não envia nada sozinho, não usa servidor nem telemetria e <b>não guarda o texto das mensagens</b>. Fica gravada só a data da última mensagem aberta para cada cliente (e vai junto no backup). O texto de uma fila em andamento fica só na memória desta janela.</p>
    <p class="muted" style="margin:0;font-size:14px">Ao compartilhar uma imagem, o Android abre a lista de aplicativos e a imagem segue para o aplicativo que você escolher.</p>
    <h3 class="sub">Apagar dados</h3>
    <button class="btn danger" data-act="apagar-tudo" id="apagarBtn">${ICON.trash} Apagar todos os dados deste aparelho</button></section>`;
}
function secSobreHTML() {
    return `<section class="card" aria-labelledby="secSobre" id="cfgSobre"><h2 id="secSobre">${ICON.info} Sobre</h2>
    <p style="margin:0 0 6px"><b>ZION Agenda</b> · versão <b id="sobreVersao">${esc(APP_VERSION)}</b></p>
    <p class="muted" style="margin:0">Agenda de atendimentos, comandas, caixa e comissões para o estúdio.</p></section>`;
}
VIEWS.config = () => {
    setBar({ title: 'Configurações' });
    lerPersistencia();
    const h = estado.db.config.horario, c = estado.db.config;
    const linha = i => { const d = h.dias[i]; return `<div class="between" style="padding:6px 0;border-top:1px solid var(--border-default)"><span style="text-transform:capitalize">${esc(NOME_DIA[i])}</span><span class="money">${!d.aberto ? 'Fechado' : `${hhmm(d.entrada)} às ${hhmm(d.saida)}${d.almoco ? ` · almoço ${hhmm(d.almoco[0])}–${hhmm(d.almoco[1])}` : ''}`}</span></div>`; };
    return `<div class="wrap stack">
    <section class="card" aria-labelledby="secId"><div class="between"><h2 id="secId" style="margin:0">Identificação</h2><button class="link" data-act="config">${ICON.edit} Editar</button></div>
      <p style="margin:6px 0 0"><b>${esc(c.estabelecimento)}</b><br><span class="muted">${c.usuario ? 'Quem usa: ' + esc(c.usuario) : 'Quem usa: não identificado'}</span></p></section>
    <section class="card" aria-labelledby="secHor"><div class="between"><h2 id="secHor" style="margin:0">Horário de funcionamento</h2><button class="link" data-act="horario">${ICON.edit} Editar</button></div>
      <p class="muted" style="margin:6px 0">Intervalo da grade: <b>${h.passo} minutos</b></p>${DIAS_ORDEM.map(linha).join('')}</section>
    <section class="card" aria-labelledby="secCom"><div class="between"><h2 id="secCom" style="margin:0">Pagamento de comissões</h2><button class="link" data-act="periodo-comissao">${ICON.edit} Editar</button></div>
      <p style="margin:6px 0 0">Periodicidade: <b>${esc(PERIODOS_COMISSAO[c.comissaoPeriodo])}</b></p></section>
    ${secMensagensHTML()}${secBackupHTML()}${secPlanilhasHTML()}${secInstalarHTML()}${secPrivacidadeHTML()}${secSobreHTML()}
  </div>`;
};
function dlgNovidades() {
    openDlg(`Novidades da versão ${esc(APP_VERSION)}`, `<ul class="lista-simples">${NOVIDADES.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`, `<button type="button" class="btn primary" data-act="close-dlg">Fechar</button>`);
}
function dlgLicencaFonte() {
    openDlg('Licença da fonte', `<p style="margin:0 0 10px">O texto do app usa a fonte <b>Nunito Sans</b>, copyright 2016 The Nunito Sans Project Authors, distribuída com o app (nada é baixado da internet).</p>
    <p style="margin:0 0 10px">Licença: <b>SIL Open Font License, versão 1.1 (OFL)</b>. Ela permite usar, estudar, copiar e redistribuir a fonte, inclusive junto com programas, desde que o aviso de copyright e a licença acompanhem a fonte e ela não seja vendida sozinha. O texto completo está no arquivo <code>fonts/OFL.txt</code> do código do app e em <b>openfontlicense.org</b>.</p>`, `<button type="button" class="btn primary" data-act="close-dlg">Fechar</button>`);
}
/* Apagar tudo: exige backup (exportado agora ou declarado) e a palavra APAGAR. Guarda a cópia automática antes (BAK_KEY). */
function dlgApagarTudo() {
    openDlg('Apagar todos os dados', `<div class="form-grid">
    <p style="margin:0">Isto remove <b>tudo</b> o que o app guarda neste aparelho: clientes, agendamentos, caixa, comissões e configurações. <b>Não pode ser desfeito</b> pelo app, a não ser importando um backup.</p>
    <div class="field"><span class="lbl">1. Garanta o backup</span><button type="button" class="btn ghost" data-act="apagar-exportar">${ICON.down} Exportar backup agora</button><span class="hint" id="apagarBk" aria-live="polite">Nenhum backup exportado nesta janela.</span>
      <label class="check"><input type="checkbox" name="jaTenho"> Já tenho um backup recente guardado fora do aparelho</label></div>
    <div class="field"><label for="apagarTxt">2. Digite APAGAR para confirmar</label><input id="apagarTxt" name="confirma" autocomplete="off" autocapitalize="characters" spellcheck="false" data-desc="apagarDica" aria-describedby="apagarDica"><span class="hint" id="apagarDica">Em letras maiúsculas. Uma cópia automática da base atual fica guardada no aparelho.</span></div>
  </div><p class="err" role="alert"></p>`, `<button type="button" class="btn ghost" data-act="close-dlg">Cancelar</button><button class="btn danger solid" type="submit">${ICON.trash} Apagar tudo</button>`, 'data-form="apagar"');
}
function apagarTudoDoAparelho__impl(exportado) {
    apagarTudo.executar({ exportado });
    tela.filtroProfs = null;
    tela.detailSel = null;
}
registrar({ NOVIDADES, INSTRUCOES_INSTALAR, jaInstalado, lerPersistencia, pedirPersistencia, dataBackupTexto, lembreteNome, secBackupHTML, secPlanilhasHTML, secInstalarHTML, secPrivacidadeHTML, secSobreHTML, dlgNovidades, dlgLicencaFonte, dlgApagarTudo, apagarTudoDoAparelho: apagarTudoDoAparelho__impl });
