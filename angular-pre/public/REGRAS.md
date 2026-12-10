---
tipo: regras-de-negocio
data: 2026-12-02
autor: Paulo (Tech Lead); atualizado por João na v0.5.0
status: vigente (v0.5.0), sem regra a confirmar
---

# Regras de negócio — ZION Agenda (v0.5.0)

Estas são as regras **como o código as aplica hoje** (`app.js`, bloco `/* domínio / regras de negócio */`). A numeração RN-01 a RN-40 é a dos comentários do código e é **própria do ZION**: não corresponde às RN da agenda genérica (`05. STK-CRM-AGENDA`), onde, por exemplo, RN-05 é a grade e comanda e comissão ficam em RN-17 a RN-32.

Mudou uma regra no código? Atualize este arquivo no mesmo commit.

---

## Agenda

### RN-01: Expediente
**Descrição:** um agendamento precisa começar e terminar dentro do horário de funcionamento do dia (RN-11). O padrão, que reproduz a v0.3.0, é 08:00 às 20:00 todos os dias.
**Ação:** fora disso, o agendamento é recusado com "Fora do expediente (<faixas>)" ou, se o dia está fechado, "Fechado neste dia (<dia>)".
**Exemplos (padrão):** 19:30 com serviço de 30 min: aceito (termina 20:00). 19:45 com 30 min: recusado. 07:45: recusado.

### RN-11: Horário do estúdio e grade  *(decisão do Celso, 02/12/2026)*
**Descrição:** em Configurações, para cada dia da semana o estúdio é **aberto ou fechado**, com **entrada, almoço (opcional) e fechamento**. Quem atende são as faixas entrada–almoço e almoço–fechamento. O **intervalo da grade** é de **15, 30 ou 60 min** e vale para o início de todo agendamento, bloqueio e almoço.
**Validação:** horários múltiplos da grade, entrada antes do almoço, almoço antes do fechamento, fechamento até 24:00.
**Ação:** a grade mostra o almoço e o fora do expediente como indisponível. Se o horário mudar depois e já houver agendamento ou bloqueio fora dele, o item continua visível e editável (a janela da grade se estende para cobri-lo).
**Exemplo:** segunda 09:00–18:00 com almoço 12:00–13:00 e domingo fechado: segunda às 12:30 é recusado; domingo é recusado com "Fechado neste dia".

### RN-02: Sem sobreposição para o mesmo profissional
**Descrição:** no mesmo dia, o mesmo profissional não pode ter dois agendamentos que se sobreponham. Agendamentos **cancelados** não contam.
**Ação:** recusa com "Conflito com <cliente> às <hora>".
**Exemplos:** Ana tem 10:00 a 11:00. Um novo agendamento às 10:30 com a Ana é recusado. Às 11:00 é aceito (encostar não é sobrepor). Às 10:30 com outro profissional é aceito. Se o das 10:00 for cancelado, 10:30 passa a ser aceito.

### RN-03: Bloqueio do profissional
**Descrição:** um bloqueio (folga de umas horas, curso, consulta) impede agendamento que o toque, no mesmo dia e profissional. Cria-se, edita-se e remove-se pela tela da agenda ("Bloquear horário").
**Ação:** recusa com "Profissional bloqueado: <motivo> (<início>–<fim>)".

### RN-23: Regras do bloqueio
**Validação:** início e fim no mesmo dia, fim depois do início, motivo de até 60 caracteres (vazio vira "Ausência").

### RN-24: Bloquear horário que já tem cliente marcada  *(decisão do Celso, 02/12/2026)*
**Descrição:** o app **avisa** e **deixa bloquear**. O primeiro envio só mostra a lista dos atendimentos marcados no intervalo (cliente, serviço, hora); ao confirmar, o bloqueio é gravado e os atendimentos **continuam marcados** (a Fabiane resolve com a cliente). Atendimento cancelado não conta.

### RN-34: Folga e almoço fixos do profissional  *(decisão do Celso, 02/12/2026)*
**Descrição:** na tela do profissional ficam os **dias de folga da semana** e o **almoço** (início e fim) dele, que se repetem toda semana. Na agenda aparecem como **indisponível** (faixas "Folga" e "Almoço" na coluna dele) e impedem agendamento, como o bloqueio. Bloqueios de um dia continuam existindo, à parte.
**Validação:** dias de 0 a 6 sem repetição; almoço com início e fim juntos, início antes do fim, múltiplos da grade.

