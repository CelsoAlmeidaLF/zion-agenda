---
tipo: documentacao-arquitetura
secao: 2 - Arquitetura
data: 2026-12-03
autor: Paulo (Tech Lead)
status: estrutura da 0.13.0 (ADR-002) até a etapa 9 da SPEC-001; 2.3 e 2.4 refletem o código; etapas 10 a 12 pendentes
---

# 2. Arquitetura

## 2.1 Visão geral

PWA estática, sem servidor, sem build e sem dependência. HTML, CSS e JavaScript em **ES modules nativos**, publicados no GitHub Pages. Dados no `localStorage` do navegador. O código segue **arquitetura hexagonal** (portas e adaptadores): o domínio no centro, sem conhecer o navegador; a tela e o navegador nas bordas, como adaptadores.

```mermaid
flowchart LR
  subgraph Entrada["Adaptadores de entrada (src/ui)"]
    V[Views e diálogos]
    C[Controladores: click, submit, input, teclado]
    R[Router por hash]
  end
  subgraph App["Aplicação (src/application)"]
    UC[Casos de uso]
    Q[Consultas]
    UOW[Unidade de trabalho]
    BUS[EventBus]
    P[[Portas]]
  end
  subgraph Dom["Domínio (src/domain)"]
    VO[Value objects]
    E[Entidades]
    S[Serviços e políticas]
    VAL[Esquema v5, validação e migração]
  end
  subgraph Saida["Adaptadores de saída (src/infrastructure)"]
    LS[(localStorage)]
    WC[WebCrypto]
    WA[WebAuthn]
    PL[CSV, ZIP, XLSX]
    NAV[Relógio, id, download, PWA]
  end
  C --> UC
  V --> Q
  R --> V
  UC --> UOW --> P
  UC --> S
  Q --> S
  S --> E --> VO
  S --> VAL
  UC --> BUS --> V
  P -. implementada por .-> LS & WC & WA & PL & NAV
  PG[src/program.js<br/>composition root] -. cria e liga .-> Entrada & App & Saida
```

## 2.2 Camadas e regra de dependência

| Camada | Pasta | Responsabilidade | Depende de |
|---|---|---|---|
| Domínio | `src/domain/` | Regras de negócio (RN-01 a RN-47 e as propostas), value objects, entidades, serviços de domínio, esquema v5, validação e migração dos dados. Interfaces `Relogio` e `GeradorDeId` | nada fora de `domain` |
| Aplicação | `src/application/` | Casos de uso (um por intenção do usuário), consultas para as telas, unidade de trabalho (atomicidade), estado da aplicação, portas de I/O, `EventBus` | `domain` |
| Infraestrutura | `src/infrastructure/` | Adaptadores das portas: `localStorage`, sincronização entre abas, WebCrypto, WebAuthn, planilhas, download, relógio do sistema, gerador de id, PWA, dados de demonstração | `domain`, `application` |
| UI | `src/ui/` | Adaptadores de entrada: `shell/` (átomos, ícones, formatadores, roteador, foco, toast), `views/`, `dialogs/`, `controllers/` (eventos do DOM, tela de bloqueio, backup, importação, PWA, boot), `contexto.js` (ponto de encontro) e `estado-da-tela.js` | `application`, `domain` (só value objects, catálogos e formatadores); nunca `infrastructure` |
| Composição | `src/program.js` | Cria todos os objetos (adaptadores, estado, serviços, casos de uso), entrega-os ao contexto da UI (`definirContexto`) e dá o boot. Guarda `APP_VERSION`. Se a página definir `__zionAntesDoBoot` (só o harness de testes), o boot espera por ele | tudo |

A regra é verificada por `tools/verifica-camadas.mjs` (ADR-002 D11).

## 2.3 Estrutura de arquivos (código real, fim da SPEC-001)

A refatoração saiu como **0.14.0** (a 0.9.0 do ADR-002 foi renumerada porque o Gemini publicou a 0.10.0 a 0.12.1 no meio do caminho; as correções 0.13.1 a 0.13.3 entraram no meio). As 12 etapas estão no código: não existe mais `src/legado/` nem `src/compat/`, e `tools/verifica-camadas.mjs` não tem exceção.

