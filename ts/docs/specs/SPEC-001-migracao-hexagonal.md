---
tipo: tech-spec
data: 2026-12-03
autor: Paulo (Tech Lead)
status: Aprovada (ADR-002 aceito em 03/12/2026; em implementação pelo João)
projeto: ZION Agenda (04. STK-CRM-ZION-AGENDA/zion-agenda)
arquitetura: Hexagonal (ADR-002)
stack: HTML + CSS + JavaScript ES2022 em ES modules nativos, sem build e sem dependência; testes e2e Python/CDP; unitários node --test (Node 20+)
versao_alvo: 0.13.0   # renumerada de 0.9.0: o Gemini publicou 0.10.0 a 0.12.1 durante a execução (decisão do coordenador, 03/12/2026)
responsaveis: João (implementa), Thiago (valida por etapa), Pedro (revisa etapa 8 e a ponte), Cristovon (auditoria antes de publicar)
---

# SPEC-001: Migração do `app.js` para `src/` em arquitetura hexagonal

> Leia antes o [ADR-002](../adr/ADR-002-arquitetura-hexagonal-es-modules.md). Esta spec diz **onde vai cada pedaço**, **em que ordem** e **como saber que a etapa terminou**. A regra de ouro: **nenhum texto, nenhuma regra e nenhum byte do formato de dados muda.** Se durante a migração aparecer um bug, ele é anotado e corrigido **depois**, em outra versão, para não misturar refatoração com correção.

## 1. Objetivo e escopo

**Objetivo:** reorganizar o código do app em camadas (domínio, aplicação, infraestrutura, UI) com `src/program.js` como ponto de entrada, mantendo o comportamento idêntico ao da 0.8.0, e criar a suíte unitária do domínio.

**Dentro:** tudo o que está em `app.js`; `index.html` (só a tag `<script>`); `sw.js` (só o `SHELL` e a `VERSION`); `tools/verifica-versao.mjs`; `tools/verifica-camadas.mjs` (novo); `package.json` (novo); `testes/unit/` (novo); ajustes de caminho em `testes/lib.py`, `t8`, `t12`, `t15`, `rodar.sh`; README, CHANGELOG, MANUAL (só o trecho de `file://`), `docs/arquitetura/`.

**Fora:** ver seção 10.

---

## 2. Estrutura final de `src/`

```
index.html                          <script type="module" src="src/program.js"></script>
sw.js                               raiz; SHELL literal com todos os arquivos abaixo
package.json                        {"private": true, "type": "module", "scripts": {"test:unit": "node --test testes/unit/"}}
src/
  program.js                        composition root; APP_VERSION; boot
  compat/
    globais-legado.js               ponte para os testes e2e (seção 6)
  domain/
    compartilhado/
      erros.js                      ErroDeDominio (msg, {campo}), DadosInvalidos, ErroNaoImplementado
      dinheiro.js                   Dinheiro: paraCentavos, deCentavos, somarCentavos, rateio, rateioAcumulado, interpretar; LIMITE_DINHEIRO, LIMITE_PRECO, MSG_LIMITE
      data-iso.js                   DataISO: ehValida, limpar, somarDias, paraDate, deDate, diaDaSemana, DATE_RE
      hora.js                       Hora: formatar (hhmm), paraMinutos (toMin), HORA_RE
      telefone.js                   Telefone: TEL_RE, mascarar (maskTel), normalizarImportado, digitos
      percentual.js                 Percentual: ehValido (V.pct), interpretar (parsePct)
      texto.js                      normalizarTexto (normTxt), normalizarCabecalho (normCab), iniciais (initials)
      relogio.js                    class Relogio (abstrata): hoje(), agoraMin(), agoraHHMM(), agoraIso(), agoraMs()
      gerador-id.js                 class GeradorDeId (abstrata): novo()
    catalogos.js                    STATUS_NOMES, STATUS_MANUAIS, FORMAS (nome, sub), formaValida, PERIODOS_COMISSAO, PASSOS_GRADE, LEMBRETE_OPCOES, LEMBRETE_PADRAO, NOME_DIA, DIAS_ORDEM, MOTIVO_BLOQUEIO_PADRAO
    estado/
      estado-inicial.js             SCHEMA, estadoVazio (emptyDb), horarioPadrao, segurancaPadrao
      validadores.js                V, ID_RE, COR_RE, CHAVES_PROIBIDAS, temChaveProibida
      esquema-v5.js                 ESQUEMA, ESQUEMA_ESTORNO, ESQUEMA_COM_ESTORNO, COLECOES_OBRIGATORIAS, DIN, DIN_POS
      migracoes.js                  MIGRACOES, migrar
      validador-estado.js           class ValidadorDeEstado: validar (validarDb), limparItem, limparEstornos, limparHorario, limparSeguranca
      consulta-estado.js            class ConsultaEstado: porId (byId), nomeDoCliente (nomeDe), autor
    agenda/
      horario-funcionamento.js      class HorarioFuncionamento (VO sobre config.horario): faixasDoDia, foraDoHorario, janelaDoDia, iniciosDoDia, horasDaGrade, almocoDoEstudio, passo, validarEdicao (núcleo de salvarHorario)
      disponibilidade.js            validarDisponibilidade, folgaFixa, almocoFixo
      agendamento.js                class Agendamento (envolve o registro): estaAberto, estaFechado, estaCancelado, fim, sobrepoe
      politica-de-conflito.js       class PoliticaDeConflito: verificar (conflito)
      agenda.service.js             class AgendaService: criarAgendamento, editarAgendamento, mudarStatus, excluirItem, validarBloqueio, salvarBloqueio, removerBloqueio, agendamentosNoBloqueio, contarFuturosForaDoHorario
    clientes/
      clientes.service.js           class ClientesService: validarCadastro, cadastrar, editar, saldo (saldoCliente), adicionarCredito (addCreditoCliente), buscar
    equipe/
      equipe.service.js             class EquipeService: salvarProfissional, vincularServicos, servicosDoProf, profsAgenda, inativar, reativar, futurosAbertos
    servicos/
      servicos.service.js           class ServicosService: validar, salvar, excluir, ativar, foiUsado
    comanda/
      comanda.js                    class Comanda: itens (comandaItens), abertos (itensAbertos), totalAberto
      calculo-comissao.js           class CalculoDeComissao: distribuir (laço BigInt de fechar), rateio2
      fechamento.service.js         class FechamentoService: fechar, registrarPagamento, receberPendente, proximoNumero
      estorno.service.js            class EstornoService: estornadoC, saldoEstornavel, referencia, comissaoEstorno, planejar, estornar
    comissoes/
      comissoes.service.js          class ComissoesService: pctEfetivo, saldo (saldoProf), pagar, salvarRegra, removerRegra, periodo, comissaoDoPeriodo
    caixa/
      caixa.service.js              class CaixaService: resumo (resumoCaixa), lancarMovimento, definirValorInicial
    configuracao/
      configuracao.service.js       class ConfiguracaoService: salvarIdentificacao, salvarHorario, salvarPeriodo, salvarLembrete
      lembrete-backup.js            class LembreteDeBackup: estaVencido (núcleo puro de lembreteBackup)
    seguranca/
      politica-pin.js               class PoliticaDePin: validarNovo, esperaMs, registrarFalha; PIN_FRACO, TENTATIVAS_LIVRES, ESPERAS_S, MINUTOS_OPCOES, MINUTOS_PADRAO
      politica-senha-backup.js      validarSenhaBackup, SENHA_BACKUP_MIN
    importacao/
      celulas.js                    parseBoolPlanilha, parseFolgasPlanilha, indiceColuna (colIdx), DIA_MAPA
      importacao-planilha.service.js class ImportacaoPlanilhaService: planejar, aplicar (só a mutação)
  application/
    ports/
      repositorio-estado.port.js    carregar, gravar, guardarCopiaAutomatica, temCopiaAutomatica, lerCopiaAutomatica, lerMeta, gravarMeta, apagarTudoDoApp
      cofre-bloqueio.port.js        ler, gravar (estado do PIN, chave .seg)
      cripto.port.js                aleatorio, derivarBits, derivarChaveAes, cifrarAesGcm, decifrarAesGcm, sha256, iguais, base64
      biometria.port.js             verificarDisponibilidade, criar, verificar
      arquivos.port.js              baixar, lerTexto, lerBytes
      armazenamento-persistente.port.js  estaProtegido, pedirProtecao
      instalacao.port.js            podeInstalar, instalar, jaInstalado
    eventos/
      evento-de-dominio.js          class EventoDeDominio
      nomes-eventos.js              EVENTOS (congelado)
      event-bus.js                  class EventBus
    estado/
      estado-da-aplicacao.js        class EstadoDaAplicacao: db, locked, saveFailed, conflitoAba, revCarregada, oldPendente, lembreteAdiado
      unidade-de-trabalho.js        class UnidadeDeTrabalho: executar (tx), salvar (save), carregar (load), recarregarDeOutraAba
    use-cases/
      agenda/          agendar-atendimento, editar-agendamento, mudar-status, excluir-item-comanda, salvar-bloqueio, remover-bloqueio
      comanda/         fechar-comanda, receber-pendente, planejar-estorno, estornar-fechamento
      clientes/        salvar-cliente, adicionar-credito
      equipe/          salvar-profissional, inativar-profissional, reativar-profissional
      servicos/        salvar-servico, ativar-servico, excluir-servico
      comissoes/       pagar-comissoes, salvar-regra-comissao, remover-regra-comissao
      caixa/           lancar-movimento, definir-caixa-inicial
      configuracao/    salvar-identificacao, salvar-horario, salvar-periodo, salvar-lembrete
      backup/          exportar-backup, exportar-copia-automatica, restaurar-backup, apagar-tudo, comecar-vazio, carregar-demo
      importacao/      planejar-importacao-planilha, aplicar-importacao-planilha
      seguranca/       ativar-pin, trocar-pin, desligar-pin, conferir-pin, alternar-biometria, desbloquear-por-biometria, alternar-backup-senha, esqueci-pin, sessao-de-bloqueio
                       (arquivos *.use-case.js, uma classe cada)
    consultas/
      consultas-agenda.js           agenda do dia, comandas do dia, horas do dia (leitura para as telas)
      consultas-cadastros.js        lista e ficha de cliente, equipe, ficha do profissional, serviços por categoria
      consultas-financeiro.js       caixa do dia, período de comissão
  infrastructure/
    persistencia/
      local-storage-repositorio-estado.adapter.js   KEY, OLD_KEY, BAK_KEY, META_KEY, RESCUE_PREFIX; leitura, revisão, gravação, resgate, cópia automática, meta
      sincronizacao-abas.adapter.js                  evento 'storage' da chave de dados e da .seg -> EventBus
    seguranca/
      local-storage-cofre-bloqueio.adapter.js        SEG_KEY, segLer, segGravar, segNovo, segMem
      webcrypto.adapter.js                           extends CriptoPort
      backup-cifrado.js                              ErroBackup, BACKUP_*, cifrarBackup, envelopeDe, validarEnvelope, decifrarBackup
      webauthn-biometria.adapter.js                  extends BiometriaPort
    planilhas/
      csv.js  zip.js  xlsx.js  neutralizacao.js  modelos-planilha.js  leitor-planilha.adapter.js
    navegador/
      relogio-sistema.adapter.js    extends Relogio
      gerador-id-cripto.adapter.js  extends GeradorDeId (uid)
      download.adapter.js           extends ArquivosPort (baixar)
      armazenamento-persistente.adapter.js
      instalacao-pwa.adapter.js     beforeinstallprompt, appinstalled
      service-worker.registro.js
    demo/
      dados-demo.js                 seed (usa os serviços de domínio, como hoje)
  ui/
    shell/
      dom.js                        $, isWide, isMobile, hourPx
      icones.js                     ICON (inclusive eye, eyeOff, fingerprint)
      html.js                       esc, hex, attrSel
      formatadores.js               brl, dayLabel, dayText, formaNome, minutosNome, lembreteNome, moedaCampo, STATUS_CORES
      componentes.js                avatar, pill, campoSenhaHTML, seloEstorno, tagsFech, listaEstornos, acoesFech
      estado-da-tela.js             class EstadoDaTela: route, filtroProfs, detailSel, caixaFiltro, fechForm, hzEdit, lastRouteKey, lastAgendaKey, persistente, menuOrigem
      toast.js  alertas.js  barra.js (setBar, renderChrome)  menu.js  foco.js (focusKey, restoreFocus)
      router.js                     parseHash, registro de VIEWS
      renderer.js                   render, renderSafe, renderDetail, openComanda, goDay
      tela-bloqueio.js              segBloquear, segLiberar, segMostrarBloqueio, segAtualizarEspera
    views/
      agenda.view.js  comandas.view.js  comanda.view.js  fechamento.view.js  caixa.view.js  clientes.view.js
      cliente.view.js  config.view.js  equipe.view.js  profissional.view.js  servicos.view.js  recuperacao.view.js
    dialogs/
      dialog-host.js                openDlg, closeDlg, limparDlg, dlgErr, mostrarAviso, limparAviso
      agendamento.dialog.js  bloqueio.dialog.js  horario.dialog.js  config.dialog.js  cliente.dialog.js
      profissional.dialog.js  combo-multiselecao.js  servico.dialog.js  comissao.dialog.js  caixa.dialog.js
      estorno.dialog.js  seguranca.dialog.js  backup.dialog.js  planilha.dialog.js  sobre.dialog.js
    controllers/
      acoes.controller.js           delegação de 'click' (data-act)
      formularios.controller.js     delegação de 'submit' (data-form) — só lê o formulário e chama caso de uso
      campos.controller.js          'input' e 'change' (data-act-input, data-act-change, data-hz)
      teclado.controller.js         Escape, radiogroup de formas
      seguranca.controller.js       SEG_FORMS, atividade, visibilidade, pageshow
      arquivos.controller.js        #fileIn e #planIn
testes/
  unit/
    duplas/  repositorio-em-memoria.js  relogio-fixo.js  ids-sequenciais.js  cofre-em-memoria.js
    domain/  ...  application/  ...  infrastructure/ (csv, zip, xlsx, backup-cifrado com WebCrypto do Node)
tools/
  verifica-versao.mjs   (ajustado)
  verifica-camadas.mjs  (novo)
```

