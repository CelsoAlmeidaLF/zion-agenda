---
tipo: adr
data: 2026-12-03
autor: Paulo (Tech Lead)
status: Aceito (Celso, 03/12/2026; implementação do João pela SPEC-001)
projeto: ZION Agenda (04. STK-CRM-ZION-AGENDA/zion-agenda)
versao_alvo: 0.9.0
revisao: ao fim da etapa 12 da SPEC-001 (remoção do legado) ou 2027-02-01, o que vier antes
relacionados: ADR-001 (API .NET e banco), SPEC-001 (migração), docs/arquitetura/
---

# ADR-002: Arquitetura hexagonal do front em ES modules nativos (`src/`, `src/program.js`)

**Data:** 2026-12-03 · **Autor:** Paulo · **Status:** Aceito (Celso, 03/12/2026: aceito o ADR, SemVer 0.9.0, docs/ versionado)

> Numeração própria do ZION (`docs/adr/`). ADR-001 é a API .NET. Este ADR trata só do código do app (PWA) e é independente do ADR-001; ele **prepara** o ADR-001, porque a persistência passa a ser uma porta trocável.

## Resumo em 8 linhas

1. `app.js` (3.483 linhas, script clássico, tudo global) vira **`src/program.js`** (composition root) mais módulos em **`src/domain`**, **`src/application`**, **`src/infrastructure`** e **`src/ui`**.
2. **ES modules nativos** (`<script type="module" src="src/program.js">`), **sem build, sem dependência, sem framework**. Continua rodando no GitHub Pages e offline.
3. **O formato dos dados não muda:** o estado continua sendo o objeto simples do esquema **v5** (`zion-agenda.v1`), o backup continua o mesmo arquivo. As classes de domínio operam **sobre** esse objeto, nunca o substituem.
4. **Comportamento idêntico:** os mesmos textos, `data-act`, `data-form`, `id`s, classes CSS, chaves de `localStorage` e mensagens. Refatoração pura.
5. **Regra de dependência:** `ui → application → domain`; `infrastructure → application/domain`. O domínio não conhece navegador. Uma ferramenta (`tools/verifica-camadas.mjs`) reprova import fora da regra.
6. **Eventos:** um `EventBus` síncrono, nomes `contexto.fato-no-particípio` (ex.: `fechamento.realizado`), emitidos **só depois da gravação**.
7. **Testes:** os 18 arquivos e2e continuam valendo (uma **ponte de compatibilidade** expõe os mesmos nomes globais de hoje); entram **testes unitários `node --test`** sobre domínio e casos de uso, sem dependência.
8. **Versão 0.9.0.** O `sw.js` lista todos os módulos no `SHELL`, e `tools/verifica-versao.mjs` passa a conferir que nenhum arquivo de `src/` ficou fora dele.

---

## 1. Contexto

### 1.1 O que existe hoje (lido em `app.js` v0.8.0, branch `feat/v0.5.0`)

- Um script clássico carregado no fim do `index.html`. Camadas só por comentário: `utils → store → domínio → views → eventos`.
- **Estado global mutável** espalhado: `db`, `locked`, `saveFailed`, `conflitoAba`, `revCarregada`, `bloqueado`, `segMem`, `filtroProfs`, `detailSel`, `hzEdit`, `fechForm`, `route`, `persistente`, `deferredPrompt`, `exportPendente`, `importPendente`, `planPendente`, entre outros.
- **Regra de negócio fora do domínio.** O `submit` delegado (linhas 2537-2719) valida e grava cliente, profissional, movimento de caixa, caixa inicial e identificação direto em `db.*.push(...)`. O `click` delegado exclui item da comanda direto (`del-ag`). A importação de planilhas mistura leitura de arquivo, regra e gravação.
- **Domínio acoplado ao ambiente:** funções de regra chamam `today()`/`nowHHMM()` (relógio real), `uid()` (crypto do navegador) e `byId()` sobre o `db` global. A persistência chama `renderSafe()` e `toast()` (camada de tela) por `typeof renderSafe === 'function'`.
- **Testes:** 18 arquivos e2e em Chrome headless via CDP. Eles chamam **cerca de 145 nomes globais do `app.js`** por `Runtime.evaluate` (ex.: `fechar(...)`, `tx(...)`, `save()`, `db = emptyDb()`, `db.agendamentos = [...]`, `bloqueado = true`, `filtroProfs = null`) e esperam `typeof db !== 'undefined'` para começar. Alguns leem o arquivo `app.js` do disco (versão em `testes/lib.py`, varredura de emoji e de gorjeta em `t12`/`t15`, conteúdo do `app.js` no cache em `t8`). **Não há teste unitário.**
- **Publicação:** GitHub Pages, origem compartilhada (`celsoalmeidalf.github.io`), CSP `script-src 'self'`, SW cache-first com `SHELL` literal. Homologação em `gh-pages:/hom/` (cópia do shell).

