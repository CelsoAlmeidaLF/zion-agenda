---
tipo: regras-de-negocio
secao: 3 - Regras de negócio
data: 2026-12-03
autor: Paulo (Tech Lead)
status: vigente (0.8.0); coluna "Dono na 0.13.0" confere com o código (etapa 9 da SPEC-001); RN-48 a RN-60 agora no REGRAS.md, aguardam o Celso
---

# 3. Regras de negócio

> **Fonte canônica: [REGRAS.md](../../REGRAS.md).** Esta seção é o **catálogo** das regras: um resumo de cada uma, um exemplo, um caso de borda e **onde ela mora** no código da 0.9.0. Se o resumo daqui divergir do REGRAS.md, vale o REGRAS.md (e esta tabela é corrigida). A numeração RN-01 a RN-47 é própria do ZION.

## 3.1 Agenda

| RN | Regra | Exemplo | Borda | Dono na 0.13.0 |
|---|---|---|---|---|
| RN-01 | Agendamento começa e termina dentro do horário do dia. Fora: "Fora do expediente (faixas)"; dia fechado: "Fechado neste dia (dia)" | 19:30 com 30 min, horário 08-20: aceito | 19:45 com 30 min: recusado (termina 20:15) | `HorarioFuncionamento.foraDoHorario`, `PoliticaDeConflito` |
| RN-11 | Horário por dia: aberto/fechado, entrada, almoço opcional, fechamento; grade de 15, 30 ou 60 min, que vale para início de agendamento, bloqueio e almoço. Horários múltiplos da grade, entrada < almoço < fechamento ≤ 24:00 | seg 09-18 com almoço 12-13: 12:30 recusado | horário muda depois e um agendamento fica fora: continua visível e editável (a grade se estende) | `HorarioFuncionamento` |
| RN-02 | Mesmo profissional, mesmo dia, sem sobreposição; cancelado não conta | Ana 10-11: 10:30 recusado | 11:00 aceito (encostar não é sobrepor) | `PoliticaDeConflito`, `Agendamento.sobrepoe` |
| RN-03 | Bloqueio do profissional impede agendamento que o toque | bloqueio 13-14: 13:30 recusado | encostar no fim do bloqueio é aceito | `PoliticaDeConflito` |
| RN-23 | Bloqueio: mesmo dia, fim > início, motivo até 60 (vazio vira "Ausência"), início múltiplo da grade | motivo vazio grava "Ausência" | editar um bloqueio mantendo um início fora da grade é aceito | `AgendaService.validarBloqueio` |
| RN-24 | Bloquear horário com cliente marcada: avisa (lista) e deixa bloquear no segundo envio; os atendimentos continuam marcados | 2 atendimentos no intervalo: aviso com os 2 | atendimento cancelado não entra no aviso | `AgendaService.agendamentosNoBloqueio` + diálogo |
| RN-34 | Folga (dias da semana) e almoço fixos do profissional, toda semana; impedem agendamento | folga no domingo: domingo recusado com "folga fixa" | almoço com início e fim juntos, início < fim, múltiplos da grade | `disponibilidade.js`, `PoliticaDeConflito` |
| RN-30 | Profissional inativo some da agenda e das listas; histórico fica; antes de inativar, lista os futuros abertos | 3 atendimentos futuros: aviso com os 3 | os atendimentos continuam gravados e podem ser remarcados para outro | `EquipeService.inativarProfissional`, `futurosAbertosDoProf` |
| RN-31 | Serviço: 5 a 720 min, de 5 em 5; nunca usado pode ser excluído (apaga as regras de comissão dele); usado só desativa | 45 min: aceito | 47 min: recusado; serviço usado: "não pode ser excluído. Desative-o" | `ServicosService` |
| RN-19 a 22 | Editar/remarcar item aberto: data, hora, profissional, serviço, preço. Duração e preço congelados, mudam ao trocar o serviço ou editar o preço (> 0 e até R$ 1.000.000,00). Vale conflito e grade, exceto mudar só o preço. Mudar data/hora/profissional de Confirmado volta para Marcado. Data passada com confirmação | Confirmado remarcado para outro dia: vira Marcado | item fechado ou cancelado não edita | `AgendaService.editarAgendamento` |
| RN-04 | Status manual: Marcado, Confirmado, Em espera, Iniciado, Atrasado, Cancelado, em qualquer ordem; Pago e Fechado (pendente) só pelo fechamento | Iniciado para Marcado: aceito | item pago para Cancelado: "Item já fechado..."; Cancelado para ativo confere conflito e profissional ativo de novo | `AgendaService.mudarStatus` |
| RN-47 | Profissional tem **serviços que faz** (o mesmo vínculo de "Quem executa"); sem serviço não aparece ao agendar (avisa e deixa salvar); `area` só nos dados antigos; almoço escolhido entre horários da grade; almoço salvo fora da grade é mantido se não mexer | profissional novo vem com o almoço do estúdio | serviço desativado em que ele já está continua vinculado ao salvar | `EquipeService`, `HorarioFuncionamento.horasDaGrade` |

