// @ts-nocheck
// ZION Agenda — ponto de entrada (composition root). Único lugar que conhece as implementações concretas (ADR-002, D4).
// Fonte única da versão do app: sw.js e README.md seguem; tools/verifica-versao.mjs confere. Ninguém importa este arquivo.
export const APP_VERSION = '0.18.0';
import { RelogioSistema } from './infrastructure/navegador/relogio-sistema.adapter.js';
import { GeradorIdCripto } from './infrastructure/navegador/gerador-id-cripto.adapter.js';
import { ValidadorDeEstado } from './domain/estado/validador-estado.js';
import { estadoVazio } from './domain/estado/estado-inicial.js';
import { EventBus } from './application/eventos/event-bus.js';
import { EstadoDaAplicacao } from './application/estado/estado-da-aplicacao.js';
import { LocalStorageRepositorioEstado } from './infrastructure/persistencia/local-storage-repositorio-estado.adapter.js';
import { UnidadeDeTrabalho } from './application/estado/unidade-de-trabalho.js';
import { ConsultaEstado } from './domain/estado/consulta-estado.js';
import { EVENTOS } from './application/eventos/nomes-eventos.js';
import { SincronizacaoAbas } from './infrastructure/persistencia/sincronizacao-abas.adapter.js';
import { HorarioFuncionamento } from './domain/agenda/horario-funcionamento.js';
import { PoliticaDeConflito } from './domain/agenda/politica-de-conflito.js';
import { AgendaService } from './domain/agenda/agenda.service.js';
import { validarDisponibilidade as validarDisp } from './domain/agenda/disponibilidade.js';
import { CalculoDeComissao } from './domain/comissoes/calculo-de-comissao.js';
import { ComissoesService } from './domain/comissoes/comissoes.service.js';
import { ClientesService } from './domain/clientes/clientes.service.js';
import { MensagensService } from './domain/mensagens/mensagens.service.js';
import { SalvarModeloMensagemUseCase, ExcluirModeloMensagemUseCase, RegistrarMensagemAbertaUseCase } from './application/use-cases/mensagens/mensagens.use-cases.js';
import { AberturaWhatsAppNavegador } from './infrastructure/navegador/abertura-whatsapp.adapter.js';
import { FechamentoService } from './domain/comanda/fechamento.service.js';
import { EstornoService } from './domain/comanda/estorno.service.js';
import { CaixaService } from './domain/caixa/caixa.service.js';
import { comandaItens as comandaItensDe, itensAbertos as itensAbertosDe } from './domain/comanda/comanda.js';
import { EquipeService } from './domain/equipe/equipe.service.js';
import { ServicosService } from './domain/servicos/servicos.service.js';
import { ConfiguracaoService } from './domain/configuracao/configuracao.service.js';
import { LocalStorageCofreBloqueio } from './infrastructure/seguranca/local-storage-cofre-bloqueio.adapter.js';
import { CriptoPinWebCrypto } from './infrastructure/seguranca/cripto-pin.adapter.js';
import { WebAuthnBiometria } from './infrastructure/seguranca/webauthn-biometria.adapter.js';
import { ConferirPinUseCase } from './application/use-cases/seguranca/conferir-pin.use-case.js';
import { DefinirPinUseCase } from './application/use-cases/seguranca/definir-pin.use-case.js';
import { DesligarPinUseCase } from './application/use-cases/seguranca/desligar-pin.use-case.js';
import { AlternarBackupSenhaUseCase } from './application/use-cases/seguranca/alternar-backup-senha.use-case.js';
import { AlternarBiometriaUseCase } from './application/use-cases/seguranca/biometria.use-cases.js';
import { EsqueciPinUseCase } from './application/use-cases/seguranca/esqueci-pin.use-case.js';
import { ConferirCodigoRecuperacaoUseCase } from './application/use-cases/seguranca/conferir-codigo-recuperacao.use-case.js';
import { GerarCodigoRecuperacaoUseCase, AtivarPinComCodigoUseCase, CadastrarCodigoRecuperacaoUseCase, RecuperarPinPorCodigoUseCase, RecuperarPinPorBiometriaUseCase, ConcluirRecuperacaoUseCase, RecuperacaoPorBiometriaConfigUseCase, ConsultarRecuperacaoUseCase } from './application/use-cases/seguranca/recuperacao-pin.use-cases.js';
import { EmissorDeTicket } from './application/estado/ticket-recuperacao.js';
import { LocalStorageCofreRecuperacao } from './infrastructure/seguranca/local-storage-cofre-recuperacao.adapter.js';
import { aleatorio as aleatorioCripto, b64e as b64eCripto, sha256Hex } from './infrastructure/seguranca/webcrypto.adapter.js';
import { gerarPdfCodigoRecuperacao } from './infrastructure/arquivos/pdf-codigo-recuperacao.js';
import { gerarSvgQr } from './infrastructure/arquivos/qrcode-matriz.js';
import { LeitorRecuperacaoNavegador } from './infrastructure/arquivos/leitor-recuperacao.adapter.js';
import { SessaoUiNavegador } from './infrastructure/persistencia/sessao-ui.adapter.js';
import { CodigoDeRecuperacao } from './domain/seguranca/codigo-recuperacao.js';
import { cifrarBackup as cifrarBackupDe } from './infrastructure/seguranca/backup-cifrado.js';
import { PoliticaDePin } from './domain/seguranca/politica-pin.js';
import { SessaoDeBloqueio } from './application/estado/sessao-de-bloqueio.js';
import { ImportacaoPlanilhaService } from './domain/importacao/importacao-planilha.service.js';
import { ContatosNavegador } from './infrastructure/navegador/contatos-celular.port-adapter.js';
import { DownloadNavegador } from './infrastructure/navegador/download.adapter.js';
import { InstalacaoPwa } from './infrastructure/navegador/instalacao-pwa.adapter.js';
import { ArmazenamentoPersistenteNavegador } from './infrastructure/navegador/armazenamento-persistente.adapter.js';
import { PlanilhasNavegador } from './infrastructure/planilhas/planilhas.adapter.js';
import { CifraBackupWebCrypto } from './infrastructure/seguranca/cifra-backup.adapter.js';
import { DadosDemoPadrao } from './infrastructure/demo/dados-demo.js';
import { ExportarBackupUseCase, ExportarCopiaAutomaticaUseCase, RegistrarBackupExportadoUseCase } from './application/use-cases/backup/exportar-backup.use-cases.js';
import { AbrirBackupUseCase } from './application/use-cases/backup/abrir-backup.use-case.js';
import { RestaurarBackupUseCase } from './application/use-cases/backup/restaurar-backup.use-case.js';
import { ApagarTudoUseCase } from './application/use-cases/backup/apagar-tudo.use-case.js';
import { ComecarVazioUseCase } from './application/use-cases/backup/comecar-vazio.use-case.js';
import { CarregarDemoUseCase } from './application/use-cases/backup/carregar-demo.use-case.js';
import { LerPlanilhaUseCase, PlanejarImportacaoPlanilhaUseCase, AplicarImportacaoPlanilhaUseCase, BaixarModeloPlanilhaUseCase } from './application/use-cases/importacao/importacao.use-cases.js';
import { ConsultasSistema } from './application/consultas/consultas-sistema.js';
import { registrarServiceWorker } from './infrastructure/navegador/service-worker.registro.js';
import { SEG_KEY } from './infrastructure/seguranca/local-storage-cofre-bloqueio.adapter.js';
import { SEG_REC_KEY } from './infrastructure/seguranca/local-storage-cofre-recuperacao.adapter.js';
import { EH_HOMOLOGACAO } from './infrastructure/persistencia/prefixo-armazenamento.js';
import { definirContexto, $, baixar, boot, renderAlertas, renderSafe, toast } from './ui/contexto.js';
import './ui/shell/atalhos.js';
import './ui/shell/formatadores.js';
import './ui/shell/icones.js';
import './ui/shell/componentes.js';
import './ui/shell/teclado-pin.js';
import './ui/shell/roteador.js';
import './ui/views/agenda.js';
import './ui/views/comanda.js';
import './ui/views/caixa.js';
import './ui/views/clientes.js';
import './ui/views/config.js';
import './ui/views/mensagens.js';
import './ui/views/equipe.js';
import './ui/views/pin.js';
import './ui/dialogs/base.js';
import './ui/dialogs/agenda.js';
import './ui/dialogs/horario.js';
import './ui/dialogs/cadastros.js';
import './ui/dialogs/estorno.js';
import './ui/controllers/bloqueio.js';
import './ui/controllers/recuperacao.js';
import './ui/controllers/primeiro-acesso.js';
import './ui/controllers/backup.js';
import './ui/controllers/importacao.js';
import './ui/controllers/pwa.js';
import './ui/controllers/eventos.js';
import './ui/controllers/whatsapp.js';
import './ui/controllers/inicializacao.js';
/* ===== Value objects e catálogos de src/domain, com atalhos curtos que a UI usa pelo contexto ===== */
const relogio = new RelogioSistema(), ids = new GeradorIdCripto();
// as cores são de tela (vão para ui/shell/formatadores.js)
/* ===== Etapa 3 da SPEC-001: esquema v5, validação e migração vivem em src/domain/estado ===== */
const validador = new ValidadorDeEstado();
const emptyDb = estadoVazio, validarDb = b => validador.validar(b), limparItem = (...a) => validador.limparItem(...a), limparEstornos = (...a) => validador.limparEstornos(...a), limparHorario = h => validador.limparHorario(h), limparSeguranca = s => validador.limparSeguranca(s);
/* ===== Etapa 4 da SPEC-001: estado, unidade de trabalho e persistência vivem em src/application e src/infrastructure ===== */
const bus = new EventBus(), estado = new EstadoDaAplicacao();
const repositorio = new LocalStorageRepositorioEstado({ storage: () => globalThis.localStorage, relogio });
const uow = new UnidadeDeTrabalho({ estado, repositorio, bus, relogio, validador });
const consulta = new ConsultaEstado(estado);
const salvarOriginal = uow.salvar.bind(uow);
const load = () => uow.carregar(), save = () => uow.salvar(), tx = fn => uow.executar(fn), bloquear = (m, raw, erro) => uow.bloquear(m, raw, erro);
const lerMeta = () => repositorio.lerMeta(), gravarMeta = patch => repositorio.gravarMeta(patch), revDe = raw => repositorio.revisaoDe(raw), guardarResgate = raw => repositorio.guardarResgate(raw);
const backupAutomatico = (motivo, conteudo = JSON.stringify(estado.db)) => repositorio.guardarCopiaAutomatica(motivo, conteudo), temBackupAutomatico = () => repositorio.temCopiaAutomatica();
const gravarBase = dados => { const r = repositorio.gravar(dados, estado.revCarregada); if (r.status !== 'ok')
    return false; estado.revCarregada = r.rev; return true; };