Regras da árvore: uma classe pública por arquivo; nenhum arquivo passa de ~400 linhas (as views maiores, `agenda.view.js` e `estorno.dialog.js`, podem ser divididas em funções internas); a árvore final pode mudar nomes de arquivo, mas **não** a camada de cada coisa. Se mudar, o João atualiza `docs/arquitetura/02-arquitetura.md`.

---

## 3. Mapa: de onde sai cada bloco do `app.js` (v0.8.0)

Linhas da 0.8.0 (`git show bcde93b:app.js`). "Igual" = mover sem mudar a lógica, só trocar o acesso a `db`/`today()`/`uid()` pelo que for injetado.

### 3.1 Utilitários (1-100)

| Linhas | O que | Destino |
|---|---|---|
| 8 | `$` | `ui/shell/dom.js` |
| 9, 23-26 | `pad`, `hhmm`, `toMin`, `nowMin`, `nowHHMM` | `domain/compartilhado/hora.js` (`pad`, `hhmm`, `toMin`); `nowMin`/`nowHHMM` saem para `Relogio.agoraMin()`/`agoraHHMM()` |
| 10 | `esc` | `ui/shell/html.js` |
| 11 | `brl` | `ui/shell/formatadores.js` (o domínio usa `brl` em **mensagens** de erro do estorno, linhas 1126 e 1140: copiar uma versão idêntica para `domain/compartilhado/dinheiro.js` como `Dinheiro.formatar`, e `formatadores.brl` reexporta essa mesma função; uma implementação só) |
| 13-15 | `toC`, `fromC`, `somaC` | `domain/compartilhado/dinheiro.js` |
| 16-22, 29 | `iso`, `today`, `DATE_RE`, `isDate`, `cleanDate`, `addDays`, `dateObj` | `domain/compartilhado/data-iso.js` (`today` vira `Relogio.hoje()`; `cleanDate(s)` recebe o `hoje`) |
| 21 | `hex` | `ui/shell/html.js` |
| 27-28, 30-38 | `MES`, `DIA`, `dayLabel`, `dayText` | `ui/shell/formatadores.js` (dependem de "hoje": recebem o relógio) |
| 39 | `initials` | `domain/compartilhado/texto.js` |
| 40-47 | `uid` | `infrastructure/navegador/gerador-id-cripto.adapter.js` (`novo()`), mesmo algoritmo (SEC-09) |
| 48-55 | `TEL_RE`, `maskTel` | `domain/compartilhado/telefone.js` |
| 56-57 | `formaValida`, `formaNome` | `formaValida` em `domain/catalogos.js`; `formaNome` (usa `esc`) em `ui/shell/formatadores.js` |
| 61-73 | `LIMITE_DINHEIRO`, `MSG_LIMITE`, `parseMoney` | `domain/compartilhado/dinheiro.js` (`Dinheiro.interpretar`) |
| 74-99, 715-717 | `ICON` (+ `eye`, `eyeOff`, `fingerprint`) | `ui/shell/icones.js` |