**Complementos da agenda (REGRAS.md):** preço e duração vêm do serviço no momento de agendar; data passada permitida com confirmação (hoje em horário passado também pede); cliente novo é cadastrado no próprio agendamento (nome e celular) e, se der conflito, o cadastro não é criado.

## 3.2 Comanda, fechamento, pagamento e comissão

| RN | Regra | Exemplo | Borda | Dono na 0.13.0 |
|---|---|---|---|---|
| RN-05 | Comanda = agendamentos do mesmo cliente no mesmo dia. Fechamento pega os itens abertos e não cancelados, gera número sequencial de 6 dígitos | primeiro fechamento: 000001 | sem item aberto: "Não há itens em aberto nesta comanda"; item agendado depois do fechamento vai para outro fechamento | `Comanda`, `FechamentoService` |
| RN-06 | Total = soma dos preços − desconto, em centavos; desconto entre 0 e o subtotal; sem gorjeta | 100 + 50 − 15 = **R$ 135,00** | desconto de 151 sobre 150: recusado | `FechamentoService.fechar` |
| RN-37 | Não há gorjeta: fechamento novo grava 0; os antigos com gorjeta ficam como foram e aparecem só para leitura | — | estorno de fechamento antigo devolve sobre a comissão efetivamente lançada | `FechamentoService` (parâmetro `gorjeta` só para histórico e teste) |
| RN-07 | Pagar agora (Pix, dinheiro, crédito, débito: entrada no caixa; crédito do cliente: debita a conta, exige saldo) ou deixar pendente (débito na conta; receber depois quita, lança entrada e marca Pago) | pendente de 146: saldo vai a −146 e volta a 0 ao receber | saldo 100 e total 146 com crédito do cliente: recusado; receber pendente com "crédito do cliente": recusado | `FechamentoService` |
| RN-08 | Comissão por item = % × valor líquido (desconto distribuído na proporção do preço); arredondamento acumulado; o centavo que sobra vai para o último item | A 100 (Ana 40%) e B 50 (Bia 50%), desconto 15: Ana **36,00**, Bia **22,50** | soma das comissões = arredondamento exato do total (BigInt) | `CalculoDeComissao` |
| RN-32 | % por serviço na tela do profissional (0 a 100, 2 casas, uma regra por par); sem regra vale o padrão | Ana 40% padrão e 60% em Corte: Corte 100 → 60 | regra repetida: "Já existe uma regra..." | `ComissoesService.salvarRegra`, `pctEfetivo` |
| RN-33 | % congelado no item no fechamento; mudar depois não altera o que já fechou | mudar Ana para 50% depois do fechamento: o fechamento continua 40% | itens antigos sem % gravado seguem como lançados | `FechamentoService.fechar` |
| RN-09 | Crédito ou sinal do cliente: valor > 0, forma diferente de "crédito do cliente"; entra na conta e no caixa | crédito de 50 no Pix | valor 0 ou forma "conta": recusado | `ClientesService.adicionarCredito` |
| RN-35 | Pagamento de comissão com valor livre (R$ 0,01 a R$ 1.000.000.000,00), forma e observação até 200; saída no caixa e lançamento negativo no extrato; pagar mais que o saldo é adiantamento | saldo 60, paga 20: saldo 40 | paga 100 com saldo 40: saldo −60 | `ComissoesService.pagar` |
| RN-36 | Periodicidade semanal (seg-dom), quinzenal (1-15, 16-fim) ou mensal; só organiza a tela (saldo do período sem os pagamentos, vencimento = último dia) | quinzenal em 20/12: período 16-31/12 | não trava o pagamento | `ComissoesService.periodo`, `comissaoDoPeriodo` |
| RN-10 | Estorno de fechamento pago, total ou parcial, valor de 0,01 até o saldo estornável, motivo de 3 a 200; Pix/dinheiro/crédito/débito = saída no caixa; crédito do cliente = crédito na conta; quando soma o total, vira Estornado; agendamentos mantêm o status; comissão devolvida por profissional decidida pelo gestor (sugestão proporcional, arredondamento acumulado; no estorno que zera, sugere o que falta), com aviso se o saldo do profissional ficar negativo | 135 pago no Pix, estorno de 67,50: sugestão Ana 18,00 e Bia 11,25 | pendente não estorna; valor acima do saldo estornável: recusado; devolver mais do que ainda falta de um profissional: recusado | `EstornoService` + diálogo |

