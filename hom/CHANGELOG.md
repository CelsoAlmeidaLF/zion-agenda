# Changelog — ZION Agenda

Formato inspirado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/). Versão SemVer, uma só para `src/program.js`, `sw.js`, `README.md` e este arquivo (conferida por `node tools/verifica-versao.mjs`).
Os códigos entre parênteses (B-, S-, T-, U-, N-, NB-) são os achados da análise de 26/11/2026 em `.documents/AGENDAS/analise-2026-11-26/`.

## [0.17.0] — 2026-12-04

### Adicionado (`feat`)
- **Recuperação do PIN pelos 4 meios (`SPEC-002+`):**
  1. **8 palavras** (digitação completa ou pelas 4 letras iniciais);
  2. **Hash SHA-256 das 8 palavras** (verificador PBKDF2-SHA256 dedicado `verifHash` em `<prefixo>seg.rec`, aceitando o hash com ou sem espaços/quebras);
  3. **QR Code vetorial ISO/IEC 18004** (exibido na tela de criação/regeneração, incluído vetorialmente no PDF A4, exportável em `.svg` e lido offline via arquivo/imagem ou câmera com `BarcodeDetector`);
  4. **PDF gerado** (importação direta do arquivo `.pdf` na tela de recuperação, extraindo e validando a chave localmente sem servidor).

### Corrigido (`fix`)
- **Persistência completa ao atualizar a página (`F5` / reload):** `SessaoUiNavegador` (`sessionStorage`) preserva a rota ativa, filtro de movimentos do Caixa (`Todos`/`Entradas`/`Saídas`), filtro de profissionais na Agenda, busca de Clientes, comanda selecionada no painel lateral (`#detail`) e posição exata de rolagem (`#view` e `#agendaScroll`), sem puxar o foco para o topo ao destrancar.

## [0.16.1] — 2026-12-04

### Corrigido (`fix`)
- **Design System Tokens & Contraste AA:** adicionados tokens canônicos `--color-danger-text` (`#c0312f`, 5,6:1 AA em `.err`), `--color-brand-soft`, `--warn-bg/bd/fg`, `--paid-bg`, `--space-1..8` e `--touch-min: 44px` em `app.css` e sincronizado `design-tokens.md`.
- **Responsividade multi-tela (Mobile pequeno, Tablet, Notebook e Monitor Grande):**
  - Preservado alvo de toque mínimo `44×44 px` em `.ibtn` (inclusive em telas `<= 360 px`, modo paisagem e botão de valor inicial em Caixa) e em `.daybar .date`.
  - Adicionado breakpoint intermediário `>= 1200 px` (`.wrap` `1120 px`) para monitores grandes `1200–1439 px`.
  - Painel lateral direito de `420 px` (`>= 1440 px`) tornado contextual via `.app.sem-detail`: exibido somente em **Agenda** e **Comandas**, liberando largura total (`.wrap` `1180 px`) em Configurações, Equipe, Serviços, Clientes e Caixa.

## [0.16.0] — 2026-12-04

### Adicionado (`feat`)
- **PDF do Código de Recuperação com as 8 chaves + Hash SHA-256 (`TASK-172`):** a tela do código de recuperação agora oferece o botão **Baixar PDF (chaves + hash SHA-256)** (100% offline, gerador PDF 1.4 puro sem dependências externas em `src/infrastructure/arquivos/pdf-codigo-recuperacao.js`). O documento A4 traz cabeçalho do estúdio/usuária/data/versão, as 8 palavras numeradas em grade legível, o **hash criptográfico SHA-256 completo** (64 hex) + fingerprint curto da chave canônica e os avisos de segurança para impressão.

## [0.15.0] — 2026-12-04

### Adicionado (`feat`)
- **Recuperação do PIN por código de 8 palavras e biometria assinada (SPEC-002):**
  - Ao criar o PIN (`#/pin/novo` ou primeiro acesso), o app gera um código de recuperação de 8 palavras em português (lista BIP-39 PT-BR, 2048 palavras, 88 bits de entropia, verificador PBKDF2-SHA256 600.000 iterações salvo isoladamente em `<prefixo>seg.rec`, nunca no backup), com conferência de 3 posições ou opção "Fazer depois".
  - "Esqueci o PIN" agora oferece 3 saídas em ordem: (1) usar o código de recuperação (rotaciona o código ao concluir), (2) usar a biometria do aparelho com validação criptográfica da assinatura WebAuthn (ES256/RS256, opt-in explícito, sem rotacionar o código e com marcação `viaBio`), e (3) último recurso destrutivo (apagar tudo e importar backup).
  - Tela "Antes de ativar o PIN" revisada com as 4 proteções, 4 caixas de ciência e restauração dos avisos de segurança; faixa de aviso "Foi você?" após cada redefinição de PIN e migração guiada para usuárias que já tinham PIN.
- **Teclado de PIN na tela (pedido do Celso):** o PIN agora é digitado num teclado numérico desenhado pelo app (grade 3x4: 1 a 9, 0, apagar e, na tela de bloqueio, a biometria), com 6 indicadores de dígito e o botão de olho para mostrar os dígitos. O teclado do celular nunca abre: o campo continua com o mesmo `id`, `name` e `data-form`, mas é `readonly` com `inputmode="none"`. No computador, dígitos e Backspace do teclado físico funcionam, e Enter envia. Teclas de 56 px (mínimo 48 px), foco visível, `aria-label` em cada tecla e uma região `aria-live` que diz só "N de 6 dígitos", sem ler o PIN.
- Componente único em `src/ui/shell/teclado-pin.js` (lógica pura em `teclado-pin-logica.js`), usado na tela de bloqueio, nas rotas `#/pin/ativar|novo|trocar|desligar` e no passo do PIN do primeiro acesso, inclusive no "repita o PIN". Vários campos na mesma tela dividem um só teclado; ao completar um campo o próximo fica ativo.
- Ícone `ICON.backspace` (Lucide, SVG).