### RN-30: Inativar e reativar profissional
**Descrição:** o profissional inativo some da agenda e das listas de novo agendamento. Histórico, comissões e extrato continuam, e ele aparece em "Inativos" na Equipe. Antes de inativar, o app lista os atendimentos futuros ainda abertos e pede confirmação; esses atendimentos continuam gravados e podem ser remarcados para outro profissional.

### RN-31: Serviços
**Descrição:** duração livre de 5 a 720 min, de 5 em 5. Serviço **nunca usado** em agendamento pode ser excluído; serviço **já usado** só pode ser **desativado** (some das opções de novo agendamento; preço e agendamentos antigos ficam) e depois reativado. Excluir um serviço apaga junto as regras de comissão dele (RN-32).

**Complementos da agenda:**
- A duração e o preço vêm do serviço **no momento de agendar** e ficam gravados no agendamento. Mudar o serviço depois não altera agendamentos antigos.
- **Data que já passou é permitida, com confirmação** (RN-22). Hoje num horário que já passou também pede confirmação.
- **Cliente novo é cadastrado no próprio agendamento, só com nome e celular**; não existe "cliente sem cadastro" (decisão do Celso, 02/12/2026). Se o agendamento der conflito, o cadastro não é criado.

### RN-19 a RN-22: Editar e remarcar
**Descrição:** um agendamento ainda aberto (não fechado e não cancelado) pode mudar de **data, horário, profissional, serviço e preço**. Duração e preço ficam congelados; mudam só ao trocar o serviço (vale o preço e a duração do novo) ou ao editar o preço à mão (maior que zero, até R$ 1.000.000,00).
- RN-20: vale conflito, grade e horário de funcionamento, exceto ao mudar só o preço. O próprio item não conflita consigo mesmo.
- RN-21: mudar data, hora ou profissional de um item **Confirmado** volta para **Marcado** (confirmar de novo com a cliente).
- RN-22: data passada é permitida, com confirmação na tela.
Item fechado não se edita (usa-se o estorno); item cancelado também não.

### RN-04: Status manuais
**Descrição:** à mão, o status só pode ser trocado entre **Marcado, Confirmado, Em espera, Iniciado, Atrasado e Cancelado**, em qualquer ordem. **Pago** e **Fechado (pendente)** só vêm do fechamento (RN-05).
**Ação:** item já fechado não muda mais de status ("Item já fechado: o status não pode mais ser alterado").
**Exemplos:** Marcado para Iniciado: aceito. Iniciado para Marcado: aceito. Item pago para Cancelado: recusado.

---

## Comanda, fechamento e pagamento

### RN-05: Comanda e fechamento
**Descrição:** a comanda é o conjunto de agendamentos do **mesmo cliente no mesmo dia**. O fechamento pega todos os itens ainda abertos e não cancelados dessa comanda.
**Ação:** gera um número sequencial de 6 dígitos (000001, 000002...) e marca os itens como Pago ou Fechado (pendente).
**Exceções:** sem item aberto, o fechamento é recusado ("Não há itens em aberto nesta comanda"). Um item agendado para o mesmo cliente e dia **depois** do fechamento entra numa comanda nova (outro fechamento).

### RN-06: Desconto e total
**Descrição:** total = soma dos preços dos itens − desconto. Os cálculos são feitos em centavos inteiros. **Não há gorjeta** (RN-37).
**Validação:** desconto entre R$ 0,00 e o subtotal.
**Exemplos:** itens de R$ 100,00 e R$ 50,00 e desconto de R$ 15,00: total de **R$ 135,00**. Desconto de R$ 151,00 sobre subtotal de R$ 150,00: recusado.

### RN-37: O ZION não tem gorjeta  *(decisão do Celso, 02/12/2026)*
**Descrição:** a tela de fechamento não tem campo de gorjeta e todo fechamento novo grava gorjeta 0. A comissão é **só o % sobre o serviço**; a profissional não recebe mais nada além dela.
**Histórico:** fechamentos feitos até a v0.3.0 **com gorjeta não são apagados nem recalculados**: a gorjeta aparece só como leitura ("Gorjeta lançada na época"), o total e a comissão lançada ficam como foram, e o estorno desses fechamentos devolve sobre a comissão **efetivamente lançada**. Backup antigo, com gorjeta, continua abrindo.