```
index.html  sw.js  app.css  manifest.webmanifest  package.json
src/program.js           composição; APP_VERSION; gancho __zionAntesDoBoot (testes)
src/domain/              regras (agenda, caixa, clientes, comanda, comissoes, compartilhado, configuracao, equipe, estado, importacao, seguranca, servicos, backup)
src/application/estado/  estado-da-aplicacao.js, unidade-de-trabalho.js, sessao-de-bloqueio.js
src/application/eventos/ event-bus.js, evento-de-dominio.js, nomes-eventos.js
src/application/ports/   repositório, cofre, cripto de PIN, biometria, arquivos, cifra de backup, dados de demo, planilhas, contatos, armazenamento persistente, instalação
src/application/use-cases/  agenda, comanda, clientes, equipe, servicos, comissoes, caixa, configuracao (+ primeiro acesso), backup, importacao, seguranca; caso-de-uso.js (base: transação + eventos)
src/application/consultas/  consultas-agenda.js, consultas-cadastros.js, consultas-financeiro.js, consultas-sistema.js
src/infrastructure/      persistencia (localStorage, abas), seguranca (WebCrypto, cofre, WebAuthn, cifra de backup), planilhas (csv, zip, xlsx), navegador (relógio, ids, download, contatos, instalação do PWA, armazenamento persistente, service worker), demo (dados de demonstração)
src/ui/contexto.js       ligações vivas entre módulos de UI e composição (registrar/definirContexto/escrever); tela = EstadoDaTela
src/ui/estado-da-tela.js rota, seleção, diálogos abertos e demais estados voláteis da tela
src/ui/shell/            atalhos, formatadores, icones, componentes (avatar, toast, setBar), roteador (render, foco, comanda)
src/ui/views/            agenda, comanda, caixa, clientes, config, equipe, pin
src/ui/dialogs/          base (diálogo e confirmação), agenda, horario, cadastros, estorno
src/ui/controllers/      eventos (click, input, change, submit), bloqueio (tranca, PIN, SEG_FORMS), primeiro-acesso, backup, importacao, pwa, inicializacao (boot)
tools/                   verifica-versao.mjs, verifica-camadas.mjs, lista-shell.mjs, publicar-hom.mjs
testes/                  e2e (Python + CDP, t1 a t20), ponte-e2e.js (globais dos testes, fora do produto) e unit/ (node --test)
```

**Contexto da UI.** Os módulos de `src/ui/` não importam uns aos outros (o grafo teria ciclos: telas chamam diálogos que chamam telas). Cada módulo importa de `contexto.js` o que usa e registra o que expõe (`registrar({...})`); a composição entrega serviços, casos de uso e adaptadores com `definirContexto`. As ligações são `export let` vivas, então uma troca (`escrever`) vale para todos. A infraestrutura chega por injeção, nunca por import (a regra de camadas é verificada).

**Ponte dos testes.** Os testes e2e chamam nomes globais (`fechar`, `db`, `toast`...). Em vez de expor isso no produto (ZA-SEC-03), `testes/lib.py` injeta `window.__zionAntesDoBoot`, que importa `testes/ponte-e2e.js`; ele instala os globais lendo e escrevendo pelo contexto e pelos módulos de `src/`.

## 2.4 Componentes do domínio e da aplicação (código real)

