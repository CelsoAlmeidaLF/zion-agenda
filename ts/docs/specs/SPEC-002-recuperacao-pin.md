---
tipo: spec-seguranca
data: 2026-12-04
autor: Pedro (Cyber Security)
status: Aprovada pelo Celso em 04/12/2026 (Fase 1, desenho; nenhum código alterado; Fase 2 aguarda o commit do teclado do Filipe)
projeto: ZION Agenda
base: feat/v0.5.0, HEAD 161d339, versão 0.14.1
versao_alvo: 0.15.0
responsaveis: Pedro (implementa a Fase 2), Filipe (teclado numérico e telas), Thiago (valida), Paulo (revisa camadas)
---

# SPEC-002: Recuperação do PIN por código de recuperação e biometria

## Decisões do Celso (04/12/2026)

Tomadas sobre as 4 questões da versão anterior, todas como recomendado pelo Pedro:
1. **Validação da assinatura WebAuthn entra na 0.15.0**, só para a recuperação (o desbloqueio de tela continua no atalho atual). Efeito na spec: seção 4 deixa de ser "avaliação" e vira requisito; o critério de aceite correspondente é obrigatório.
2. **Os dois avisos voltam** à tela "Antes de ativar o PIN", com os textos da seção 5 ("se você esquecer" a senha do backup e "quem tem conhecimento técnico ainda lê").
3. **Depois de uma recuperação por biometria, "Gerar novo código" exige o código atual** (`viaBio`, seções 4 e 8, teste 23).
4. **"Fazer depois" é permitido** na criação do PIN e na migração, com faixa de lembrete (seções 1 e 2).

## Licença da lista de palavras (verificada em 04/12/2026, somente leitura)

Fontes lidas: `bip-0039.mediawiki`, `bip-0039/bip-0039-wordlists.md` e `README.mediawiki` do repositório bitcoin/bips (branch master), e a tentativa de `LICENSE` na raiz.
- **BIP-39:** cabeçalho `License: MIT`; seção Copyright: "This BIP falls under the MIT License." Autores: Marek Palatinus, Pavol Rusnak, Aaron Voisine, Sean Bowe.
- **`portuguese.txt`:** a página das listas **não traz licença nem copyright**; só os créditos da lista em português (@alegotardo, @bitmover-studio, @brenorb, @kuthullu, @ninjastic, @sabotag3x, @Trimegistus) e as regras: prefixo de 4 letras único, sem acento, sem plural, sem verbo complexo, sem grafia dupla, sem palavra ofensiva, sem palavra já usada em outra língua, sem palavra que difira em 1 letra de outra.
- **Repositório:** não há `LICENSE` na raiz (404). O README não trata da licença de arquivos auxiliares.
- **Conclusão:** a MIT é declarada para o BIP, e a lista é arquivo auxiliar dele sem aviso próprio. Não há licença explícita do arquivo `portuguese.txt` em si. Leitura razoável: cobre-o a MIT do BIP, e uma lista de palavras comuns tem proteção autoral fraca; **risco baixo, mas não nulo**.
- **Como usar na Fase 2:** copiar com atribuição ("lista de palavras portuguesa do BIP-39, bitcoin/bips, MIT, com os créditos acima") em `LICENSAS`/`README`, citando o commit do repositório do qual foi copiada. Se o Celso quiser eliminar a dúvida jurídica, o plano B continua valendo (lista própria de 2048 palavras geradas por script). Nenhuma outra dependência é adicionada.
- As regras acima são declaradas pelos autores; o teste da seção 8 (item 4) continua obrigatório para provar 2048 entradas, sem duplicata e prefixo único.

## 0. Contexto e decisões de partida