### 3.2 Constantes, esquema, validação e migração (101-311)

| Linhas | O que | Destino |
|---|---|---|
| 102-111 | `STATUS` | **dividir:** nomes em `domain/catalogos.js` (`STATUS_NOMES`); cores (`var(--status-*)`) em `ui/shell/formatadores.js` (`STATUS_CORES`). A ponte remonta `STATUS` igual ao de hoje |
| 112-119 | `STATUS_MANUAIS`, `FORMAS` | `domain/catalogos.js` (`FORMAS` inteiro, com `sub`, porque o validador usa as chaves e a tela usa `sub`; é dado, não DOM) |
| 122-128 | `APP_VERSION`, `SCHEMA`, `KEY`, `OLD_KEY`, `BAK_KEY`, `META_KEY`, `RESCUE_PREFIX` | `APP_VERSION` em `src/program.js`; `SCHEMA` em `domain/estado/estado-inicial.js`; chaves em `infrastructure/persistencia/local-storage-repositorio-estado.adapter.js` |
| 129-136 | `db`, `revCarregada`, `conflitoAba`, `MSG_OUTRA_ABA`, `locked`, `saveFailed`, `oldPendente`, `lembreteAdiado` | `application/estado/estado-da-aplicacao.js` (`MSG_OUTRA_ABA` em `unidade-de-trabalho.js`) |
| 138-149 | `LEMBRETE_*`, `PASSOS_GRADE`, `PERIODOS_COMISSAO`, `horarioPadrao`, `emptyDb` | catálogos e `domain/estado/estado-inicial.js` |
| 152-199 | `DadosInvalidos`, `ID_RE`, `HORA_RE`, `COR_RE`, `CHAVES_PROIBIDAS`, `V`, `DIN`, `DIN_POS`, `ESQUEMA*`, `COLECOES_OBRIGATORIAS`, `invalido` | `domain/compartilhado/erros.js`, `domain/estado/validadores.js`, `domain/estado/esquema-v5.js` (**ordem dos campos do `ESQUEMA` intocada**: ela define a ordem dos campos no backup) |
| 201-227 | `temChaveProibida`, `limparItem`, `limparEstornos` | `domain/estado/validadores.js` e `validador-estado.js` |
| 229-248, 262-269 | `MIGRACOES`, `migrar` | `domain/estado/migracoes.js` (igual) |
| 250-261 | `limparHorario` | `domain/estado/validador-estado.js` (o `HorarioFuncionamento` reutiliza) |
| 271-311 | `validarDb` | `ValidadorDeEstado.validar` (igual; recebe `segurancaPadrao`/`limparSeguranca` por import do domínio) |
| 473-477 | `segurancaPadrao`, `limparSeguranca` | `domain/estado/estado-inicial.js` e `validador-estado.js` |

### 3.3 Persistência (313-394)

| Linhas | O que | Destino |
|---|---|---|
| 314-315 | `lerMeta`, `gravarMeta` | adaptador localStorage (`lerMeta`, `gravarMeta`) |
| 316-323 | `guardarResgate` | adaptador localStorage (privado) |
| 325 | `revDe` | adaptador localStorage (exportado para a ponte) |
| 326-330 | `bloquear` | `UnidadeDeTrabalho` (estado `locked`) + adaptador (resgate) |
| 331-334 | `backupAutomatico`, `temBackupAutomatico` | adaptador (`guardarCopiaAutomatica`, `temCopiaAutomatica`) |
| 336-356 | `load` | `UnidadeDeTrabalho.carregar()` usando `RepositorioEstadoPort.carregar()` e `ValidadorDeEstado`. A ordem das gravações (cópia antes de migrar; chave antiga só removida depois do primeiro `save` bom) é **a mesma** |
| 359-366 | `gravarBase` | adaptador (`gravar` devolve `'ok'`/`'conflito-aba'`; exceção = falha) |
| 367-371 | `recarregarDeOutraAba` | `UnidadeDeTrabalho.recarregarDeOutraAba()`, que emite `estado.alterado-em-outra-aba`; a UI escuta e faz `renderSafe()` (some o `typeof renderSafe`) |
| 372-382 | `save` | `UnidadeDeTrabalho.salvar()`: troca `renderAlertas()`/`toast()` por eventos `estado.gravado`, `estado.gravacao-falhou`, `estado.alterado-em-outra-aba` |
| 384-392 | `tx` | `UnidadeDeTrabalho.executar(fn)` (igual, inclusive o `falhaGravacao` e a mensagem) |
| 393-394 | `byId`, `autor` | `domain/estado/consulta-estado.js` |

### 3.4 Domínio da agenda e configuração (396-457, 821-987)

| Linhas | O que | Destino |
|---|---|---|
| 397-399 | `NOME_DIA`, `MOTIVO_BLOQUEIO_PADRAO`, `nomeDe` | catálogos; `ConsultaEstado.nomeDoCliente` |
| 402-426 | `passoGrade`, `faixasDoDia`, `fmtFaixas`, `foraDoHorario`, `janelaDoDia`, `iniciosDoDia` | `HorarioFuncionamento` (a janela recebe os agendamentos e bloqueios do dia como argumento) |
| 427-449 | `salvarHorario` | validação em `HorarioFuncionamento.validarEdicao`; gravação em `ConfiguracaoService.salvarHorario` |
| 450-457 | `salvarPeriodoComissao`, `salvarLembreteBackup` | `ConfiguracaoService` |
| 822-837 | `validarDisponibilidade`, `folgaFixa`, `almocoFixo` | `domain/agenda/disponibilidade.js` (recebe o passo) |
| 840-854 | `servicosDoProf`, `resumoServicos`, `vincularServicos` | `EquipeService.servicosDoProf`/`vincularServicos`; `resumoServicos` (HTML) em `ui/shell/componentes.js` |
| 856-866 | `horasDaGrade`, `almocoDoEstudio` | `HorarioFuncionamento` |
| 869-882 | `conflito` | `PoliticaDeConflito.verificar` (mesma ordem de checagem e mesmas mensagens) |
| 883-905 | `criarAgendamento` | `AgendaService.criarAgendamento` |
| 906 | `LIMITE_PRECO` | `domain/compartilhado/dinheiro.js` |
| 909-946 | `editarAgendamento` | `AgendaService.editarAgendamento` (usa `Agendamento` para `estaFechado`, `estaCancelado`) |
| 948-960 | `mudarStatus` | `AgendaService.mudarStatus` |
| 963-987 | `validarBloqueio`, `agendamentosNoBloqueio`, `salvarBloqueio`, `removerBloqueio` | `AgendaService` |
| 2383 (click `del-ag`) | excluir item da comanda (regra no controlador) | **`AgendaService.excluirItem(id)`** (mesmas mensagens: "Agendamento não encontrado." e "Item fechado não pode ser excluído.") |
| 2606 (submit `horario`) | contagem de futuros fora do novo horário | `AgendaService.contarFuturosForaDoHorario()` |

### 3.5 Comanda, fechamento, estorno, comissões, caixa (989-1239)

| Linhas | O que | Destino |
|---|---|---|
| 990-991 | `comandaItens`, `itensAbertos` | `domain/comanda/comanda.js` |
| 992 | `saldoCliente` | `ClientesService.saldo` |
| 993 | `saldoProf` | `ComissoesService.saldo` |
| 994 | `proxNumero` | `FechamentoService.proximoNumero` (incrementa `db.seq`, 6 dígitos) |
| 997 | `pctEfetivo` | `ComissoesService.pctEfetivo` |
| 998-1037 | `fechar` | `FechamentoService.fechar`; o laço de comissão (1025-1033) vai **igual** para `CalculoDeComissao.distribuir(itens, subC, descC, gorjC, pctPorItem)` que devolve `[{profId, servicoNome, centavos}]` |
| 1039 | `rateio2` | `CalculoDeComissao` (exportado) |
| 1040-1047 | `registrarPagamento` | `FechamentoService` |
| 1048-1056 | `receberPendente` | `FechamentoService` |
| 1057-1070 | `addCreditoCliente` | `ClientesService.adicionarCredito` |
| 1073-1090 | `pagarComissoes` | `ComissoesService.pagar` |
| 1092-1096 | `estornadoC`, `saldoEstornavel`, `refEstorno`, `rateio` | `EstornoService` (`rateio` em `domain/compartilhado/dinheiro.js`) |
| 1101-1157 | `comissaoEstorno`, `planejarEstorno`, `estornar` | `EstornoService` (igual; `planejar` continua sem gravar) |
| 1160-1171 | `futurosAbertosDoProf`, `inativarProfissional`, `reativarProfissional` | `EquipeService` |
| 1174-1203 | `servicoUsado`, `validarServico`, `salvarServico`, `excluirServico`, `ativarServico` | `ServicosService` |
| 1207-1219 | `salvarRegraComissao`, `removerRegraComissao` | `ComissoesService` |
| 1222-1229 | `periodoComissao`, `comissaoDoPeriodo` | `ComissoesService` (`periodo` vira `PeriodoComissao` se o João preferir VO; mesma saída `{ini, fim}`) |
| 1230-1239 | `resumoCaixa` | `CaixaService.resumo` |
| 2674-2682 (submit `mov`) | validar e lançar movimento manual | **`CaixaService.lancarMovimento({data, tipo, titulo, valor, forma})`** (mesmas mensagens e mesmo `cat`/`desc`) |
| 2683-2688 (submit `inicial`) | valor inicial do caixa | **`CaixaService.definirValorInicial(data, valor)`** |