### Sem mudança
- Segurança (cofre, tentativas, espera depois de 5 erros, texto do "Esqueci o PIN") e mensagens de erro. A senha do backup continua com o teclado normal do celular.
- Testes: o harness e2e (`testes/lib.py`) digita o PIN pelo teclado da tela; asserções de `inputmode` passam de `numeric` para `none`; novo e2e t21.

## [0.14.1] — não publicado

### Corrigido (`fix`)
- **ZA-SEC-08 (segurança, Pedro):** `tools/publicar-hom.mjs` fazia `rmSync` do destino sem guarda (`node tools/publicar-hom.mjs .` apagou a pasta atual numa cópia). Agora recusa a raiz do repositório, qualquer ancestral dela, `/`, a pasta pessoal e pastas com `.git` ou `package.json`; só sobrescreve pasta inexistente, vazia ou marcada com `.zion-hom-gerado` (gravado pelo próprio script). Teste unitário só em pastas temporárias.
- **ZA-SEC-09 (informativo, Pedro):** o `program.js` só honra `__zionAntesDoBoot` em `localhost` e `127.0.0.1`, e lê o gancho uma única vez. O e2e continua usando o gancho (todo o harness roda em localhost).
- **Teste t2 Z07c (Thiago):** a espera fixa depois do reload virou espera de estado (`db` definido e tela renderizada); a falha "db is not defined" sob carga era só temporização do boot com ~140 módulos.

### Alterado (limpeza)
- Comentários de migração removidos do `src/program.js` (app.js, etapa 12, ponte do t17). O sufixo `__impl` (50 ocorrências em `src/ui`) fica como dívida registrada no STATUS: é necessário enquanto o contexto expõe por nome as funções que o e2e substitui.

## [0.14.0] — não publicado

### Alterado (`refactor`, SPEC-001 etapas 10 a 12; sem mudança de comportamento, de texto, de CSS nem do formato de dados e backup)
- **Etapa 10:** casos de uso de agenda, comanda, clientes, equipe, serviços, comissões, caixa, configuração, primeiro acesso, backup (exportar, abrir, restaurar, apagar tudo, começar vazio, demonstração) e importação; consultas de agenda, cadastros, financeiro e sistema; `SessaoDeBloqueio`; dados de demonstração em `infrastructure/demo`; portas e adaptadores de download, planilhas, cifra de backup, contatos, instalação do PWA, armazenamento persistente e service worker. Domínio: `ClientesService.buscar`, `ConfiguracaoService.identificarPrimeiroAcesso`; `ErroBackup` passou para `domain/seguranca`.
- **Etapa 11:** o `app-legado.js` foi dividido em `src/ui/{shell,views,dialogs,controllers}`, com o contexto da UI (`ui/contexto.js`) e o estado de tela (`EstadoDaTela`). `src/program.js` é a composição. Os módulos de UI não importam infraestrutura nem uns aos outros (sem import circular).
- **Etapa 12:** `src/legado/` e `src/compat/` foram removidos. A ponte global dos testes e2e saiu do produto (ZA-SEC-03): agora é `testes/ponte-e2e.js`, carregada pelo harness por meio do gancho `__zionAntesDoBoot`, que o `program.js` espera antes do boot quando existe. `tools/verifica-camadas.mjs` não tem mais exceções.
- O boot carrega mais módulos (cerca de 140); depois da primeira visita o service worker serve tudo do cache.

### Incluído da 0.13.2 e 0.13.3 (já registrado abaixo)
- Fixes ZA-SEC-06, ZA-SEC-07, HOM-01 a HOM-03.

## [0.13.3] — não publicado

### Corrigido (`fix`)
- **HOM-01 (média):** já resolvido pelo `OLD_KEY` por ambiente da 0.13.2: o hom lê, migra e remove só `zion-agenda-hom.antigo`; "Esqueci o PIN" e "Apagar tudo" do hom nunca tocam `studioAgenda.v1`. Coberto pelo e2e t20 S15 (antes XFAIL).
- **HOM-03 (baixa):** `tools/publicar-hom.mjs` gera num diretório temporário ao lado do destino e só move se nada falhou; em falha, o destino não é criado nem alterado.
- **HOM-02 (baixa):** o `document.title` da hom mantém "ZION Agenda (HOMOLOGAÇÃO)" depois de cada render e na tela de bloqueio (`EH_HOMOLOGACAO` no módulo de prefixo).

## [0.13.2] — não publicado

### Corrigido (`fix`)
- **ZA-SEC-06 (segurança, baixa):** a chave antiga `studioAgenda.v1` era a mesma em produção e homologação: o hom podia ler e remover a chave antiga da produção, e o "Esqueci o PIN" do hom apagava `k === OLD_KEY`. A chave antiga agora é por ambiente (`OLD_KEY` em `prefixo-armazenamento.js`; hom: `zion-agenda-hom.antigo`, como na 0.12.0) e `tools/publicar-hom.mjs` falha se sobrar `studioAgenda.v1` na cópia hom.
- **ZA-SEC-07 (informativo):** `tools/publicar-hom.mjs` fixa `const PREFIXO = 'zionhom-'` no `sw.js` da cópia hom, em vez de depender só da regex do caminho (falha se a linha não for encontrada).

## [0.13.1] — não publicado

### Corrigido (`fix`)
- **BIO-01:** `lerBiometria()` voltou a reavaliar Configurações, o primeiro acesso (`onbAtualizarBio`) e a tela `#/pin/novo` quando o suporte à biometria é descoberto depois do primeiro desenho (regressão da etapa 8; teste t19 B01 agora PASS).
- **ZA-SEC-01 (segurança, média):** o `#dlgConfirm` sobrevivia à trava por inatividade e continuava clicável com o app trancado (regressão da 0.12.0). Agora `segBloquear()` e o `visibilitychange` fecham a confirmação resolvendo `false`; `dlgConfirmar` recusa com o app trancado e o "ok" reconfere `bloqueado`. Testes e2e t19 Z01 a Z03.
- **ZA-SEC-02 (segurança, média):** o prefixo do armazenamento (dados, cópia, meta, resgates e o cofre do PIN) e o do cache do service worker agora saem de um módulo único (`src/infrastructure/persistencia/prefixo-armazenamento.js`) conforme o caminho (`/hom/` usa `zion-agenda-hom.` e `zionhom-`). Novo `tools/publicar-hom.mjs` gera a cópia /hom/ e falha se sobrar o literal de produção; não publica nada. `BACKUP_FORMATO` (AAD do backup cifrado) não mudou.
- **ZA-SEC-04 (segurança, baixa):** `DefinirPinUseCase` não sobrescreve mais um PIN existente: só com `{troca: true}`, passado pela tela de troca depois de conferir o PIN atual.