### RN-07: Forma de pagamento e fechamento pendente
**Descrição:** no fechamento, a escolha é entre **pagar agora** ou **deixar pendente**.
- Pagar agora exige forma: Pix, dinheiro, crédito, débito ou **crédito do cliente**. As quatro primeiras lançam entrada no caixa do dia. O crédito do cliente debita da conta corrente do cliente e **exige saldo suficiente**.
- Pendente: lança um débito na conta corrente do cliente e marca os itens como "Fechado (pendente)". O recebimento depois (Pix, dinheiro, crédito ou débito, nunca crédito do cliente) quita o débito, lança a entrada no caixa e marca os itens como Pago.
**Exemplos:** cliente com saldo de R$ 100,00 e total de R$ 146,00 pago com "crédito do cliente": recusado. Pendente de R$ 146,00: saldo do cliente vai a −R$ 146,00, e volta a zero ao receber.

### RN-08: Comissão do profissional
**Descrição:** cada item gera comissão de **% × valor líquido do item**, e o líquido é o preço com o desconto distribuído na proporção do preço. A comissão é a única coisa que a profissional recebe (RN-37).
**Qual %:** o da regra "profissional × serviço" (RN-32), se existir; senão o **% padrão do profissional** (RN-33).
**Arredondamento:** feito sobre o acumulado, para que a soma das comissões do fechamento seja exatamente o arredondamento do total. O centavo que sobra vai para o último item.
**Exemplo:** item A de R$ 100,00 (Ana, 40%) e item B de R$ 50,00 (Bia, 50%), desconto de R$ 15,00. O líquido é R$ 135,00. Ana recebe R$ 36,00 e Bia recebe R$ 22,50.

### RN-32: Comissão por serviço  *(decisão do Celso, 02/12/2026)*
**Descrição:** na tela do profissional, o gestor define o **% de cada serviço** que ele faz (0 a 100, até 2 casas, uma regra por profissional e serviço). Sem regra, vale o % padrão do profissional. Excluir o serviço apaga as regras dele.
**Exemplo:** Ana tem 40% padrão e 60% em Corte. Corte de R$ 100,00: R$ 60,00. Mão de R$ 50,00 (sem regra): R$ 20,00.

### RN-33: % congelado no fechamento
**Descrição:** o % de cada item é gravado no item quando o fechamento é feito. Mudar o % do profissional ou a regra depois **não altera** fechamentos já feitos. Itens de fechamentos antigos (sem % gravado) seguem como foram lançados.

### RN-09: Crédito do cliente
**Descrição:** crédito ou sinal do cliente: valor maior que zero, forma diferente de "crédito do cliente". Entra na conta corrente do cliente e como entrada no caixa.

### RN-35: Pagamento de comissões  *(decisão do Celso, 02/12/2026)*
**Descrição:** o gestor digita **qualquer valor** (de R$ 0,01 até R$ 1.000.000.000,00), com forma (Pix, dinheiro, crédito ou débito) e observação opcional (até 200). O campo já vem com o saldo. Lança uma saída no caixa e um lançamento negativo no extrato do profissional. Pagar **mais** que o saldo é adiantamento: o saldo fica negativo e é descontado das próximas comissões.
**Exemplo:** Ana com R$ 60,00 a receber. Pagar R$ 20,00: saldo R$ 40,00. Pagar R$ 100,00 com saldo de R$ 40,00: saldo −R$ 60,00.

### RN-36: Periodicidade das comissões  *(decisão do Celso, 02/12/2026)*
**Descrição:** em Configurações, **semanal** (segunda a domingo), **quinzenal** (dias 1–15 e 16–fim do mês) ou **mensal** (padrão). A tela do profissional mostra o **saldo do período** (comissão gerada dentro dele, contando estornos; pagamentos não entram), o saldo total e o **vencimento** (último dia do período). O período só organiza a tela: não trava nem calcula pagamento, o valor continua livre (RN-35).