## 3.3 Configurações, backup e segurança

| RN | Regra | Exemplo | Borda | Dono na 0.13.0 |
|---|---|---|---|---|
| RN-38 | Lembrete de backup quando o último tem mais de N dias (7, 15, 30 ou desligado; padrão 7); sem backup, conta do primeiro uso com dados; "Depois" adia até recarregar | N=15, último há 16 dias: aviso | base sem clientes, agendamentos nem movimentos: sem aviso | `lembreteDeBackupVencido` (`domain/backup`) |
| RN-39 | Apagar tudo só em Privacidade, com backup exportado na janela (ou "Já tenho"), e digitando APAGAR; cópia automática antes | — | sem espaço para a cópia: só apaga com o backup exportado na hora | `ApagarTudoUseCase` (etapa 10, pendente; hoje `apagarTudoDoAparelho` no legado) |
| RN-40 | Importar/exportar, instalar, sobre e privacidade ficam em Configurações | — | o aviso de falha e o lembrete continuam com "Exportar backup" no topo | UI |
| RN-41 | PIN de 6 números liga/desliga; abre trancado; tranca após 1, 5, 15, 30 min ou nunca; em segundo plano esconde o conteúdo; **não cifra** os dados; guardado em `.seg` (PBKDF2 600.000, sal 16 B, só o hash); PIN fácil recusado | 5 min parado: pede o PIN | trocar e desligar exigem o PIN atual | `PoliticaDePin`, cofre, `SessaoDeBloqueioUseCase` |
| RN-42 | 5ª falha seguida: espera de 30 s, depois 1, 5, 15, 30 min (teto); contador gravado antes de conferir; nunca apaga dados | 6ª falha: espera de 1 min | relógio adiantado: espera nunca passa de 30 min; durante a espera nem o PIN certo entra | `PoliticaDePin`, `ConferirPinUseCase` |
| RN-43 | Biometria (WebAuthn, plataforma, `userVerification: required`) é atalho; PIN sempre disponível | — | aparelho sem biometria: opção não aparece | adaptador WebAuthn |
| RN-44 | Esqueci o PIN: sem recuperação; apaga tudo do aparelho (base, cópia automática, resgates, configurações, PIN) e importa backup; restaurar backup não mexe no PIN | — | exige a caixa de ciência e APAGAR | `EsqueciPinUseCase` |
| RN-45 | Antes de criar o PIN (e de ligar o backup com senha), tela explicativa com 3 caixas "Entendi" | — | só 2 marcadas: recusado | diálogo de segurança |
| RN-46 | Backup com senha: mínimo 10 caracteres, repetida, não só números nem um caractere repetido; PBKDF2 1.000.000 + AES-256-GCM; senha não guardada; senha errada e arquivo adulterado dão a mesma mensagem; backups v1 a v5 sem senha abrem | — | iterações fora de 100.000 a 3.000.000 no envelope: recusado | `politica-senha-backup.js`, `backup-cifrado.js` |

**Caixa do dia (referência do REGRAS.md):** saldo = valor inicial + entradas − saídas, separado por forma. Não há abertura nem fechamento formal de caixa.

## 3.4 Regras aplicadas pelo código sem número no REGRAS.md (propostas RN-48 a RN-60)

> Lidas do `app.js` 0.8.0 (linha indicada). **Não são regras novas:** é o que o app já faz. Proponho numerá-las e levá-las ao REGRAS.md depois do aceite do Celso.

