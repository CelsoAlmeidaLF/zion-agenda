# ZION Agenda · PWA

> Agenda de atendimentos, comandas, caixa e comissões para estúdios de beleza e salões.

Aplicação de página única (SPA) instalável (*Progressive Web App*), desenvolvida em HTML5, CSS3 moderno e JavaScript puro (sem frameworks nem build), operando em arquitetura **Local-First**: sem servidor, sem telemetria e sem recursos externos (a fonte Nunito Sans é hospedada em `fonts/`, licença OFL).

Versão atual: **v0.2.0**

## Demonstração Online
Acesse a versão em produção via GitHub Pages:
**[https://celsoalmeidalf.github.io/zion-agenda/](https://celsoalmeidalf.github.io/zion-agenda/)**

---

## Funcionalidades
- **Agenda em Grade:** Visualização por dia com colunas por profissional e intervalos de 30 minutos.
- **Comandas e Atendimentos:** Abertura, inclusão de múltiplos serviços e acompanhamento de status.
- **Caixa Diário e Fechamento:** Controle de entradas, saídas, descontos, gorjetas e saldo inicial.
- **Cálculo de Comissões:** Percentual configurável por profissional com baixa de pagamentos.
- **Cadastro Completo:** Clientes com histórico de agendamentos e catálogo de serviços.
- **Local-First & Offline:** Totalmente funcional sem conexão via Service Worker e persistência local (`localStorage`, chave `zion-agenda.v1`, com pedido de armazenamento persistente).
- **Backup e Restauração:** Exportação e importação integral da base em arquivo JSON. A importação valida o arquivo inteiro (esquema, tipos, cor, ids, referências) antes de tocar nos dados, guarda uma cópia automática da base atual e reverte se a tela não renderizar. Aviso discreto quando o último backup tem mais de 7 dias.
- **Proteção contra perda de dados:** se a leitura dos dados falhar, o app NÃO cria dados de exemplo: preserva o texto original, avisa e oferece exportá-lo. Falha de gravação desfaz a alteração e mostra aviso fixo.
- **Primeira abertura vazia:** o nome do estabelecimento (padrão ZION) e de quem usa o app são editáveis no menu e entram em "Por:" nos lançamentos.
- **Dinheiro em centavos:** cálculos de fechamento, caixa e comissão usam centavos inteiros (o rateio de gorjeta/comissão não perde centavo).

### Modo demonstração
Dados fictícios só carregam abrindo o app com `?demo=1` (pede confirmação e guarda cópia automática antes se já houver dados). Não há botão no menu.

### Segurança
CSP restritiva em `<meta>` (sem script inline, `connect-src 'self'`), todo valor interpolado em HTML é escapado, rotas e datas são validadas. Limitação: GitHub Pages não permite cabeçalhos HTTP próprios, então `frame-ancestors` não vale. Os dados continuam em claro no `localStorage` da origem.

### Verificação de versão
`node tools/verifica-versao.mjs` confere que `APP_VERSION` (app.js), `VERSION` (sw.js) e este README estão iguais e que todo arquivo do SHELL do Service Worker existe. Regra de release: mudou arquivo do SHELL, sobe a versão nos três lugares.

---

## Design System
Especificação visual baseada no documento [design-tokens.md](design-tokens.md):
- **Paleta de Marca:** Magenta (`#c2255c`) e Azul de Ação (`#1c6fd1`).
- **Tipografia:** Nunito Sans (pesos 400 a 900).
- **Iconografia:** Vetorial SVG em padrão Lucide (24x24).
