// @ts-nocheck
/** Estado volátil da interface (rota, seleção, diálogos abertos...). Antes eram variáveis soltas do app-legado; um objeto só, dono explícito. */
export class EstadoDaTela {
    lockTick = null;
    onbPassoAtual = 1;
    exportPendente = null;
    importPendente = null;
    toastT = undefined;
    route = { name: 'agenda', params: [], q: {} };
    filtroProfs = null;
    detailSel = null;
    lastRouteKey = null;
    lastAgendaKey = null;
    fechForm = { forma: null };
    caixaFiltro = 'todos';
    persistente = null;
    dlgOrigem = null;
    confirmDlgEl = null;
    confirmEncerrar = null;
    hzEdit = null;
    menuOrigem = null;
    planTipoAtivo = null;
    planPendente = null;
    cliBusca = '';
    restaurouScrollInicial = false;
    selecionandoContatos = false;
    /** Seleção múltipla na lista de clientes: null = desligada; Set de ids quando ligada (v0.18.0) */
    cliSelecao = null;
    /** Fila de WhatsApp em andamento (FilaEnvio) e o texto-modelo dela. O texto vive só nesta memória, nunca em storage. */
    waFila = null;
    waCorpo = '';
    /** Imagem preparada (File, JPEG reduzido) do envio em andamento e a URL de miniatura dela */
    waImagem = null;
    waImagemUrl = null;
}
