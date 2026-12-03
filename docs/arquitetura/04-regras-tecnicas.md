---
tipo: documentacao-arquitetura
secao: 4 - Regras técnicas
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente a partir da 0.9.0 (ADR-002)
---

# 4. Regras técnicas

Regras que todo código do ZION segue. As que são verificadas por ferramenta estão marcadas com **[auto]**.

## 4.1 Estrutura e dependências

| # | Regra |
|---|---|
| RT-01 | Toda a lógica fica em `src/`. Na raiz só a casca (`index.html`, `sw.js`, `app.css`, manifesto, ícones, fontes). **[auto]** `verifica-versao.mjs` reprova `app.js` na raiz |
| RT-02 | Regra de dependência: `ui → application → domain`; `infrastructure → application/domain`; só `program.js` conhece os concretos; só `program.js` importa `compat/`. **[auto]** `verifica-camadas.mjs` |
| RT-03 | `src/domain/` e `src/application/` não usam API de navegador (`window`, `document`, `localStorage`, `navigator`, `location`, `matchMedia`, `crypto`) nem relógio real (`Date.now()`, `new Date()` sem argumento). Relógio e id entram pelas interfaces `Relogio` e `GeradorDeId`. **[auto]** |
| RT-04 | Sem import circular. **[auto]** |
| RT-05 | ES modules nativos, extensão `.js`, import relativo com extensão. Proibidos: `import()` dinâmico, top-level `await`, import maps, CDN, bundler, `node_modules` |
| RT-06 | Sem dependência externa. O `package.json` existe só para `"type": "module"` e o script `test:unit`; não tem `dependencies` nem `version` |

## 4.2 Classes, objetos e nomes

| # | Regra |
|---|---|
| RT-07 | Vocabulário de negócio em português (o das RN e dos campos gravados); sufixo de papel em inglês: `…Service`, `…UseCase`, `…Port`, `…Adapter` (ADR-002 D7) |
| RT-08 | Arquivo em `kebab-case` com o papel antes do `.js`: `*.service.js`, `*.use-case.js`, `*.port.js`, `*.adapter.js`, `*.view.js`, `*.dialog.js`, `*.controller.js`, `*.test.js` |
| RT-09 | Uma classe pública por arquivo (value objects pequenos do mesmo assunto podem dividir arquivo). Campos privados com `#` |
| RT-10 | **Value object** é imutável (`Object.freeze`) e se cria por fábrica estática que valida |
| RT-11 | **Entidade envolve o registro** (mesma referência) e muta campo a campo; nunca guarda instância de classe dentro do estado |
| RT-12 | **Serviço de domínio** lê o estado por um provedor (`estado.db`) **a cada chamada**; nunca guarda a referência do `db` |
| RT-13 | **Caso de uso** tem um método público, `executar(entrada)`; abre a `UnidadeDeTrabalho`, chama o domínio e emite eventos **depois** de gravar |
| RT-14 | **Porta** é classe base abstrata cujos métodos lançam `ErroNaoImplementado`; adaptador e dupla de teste fazem `extends` |
| RT-15 | Injeção pelo construtor, com objeto nomeado (`new X({estado, relogio})`). Sem container, sem singleton global |
| RT-16 | Controlador da UI é fino: lê o formulário, pede confirmação de tela, chama **um** caso de uso, mostra o resultado. Nada de regra de negócio no controlador |
| RT-17 | Ações da tela por **mapa** (`{acao: handler}`), não `switch`. Ação nova é entrada nova (OCP) |

## 4.3 Eventos

| # | Regra |
|---|---|
| RT-18 | Nome `contexto.fato-no-participio`, minúsculo, com hífen (`estorno.registrado`). Só por constante de `EVENTOS`, nunca texto solto |
| RT-19 | Evento é `EventoDeDominio` congelado: `{nome, dados, ocorridoEm}`. `dados` leva ids e valores mínimos, nunca o registro inteiro nem dado pessoal além do id |
| RT-20 | Emitir só depois da gravação bem-sucedida. Handler com erro é registrado e não derruba os outros |
| RT-21 | `data-act`, `data-form`, `data-act-input`, `data-act-change` são **ações de tela**, não eventos de domínio; os nomes atuais não mudam (testes e CSS dependem deles) |

## 4.4 Dados e dinheiro