### 3.6 Cadastros e identificação levados do controlador para o domínio

| Linhas | O que | Destino |
|---|---|---|
| 2549-2556, 2563 | cliente novo no agendamento (nome 3-120, celular, duplicidade) | `ClientesService.validarCadastro` + `cadastrar`; o caso de uso `AgendarAtendimentoUseCase` cadastra e agenda **na mesma unidade de trabalho** (B-07) |
| 2633-2645 | cadastro e edição de cliente | `ClientesService.validarCadastro({nome, tel, obs}, idAtual)` + `cadastrar`/`editar` |
| 2647-2667 | profissional (nome, comissão, almoço, folga, serviços, aviso sem serviço) | `EquipeService.salvarProfissional(dados, id)`; o aviso "sem serviços" continua na UI (é confirmação de tela), a regra "ainda assim salva" fica no serviço |
| 2708-2712 | identificação (estabelecimento >= 2, corta em 60) | `ConfiguracaoService.salvarIdentificacao` |
| 1815-1823 | `apagarTudoDoAparelho` | `ApagarTudoUseCase` (a parte de estado da tela, `filtroProfs`/`detailSel`, fica no controlador, escutando `estado.substituido`) |

### 3.7 Segurança (459-820, 3303-3437)

| Linhas | O que | Destino |
|---|---|---|
| 478-488 | `SEG_KEY`, `SEG_PIN_ITER`, `BACKUP_ITER*`, `BACKUP_FORMATO`, `MINUTOS_*`, `TENTATIVAS_LIVRES`, `ESPERAS_S`, `SENHA_BACKUP_MIN`, `SEGURANCA`, flags, `segMem` | constantes de política no domínio (`politica-pin.js`, `politica-senha-backup.js`); `SEG_KEY`/`segMem` no adaptador do cofre; `SEGURANCA.disponivel`/`bio` no adaptador WebCrypto/WebAuthn, exposto por uma consulta; flags (`bloqueado`, `ultimaAtividade`, `pinEmConferencia`, `pinDerivando`, `bioEmCurso`) em `SessaoDeBloqueioUseCase` |
| 491-500 | `enc`, `dec`, `b64e`, `b64d`, `b64url`, `aleatorio`, `iguais`, `normSenha`, `baseKdf`, `derivarBits`, `derivarChaveAes` | `infrastructure/seguranca/webcrypto.adapter.js` |
| 503-535 | `ErroBackup`, `aadBackup`, `cifrarBackup`, `envelopeDe`, `validarEnvelope`, `decifrarBackup` | `infrastructure/seguranca/backup-cifrado.js` (o `app: APP_VERSION` do cabeçalho vem injetado) |
| 536-542 | `validarSenhaBackup` | `domain/seguranca/politica-senha-backup.js` |
| 545-569 | `segLer`, `segNovo`, `segGravar`, `segurancaAtiva`, `senhaBackupLigada`, `segEsperaMs`, `fmtEspera` | adaptador do cofre (`segLer`/`segGravar`/`segNovo`); `segEsperaMs` em `PoliticaDePin.esperaMs(est, agoraMs)`; `fmtEspera` em `ui/shell/formatadores.js` |
| 570-575 | `PIN_FRACO`, `validarPinNovo` | `PoliticaDePin` |
| 577-597 | `segConferirPin` | `ConferirPinUseCase` (a ordem "grava a falha **antes** de derivar" é obrigatória, RN-42) |
| 600-621 | `lerBiometria`, `bioCriar`, `bioVerificar` | `webauthn-biometria.adapter.js` (verificação de RP, origem, `crossOrigin`, challenge e flags idêntica, SEC-05) |
| 624-712 | tela de bloqueio, `segChecar`, `segurancaAoAbrir`, `apagarTudoPorEsquecimento` | `ui/shell/tela-bloqueio.js` + `SessaoDeBloqueioUseCase` (`checar`, `aoAbrir`) + `EsqueciPinUseCase` (apaga as chaves pelo `RepositorioEstadoPort.apagarTudoDoApp()`) |
| 719-819 | `campoSenhaHTML`, `blocoBloqueioHTML`, diálogos de PIN e senha, `textoDoBackup`, `entregarBackup`, `serializarBackup` | HTML em `ui/dialogs/seguranca.dialog.js` e `ui/shell/componentes.js`; `serializarBackup` em `ExportarBackupUseCase`; `entregarBackup`/`textoDoBackup` em `ui/dialogs/backup.dialog.js` (dependem do diálogo de senha) chamando os casos de uso |
| 3304-3401 | atividade, visibilidade, `pageshow`, `storage` da `.seg`, teclado, `alternarSenha`, `gravarPinNovo`, `SEG_FORMS`, submit de segurança | `ui/controllers/seguranca.controller.js` + casos de uso `AtivarPin`, `TrocarPin`, `DesligarPin`, `AlternarBackupSenha`, `EsqueciPin` |
| 3402-3411 | `close` do diálogo (cancela exportar/importar) | `ui/dialogs/dialog-host.js` |
| 3412-3437 | `segBioAlternar`, `segBackupSenhaAlternar` | `AlternarBiometriaUseCase`, `AlternarBackupSenhaUseCase` + controlador |

> **Etapa 8 tem revisão obrigatória do Pedro** (RN-41 a RN-46, SEC-01 a SEC-10). Nada de "melhorar" a cripto nesta refatoração.

### 3.8 Tela (1308-2336)