### RN-10: Estorno de fechamento
**Descrição:** o gestor pode devolver ao cliente o valor de um fechamento **pago**, no todo ou em parte, com o valor editável.
- **Só fechamento pago.** Pendente não tem estorno (não entrou dinheiro). Fechamento já estornado por inteiro também não.
- **Valor:** de R$ 0,01 até o **saldo estornável** (total do fechamento menos os estornos anteriores). O campo já vem com esse saldo. Pode haver vários estornos parciais até zerar. Zero, negativo e valor acima do saldo são recusados.
- **Motivo obrigatório:** de 3 a 200 caracteres.
- **Como devolver:** Pix, dinheiro, crédito ou débito lançam uma **saída** no caixa do dia do estorno (categoria "Estorno", título "Estorno do fechamento nº X", motivo na descrição). **Crédito do cliente** não mexe no caixa: lança o valor como crédito positivo na conta corrente do cliente. A forma original do fechamento vem pré-selecionada, mas pode ser trocada.
- **Registro:** cada estorno fica no fechamento (`estornos`: data, hora, valor, forma, motivo e quem fez). Quando a soma chega ao total, o fechamento passa a **Estornado**. Os agendamentos **mantêm o status** (o atendimento aconteceu). A comanda mostra "Estornado" ou "Estorno parcial R$ X".
- **Confirmação:** o app pede uma confirmação final antes de gravar. O estorno não pode ser desfeito.
- **Comissão, decisão do gestor** *(Celso, 02/12/2026)*: no diálogo, depois do valor e da forma, aparece para cada profissional quanto de comissão devolver. O app **sugere o proporcional** (valor estornado ÷ total do fechamento sobre a comissão **efetivamente lançada**, arredondamento acumulado; no estorno que zera o fechamento a sugestão é o que ainda falta). O gestor **aceita, muda ou toca em "Não devolver"** (0 até o que ainda não foi devolvido daquele profissional). Cada estorno guarda quanto de comissão foi devolvido por profissional.
- **Comissão já paga:** se o valor a devolver passa do saldo do profissional, o app **avisa antes de confirmar** (ex.: "O saldo da Ana ficará negativo em R$ 12,00 e será descontado no próximo pagamento") e o gestor confirma ou zera.
**Exemplo:** fechamento de R$ 135,00 pago no Pix, com Ana recebendo R$ 36,00 e Bia R$ 22,50. Estorno de R$ 67,50 (metade): saída de R$ 67,50 no caixa e sugestão de Ana devolver R$ 18,00 e Bia R$ 11,25; o gestor aceita a Ana e toca em "Não devolver" na Bia. Estorno do resto: fechamento "Estornado"; a sugestão de cada uma é o que ainda falta.

> Observação: o comentário do código agrupa "RN-05..09" num bloco só (fechamento, pagamento, comissão). A divisão de RN-05 a RN-09 acima é a leitura deste documento sobre esse bloco. Se o código ganhar comentários por regra, eles devem seguir esta numeração.

---

## Configurações, backup e dados do aparelho (v0.5.0)

### RN-38: Lembrete de backup configurável  *(decisão do Celso, 02/12/2026)*
**Descrição:** em Configurações > Backup, o lembrete aparece quando o último backup tem **mais de N dias**, com N = **7, 15 ou 30**, ou **desligado**. O padrão é 7 (o comportamento anterior). Sem nenhum backup, a contagem parte do primeiro uso com dados. "Depois" adia o aviso só até recarregar o app.
**Exemplo:** frequência 15 e último backup há 10 dias: sem aviso. Há 16 dias: aviso "Faz mais de 15 dias desde o último backup".

### RN-39: Apagar todos os dados do aparelho  *(decisão do Celso, 02/12/2026)*
**Descrição:** só em Configurações > Privacidade e Segurança. Exige **exportar um backup naquela janela** (ou marcar "Já tenho um backup recente") **e digitar APAGAR** em maiúsculas. Antes de apagar, o app guarda a cópia automática (`zion-agenda.bak`, motivo `antes-de-apagar-tudo`); se não houver espaço para ela, só apaga com o backup exportado na hora.
**Ação:** a base volta ao estado de primeira abertura (identificação, horário e periodicidade também voltam ao padrão). A cópia automática continua no aparelho e pode ser baixada em Backup.

### RN-40: Importar e exportar ficam em Configurações  *(decisão do Celso, 02/12/2026)*
**Descrição:** exportar e importar backup, instalar o app, sobre e privacidade ficam em Configurações (o que é do estúdio e do gestor). Não há mais atalho no menu lateral. O aviso fixo de falha de gravação e o lembrete continuam oferecendo "Exportar backup" no alto da tela.