## [0.13.0] — não publicado

### Alterado (`refactor`)
- **Arquitetura hexagonal em ES modules (ADR-002, SPEC-001):** o `app.js` deixou de existir. O ponto de entrada é `src/program.js` e o código vive em `src/domain`, `src/application`, `src/infrastructure` e `src/ui`. **Não há mudança de comportamento, de texto, de layout nem de dados**: o esquema continua v5, as chaves de `localStorage` e o formato do backup (inclusive o cifrado) são os mesmos.
- **Etapa 1 (carregar como módulo):** o antigo `app.js` virou `src/legado/app-legado.js`, carregado por `src/program.js` como módulo; `src/compat/globais-legado.js` mantém os nomes globais que os testes e2e usam. `sw.js` passa a listar todos os arquivos de `src/` no SHELL. `tools/verifica-versao.mjs` confere a versão em `src/program.js` e que todo `src/**/*.js` está no SHELL; novos `tools/verifica-camadas.mjs` e `tools/lista-shell.mjs`; `package.json` (só `"type": "module"`).
- **Abrir o `index.html` direto do disco (`file://`) deixa de funcionar** (limitação de módulos no navegador): use `python3 -m http.server`, como o README já pedia.
- **Etapa 6 (comanda, fechamento, estorno, comissões e caixa):** regras migradas para `src/domain/comanda`, `src/domain/comissoes`, `src/domain/caixa` e `ClientesService.saldo/adicionarCredito`; o legado só chama os serviços.
- **Etapa 7 (cadastros e configuração):** `ClientesService`, `EquipeService`, `ServicosService` e `ConfiguracaoService` em `src/domain`; o formulário só lê os campos e chama o serviço (inclui aniversário e celular da 0.11.0).
- **Etapa 8 (segurança, para revisão do Pedro):** políticas de PIN e de senha do backup em `src/domain/seguranca`; cofre do bloqueio, WebCrypto, backup cifrado e WebAuthn em `src/infrastructure/seguranca`; casos de uso de PIN, biometria e "Esqueci o PIN" em `src/application/use-cases/seguranca`. Algoritmos, parâmetros e ordem das operações são os da 0.8.0; a tela de PIN e o primeiro acesso da 0.12.0 continuam no legado e usam esses casos de uso por atalhos.
- **Etapa 9 (planilhas):** CSV, ZIP, XLSX e neutralização de fórmulas em `src/infrastructure/planilhas`; limites, modelos, células e `ImportacaoPlanilhaService` (planejar e aplicar) em `src/domain/importacao`. Mesmos limites anti zip-bomb.

## [0.12.1] — 2026-12-03

### Corrigido (`fix`)
- **Lembrete de backup errava 1 dia entre 21h e 24h (Brasília):** o `lastBackup` é gravado em UTC e era comparado, fatiado como texto, com a data local. Agora o instante é convertido para a data local antes da conta (`src/domain/backup/lembrete-de-backup.js`, com testes).

## [0.12.0] — 2026-12-03

### Adicionado (`feat`)
- **Modal de confirmação no Design System (`dlgConfirmar`):** substituídos 100% dos `confirm()` e `alert()` nativos do navegador por um diálogo dedicado (`<dialog id="dlgConfirm">`) estilizado com os tokens do ZION Agenda, compatível inclusive quando aberto sobre outros modais de formulário.
- **Tela dedicada de PIN (`#/pin/ativar`, `#/pin/novo`, `#/pin/trocar`, `#/pin/desligar`):** ativação, troca e desligamento do PIN de 6 dígitos agora rodam em tela cheia própria dentro do app, com toggle SVG de visibilidade de senha e opção direta para ativar biometria junto com o PIN.
- **Primeiro acesso guiado em tela cheia:** em base nova (sem usuário identificado e sem PIN), abre fluxo de 2 etapas — **1. Quem irá usar o app** (nome do estúdio e da pessoa) e **2. PIN de 6 números e biometria** (com opção de configurar depois).

## [0.11.0] — 2026-12-03

### Adicionado (`feat`)
- **Lista de clientes:** botão de **WhatsApp** (abre conversa direta via `wa.me/55…`) e botão de **excluir** em cada cliente. A exclusão também está no diálogo de edição. Clientes com agendamentos, fechamentos ou conta corrente não podem ser excluídos (integridade do histórico).
- **Aniversário do cliente:** novo campo opcional (`dd/mm` ou `dd/mm/aaaa`, com máscara) no cadastro, edição, lista e ficha. A importação por planilha/vCard/Google Contatos grava o aniversário no campo próprio.
- **Profissional:** novos campos opcionais de **celular** (com atalho de WhatsApp na ficha) e **aniversário**.
- Esquema v5 estendido de forma retrocompatível (`clientes.aniversario`, `profissionais.tel`, `profissionais.aniversario` com padrão vazio): backups antigos continuam abrindo.

## [0.10.2] — 2026-12-03

### Corrigido (`fix`)
- **Contact Picker no PWA e UX do diálogo de fallback (`dlgGuiaContatosCelular`):**
  - `importarContatosDoCelular()` passa a invocar `navigator.contacts.select` de forma estritamente síncrona antes de qualquer mutação de DOM (sem fechar/destruir o botão clicado antes da chamada).
  - Removida a mensagem técnica em inglês (`TypeError: Unable to open a contact selector`) da interface do usuário, substituída por `classificarErroSeletorContatos` em Português claro + botão **Tentar novamente** dentro do aviso.
  - Botão primário do rodapé ajustado para **Escolher arquivo** (linha única alinhada a **Cancelar**, sem quebra em 3 linhas no celular).