| Linhas | O que | Destino |
|---|---|---|
| 1309-1324 | `avatar`, `pill`, `toast`, `isWide`, `isMobile`, `hourPx`, `setBar`, `profsAgenda` | `componentes.js`, `toast.js`, `dom.js`, `barra.js`; `profsAgenda` em `EquipeService` |
| 1327-1421 | `route`, `filtroProfs`, `detailSel`, `parseHash`, `VIEWS`, `renderChrome`, `recuperacaoHTML`, foco, `render`, `renderSafe`, `renderDetail`, `openComanda` | `estado-da-tela.js`, `router.js`, `barra.js`, `views/recuperacao.view.js`, `foco.js`, `renderer.js` |
| 1425-1485 | `trechosFechados`, `VIEWS.agenda`, `scrollAgenda` | `views/agenda.view.js` (o cálculo de trechos usa `HorarioFuncionamento`) |
| 1488-1511 | `VIEWS.comandas` | `views/comandas.view.js` |
| 1514-1553 | `estornoRotulo`, `seloEstorno`, `tagsFech`, `listaEstornos`, `comandaHTML`, `VIEWS.comanda` | `componentes.js` + `views/comanda.view.js` |
| 1556-1607 | `fechForm`, `VIEWS.fechamento`, `escolherForma`, teclado do radiogroup, `recalcFech` | `views/fechamento.view.js` + `teclado.controller.js` |
| 1610-1635 | `caixaFiltro`, `VIEWS.caixa` | `views/caixa.view.js` |
| 1638-1695 | `VIEWS.clientes`, `listaClientes`, `VIEWS.cliente`, `acoesFech` | `views/clientes.view.js`, `views/cliente.view.js` (a busca por nome/telefone vai para `ClientesService.buscar`) |
| 1700-1798 | `NOVIDADES`, `INSTRUCOES_INSTALAR`, `jaInstalado`, `persistente`, `lerPersistencia`, `pedirPersistencia`, `dataBackupTexto`, seções, `VIEWS.config` | `views/config.view.js` + adaptadores `armazenamento-persistente` e `instalacao-pwa` |
| 1799-1814 | `dlgNovidades`, `dlgLicencaFonte`, `dlgApagarTudo` | `dialogs/sobre.dialog.js`, `dialogs/backup.dialog.js` |
| 1826-1873 | `VIEWS.equipe`, `VIEWS.profissional`, `VIEWS.servicos` | `views/` |
| 1876-1902 | `dlg`, `dlgOrigem`, `openDlg`, `limparDlg`, `closeDlg`, `falha`, `dlgErr` | `dialogs/dialog-host.js` (`falha` vira `new ErroDeDominio(msg, {campo})`; a ponte mantém `falha`) |
| 1905-1917 | `optionsHoras`, `inicioPadrao` | `dialogs/agendamento.dialog.js` |
| 1919-1955 | `dlgAgendamento`, `optionsServ`, `moedaCampo`, `dlgEditarAgendamento` | `dialogs/agendamento.dialog.js` |
| 1957-1994 | `opcoesBloqueio`, `dlgBloqueio`, `mostrarAviso`, `limparAviso`, `listaAgs` | `dialogs/bloqueio.dialog.js` + `dialog-host.js` |
| 1996-2019 | `hzEdit`, `DIAS_ORDEM`, `hzHora`, `hzCampo`, `hzCorpo`, `hzRender`, `dlgHorario` | `dialogs/horario.dialog.js` |
| 2020-2047 | `dlgPeriodoComissao`, `dlgConfig`, `dlgStatus`, `dlgCliente` | `config.dialog.js`, `agendamento.dialog.js`, `cliente.dialog.js` |
| 2048-2174 | `optionsAlmoco`, `textoResumoCombo`, `camposServicosProf`, `camposProfsServ`, `dlgProf`, `comboToggle/Filtrar/Contar` e aliases, `dlgServ` | `profissional.dialog.js`, `combo-multiselecao.js`, `servico.dialog.js` |
| 2176-2210 | `parsePct`, `dlgRegra`, `pcCalc`, `dlgPagarComissao` | `parsePct` em `domain/compartilhado/percentual.js`; o resto em `comissao.dialog.js` |
| 2212-2236 | `dlgInativar`, `dlgMov`, `dlgValor` | `profissional.dialog.js`, `caixa.dialog.js` |
| 2237-2336 | `EST_FORMA_SUB`, `estAjudaForma`, `estCalc`, `estComSugestao`, `estComAvisos`, `estPasso`, `dlgEstorno` | `dialogs/estorno.dialog.js` (usa `PlanejarEstornoUseCase`) |
| 2338 | `act` | `ui/controllers/acoes.controller.js` (passa a receber o caso de uso, mesmo tratamento de erro) |
| 2340-2355 | menu, `goDay` | `menu.js`, `renderer.js` |
| 2357-2468 | `SEG_LOCK_ACTS`, `click` delegado | `acoes.controller.js`: um **mapa** `{acao: handler}` no lugar do `switch` (OCP: ação nova = entrada nova) |
| 2469-2536 | Escape, `cancel`, `input`, `change` | `teclado.controller.js`, `campos.controller.js` |
| 2537-2719 | `submit` delegado | `formularios.controller.js`: mapa `{form: handler}`; cada handler **só** lê o `FormData`, pede confirmações de tela (`confirm`) e chama **um** caso de uso; a navegação e o `toast` de sucesso continuam iguais |

### 3.9 Backup, planilhas, PWA e boot (2722-3483)

| Linhas | O que | Destino |
|---|---|---|
| 2723-2727 | `baixar` | `infrastructure/navegador/download.adapter.js` |
| 2730-2747 | limites `PLAN_*`, `PALETA_PROF`, `FORMULA_RE`, `neutralizarCelula`, `desneutralizarCelula`, `normCab`, `normTxt`, `escXml` | limites e paleta em `domain/importacao/importacao-planilha.service.js`; neutralização e `escXml` em `infrastructure/planilhas/neutralizacao.js`; `normCab`/`normTxt` em `domain/compartilhado/texto.js` |
| 2750-2785 | `gerarCsv`, `lerCsv` | `infrastructure/planilhas/csv.js` |
| 2787-2864 | CRC32, `gerarZip`, `inflarRaw`, `lerZip` | `infrastructure/planilhas/zip.js` (limites anti zip-bomb iguais) |
| 2866-2944 | `colLetra`, `colIndice`, `gerarXlsx`, `xmlDoc`, `lerXlsx` | `infrastructure/planilhas/xlsx.js` (`DOMParser` é API de navegador: fica na infraestrutura; nos unitários do Node, testar só `gerarXlsx`/`lerZip` e deixar `lerXlsx` no e2e `t18`) |
| 2946-2985 | `MODELOS_PLANILHA`, `baixarModeloExcel`, `baixarModeloCsv` | `infrastructure/planilhas/modelos-planilha.js` (o domínio importa só os `tipo`/`rotulo` via uma constante `TIPOS_PLANILHA` em `domain/importacao/`) |
| 2988-3022 | `normalizarCelularImport`, `parseBoolPlan`, `DIA_MAPA`, `parseFolgasPlan`, `colIdx`, `escolherAbaXlsx` | `domain/compartilhado/telefone.js` (`normalizarImportado`), `domain/importacao/celulas.js`; `escolherAbaXlsx` em `leitor-planilha.adapter.js` |
| 3023-3134 | `planejarImportacaoPlanilha` | `ImportacaoPlanilhaService.planejar` (igual; padrão de comissão 40, aniversário em obs, deduplicação) |
| 3135-3155 | `aplicarImportacaoPlanilha` | caso de uso `AplicarImportacaoPlanilhaUseCase` (checa tranca e `locked`, cópia automática `antes-de-importar-planilha`, `executar`) + `ImportacaoPlanilhaService.aplicar` (mutação) |
| 3156-3221 | `lerArquivoPlanilha`, `planTipoAtivo`, `planPendente`, `abrirImportarPlanilha`, `dlgPreviewPlanilha`, `confirmarImportacaoPlanilha`, `#planIn` | `leitor-planilha.adapter.js`, `dialogs/planilha.dialog.js`, `controllers/arquivos.controller.js` |
| 3223-3236 | `exportar`, `exportarBackupAutomatico` | `ExportarBackupUseCase`, `ExportarCopiaAutomaticaUseCase` (devolvem o texto e o nome; a entrega, com ou sem senha, é da UI) |
| 3238-3245 | `lembreteBackup` | `LembreteDeBackup.estaVencido({dias, temDados, lastBackup, since, hoje})` + consulta |
| 3246-3252 | `renderAlertas` | `ui/shell/alertas.js` (escuta `estado.gravado` e `estado.gravacao-falhou`) |
| 3254-3282 | `restaurar`, `#fileIn` | `RestaurarBackupUseCase` (validar inteiro, cópia, trocar, reverter) + `arquivos.controller.js` (o `confirm` com o resumo continua na UI, antes de chamar `executar`) |
| 3283-3301 | `comecarVazio`, `carregarDemo` | `ComecarVazioUseCase`, `CarregarDemoUseCase` (usa `infrastructure/demo/dados-demo.js`) |
| 1242-1306 | `seed` | `infrastructure/demo/dados-demo.js` (monta pelos serviços de domínio, como hoje) |
| 3440-3452 | instalação e registro do SW | `instalacao-pwa.adapter.js`, `service-worker.registro.js` |
| 3455-3483 | boot | `src/program.js`, **na mesma ordem**: carregar; ouvir `storage`; `hashchange`; `resize`; relógio de 60 s; `since`; `segurancaAoAbrir`; `renderSafe`; `persist()`; `?demo=1` |

---

## 4. Código de referência (padrões que o João replica)

### 4.1 `EventBus` e evento

```js
// src/application/eventos/evento-de-dominio.js
export class EventoDeDominio {
  /** @param {string} nome  um valor de EVENTOS  @param {object} dados  @param {string} ocorridoEm ISO-8601 */
  constructor(nome, dados = {}, ocorridoEm) {
    this.nome = nome;
    this.dados = Object.freeze({...dados});
    this.ocorridoEm = ocorridoEm;
    Object.freeze(this);
  }
}

// src/application/eventos/event-bus.js
export class EventBus {
  #handlers = new Map(); // nome -> Set<fn>
  /** @returns {() => void} desinscrever */
  on(nome, handler) {
    if (typeof handler !== 'function') throw new TypeError('handler precisa ser função');
    if (!this.#handlers.has(nome)) this.#handlers.set(nome, new Set());
    this.#handlers.get(nome).add(handler);
    return () => this.#handlers.get(nome)?.delete(handler);
  }
  /** Síncrono. Um handler com erro não impede os outros nem desfaz o caso de uso. */
  emit(evento) {
    for (const h of [...(this.#handlers.get(evento.nome) ?? [])]) {
      try { h(evento); } catch (e) { console.error(`[EventBus] ${evento.nome}`, e); }
    }
  }
}
```