| # | Regra |
|---|---|
| RT-22 | Todo cálculo de dinheiro em **centavos inteiros** (`Dinheiro`); rateios em `BigInt`; gravação em reais com 2 casas |
| RT-23 | Limites: dinheiro até R$ 1.000.000.000,00; preço de serviço e de agendamento até R$ 1.000.000,00 |
| RT-24 | O formato persistido é o do esquema **v5**. Mudar formato exige: nova versão de esquema, migração em `MIGRACOES`, cópia automática antes de migrar, teste de backup antigo, ADR |
| RT-25 | A ordem dos campos dos registros novos é a do `ESQUEMA` |
| RT-26 | Toda entrada externa (backup, planilha, rota, `localStorage`) passa por validação **inteira** antes de ser usada; chaves `__proto__`, `constructor` e `prototype` são recusadas; dicionários consultados com `Object.hasOwn` |
| RT-27 | Base ilegível **nunca** é substituída por dados de exemplo nem por base vazia sem ação explícita; o texto original vai para `zion-agenda.corrompido.*` e as gravações ficam bloqueadas |
| RT-28 | Toda gravação passa pela `UnidadeDeTrabalho` (atômica: regra que falha ou gravação que falha desfaz a memória); cada gravação leva a revisão e recusa sobrescrever outra aba |
| RT-29 | Operação destrutiva (restaurar, demo, apagar tudo, importar planilha, migrar esquema) guarda antes a cópia automática em `zion-agenda.bak` |
| RT-30 | Limites de arquivo: backup até 20 MB; planilha até 10 MB, 50.000 linhas, 200 entradas de ZIP, 15 MB de XML descompactado |

## 4.5 Segurança

| # | Regra |
|---|---|
| RT-31 | Todo valor interpolado em HTML passa por `esc`; cor por `hex`; seletor por `attrSel` |
| RT-32 | CSP do `index.html` sem `unsafe-inline` em script; nenhum script inline; nada de fora da origem |
| RT-33 | Todo `input type="password"` tem o botão de mostrar/ocultar com ícone SVG `eye`/`eye-off` (regra do workspace) |
| RT-34 | Ícones só SVG (padrão Lucide, `currentColor`); **nenhum emoji** no código, nas telas ou nos arquivos do SHELL |
| RT-35 | Aleatoriedade só por `crypto.getRandomValues` (ids, sal, IV, challenge) |
| RT-36 | O verificador do PIN e o estado do bloqueio nunca entram nos dados nem no backup; o PIN e a senha do backup nunca são gravados em claro; diálogos de senha limpam os campos ao fechar |
| RT-37 | Nenhuma mudança em cripto, PIN, biometria ou backup cifrado sem revisão do Pedro |

## 4.6 Interface e acessibilidade

| # | Regra |
|---|---|
| RT-38 | Tokens do `design-tokens.md`; mobile-first; funciona em 320 px; contraste AA |
| RT-39 | Navegação e diálogos operáveis por teclado; foco devolvido depois de redesenhar (U-20) e levado ao conteúdo novo ao trocar de tela (U-28); erro de formulário com `aria-invalid` e foco no campo (U-27) |
| RT-40 | Toda mensagem ao usuário em português simples; textos existentes não mudam numa refatoração |

## 4.7 Versão, cache e publicação

| # | Regra |
|---|---|
| RT-41 | SemVer: `fix` sobe PATCH, `feat` sobe MINOR, quebra sobe MAJOR. Versão única em `src/program.js` (`APP_VERSION`), `sw.js` (`VERSION`), README ("Versão atual") e seção no CHANGELOG. **[auto]** `verifica-versao.mjs` |
| RT-42 | O `SHELL` do `sw.js` é array literal e lista **todo** `src/**/*.js`. **[auto]** |
| RT-43 | Mudou arquivo do SHELL, sobe a versão (invalida o cache) |
| RT-44 | Publica-se só o SHELL e o `sw.js`; homologação em `/hom/` com a mesma lista; produção só com o go do Cristovon; e-mail de resumo ao Celso ao publicar em homologação |

## 4.8 Testes

| # | Regra |
|---|---|
| RT-45 | Domínio e casos de uso com teste unitário `node --test`, sem dependência, com duplas que estendem as portas |
| RT-46 | Teste espera por **estado**, nunca por tempo |
| RT-47 | Antes de commit: unitários, e2e do que foi tocado (suíte inteira por etapa da SPEC-001), `verifica-versao` e `verifica-camadas` |

---
Anterior: [3. Regras de negócio](03-regras-de-negocio.md) · Próxima: [5. Casos de uso](05-casos-de-uso.md)