- Hoje "Esqueci o PIN" apaga tudo do aparelho (`EsqueciPinUseCase`) e só um backup traz os dados de volta.
- O PIN é **trava de tela, não cifra** (comentário em `bloqueio.js`). Os dados em `localStorage` estão em claro. Portanto o que esta spec protege é **a abertura da interface**, e o texto das telas não pode prometer mais que isso.
- Decisão do Celso (04/12/2026): recuperação por **código + biometria**, ciente de que biometria é a opção mais fraca (qualquer digital cadastrada no celular).
- Sem servidor: sem e-mail, sem SMS. Todo segredo fica no aparelho (e o código, também no papel da usuária).
- Princípio desta spec: **a recuperação nunca pode ser mais fraca que o que ela substitui sem que a tela diga isso**, e a saída destrutiva (apagar tudo) continua existindo.

## 1. Código de recuperação

**Formato:** 8 palavras sorteadas de uma lista de 2048 palavras em português (lista BIP-39 `portuguese.txt`). 8 x 11 bits = **88 bits** de entropia.

Por que 8 e não 12 (132 bits):
- O verificador fica no mesmo `localStorage` onde os dados estão em claro. Quem consegue lê-lo já lê a agenda inteira; o ataque offline contra o código não rende nada novo.
- Mesmo assim, 88 bits com PBKDF2-SHA256 de 600.000 iterações é inviável de quebrar (ordem de 2^88 derivações). Subir para 12 só encareceria a digitação da Fabiane, no celular, a partir de um papel. Usabilidade baixa leva a "anota no WhatsApp", que é pior.
- Sorteio: `crypto.getRandomValues`; como 2048 = 2^11, tirar 11 bits por palavra não tem viés (sem rejeição). Palavras podem repetir (é sorteio independente).

**Lista de palavras:**
- Embutida em `src/domain/seguranca/lista-palavras-pt.js` (constante congelada), listada no `SHELL` do `sw.js`. Sem rede, sem dependência.
- Pesquisei a página das listas do BIP-39: existe `portuguese.txt`, e a regra geral é "sem acentos, e a palavra se identifica pelas 4 primeiras letras". **Licença verificada em 04/12/2026:** ver a seção "Licença da lista" abaixo. Pendência da Fase 2: registrar a atribuição no `README`/`LICENSAS` do app e **rodar um teste** que prove: 2048 entradas, sem duplicata, sem acento, prefixo de 4 letras único. Se alguma propriedade falhar, o plano B é uma lista própria de 2048 palavras comuns (gerada por script, sem acento) ou, em último caso, código de 20 caracteres Crockford base32 (100 bits) com grupos de 4 e dígito verificador.
- Aceitar na digitação: minúsculas ou maiúsculas, espaços/vírgulas/hífens como separador, e prefixo de 4 ou mais letras que identifique uma palavra só. Palavra fora da lista é **erro de digitação, não conta tentativa** (a lista é pública, não vaza nada).

**Verificador:** PBKDF2-SHA256, `SEG_PIN_ITER` (600.000), sal de 16 bytes, hash de 32 bytes, igual ao do PIN, sobre a forma canônica (as 8 palavras completas, minúsculas, um espaço entre elas). Guardado **só no cofre local, nunca no backup** (o backup continua sem nenhuma chave de `seg*`; restaurar backup não liga, não desliga e não mexe no código).

**Onde guardar (ponto crítico de compatibilidade):** em chave **separada**, `<prefixo>seg.rec`, e não dentro de `<prefixo>seg`. Motivo: `LocalStorageCofreBloqueio.gravar()` grava uma lista fixa de campos; uma aba aberta na 0.14.1 (ou o hom em outra versão) que gravar `seg` **apagaria silenciosamente** campos novos (`rec`, a chave pública da biometria). Em chave própria, versões antigas não a tocam. Regras:
- `CHAVES.SEG_REC_KEY = prefixo + 'seg.rec'` no módulo `prefixo-armazenamento.js` (fonte única, ZA-SEC-02). `apagarTudoDoApp` já apaga por prefixo. O `publicar-hom.mjs` precisa falhar se sobrar o literal de produção também nesta chave.
- Conteúdo: `{v:1, rec:{iter,salt,hash,falhas,ate,criadoEm,viaBio:false}, bioPk:{id,alg,spki}|null}`.
- Falha de leitura/validação de `seg.rec`: tratar como "sem código" (a saída fica sendo biometria, se houver, e apagar tudo). Nunca como "código aceito".