## [0.10.1] — 2026-12-03

### Corrigido (`fix`)
- **Contact Picker no PWA (`Escolher contatos do celular`) e transição entre diálogos:**
  - `openDlg()` agora verifica `if (!dlg.open) dlg.showModal()`, eliminando `InvalidStateError` ao substituir um diálogo já aberto (ex.: menu **Importar clientes** → **Prévia de importação** ou **Guia de contatos**).
  - `importarContatosDoCelular()` fecha o diálogo de menu de forma síncrona antes de chamar `navigator.contacts.select`, adiciona trava anti-duplo-toque e abre automaticamente o diálogo guiado com o diagnóstico real + atalho para `.vcf`/`.csv` caso o PWA/Android bloqueie o seletor nativo.
  - `contatos-celular.adapter.js` verifica `'ContactsManager' in window` e deixa de silenciar `NotAllowedError` (tratando apenas `[]` e `AbortError` como cancelamento do usuário).
  - `#planIn` fecha o modal antes de exibir `toast` em caso de erro de leitura de arquivo (evitando toast oculto atrás do `::backdrop` do `<dialog>`).

## [0.10.0] — 2026-12-03

### Adicionado (`feat`)
- **Importação nativa de contatos do celular sem depender do app ZION Clientes (`TASK-165`):** três formas 100% offline/client-side disponíveis diretamente na aba **Clientes** (`Importar`) e em **Configurações > Importar em massa**:
  1. **Contact Picker API (`navigator.contacts.select`):** seleciona contatos direto da agenda nativa no Chrome/Android, com diálogo guiado de fallback quando o navegador não oferece suporte (iPhone/Safari/desktop).
  2. **Arquivo vCard (`.vcf` 2.1 / 3.0 / 4.0):** parser puro no domínio (`src/domain/clientes/contatos-externos.js`) com suporte a desdobramento de linhas, `ENCODING=QUOTED-PRINTABLE` UTF-8, `FN`/`N`/`ORG`, priorização de celular BR de 11 dígitos, `BDAY` e `NOTE`.
  3. **CSV do Google Contatos (PT-BR e EN):** detecção automática e conversão de colunas (`First Name`/`Last Name`/`Nome`/`Sobrenome`, `Phone N - Value`/`Telefone N - Valor`, separador ` ::: `, `Birthday`/`Aniversário`, `Notes`/`Observações`) mantendo CSVs padrão do ZION Agenda intactos.
- **Testes unitários:** nova suíte `testes/unit/domain/clientes/contatos-externos.test.js` cobrindo vCard, Google Contatos CSV e Contact Picker API.

## [0.8.0] — 2026-12-02

### Adicionado (`feat`)
- **Combo box personalizado de Profissionais em Serviços (`Quem executa (opcional)`):** aplicado o mesmo componente `.serv-combo` dos Design System Tokens do ZION Agenda no cadastro e edição de Serviços, substituindo os botões/chips por lista suspensa personalizada com indicador de cor (`.dot`), nome, `% comissão`, resumo dinâmico no gatilho, contador, filtro + `Marcar todos`/`Limpar` (com mais de 6 profissionais), fechamento por `Escape`/clique externo e contraste AA.

## [0.7.0] — 2026-12-02

### Adicionado (`feat`)
- **Combo box personalizado de Serviços no cadastro do Profissional:** substituídos os botões/chips por uma lista suspensa personalizada construída com os Design System Tokens do ZION Agenda (`--surface-0/1/2`, `--border-card/soft`, `--color-brand`, `--color-action`, `--text-primary/secondary/muted`), exibindo resumo no campo gatilho, lista vertical rolável agrupada por categoria (cabeçalho sticky), checkbox nativo estilizado, nome + preço e duração tabular, filtro de busca, `Marcar todos`/`Limpar` e fechamento por `Escape` ou clique externo.

## [0.6.1] — 2026-12-02

### Corrigido (`fix`)
- **Cadastro e edição de serviços com profissional opcional:** `validarServico` passa a aceitar `profs: []` (sem obrigar escolher profissional na criação do serviço), eliminando a dependência circular ao iniciar a base pelos serviços.
- **UI de Serviços:** campo renomeado para **Quem executa (opcional)** com aviso limpo quando ainda não há profissionais ativos cadastrados, e marcação discreta `· Sem profissional` na lista de Serviços enquanto não houver vínculo.
- **Testes:** `t16_prof_v050.py` (`J01`–`J03`), `t10_v040.py` (`S04`) e leitura dinâmica de `APP_VERSION` em `testes/lib.py` para acompanhar incrementos SemVer automaticamente.

## [0.6.0] — 2026-12-02

### Adicionado (`feat`)
- **Importação em massa via Excel (`.xlsx`), CSV e ZION Clientes em Configurações:** motor nativo 100% offline e zero-dependência (leitor/escritor OOXML ZIP + CSV RFC-4180 com proteção anti-Zip-Bomb e CWE-1236) para importar Serviços, Clientes (compatível com `.xlsx`, `.csv` e `.json` do ZION Clientes) e Profissionais com prévia, deduplicação, backup automático pré-importação e gravação atômica (`tx`).
- **Modelos de planilha:** downloads offline direto em Configurações (`Modelo Excel (.xlsx)` multi-aba e 3 arquivos `.csv`) e arquivos prontos em `modelos/`.
- **Testes:** nova suíte `testes/t18_importacao_planilhas.py` (10 casos).

## [0.5.1] — 2026-12-02

### Corrigido (`fix`)
- **Auditoria de negócio e segurança:** correção de 10 falhas de segurança (`SEC-01`..`SEC-10`) e 9 erros de regra de negócio (`NEG-01`..`NEG-09`), cobertos por `testes/t17_auditoria_negocio_seguranca.py` (21 casos).
- **Configurações e Sobre simplificados:** remoção de blocos explicativos redundantes em Configurações; seção **Sobre** exibe apenas versão e descrição.