### 4.2 Unidade de trabalho (o `tx` de hoje)

```js
// src/application/estado/unidade-de-trabalho.js
import {EVENTOS} from '../eventos/nomes-eventos.js';
import {EventoDeDominio} from '../eventos/evento-de-dominio.js';

export const MSG_OUTRA_ABA = 'Os dados foram alterados em outra aba. A tela foi atualizada; refaça a operação.';
const MSG_FALHA = 'Não foi possível salvar no aparelho. A alteração NÃO foi feita.';

export class UnidadeDeTrabalho {
  #estado; #repo; #bus; #relogio;
  constructor({estado, repositorio, bus, relogio}) { this.#estado = estado; this.#repo = repositorio; this.#bus = bus; this.#relogio = relogio; }

  /** Igual ao save() da 0.8.0: devolve boolean e avisa a tela por evento (antes chamava renderAlertas/toast direto). */
  salvar() {
    const e = this.#estado;
    e.conflitoAba = false;
    if (e.locked) { e.saveFailed = true; this.#emitir(EVENTOS.ESTADO_GRAVACAO_FALHOU); return false; }
    let r;
    try { r = this.#repo.gravar(e.db, e); } catch { e.saveFailed = true; this.#emitir(EVENTOS.ESTADO_GRAVACAO_FALHOU); return false; }
    if (r === 'conflito-aba') {
      e.conflitoAba = true; this.recarregarDeOutraAba(); e.saveFailed = false;
      this.#emitir(EVENTOS.ESTADO_ALTERADO_EM_OUTRA_ABA, {mensagem: MSG_OUTRA_ABA}); return false;
    }
    e.saveFailed = false;
    this.#repo.concluirMigracaoDeChave?.(e); // remove a chave antiga depois do primeiro save bom (T-04)
    this.#emitir(EVENTOS.ESTADO_GRAVADO);
    return true;
  }

  /** Igual ao tx(fn): se a regra lançar ou a gravação falhar, a memória volta ao estado anterior. */
  executar(fn) {
    const e = this.#estado, antes = JSON.stringify(e.db);
    let r;
    try { r = fn(); } catch (er) { e.db = JSON.parse(antes); throw er; }
    if (!this.salvar()) {
      if (e.conflitoAba) throw Object.assign(new Error(MSG_OUTRA_ABA), {falhaGravacao: true});
      e.db = JSON.parse(antes);
      throw Object.assign(new Error(MSG_FALHA), {falhaGravacao: true});
    }
    return r;
  }

  recarregarDeOutraAba() { /* locked = null; oldPendente = false; carregar(); emite estado.alterado-em-outra-aba */ }
  carregar() { /* load() da 0.8.0, mesma ordem de gravações */ }
  #emitir(nome, dados) { this.#bus.emit(new EventoDeDominio(nome, dados, this.#relogio.agoraIso())); }
}
```

> Atenção: em `salvar()` com conflito, a 0.8.0 chama `toast(MSG_OUTRA_ABA)` **depois** de `renderAlertas()`. O handler da UI para `estado.alterado-em-outra-aba` precisa fazer `renderSafe()`, `renderAlertas()` e `toast(mensagem)` nessa ordem.

### 4.3 Entidade que envolve o registro

```js
// src/domain/agenda/agendamento.js
export class Agendamento {
  #r;
  /** @param {object} registro  o próprio objeto de db.agendamentos (não é copiado) */
  constructor(registro) { this.#r = registro; }
  get registro() { return this.#r; }
  get id() { return this.#r.id; }
  get fim() { return this.#r.inicio + this.#r.duracao; }
  get estaFechado() { return !!this.#r.fechamentoId; }
  get estaCancelado() { return this.#r.status === 'cancelado'; }
  get estaAberto() { return !this.estaFechado && !this.estaCancelado; }
  /** encostar não é sobrepor (RN-02) */
  sobrepoe(inicio, fim) { return this.#r.inicio < fim && inicio < this.fim; }
}
```

### 4.4 Serviço de domínio (estado por provedor, ambiente por porta do domínio)

```js
// src/domain/comanda/fechamento.service.js (trecho)
export class FechamentoService {
  #estado; #relogio; #ids; #comissoes; #calculo;
  /** @param {{estado: {db: object}, relogio: import('../compartilhado/relogio.js').Relogio, ids: import('../compartilhado/gerador-id.js').GeradorDeId, comissoes: ComissoesService, calculo: CalculoDeComissao}} deps */
  constructor({estado, relogio, ids, comissoes, calculo}) { /* ... */ }
  get #db() { return this.#estado.db; } // lido a cada chamada: a ponte pode trocar o db (db = emptyDb())
  /** RN-05 a RN-09 e RN-33. Muta o estado; não grava (quem grava é a UnidadeDeTrabalho). */
  fechar({clienteId, data, desconto = 0, gorjeta = 0, forma, pagarAgora = true, dataFech = this.#relogio.hoje(), hora = this.#relogio.agoraHHMM()}) {
    /* corpo de fechar() da 0.8.0, trocando db por this.#db, uid() por this.#ids.novo() */
  }
}
```

### 4.5 Caso de uso

```js
// src/application/use-cases/comanda/fechar-comanda.use-case.js
import {EVENTOS} from '../../eventos/nomes-eventos.js';
import {EventoDeDominio} from '../../eventos/evento-de-dominio.js';

export class FecharComandaUseCase {
  #uow; #fechamentos; #bus; #relogio;
  constructor({unidadeDeTrabalho, fechamentoService, bus, relogio}) { this.#uow = unidadeDeTrabalho; this.#fechamentos = fechamentoService; this.#bus = bus; this.#relogio = relogio; }
  /** @param {{clienteId: string, data: string, desconto: number, forma?: string, pagarAgora?: boolean}} entrada
   *  @returns {object} o registro do fechamento */
  executar(entrada) {
    const f = this.#uow.executar(() => this.#fechamentos.fechar(entrada));
    this.#bus.emit(new EventoDeDominio(EVENTOS.FECHAMENTO_REALIZADO, {id: f.id, numero: f.numero, status: f.status}, this.#relogio.agoraIso()));
    return f;
  }
}
```

### 4.6 Controlador de formulário (fino)

```js
// src/ui/controllers/formularios.controller.js (trecho)
fechar: ({f, v}) => {
  const desc = Dinheiro.interpretar(v('desconto') || 0);
  if (Number.isNaN(desc)) throw new Error('Valor inválido no desconto (use até R$ 1.000.000.000,00).');
  const fc = casos.fecharComanda.executar({clienteId: f.dataset.c, data: f.dataset.d, desconto: desc, forma: tela.fechForm.forma});
  toast(`Fechamento nº ${fc.numero} pago · ${brl(fc.total)}`);
  location.hash = `#/comandas?d=${f.dataset.d}`;
},
```

> Texto de mensagem **sempre** se copia do `app.js` da 0.8.0, nunca desta spec. Os trechos aqui mostram o padrão, não são a fonte dos textos.

### 4.7 `program.js` (esqueleto)

```js
// src/program.js — composition root. Único lugar que conhece as implementações concretas.
export const APP_VERSION = '0.13.0'; // fonte única da versão (sw.js e README seguem; tools/verifica-versao.mjs confere)

import {EventBus} from './application/eventos/event-bus.js';
import {EstadoDaAplicacao} from './application/estado/estado-da-aplicacao.js';
import {UnidadeDeTrabalho} from './application/estado/unidade-de-trabalho.js';
import {RelogioSistema} from './infrastructure/navegador/relogio-sistema.adapter.js';
import {GeradorIdCripto} from './infrastructure/navegador/gerador-id-cripto.adapter.js';
import {LocalStorageRepositorioEstado} from './infrastructure/persistencia/local-storage-repositorio-estado.adapter.js';
// ... demais imports