**Quando é mostrado:**
1. Ao criar o PIN (`#/pin/novo`, depois do teclado): PIN novo, **tela do código**, conferência, e só então grava PIN e código juntos.
2. No primeiro acesso guiado (etapa 2), mesmo fluxo.
3. Em Configurações, "Gerar novo código" (item 2 abaixo).

**Tela do código:** mostra as 8 palavras numeradas, uma lista legível, fonte grande, **sem botão de copiar e sem compartilhar** (área de transferência e histórico do teclado são vazamento). Texto: "Anote no papel, nesta ordem. Não tire print, não envie por mensagem." O código vive só em memória da tela; ao bloquear por inatividade, mudar de rota ou fechar, é apagado do DOM e da variável (ZA-SEC-01: nada disto pode sobreviver à trava).

**Conferência:** pede 3 palavras em posições sorteadas (ex.: "palavra 2, 5 e 7"). Erro mostra "confira com o seu papel" e permite rever o código; sem limite de tentativas (não é autenticação). Só depois de acertar o app grava. Gravação em ordem: `seg.rec` primeiro, depois `seg` (PIN); se a segunda falhar, remove a primeira (sem estado meio gravado).

**"Fazer depois":** permitido em `#/pin/novo` e no primeiro acesso, com aviso explícito ("sem o código, esquecer o PIN apaga tudo"); deixa a usuária no estado do item 2 (sem código) com lembrete.

## 2. Usuárias que já têm PIN (ex.: Fabiane)

- Na primeira abertura **depois de desbloquear normalmente** com a 0.15.0, sem `seg.rec`: tela cheia "Proteja o seu PIN: gere seu código de recuperação".
- Exige o **PIN atual** pelo `ConferirPinUseCase` (conta tentativa, mesma espera), mesmo com a sessão já aberta: a sessão aberta (por exemplo, por biometria, ou celular emprestado) não basta para criar o segredo que depois reseta o PIN. Isto preserva o espírito do ZA-SEC-04.
- Depois: tela do código, conferência, grava.
- Não bloqueia o uso: "Lembrar depois" volta a perguntar em 7 dias; entre isso, faixa fixa discreta na Agenda e selo em Configurações. Sem código, o app se comporta exatamente como a 0.14.1.
- Configurações > Privacidade e Segurança: "Gerar novo código" exige PIN atual; se a última recuperação foi por biometria (`viaBio`), exige também o **código atual** (item 4). Gerar novo invalida o anterior na hora. Não existe "ver o código": só o verificador é guardado.

## 3. Uso do código ("Esqueci o PIN" > código)

1. Campo de texto único para as 8 palavras (não é o teclado numérico do Filipe; `autocomplete="off" autocapitalize="none" spellcheck="false" autocorrect="off"`).
2. **Tentativas separadas das do PIN**, em `seg.rec`: 5 livres e depois 30 s, 1, 5, 15, 30 min (mesma `PoliticaDePin`, instância própria). Separadas porque é justamente depois de esgotar as do PIN que a pessoa chega aqui; juntas, bloqueariam a recuperação. O contador é gravado **antes** de derivar o hash (mesma regra da RN-42). Só um acerto zera. Honestidade: como os dados estão em claro, esse limite é freio de uso normal, não barreira contra quem abre o DevTools; o que segura o ataque é a entropia de 88 bits.
3. Acerto devolve um **ticket em memória** (uso único, validade de 5 minutos, apagado ao bloquear/mudar de rota). Só ele autoriza o passo seguinte.
4. Pede o **PIN novo** (componente de teclado do Filipe, mais "repita", `PoliticaDePin.validarNovo`).
5. Gera **código novo**, mostra, confere (item 1).
6. Commit único: `seg` com PIN novo, `falhas:0, ate:0` e `seg.rec` com o verificador novo e `falhas:0, ate:0, viaBio:false`. Se o fluxo for abandonado antes do passo 6, **nada muda** (o código antigo continua válido).
7. A biometria atual é preservada. O app abre (`segLiberar`).
8. Grava `ultimaRecuperacao: {quando, via:'codigo'}` e mostra, na primeira tela depois do desbloqueio, a faixa "O PIN foi redefinido em dd/mm às hh:mm usando o código. Foi você? Se não foi, gere um código novo e troque o PIN." (controle detectivo barato; sem servidor é o que dá).
9. ZA-SEC-04: `DefinirPinUseCase` **não muda** e continua recusando sobrescrita sem `{troca:true}`. A recuperação usa um caso de uso próprio, `RecuperarPinUseCase`, que só aceita o ticket; a UI de recuperação nunca passa `troca:true`.