### RN-41: Bloqueio do app com PIN  *(decisão do Celso e do Pedro, 02/12/2026)*
**Descrição:** em Configurações > Privacidade e Segurança, o PIN de **6 números** liga e desliga. Ligado, o app **abre sempre trancado** e tranca de novo depois de **1, 5, 15 ou 30 minutos** sem uso (padrão 5), ou **nunca** (só ao abrir do zero). O tempo conta a inatividade **e** o app em segundo plano. Em segundo plano o conteúdo fica oculto. Trancar uma aba não afeta outra aba aberta.
**O PIN é uma tranca de tela, não cifra os dados.** Motivo: o PIN tem 10^6 combinações; uma chave derivada dele seria quebrada offline por quem copiasse o armazenamento do aparelho, e esquecer o PIN destruiria os dados. Prometer "dados cifrados" seria falso. O que o PIN **protege**: outra pessoa abrir o app neste celular. O que **não** protege: quem tem conhecimento técnico e acesso ao navegador do aparelho (ferramentas do navegador, outro site publicado na mesma origem) ainda lê os dados guardados. Para celular perdido ou roubado vale a senha de tela do próprio celular. A cifra dos dados em repouso é decisão futura (ADR-007).
**Armazenamento:** `zion-agenda.seg` (por aparelho), fora do db e do backup: PBKDF2-SHA256, 600.000 iterações, sal de 16 bytes, só o hash. O PIN em claro nunca é gravado. PIN fácil (todos iguais, sequência, repetição de pares ou trios) é recusado.
**Trocar e desligar** exigem o PIN atual (também depois da biometria). Desligar apaga o verificador e a biometria; dados e backups não mudam.
**Exemplo:** PIN ligado, tempo 5 min. Fabiane larga o celular por 6 min: ao voltar, o app pede o PIN.

### RN-42: Tentativas erradas do PIN  *(Pedro, 02/12/2026)*
**Descrição:** a 5ª falha seguida impõe espera de 30 s; as seguintes, 1, 5, 15 e 30 min (teto). O contador é gravado **antes** de conferir (fechar a página no meio não o zera), sobrevive a recarregar e só um acerto o zera. A espera tem teto de 30 min mesmo com o relógio adiantado. **Nunca apaga dados automaticamente.** Durante a espera nem o PIN certo é aceito.

### RN-43: Biometria é atalho, não substitui o PIN  *(decisão do Celso, 02/12/2026)*
**Descrição:** o desbloqueio por digital ou rosto usa WebAuthn (autenticador da plataforma, `userVerification: "required"`, credencial local). O app só recebe sim ou não do celular e não guarda biometria. O PIN continua sempre na tela e continua exigido para trocar ou desligar o PIN. Onde o aparelho não oferece biometria de plataforma, a opção não aparece. Biometria não cifra nada (mesma limitação do PIN).

### RN-44: Esqueci o PIN: sem recuperação e sem porta dos fundos  *(Pedro, 02/12/2026)*
**Descrição:** o PIN não tem recuperação, nem pela Systekna. O único caminho é **apagar tudo deste aparelho** (base, cópia automática, resgates, configurações e o próprio PIN) e **importar um backup**. Exige marcar a caixa de ciência e digitar APAGAR. A cópia automática e os resgates são apagados também porque, mantidos, seriam um jeito de ler os dados sem o PIN. Restaurar um backup **não** liga, desliga nem troca o PIN do aparelho.
**Exemplo:** esqueceu o PIN e tem o backup de ontem: "Esqueci o PIN", confirma, importa o backup. Perde só o que foi feito depois do backup.

### RN-45: Tela explicativa antes de ativar o PIN  *(decisão do Celso, 02/12/2026)*
**Descrição:** antes de criar o PIN, uma tela explica em linguagem simples a diferença entre o PIN e a senha do backup, o que acontece se esquecer cada um e o que o PIN não faz. A Fabiane precisa **marcar três caixas curtas "Entendi..."** (o PIN só tranca; esquecer o PIN exige apagar e importar backup; a senha do backup é outra); só um botão OK não basta. A mesma exigência vale ao ligar o backup com senha.