const relogio = new RelogioSistema(), ids = new GeradorIdCripto(), bus = new EventBus();
const estado = new EstadoDaAplicacao();
const repositorio = new LocalStorageRepositorioEstado({storage: globalThis.localStorage, relogio});
const uow = new UnidadeDeTrabalho({estado, repositorio, bus, relogio});
// serviços de domínio -> casos de uso -> consultas -> UI (views, diálogos, controladores)
// instalarGlobaisLegado({...}) — ponte para os testes e2e (seção 6)
// boot, na ordem da 0.8.0 (seção 3.9)
```

---

## 5. Estado global de hoje e onde ele mora

| Global (0.8.0) | Dono novo | Observação |
|---|---|---|
| `db`, `locked`, `saveFailed`, `conflitoAba`, `revCarregada`, `oldPendente`, `lembreteAdiado` | `EstadoDaAplicacao` | um objeto, injetado |
| `bloqueado`, `ultimaAtividade`, `pinEmConferencia`, `pinDerivando`, `bioEmCurso`, `lockTick` | `SessaoDeBloqueioUseCase` (+ `tela-bloqueio.js` para `lockTick`) | |
| `segMem` | adaptador do cofre | fallback em memória do lockout (SEC-03) |
| `SEGURANCA` (`disponivel`, `bio`) | adaptadores WebCrypto/WebAuthn, lidos por consulta | |
| `route`, `filtroProfs`, `detailSel`, `caixaFiltro`, `fechForm`, `hzEdit`, `lastRouteKey`, `lastAgendaKey`, `lastWide`, `lastHour`, `menuOrigem`, `dlgOrigem`, `toastT`, `persistente` | `EstadoDaTela` | estado de tela, não de negócio |
| `deferredPrompt` | `instalacao-pwa.adapter.js` | |
| `exportPendente`, `importPendente`, `planTipoAtivo`, `planPendente` | `backup.dialog.js`, `planilha.dialog.js` | |

---

## 6. Ponte de compatibilidade (`src/compat/globais-legado.js`)

**Contrato:** cada nome abaixo existe em `globalThis` com a **mesma semântica da 0.8.0** (funções de domínio mutam sem gravar; `tx` e `save` gravam; variáveis com `get`/`set`). Gerado em 03/12/2026 cruzando as declarações de topo do `app.js` com os identificadores usados em `testes/t*.py`:

```bash
grep -oE "^(async function|function|const|let|class) [A-Za-z_$][A-Za-z0-9_$]*" app.js | awk '{print $NF}' | sort -u > /tmp/decl.txt
grep -ohE "\b[A-Za-z_$][A-Za-z0-9_$]*\b" testes/t*.py | sort -u > /tmp/ids.txt
comm -12 /tmp/decl.txt /tmp/ids.txt
```

Resultado (148 nomes; alguns são coincidência de palavra no Python e podem ficar, sem custo):

```
act addCreditoCliente addDays agendamentosNoBloqueio aleatorio apagarTudoDoAparelho APP_VERSION ativarServico autor b64d b64e
backupAutomatico baixar bioCriar bioVerificar blocoBloqueioHTML bloqueado bloquear byId closeDlg comandaItens comecarVazio
comissaoDoPeriodo comissaoEstorno conflito criarAgendamento dateObj dayLabel db deferredPrompt derivarBits dlg dlgAgendamento
dlgCliente dlgConfig dlgEstorno dlgInativar dlgMov dlgProf dlgServ dlgStatus dlgValor editarAgendamento emptyDb esc ESQUEMA
estCalc estornar excluirServico exportar exportarBackupAutomatico exportPendente falha fechar fechForm filtroProfs formaNome
FORMAS fromC futurosAbertosDoProf gravarMeta horarioPadrao hourPx ID_RE iguais inativarProfissional iniciosDoDia invalido
janelaDoDia KEY lembreteAdiado lerArquivoPlanilha lerMeta limparSeguranca locked MIGRACOES migrar mudarStatus nowMin openDlg
optionsServ pagarComissoes parseMoney pctEfetivo periodoComissao persistente pill planejarEstorno planTipoAtivo profsAgenda
reativarProfissional receberPendente removerBloqueio removerRegraComissao render renderAlertas renderSafe restaurar
resumoCaixa revCarregada revDe route saldoCliente saldoEstornavel saldoProf salvarBloqueio salvarHorario salvarLembreteBackup
salvarPeriodoComissao salvarRegraComissao salvarServico save saveFailed SCHEMA seed segBioLock segBloquear segChecar
segConferirPin segEsperaMs SEG_FORMS segGravar segLer segLiberar segMem segNovo SEG_PIN_ITER SEGURANCA segurancaAoAbrir
segurancaAtiva segurancaConfigurar segurancaDesativar segurancaPadrao senhaBackupLigada serializarBackup servicosDoProf somaC
textoDoBackup toast toC today tx uid V validarBloqueio validarDb validarDisponibilidade validarEnvelope
```

**Cuidados:**
- `db` precisa de `set` que troca `estado.db`, e todos os serviços leem `estado.db` a cada chamada (nunca guardam a referência).
- `segEsperaMs(est)` hoje usa `Date.now()`: na ponte, `est => PoliticaDePin.esperaMs(est, relogio.agoraMs())`.
- `today()` na ponte é `relogio.hoje()`: os testes que adiantam o relógio por CDP continuam funcionando, porque o `RelogioSistema` lê `new Date()` a cada chamada.
- `typeof db !== 'undefined'` é a condição de partida de vários testes: a ponte é instalada **antes** do primeiro `renderSafe()`.
- `window.confirm` é trocado pelos testes (`addScriptToEvaluateOnNewDocument`): a UI chama `globalThis.confirm(...)` **na hora**, nunca guarda a referência.
- Cada etapa que move um nome atualiza a ponte no mesmo commit. A etapa 1 já instala a ponte inteira, apontando para o legado.

---

## 7. Ordem de migração (cada etapa termina com o app funcionando)

**Definition of Done de toda etapa** (o Thiago confere antes de liberar a próxima):
1. `./testes/rodar.sh` inteiro: **zero FAIL**; XFAIL só os dois conhecidos (serviço duplicado, NB-01).
2. `node --test testes/unit/` verde.
3. `node tools/verifica-versao.mjs` e `node tools/verifica-camadas.mjs` OK.
4. Abrir com `python3 -m http.server`, recarregar **offline** (DevTools > Network > Offline) e navegar por Agenda, Comanda, Fechamento, Caixa, Configurações.
5. Um backup v5 exportado pela 0.8.0 importa, e exportar de novo dá o mesmo texto (`diff` vazio, exceto o que é data do dia).
6. Um commit por etapa: `refactor(arquitetura): etapa N — <assunto>`. Nenhuma mudança de texto, regra ou CSS no mesmo commit.

| Etapa | O que | Estimativa | Risco |
|---|---|---|---|
| **1. Carregar como módulo** | `git mv app.js src/legado/app-legado.js`; tirar o `'use strict'`; `src/program.js` com `APP_VERSION = '0.13.0'` que importa o legado; `src/compat/globais-legado.js` com a ponte inteira apontando para o legado (o legado exporta o que a ponte precisa e um `instalar()` para os `let`); `index.html` com `type="module"`; `sw.js` com o SHELL novo e `v0.13.0`; `package.json`; `tools/verifica-versao.mjs` ajustado; `tools/verifica-camadas.mjs` (com exceção temporária para `src/legado/`); README "Versão atual: **v0.13.0**"; CHANGELOG `[0.13.0] — não publicado`. **Thiago:** ajustes de caminho da seção 8.2 | 8 SP | médio (ponte) |
| **2. Value objects** | `domain/compartilhado/*` e `domain/catalogos.js`; legado importa de lá; unitários de dinheiro (`parseMoney`: todos os formatos da linha 59-60, limite, NaN), datas (horário de verão, ano bissexto), hora, telefone, percentual | 5 SP | baixo |
| **3. Esquema e validação** | `domain/estado/*`; unitários: backups v1, v2, v3, v4, v5 válidos; os 15 casos adversariais do `t7` e os de `SEC-07` como tabela; migração v4 → v5 preserva tudo; ida e volta do v5 dá o mesmo texto | 5 SP | médio |
| **4. Estado e persistência** | `EstadoDaAplicacao`, `UnidadeDeTrabalho`, `RepositorioEstadoPort`, adaptador localStorage, `sincronizacao-abas`; no legado, trocar `db` por `estado.db` (e `locked`, `saveFailed`...) com busca e troca revisada linha a linha; `EventBus` entra aqui para os avisos de gravação; unitários com `RepositorioEmMemoria` (falha de gravação, duas abas, chave antiga, base corrompida não semeia) | 8 SP | **alto** (QA-B-05, B-03, B-06, T-04) |
| **5. Agenda** | `domain/agenda/*`; `excluirItem`; unitários de RN-01, 02, 03, 11, 19-24, 34 com os exemplos do REGRAS | 5 SP | médio |
| **6. Comanda, estorno, comissões, caixa** | `domain/comanda/*`, `comissoes`, `caixa` (inclusive `lancarMovimento`, `definirValorInicial`); unitários com os exemplos de RN-06, 07, 08, 10, 32, 33, 35, 36 e uma referência independente de comissão (como o `t6`), mais 400 cenários aleatórios com semente fixa | 8 SP | **alto** (centavos) |
| **7. Cadastros e configuração** | `clientes`, `equipe`, `servicos`, `configuracao`; tirar do `submit` as regras de cliente, profissional e identificação; unitários de RN-30, 31, 47 e das validações de cadastro | 5 SP | médio |
| **8. Segurança** | políticas no domínio; cofre, WebCrypto, backup cifrado e WebAuthn na infraestrutura; casos de uso de PIN; **revisão do Pedro**; unitários de `PoliticaDePin` (PIN fraco, esperas, teto), `validarSenhaBackup`, backup cifrado ida e volta com a WebCrypto do Node, envelope adulterado | 8 SP | **alto** |
| **9. Planilhas** | `infrastructure/planilhas/*`, `domain/importacao/*`, casos de uso; unitários de CSV (RFC-4180, `;` e `,`, aspas), ZIP (gerar e ler, zip-bomb), `planejar` (dedupe, `+55`, aniversário, "todos") | 5 SP | baixo |
| **10. Casos de uso e consultas** | um caso de uso por intenção (seção 2); consultas para as telas; legado passa a chamar só casos de uso | 5 SP | médio |
| **11. UI em módulos** | views, diálogos e controladores (mapas no lugar dos `switch`); `EstadoDaTela`; tela de bloqueio | 8 SP | médio (foco, U-18 a U-28) |
| **12. Fim do legado** | apagar `src/legado/`; tirar a exceção do `verifica-camadas`; ponte aponta só para os objetos novos; atualizar `docs/arquitetura/` (seções marcadas "a atualizar") | 3 SP | baixo |
| **Total** | | **73 SP** | |

Nenhuma etapa passa de 8 SP. As etapas 2, 3, 5, 6, 7 e 9 podem ser feitas em qualquer ordem **depois da 4**; a 11 exige a 10; a 12 exige todas.

**Onde parar se o prazo apertar:** depois da etapa 10 o app já cumpre o pedido na lógica (domínio, aplicação e infraestrutura em `src/`, com testes); só a UI continua num módulo grande. Publicar assim é seguro.

---

## 8. Testes

### 8.1 Unitários (novos)

- Pasta `testes/unit/`, espelhando `src/`: `testes/unit/domain/comanda/fechamento.service.test.js`.
- Só `node:test` e `node:assert/strict`. Nada de mock automático: duplas explícitas em `testes/unit/duplas/`, que **estendem as portas** (`class RepositorioEmMemoria extends RepositorioEstadoPort`).
- Cada RN do `docs/arquitetura/03-regras-de-negocio.md` tem pelo menos um teste com o exemplo do REGRAS **e** um caso de borda. O nome do teste começa pela RN: `test('RN-08: desconto distribuído na proporção do preço; centavo que sobra vai para o último item', ...)`.
- Meta de cobertura: 100% das funções públicas de `src/domain/`, e todos os casos de uso com ao menos o caminho feliz e um erro. Medir com `node --test --experimental-test-coverage testes/unit/` (Node 20 tem, sem dependência).
- `testes/rodar.sh`: antes do `exec python3 runner.py`, rodar `node --test testes/unit/` e sair com o código dele se falhar.

### 8.2 E2E: ajustes de caminho (Thiago, etapa 1)

| Arquivo | Linha | Hoje | Passa a |
|---|---|---|---|
| `testes/lib.py` | 15 | lê `APP_VERSION` de `app.js` | lê de `src/program.js` (o regex `const APP_VERSION = '…'` continua casando com `export const APP_VERSION = '…'`) |
| `t8_migracao_v020.py` | 98-99 | `c.match('./app.js')` contém `planejarEstorno` | `c.match('./src/compat/globais-legado.js')` contém `planejarEstorno` (o nome continua na ponte até a 0.10.0); "8 arquivos" passa a "todos os do SHELL" |
| `t12_qa_v040.py` | 292-294 | varre `app.js` por oferta de gorjeta | varre `src/**/*.js` |
| `t12_qa_v040.py` | 499-501 | emoji em `app.js`, `index.html`, `app.css`, `sw.js` | `src/**/*.js` no lugar de `app.js` |
| `t15_qa_v050.py` | 672-674 | idem | idem |
| `t5_atualizacao.py` | 109 | `temAppJs` (só informativo) | `temProgramJs: t.includes('src/program.js')` |
| `t4_sw.py`, `t17` | — | leem o SHELL do `sw.js` por regex | **sem mudança** (o SHELL continua literal) |

Os testes de atualização real (`t5`, `t8`, `t11`, `t15`) sobem versões antigas por `git archive` e atualizam pelo SW: eles exercitam exatamente o caminho 0.8.0 → 0.13.0 com arquivos novos. Precisam passar sem mudança de lógica.

---

## 9. Versão, publicação e entrega

- **0.13.0** em: `src/program.js` (`APP_VERSION`), `sw.js` (`VERSION = PREFIXO + 'v0.13.0'`), `README.md` ("Versão atual: **v0.13.0**"), `CHANGELOG.md` (`## [0.13.0] — AAAA-MM-DD`, seção "Alterado (`refactor`)", dizendo que não há mudança de comportamento nem de dados). Conferido por `node tools/verifica-versao.mjs`.
- README, tabela "Para o time": trocar a linha do `app.js` por `src/program.js` e `src/` (camadas), acrescentar `package.json` e `testes/unit/`; em "Publicação", a lista do que vai para o site passa a ser "os arquivos do SHELL do `sw.js` (inclui `src/`)"; acrescentar `package.json` e `docs/` a "não publique".
- **Homologação (`gh-pages:/hom/`):** copiar **exatamente os arquivos do SHELL** (inclusive `src/`) e o `sw.js`. Sugestão para o João: um passo `node tools/lista-shell.mjs` que imprime os caminhos do SHELL, usado no `cp --parents` da publicação, para não depender de memória.
- Ao publicar em hom: e-mail ao Celso (regra do workspace §7) com versão, etapas, commits, resultado dos testes e o link da hom. **Produção só depois do go do Cristovon.**