## 4. Biometria como recuperação

**Regra central:** a recuperação exige uma **cerimônia WebAuthn nova** (`credentials.get` com challenge novo, `userVerification: 'required'`), disparada pelo toque em "Recuperar com biometria". Estar com a sessão aberta, ou ter destravado por biometria há 5 s, não vale. O ticket só sai deste ato.

**Como ficou o risco, em termos claros:**
- Hoje, quem passa pela biometria só **abre** o app: trocar ou desligar o PIN exige o PIN atual (ZA-SEC-04).
- Com a recuperação por biometria, **qualquer digital cadastrada no celular passa a poder trocar o PIN** e, com isso, tomar o bloqueio. É uma escalada real, não só um atalho. O Celso foi avisado e aceitou; a tela repete o aviso em linguagem simples (item 5).
- Observação de contexto: quem tem o celular na mão já pode apagar tudo por "Esqueci o PIN" (hoje não exige nada além de digitar APAGAR). Destruição já era possível; o que muda é **assumir** o app com os dados.

**Gera código novo? Decisão: não.** A biometria **não mostra, não troca e não consome** o código. Por quê: se a recuperação por digital rotacionasse o código, uma pessoa com a digital cadastrada receberia o código novo na tela e **invalidaria o papel da dona**, cortando-a de vez. Sem rotação, a dona ainda tem o papel: usa o código, troca o PIN, recebe código novo, e a outra pessoa fica de fora (ela só tinha a digital). A assimetria é deliberada: o código é o fator forte e só o código se renova.

**Travas adicionais pelo mesmo motivo:**
- Depois de uma recuperação por biometria, `rec.viaBio = true`. Enquanto estiver true, "Gerar novo código" exige o **código atual** (não só o PIN que a outra pessoa acabou de criar). Limpa quando a dona recupera por código ou gera novo com o código atual.
- Se a dona perdeu o papel e `viaBio` está true: só resta apagar tudo e importar o backup. Isto precisa estar escrito na tela.
- A faixa "O PIN foi redefinido ... usando a biometria" aparece (item 3.8), com a orientação "remova digitais que não sejam suas em Ajustes do celular".

**Parâmetros:**
- A recuperação por biometria só fica disponível para credenciais com **chave pública guardada** (item abaixo). Quem já tinha biometria ligada (credencial antiga, só com `id`) precisa **recadastrar** (Configurações, pedindo o PIN); até lá, a opção "Recuperar com biometria" não aparece. Isto também dá o "liga" explícito: um interruptor próprio "Usar biometria para recuperar o PIN", **desligado por padrão** para quem migra e ligado só por ato da pessoa; novo PIN criado com biometria oferece a opção com o aviso.
- Falha ou cancelamento não conta como tentativa de PIN. Limite próprio de 5 cerimônias falhas seguidas, depois a espera da tabela (evita martelar o sensor).