### 1.2 Pedido do Celso (03/12/2026)

Arquitetura hexagonal; entidades de negócio numa camada de domínio; orientação a objeto; classes, objetos e eventos padronizados; SOLID; toda a lógica em `src/`; `app.js` renomeado para `program.js` como ponto de entrada; testes unitários; documentação de arquitetura com 12 seções.

### 1.3 Restrições que não se negociam

| # | Restrição | Origem |
|---|---|---|
| C1 | Comportamento e textos do app iguais aos da 0.8.0 | Pedido (refatoração), dados da Fabiane |
| C2 | Formato do `localStorage` (`zion-agenda.v1`, `.bak`, `.meta`, `.seg`, `.corrompido.*`) e do backup (v1 a v5, cifrado v1) iguais | Compatibilidade com backups existentes |
| C3 | Sem build, sem dependência externa, sem telemetria | `GITHUB/AGENTS.md` §4, README |
| C4 | Roda no GitHub Pages, offline depois da primeira abertura, sob a CSP atual | Produção atual |
| C5 | Suíte e2e atual continua passando (só ajustes de caminho de arquivo) | Pedido |
| C6 | Nada de `RESTRITOS/` | Regra do workspace |

---

## 2. Decisão

### D1. Quatro camadas e dois arquivos fora delas

```
index.html ──> src/program.js  (composition root: cria tudo, liga tudo, dá o boot)
                    │
   ┌────────────────┼──────────────────────────────────────────────┐
   │ src/ui/        adaptadores de ENTRADA (tela, eventos do DOM, rotas) │
   │      │ chama casos de uso e consultas                               │
   │      v                                                              │
   │ src/application/  casos de uso, consultas, portas, EventBus,        │
   │      │            estado da aplicação, unidade de trabalho          │
   │      v                                                              │
   │ src/domain/    entidades, value objects, serviços de domínio,       │
   │                validação/migração do esquema v5, políticas          │
   │      ^                                                              │
   │ src/infrastructure/  adaptadores de SAÍDA: localStorage, WebCrypto, │
   │                      WebAuthn, planilhas (CSV/ZIP/XLSX), download,  │
   │                      relógio, id, PWA, dados de demonstração        │
   └─────────────────────────────────────────────────────────────────────┘
   src/compat/globais-legado.js   ponte TEMPORÁRIA para os testes e2e (D9)
   sw.js (raiz)                    o escopo do SW precisa continuar ./
```

**Regra de dependência (verificada por ferramenta, D11):**

| Camada | Pode importar | Não pode |
|---|---|---|
| `domain` | só `domain` | `application`, `infrastructure`, `ui`, `compat`; e não pode tocar `window`, `document`, `localStorage`, `navigator`, `crypto`, `Date.now()`/`new Date()` sem argumento, `matchMedia`, `location` |
| `application` | `domain`, `application` | `infrastructure`, `ui`, `compat`; nenhuma API de navegador |
| `infrastructure` | `domain`, `application` (para estender as portas) | `ui`, `compat` |
| `ui` | `application`, `domain` (só value objects, catálogos e formatadores puros) | `infrastructure` (recebe tudo por injeção) |
| `program.js` | tudo | é o único lugar que conhece as implementações concretas |
| `compat` | tudo (é um adaptador de teste) | ninguém importa `compat` além do `program.js` |