---

## 10. Fora de escopo (não fazer nesta versão)

- Qualquer mudança de comportamento, texto, layout, CSS, ícone ou acessibilidade.
- Qualquer mudança no formato de dados, no esquema (continua v5), nas chaves de `localStorage` ou no formato do backup cifrado.
- Correção dos XFAILs conhecidos (serviço duplicado, NB-01) e de bugs encontrados no caminho: **anotar** em `docs/arquitetura/` ou no CHANGELOG como pendência e corrigir em versão própria.
- Renomear `data-act`, `data-form`, `id`s ou classes CSS.
- Traduzir o vocabulário de negócio para inglês.
- TypeScript, bundler, framework, `node_modules`, import maps, `import()` dinâmico.
- Trocar `localStorage` por IndexedDB, cifrar dados em repouso (ADR-007), sincronização ou API (ADR-001).
- Mudar a estratégia do SW.
- Reescrever os testes e2e além dos ajustes de caminho (a migração para `globalThis.__zion` é da 0.10.0).

---

## 11. Critérios de aceite da versão 0.13.0

- [ ] Não existe `app.js` na raiz; `index.html` carrega `src/program.js` como módulo; toda a lógica está em `src/`.
- [ ] `src/domain/**` não importa nada fora de `domain` e não usa API de navegador (`verifica-camadas` OK).
- [ ] Nenhum import circular.
- [ ] Toda RN do `REGRAS.md` tem um dono em `src/domain/` (tabela em `docs/arquitetura/03-regras-de-negocio.md` preenchida pelo João) e ao menos um teste unitário.
- [ ] Suíte e2e inteira: zero FAIL, mesmos XFAIL da 0.8.0.
- [ ] `node --test testes/unit/` verde, cobertura de 100% das funções públicas do domínio.
- [ ] Backup v5 exportado na 0.8.0 importa na 0.13.0 e reexporta igual; backups v1 a v4 e cifrado v1 abrem.
- [ ] Atualização real 0.8.0 → 0.13.0 pelo SW com dados de uma usuária: dados intactos, offline funciona (`t5`/`t8`/`t11` verdes).
- [ ] `verifica-versao.mjs` OK com 0.13.0 nos quatro pontos e todo `src/**/*.js` no SHELL.
- [ ] Pedro revisou a etapa 8 e a ponte; Cristovon deu o go antes de produção.
- [ ] `docs/arquitetura/` atualizado pelo João nas seções marcadas.