**Validar a assinatura de verdade? Avaliação.**
- Hoje `WebAuthnBiometria.verificar` confere `type`, `origin`, `challenge`, `rpIdHash`, flags UP+UV e `rawId`, **mas não a assinatura**: ela prova só que o navegador devolveu uma resposta bem formada.
- Para validar: no cadastro, guardar `response.getPublicKey()` (SPKI) e `getPublicKeyAlgorithm()` (-7 ou -257) em `seg.rec.bioPk`; na verificação, calcular `authenticatorData || SHA-256(clientDataJSON)` e usar `crypto.subtle.verify`. ES256 devolve a assinatura em DER, e o WebCrypto quer `r||s` de 64 bytes: precisa de um conversor DER (pequeno, mas é código criptográfico que exige vetores de teste); RS256 (-257) usa `RSASSA-PKCS1-v1_5` direto. Opcionalmente conferir `signCount` crescente.
- **Custo estimado:** cerca de 1 dia de Fase 2 (adapter `webauthn-biometria.adapter.js` + porta + migração do cadastro + testes com vetores conhecidos). A `BiometriaPort` ganha `criarComChave()` e `verificarAssinado(id, pk)`; o desbloqueio de tela pode continuar no atalho atual (sem mudar o comportamento da 0.14.1).
- **Benefício, sem exagero:** a assinatura prova que o autenticador que respondeu **tem a chave privada daquela credencial**, o que fecha respostas forjadas, replays e falha de lógica no navegador. **Não** protege contra o cenário principal (outra digital cadastrada: assinatura válida) nem contra script malicioso na mesma origem (que escreve direto no `localStorage`). Recomendação: **fazer, só para a recuperação** (que é a operação sensível), na 0.15.0.

## 5. Telas

### "Esqueci o PIN" (`dlgEsqueciPin` vira uma tela com 3 saídas, nesta ordem)

1. **Usar meu código de recuperação** (recomendado). Sempre que existir `seg.rec`; senão aparece apagada com "Você ainda não gerou um código neste celular".
2. **Usar a biometria do celular** (só se `bioPk` e o interruptor de recuperação estiverem ativos). Texto sob o botão: "Qualquer digital cadastrada neste celular poderá criar um PIN novo. Se outras pessoas têm digital aqui, use o código."
3. **Apagar tudo e importar o backup** (último recurso, visualmente rebaixado, em vermelho). Mantém exatamente a confirmação atual (caixa + digitar APAGAR) e o texto de que sem arquivo de backup os dados não voltam.

### "Antes de ativar o PIN" (texto revisado)

Título: "Antes de ativar o PIN". Subtítulo: "Entenda as quatro proteções do ZION Agenda."

- **PIN (6 números).** Para que serve: impede que outra pessoa abra o ZION Agenda neste celular. O que ele NÃO faz: não embaralha os dados guardados. Quem tem conhecimento técnico, ou acesso aos arquivos do navegador, ainda consegue ler. Mantenha também a senha de tela do próprio celular.
- **Código de recuperação (8 palavras).** Se você esquecer o PIN, é ele que abre o caminho. Você anota no papel agora e guarda em lugar seguro, longe do celular. Quem tiver o papel pode trocar o seu PIN: trate como uma chave. Ninguém, nem a Systekna, consegue mostrar o código de novo; se perder o papel e o PIN, só resta apagar os dados do celular e importar um backup.
- **Biometria (opcional).** Abre o app com a digital ou o rosto. Se você ligar também "recuperar o PIN pela biometria", **qualquer digital cadastrada neste celular poderá criar um PIN novo**. Só ligue se só você tem digitais cadastradas.
- **Senha do backup (opcional).** O arquivo de backup sai embaralhado e só abre com a senha escolhida na exportação. **É outra senha, não é o PIN. Se você esquecer a senha do backup, aquele arquivo nunca mais abre, para ninguém, nem para a Systekna.** Faça um backup antes de continuar.

Caixas de ciência (substituem as atuais, ainda 3, mais uma):
1. Entendi que o PIN só tranca o app neste celular e não embaralha os dados.
2. Entendi que o código de recuperação é uma chave: preciso anotá-lo em papel e guardá-lo, e quem o tiver pode trocar o meu PIN.
3. Entendi que, sem o PIN e sem o código, preciso apagar os dados do celular e importar um backup.
4. Entendi que a senha do backup é outra, e sem ela o arquivo de backup não abre.