| Contexto | Classes e módulos | Regras |
|---|---|---|
| Compartilhado | `Dinheiro`, `DataISO` (inclui `normalizarAniversario`), `Hora`, `Telefone`, `Percentual`, `ErroDeDominio`, `DadosInvalidos`, `falha()`, `Relogio`, `GeradorDeId` | centavos inteiros, datas AAAA-MM-DD, limites de valor |
| Estado | `ValidadorDeEstado`, `MIGRACOES`, `ESQUEMA`, `estadoVazio`, `ConsultaEstado` (inclui `precisaPrimeiroAcesso`) | esquema v5, migrações v1 a v5, integridade referencial |
| Agenda | `HorarioFuncionamento`, `Agendamento`, `PoliticaDeConflito`, `AgendaService`, `disponibilidade` | RN-01 a 04, 11, 19 a 24, 34 |
| Clientes | `ClientesService` (saldo, crédito, validar, cadastrar, editar, `emUso`, `excluir`), `contatos-externos` (vCard, Google CSV, Contact Picker) | RN-09, 48, 49 |
| Equipe | `EquipeService` (profissional, vínculos, inativação, `validarContato`) | RN-30, 47, 50 |
| Serviços | `ServicosService` | RN-31 |
| Comanda | `Comanda`, `FechamentoService`, `CalculoDeComissao`, `EstornoService` | RN-05 a 08, 10, 33, 37, 52 a 54 |
| Comissões | `ComissoesService` | RN-08, 32, 33, 35, 36 |
| Caixa | `CaixaService` | caixa do dia, RN-55 e 56 |
| Configuração | `ConfiguracaoService` | RN-11, 36, 38, 57 |
| Backup | `lembreteDeBackupVencido`, `dataLocalDoInstante` (`domain/backup`); `ExportarBackup`, `ExportarDadosOriginais`, `ExportarCopiaAutomatica`, `RegistrarBackupExportado`, `AbrirBackup`, `RestaurarBackup`, `ApagarTudo`, `ComecarVazio`, `CarregarDemo` (aplicação); `DadosDemoPadrao` (infraestrutura) | RN-38, 39, 46 |
| Casos de uso (etapa 10) | `AgendarAtendimento`, `EditarAgendamento`, `MudarStatus`, `ExcluirItemComanda`, `SalvarBloqueio`, `RemoverBloqueio`, `FecharComanda`, `ReceberPendente`, `PlanejarEstorno`, `EstornarFechamento`, `SalvarCliente`, `ExcluirCliente`, `AdicionarCredito`, `SalvarProfissional`, `Inativar/ReativarProfissional`, `SalvarServico`, `AtivarServico`, `ExcluirServico`, `SalvarRegraComissao`, `RemoverRegraComissao`, `PagarComissoes`, `LancarMovimento`, `DefinirCaixaInicial`, `SalvarIdentificacao`, `IdentificarUsuario`, `SalvarHorario`, `SalvarPeriodoComissao`, `SalvarLembreteBackup`, `MarcarPrimeiroAcessoFeito`, `RegistrarPrimeiroUso`, `LerPlanilha`, `PlanejarImportacaoPlanilha`, `AplicarImportacaoPlanilha`, `BaixarModeloPlanilha`, `DefinirMinutosBloqueio` | todas as RN acima; cada um roda numa transação e emite o evento depois de gravar |
| Consultas | `ConsultasAgenda`, `ConsultasCadastros`, `ConsultasFinanceiro`, `ConsultasSistema` | leitura para as telas, sem mutar |
| Segurança | `PoliticaDePin`, `validarSenhaBackup`, `parametros-cripto` (domínio); `LocalStorageCofreBloqueio`, `CriptoPinWebCrypto`, `WebAuthnBiometria`, `backup-cifrado` (infraestrutura); `ConferirPin`, `DefinirPin`, `DesligarPin`, `AlternarBackupSenha`, `AlternarBiometria`, `DesbloquearPorBiometria`, `EsqueciPin` (casos de uso) | RN-41 a 46 |
| Importação | `ImportacaoPlanilhaService`, `celulas`, `limites-planilha`, `modelos-planilha` (domínio); `csv`, `zip`, `xlsx`, `neutralizacao`, `leitor-planilha` (infraestrutura) | RN-58 a 60 |
| Estado e persistência | `EstadoDaAplicacao`, `UnidadeDeTrabalho`, `EventBus`, `RepositorioEstadoPort`, `LocalStorageRepositorioEstado`, `SincronizacaoAbas` | atomicidade, conflito entre abas |

**UI (etapa 11):** `ui/contexto.js`, `EstadoDaTela`, `shell/`, `views/`, `dialogs/`, `controllers/`.

## 2.5 Modelo de dados (esquema v5, inalterado na 0.13.0)

Um objeto JSON único, gravado em `localStorage['zion-agenda.v1']` com um campo extra `rev` (contador de revisão, só no armazenamento; não entra no backup). O backup exportado é o mesmo objeto, sem `rev`.