## [0.5.0] — 2026-12-02 (partes 1 e 2, mais a rodada do cadastro do profissional)

### Rodada do cadastro do profissional (João, 02/12/2026, RN-47)

Pedido do Celso, como usuário da agenda.

**Serviços no lugar de Área**
- O cadastro do profissional não tem mais o campo **Área**. No lugar, **Serviços que faz**: chips dos serviços ativos por categoria; com mais de 6 serviços, **filtro por nome, Marcar todos e Limpar** (agem só sobre os listados) e contador "N de M marcados".
- É o mesmo vínculo de **Quem executa** do serviço, nos dois sentidos, gravado com o profissional numa só transação (`tx`): falhou, nada muda. **Serviço desativado** em que ele já está continua vinculado ao salvar, e o cadastro avisa.
- Lista da Equipe, ficha do profissional: no lugar da área, até 2 serviços e "+N", ou "Nenhum serviço" em tom discreto. Agendamento e edição: a seleção de profissional mostra só o nome.
- **Sem serviço, o profissional não é oferecido ao agendar** (a seleção do novo agendamento lista só quem tem serviço ativo). Salvar sem nenhum serviço mostra o aviso "Sem serviços, ele não aparece ao agendar", com "Salvar mesmo assim".
- O campo `area` segue nos dados e no validador (backups antigos abrem), sem ser editado nem exibido; profissional novo grava `area` vazia. **Sem migração: esquema segue v5.** O anel do avatar nunca dependeu da área no código (usa `anel`, que no cadastro novo recebe a cor escolhida); só o `design-tokens.md` dizia "por área" e foi corrigido.

**Almoço com horários da grade**
- Início e fim do almoço são seleções com os horários da grade de Configurações (passo de 15, 30 ou 60 min, do menor horário de entrada ao maior de fechamento dos dias abertos) e **Sem almoço**. Profissional novo vem com o almoço do estúdio. Almoço salvo fora da grade aparece como "(fora da grade)" e é preservado. Validações de múltiplo do passo (para valor novo) e de fim depois do início continuam. Não sobrou horário digitado livre no cadastro (a folga já era por dia da semana).

**Texto (B-50-04):** o card "Instalar o app" diz "…com menos risco de o navegador apagar os dados".

**Testes:** `testes/t16_prof_v050.py` (119 casos, 360 e 1440 px). Ajustado `t2_agenda.py` (cadastro sem Área e com o aviso de "sem serviços"), sem perder o que ele verifica.

Decisão do Celso de 02/12/2026: Configurações reúne Backup (exportar e importar), Instalação do app, Sobre o app e Privacidade e Segurança. A parte 1 (João) fez a estrutura; a parte 2 (Pedro) entregou o bloqueio do app e o backup com senha, descritos logo abaixo.

### Parte 2 de 2: bloqueio do app e backup com senha (Pedro)

Tudo em Configurações > Privacidade e Segurança. **O PIN é uma tranca de tela: não cifra os dados guardados no aparelho** (decisão e motivo em REGRAS RN-41; a tela explicativa e o MANUAL dizem isso com todas as letras). A cifra forte está no backup com senha.

**Bloqueio do app (PIN)**
- **PIN de 6 números**, que liga e desliga. Antes de ativar, uma **tela explicativa** em linguagem simples: a diferença entre o PIN e a senha do backup, o que acontece se esquecer cada um, e o que o PIN não faz. É preciso **marcar a caixa "Entendi..."** para continuar (só um OK não basta). PIN fácil (123456, 111111, ABABAB) é recusado.
- **Teclado numérico** (`inputmode="numeric"`), e **botão de mostrar/ocultar** (ícones SVG olho e olho cortado) em todo campo de PIN e de senha, com alvo de toque de 44 px e contraste AA, em 360 e 1440 px.
- **Tempo até bloquear:** 1, 5, 15 ou 30 minutos, ou nunca (padrão 5). Conta o tempo sem usar o app **e também com ele em segundo plano**; em segundo plano o conteúdo some do seletor de apps. "Nunca" só pede o PIN quando o app é aberto do zero. Com o PIN ligado, o app **sempre abre trancado**.
- **Tentativas erradas:** a 5ª falha seguida impõe espera crescente (30 s, 1, 5, 15 e 30 min), com contagem na tela. O contador fica gravado (recarregar a página não zera), é contado antes de conferir o PIN, e **nenhum dado é apagado automaticamente**. A espera nunca passa de 30 min, mesmo com o relógio do aparelho adiantado.
- **Trocar e desligar o PIN pedem o PIN atual**, inclusive depois de entrar pela biometria.
- **Biometria do celular (digital ou rosto)**, atalho opcional: WebAuthn com autenticador da plataforma e `userVerification: "required"`. O app guarda só o id público da credencial local e nunca a digital nem o rosto; o celular responde sim ou não. O PIN continua na tela como alternativa. Onde o aparelho não tem biometria de plataforma, a opção **fica escondida**.
- **Esqueci o PIN:** não há recuperação nem porta dos fundos. O caminho é apagar **tudo** deste aparelho (inclusive a cópia automática e os arquivos de resgate, que de outro modo seriam uma saída) e importar um backup. Exige marcar a caixa e digitar APAGAR.
- **PIN em claro nunca vai ao armazenamento nem ao backup.** Guarda-se só PBKDF2-SHA256 (600.000 iterações, sal de 16 bytes, hash de 32), na chave `zion-agenda.seg`, **fora da base e do arquivo de backup**: assim o verificador do PIN (alvo de força bruta de 10^6 combinações) não vai para arquivos que circulam por e-mail e WhatsApp, e restaurar um backup nunca liga, desliga ou troca o PIN do aparelho. `config.seguranca` continua `{ativo: false}` na base e o validador descarta qualquer outro campo (M06).
- Com o app trancado, a URL `?demo=1` não substitui dados. Duas abas: cada aba tem a sua tranca; trancar uma não mexe na outra, e a revisão de dados (QA-B-05) continua valendo.