**Os dois avisos que sumiram na 0.12.0: recomendo que voltem, ambos.**
- "Se você esquecer" a senha do backup: é perda irreversível de dados e hoje só aparece no diálogo de ligar a senha (`dlgBackupSenhaCiente`), que quem ativa o PIN não vê. Volta na seção Senha do backup (texto acima, em negrito).
- "Quem tem conhecimento técnico ainda lê": é o aviso que impede a usuária de achar que o PIN cifra. Hoje a frase "não embaralha os dados" é correta mas abstrata. Com a recuperação por biometria e código, a promessa implícita ("é seguro o bastante para ter recuperação") cresce, então o aviso fica mais importante, não menos. Volta na seção PIN.

## 6. Ameaças (STRIDE resumido)

| # | Cenário | Categoria | Risco hoje | Com a SPEC-002 | Controle |
|---|---|---|---|---|---|
| T1 | Pessoa com o celular na mão, sem saber o PIN | S, E | Abre por biometria própria só se cadastrada; senão, tentativas com espera; pode apagar tudo | Mesmo, mais: precisa do papel ou de digital cadastrada para assumir. Apagar continua possível | 88 bits; espera por tentativa; ticket de uso único |
| T2 | Outra digital cadastrada (parente, ex-parceiro) | S, E | Só abre o app; não troca PIN | **Escalada: pode trocar o PIN** e tomar o bloqueio | Aviso na tela; interruptor desligado por padrão em quem migra; biometria não rotaciona código; `viaBio` exige código para regenerar; faixa "foi você?". Risco residual aceito pelo Celso |
| T3 | Papel do código encontrado/fotografado | S, I | n/a | Quem o vê assume o PIN e recebe código novo; o papel da dona deixa de valer (ela só reage pela faixa e por biometria/apagar tudo) | Texto "trate como chave"; faixa "foi você?"; guardar longe do celular. Risco residual: é o preço de qualquer chave em papel |
| T4 | Aba antiga (0.14.1 ou aba aberta antes da recuperação) | T, D | `ler()` já lê do `localStorage` a cada uso | Aba antiga gravando `seg` poderia apagar campos novos | Dados novos em `seg.rec` separado; compare-and-set: o commit reconfere que o verificador de `seg.rec` não mudou desde a leitura (duas abas consumindo o mesmo código: só a primeira vence); ouvir `storage` para atualizar a tela de bloqueio |
| T5 | Hom na mesma origem (ZA-SEC-02) | T, I | Prefixo evita colisão acidental; **não é fronteira de segurança** (mesmo `localStorage`, JS do hom lê o de produção) | Idem: o verificador do código é mais um dado legível | Nada novo é concedido: quem roda JS na origem já lê e sobrescreve tudo. Não prometer isolamento. Manter `seg.rec` dentro de `chavesDe()` e no teste do `publicar-hom` |
| T6 | Código aparecendo onde não deveria | I | n/a | Print, clipboard, histórico do teclado, URL, log, backup | Sem copiar/compartilhar; só na memória da tela; nunca em hash/URL/log/backup; campo com autocomplete off; aviso "não tire print" (não dá para impedir no PWA) |
| T7 | Martelar o sensor ou o campo (DoS contra a dona) | D | Espera de PIN | Contador próprio e espera; cancelar não conta como tentativa de PIN | Itens 3 e 4 |
| T8 | Repúdio: ninguém sabe quem redefiniu | R | n/a | Sem servidor, só o registro local | `ultimaRecuperacao` com data e via, exibido no próximo desbloqueio |

**Impacto em ZA-SEC-01 (fechado):** as novas telas (recuperação, código, conferência) são telas ou diálogos que precisam ser **fechados e esvaziados em `segBloquear()`** e no `visibilitychange`, como foi feito com o `dlgConfirm`. O código em memória é zerado. O guarda do submit (`sessao.bloqueado && kind !== 'seg-lock' && kind !== 'seg-esqueci'`) hoje é uma lista permitida de 2 formulários: os novos formulários de recuperação rodam **trancado** e entram nela de forma explícita e mínima; os passos depois do ticket exigem ticket válido e não apenas "estar na tela". Os formulários de Configurações (gerar novo código) continuam bloqueados com o app trancado.