**Por quê:** é a regra do workspace (`AGENTS.md` §4, Hexagonal) e resolve os três acoplamentos medidos na seção 1.1. O domínio sem navegador é o que permite teste unitário em Node e, no futuro, reaproveitar as regras na sincronização do ADR-001.

### D2. ES modules nativos, sem build

- `index.html`: `<script type="module" src="src/program.js"></script>` no lugar de `<script src="app.js">`.
- **Proibido:** `import()` dinâmico (o SHELL precisa ser determinístico para o offline), top-level `await` no `program.js` e em qualquer módulo importado no boot (mudaria o momento em que `db` existe, e os testes esperam por ele), import maps (CSP e Safari antigo), CDN.
- Extensão `.js` em tudo (o GitHub Pages e o `http.server` servem como `text/javascript`, conferido). Imports sempre com caminho relativo e extensão (`'./dinheiro.js'`).
- Módulos já são `strict`: o `'use strict'` do topo sai.
- `<link rel="modulepreload">`: **não** na 0.9.0 (o SW já elimina a cascata a partir da segunda abertura). Fica como otimização se a primeira abertura medir mal (ver R2).

### D3. Orientação a objeto sem mudar o formato dos dados

O estado persistido **continua sendo um objeto simples** (o `db` de hoje, esquema v5). A orientação a objeto entra assim:

| Tipo | O que é | Exemplo | Mutável? |
|---|---|---|---|
| **Value object** | classe imutável (`Object.freeze`) com igualdade por valor e fábricas estáticas | `Dinheiro` (centavos), `DataISO`, `Hora`, `Telefone`, `Percentual`, `PeriodoComissao`, `HorarioFuncionamento` | não |
| **Entidade** | classe que **envolve o registro** (mesma referência, não copia) e expõe comportamento; grava de volta no próprio registro, campo a campo | `new Agendamento(registro).remarcar(...)`, `.estaAberto`, `.fim` | sim, no registro |
| **Serviço de domínio** | classe sem estado próprio que recebe o estado por um provedor e aplica uma regra que envolve várias entidades | `AgendaService`, `FechamentoService`, `EstornoService`, `ComissoesService` | muta o estado recebido |
| **Política** | classe pura de decisão | `PoliticaDeConflito`, `PoliticaDePin`, `CalculoDeComissao` | não |
| **Caso de uso** | classe da aplicação, um por intenção do usuário, método único `executar(entrada)`; abre a unidade de trabalho, chama o domínio, emite eventos | `FecharComandaUseCase` | não |
| **Porta** | classe base abstrata (métodos lançam `ErroNaoImplementado`) com JSDoc do contrato | `RepositorioEstadoPort`, `CofreBloqueioPort`, `CriptoPort` | n/a |
| **Adaptador** | `extends` da porta, fala com o navegador | `LocalStorageRepositorioEstado` | n/a |

**Por que a entidade envolve o registro em vez de virar o registro:** hoje `tx()` faz `JSON.parse(JSON.stringify(db))` para desfazer, o validador devolve objetos simples, os testes gravam objetos simples direto em `db.agendamentos` e esperam que as regras funcionem sobre eles. Se o estado guardasse instâncias de classe, cada leitura e gravação precisaria hidratar e desidratar, e qualquer campo esquecido nessa conversão mudaria o backup da Fabiane sem aviso. Envolvendo o registro, o formato é garantido por construção: **o domínio nunca cria um campo que o `ESQUEMA` v5 não tenha, e a ordem dos campos dos registros novos é a do `ESQUEMA`**.

**Custo aceito:** o encapsulamento não é total (o registro continua acessível por quem tem o estado). A mitigação é de convenção e de revisão: só serviços de domínio mutam o estado, e só dentro de `UnidadeDeTrabalho.executar()`.

### D4. Injeção de dependência manual no `program.js`

Sem container. Cada classe recebe as dependências no construtor (objeto nomeado: `new FechamentoService({estado, relogio, ids})`). O `program.js` instancia na ordem: adaptadores, estado e unidade de trabalho, serviços de domínio, casos de uso, consultas, UI, ponte, boot. É o "D" do SOLID sem biblioteca.