**Backup com senha (opcional)**
- Liga em Privacidade e Segurança, com uma tela de ciência (sem a senha o arquivo não abre, e a senha não é o PIN). Ligado, **Exportar** pede uma senha (mínimo de 10 caracteres, repetida; recusa só números e caractere repetido) e baixa `zion-agenda-backup-AAAA-MM-DD-cifrado.json`. A **cópia automática** e os dados originais da tela de recuperação também saem cifrados.
- **Formato versionado (v1):** PBKDF2-SHA256 com 1.000.000 de iterações, sal de 16 bytes, AES-256-GCM com IV de 12 bytes novo a cada exportação, cabeçalho autenticado (AAD) com o formato, a versão e as iterações. O arquivo não revela nada do conteúdo (nem contagens). Antes de entregar, o app decifra de volta para conferir.
- **Importar** um arquivo cifrado pede a senha; senha errada e arquivo adulterado dão a mesma mensagem (o GCM não os distingue); cancelar não altera nada. Parâmetros fora do aceitável (iterações absurdas, algoritmo trocado, versão mais nova) são recusados antes de pedir a senha. **Backups antigos, sem senha, continuam abrindo** (v1 a v5), mesmo com a opção ligada.

**Ajustes após o QA do Thiago (B-50-01 a B-50-03):** fechar ou trancar apaga o diálogo do DOM (senha e PIN digitados não ficam); o aviso de ciência do PIN virou 3 caixas curtas (até 20 palavras cada); abrir o diálogo de senha logo depois de fechar outro não cancela mais a exportação, e um envio sem exportação pendente mostra mensagem; com o app trancado, apagar tudo, restaurar, exportar e os formulários de segurança recusam; a tela de espera do PIN mostra o tempo uma vez só.

**Dados:** esquema segue **v5** (sem migração: o estado do bloqueio fica fora do db). **Testes:** `testes/t14_seguranca.py` (137 casos).

### Parte 1 de 2: reorganização de Configurações (João)

### Configurações em seções
- Ordem: Identificação, Horário de funcionamento, Pagamento de comissões (como na 0.4.0), depois **Backup**, **Instalar o app**, **Privacidade e Segurança** e **Sobre**.
- **Backup:** Exportar backup, Importar backup (mesma validação do arquivo inteiro e cópia automática antes de substituir), data do último backup, **Baixar cópia automática** (quando existe) e **lembrete configurável** (7, 15 ou 30 dias, ou desligado; padrão 7, como antes). O aviso fixo de falha de gravação e o lembrete continuam chamando a exportação. **Exportar backup, Importar backup, Baixar cópia automática e Instalar app saíram do menu lateral.**
- **Instalar o app:** botão "Instalar" quando o navegador oferece (`beforeinstallprompt`); "Já instalado" em modo standalone; sem o prompt, instruções curtas para Android (Chrome), iPhone (Safari) e computador.
- **Sobre:** versão, o que o app faz, "Feito pela Systekna para o ZION", novidades da versão (resumo embutido deste changelog, funciona offline), licença da fonte (OFL) e privacidade (dados só no aparelho, sem conta, sem servidor, sem rastreamento).
- **Privacidade e Segurança:** onde ficam os dados; estado do armazenamento persistente (`navigator.storage.persisted`) com botão para pedir (`persist`) quando não está; **Apagar todos os dados deste aparelho** (exige exportar um backup agora ou marcar "Já tenho um backup" e digitar APAGAR; guarda a cópia automática `antes-de-apagar-tudo`); bloco reservado "Bloqueio do app" (na parte 1 era "Em breve"; a parte 2 o implementou).
- **Ponto de extensão para a parte 2** (comentário "PONTO DE EXTENSÃO: Bloqueio do app" em `app.js`): `db.config.seguranca` (hoje `{ativo: false}`), `segurancaPadrao`, `limparSeguranca`, `SEGURANCA.disponivel`, `blocoBloqueioHTML`, `segurancaAoAbrir`, `segurancaConfigurar`, `segurancaDesativar`, e os ganchos de backup `serializarBackup` / `textoDoBackup`.

### Dados
- Esquema **v5**: `config.lembreteBackupDias` (0, 7, 15 ou 30) e `config.seguranca`. Backup v1 a v4 importam e ganham os padrões (cópia automática antes de migrar a base guardada); backup v5 com lembrete ou segurança inválidos é recusado inteiro; backup v5 não abre na v0.4.0 (recusado como "versão mais nova").
- Testes: `testes/t13_v050.py` (itens da parte 1, 360 e 1440 px, e migração v4 para v5); testes antigos ajustados (versão 0.5.0, esquema v5).

## [0.4.0] — 2026-12-02

Decisões do Celso de 02/12/2026. Regra geral: o que é do estúdio e do gestor fica em **Configurações**; o que é de um profissional fica na **tela de edição do profissional**. Nada do que a Fabiane já tinha é apagado: dados da v0.3.0 abrem sozinhos (esquema **v4**) e uma cópia automática é guardada antes (`zion-agenda.bak`).

### Configurações (estúdio e gestor)
- **Horário de funcionamento por dia da semana:** aberto ou fechado, com entrada, almoço (opcional) e fechamento (RN-11). O padrão reproduz a v0.3.0 (08:00–20:00, todos os dias). Dia fechado recusa agendamento ("Fechado neste dia").
- **Intervalo da grade:** 15, 30 ou 60 min. A grade e a validação usam o intervalo escolhido. Se o horário mudar e já houver atendimento fora dele, o atendimento continua visível e editável.
- **Periodicidade do pagamento de comissões:** semanal, quinzenal ou mensal (RN-36).