**Impacto em ZA-SEC-04 (fechado):** mantido. `DefinirPinUseCase` não ganha parâmetro novo. Quem redefine PIN sem conhecer o atual é um caso de uso novo, de acesso restrito ao ticket, com teste que prove que `executar(pin)` sem `troca` continua recusando. Gerar novo código exige PIN atual (e o código atual se `viaBio`).

## 7. Arquitetura (Fase 2, hexagonal)

- **Domain** (`src/domain/seguranca/`): `codigo-recuperacao.js` (gerar a partir de bytes injetados, normalizar, canonizar, escolher posições da conferência, validar palavra); `lista-palavras-pt.js`; `PoliticaDeRecuperacao` (reaproveita a tabela de esperas da `PoliticaDePin`). Funções puras, aleatoriedade injetada.
- **Ports** (`src/application/ports/`): `cofre-recuperacao.port.js` (ler/gravar/limpar `seg.rec`, compare-and-set); `biometria.port.js` ganha `criarComChave()` e `verificarAssinado()`.
- **Use cases** (`src/application/use-cases/seguranca/`): `gerar-codigo-recuperacao`, `recuperar-pin-por-codigo`, `recuperar-pin-por-biometria`, `concluir-recuperacao` (ticket + commit), `esqueci-pin` (inalterado, continua a saída destrutiva).
- **Infrastructure:** `local-storage-cofre-recuperacao.adapter.js`; adapter WebAuthn estendido; `CHAVES.SEG_REC_KEY`.
- **UI** (`src/ui/controllers/bloqueio.js`, `src/ui/views/pin.js`): usa o componente de teclado do Filipe (`src/ui/shell`) **só para o PIN**; o código de 8 palavras é campo de texto. Nenhuma das telas pode ficar em `location.hash` com segredo.
- Versão 0.15.0 (`feat`, MINOR): `src/program.js`, `sw.js` (`SHELL` com os arquivos novos), `README.md`, `CHANGELOG.md`, `hom/sw.js`, validado por `tools/verifica-versao.mjs` e `tools/verifica-camadas.mjs`.
- MANUAL e REGRAS: novas RNs (código, tentativas, recuperação por biometria) e substituição da RN-46 ("só o backup traz de volta").

## 8. Casos de teste (Thiago)

**Código**
1. Criar PIN: a tela do código mostra 8 palavras numeradas, sem botão de copiar nem de compartilhar.
2. Conferência: acertar 3 posições grava PIN e código; errar mostra a mensagem e permite rever; abandonar no meio não deixa PIN nem `seg.rec` gravados.
3. Gerar 1000 códigos (unit com aleatoriedade real): sempre 8 palavras da lista; distribuição de palavras sem viés visível.
4. Unit da lista: 2048 entradas, sem duplicata, sem acento, prefixo de 4 letras único.
5. Normalização: maiúsculas, espaços duplos, vírgula, hífen, prefixo de 4 letras: aceitos. Palavra fora da lista: erro sem gastar tentativa.
6. `seg.rec` e o código **não aparecem** no backup exportado (aberto e cifrado), nem restauram nada ao importar.
7. Prefixo: em `/hom/`, a chave é `zion-agenda-hom.seg.rec`; `publicar-hom.mjs` falha se sobrar `zion-agenda.seg.rec`.

**Migração**
8. Usuária com PIN e sem `seg.rec`: depois de destravar, aparece a tela de gerar código; "Lembrar depois" volta em 7 dias (relógio injetado); a faixa na Agenda fica.
9. Gerar exige PIN atual **mesmo com a sessão já aberta por biometria**; PIN errado conta tentativa; espera vale.
10. Sem gerar código, o app funciona como a 0.14.1 e "Esqueci o PIN" ainda oferece apagar tudo.