| Coleção | Campos (ordem do `ESQUEMA`) | Observações |
|---|---|---|
| `v`, `seq` | versão do esquema (5); contador do número de fechamento | `seq` nunca fica abaixo do maior número gravado |
| `config` | `estabelecimento`, `usuario`, `horario {passo, dias[7] {aberto, entrada, almoco, saida}}`, `comissaoPeriodo`, `lembreteBackupDias`, `seguranca {ativo:false}` | `dias[0]` = domingo; minutos desde 00:00 |
| `profissionais` | `id, nome, area, cor, anel, bg, comissao, atende, ativo, folgaDias, almoco, tel, aniversario` | `area` só leitura de backups antigos (RN-47) |
| `servicos` | `id, categoria, nome, preco, duracao, profs, ativo` | `profs` = quem executa (vínculo nos dois sentidos) |
| `clientes` | `id, nome, tel, obs, criadoEm, aniversario` | `aniversario` ('' ou dd/mm ou dd/mm/aaaa) desde a 0.11.0; todo registro novo nasce completo |
| `agendamentos` | `id, data, clienteId, profId, servicoId, inicio, duracao, preco, status, obs, fechamentoId, comissaoPct` | preço e duração congelados; `comissaoPct` congelado no fechamento |
| `bloqueios` | `id, data, profId, inicio, fim, motivo` | |
| `fechamentos` | `id, numero, data, hora, clienteId, dataAtendimento, itens, subtotal, desconto, gorjeta, total, forma, status, estornos[]` | `estornos[]`: `id, data, hora, valor, forma, motivo, por, comissoes[{profId, valor}]` |
| `movimentos` | `id, data, hora, tipo, cat, titulo, desc, valor, forma` | caixa do dia |
| `contaCliente` | `id, clienteId, data, hora, desc, por, valor, forma` | valor com sinal (negativo = débito) |
| `comissoes` | `id, profId, data, hora, desc, ref, cliente, valor` | extrato do profissional, valor com sinal |
| `regrasComissao` | `id, profId, servicoId, pct` | uma por par profissional e serviço |
| `caixaInicial` | `{ "AAAA-MM-DD": valor }` | |

Dinheiro é gravado **em reais com 2 casas**; todo cálculo é feito em **centavos inteiros** (`Dinheiro`).

### Outras chaves do aparelho

| Chave | Conteúdo | Vai para o backup? |
|---|---|---|
| `zion-agenda.v1` | dados (acima) + `rev` | sim (sem `rev`) |
| `studioAgenda.v1` | chave antiga; migrada e removida depois do primeiro save bom | não |
| `zion-agenda.bak` | cópia automática `{em, motivo, dados}` | não (pode ser baixada) |
| `zion-agenda.meta` | `{since, lastBackup}` | não |
| `zion-agenda.seg` | estado do bloqueio: hash do PIN (PBKDF2), biometria, minutos, backup com senha, falhas, espera | **nunca** |
| `zion-agenda.corrompido.AAAAMMDDhhmmss` | texto original de uma base que não pôde ser lida | não |

## 2.6 Fluxos principais

### Agendar (UC-01)

```mermaid
sequenceDiagram
  actor F as Fabiane
  participant C as formularios.controller
  participant UC as AgendarAtendimentoUseCase
  participant U as UnidadeDeTrabalho
  participant CS as ClientesService
  participant AS as AgendaService
  participant PC as PoliticaDeConflito
  participant R as RepositorioEstado (localStorage)
  participant B as EventBus
  F->>C: envia "Novo agendamento"
  C->>C: confirma data/hora passada (confirm)
  C->>UC: executar({cliente ou novo cliente, prof, serviço, data, início, status})
  UC->>U: executar(fn)
  U->>CS: cadastrar (se cliente novo)
  U->>AS: criarAgendamento
  AS->>PC: verificar (expediente, sobreposição, bloqueio, folga, almoço)
  alt conflito
    PC-->>AS: mensagem
    AS-->>U: ErroDeDominio(campo "inicio")
    U-->>U: desfaz a memória (nada gravado, cliente novo também não)
  else ok
    U->>R: gravar(estado, rev)
    R-->>U: ok
    UC->>B: agendamento.criado
  end
  UC-->>C: agendamento ou erro
  C-->>F: toast + navega para o dia, ou erro no diálogo
```

### Gravação atômica e duas abas

1. `UnidadeDeTrabalho.executar(fn)` guarda uma cópia (`JSON`) do estado, roda a regra e chama `salvar()`.
2. `salvar()` só grava se a revisão no armazenamento ainda é a que esta aba carregou. Se outra aba gravou antes: recarrega, avisa (`estado.alterado-em-outra-aba`) e **não** sobrescreve.
3. Regra que lança erro, ou gravação que falha (cota cheia): a memória volta ao estado anterior. A falha de gravação acende o aviso fixo no topo (`estado.gravacao-falhou`).

### Restaurar backup (UC-24)

Ler o arquivo (até 20 MB) → se for cifrado, pedir a senha e decifrar → validar **inteiro** (migrar, esquema, integridade) → confirmar com o resumo → cópia automática da base atual (se não couber, oferecer baixar uma) → trocar e gravar → se a tela não renderizar, reverter para a base anterior.

### Boot