O que o domínio precisa do ambiente vira **interface do próprio domínio** (`Relogio`, `GeradorDeId` em `domain/compartilhado/`), implementada na infraestrutura. Assim o domínio fica testável com relógio fixo e ids previsíveis, e não depende da camada de aplicação.

### D5. Portas como classes base abstratas

```js
// src/application/ports/repositorio-estado.port.js
export class RepositorioEstadoPort {
  /** @returns {{estado: object, rev: number} | {bloqueio: {motivo: 'storage'|'dados', raw: string|null, erro: string, resgate: string|null}}} */
  carregar() { throw new ErroNaoImplementado('RepositorioEstadoPort.carregar'); }
  /** @returns {'ok'|'conflito-aba'|'falhou'} */
  gravar(estado) { throw new ErroNaoImplementado('RepositorioEstadoPort.gravar'); }
}
```

Duplas de teste estendem a mesma classe (`class RepositorioEmMemoria extends RepositorioEstadoPort`). Isso dá o "L" (substituição) e o "I" (portas pequenas, uma por necessidade) do SOLID.

### D6. Eventos de domínio e `EventBus`

- `EventBus` síncrono, em `src/application/eventos/event-bus.js`: `on(nome, handler) → desinscrever()`, `emit(evento)`. Um handler que lança erro é registrado no `console.error` e **não** interrompe os outros nem o caso de uso.
- `EventoDeDominio`: `{nome, dados, ocorridoEm}` congelado. `ocorridoEm` vem do `Relogio`.
- **Nome:** `contexto.fato-no-participio`, minúsculo, PT-BR, com hífen: `agendamento.criado`, `agendamento.remarcado`, `agendamento.status-alterado`, `bloqueio.salvo`, `fechamento.realizado`, `fechamento.quitado`, `estorno.registrado`, `comissao.paga`, `estado.gravado`, `estado.gravacao-falhou`, `estado.alterado-em-outra-aba`, `estado.substituido` (restaurar, demo, apagar), `backup.exportado`, `app.trancado`, `app.liberado`. Todos em `src/application/eventos/nomes-eventos.js` como constantes congeladas (`EVENTOS.FECHAMENTO_REALIZADO`); ninguém escreve o texto solto.
- **Regra:** o caso de uso emite **depois** que a unidade de trabalho gravou. Rollback nunca vaza evento.
- **Escopo na 0.9.0:** o barramento substitui os acoplamentos **entre camadas** (persistência chamando `renderSafe`/`toast`/`renderAlertas`; lembrete de backup; tranca). Os `render()` explícitos que cada formulário já faz continuam explícitos no controlador. Trocar todo redesenho por evento mudaria a ordem de foco e rolagem (U-20, U-28), e isso é risco sem ganho agora.
- **Não confundir** com as ações da tela (`data-act`, `data-form`): essas continuam com os nomes atuais, porque os testes e2e e o CSS dependem delas.

### D7. Convenções de nomes

| Item | Regra | Exemplo |
|---|---|---|
| Linguagem | **Vocabulário de negócio em português** (linguagem ubíqua: é a das RN, dos campos gravados e dos testes); sufixo do papel arquitetural em inglês, que é o jargão do time | `FechamentoService`, `FecharComandaUseCase`, `CriptoPort`, `LocalStorageRepositorioEstado` |
| Arquivo | `kebab-case`, sufixo do papel antes de `.js` | `fechar-comanda.use-case.js`, `repositorio-estado.port.js`, `local-storage-repositorio-estado.adapter.js`, `agenda.view.js`, `estorno.dialog.js`, `formularios.controller.js` |
| Classe | `PascalCase`, uma classe pública por arquivo (exceto value objects pequenos do mesmo assunto) | `HorarioFuncionamento` |
| Método e variável | `camelCase`, verbo no infinitivo para comando (`fechar`, `estornar`), substantivo ou `estaX`/`temX` para leitura | `saldoEstornavel(f)`, `estaAberto` |
| Constante de módulo | `UPPER_SNAKE` | `LIMITE_DINHEIRO`, `SCHEMA` |
| Privado | campo `#privado` nas classes novas | `#estado` |
| Erro | `ErroDeDominio(msg, {campo})` substitui `falha()`; `DadosInvalidos` e `ErroBackup` mantêm o nome (os testes os usam) | |
| Evento | ver D6 | `estorno.registrado` |
| Caso de uso | `VerboSubstantivoUseCase`, método único `executar(entrada)` | `PagarComissoesUseCase.executar({profId, forma, valor, obs})` |
| Mensagem ao usuário | **o texto atual, caractere por caractere** | |