### RN-46: Backup com senha  *(decisão do Celso, 02/12/2026)*
**Descrição:** opcional, em Privacidade e Segurança. Ligado, Exportar pede uma senha (mínimo de 10 caracteres, repetida, não só números nem um caractere repetido) e o arquivo sai cifrado (PBKDF2-SHA256 de 1.000.000 de iterações, AES-256-GCM, sal e IV aleatórios, formato `zion-agenda-backup-cifrado` versão 1, cabeçalho autenticado). A cópia automática e os dados originais da recuperação também saem cifrados. **A senha não é guardada em lugar nenhum e não existe recuperação:** esquecida a senha, o arquivo não abre para ninguém. Importar pede a senha; senha errada e arquivo adulterado dão a mesma mensagem; backups antigos sem senha (v1 a v5) abrem normalmente.

### RN-47: O profissional tem serviços, não área; o almoço vem da grade de Configurações  *(decisão do Celso, 02/12/2026)*
**Descrição:** no cadastro do profissional, o campo **Área** deixou de existir e entrou **Serviços que faz**: chips dos serviços **ativos**, agrupados por categoria (com filtro por nome, "Marcar todos" e "Limpar" quando há mais de 6). O vínculo é o mesmo de **Quem executa** no cadastro do serviço (`servicos[].profs`) e vale **nos dois sentidos**: marcar o profissional no serviço é o mesmo que marcar o serviço no profissional. O profissional e os vínculos são gravados **numa transação só**: se a gravação falhar, nada muda.
- **Serviço desativado** em que o profissional já está **continua vinculado** ao salvar (não é removido em silêncio); o cadastro avisa quantos são.
- Onde aparecia a área (lista da Equipe, ficha, seleção de profissional no agendamento e na edição) aparecem os serviços: até 2 nomes e "+N", ou **"Nenhum serviço"** em tom discreto. Nas seleções de profissional do agendamento e da edição aparece só o nome.
- **Sem serviço marcado, o profissional não é oferecido ao agendar** (a seleção do novo agendamento só lista quem tem serviço ativo). Ao salvar sem nenhum serviço o app **avisa** ("Sem serviços, ele não aparece ao agendar") e deixa salvar com "Salvar mesmo assim".
- O campo `area` **continua nos dados e no validador** (backups antigos abrem), mas **não é editado nem exibido**; profissional novo grava `area` vazia e a edição não altera a área existente. Sem migração de esquema (segue v5). O anel do avatar nunca dependeu da área no código: é o campo `anel`, que no cadastro novo recebe a cor escolhida para o avatar.
- **Almoço do profissional:** início e fim são seleções com **os horários da grade**: do passo de Configurações (15, 30 ou 60 min), do **menor horário de entrada ao maior de fechamento dos dias abertos** do estúdio, mais **"Sem almoço"** (que vale para os dois campos). **Profissional novo** vem com o almoço do estúdio (o do primeiro dia aberto, de segunda a domingo; quando todos os dias abertos têm o mesmo, é esse), e pode ser mudado. Um almoço **salvo que já não cai na grade** (a grade mudou) continua marcado como "(fora da grade)" e é **mantido ao salvar sem mexer nele**; só um valor **novo** precisa ser múltiplo do passo (RN-34) e o fim precisa ser depois do início. A folga continua por dia da semana.


### Regras aplicadas pelo código sem número até a 0.8.0 (RN-48 a RN-60, formalizadas com a SPEC-001)

### RN-48: Cadastro de cliente  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** nome de 3 a 120 caracteres, celular no formato `(DDD) 9XXXX-XXXX` (ou fixo `(DDD) XXXX-XXXX`), observação até 5.000
- **Exemplo:** "Ana" e (11) 91234-5678: aceito
- **Borda:** nome "Al": recusado
- **Onde mora no código (0.13.0):** `ClientesService.validarCadastro`

### RN-49: Celular único  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** dois clientes não têm o mesmo celular (comparando só os dígitos)
- **Borda:** editar o próprio cliente mantendo o celular é aceito
- **Onde mora no código (0.13.0):** `ClientesService`