### Profissional
- **Folga e almoço fixos** na tela do profissional; aparecem na agenda como indisponível e impedem agendamento (RN-34). Bloqueio de um dia continua existindo.
- **Comissão por serviço:** o gestor define o % de cada serviço que o profissional faz; sem regra vale o % padrão (RN-32). O % de cada item é **congelado** no fechamento (RN-33): mudar a regra depois não altera fechamento feito.
- **Inativar e reativar** profissional, com a lista dos atendimentos futuros antes de confirmar; seção "Inativos" na Equipe (RN-30).

### Agenda
- **Editar e remarcar** agendamento aberto: data, horário, profissional, serviço e preço (RN-19 a RN-22). Mudar data, hora ou profissional de um item Confirmado volta para Marcado. (Fecha a pendência B-08.)
- **Bloqueios criados, editados e removidos pela tela** ("Bloquear horário"). Bloquear sobre cliente já marcada **avisa, lista os atendimentos e deixa bloquear**; os atendimentos continuam marcados (RN-23/24).
- **Atendimento em data que já passou é permitido**, com confirmação (RN-22). Antes era recusado.
- **Cliente novo é cadastrado no próprio agendamento, só com nome e celular.** Não existe cliente sem cadastro.
- **Serviços:** duração livre de 5 a 720 min, de 5 em 5; serviço já usado não se exclui, desativa-se (e reativa-se); o nome desativado continua nos agendamentos antigos (RN-31).

### Comissão e dinheiro
- **Gorjeta não existe no ZION (RN-37):** sai da tela de fechamento; todo fechamento novo grava gorjeta 0 e a comissão é só o % sobre o serviço. Fechamentos antigos com gorjeta **não são apagados nem recalculados**: aparecem só para consulta ("Gorjeta lançada na época"). Backup antigo continua abrindo.
- **Pagamento de comissões com valor livre** (RN-35): menos ou mais que o saldo; pagar mais é adiantamento e deixa o saldo negativo, descontado nas próximas comissões. A ficha do profissional mostra o saldo do período e o vencimento (RN-36).
- **Comissão no estorno decidida pelo gestor (RN-10):** no diálogo de estorno, cada profissional mostra a comissão sugerida (proporcional ao que foi **lançado**); o gestor aceita, muda ou toca em "Não devolver". Se a comissão já foi paga, o app avisa antes de confirmar (ex.: "O saldo da Ana ficará negativo em R$ 12,00 e será descontado no próximo pagamento"). Resolve as perguntas em aberto da RN-10 da v0.3.0.

### Correções da validação de QA (B-40-01, B-40-02)
- **B-40-01:** salvar a Identificação apagava o horário e a periodicidade das comissões (e o app caía na tela de Recuperação após recarregar). Agora só nome e usuário são gravados.
- **B-40-02:** a agenda de um dia fechado (e o Bloquear horário nesse dia) dava "Não foi possível exibir esta tela". A grade agora aparece com o aviso "Fechado neste dia".

### Dados
- Esquema **v4**: `config.horario`, `config.comissaoPeriodo`, `profissionais[].folgaDias` e `almoco`, `agendamentos[].comissaoPct`, `regrasComissao[]`, `estornos[].comissoes`. Backup v1, v2 e v3 importam e ganham os padrões; backup v4 não abre na v0.3.0 (recusado como "versão mais nova"); backup v4 com horário, folga, regra ou periodicidade inconsistentes é recusado inteiro.
- Testes novos: `testes/t10_v040.py` (114 casos, incluindo as regressões B-40-01 e B-40-02), `testes/t11_migracao_v030.py` (atualização real v0.3.0 → v0.4.0 pelo service worker, com dados da usuária, gorjeta e estorno). Testes antigos ajustados às decisões (data passada permitida, bloqueio e edição pela tela, fechamento sem gorjeta).

### Fica para depois
Etapas do atendimento editáveis e pagamento dividido em várias formas (0.5.0); biometria/PIN e tempo de bloqueio (0.6.0); fechamento de caixa opcional; produtos.

## [0.3.0] — 2026-12-01

História: "Eu, como gestor do ZION, quero poder editar o valor do estorno." Até aqui o fechamento era definitivo.

### Estorno de fechamento
- Novo botão **Estornar** em fechamento pago (na comanda e na ficha do cliente, aba Fechamentos), com diálogo de valor editável, forma de devolução e motivo (3 a 200 caracteres), resumo "Total · já estornado · máximo" e confirmação final **dentro do próprio diálogo** (passo "Revisar estorno" e depois "Confirmar estorno", sem `confirm()` do navegador).
- Valor editável com o máximo à vista, botão "Usar o máximo" e o saldo que sobra calculado a cada tecla. A forma de devolução é um grupo de opções acessível (setas do teclado) com a explicação do "Crédito do cliente" (vira saldo, não sai do caixa). Selos "Estornado" e "Estorno parcial R$ X" com ícone e contraste AA, e uma linha por estorno com data, forma e motivo.
- Ajustes de interface: no celular o foco inicial dos diálogos vai para o título (o teclado não abre sozinho); nome de cliente longo não estoura mais a comanda em 360 px.
- Estorno total ou parcial, com vários parciais até zerar. O fechamento vira **Estornado** quando a soma chega ao total; a comanda mostra "Estornado" ou "Estorno parcial R$ X". Os agendamentos mantêm o status.
- Pix, dinheiro, crédito e débito lançam **saída** no caixa do dia (categoria "Estorno"); **Crédito do cliente** lança crédito positivo na conta corrente, sem mexer no caixa.
- Comissão estornada proporcionalmente por profissional, em centavos e sem perder centavo (RN-10; na v0.4.0 passou a ser decisão do gestor no diálogo).
- Esquema de dados **v3**: `fechamentos[].estornos` e o status `estornado`. Backup antigo (v1 ou v2, sem `estornos`) importa normalmente e ganha a lista vazia. Um backup v3 não abre em versão anterior do app (recusado como "versão mais nova"), em vez de perder estornos em silêncio.
- Testes novos em `testes/t6_estorno.py`.