### D8. Service worker e versão

- `sw.js` **continua na raiz** (o escopo precisa ser `./`) e o `SHELL` **continua um array literal** de `'./…'` (os testes `t4` e `t17` leem o `sw.js` com expressão regular, e o `verifica-versao.mjs` também). Ele passa a listar `./src/program.js` e **todos** os arquivos `./src/**/*.js`, em ordem alfabética por caminho, e deixa de listar `./app.js`.
- A estratégia não muda: cache-first, `cache: 'reload'` na instalação, prefixo `zion-agenda-`, escopo e `!url.search`. Requisições de módulo são `GET` da mesma origem com `type === 'basic'`, então caem no mesmo caminho.
- A instalação usa `addAll`, que é atômico: se um módulo falhar, o SW novo não instala e a Fabiane continua na versão anterior inteira (nunca meio app novo, meio velho).
- **Versão:** a fonte única passa a ser `export const APP_VERSION = '0.9.0';` em `src/program.js` (o `program.js` injeta a versão em quem precisa: tela Sobre, cabeçalho do backup cifrado). Ninguém importa o `program.js`, o que evita import circular.
- `tools/verifica-versao.mjs` passa a: ler `APP_VERSION` de `src/program.js`; exigir `index.html`, `src/program.js` e `app.css` no SHELL; **exigir que todo `src/**/*.js` esteja no SHELL e que todo item do SHELL exista**; reprovar se `app.js` voltar a existir na raiz.
- `package.json` **sem** campo `version` (ver D10): não cria um quarto ponto de versão.

### D9. Ponte de compatibilidade com os testes e2e (temporária)

`src/compat/globais-legado.js` define em `globalThis` os nomes que os testes usam hoje, ligados aos objetos novos:

- **Funções:** alias com a **mesma semântica de hoje**. Ex.: `fechar(args)` chama `FechamentoService.fechar(args)` sobre o estado atual **sem gravar** (como hoje; o teste é quem chama `save()` ou `tx()`). `tx(fn)` chama `UnidadeDeTrabalho.executar(fn)`. `save()` chama `UnidadeDeTrabalho.salvar()`.
- **Estado:** propriedades com `get`/`set` (`Object.defineProperty(globalThis, 'db', {get, set})`), para que `db = emptyDb()` e `db.agendamentos = [...]` continuem funcionando (o `Runtime.evaluate` roda em modo não estrito: atribuir a um nome não declarado chama o setter do objeto global). Vale para `db`, `locked`, `bloqueado`, `revCarregada`, `saveFailed`, `lembreteAdiado`, `filtroProfs`, `ultimaAtividade`, `deferredPrompt`, `persistente`, `exportPendente`, `planTipoAtivo`, `fechForm`, `route`, `segMem`, `SEGURANCA`, `dlg`.
- **Constantes:** `APP_VERSION`, `SCHEMA`, `KEY`, `FORMAS`, `ESQUEMA`, `MIGRACOES`, `ID_RE`, `V`, `SEG_PIN_ITER`, `SEG_FORMS`.
- A lista completa e o comando que a gera estão na SPEC-001, seção 6.

**Por que expor sempre, e não só em modo de teste:** os testes abrem o `index.html` de produção, sem parâmetro. Hoje esses ~145 nomes **já são globais** (script clássico), então a ponte não aumenta a superfície exposta a outro script da página. **Não** é feature: é dívida com prazo. **Plano de saída:** na 0.10.0 os testes passam a usar um único objeto `globalThis.__zion` (casos de uso e consultas), a ponte de nomes soltos sai e o Pedro revisa o que fica exposto.

### D10. Testes unitários com `node --test`