**Uso do código**
11. Código certo: pede PIN novo (teclado), mostra código novo, confere; PIN velho deixa de abrir, PIN novo abre, código velho não abre mais, código novo abre.
12. 5 códigos errados: espera de 30 s; fechar a aba durante a derivação não zera a contagem; relógio adiantado não trava para sempre (teto de 30 min).
13. As esperas do código e do PIN são **independentes**: PIN em espera não impede tentar o código, e o inverso.
14. Depois de uso bem-sucedido: `falhas` e `ate` do PIN e do código em 0.
15. Abandonar antes da conferência do código novo: nada muda, o código antigo continua válido.
16. Duas abas: a mesma recuperação nas duas ao mesmo tempo; só uma vence; a outra recebe mensagem clara e não corrompe `seg`/`seg.rec`.
17. Aba da 0.14.1 gravando `seg` não apaga `seg.rec` (teste com cofre antigo simulado).
18. Ticket: expira em 5 min, é de uso único, é descartado ao bloquear e ao sair da rota.

**Biometria**
19. Recuperar com biometria exige cerimônia nova: com a sessão aberta e sem tocar no sensor não há ticket (virtual authenticator do CDP, com UV).
20. Resposta com flag UV ausente, `origin` errado, challenge errado ou `rawId` diferente: recusada.
21. Assinatura inválida (bit trocado) e assinatura de outra credencial: recusadas; ES256 e RS256 com vetores conhecidos; conversão DER para `r||s` com casos de borda (r ou s com zero à esquerda, 33 bytes).
22. Credencial antiga sem `bioPk`: opção de recuperar não aparece; recadastrar pede PIN e a habilita.
23. Recuperar por biometria **não muda o código**: o código anotado antes continua válido; `viaBio` fica true; "Gerar novo código" passa a pedir o código atual; recuperar depois por código limpa `viaBio`.
24. A faixa "O PIN foi redefinido ... Foi você?" aparece após cada recuperação, com a via certa.

**Segurança transversal**
25. ZA-SEC-01: com o app trancado por inatividade, nenhuma tela do código, conferência ou recuperação fica visível ou clicável; o código em memória é zerado (inspecionar variáveis do módulo e o DOM).
26. ZA-SEC-04: `DefinirPinUseCase.executar(pin)` com PIN existente continua recusando; a UI de recuperação não consegue chamá-lo sem ticket.
27. O código não aparece em `location.hash`, `localStorage` (só verificador), `console`, nem no backup.
28. Os formulários de Configurações continuam recusados quando `sessao.bloqueado`.
29. "Esqueci o PIN" > apagar tudo continua exigindo a caixa e "APAGAR" e remove `seg.rec` (por prefixo).
30. Acessibilidade das telas novas: foco, `aria-live` nos erros, contraste, teclado numérico só no PIN.

## 9. Critérios de aceite

- [ ] Quem esquece o PIN e tem o papel recupera o acesso **sem perder dados**, e termina com PIN novo, código novo e contadores zerados.
- [ ] O código tem 88 bits, vem de `crypto.getRandomValues`, o verificador é PBKDF2 600.000 e vive só em `seg.rec`; nunca no backup, na URL, em log ou na área de transferência.
- [ ] Usuárias com PIN ativo geram o código com o PIN atual exigido, sem bloqueio do uso.
- [ ] Tentativas do código são separadas das do PIN e gravadas antes da derivação.
- [ ] A recuperação por biometria só ocorre com cerimônia WebAuthn nova e **assinatura validada**; não altera o código; deixa rastro (`viaBio`, faixa).
- [ ] ZA-SEC-01 e ZA-SEC-04 continuam valendo, com testes e2e/unit que provam.
- [ ] As telas "Esqueci o PIN" (3 saídas) e "Antes de ativar o PIN" trazem os textos desta spec, incluindo os dois avisos restaurados.
- [ ] `verifica-versao.mjs`, `verifica-camadas.mjs`, unit e e2e (t19 e novos) verdes; 0.15.0 sincronizada em todos os pontos.
- [ ] Revisão de segurança do Pedro da própria implementação, e QA do Thiago com o plano da seção 8 antes de ir para hom.

## 10. Fora do escopo

Cifrar os dados com o PIN ou o código (ADR-007, backlog); recuperação por e-mail/SMS; sincronização entre aparelhos; impedir captura de tela no PWA (não há API).
