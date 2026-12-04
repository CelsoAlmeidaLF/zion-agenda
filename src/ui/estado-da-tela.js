/** Estado volátil da interface (rota, seleção, diálogos abertos...). Antes eram variáveis soltas do app-legado; um objeto só, dono explícito. */
export class EstadoDaTela {
  lockTick = null;
  onbPassoAtual = 1;
  exportPendente = null;
  importPendente = null;
  toastT = undefined;
  route = {name: 'agenda', params: [], q: {}};
  filtroProfs = null;
  detailSel = null;
  lastRouteKey = null;
  lastAgendaKey = null;
  fechForm = {forma: null};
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
}