- `package.json` na raiz: `{"private": true, "type": "module", "scripts": {"test:unit": "node --test testes/unit/"}}`. Sem dependências e sem `version`. **Motivo:** sem ele, o Node 20 trata `src/*.js` como CommonJS e o `import` falha. Conferido em 03/12/2026 com Node v20.20.2: `node --test testes/unit/` roda os `*.test.js` da pasta com `type: module`.
- Testes em `testes/unit/<camada>/<assunto>.test.js`, com `node:test` e `node:assert/strict`. Escopo: **domínio inteiro e casos de uso** com duplas em memória (`RepositorioEmMemoria`, `RelogioFixo`, `IdsSequenciais`, `CriptoNode` sobre o `globalThis.crypto` do Node). A UI continua coberta pelos e2e.
- `testes/rodar.sh` ganha uma etapa que roda `node --test testes/unit/` antes do e2e (falhou, não sobe o Chrome).
- **Casos de ouro:** os exemplos numéricos do `REGRAS.md` (RN-06, RN-08, RN-10, RN-32, RN-35) e os backups v1 a v5 viram testes de tabela. Um backup v5 gerado pela 0.8.0, validado pela 0.9.0 e serializado de novo, precisa dar o mesmo texto.

### D11. Regra de dependência verificada

`tools/verifica-camadas.mjs` (Node puro, sem dependência): lê os `import` de cada `src/**/*.js`, reprova import que fere a tabela do D1, e procura `window.`, `document.`, `localStorage`, `navigator.`, `location.`, `matchMedia`, `new Date()` sem argumento e `Date.now()` em `src/domain/**` e `src/application/**`. Também reprova **import circular**. Roda junto com o `verifica-versao.mjs`, antes de qualquer commit.

### D12. Migração em etapas, com o app funcionando em todas

Estrangulamento (strangler fig): a etapa 1 só troca o carregamento (o `app.js` inteiro vira um módulo legado com a ponte); cada etapa seguinte **move** um bloco para o lugar definitivo, importa de volta no legado e roda **e2e inteiro + unitários + os dois verificadores**. A última etapa apaga o legado. Detalhes, ordem e estimativas: SPEC-001.

---

## 3. Alternativas consideradas

| Alternativa | Prós | Contras | Veredito |
|---|---|---|---|
| **A. ES modules nativos, hexagonal, estado em objeto simples (escolhida)** | Sem build e sem dependência; roda no Pages e offline; formato dos dados garantido; domínio testável em Node | ~75 arquivos no SHELL; primeira abertura faz mais requisições; `file://` deixa de abrir; ponte temporária para os testes | **Aceita** |
| B. Vários scripts clássicos com um namespace global (`window.ZION.dominio...`) | Zero mudança de carregamento; `file://` continua | Ordem dos `<script>` vira contrato frágil; não há isolamento real (tudo global); sem `import` não dá para testar o domínio em Node sem gambiarra; não atende "lógica em `src/` com camadas" de verdade | Recusada |
| C. Bundler (esbuild/Vite/Rollup) gerando um arquivo | Um arquivo no SHELL; minificação | Introduz build e `node_modules`, contra C3 e `AGENTS.md` §4; o que se publica deixa de ser o que se lê; o João teria que manter a ferramenta | Recusada |
| D. TypeScript | Tipos de verdade | Exige compilação (build), contra C3. JSDoc com `// @ts-check` dá parte do ganho sem build e fica como opção futura | Recusada (JSDoc como meio-termo) |
| E. Framework (React, Lit, Preact) | Componentes prontos | Dependência externa, reescrita de toda a UI e risco alto de regressão de foco e acessibilidade (U-18 a U-28) numa refatoração que não pode mudar nada | Recusada |
| F. Entidades ricas que **são** o registro (hidratar e desidratar) | OO "pura" | Cada leitura e gravação converte; campo esquecido muda o backup; quebra `tx()`, o validador e os testes que gravam objeto simples | Recusada (D3) |
| G. Manter `app.js` único e só organizar em classes | Pouco trabalho | Não atende o pedido (`src/`, camadas, `program.js`) | Recusada |

---

## 4. Consequências

### Positivas