| RN proposta | Regra (comportamento atual) | Exemplo | Borda | Origem no código | Dono na 0.13.0 |
|---|---|---|---|---|---|
| RN-48 | **Cadastro de cliente:** nome de 3 a 120 caracteres, celular no formato `(DDD) 9XXXX-XXXX` (ou fixo `(DDD) XXXX-XXXX`), observação até 5.000 | "Ana" e (11) 91234-5678: aceito | nome "Al": recusado | submit `cliente`, 2633-2645 | `ClientesService.validarCadastro` |
| RN-49 | **Celular único:** dois clientes não têm o mesmo celular (comparando só os dígitos) | — | editar o próprio cliente mantendo o celular é aceito | 2554, 2639 | `ClientesService` |
| RN-50 | **Cadastro de profissional:** nome de 2 a 120; comissão padrão de 0 a 100 com até 2 casas; profissional novo grava `area` vazia, anel = cor escolhida, fundo `#f7f7f9`, ativo | 40.5 (campo numérico, passo 0,01): aceito | 40.555: recusado | submit `prof`, 2647-2667 | `EquipeService.salvarProfissional` |
| RN-51 | **Agendar exige** cliente existente, profissional ativo que atende e executa o serviço, serviço ativo, início múltiplo da grade, observação até 2.000; status inicial só manual (a tela oferece Marcado ou Confirmado) | — | profissional que "não atende na agenda": recusado | 883-905, 1931 | `AgendaService.criarAgendamento` |
| RN-52 | **Excluir item da comanda** só se ele não foi fechado (com confirmação); cancelado pode ser excluído | — | item pago: "Item fechado não pode ser excluído." | click `del-ag`, 2383 | `AgendaService.excluirItem` |
| RN-53 | **Fechamento de total zero** não pode ficar pendente ("Com total R$ 0,00, finalize sem deixar pendente."); total máximo R$ 1.000.000.000,00; deixar pendente pede confirmação | desconto igual ao subtotal e "Continuar sem pagamento": recusado | — | 1008, 1011, 2399 | `FechamentoService.fechar` |
| RN-54 | **Quitação de pendente** lança +total na conta do cliente ("Quitação do fechamento nº X") e entrada no caixa ("Quitação nº X") na data de hoje | — | — | 1048-1056 | `FechamentoService.receberPendente` |
| RN-55 | **Lançamento manual no caixa:** descrição de 3 a 200, valor > 0 (até o limite), tipo entrada ou saída, forma Pix/dinheiro/crédito/débito; categoria "Entrada"/"Saída"; "Por: <quem usa>" | — | forma "crédito do cliente": recusado | submit `mov`, 2674-2682 | `CaixaService.lancarMovimento` |
| RN-56 | **Valor inicial do caixa** por data, ≥ 0 | — | a tela do caixa não navega para datas futuras | submit `inicial`, 2683-2688; 1617-1618 | `CaixaService.definirValorInicial` |
| RN-57 | **Identificação:** nome do estabelecimento com pelo menos 2 caracteres (gravado até 60), "quem usa" opcional (até 60); o "Por:" dos lançamentos é quem usa, senão o estabelecimento, senão "ZION" | — | — | submit `config`, 2708-2712; 394 | `ConfiguracaoService.salvarIdentificacao` |
| RN-58 | **Importar clientes:** colunas obrigatórias nome e celular; nome de 2 a 120; celular com 10 ou 11 dígitos (tira `+55`); duplicado pelo celular é contado como "já existente"; aniversário vai para o campo próprio `aniversario` (0.11.0); criado em = data da planilha se válida, senão hoje | "+55 11 91234-5678" vira (11) 91234-5678 | linha com celular inválido é ignorada e listada como erro | 3030-3052 | `ImportacaoPlanilhaService.planejar` |
| RN-59 | **Importar profissionais:** coluna nome obrigatória; duplicado pelo nome normalizado; comissão padrão 40; cor da paleta quando não informada; atende padrão sim; folgas por nome ou número do dia; almoço HH:MM com início e fim; serviços pelo nome dos ativos | sem comissão: 40% | almoço só com início: linha recusada | 3053-3095 | `ImportacaoPlanilhaService.planejar` |
| RN-60 | **Importar serviços:** colunas nome, categoria, preço e duração obrigatórias; duplicado por categoria + nome; preço > 0 até R$ 1.000.000,00; duração 5 a 720 de 5 em 5; profissionais pelo nome, "todos" ou `*` = todos da agenda; linha recusada só se **nenhum** profissional citado existir | "todos": vincula todos os que atendem | — | 3096-3131 | `ImportacaoPlanilhaService.planejar` |

**Regras técnicas que protegem dados** (base ilegível nunca semeia exemplo, duas abas, cópia automática, limite de 10 MB e 50.000 linhas na planilha, 20 MB no backup) estão em [4. Regras técnicas](04-regras-tecnicas.md).

---
Anterior: [2. Arquitetura](02-arquitetura.md) · Próxima: [4. Regras técnicas](04-regras-tecnicas.md)