### Correções da validação de QA (QA-B-01 a 05)
- **Duas abas (QA-B-05):** toda gravação leva um contador de revisão. Se outra aba gravou antes, a gravação é recusada, os dados são recarregados e o app avisa "Os dados foram alterados em outra aba. A tela foi atualizada; refaça a operação."; a aba parada também recarrega sozinha pelo evento `storage`. Vale para toda escrita. O contador fica só no armazenamento, não no backup exportado.
- **Valores digitados (QA-B-02/03):** "73.5" é 73,50 (ponto único com 1 ou 2 casas é decimal); ponto só é milhar em grupos de 3 ("1.234", "1.234,56"); "73,00,5", "1e2" e letras são inválidos (antes viravam 73,01, 12 e 0).
- **Confirmar estorno (QA-B-04):** trava de reentrada; dois envios seguidos gravam um estorno só.
- **Comissão do estorno parcial (QA-B-01):** rateio por profissional, com arredondamento acumulado sobre o total já estornado (desvio de no máximo meio centavo do proporcional exato); o total devolvido continua exato.
- **Cópia antes da migração:** ao abrir dados v1/v2, o texto original é guardado em `zion-agenda.bak` antes de migrar para a v3.
- **Valor acima do limite (QA-B-07):** valor de dinheiro acima de R$ 1.000.000.000,00 (limite do validador) é recusado no formulário, em todos os campos, com mensagem clara; o total do fechamento também é conferido contra o limite e o preço do serviço contra R$ 1.000.000,00. Antes o valor gravava e a leitura seguinte caía na tela de recuperação.

## [0.2.0] — 2026-11-26

Versão de correção após a análise das agendas. Foco: não perder dados, segurança básica e acessibilidade.

### Dados e dinheiro
- Leitura com falha **não** cria mais dados de exemplo por cima da base: o texto original é preservado e o app oferece exportá-lo.
- Falha de gravação (espaço cheio) desfaz a alteração e mostra um aviso fixo.
- Dados de exemplo só com `?demo=1`, com confirmação e cópia automática antes. O botão "Dados de exemplo" saiu do menu.
- Primeira abertura com base vazia e orientação de uso. O nome do estabelecimento (padrão ZION) e de quem usa o app ficam editáveis e aparecem em "Por:" nos lançamentos.
- Chave própria `zion-agenda.v1` no `localStorage`, com migração automática da antiga `studioAgenda.v1`, versão de esquema gravada nos dados e pedido de armazenamento persistente.
- Importação de backup valida o arquivo inteiro (esquema, tipos, cores, ids, referências) antes de mexer nos dados, guarda cópia da base atual e reverte se a tela não abrir.
- Dinheiro calculado em centavos inteiros: fechamento, caixa e comissão, com rateio sem perder centavo.
- Lembrete discreto quando o último backup tem mais de 7 dias.
- Agendar com cliente novo é atômico (um conflito não deixa cliente órfão), e agendar hoje num horário que já passou pede confirmação.
- Achados cobertos nesta seção: B-01 a B-04, B-06, B-07, B-09, B-11, B-13, S-02, S-04, T-03, T-04, N-01 e N-03 (commit `893169d`).

### Segurança
- JavaScript e CSS separados do HTML. CSP restritiva em `<meta>` (sem script inline, `connect-src 'self'`) (B-12, S-05).
- Fonte Nunito Sans hospedada no próprio app: não há mais chamada ao Google Fonts (S-07).
- Todo valor interpolado em HTML é escapado, e rotas e datas são validadas. Fecha o XSS por link (S-01, B-10).

### Service worker
- Só apaga caches com o prefixo `zion-agenda-`, e não mais os da agenda genérica e dos outros apps de `celsoalmeidalf.github.io` (T-02, B-05, S-06).
- Shell instalado com `cache: 'reload'`, para não guardar um `index.html` antigo do cache HTTP na atualização (NB-01).

### Interface e acessibilidade
- Botão por coluna para marcar horário pelo teclado. A tela redesenhada preserva foco e rolagem. A escala da grade usa uma variável única (`--h-hour`) (U-18, U-20, U-28, U-31, T-06).
- Diálogo "Novo agendamento" cabe em telas de 360 e 390 px (U-19).
- Menu lateral fechado fica fora da ordem de foco, com foco ao abrir, retorno ao fechar e `aria-expanded` (U-21).
- Contraste AA em horários, badges e textos financeiros (U-22).
- Foco visível no seletor de data, alvos de toque maiores, formas de pagamento como `radiogroup` com setas, chips com marca de seleção, erros de formulário com `aria-invalid` e foco, e seta de status em SVG (U-23 a U-27, U-35).
- Celular deitado: data numa linha só (U-29).

### Testes e ferramentas
- Suíte e2e em `testes/` (Chrome headless via CDP), com cinco arquivos: dados, agenda, UI, service worker e atualização real v0.1.4 para v0.2.0.
- `tools/verifica-versao.mjs`: confere a versão única e se todo arquivo do SHELL existe.

### Pendências conhecidas
- Editar e remarcar um agendamento (B-08), criar bloqueio pela tela e serviço duplicado aparecem como `XFAIL` nos testes.
- A regra da gorjeta na comissão continua como antes, à espera de confirmação (ver `REGRAS.md`).
- Dados continuam sem criptografia, e a origem é compartilhada (`celsoalmeidalf.github.io`).

## [0.1.4] — 2026-11-26
- Estabelecimento passa a se chamar ZION no menu.

## [0.1.3] — 2026-11-26
- App passa a se chamar ZION Agenda.

## [0.1.2] — 2026-11-26
- Removidos os módulos de apoio PIX/BTC, avaliação e sugestões (menu e cache).

## [0.1.x] — 2026-10-19 a 2026-11-21
- Primeira versão (19/10): agenda em grade, comandas, caixa, comissões e cadastros, com `localStorage` e cache offline.
- 21/11: módulos de apoio e avaliação no menu (removidos na 0.1.2) e ajuste para telas abaixo de 360 px.
- Reconstruído a partir do `git log`. Não havia número de versão no app antes da 0.1.2.