### RN-50: Cadastro de profissional  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** nome de 2 a 120; comissão padrão de 0 a 100 com até 2 casas; profissional novo grava `area` vazia, anel = cor escolhida, fundo `#f7f7f9`, ativo
- **Exemplo:** 40.5 (campo numérico, passo 0,01): aceito
- **Borda:** 40.555: recusado
- **Onde mora no código (0.13.0):** `EquipeService.salvarProfissional`

### RN-51: Agendar exige  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** cliente existente, profissional ativo que atende e executa o serviço, serviço ativo, início múltiplo da grade, observação até 2.000; status inicial só manual (a tela oferece Marcado ou Confirmado)
- **Borda:** profissional que "não atende na agenda": recusado
- **Onde mora no código (0.13.0):** `AgendaService.criarAgendamento`

### RN-52: Excluir item da comanda  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** só se ele não foi fechado (com confirmação); cancelado pode ser excluído
- **Borda:** item pago: "Item fechado não pode ser excluído."
- **Onde mora no código (0.13.0):** `AgendaService.excluirItem`

### RN-53: Fechamento de total zero  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** não pode ficar pendente ("Com total R$ 0,00, finalize sem deixar pendente."); total máximo R$ 1.000.000.000,00; deixar pendente pede confirmação
- **Exemplo:** desconto igual ao subtotal e "Continuar sem pagamento": recusado
- **Onde mora no código (0.13.0):** `FechamentoService.fechar`

### RN-54: Quitação de pendente  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** lança +total na conta do cliente ("Quitação do fechamento nº X") e entrada no caixa ("Quitação nº X") na data de hoje
- **Onde mora no código (0.13.0):** `FechamentoService.receberPendente`

### RN-55: Lançamento manual no caixa  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** descrição de 3 a 200, valor > 0 (até o limite), tipo entrada ou saída, forma Pix/dinheiro/crédito/débito; categoria "Entrada"/"Saída"; "Por: <quem usa>"
- **Borda:** forma "crédito do cliente": recusado
- **Onde mora no código (0.13.0):** `CaixaService.lancarMovimento`

### RN-56: Valor inicial do caixa  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** por data, ≥ 0
- **Borda:** a tela do caixa não navega para datas futuras
- **Onde mora no código (0.13.0):** `CaixaService.definirValorInicial`

### RN-57: Identificação  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** nome do estabelecimento com pelo menos 2 caracteres (gravado até 60), "quem usa" opcional (até 60); o "Por:" dos lançamentos é quem usa, senão o estabelecimento, senão "ZION"
- **Onde mora no código (0.13.0):** `ConfiguracaoService.salvarIdentificacao`

### RN-58: Importar clientes  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** colunas obrigatórias nome e celular; nome de 2 a 120; celular com 10 ou 11 dígitos (tira `+55`); duplicado pelo celular é contado como "já existente"; aniversário vai para o campo próprio `aniversario` (0.11.0); criado em = data da planilha se válida, senão hoje
- **Exemplo:** "+55 11 91234-5678" vira (11) 91234-5678
- **Borda:** linha com celular inválido é ignorada e listada como erro
- **Onde mora no código (0.13.0):** `ImportacaoPlanilhaService.planejar`

### RN-59: Importar profissionais  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** coluna nome obrigatória; duplicado pelo nome normalizado; comissão padrão 40; cor da paleta quando não informada; atende padrão sim; folgas por nome ou número do dia; almoço HH:MM com início e fim; serviços pelo nome dos ativos
- **Exemplo:** sem comissão: 40%
- **Borda:** almoço só com início: linha recusada
- **Onde mora no código (0.13.0):** `ImportacaoPlanilhaService.planejar`

### RN-60: Importar serviços  *(comportamento já existente; documentado em 03/12/2026)*
**Descrição:** colunas nome, categoria, preço e duração obrigatórias; duplicado por categoria + nome; preço > 0 até R$ 1.000.000,00; duração 5 a 720 de 5 em 5; profissionais pelo nome, "todos" ou `*` = todos da agenda; linha recusada só se **nenhum** profissional citado existir
- **Exemplo:** "todos": vincula todos os que atendem
- **Onde mora no código (0.13.0):** `ImportacaoPlanilhaService.planejar`

---

## Caixa do dia (referência)

O resumo do caixa de uma data é: valor inicial + entradas − saídas, com o saldo separado por forma de pagamento. Não há abertura nem fechamento formal do caixa no ZION (a agenda genérica tem).