- O domínio (RN-01 a RN-47) fica **testável em milissegundos** no Node, sem Chrome. Hoje uma regra de comissão só é verificada pela tela.
- **SRP:** cada arquivo tem um motivo para mudar. O `submit` de 180 linhas vira controladores finos que chamam casos de uso.
- **OCP:** trocar `localStorage` por IndexedDB, ou ligar a sincronização do ADR-001, é escrever outro adaptador da mesma porta, sem tocar no domínio.
- A regra de dependência e o SHELL passam a ser **verificados por ferramenta**, não por revisão.
- A documentação de arquitetura (`docs/arquitetura/`) passa a ter um mapa estável: regra de negócio → classe → teste.

### Negativas e riscos

| # | Risco | Prob. | Impacto | Mitigação |
|---|---|---|---|---|
| R1 | **Abrir o `index.html` direto do disco (`file://`) deixa de funcionar** (navegador bloqueia módulo em `file://`) | certa | baixo | Ninguém usa assim hoje: o README já manda rodar com `python3 -m http.server`. Atualizar README e MANUAL |
| R2 | Primeira abertura faz ~75 requisições em vez de 1 | certa | baixo | HTTP/2 do GitHub Pages; a partir da segunda abertura tudo sai do cache do SW. Se a medição em 4G passar de 3 s, entra `modulepreload` |
| R3 | Módulo esquecido no SHELL quebra o offline | média | **alto** | `verifica-versao.mjs` reprova (D8); `t4_sw.py` já confere o cache contra o SHELL; teste offline no fim de cada etapa |
| R4 | Ponte global incompleta ou com semântica diferente quebra testes e2e | alta no início | médio | Lista gerada por comando (SPEC-001 §6); a etapa 1 roda a suíte inteira antes de mover qualquer regra |
| R5 | Regressão de comportamento escondida na mudança | média | **alto** | Etapas pequenas; e2e inteiro por etapa; casos de ouro; Thiago valida etapa a etapa; Cristovon audita antes de publicar |
| R6 | Mudança no momento da inicialização (módulo é `defer`) | baixa | médio | Sem top-level `await`; os testes já esperam por estado (`typeof db`), não por tempo |
| R7 | `gh-pages:/hom/` é uma cópia do shell: esquecer de copiar `src/` quebra a homologação | média | médio | Roteiro de publicação na SPEC-001 §9; publicar copiando a lista do SHELL, não à mão |
| R8 | A ponte mantém ~145 nomes globais | certa | baixo (igual a hoje) | Prazo de saída na 0.10.0 (D9); Pedro revisa |
| R9 | Esforço grande para um sprint só (~73 SP na SPEC-001) | alta | médio | Etapas independentes e publicáveis; dá para parar depois de qualquer etapa com o app íntegro |
| R10 | `package.json` publicado por engano | baixa | baixo | Entra na lista de "não publicar" do README |
| R11 | `docs/` não está no git: este ADR e a SPEC podem se perder | média | médio | Recomendo versionar `docs/` (decisão do Celso, seção 5) |

### O que **não** muda

Formato de dados e backup; chaves de `localStorage`; CSP; `manifest.webmanifest`; `app.css`; textos; `data-act`/`data-form`/`id`s/classes; estratégia do SW; regras de negócio; XFAILs conhecidos (serviço duplicado, NB-01), que continuam como pendência.

---

## 5. Decisões que pedem o Celso

1. **Aceitar o ADR-002** como está (em especial D3, D7 e D9).
2. **SemVer 0.9.0 (MINOR).** Refatoração sem funcionalidade nova seria, a rigor, PATCH. Proponho MINOR porque muda o conjunto de arquivos publicados (o ponto de entrada e o SHELL inteiro), traz infraestrutura nova de teste e é a base de uma série de entregas. Se preferir PATCH, é 0.8.1, sem outra mudança no plano.
3. **Versionar `docs/`** no repositório (hoje está fora do git, junto com o ADR-001).

## 6. Revisão

Revisar ao fim da etapa 12 da SPEC-001 (remoção do legado e da ponte de nomes soltos) ou em 2027-02-01. Gatilhos para revisar antes: a primeira abertura medida passa de 3 s em 4G (R2); o ADR-001 for aceito (a porta `RepositorioEstadoPort` vira o ponto de sincronização).