const byId = (col, id) => consulta.porId(col, id), nomeDe = x => consulta.nomeDoCliente(x), autor = () => consulta.autor();
/* a tela escuta os eventos da unidade de trabalho (antes a persistência chamava renderAlertas() e toast() direto) */
bus.on(EVENTOS.ESTADO_GRAVADO, () => renderAlertas());
bus.on(EVENTOS.ESTADO_GRAVACAO_FALHOU, () => renderAlertas());
bus.on(EVENTOS.ESTADO_ALTERADO_EM_OUTRA_ABA, ev => { if ($('#view'))
    renderSafe(); renderAlertas(); toast(ev.dados.mensagem); });
new SincronizacaoAbas({ janela: window, storage: () => localStorage, unidadeDeTrabalho: uow }).iniciar();
/* ===== Etapa 5 da SPEC-001: regras da agenda vivem em src/domain/agenda ===== */
const horario = new HorarioFuncionamento(estado), conflitos = new PoliticaDeConflito({ estado, horario, consulta });
const agenda = new AgendaService({ estado, ids, horario, conflitos, consulta, relogio });
const passoGrade = () => horario.passo(), faixasDoDia = data => horario.faixasDoDia(data), fmtFaixas = HorarioFuncionamento.formatarFaixas, foraDoHorario = (data, ini, fim) => horario.foraDoHorario(data, ini, fim);
const janelaDoDia = data => horario.janelaDoDia(data, estado.db.agendamentos.filter(a => a.data === data), estado.db.bloqueios.filter(b => b.data === data));
const iniciosDoDia = data => horario.iniciosDoDia(data), horasDaGrade = () => horario.horasDaGrade(), almocoDoEstudio = () => horario.almocoDoEstudio();
const validarDisponibilidade = (dados, atual = null) => validarDisp(dados, atual, horario.passo());
const conflito = (ag, ignoreId) => conflitos.verificar(ag, ignoreId);
const criarAgendamento = dados => agenda.criarAgendamento(dados), editarAgendamento = (id, dados) => agenda.editarAgendamento(id, dados), mudarStatus = (id, st) => agenda.mudarStatus(id, st);
const validarBloqueio = (dados, atual = null) => agenda.validarBloqueio(dados, atual), agendamentosNoBloqueio = b => agenda.agendamentosNoBloqueio(b);
const salvarBloqueio = (dados, id = null) => agenda.salvarBloqueio(dados, id), removerBloqueio = id => agenda.removerBloqueio(id);
/* ===== Etapa 6 da SPEC-001: comanda, fechamento, estorno, comissões e caixa vivem em src/domain ===== */
const dep = { estado, ids, relogio, consulta };
const calculo = new CalculoDeComissao(), comissoes = new ComissoesService(dep), clientes = new ClientesService(dep);
const fechamentos = new FechamentoService({ ...dep, comissoes, calculo, clientes }), estornos = new EstornoService(dep), caixa = new CaixaService(dep);
const comandaItens = (cid, data) => comandaItensDe(estado.db.agendamentos, cid, data), itensAbertos = (cid, data) => itensAbertosDe(estado.db.agendamentos, cid, data);
const saldoCliente = cid => clientes.saldo(cid), saldoProf = pid => comissoes.saldo(pid), proxNumero = () => fechamentos.proximoNumero(), pctEfetivo = (pid, sid) => comissoes.pctEfetivo(pid, sid);
const fechar = dados => fechamentos.fechar(dados), registrarPagamento = (f, forma, data, hora) => fechamentos.registrarPagamento(f, forma, data, hora), receberPendente = (fid, forma) => fechamentos.receberPendente(fid, forma);
const addCreditoCliente = (cid, valor, forma, desc) => clientes.adicionarCredito(cid, valor, forma, desc), pagarComissoes = (pid, forma, valor, obs) => comissoes.pagar(pid, forma, valor, obs);
const estornadoC = f => estornos.estornadoC(f), saldoEstornavel = f => estornos.saldoEstornavel(f), refEstorno = f => estornos.referencia(f), comissaoEstorno = (f, vC) => estornos.comissaoEstorno(f, vC);
const planejarEstorno = (fid, dados) => estornos.planejar(fid, dados), estornar = (fid, dados, opcoes) => estornos.estornar(fid, dados, opcoes);
const salvarRegraComissao = (dados, id) => comissoes.salvarRegra(dados, id), removerRegraComissao = id => comissoes.removerRegra(id);
const periodoComissao = (data, tipo) => comissoes.periodo(data, tipo), comissaoDoPeriodo = (pid, per) => comissoes.doPeriodo(pid, per), resumoCaixa = data => caixa.resumo(data);
/* ===== Etapa 7 da SPEC-001: cadastros e configuração vivem em src/domain ===== */
const equipe = new EquipeService({ ...dep, horario }), servicos = new ServicosService(dep), configuracao = new ConfiguracaoService(dep);
const servicosDoProf = pid => equipe.servicosDoProf(pid), vincularServicos = (pid, marcados) => equipe.vincularServicos(pid, marcados);
const futurosAbertosDoProf = pid => equipe.futurosAbertosDoProf(pid), inativarProfissional = pid => equipe.inativarProfissional(pid), reativarProfissional = pid => equipe.reativarProfissional(pid);
const servicoUsado = id => servicos.servicoUsado(id), validarServico = dados => servicos.validar(dados), salvarServico = (dados, id) => servicos.salvar(dados, id), excluirServico = id => servicos.excluir(id), ativarServico = (id, ativo) => servicos.ativar(id, ativo);
const salvarHorario = h => configuracao.salvarHorario(h), salvarPeriodoComissao = tipo => configuracao.salvarPeriodoComissao(tipo), salvarLembreteBackup = dias => configuracao.salvarLembreteBackup(dias);
/* ===== Etapa 8 da SPEC-001: segurança (políticas no domínio; cripto, cofre e WebAuthn na infraestrutura). REVISÃO DO PEDRO: algoritmos, parâmetros e ordem das operações são os da 0.8.0 ===== */
const cofre = new LocalStorageCofreBloqueio({ storage: () => globalThis.localStorage }), cripto = new CriptoPinWebCrypto(), biometria = new WebAuthnBiometria({ janela: window });
const conferirPin = new ConferirPinUseCase({ cofre, cripto, agoraMs: () => Date.now() }), definirPin = new DefinirPinUseCase({ cofre, cripto }), desligarPin = new DesligarPinUseCase({ cofre });
const backupSenha = new AlternarBackupSenhaUseCase({ cofre }), biometriaAlternar = new AlternarBiometriaUseCase({ cofre, biometria }), esqueciPin = new EsqueciPinUseCase({ repositorio, cofre });
/* SPEC-002: recuperação do PIN por código (8 palavras) e biometria assinada. O cofre da recuperação fica em chave própria (seg.rec), fora do backup. */
const cofreRec = new LocalStorageCofreRecuperacao({ storage: () => globalThis.localStorage }), emissorTicket = new EmissorDeTicket({ agoraMs: () => Date.now(), token: () => b64eCripto(aleatorioCripto(18)) });
const gerarCodigo = new GerarCodigoRecuperacaoUseCase({ cripto, aleatorio: aleatorioCripto, sha256Hex }), conferirCodigo = new ConferirCodigoRecuperacaoUseCase({ cofreRec, cripto, agoraMs: () => Date.now() });
const leitorRec = new LeitorRecuperacaoNavegador({ janela: window });
const recuperacao = Object.freeze({
    gerar: gerarCodigo, conferirCodigo, emissor: emissorTicket, cofre: cofreRec, leitor: leitorRec,
    ativarComCodigo: new AtivarPinComCodigoUseCase({ cofreRec, definirPin, gerar: gerarCodigo, agoraMs: () => Date.now() }),
    cadastrar: new CadastrarCodigoRecuperacaoUseCase({ cofre, cofreRec, conferirPin, conferirCodigo, gerar: gerarCodigo, agoraMs: () => Date.now() }),
    porCodigo: new RecuperarPinPorCodigoUseCase({ conferirCodigo, emissor: emissorTicket }),
    porBio: new RecuperarPinPorBiometriaUseCase({ cofre, cofreRec, biometria, emissor: emissorTicket, agoraMs: () => Date.now() }),
    concluir: new ConcluirRecuperacaoUseCase({ cofre, cofreRec, cripto, gerar: gerarCodigo, emissor: emissorTicket, agoraMs: () => Date.now() }),
    bioConfig: new RecuperacaoPorBiometriaConfigUseCase({ cofre, cofreRec, biometria, conferirPin }),
    consulta: new ConsultarRecuperacaoUseCase({ cofre, cofreRec, agoraMs: () => Date.now() }),
    hashDe: (palavras) => sha256Hex(CodigoDeRecuperacao.canonico(palavras)),
    svgQrDe: (palavras, opcoes) => gerarSvgQr(CodigoDeRecuperacao.payloadQr(palavras), opcoes),
    async gerarPdf({ palavras, estabelecimento, usuario, emitidoEm }) {
        const hashHex = await sha256Hex(CodigoDeRecuperacao.canonico(palavras));
        const bytes = gerarPdfCodigoRecuperacao({ estabelecimento, usuario, palavras, hashHex, emitidoEm, versao: APP_VERSION });
        return { hashHex, bytes };
    }
});
const segLer = () => cofre.ler(), segNovo = () => cofre.novo(), segGravar = est => cofre.gravar(est);
const cifrarBackup = (texto, senha) => cifrarBackupDe(texto, senha, APP_VERSION);
const segEsperaMs = est => PoliticaDePin.esperaMs(est, Date.now()), fmtEspera = ms => PoliticaDePin.formatarEspera(ms), validarPinNovo = pin => PoliticaDePin.validarNovo(pin);
const segConferirPin = pin => conferirPin.executar(pin), bioCriar = () => biometria.criar(), bioVerificar = id => biometria.verificar(id), apagarTudoPorEsquecimento = () => esqueciPin.executar();
/* Zerar o fallback em memória das falhas de PIN (o e2e t17 usa `segMem`): zerar os três campos chega ao cofre. */
const segMem = { set ativo(v) { if (v === false)
        cofre.zerarMemoria(); }, set falhas(v) { if (v === 0)
        cofre.zerarMemoria(); }, set ate(v) { if (v === 0)
        cofre.zerarMemoria(); } };