`program.js`: cria adaptadores, estado, serviços, casos de uso e UI → (gancho dos testes, se existir) → carrega (base vazia, base válida, ou tela de recuperação se ilegível; **nunca semeia** exemplo) → ouve `storage`, `hashchange`, `resize` e o relógio de 60 s → grava `since` → abre trancado se o PIN estiver ligado → renderiza → pede armazenamento persistente → `?demo=1` (com confirmação). Mesma ordem da 0.8.0.

## 2.7 Eventos de domínio

`EventBus` síncrono; eventos `{nome, dados, ocorridoEm}` congelados; emitidos **depois** da gravação (ADR-002 D6).

| Evento | Quem emite | Quem escuta (0.13.0) |
|---|---|---|
| `estado.gravado` | `UnidadeDeTrabalho` | alertas (apaga o aviso de falha) |
| `estado.gravacao-falhou` | `UnidadeDeTrabalho` | alertas (aviso fixo) |
| `estado.alterado-em-outra-aba` | `UnidadeDeTrabalho`, `sincronizacao-abas` | renderer (redesenha), toast |
| `estado.substituido` | restaurar, demo, começar vazio, apagar tudo | estado da tela (zera filtros e painel), renderer |
| `agendamento.criado`, `agendamento.remarcado`, `agendamento.status-alterado`, `agendamento.excluido` | casos de uso da agenda | reservado (sem ouvinte obrigatório na 0.9.0) |
| `bloqueio.salvo`, `bloqueio.removido` | casos de uso da agenda | reservado |
| `fechamento.realizado`, `fechamento.quitado`, `estorno.registrado`, `comissao.paga`, `credito.adicionado`, `movimento.lancado` | casos de uso financeiros | reservado (ponto de extensão para a sincronização do ADR-001) |
| `backup.exportado` | exportar backup | meta (`lastBackup`), alertas (adia lembrete) |
| `app.trancado`, `app.liberado` | sessão de bloqueio | tela de bloqueio, título da página |

## 2.8 Segurança na arquitetura

- **Tranca de tela (PIN):** o verificador (PBKDF2-SHA256, 600.000 iterações, sal de 16 bytes) fica em `zion-agenda.seg`, fora dos dados e do backup. É tranca, **não cifra** (RN-41).
- **Backup com senha:** PBKDF2-SHA256 1.000.000 iterações + AES-256-GCM, cabeçalho autenticado (RN-46). Implementado só na infraestrutura (`backup-cifrado.js` sobre a porta `CriptoPort`).
- **Entrada não confiável:** backup, planilha e rota passam por validação inteira; chaves `__proto__`, `constructor`, `prototype` recusadas; HTML sempre escapado na UI; células de planilha neutralizadas contra fórmula (CWE-1236); limites anti zip-bomb.
- **CSP** no `index.html`: `script-src 'self'`, sem inline; módulos da mesma origem são permitidos sem mudança.
- **Origem compartilhada** (`celsoalmeidalf.github.io`): outro app na mesma origem lê o `localStorage`. Limitação conhecida, documentada no README; o SW só mexe em caches `zion-agenda-*` e no próprio escopo.

## 2.9 Offline e atualização

- `sw.js` na raiz, **cache-first** do `SHELL` (lista literal com `index.html`, `src/program.js`, todos os `src/**/*.js`, CSS, manifesto, ícones e fonte), versionado por `VERSION = 'zion-agenda-v<versão>'`.
- Instalação com `cache: 'reload'` e `addAll` atômico; ativação apaga só caches `zion-agenda-*` antigos; `fetch` só atende o próprio escopo, ignora URLs com query e devolve o `index.html` em navegação offline.
- Atualização vale na próxima abertura com internet. Os dados não são tocados pela atualização.

## 2.10 Implantação

| Ambiente | Onde | O que vai |
|---|---|---|
| Produção | `gh-pages:/` | só os arquivos do SHELL e o `sw.js` |
| Homologação | `gh-pages:/hom/` | cópia dos mesmos arquivos (inclusive `src/`) |
| Desenvolvimento | `python3 -m http.server 8080` | a pasta do projeto. **`file://` não funciona com ES modules** |

Não vão para o site: `README.md`, `MANUAL.md`, `CHANGELOG.md`, `REGRAS.md`, `design-tokens.md`, `docs/`, `testes/`, `tools/`, `package.json`. Os modelos de planilha de `modelos/` hoje estão publicados soltos na raiz do `gh-pages` (o app também os gera sozinho, offline); a 0.9.0 não muda isso.

---
Anterior: [1. Apresentação](01-apresentacao.md) · Próxima: [3. Regras de negócio](03-regras-de-negocio.md)
