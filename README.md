# ZION Agenda

Agenda de atendimentos, comandas, caixa e comissões do estúdio da **Fabiane** (ZION). App feito sob medida para ela pela Systekna. Não é a agenda genérica (Studio Agenda, `05. STK-CRM-AGENDA/agenda`), que é outro produto e tem outras regras.

Versão atual: **v0.17.0**

- No ar: [celsoalmeidalf.github.io/zion-agenda](https://celsoalmeidalf.github.io/zion-agenda/)
- Repositório: `CelsoAlmeidaLF/zion-agenda`
- O que mudou em cada versão: [CHANGELOG.md](CHANGELOG.md)
- Manual rápido para a Fabiane (backup, trocar de celular, tela de recuperação, PIN e senha do backup): [MANUAL.md](MANUAL.md)
- Regras de negócio: [REGRAS.md](REGRAS.md)
- Cores, fontes e medidas: [design-tokens.md](design-tokens.md)

---

## O que o app faz

- **Agenda do dia em grade**, com uma coluna por profissional e o horário de funcionamento definido em Configurações (por dia da semana, com almoço e grade de 15, 30 ou 60 min). O app não deixa marcar horário que se sobreponha a outro, fora do expediente, na folga ou almoço fixos do profissional ou num bloqueio. Agendamentos podem ser editados e remarcados; data que já passou é permitida, com confirmação.
- **Comanda e fechamento:** junta os atendimentos do cliente no dia, aplica desconto e recebe em Pix, dinheiro, crédito, débito ou crédito do cliente. Também dá para fechar "pendente" e receber depois.
- **Caixa do dia:** valor inicial, entradas, saídas e saldo por forma de pagamento.
- **Comissões:** percentual por profissional, com percentual próprio por serviço, calculado em centavos. É só o percentual sobre o serviço: o ZION não tem gorjeta. Pagamento com valor livre e periodicidade (semanal, quinzenal ou mensal) em Configurações. No estorno, o gestor decide quanto de comissão cada profissional devolve.
- **Cadastros:** clientes (com histórico e saldo), profissionais e serviços. O profissional tem **serviços que faz** (o mesmo vínculo de "Quem executa" do serviço, nos dois sentidos) e almoço escolhido entre os horários da grade de Configurações (RN-47).
- **Funciona sem internet** depois da primeira abertura.

- **Segurança (v0.5.0):** bloqueio do app com PIN de 6 números (e biometria do celular como atalho), tempo até bloquear e **backup com senha** (AES-256), em Configurações > Privacidade e Segurança. O PIN é uma tranca de tela: **não cifra os dados guardados** (ver REGRAS RN-41).

O que ele **não** tem (diferente da agenda genérica): permissões por profissional, criptografia dos dados guardados no aparelho (só o backup pode ser cifrado), pagamento dividido em várias formas, etapas do atendimento editáveis, e uso em mais de um aparelho ao mesmo tempo.

---

## Como instalar

O app é um site que pode ser instalado como aplicativo (PWA). Não precisa de loja.

- **Android (Chrome):** abra o endereço acima, toque no menu de três pontos e depois em "Instalar app" ou "Adicionar à tela inicial".
- **iPhone (Safari):** abra o endereço, toque em Compartilhar e depois em "Adicionar à Tela de Início". No iPhone, use sempre pelo ícone instalado. O Safari pode apagar dados de sites que ficam muito tempo sem uso.
- **Computador (Chrome ou Edge):** abra o endereço e clique no ícone de instalar na barra de endereço.

**Atualizações** chegam sozinhas. Quando houver versão nova, ela vale a partir da próxima abertura do app com internet. Os dados não são apagados na atualização.

---

## Backup: a única proteção contra perda de dados

Os dados ficam **só neste aparelho e neste navegador**. Se o celular quebrar, for trocado ou o navegador limpar os dados do site, tudo se perde, a não ser que exista um backup.

- **Fazer backup:** menu, **Configurações**, seção **Backup**, **Exportar backup**. O arquivo `.json` vai para a pasta de downloads. Guarde uma cópia fora do celular (e-mail para si mesma, Google Drive, computador).
- **Com que frequência:** pelo menos uma vez por semana. O app mostra um aviso quando o último backup passa de 7 dias.
- **Restaurar:** menu, **Configurações**, seção **Backup**, **Importar backup**, e escolha o arquivo. O app confere o arquivo inteiro antes de usar. Se ele estiver estragado, nada muda. Antes de substituir, o app guarda uma cópia automática dos dados atuais no aparelho.
- **Trocar de aparelho:** exporte no aparelho antigo e importe no novo.

> **Atenção:** por padrão o arquivo de backup **não tem senha**: quem tiver o arquivo lê nomes, telefones e valores. Ligue o **backup com senha** em Configurações > Privacidade e Segurança para que ele saia cifrado (AES-256). Se a senha for esquecida, o arquivo não abre para ninguém.

---

## Limites

- **Um aparelho por vez.** Não há sincronização: o que é feito num aparelho não aparece em outro.
- **Espaço:** o navegador reserva cerca de 5 MB para os dados, divididos com outros apps publicados no mesmo endereço (`celsoalmeidalf.github.io`). Num estúdio movimentado, isso pode chegar ao limite com o tempo. Se a gravação falhar, o app desfaz a última alteração e avisa.
- **PIN opcional, mas só tranca a tela:** com o PIN desligado, quem pegar o aparelho desbloqueado vê e altera tudo. Com ele ligado, o app pede o PIN, mas os dados guardados continuam legíveis para quem tiver acesso técnico ao navegador do aparelho. Esquecer o PIN não tem recuperação: é apagar os dados do aparelho e importar um backup.
- **Modo demonstração:** dados fictícios só aparecem abrindo o endereço com `?demo=1`. Não use isso com dados reais.

---

## Privacidade, em linguagem simples

- **O que o app guarda:** nomes e celulares de clientes, observações, agenda, valores recebidos, caixa e comissões.
- **Onde fica:** só no aparelho, no armazenamento do navegador (`localStorage`, chave `zion-agenda.v1`). Nada é enviado para a Systekna nem para ninguém. Não há servidor, propaganda nem rastreamento. A fonte de letra também vem do próprio app, sem buscar nada no Google.
- **Sem criptografia dos dados no aparelho:** os dados ficam legíveis no aparelho (o PIN é só uma tranca de tela). O arquivo de backup pode ser cifrado com senha (opcional). Outro site publicado no mesmo endereço (`celsoalmeidalf.github.io`) conseguiria, em tese, ler esses dados. Por isso o time recomenda um endereço próprio para o ZION (decisão pendente do Celso).
- **Quem responde pelos dados:** o estúdio (LGPD: controlador). A Systekna não recebe nem acessa os dados.
- **Para apagar tudo:** limpe os dados do site nas configurações do navegador ou desinstale o app. Faça um backup antes, se quiser guardar.

---

## Para o time (técnico)

**Estrutura:** SPA em HTML, CSS e JavaScript puros, sem framework e sem build.

| Arquivo | Papel |
|---|---|
| `index.html` | casca da página e CSP em `<meta>` (sem script inline, `connect-src 'self'`) |
| `src/program.js` | ponto de entrada (composition root): liga as camadas e dá o boot; guarda a versão (`APP_VERSION`) |
| `src/` | o app em arquitetura hexagonal, ES modules nativos: `domain/` (regras), `application/` (casos de uso, portas, eventos), `infrastructure/` (localStorage, WebCrypto, planilhas, PWA), `ui/` (telas e eventos) e `compat/` (ponte temporária para os testes e2e). Veja [docs/arquitetura/](docs/arquitetura/README.md) |
| `app.css` | estilos |
| `sw.js` | service worker: cache do shell com prefixo `zion-agenda-` (só apaga caches do próprio ZION) |
| `fonts/` | Nunito Sans local (licença OFL) |
| `package.json` | só `"type": "module"` e o script `test:unit` (sem dependências, sem versão) |
| `tools/verifica-versao.mjs` | confere a versão única e o SHELL do SW (todo `src/**/*.js` precisa estar nele) |
| `tools/verifica-camadas.mjs` | confere a regra de dependência entre camadas e import circular |
| `tools/lista-shell.mjs` | lista (ou reescreve no `sw.js`) os arquivos do SHELL |
| `docs/` | ADR, specs e documentação de arquitetura |
| `testes/unit/` | testes unitários (`node --test`), sem navegador |
| `testes/` | e2e em Chrome headless (ver [testes/README.md](testes/README.md)) |

**Rodar localmente:**

```bash
python3 -m http.server 8080   # na pasta do projeto; abra http://localhost:8080/
```

O app usa ES modules: **abrir o `index.html` direto do disco (`file://`) não funciona** (o navegador bloqueia módulos nesse modo). Use sempre um servidor local, como acima.

**Testes:**

```bash
./testes/rodar.sh                 # unitários + e2e (cerca de 8 min)
./testes/rodar.sh t4_sw.py        # um arquivo
node --test testes/unit/          # só os unitários (domínio e casos de uso)
node tools/verifica-versao.mjs    # versão única e SHELL do SW
node tools/verifica-camadas.mjs   # regra de dependência entre camadas
```

São necessários `python3`, `google-chrome` (ou `CHROME=/caminho`) e `pip install websockets`. As pendências conhecidas aparecem como `XFAIL`, e o significado de cada resultado está em `testes/README.md`.

**Regra de versão:** a versão aparece em quatro lugares que precisam ser iguais: `APP_VERSION` em `src/program.js`, `VERSION` em `sw.js`, a linha "Versão atual" deste README e a seção do `CHANGELOG.md`. Mudou arquivo do SHELL, sobe a versão nos quatro (`node tools/verifica-versao.mjs` confere). Criou ou apagou um módulo em `src/`: rode `node tools/lista-shell.mjs --escrever` para atualizar o SHELL do `sw.js`.

**Publicação (`gh-pages`):** vão para o site só os arquivos do SHELL do `sw.js` (`index.html`, `app.css`, `manifest.webmanifest`, ícones, `fonts/` e todo o `src/`; `node tools/lista-shell.mjs` imprime a lista exata) e o próprio `sw.js`. **Não publique** `README.md`, `MANUAL.md`, `CHANGELOG.md`, `REGRAS.md`, `design-tokens.md`, `package.json`, `docs/`, `testes/` nem `tools/`. O `gh-pages` atual ainda traz `README.md` e `design-tokens.md` antigos, que devem sair na próxima publicação.

**Segurança:** todo valor interpolado em HTML é escapado, e rotas e datas são validadas. O backup é validado por inteiro antes de ser aplicado. Limitação: o GitHub Pages não permite cabeçalhos HTTP próprios, então `frame-ancestors` não vale.