// bio: null = verificando, true/false = o aparelho tem (ou não) biometria
const sessao = new SessaoDeBloqueio({ agoraMs: () => Date.now() });
/* ---------- dados de exemplo (a partir das telas do canvas) ---------- */
function seed__impl() { return dadosDemo.montar(); }
const importacaoPlanilha = new ImportacaoPlanilhaService(dep);
const contatos = new ContatosNavegador(), download = new DownloadNavegador(), instalacao = new InstalacaoPwa({ janela: window }), armazenamento = new ArmazenamentoPersistenteNavegador(), arquivos = { baixar: (...a) => baixar(...a) }, planilhas = new PlanilhasNavegador(), cifraBackup = new CifraBackupWebCrypto({ appVersion: () => APP_VERSION });
const dadosDemo = new DadosDemoPadrao({ estado, ids, relogio, agenda, fechamentos }), demoGancho = { montar: () => seed__impl() };
const casosBase = { estado, uow, repositorio, sessao, bus, relogio };
/* WhatsApp (v0.18.0): o app só abre a conversa ou a folha de compartilhar com o texto pronto; nunca envia nem guarda o texto. */
const mensagensSrv = new MensagensService(dep), abertura = new AberturaWhatsAppNavegador({ janela: window, navegador: navigator });
const mensagens = Object.freeze({ modelos: () => mensagensSrv.modelos(), salvarModelo: new SalvarModeloMensagemUseCase({ ...casosBase, mensagens: mensagensSrv }), excluirModelo: new ExcluirModeloMensagemUseCase({ ...casosBase, mensagens: mensagensSrv }), registrarAbertura: new RegistrarMensagemAbertaUseCase({ ...casosBase, mensagens: mensagensSrv }) });
const exportarBackup = new ExportarBackupUseCase({ estado, relogio }), exportarCopiaAutomatica = new ExportarCopiaAutomaticaUseCase({ repositorio }), registrarBackupExportado = new RegistrarBackupExportadoUseCase({ estado, repositorio, bus, relogio });
const abrirBackup = new AbrirBackupUseCase({ cifra: cifraBackup }), restaurarBackup = new RestaurarBackupUseCase({ ...casosBase, validador });
const apagarTudo = new ApagarTudoUseCase(casosBase), comecarVazioCaso = new ComecarVazioUseCase({ ...casosBase, arquivos }), carregarDemoCaso = new CarregarDemoUseCase({ ...casosBase, demo: demoGancho });
const lerPlanilha = new LerPlanilhaUseCase({ planilhas, sessao }), planejarImportacao = new PlanejarImportacaoPlanilhaUseCase({ importacao: importacaoPlanilha });
const aplicarImportacao = new AplicarImportacaoPlanilhaUseCase({ ...casosBase, importacao: importacaoPlanilha }), baixarModelo = new BaixarModeloPlanilhaUseCase({ planilhas, arquivos, sessao });
const consultasSistema = new ConsultasSistema({ estado, repositorio, cofre, consulta, relogio });
const sessaoUi = new SessaoUiNavegador({ storage: () => globalThis.sessionStorage, janela: window });
registrarServiceWorker(window);
definirContexto({ mensagens, abertura, EH_HOMOLOGACAO, APP_VERSION, SEG_KEY, recuperacao, SEG_REC_KEY, sessaoUi, abrirBackup, addCreditoCliente, agenda, agendamentosNoBloqueio, almocoDoEstudio, apagarTudo, apagarTudoPorEsquecimento, aplicarImportacao, armazenamento, ativarServico, autor, backupAutomatico, backupSenha, baixarModelo, bioCriar, bioVerificar, biometria, biometriaAlternar, bloquear, byId, caixa, carregarDemoCaso, cifraBackup, cifrarBackup, clientes, cofre, comandaItens, comecarVazioCaso, comissaoDoPeriodo, comissaoEstorno, configuracao, conflito, consulta, consultasSistema, contatos, criarAgendamento, definirPin, desligarPin, download, editarAgendamento, emptyDb, equipe, estado, estornadoC, estornar, excluirServico, exportarBackup, exportarCopiaAutomatica, faixasDoDia, fechar, fmtEspera, foraDoHorario, futurosAbertosDoProf, gravarMeta, horasDaGrade, ids, inativarProfissional, iniciosDoDia, instalacao, itensAbertos, janelaDoDia, lerMeta, lerPlanilha, limparSeguranca, load, mudarStatus, nomeDe, pagarComissoes, passoGrade, pctEfetivo, periodoComissao, planejarEstorno, planejarImportacao, reativarProfissional, receberPendente, registrarBackupExportado, relogio, removerBloqueio, removerRegraComissao, restaurarBackup, resumoCaixa, revDe, saldoCliente, saldoEstornavel, saldoProf, salvarBloqueio, salvarHorario, salvarLembreteBackup, salvarOriginal, salvarPeriodoComissao, salvarRegraComissao, salvarServico, seed: seed__impl, segConferirPin, segEsperaMs, segGravar, segLer, segMem, segNovo, servicosDoProf, sessao, temBackupAutomatico, tx, uow, validarBloqueio, validarDb, validarDisponibilidade, validarPinNovo });
// Gancho dos testes e2e (ZA-SEC-03 e ZA-SEC-09): se a página definiu `__zionAntesDoBoot` (só o harness em testes/ faz isso), o boot espera por ele.
// Só é honrado em localhost/127.0.0.1 e é lido uma única vez; em produção a função não existe e o boot é imediato. O produto não importa nem conhece a ponte de testes.
const ambienteLocal = ['localhost', '127.0.0.1'].includes(globalThis.location?.hostname);
const antesDoBoot = ambienteLocal ? globalThis.__zionAntesDoBoot : undefined;
if (typeof antesDoBoot === 'function')
    Promise.resolve().then(antesDoBoot).catch((er) => console.error(er)).then(boot);
else
    boot();
